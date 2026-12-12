---
title: Spring Boot 与 MyBatis 集成与生产配置
hide_title: true
sidebar_label: Spring Boot + MyBatis
sidebar_position: 13
---

## Spring Boot 与 MyBatis 集成与生产配置

Spring Boot 通过 `mybatis-spring-boot-starter` 自动装配数据源、`SqlSessionFactory`、`SqlSessionTemplate` 和 Mapper 扫描。生产使用重点是数据源边界、事务管理、插件、迁移工具、慢 SQL 和多实例一致性。

相关：[Boot 自动装配](08-springboot-conditional-autoconfig.md)、[MVC 数据访问实践](../02-mvc/06-mybatis-service-practice.md)、[MyBatis 插件与缓存](../../05-persistence/03-mybatis-cache-plugin.md)。

---

## 一、基础依赖与配置

```xml
<dependency>
    <groupId>org.mybatis.spring.boot</groupId>
    <artifactId>mybatis-spring-boot-starter</artifactId>
</dependency>
<dependency>
    <groupId>com.mysql</groupId>
    <artifactId>mysql-connector-j</artifactId>
    <scope>runtime</scope>
</dependency>
```

```yaml
spring:
  datasource:
    url: jdbc:mysql://mysql:3306/app?useSSL=true&serverTimezone=UTC
    username: ${DB_USERNAME}
    password: ${DB_PASSWORD}
    hikari:
      maximum-pool-size: 20
      minimum-idle: 5
      connection-timeout: 3000
      validation-timeout: 1000
      max-lifetime: 1700000

mybatis:
  mapper-locations: classmapper/**/*.xml
  type-aliases-package: com.example.app.domain
  configuration:
    map-underscore-to-camel-case: true
    default-fetch-size: 100
```

数据源配置优先使用环境变量或外部 Secret，不把账号密码提交到仓库。池大小应根据数据库连接上限和并发请求量估算，而不是盲目设成很大。

---

## 二、自动装配链路

Starter 在条件匹配后自动装配：

```mermaid
flowchart TD
    A["HikariDataSourceAutoConfiguration"] --> B[DataSource]
    B --> C["MybatisAutoConfiguration"]
    C --> D["SqlSessionFactory"]
    D --> E["SqlSessionTemplate"]
    E --> F["MapperScannerRegistrar"]
    F --> G[Mapper 接口代理]
```

关键条件包括：

- 类路径存在 `SqlSessionFactory` 和 `SqlSessionFactoryBean`。
- 容量中至少存在一个 `DataSource`。
- Mapper 扫描配置或接口扫描入口可用。
- 没有用户自定义 `SqlSessionFactory` 时才接管默认配置。

用户自定义：

```java
@Configuration
@MapperScan("com.example.app.mapper")
public class MyBatisConfig {

    @Bean
    public ConfigurationCustomizer configurationCustomizer() {
        return configuration -> {
            configuration.setMapUnderscoreToCamelCase(true);
        };
    }
}
```

`@MapperScan` 只应该放在主配置中一次，多个数据源场景需要按库分组扫描。

---

## 三、XML 与注解映射

XML 适合复杂动态 SQL、联表和大型查询；注解适合简单增删改查。

```java
@Mapper
public interface OrderMapper {

    @Select("""
        SELECT id, order_no, status
        FROM orders
        WHERE id = #{id}
        """)
    Order selectById(@Param("id") Long id);
}
```

```xml
<select id="search" resultMap="OrderRow">
  SELECT id, order_no, status, amount
  FROM orders
  <where>
    <if test="status != null">
      AND status = #{status}
    </if>
  </where>
  ORDER BY id DESC
  LIMIT #{offset}, #{size}
</select>
```

同一 Mapper 不要同时维护相同 SQL 的 XML 和注解版本。复杂结果映射优先 XML，接口方法保持清晰。

---

## 四、多数据源

多数据源至少拆分工厂、模板和事务管理器：

```java
@Configuration
@MapperScan(
    basePackages = "com.example.app.mapper.order",
    sqlSessionTemplateRef = "orderSqlSessionTemplate"
)
public class OrderMyBatisConfig {

    @Bean
    @ConfigurationProperties("app.datasource.order")
    public DataSourceProperties orderDataSourceProperties() {
        return new DataSourceProperties();
    }

    @Bean
    public DataSource orderDataSource(
        @Qualifier("orderDataSourceProperties")
        DataSourceProperties properties
    ) {
        return properties.initializeDataSourceBuilder().build();
    }
}
```

每一组都应绑定：

- 独立 `SqlSessionFactory`。
- 独立 `SqlSessionTemplate`。
- 独立 Mapper 扫描包。
- 独立 `PlatformTransactionManager`。
- 注入点使用 `@Qualifier`。

跨库业务不要假设本地事务是全局原子事务。需要分布式一致性时使用消息、可靠事件、补偿或 XA，而不是简单声明多个事务。

---

## 五、插件与拦截器

插件应只做横切关注点：

```java
@Configuration
public class MyBatisPluginConfig {

    @Bean
    public Interceptor traceInterceptor() {
        return new TraceInterceptor();
    }
}
```

常见插件：

- 分页插件：限制最大分页，避免超大页影响数据库。
- 慢 SQL：采集语句、参数脱敏和耗时指标。
- 租户隔离：校验租户上下文，避免列名和白名单拼接错误。
- 多数据源路由：在入口明确切库，不让业务 Mapper 猜测数据源。

插件内部不要执行数据库查询，也不要修改 SQL 而没有可审计的白名单和测试。

---

## 六、数据库迁移与启动一致性

启动时运行 Flyway 或 Liquibase，保证 Schema 与应用版本兼容：

```yaml
spring:
  flyway:
    enabled: true
    locations: classpath:db/migration
```

部署采用前向兼容：

1. 新列先允许为空或设置默认值。
2. 旧版本应用和新版本应用暂时共存。
3. 新应用开始读写新字段。
4. 数据回填完成后再收紧约束。
5. 不在一次发布中同时删除列和旧字段代码。

---

## 七、可观测性与生产排障

建议暴露：

- Hikari 活跃连接、等待连接、超时和空闲连接。
- MyBatis 或数据访问层查询耗时与异常数。
- 慢 SQL 的脱敏摘要和 trace ID。
- 数据库连接池饱和与数据库连接上限。
- 应用实例、数据源和事务提交回滚指标。

```text
请求超时
  -> HTTP 线程是否等待数据库连接
  -> Hikari 是否达到 maximumPoolSize
  -> SQL 是否缺索引或被行锁阻塞
  -> 下游事务是否持有连接过久
  -> 数据源是否指向错误实例
```

排障清单：

1. `Mapper` 未找到：检查扫描包、`mapper-locations` 和 JAR 内资源路径。
2. 连接池耗尽：检查事务和外部调用是否持有连接过久。
3. 慢分页：检查 `LIMIT/OFFSET`、排序索引和深分页。
4. 缓存数据不一致：确认二级缓存关闭或使用可失效分布式缓存。
5. 本地正常、生产异常：比对时区、字符集、事务隔离级别、连接参数和数据库版本。
6. 多实例报错：检查每实例配置、文件资源和数据库迁移状态是否一致。

完整执行链路见 [MyBatis 核心组件与 SQL 执行全流程](../../05-persistence/02-mybatis-core-flow.md)；缓存和插件进一步见 [缓存与插件原理](../../05-persistence/03-mybatis-cache-plugin.md)。
