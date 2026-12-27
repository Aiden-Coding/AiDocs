---
title: Seata 分布式事务全解：AT 模式深度剖析与实战
hide_title: true
sidebar_label: Seata 分布式事务
sidebar_position: 7
---

## Seata 分布式事务全解：AT 模式深度剖析与实战

微服务拆分后，“下单 + 扣库存 + 写积分”不再共享一个本地事务。**Seata** 提供 AT / TCC / Saga / XA 等模式。本篇偏工程落地：角色、`@GlobalTransactional`、模式选型、脏写与运维。

AT 两阶段与全局锁细节见 [Seata AT 内核](06-seata-at-kernel.md)。

---

## 一、问题定义：为什么需要分布式事务

| 方案 | 一致性 | 复杂度 | 适用 |
| :--- | :--- | :--- | :--- |
| 最大努力通知 + 本地消息表 | 最终 | 中 | 多数业务 |
| 事务消息（RocketMQ） | 最终 | 中 | 异步解耦 |
| Seata AT | 较强（近实时补偿） | 低侵入 | 多库同步写 |
| Seata TCC | 强业务可控 | 高侵入 | 金融高并发 |
| XA | 强 | 资源占用高 | 短事务、DB 支持好 |

原则：**能最终一致就不要强分布式事务**；AT 是“必须同步多写且要回滚”时的默认选项。

---

## 二、三大角色与一次下单时序

```mermaid
sequenceDiagram
    participant Order as 订单服务 TM+RM
    participant TC as Seata TC
    participant Stock as 库存服务 RM
    participant Pay as 账户服务 RM

    Order->>TC: begin → XID
    Order->>Order: 本地插入订单 (branch)
    Order->>Stock: RPC 扣库存 (携带 XID)
    Stock->>TC: 注册库存分支
    Order->>Pay: RPC 扣款 (携带 XID)
    Pay->>TC: 注册账户分支
    alt 全成功
        Order->>TC: commit
        TC-->>Order: 异步删 undo_log
        TC-->>Stock: 异步删 undo_log
        TC-->>Pay: 异步删 undo_log
    else 任一步失败
        Order->>TC: rollback
        TC->>Order: 分支回滚
        TC->>Stock: 分支回滚
        TC->>Pay: 分支回滚
    end
```

---

## 三、AT 模式回顾（工程视角）

1. **一阶段**：各 RM 执行业务 SQL，写 UndoLog，本地 commit，向 TC 持有全局锁。
2. **二阶段 commit**：删 UndoLog。
3. **二阶段 rollback**：Before Image 补偿 + 脏写校验。

业务代码无感，靠 JDBC 代理；要求：

- 业务表有主键
- 使用 DataSource 代理（Seata 自动配置或手动 `DataSourceProxy`）
- 各库建 `undo_log` 表

```sql
CREATE TABLE IF NOT EXISTS undo_log (
  id            BIGINT       NOT NULL AUTO_INCREMENT,
  branch_id     BIGINT       NOT NULL,
  xid           VARCHAR(100) NOT NULL,
  context       VARCHAR(128) NOT NULL,
  rollback_info LONGBLOB     NOT NULL,
  log_status    INT          NOT NULL,
  log_created   DATETIME     NOT NULL,
  log_modified  DATETIME     NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY ux_undo_log (xid, branch_id)
);
```

---

## 四、实战：`@GlobalTransactional`

### 1. 依赖与配置（要点）

```yaml
seata:
  enabled: true
  tx-service-group: my_tx_group
  service:
    vgroup-mapping:
      my_tx_group: default
    grouplist:
      default: 127.0.0.1:8091
  registry:
    type: nacos
    nacos:
      server-addr: 127.0.0.1:8848
      application: seata-server
  config:
    type: nacos
```

TC 地址、事务分组 `tx-service-group` 与 TC 侧 `vgroupMapping` 必须对齐，否则开启全局事务直接失败。

### 2. 业务代码

```java
@Service
public class OrderServiceImpl implements OrderService {

    @Autowired
    private OrderMapper orderMapper;
    @Autowired
    private StockClient stockClient;
    @Autowired
    private AccountClient accountClient;

    @GlobalTransactional(name = "create-order", rollbackFor = Exception.class, timeoutMills = 60000)
    public void createOrder(Order order) {
        orderMapper.insert(order);
        stockClient.deduct(order.getProductId(), order.getCount());
        accountClient.debit(order.getUserId(), order.getAmount());
    }
}
```

注意：

