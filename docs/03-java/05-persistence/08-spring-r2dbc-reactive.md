---
title: Spring R2DBC 响应式持久化
hide_title: true
sidebar_label: R2DBC 响应式持久化
sidebar_position: 7
---

## Spring R2DBC 响应式持久化

R2DBC 为响应式数据库访问提供非阻塞驱动，但不能自动消除 SQL、事务和连接池瓶颈。只有确定存在异步 I/O 和背压收益时才选择 R2DBC；JDBC/JPA 更适合常规同步业务。

---

## 一、R2DBC 与 JDBC

| 特性 | JDBC/JPA | R2DBC |
|:---|:---|:---|
| 模型 | 阻塞线程等待 I/O | 响应式数据流 |
| 线程模型 | Servlet / 虚拟线程 | Reactor Event Loop |
| 事务 | 线程绑定事务上下文 | Reactor Context |
| 生态 | 成熟、工具丰富 | 新型、数据库能力差异大 |
| 适用 | 常规 CRUD、复杂关系、批处理 | 高并发 I/O、响应式微服务 |

不要在响应式链路中混入 JDBC、阻塞文件 I/O 或传统事务代码。否则 Event Loop 线程被阻塞，背压和吞吐优势会被抵消。

---

## 二、依赖与配置

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-data-r2dbc</artifactId>
</dependency>
<dependency>
    <groupId>org.postgresql</groupId>
    <artifactId>r2dbc-postgresql</artifactId>
</dependency>
```

```yaml
spring:
  r2dbc:
    url: r2dbc:postgresql://db.example.com:5432/orders
    username: ${DB_USER}
    password: ${DB_PASSWORD}
    pool:
      enabled: true
      initial-size: 5
      max-size: 20
      max-idle-time: 30m
```

数据库连接池应根据数据库连接上限、请求并发和下游延迟设置；不是越大越好。

---

## 三、Entity 与 Repository

```java
@Table("orders")
record OrderEntity(
    @Id @Column("id") Long id,
    @Column("user_id") Long userId,
    @Column("status") String status
) {}

public interface OrderRepository
    extends ReactiveCrudRepository<OrderEntity, Long> {

    Flux<OrderEntity> findByUserIdAndStatus(Long userId, String status);
}
```

R2DBC 选择约束：

- 不依赖 Hibernate 注解、一级缓存或延迟加载。
- Entity 显式映射列名和构造方式。
- 复杂关系通常使用 DTO、显式 SQL 或聚合查询。
- 分页和排序必须携带稳定排序键。

---

## 四、响应式查询

```java
@Service
public class OrderQueryService {

    private final DatabaseClient databaseClient;

    public OrderQueryService(DatabaseClient databaseClient) {
        this.databaseClient = databaseClient;
    }

    public Flux<OrderView> findPending(Long userId) {
        return databaseClient.sql("""
                select id, status
                from orders
                where user_id = :userId
                  and status = 'PENDING'
                order by id
            """)
            .bind("userId", userId)
            .map((row, metadata) -> new OrderView(
                row.get("id", Long.class),
                row.get("status", String.class)
            ))
            .all();
    }
}
```

响应式 SQL 应仍遵循：

- 显式列，不使用 `SELECT *`。
- 参数绑定，不拼接用户输入。
- 索引覆盖过滤和排序字段。
- 分页边界和游标。
- 避免一次性 `collectList()` 载入无限流。

---

## 五、事务

```java
@Service
public class OrderCommandService {

    private final TransactionalOperator transactionOperator;
    private final OrderRepository orderRepository;

    public Mono<OrderEntity> changeStatus(Long id, String status) {
        Mono<OrderEntity> operation = orderRepository.findById(id)
            .switchIfEmpty(Mono.error(new IllegalArgumentException("Order not found")))
            .flatMap(order -> orderRepository.save(
                new OrderEntity(order.id(), order.userId(), status)
            ));

        return transactionOperator.transactional(operation);
    }
}
```

事务在响应式流订阅阶段建立，必须保证整个操作链都处于同一个 Reactor 上下文。不要调用阻塞方法或在事务外发送副作用。

---

## 六、分页与背压

```java
public Flux<OrderEntity> page(Long userId, int size, long lastId) {
    return databaseClient.sql("""
            select id, user_id, status
            from orders
            where user_id = :userId and id > :lastId
            order by id
            limit :size
        """)
        .bind("userId", userId)
        .bind("lastId", lastId)
        .bind("size", size)
        .mapProperties(OrderEntity.class)
        .all();
}
```

游标分页比 offset 更适合响应式无限列表和大表。客户端取消订阅后应停止数据库读取和后续业务处理。

---

## 七、迁移与数据库兼容

R2DBC 使用 SQL migration 工具不会改变数据库结构：

- Flyway/Liquibase 可管理表和索引。
- Migration 在应用启动前或独立发布阶段执行。
- 每个数据库驱动支持的类型和事务能力可能不同。
- 批量写入、锁、返回值和序列行为应做兼容测试。

---

## 八、故障排查

常见问题：

- JDBC 阻塞调用混入响应式链路。
- 未使用背压就收集无限流。
- 连接池耗尽或获取超时。
- Entity 映射缺少列名或构造器兼容。
- 事务提交在异步链外。
- SQL 顺序和分页不稳定。
- 缺少取消和超时传播。

排查指标：

- 活跃、空闲、等待和超时连接。
- 查询延迟和慢查询。
- Reactor 线程阻塞或丢弃。
- 取消、超时和重试。
- 数据库锁、连接数和慢查询日志。
