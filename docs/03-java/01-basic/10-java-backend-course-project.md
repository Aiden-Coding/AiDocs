---
title: Java 后端课程项目：从领域模型到部署
sidebar_label: 后端课程项目
sidebar_position: 10
---

# Java 后端课程项目：从领域模型到部署

本项目把 Java 后端路线中的语言、构建、测试、数据库、Web、安全和部署串成一个可运行的订单服务。它是分阶段练习：每阶段都在同一代码库上增加能力，完成后可从本地数据库启动服务并通过 HTTP 创建、查询和取消订单。

## 项目基线与目标

- JDK 25、Spring Boot 4.2.x、Maven Wrapper；示例起点为 Spring Boot 4.2.0。
- Spring Boot 管理的依赖不单独指定版本；Maven Wrapper 固定 Maven 发行版。
- 数据库使用 PostgreSQL 17，迁移由 Flyway 管理；持久层先用 `JdbcClient`/`JdbcTemplate`，之后可按需改成 MyBatis。
- 项目拆成 `order-domain` 和 `order-app` 两个 Maven 模块。领域模块不依赖 Spring、JDBC 或 Web 框架。
- 练习范围是单体服务，不包含支付、库存扣减、真实用户注册、消息队列或多服务部署。这些可以在完成主线后作为专项扩展。

