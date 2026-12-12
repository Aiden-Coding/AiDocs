---
title: Java 容错模式与 Resilience4j
hide_title: true
sidebar_label: Resilience4j 容错
sidebar_position: 12
---

## Java 容错模式与 Resilience4j

分布式调用会超时、失败和拥塞。容错应在调用边界设置超时、重试、断路、舱壁隔离和限流，并通过指标和告警观察恢复。

---

## 一、容错组合

```mermaid
flowchart LR
    A[业务请求] --> B[Rate Limiter]
    B --> C[Bulkhead]
    C --> D[TimeLimiter]
    D --> E[Retry]
    E --> F[Circuit Breaker]
    F --> G[远程调用]
```

常见模式：

- Timeout：限制等待时间。
- Retry：只重试可恢复错误。
- Circuit Breaker：失败率高时停止向下游持续发送请求。
- Bulkhead：限制并发占用和资源饱和。
- Rate Limiter：限制单位时间请求数。
- Cache/Fallback：在下游不可用时提供受控降级。

容错不是无限重试，重试和熔断必须共享业务语义和超时预算。

---

## 二、依赖与配置

```xml
<dependency>
    <groupId>io.github.resilience4j</groupId>
    <artifactId>resilience4j-spring-boot3</artifactId>
</dependency>
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-aop</artifactId>
</dependency>
```

```yaml
resilience4j:
  circuitbreaker:
    instances:
      payment:
        sliding-window-size: 20
        failure-rate-threshold: 50
        wait-duration-in-open-state: 30s
        permitted-number-of-calls-in-half-open-state: 5

  retry:
    instances:
      payment:
        max-attempts: 3
        wait-duration: 200ms
        enable-exponential-backoff: true

  timelimiter:
    instances:
      payment:
        timeout-duration: 2s

  bulkhead:
    instances:
      payment:
        max-concurrent-calls: 10
        max-wait-duration: 20ms
```

不同服务或接口应使用独立实例，不要共享一个全局断路器和线程池。

---

## 三、注解使用

```java
@Service
public class PaymentService {

    private final PaymentClient paymentClient;

    public PaymentService(PaymentClient paymentClient) {
        this.paymentClient = paymentClient;
    }

    @CircuitBreaker(name = "payment", fallbackMethod = "fallback")
    @Retry(name = "payment")
    @TimeLimiter(name = "payment")
    @Bulkhead(name = "payment", type = Bulkhead.Type.THREADPOOL)
    public CompletableFuture<PaymentResult> pay(PaymentRequest request) {
        return paymentClient.pay(request);
    }

    CompletableFuture<PaymentResult> fallback(
        PaymentRequest request,
        Throwable throwable
    ) {
        return CompletableFuture.completedFuture(
            PaymentResult.pending("payment degraded")
        );
    }
}
```

注解优先级和重试语义应在测试中验证。以下场景通常不应重试：

- 4xx 参数和鉴权错误。
- 数据约束或业务状态冲突。
- 非幂等扣款或创建操作。
- 已确认不可恢复的上游异常。

---

## 四、超时预算

一个请求调用多个下游时，应传递剩余时间预算：

```text
客户端预算: 3s
网关: 2.5s
订单服务: 2s
支付服务: 1s
数据库查询: 200ms
```

每一层都应缩短下游超时，否则总超时会被下游反复重试和排队消耗。

---

## 五、舱壁与限流

线程舱壁：

- 用独立线程池隔离慢下游。
- 限制并发调用和队列。
- 避免上游线程池被慢依赖占满。

信号量舱壁：

- 更轻量。
- 不创建新线程。
- 适合短时间同步调用。

限流：

- 按租户、接口或实例限制。
- 区分突发和平均速率。
- 配合拒绝、排队或降级策略。

---

## 六、熔断与恢复

熔断器状态：

- CLOSED：正常发送请求并统计失败。
- OPEN：拒绝请求并直接进入降级。
- HALF_OPEN：少量探测请求验证下游恢复。

配置中应考虑：

- 最小调用数或慢调用阈值。
- 失败百分比和慢调用百分比。
- Open 状态等待时间。
- HALF_OPEN 探测并发。
- 业务异常与基础设施异常分别计数。

---

## 七、Fallback 与幂等

Fallback 不能伪造成功。应明确返回：

- 缓存数据或历史快照。
- 明确的降级状态。
- 不可用或稍后重试。
- 人工任务或补偿请求。

重试和补偿应携带幂等键，避免重复扣款、重复下单或重复发奖。

---

## 八、指标与告警

监控：

- 熔断状态和打开次数。
- 重试次数和重试成功率。
- 超时、拒绝和舱壁饱和。
- 降级调用量。
- 下游延迟、成功率和错误类型。

告警应包含：

- 熔断持续打开。
- 下游失败率骤升。
- 重试放大流量。
- Bulkhead 或限流拒绝持续增长。
- Fallback 结果影响用户价值。
