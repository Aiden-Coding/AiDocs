---
title: Spring 与 MyBatis 集成内核
hide_title: true
sidebar_label: Spring + MyBatis 集成内核
sidebar_position: 12
---

## Spring 与 MyBatis 集成内核

Spring 与 MyBatis 的集成点是把原生 MyBatis 的 `SqlSessionFactory`、事务绑定和 Mapper 代理接入 Spring 容器。理解 Bean 创建、代理生命周期和事务同步后，才能排查一级缓存失效、未提交事务、Mapper 注入失败和多数据源串线。

原理串联：[MyBatis 执行流程](../../05-persistence/02-mybatis-core-flow.md)、[Spring IoC 与 AOP](02-ioc-aop.md)、[声明式事务](05-transaction.md)。

---

## 一、集成链路

```mermaid
flowchart LR
    A["@MapperScan / MapperScannerConfigurer"] --> B[扫描 Mapper 接口]
    B --> C["MapperFactoryBean"]
    C --> D["SqlSessionTemplate"]
    D --> E["SqlSession / Executor"]
    E --> F["DataSource"]
    G["SqlSessionFactoryBean"] --> D
    G --> H["SqlSessionFactory"]
    H --> E
    I["Spring TransactionManager"] --> D
```

核心组件职责：

| 组件 | 作用 |
| :--- | :--- |
| `SqlSessionFactoryBean` | 构建并暴露原生 `SqlSessionFactory` |
| `SqlSessionTemplate` | 线程安全门面，代理每次操作绑定的 `SqlSession` |
| `MapperFactoryBean` | 为单个 Mapper 接口创建代理 Bean |
| `MapperScannerConfigurer` | 扫描接口并批量注册 `MapperFactoryBean` |
| `SpringManagedTransactionFactory` | 让 JDBC 连接与 Spring 事务同步 |

---

## 二、`SqlSessionFactoryBean` 创建过程

`SqlSessionFactoryBean` 实现 `FactoryBean<SqlSessionFactory>` 和初始化回调。容器通过它创建原生工厂：

```java
@Configuration
public class MyBatisConfig {

    @Bean
    public SqlSessionFactory sqlSessionFactory(DataSource dataSource)
        throws Exception {
        SqlSessionFactoryBean factory = new SqlSessionFactoryBean();
        factory.setDataSource(dataSource);
        factory.setTypeAliasesPackage("com.example.app.domain");
        return factory.getObject();
    }
}
```

创建时会完成：

1. 建立 `XMLConfigBuilder` 或直接使用提供的 `Configuration`。
2. 注册别名、类型处理器、插件和映射文件。
3. 创建 `Configuration` 和所有 `MappedStatement`。
4. 使用 `SpringManagedTransactionFactory` 包装数据库事务。
5. 构建可供容器共享的 `SqlSessionFactory`。

不要在请求期重复创建 `SqlSessionFactory`。工厂和 XML 映射属于启动期成本，应该只注册一次。

---

## 三、Mapper 如何注册成 Spring Bean

`@MapperScan` 会扫描接口并通过 `MapperScannerRegistrar` 注册代理。等价于批量注册 `MapperFactoryBean`：

```java
@SpringBootApplication
@MapperScan("com.example.app.mapper")
public class Application {
    public void main(String[] args) {
        SpringApplication.run(Application.class, args);
    }
}
```

接口本身没有实现类，注册流程是：

```text
扫描 @Mapper/MapperScan 接口
  -> 注册 MapperFactoryBean
  -> 注入 SqlSessionTemplate
  -> getObject() 调用 SqlSession.getMapper()
  -> JDK 动态代理 MapperProxy
  -> Spring 容器暴露 Mapper 接口 Bean
```

常见失败：

- `Invalid bound statement`：XML namespace 与接口全限定名不一致，或映射文件未被扫描。
- `No qualifying bean`：接口不在扫描包内，或未配置 `@MapperScan`。
- 参数绑定失败：多参数缺少 `@Param`。
- Mapper 注入成功但操作串到错误库：检查多个 `SqlSessionTemplate`、`@Qualifier` 和事务管理器绑定。