Spring Boot 4 将部分能力拆成独立 starter。创建 `order-app` 时选择 Web MVC、Validation、JDBC、Flyway、Actuator、Security 和测试依赖；数据库驱动选择 PostgreSQL。以 [Spring Boot 4.2 构建系统文档](https://docs.spring.io/spring-boot/reference/using/build-systems.html)中的依赖名称为准。

## 项目结构

```text
java-backend-course/
├── pom.xml                 # Maven 聚合父项目与 JDK/Boot 版本
├── order-domain/
│   ├── pom.xml
│   └── src/main/java/      # Order、OrderItem、Money 等领域类型
└── order-app/
    ├── pom.xml
    └── src/
        ├── main/java/      # Spring Boot、API、应用服务、JDBC
        ├── main/resources/db/migration/
        └── test/java/
```

父项目声明 `order-domain` 和 `order-app` 两个模块。`order-app` 依赖 `order-domain`，反向依赖禁止。通过 [Maven Wrapper](08-java-build-and-testing.md)统一构建，避免依赖开发者本机安装的 Maven 版本。

`order-app` 配置 Spring Boot Maven 插件以生成可执行 JAR，并将 Maven `finalName` 固定为 `order-app`，使启动和容器复制路径保持稳定。

## 业务契约

订单服务只使用 CNY，预置两种可售商品：`BOOK-001`（129.00）和 `PEN-001`（12.50）。商品价格由服务端读取，客户端不能提交或覆盖价格。创建请求中的订单归属来自已认证身份，不接受客户端传入 `customerId`。

| 操作 | 契约 |
| --- | --- |
| `GET /api/v1/products` | 返回可售商品及当前单价 |
| `POST /api/v1/orders` | 通过 `Idempotency-Key` 创建订单；每项提交商品编码和正整数数量 |
| `GET /api/v1/orders/{id}` | 读取当前用户自己的订单和价格快照 |
| `GET /api/v1/orders?page=0&size=20` | 分页列出当前用户订单，按创建时间和 ID 倒序稳定排序；`size` 最大为 100 |
| `POST /api/v1/orders/{id}/cancel` | 将 `PENDING` 订单改为 `CANCELLED`，返回更新后的订单；其他状态不能重复取消 |
| `GET /actuator/health/liveness` | 检查进程存活 |
| `GET /actuator/health/readiness` | 检查服务是否可接收流量 |

首次成功创建返回 `201 Created` 和 `Location`。同一用户、相同幂等键与相同请求体重放时返回原订单（`200 OK`，不新增数据）；同一键搭配不同请求体返回 `409 Conflict`。参数错误返回 `400`，资源不存在返回 `404`，未认证返回 `401`，已认证但无权访问返回 `403`。错误响应使用稳定错误码和字段错误，不泄露堆栈、SQL 或秘密值。

除商品目录读取和 `/actuator/health/**` 探针外，订单接口都需要认证；读写和取消操作都按当前身份检查订单归属。其他管理端点不对公网暴露。

表结构至少包含 `product`、`orders` 和 `order_item`。订单项保存创建时的商品名和单价快照；`orders` 保存用户 ID、幂等键、请求摘要、状态、总金额和创建时间。为用户与幂等键建立唯一约束，并通过事务一次性写入订单和明细。金额使用 `DECIMAL`/`BigDecimal`，不使用 `double`。

本地练习可用 Spring Security 配置两组由环境变量注入的演示用户，以验证身份和订单归属隔离；不要把演示凭据提交到代码库或暴露到公网。生产身份接入可继续学习 [Spring Security 与 OAuth2/OIDC](../04-spring/03-boot/09-oauth2-oidc-practice.md)。

用 `COURSE_AUTH_USERS_ALICE_PASSWORD` 和 `COURSE_AUTH_USERS_BOB_PASSWORD` 提供两组本地演示口令，用户名 `alice`、`bob` 分别作为订单归属 ID。应用只保存经 BCrypt 处理的口令；HTTP Basic 仅用于本地练习，生产环境应接入受支持的身份提供方。

## 分阶段实现与验收

### 阶段一：领域模型

在 `order-domain` 实现商品快照、订单项、订单和状态转换。订单创建时校验订单非空、商品有效、数量为正；总额由服务端的单价和数量计算，舍入规则固定为货币两位小数。取消只能从 `PENDING` 转到 `CANCELLED`。

**验收**：单元测试覆盖空订单、无效数量、金额边界、精确总额和非法状态转换；领域对象不能通过公开 setter 被改成不合法状态。

### 阶段二：构建与测试

为根项目和两个模块添加 POM 与 Maven Wrapper。配置统一 JDK 25 编译目标；`order-domain` 不引入 Spring，`order-app` 负责框架集成。加入 JUnit 5 测试，并为核心业务规则建立独立单元测试。快速单元测试与 PostgreSQL 集成测试分开执行：集成测试使用 Maven Failsafe 的 `integration` profile 和 Testcontainers。

**验收**：新检出的项目能通过 Wrapper 完成全量构建；单元测试不依赖个人机器上的数据库、环境变量或执行顺序；集成测试启动独立 PostgreSQL 容器；敏感配置不在仓库中。

### 阶段三：数据库与事务

用 Flyway 创建商品、订单和订单项表，并准备只供本地练习使用的商品种子数据。用参数化 SQL 和 JDBC 访问数据，在单个事务内保存订单与订单项；根据已认证用户查询订单。创建订单时重新读取商品价格，保存价格快照。

**验收**：应用可在 PostgreSQL 17 上启动并自动迁移；缺失商品或任一步写入失败时没有部分订单；重复迁移不破坏已有数据；订单查询有稳定排序和数据库分页；能读懂关键查询的执行计划。

### 阶段四：REST API、幂等与权限

实现上方 API 契约、请求 DTO 校验、统一错误处理和 Spring Security 认证。使用数据库唯一约束处理并发幂等请求，并校验重放请求摘要。列表查询限制页大小，取消订单遵守领域状态规则。

**验收**：测试覆盖 `201` 创建、同请求重放不重复建单、不同请求复用幂等键返回 `409`、无效输入 `400`、不存在资源 `404`、未认证 `401`、越权 `403`；日志中不出现密码、认证头或令牌。

### 阶段五：容器与运行诊断

添加 Docker Compose PostgreSQL 服务和应用 Dockerfile。外部注入数据库 URL 与凭据；配置非 root 用户、资源限制、优雅停机、存活与就绪检查。启用 Spring Boot 的健康探针组（`management.endpoint.health.probes.enabled=true`），通过标准输出采集日志，并暴露请求错误率、延迟、连接池和 JVM 基础指标。

**验收**：从干净环境启动数据库和应用后能创建、查询和取消订单；应用重启后数据仍在；故意停止数据库时能从健康状态和日志定位故障；恢复数据库后服务能恢复就绪。发布与回滚步骤参照[服务部署与运行基础](../03-jvm/09-java-deployment-operations.md)。

## 本地运行与端到端检查

使用 Docker Compose 在本地启动 PostgreSQL。下面的密码只用于本地练习，实际部署必须从受控密钥来源注入：

```yaml
services:
  db:
    image: postgres:17
    environment:
      POSTGRES_DB: orders
      POSTGRES_USER: course
      POSTGRES_PASSWORD: local-only-change-me
    ports:
      - "5432:5432"
    volumes:
      - orders-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U course -d orders"]
      interval: 5s
      timeout: 3s
      retries: 10

  app:
    build:
      context: .
      dockerfile: order-app/Dockerfile
    environment:
      SPRING_DATASOURCE_URL: jdbc:postgresql://db:5432/orders
      SPRING_DATASOURCE_USERNAME: course
      SPRING_DATASOURCE_PASSWORD: local-only-change-me
      COURSE_AUTH_USERS_ALICE_PASSWORD: local-only-alice-change-me
      COURSE_AUTH_USERS_BOB_PASSWORD: local-only-bob-change-me
    ports:
      - "8080:8080"
    depends_on:
      db:
        condition: service_healthy

volumes:
  orders-data:
```

`order-app/Dockerfile` 可从已打包的制品构建最小运行镜像：

```dockerfile
FROM eclipse-temurin:25-jre
WORKDIR /app
COPY order-app/target/order-app.jar /app/app.jar
USER 10001
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
```

在项目根目录启动数据库后，设置 `SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/orders`、`SPRING_DATASOURCE_USERNAME=course`、`SPRING_DATASOURCE_PASSWORD=local-only-change-me`、`COURSE_AUTH_USERS_ALICE_PASSWORD` 和 `COURSE_AUTH_USERS_BOB_PASSWORD`。依赖至少包括 Web MVC、Validation、JDBC、Flyway、Actuator、Security、`spring-boot-starter-test`，以及测试作用域的 `org.testcontainers:testcontainers-junit-jupiter` 和 `org.testcontainers:testcontainers-postgresql`；Testcontainers 依赖版本由 Spring Boot 依赖管理提供。然后构建并运行：

```bash
docker compose up -d db
./mvnw -pl order-app -am test
./mvnw -pl order-app -am -Pintegration verify
./mvnw -pl order-app -am package
java -jar order-app/target/order-app.jar
```

Windows 使用 `mvnw.cmd`。完成独立运行检查后，构建容器并启动完整环境：

```bash
docker compose up --build -d
```

服务启动后，可用以下请求创建订单。相同请求再次发送时复用 `Idempotency-Key`，应返回同一订单 ID：

```bash
curl -u alice:local-only-alice-change-me \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: course-order-001' \
  -d '{"items":[{"productCode":"BOOK-001","quantity":1},{"productCode":"PEN-001","quantity":2}]}' \
  http://localhost:8080/api/v1/orders
```

用 `curl` 或 HTTP 客户端继续验证商品查询、订单查询、分页、取消和存活/就绪端点。完整项目的集成测试应使用可重建的 PostgreSQL 环境，建议用 Testcontainers 的 PostgreSQL 与 JUnit Jupiter 模块，版本由 Spring Boot 依赖管理统一控制，不能依赖开发者手工维护的数据库状态。

## 完成标准

- 能从干净检出构建并启动多模块服务，说明领域模块和应用模块的依赖边界。
- 核心金额、校验、状态转换、事务和 HTTP 失败行为都有自动化测试。
- 数据库约束能保护幂等性和数据一致性，接口按当前用户隔离订单。
- 能检查 SQL 执行计划、健康状态、应用日志和基础运行指标。
- 能容器化启动服务、执行一次故障定位，并说明如何安全回滚。

完成主线后，可将 `JdbcClient` 替换为 [MyBatis](../05-persistence/02-mybatis-core-flow.md)，增加缓存或消息异步通知，再关联并发、可观测性和微服务专题。
