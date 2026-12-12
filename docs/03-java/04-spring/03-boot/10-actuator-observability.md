---
title: Spring Boot Actuator 与可观测性实战
hide_title: true
sidebar_label: Actuator 与可观测性
sidebar_position: 10
---

## Spring Boot Actuator 与可观测性实战

可观测性解决运行时的健康、延迟、吞吐与故障定位问题。Spring Boot 通过 Actuator 暴露运行状态，通过 Micrometer 收集指标，通过 tracing 培养跨服务请求链路。

相关：[Boot 高级特性](05-springboot-advanced.md)、[Spring Security](07-spring-security-architecture.md)、[微服务可观测性](../04-cloud/11-microservices-observability.md)。

---

## 一、基础接入

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-actuator</artifactId>
</dependency>
<dependency>
    <groupId>io.micrometer</groupId>
    <artifactId>micrometer-tracing-bridge-brave</artifactId>
</dependency>
<dependency>
    <groupId>io.zipkin.reporter2</groupId>
    <artifactId>zipkin-reporter-brave</artifactId>
</dependency>
```

```yaml
management:
  endpoints:
    web:
      exposure:
        include: health,info,metrics,prometheus
  endpoint:
    health:
      show-details: when-authorized
      probes:
        enabled: true
  tracing:
    sampling:
      probability: 0.1
```

生产环境不要把堆、环境变量或未授权的管理端点暴露到公网。

---

## 二、健康检查

`HealthIndicator` 描述应用依赖是否可用。数据库、Redis、消息中间件和外部接口都可以使用独立健康检查，但不应让短暂抖动直接影响所有实例流量。

```java
@Component
public class PaymentGatewayHealthIndicator implements HealthIndicator {

    private final PaymentGateway gateway;

    public PaymentGatewayHealthIndicator(PaymentGateway gateway) {
        this.gateway = gateway;
    }

    @Override
    public Health health() {
        long started = System.nanoTime();
        boolean reachable = gateway.isReachable();
        long millis = Duration.ofNanos(System.nanoTime() - started).toMillis();

        if (!reachable) {
            return Health.down()
                .withDetail("latency_ms", millis)
                .withDetail("dependency", "payment-gateway")
                .build();
        }
        return Health.up()
            .withDetail("latency_ms", millis)
            .build();
    }
}
```

Kubernetes 使用：

- `livenessState`：进程是否需要重启。
- `readinessState`：实例是否可以接收流量。
- 不把下游依赖故障直接当作 Liveness。

---

## 三、Micrometer 指标

指标应使用低基数标签。不要把用户 ID、订单号或完整 URL 放入 `tag`。

```java
@Component
public class OrderMetrics {

    private final Counter failedOrders;
    private final Timer paymentTimer;

    public OrderMetrics(MeterRegistry registry) {
        failedOrders = registry.counter(
            "orders.failed",
            "reason", "payment"
        );
        paymentTimer = registry.timer(
            "orders.payment.duration",
            "provider", "bank"
        );
    }

    public <T> T recordPayment(Supplier<T> supplier) {
        return paymentTimer.record(supplier);
    }

    public void recordFailure() {
        failedOrders.increment();
    }
}
```

常用指标类型：

| 类型 | 用途 |
| :--- | :--- |
| Counter | 累计次数、错误数、请求数 |
| Gauge | 当前值、队列长度、连接数 |
| Timer | 耗时、吞吐量、分位数 |
| DistributionSummary | 响应大小、交易金额等分布 |

---

## 四、结构化日志与追踪

日志至少包含：

- `traceId` 和 `spanId`
- 服务名、环境和版本
- 业务错误码
- 用户脱敏标识
- 不完整的异常堆栈与堆栈上限

```yaml
logging:
  pattern:
    level: "%5p [${spring.application.name:},%X{traceId:-},%X{spanId:-}]"
```

日志链路：

```mermaid
sequenceDiagram
    participant Gateway
    participant Order
    participant Payment
    Gateway->>Order: 请求携带 trace context
    Order->>Payment: 继续传播 trace context
    Payment-->>Order: span 结束并上报
    Order-->>Gateway: span 结束并上报
```

错误日志不要记录密码、Cookie、完整 Token、身份证号和银行卡号。

---

## 五、生产告警

告警应基于多维度信号：

- RED：Rate、Errors、Duration。
- USE：Utilization、Saturation、Errors。
- 饱和度：线程池队列、数据库连接池、CPU、内存。
- 依赖异常：JVM 版本、证书、Token 签发、下游超时。

Dashboard 应区分实例和聚合视图，并设置服务标签与错误预算。

---

## 六、最小安全配置

管理端口与业务端口分离：

```yaml
management:
  server:
    port: 9090
    address: 127.0.0.1
```

容器部署通常由 Kubernetes probe 直接访问 Pod IP；若绑定 `127.0.0.1`，probe 会无法访问。生产环境应按网络策略和 Service 暴露范围选择绑定地址，不要简单套用本地配置。
