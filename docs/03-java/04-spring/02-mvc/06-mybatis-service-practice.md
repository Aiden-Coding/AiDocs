---
title: MVC 应用中的 MyBatis 数据访问实践
hide_title: true
sidebar_label: MVC + MyBatis 服务实践
sidebar_position: 6
---

## MVC 应用中的 MyBatis 数据访问实践

Web 层、Service 层和 Mapper 层应分别处理 HTTP 协议、业务事务和数据库映射。把分页、异常和事务边界放错位置，会产生重复查询、脏读、越权或无效回滚。

内核参考：[Spring + MyBatis 集成](../01-core/12-mybatis-spring-integration.md)、[Spring MVC 原理](01-springmvc-principles.md)、[Spring 声明式事务](../01-core/05-transaction.md)。

---

## 一、分层职责

```mermaid
flowchart TD
    A[HTTP Controller] --> B[Service]
    B --> C[Mapper]
    C --> D[(Database)]
    B --> E[DTO / Domain / Result]
    E --> A
```

| 层 | 应做 | 不应做 |
| :--- | :--- | :--- |
| Controller | 参数校验、鉴权、状态码、响应转换 | 拼接动态 SQL、直接提交事务 |
| Service | 业务规则、事务边界、跨 Mapper 协调 | 暴露持久化实体或泄露数据库异常 |
| Mapper | SQL、参数映射、结果映射 | 做复杂业务判断 |

Controller 不应直接注入多个 Mapper。业务流由 Service 组织，便于事务和重复使用。

---

## 二、请求到持久化的代码骨架

```java
@RestController
@RequestMapping("/orders")
public class OrderController {

    private final OrderService orderService;

    @PostMapping
    public ResponseEntity<OrderResponse> create(
        @Valid @RequestBody CreateOrderRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(orderService.create(request));
    }
}

@Service
public class OrderService {

    private final OrderMapper orderMapper;
    private final StockMapper stockMapper;

    @Transactional
    public OrderResponse create(CreateOrderRequest request) {
        validateSku(request.skuId());

        int affected = stockMapper.decrease(
            request.skuId(),
            request.quantity()
        );
        if (affected != 1) {
            throw new StockUnavailableException(request.skuId());
        }

        Order order = request.toOrder();
        orderMapper.insert(order);
        return OrderResponse.from(order);
    }
}
```

事务入口放在公开的 Service 方法上。条件判断和业务异常应在事务边界内，保证扣库存和订单创建一起提交或回滚。

---

## 三、分页与排序

分页参数应由白名单排序字段和固定方向约束：

```java
public record PageRequest(
    @Min(1) Integer page,
    @Min(1) @Max(100) Integer size,
    String sort
) {}
```

```xml
<select id="search" resultMap="OrderResult">
  SELECT id, order_no, status, amount, created_at
  FROM orders
  <where>
    <if test="keyword != null and keyword != ''">
      AND order_no LIKE CONCAT(#{keyword}, '%')
    </if>
  </where>
  ORDER BY created_at DESC
  LIMIT #{offset}, #{size}
</select>
```

排序字段不能直接拼接用户值：

```java
private static final Map<String, String> SORT_COLUMNS =
    Map.of(
        "createdAt", "created_at",
        "amount", "amount"
    );
```

深分页应使用游标或时间范围，不使用越来越大的 `OFFSET`。统计总数与查询分页可分接口或异步执行，避免每次请求都做无必要全表计数。

---

## 四、结果映射与 N+1

优先一次 JOIN 显式映射，避免循环调用子查询：

```xml
<resultMap id="OrderDetailMap" type="OrderDetail">
  <id property="id" column="order_id"/>
  <result property="orderNo" column="order_no"/>
  <collection property="items" ofType="OrderItem">
    <id property="id" column="item_id"/>
    <result property="skuId" column="sku_id"/>
    <result property="quantity" column="quantity"/>
  </collection>
</resultMap>

<select id="selectDetail" resultMap="OrderDetailMap">
  SELECT o.id AS order_id,
         o.order_no,
         i.id AS item_id,
         i.sku_id,
         i.quantity
  FROM orders o
  LEFT JOIN order_items i ON i.order_id = o.id
  WHERE o.id = #{id}
</select>
```

嵌套 `collection select=` 很容易形成 N+1。只有数据量明显、子查询可缓存且前端确实需要时才使用，仍需在日志或 SQL 报告中验证查询次数。

---

## 五、只读查询与事务传播

只读查询应缩小事务范围：

```java
@Transactional(readOnly = true)
public OrderDetail findDetail(Long id) {
    return orderMapper.selectDetail(id);
}
```

常见传播选择：

| 场景 | 传播模式 | 注意 |
| :--- | :--- | :--- |
| 正常主业务 | `REQUIRED` | 加入已有事务，回滚会影响外层 |
| 独立审计日志 | `REQUIRES_NEW` | 单独提交，可能晚于主事务 |
| MQ、历史不一致容忍 | `REQUIRES_NEW` | 明确幂等和失败补偿 |
| 只读查询 | `SUPPORTS` 或 `REQUIRED(readOnly=true)` | 不把批量写放在只读事务 |

不要依赖 `REQUIRES_NEW` 保存关键业务结果作为补偿。如果主事务回滚，外部副作用可能已经不可撤销。

---

## 六、异常和状态码

数据库约束冲突应转换成稳定业务异常，而不是直接透传实现细节：

```java
@ExceptionHandler(BizException.class)
ProblemDetail handleBiz(BizException ex, HttpServletRequest request) {
    ProblemDetail problem =
        ProblemDetail.forStatusAndDetail(
            HttpStatus.CONFLICT,
            ex.getMessage()
        );
    problem.setProperty("traceId", MDC.get("traceId"));
    return problem;
}
```

推荐响应：

- 参数或状态冲突：409 或 422。
- 查询对象不存在：404。
- 并发更新失败：409 或重试提示。
- 数据完整性或唯一键冲突：转成明确业务错误。
- 数据库不可用：503，不向客户端暴露 SQL 和堆栈。

---

## 七、生产排障清单

1. 慢请求先看 SQL 和参数，再看事务是否被长外部调用占用。
2. 超过预期的查询次数：检查 JOIN、懒加载、N+1 和循环 Mapper 调用。
3. 数据未回滚：检查自调用代理、异常类型、传播模式和异常是否被捕获。
4. 超时或死锁：检查锁顺序、更新范围、索引和重试幂等性。
5. 分页漏数据：确认排序值唯一，深分页改游标。
6. 响应慢但数据库快：检查序列化、下游调用和慢日志之外的业务逻辑。

Boot 部署配置见 [Spring Boot + MyBatis 集成](../03-boot/13-mybatis-springboot.md)。
