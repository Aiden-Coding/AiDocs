---
title: Spring Boot 测试体系与 Testcontainers 实战
hide_title: true
sidebar_label: 测试体系与 Testcontainers
sidebar_position: 11
---

## Spring Boot 测试体系与 Testcontainers 实战

Spring Boot 测试应按容器启动范围分层：纯逻辑使用单元测试，框架切片使用 Slice Test，外部组件使用 Testcontainers，关键主流程使用少量端到端测试。

相关：[Boot 核心原理](01-springboot-core.md)、[配置与部署](12-config-deployment.md)、[可观测性](10-actuator-observability.md)。

---

## 一、测试金字塔

| 类型 | 启动范围 | 典型工具 | 使用比例 |
| :--- | :--- | :--- | :--- |
| 单元测试 | 无 Spring 容器 | JUnit、Mockito、AssertJ | 多 |
| MVC Slice | Web 切片 | MockMvc、`@WebMvcTest` | 中 |
| 持久层 Slice | JPA/MyBatis 切片 | `@DataJpaTest`、容器数据库 | 中 |
| 容器集成测试 | Spring 容器加真实依赖 | Testcontainers | 少 |
| 端到端测试 | 完整应用和依赖 | HTTP 客户端、浏览器 | 少量 |

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-test</artifactId>
    <scope>test</scope>
</dependency>
<dependency>
    <groupId>org.testcontainers</groupId>
    <artifactId>junit-jupiter</artifactId>
    <scope>test</scope>
</dependency>
```

---

## 二、单元测试

单元测试只验证业务对象，不启动 Spring。

```java
@ExtendWith(MockitoExtension.class)
class OrderServiceTest {

    @Mock
    OrderRepository repository;

    @InjectMocks
    OrderService service;

    @Test
    void rejectDuplicateOrder() {
        when(repository.existsByOrderNo("A100"))
            .thenReturn(true);

        assertThatThrownBy(() -> service.create("A100"))
            .isInstanceOf(DuplicateOrderException.class);

        verify(repository, never()).save(any());
    }
}
```

---

## 三、MockMvc 测试

```java
@WebMvcTest(OrderController.class)
class OrderControllerTest {

    @Autowired
    MockMvc mockMvc;

    @MockitoBean
    OrderService orderService;

    @Test
    void createOrder() throws Exception {
        mockMvc.perform(post("/orders")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"orderNo":"A100","amount":100}
                    """))
            .andExpect(status().isCreated())
            .andExpect(header().exists("Location"));
    }
}
```

MVC 测试应验证状态码、响应结构、参数校验和异常映射，不重复测试业务方法内部逻辑。

---

## 四、Testcontainers

```java
@SpringBootTest
@Testcontainers
class OrderIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres =
        new PostgreSQLContainer<>("postgres:17-alpine");

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    @Autowired
    OrderRepository repository;

    @Test
    void persistAndFindOrder() {
        repository.save(new Order("A100", 100));

        assertThat(repository.findByOrderNo("A100")).isPresent();
    }
}
```

CI 需要 Docker 或兼容容器运行时。无法保证容器环境时，分离外部依赖测试与普通单元测试执行。

---

## 五、异步与事务测试

异步任务测试应等待真实结果，不使用固定睡眠。

```java
await().atMost(Duration.ofSeconds(5))
    .untilAsserted(() ->
        assertThat(outboxRepository.findUnpublished()).isEmpty()
    );
```

事务测试注意：

- `@Transactional` 测试默认回滚。
- 异步线程看不到测试事务中的未提交数据。
- 消息监听器和远程调用应使用独立验证边界。
- Flyway、数据库时区与字符集应与生产环境一致。

---

## 六、测试隔离原则

- 随机端口代替固定端口。
- 避免依赖本机 Redis、Nacos 和数据库。
- 不在测试中读取生产密钥。
- 文件、时间、随机数使用可控抽象。
- 并行测试不要共享静态容器状态。
- 性能测试和常规单元测试分离执行。