---

## 四、`SqlSessionTemplate` 与线程安全

原生 `SqlSession` 不保证线程安全，不能作为 Singleton Bean共享。`SqlSessionTemplate` 提供线程安全门面，每个代理方法执行时从 Spring 事务或线程绑定的同步器中取得可用会话：

```java
SqlSessionHolder holder =
    (SqlSessionHolder) TransactionSynchronizationManager
        .getResource(sqlSessionFactory);

if (holder != null) {
    SqlSession session = holder.getSqlSession();
    // 当前事务复用同一 SqlSession 和 JDBC Connection
}
```

同一 Spring 事务内：

- 多次 Mapper 调用复用同一个数据库连接。
- 一级缓存可跨同事务中的多个调用复用。
- 提交或回滚由 Spring 事务管理器统一负责。
- 请求结束后会关闭或解绑会话，不应手动持有跨请求的 `SqlSession`。

---

## 五、事务同步

Spring 和 MyBatis 都管理事务时容易形成冲突。标准集成由 Spring `PlatformTransactionManager` 统一提交：

```java
@Service
public class OrderService {

    private final OrderMapper orderMapper;
    private final StockMapper stockMapper;

    @Transactional
    public void create(Order order, int quantity) {
        orderMapper.insert(order);
        stockMapper.decrease(order.getSkuId(), quantity);
    }
}
```

`SpringManagedTransaction` 将 JDBC 连接交给 Spring 管理：

```mermaid
sequenceDiagram
    participant Tx as Spring Transaction
    participant Mapper as Mapper
    participant ST as SqlSessionTemplate
    participant DB as DataSource

    Tx->>DB: 获取或绑定 Connection
    Tx->>ST: 注册 SqlSessionHolder
    Mapper->>ST: insert/update
    ST->>DB: 使用事务中的 Connection
    Tx->>DB: commit / rollback
    Tx->>ST: 解绑 SqlSessionHolder
```

事务边界与缓存边界应保持一致：

- 在代理对象外部调用自调用方法时，内部 `@Transactional` 不会生效。
- 不在 Mapper 内提交或回滚。
- 异步线程默认不继承测试或请求事务，跨线程数据应重新确认。
- 多数据源事务需要明确使用 Chained/XA 模式，避免单方法声明多个独立事务却假设原子提交。

---

## 六、异常转换

MyBatis 原生异常通常继承 `PersistenceException`。Spring 持久层模板会把数据库异常映射成 `DataAccessException` 的子类，使业务层按一致语义处理。

```java
@ControllerAdvice
class PersistenceAdvice {

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<ProblemDetail> handleConflict(
        DataIntegrityViolationException ex
    ) {
        return ResponseEntity.status(HttpStatus.CONFLICT).build();
    }
}
```

不要把数据库异常直接展示给前端。对唯一键冲突、外键冲突、超时和死锁分别映射，并保留日志中的 trace ID。

---

## 七、排障清单

1. Mapper 未注入：确认扫描包、接口是否为抽象接口、`SqlSessionFactory` 是否初始化。
2. XML 不生效：检查 namespace、映射位置和 `mapper-locations`。
3. 一级缓存异常：确认是否跨越提交、回滚或不同事务方法。
4. 多数据源串线：检查 `SqlSessionFactory`、`SqlSessionTemplate`、事务管理器的 `@Qualifier`。
5. 插件不触发：确认插件在 `SqlSessionFactoryBean` 初始化前注册，并检查拦截签名。
6. 事务不回滚：检查异常是否落在 `RuntimeException` 范围、代理是否穿透，以及 rollback-only 状态。

掌握这条链路后，可继续阅读 [MVC 层持久化实践](../02-mvc/06-mybatis-service-practice.md) 和 [Spring Boot 集成实践](../03-boot/13-mybatis-springboot.md)。