- `rollbackFor` 默认多只滚 RuntimeException，受检异常要显式声明。
- 远程调用必须走被 Seata 增强的 RPC（OpenFeign/Dubbo 集成包），否则 **XID 传不过去**。
- 全局事务内避免长耗时外部调用（HTTP 三方支付），缩小事务边界。
- `OrderServiceImpl` 应由 Spring 注入并通过代理调用；同类自调用不会触发 `@GlobalTransactional`。
- 远程失败必须抛出异常或返回失败后由 TM 显式抛出异常，不能吞掉异常后继续提交。

完整的 Seata 版本、Spring Boot 版本和 RPC 集成依赖需按官方兼容矩阵统一管理。集成测试应验证库存服务收到相同 XID，并确认失败分支能回滚所有数据库写入。

### 3. 仅加全局锁的读

```java
@GlobalLock
public Product getForUpdate(Long id) {
    return productMapper.selectById(id);
}
```

用于需要检查全局写锁的场景，防止读到即将被回滚的中间态（有性能成本）。

---

## 五、TCC 模式（对照）

TCC = Try / Confirm / Cancel，业务自己实现资源预留与确认。

| 阶段 | 含义 |
| :--- | :--- |
| Try | 预留库存（冻结，而非直接扣减可售） |
| Confirm | 确认扣减冻结 |
| Cancel | 释放冻结 |

**空回滚、悬挂**：Cancel 先于 Try 到达时，业务应使用事务状态记录防止迟到 Try 继续预留；所有阶段还必须支持幂等重试。

### 1. 建立库存预留与防重表

库存拆成可售和冻结数量。Try 阶段原子预留，Confirm 阶段扣除冻结库存，Cancel 阶段释放预留。

```sql
CREATE TABLE stock (
  product_id BIGINT NOT NULL PRIMARY KEY,
  available  INT NOT NULL,
  frozen     INT NOT NULL DEFAULT 0,
  CHECK (available >= 0),
  CHECK (frozen >= 0)
);

CREATE TABLE tcc_action (
  action_id   VARCHAR(64) NOT NULL PRIMARY KEY,
  product_id  BIGINT NULL,
  quantity    INT NULL,
  action_state VARCHAR(16) NOT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ON UPDATE CURRENT_TIMESTAMP
);
```

`action_id` 使用业务请求中的稳定幂等键，例如订单号和操作类型组合。不能每次重试都重新生成，否则无法识别重复请求。

### 2. 定义 TCC Action

```java
@LocalTCC
public interface StockTccService {

    @TwoPhaseBusinessAction(
        name = "stock-deduct",
        commitMethod = "confirm",
        rollbackMethod = "cancel"
    )
    boolean tryDeduct(
        BusinessActionContext context,
        @BusinessActionContextParameter(paramName = "actionId") String actionId,
        @BusinessActionContextParameter(paramName = "productId") Long productId,
        @BusinessActionContextParameter(paramName = "quantity") Integer quantity
    );

    boolean confirm(BusinessActionContext context);

    boolean cancel(BusinessActionContext context);
}
```

### 3. 实现 Try、Confirm、Cancel

所有阶段都在库存服务本地数据库事务内执行。`StockMapper` 的更新语句必须检查影响行数；事务状态与库存修改同库原子提交。

