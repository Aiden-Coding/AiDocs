---
title: OpenFeign 与 Spring Cloud LoadBalancer
hide_title: true
sidebar_label: OpenFeign 与负载均衡
sidebar_position: 14
---

# OpenFeign 与 Spring Cloud LoadBalancer

OpenFeign 把 HTTP 服务调用表达为接口。Spring Cloud LoadBalancer 根据服务发现结果选择实例，并提供重试和过滤能力。

## 调用链

```mermaid
sequenceDiagram
    participant Caller as 调用方
    participant LB as LoadBalancer
    participant Registry as 注册中心
    participant Target as 目标实例
    Caller->>LB: choose("order-service")
    LB->>Registry: 查询健康实例
    Registry-->>LB: 实例列表
    LB-->>Caller: ServiceInstance
    Caller->>Target: HTTP / RPC request
```

## 声明式客户端

```java
@FeignClient(
    name = "order-service",
    path = "/orders",
    fallbackFactory = OrderClientFallbackFactory.class
)
public interface OrderClient {
    @GetMapping("/{id}")
    OrderResponse get(@PathVariable("id") String id);
}
```

接口应只暴露稳定业务契约。不要在公共接口中暴露数据库实体、内部枚举或注册中心实现。

## 超时与连接池

```yaml
spring:
  cloud:
    openfeign:
      httpclient:
        hc5:
          enabled: true
      client:
        config:
          default:
            connect-timeout: 1000
            read-timeout: 3000
```

超时配置应遵循调用链剩余预算：

```text
Gateway 3s
Order 2.5s
Inventory 1.2s
Database 300ms
```

每一层都应缩短下游超时。全局超时不能取代接口级超时。

## 重试

重试只适用于幂等操作或携带幂等键的操作：

- GET 通常可重试。
- 创建、扣款和提交接口应携带幂等键。
- 参数错误、鉴权错误和业务状态冲突通常不重试。
- 重试次数要和超时预算、下游容量和熔断配合。

## 实例选择与异常

- 使用健康检查排除不健康实例。
- 区分轮询、随机或自定义实例选择策略。
- 可以按 zone、标签或机房进行亲和选择。
- 自定义选择器应避免把流量集中到少数实例。
- 下游实例不可用时应返回受控降级，而不是无限重试。

## 错误解码与回退

```java
@Component
public class OrderErrorDecoder implements ErrorDecoder {
    @Override
    public Exception decode(String methodKey, Response response) {
        if (response.status() >= 500) {
            return new DownstreamUnavailableException();
        }
        return new ClientRequestException(response.status());
    }
}
```

回退不应伪造成功：

- 缓存快照可明确标记为降级结果。
- 失败写请求应返回稍后重试或补偿状态。
- 创建或扣款回退应保留幂等键。

## 生产检查

- 禁止对非幂等接口盲目重试。
- 连接池、线程池和下游容量要相互匹配。
- 开启 Trace、压测和慢调用指标。
- 禁止在日志中保存 Token 和请求正文。
- 兼容性测试应覆盖新增字段、枚举和错误响应。

## 完整案例

```java
@Configuration
public class FeignConfiguration {

    @Bean
    public Logger.Level feignLoggerLevel() {
        return Logger.Level.BASIC;
    }

    @Bean
    public RequestInterceptor requestInterceptor() {
        return template -> {
            template.header("X-Tenant-Id", TenantContext.currentTenantId());
            template.header("X-Idempotency-Key", IdempotencyContext.currentKey());
        };
    }

    @Bean
    public ErrorDecoder errorDecoder() {
        return (methodKey, response) -> {
            if (response.status() == 404) {
                return new ResourceNotFoundException(methodKey);
            }
            if (response.status() >= 500) {
                return new RetryableDownstreamException(methodKey);
            }
            return new FeignException.BadRequest(
                methodKey,
                response.request(),
                null,
                response.headers()
            );
        };
    }
}
```

接口级配置应绑定到指定服务，而不是影响所有 Feign 客户端：

```yaml
spring:
  cloud:
    openfeign:
      client:
        config:
          order-service:
            connect-timeout: 1000
            read-timeout: 1500
            logger-level: basic
            retryer: com.example.OrderRetryer
```

重试器应只对幂等请求和瞬时错误生效：

```java
@Component
public class OrderRetryer implements Retryer {

    @Override
    public void continueOrPropagate(RetryableException exception) {
        if (!exception.retryable()) {
            throw exception;
        }
        throw exception;
    }

    @Override
    public Retryer clone() {
        return new OrderRetryer();
    }
}
```
