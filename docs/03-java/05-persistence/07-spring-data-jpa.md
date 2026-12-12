---
title: Spring Data JPA 与 Hibernate 实战
hide_title: true
sidebar_label: Spring Data JPA
sidebar_position: 6
---

## Spring Data JPA 与 Hibernate 实战

JPA 是持久化规范，Hibernate 是常见实现，Spring Data JPA 提供 Repository 抽象。生产使用应同时理解实体状态、事务边界、SQL、缓存和数据库约束，不能只依赖方法名生成查询。

---

## 一、实体与映射

```java
@Entity
@Table(
    name = "orders",
    indexes = @Index(name = "idx_orders_user_id", columnList = "user_id")
)
public class OrderEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false, length = 64)
    private String status;

    @Version
    private long version;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
}
```

实体规则：

- 优先使用合适的主键生成策略，分布式场景可使用 ULID、UUID 或数据库序列。
- 不让数据库实体直接暴露给 Controller。
- 不在实体中放大量业务计算或远程调用。
- 等价字段使用显式列名，避免驼峰命名和数据库方言差异。
- 并发更新使用 `@Version` 乐观锁或数据库原子语句。

---

## 二、Repository 查询

```java
public interface OrderRepository extends JpaRepository<OrderEntity, Long> {

    List<OrderEntity> findByUserIdAndStatus(Long userId, String status);

    @Query("""
        select o
        from OrderEntity o
        where o.userId = :userId
          and o.status = :status
        """)
    List<OrderEntity> findPendingOrders(
        @Param("userId") Long userId,
        @Param("status") String status
    );
}
```

复杂查询优先：

1. 命名查询或派生方法，但不要让方法名过度复杂。
2. `@Query` 和参数绑定。
3. Specification 或 Querydsl/JOOQ 等类型安全动态查询。
4. 原生 SQL，但需明确方言、分页和索引。

`findAll()` 和无边界派生查询可能一次加载大量数据，业务接口应使用分页、游标或条件过滤。

---

## 三、关联关系与 N+1

```java
@Entity
public class UserEntity {

    @Id
    private Long id;

    @OneToMany(mappedBy = "user", fetch = FetchType.LAZY)
    private List<OrderEntity> orders = new ArrayList<>();
}
```

解决方案：

```java
@EntityGraph(attributePaths = "orders")
@Query("select u from UserEntity u where u.id = :id")
Optional<UserEntity> findWithOrders(@Param("id") Long id);
```

或者使用 `JOIN FETCH`：

```java
@Query("""
    select distinct u
    from UserEntity u
    left join fetch u.orders
    where u.id = :id
    """)
Optional<UserEntity> findWithOrders(Long id);
```

分页关联集合时应避免笛卡尔积或在内存中分页。更稳妥的方式是先分页主实体，再分批加载关联或使用投影查询。

---

## 四、事务与修改

```java
@Service
public class OrderService {

    private final OrderRepository orderRepository;

    public OrderService(OrderRepository orderRepository) {
        this.orderRepository = orderRepository;
    }

    @Transactional
    public void changeStatus(Long id, String status) {
        OrderEntity order = orderRepository.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Order not found"));

        order.setStatus(status);
    }
}
```

事务原则：

- Controller 不承载事务边界和持久化细节。
- Service 方法明确只读事务 `readOnly = true`。
- 长事务不调用远程 RPC、消息发送或文件 I/O。
- 内部方法调用不会触发另一个 `@Transactional` Proxy。
- 乐观锁冲突应映射为可重试或业务冲突。

---

## 五、Hibernate 运行时监控

```yaml
spring:
  jpa:
    open-in-view: false
    properties:
      hibernate:
        generate_statistics: false
  datasource:
    hikari:
      maximum-pool-size: 20
```

生产检查：

- 是否存在 N+1 查询和慢查询。
- 是否意外加载懒加载集合到事务外。
- 是否启用了批量写入和合适的批量大小。
- 是否存在脏检查更新全表或全量字段。
- 是否正确使用二级缓存，避免缓存一致性问题。

---

## 六、数据库迁移

实体字段变化应通过 Flyway 或 Liquibase 迁移：

```sql
ALTER TABLE orders ADD COLUMN paid_at timestamp NULL;
CREATE INDEX idx_orders_paid_at ON orders(paid_at);
```

禁止用 `ddl-auto=update` 管理生产库结构。迁移应支持备份、回滚、灰度兼容和大表在线变更策略。