```java
@Service
public class StockTccServiceImpl implements StockTccService {

    private final StockMapper stockMapper;
    private final TccActionMapper actionMapper;

    public StockTccServiceImpl(
        StockMapper stockMapper,
        TccActionMapper actionMapper
    ) {
        this.stockMapper = stockMapper;
        this.actionMapper = actionMapper;
    }

    @Override
    @Transactional
    public boolean tryDeduct(
        BusinessActionContext context,
        String actionId,
        Long productId,
        Integer quantity
    ) {
        TccAction action = actionMapper.selectForUpdate(actionId);
        if (action != null) {
            return action.isTrySucceeded();
        }

        // action_id 唯一约束负责并发去重；若并发插入冲突，回滚后由调用方重试并读取已有状态。
        actionMapper.insert(actionId, productId, quantity, "TRYING");
        int updated = stockMapper.reserve(productId, quantity);
        if (updated != 1) {
            throw new InsufficientStockException(productId, quantity);
        }
        if (actionMapper.updateState(actionId, "TRYING", "TRIED") != 1) {
            throw new IllegalStateException("Could not mark action as TRIED: " + actionId);
        }
        return true;
    }

    @Override
    @Transactional
    public boolean confirm(BusinessActionContext context) {
        String actionId = getActionId(context);
        TccAction action = actionMapper.selectForUpdate(actionId);
        if (action == null) {
            throw new IllegalStateException("Confirm has no matching Try: " + actionId);
        }
        if (action.isConfirmed()) {
            return true;
        }
        if (!action.isTrySucceeded()) {
            throw new IllegalStateException("Action is not in TRIED state: " + actionId);
        }

        int updated = stockMapper.confirmReserved(
            action.getProductId(),
            action.getQuantity()
        );
        if (updated != 1) {
            throw new IllegalStateException("Reserved stock is missing: " + actionId);
        }
        if (actionMapper.updateState(actionId, "TRIED", "CONFIRMED") != 1) {
            throw new IllegalStateException("Could not mark action as CONFIRMED: " + actionId);
        }
        return true;
    }

    @Override
    @Transactional
    public boolean cancel(BusinessActionContext context) {
        String actionId = getActionId(context);
        TccAction action = actionMapper.selectForUpdate(actionId);

        if (action == null) {
            // 空回滚：Cancel 先到时写入墓碑，阻止迟到的 Try 再预留库存。
            actionMapper.insertCancelledTombstone(actionId);
            return true;
        }
        if (action.isCancelled()) {
            return true;
        }
        if (action.isConfirmed()) {
            throw new IllegalStateException("Cannot cancel a confirmed action: " + actionId);
        }
        if (!action.isTrySucceeded()) {
            throw new IllegalStateException("Action is not cancellable: " + actionId);
        }

        int updated = stockMapper.releaseReserved(
            action.getProductId(),
            action.getQuantity()
        );
        if (updated != 1) {
            throw new IllegalStateException("Reserved stock is missing: " + actionId);
        }
        if (actionMapper.updateState(actionId, "TRIED", "CANCELLED") != 1) {
            throw new IllegalStateException("Could not mark action as CANCELLED: " + actionId);
        }
        return true;
    }

    private String getActionId(BusinessActionContext context) {
        Object value = context.getActionContext("actionId");
        if (value == null) {
            throw new IllegalStateException("Missing TCC actionId");
        }
        return value.toString();
    }
}
```

### 4. 库存原子更新 SQL

使用条件更新防止并发超卖；Confirm 与 Cancel 也要约束冻结数量，避免重复确认或释放。

```sql
-- Try：可售转冻结
UPDATE stock
SET available = available - :quantity,
    frozen = frozen + :quantity
WHERE product_id = :productId
  AND available >= :quantity;

-- Confirm：冻结库存转为已售
UPDATE stock
SET frozen = frozen - :quantity
WHERE product_id = :productId
  AND frozen >= :quantity;

-- Cancel：冻结库存恢复为可售
UPDATE stock
SET available = available + :quantity,
    frozen = frozen - :quantity
WHERE product_id = :productId
  AND frozen >= :quantity;
```

应用必须检查每条 `UPDATE` 的影响行数，并在状态更新失败时让本地事务回滚。
`insertCancelledTombstone` 只写 `action_id` 和 `CANCELLED` 状态，因此 `product_id`、`quantity` 允许为空。若先 Try 后 Cancel，则这两个字段必须完整写入。

### 5. 防悬挂与状态转换

Try 遇到已有 `CANCELLED` 墓碑时必须拒绝执行；状态更新需使用条件语句并校验影响行数：

```sql
UPDATE tcc_action
SET action_state = 'CONFIRMED'
WHERE action_id = :actionId
  AND action_state = 'TRIED';
```

建议状态转换：

```text
不存在 -> TRYING -> TRIED -> CONFIRMED
不存在 -> CANCELLED（空回滚墓碑）
TRIED -> CANCELLED
```

所有重复 Confirm/Cancel 都应幂等返回；冲突状态应告警并人工排查，不可静默当作成功。

### 6. 订单服务发起全局事务

```java
@Service
public class OrderApplicationService {

    private final OrderMapper orderMapper;
    private final StockTccService stockTccService;
    private final AccountTccService accountTccService;

    public OrderApplicationService(
        OrderMapper orderMapper,
        StockTccService stockTccService,
        AccountTccService accountTccService
    ) {
        this.orderMapper = orderMapper;
        this.stockTccService = stockTccService;
        this.accountTccService = accountTccService;
    }

    @GlobalTransactional(
        name = "create-order",
        rollbackFor = Exception.class,
        timeoutMills = 60000
    )
    public void createOrder(CreateOrderCommand command) {
        orderMapper.insertPending(command.orderId(), command.userId());

        boolean stockReserved = stockTccService.tryDeduct(
            null,
            command.orderId() + ":stock",
            command.productId(),
            command.quantity()
        );
        if (!stockReserved) {
            throw new InsufficientStockException(
                command.productId(),
                command.quantity()
            );
        }

        accountTccService.tryDebit(
            command.orderId() + ":account",
            command.userId(),
            command.amount()
        );
    }
}
```

示例假设 `stockTccService`、`accountTccService` 是 Seata TCC 拦截器代理，`null` 是由拦截器填充的 `BusinessActionContext` 占位参数。拆分到独立微服务时，参与方实现部署在各自服务中；调用必须使用当前 Seata 版本支持的 Spring Cloud Alibaba/Dubbo 集成，由拦截器传播 XID 和 TCC 上下文，不能直接用未集成的 HTTP 客户端替代。

### 7. 验证回滚与重试

集成测试应运行真实 TC 和两个独立数据库，至少验证：

1. 下单成功：订单创建，库存从可售转为已售，账户扣款。
2. 库存不足：订单、库存和账户均不产生部分提交。
3. 账户 Try 失败：库存预留最终释放，订单回滚。
4. 重复 Try/Confirm/Cancel：库存不会重复扣减或释放。
5. Cancel 先于 Try：写入墓碑后，迟到 Try 被拒绝。
6. TC 暂时不可用：调用失败可观测，不能返回成功结果。

---

## 六、AT vs TCC vs Saga vs XA

| 维度 | AT | TCC | Saga | XA |
| :--- | :--- | :--- | :--- | :--- |
| 侵入性 | 低 | 高 | 中（补偿流程） | 低 |
| 性能 | 中高 | 高（无长持 DB 锁） | 高 | 低 |
| 一致性 | 较强 | 强（业务保证） | 最终 | 强 |
| 适用 | 常规多库同步 | 资金/库存高并发 | 长流程编排 | 短事务、XA 支持好 |
| 典型坑 | 全局锁热点、脏写 | 幂等与悬挂 | 补偿难写全 | 连接占用 |

Saga：一长串本地事务 + 失败逆向补偿服务，适合订单状态机长链路，而不是简单两库强一致。

---

## 七、企业级避坑清单

### 1. 脏写

- 禁止旁路改正在 AT 事务中的行（运维脚本、定时任务直连 SQL）。
- 回滚报脏写 → 停自动补偿，查审计日志后人工修数。

### 2. 全局锁与超卖

- 热点 SKU 扣库存用 AT 可能锁等待严重 → 分段库存 / TCC / Redis 预减 + 异步对账。

### 3. undo_log 膨胀

- 二阶段失败重试、TC 宕机导致日志堆积。
- 监控 `undo_log` 行数；修好 TC 后依赖重试清理。

### 4. 代理未生效

- 部分连接池/动态数据源未包到 Proxy → 分支根本没注册。
- 启动日志确认 Seata DataSource 包装；用 TC 控制台看分支列表。

### 5. 异常被“吞掉”

- `try/catch` 后不抛出 → 全局事务以为成功而 commit。
- 与 `@Transactional` 嵌套时分清本地回滚与全局回滚边界。

### 6. 超时与重试

- `timeoutMills` 过短导致误回滚；过长导致锁持有久。
- RPC 超时 < 全局事务超时，避免下游还在跑 TM 已 rollback。

---

## 八、生产部署建议

```mermaid
flowchart TB
    App1["微服务集群"] --> TC1["Seata TC"]
    App2["微服务集群"] --> TC2["Seata TC"]
    TC1 --> Store["("共享存储 DB/Redis")"]
    TC2 --> Store
    TC1 --> Nacos["注册/配置"]
    TC2 --> Nacos
```

1. TC **至少双节点** + 共享存储；与业务应用隔离部署。
2. 注册配置中心用 Nacos，和微服务同一套环境隔离（Namespace）。
3. 压测关注：全局锁等待 RT、TC CPU、undo_log 写入量。
4. 灰度：先非核心链路开 AT，再推广；准备降级开关（关 Seata 走最终一致）。

---

## 九、与消息最终一致如何选型

| 业务 | 更优解 |
| :--- | :--- |
| 下单后发积分/发短信 | 本地消息表 / 事务消息 |
| 下单必须同步扣库存扣款 | AT 或 TCC |
| 跨公司接口无法代理 DB | TCC 或人工对账 |
| 仅查询聚合 | 不需要分布式事务 |

---

## 十、总结

1. 分布式事务是最后手段；优先领域拆分与最终一致。
2. AT：低侵入默认项；吃透 [全局锁与脏写](06-seata-at-kernel.md)。
3. TCC：高并发资金类；必须幂等与防悬挂。
4. 工程关键：XID 透传、DataSource 代理、TC 高可用、超时预算。

入口层统一治理见 [Gateway](03-gateway-advanced.md)；流量防护见 [Sentinel](09-sentinel-governance.md)。
