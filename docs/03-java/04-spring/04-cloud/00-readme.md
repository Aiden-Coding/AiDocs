---
title: Spring Cloud 微服务学习路线
hide_title: true
sidebar_label: 学习路线与知识地图
sidebar_position: 0
---

# Spring Cloud 微服务学习路线

Spring Cloud 是分布式微服务的集成框架。它提供注册发现、远程调用、网关、配置、流量治理、可观测性和部署协作能力，但不能替代分布式系统原理。

## 学习目标

- 理解 Spring Boot 自动装配与 Spring Cloud 组件协作。
- 建立注册发现、同步调用、配置刷新和统一入口能力。
- 掌握限流、熔断、超时、重试、舱壁和幂等。
- 能实现可观测、可部署、可回滚和可恢复的微服务系统。

```mermaid
flowchart LR
    Client[客户端] --> Gateway[Spring Cloud Gateway]
    Gateway --> Feign[OpenFeign 调用]
    Feign --> ServiceA[业务服务 A]
    Feign --> ServiceB[业务服务 B]
    ServiceA --> Registry[Nacos 注册发现]
    ServiceB --> Registry
    ServiceA --> Config[Nacos Config]
    ServiceA --> MQ[Kafka / RabbitMQ]
    ServiceA --> Observability[Metrics / Logs / Traces]
    ServiceA --> Resilience[Sentinel / Resilience4j]
```

## 推荐学习顺序

| 阶段 | 能力 | 文档 |
|---|---|---|
| 基础 | Boot 自动装配、组件关系、最小闭环 | [组件原理](01-springboot-springcloud.md)、[快速入门](10-springcloud-quickstart.md) |
| 服务通信 | HTTP、OpenFeign、负载均衡、Dubbo RPC | [远程调用](../02-mvc/03-mvc-remote-call.md)、[Feign 与负载均衡](14-spring-cloud-loadbalancer-feign.md)、[Dubbo](02-dubbo-rpc-kernel.md) |
| 入口与配置 | Gateway、Nacos 配置、动态刷新 | [Gateway](03-gateway-advanced.md)、[Nacos 配置](04-nacos-config-advanced.md)、[Nacos 集成原理](05-nacos-springboot-internals.md) |
| 流量治理 | 限流、熔断、舱壁、超时、重试 | [Sentinel 算法](08-sentinel-algorithm-core.md)、[Sentinel 治理](09-sentinel-governance.md)、[Resilience4j](13-resilience4j-production.md) |
| 分布式事务 | AT、TCC、Saga、XA、最终一致 | [Seata 内核](06-seata-at-kernel.md)、[Seata 实战](07-seata-distributed-transaction.md) |
| 异步与事件 | Kafka、RabbitMQ、Cloud Stream | [消息平台](12-java-messaging-platforms.md)、[Spring Cloud Stream](16-spring-cloud-stream.md) |
| 可观测与安全 | Trace、指标、日志、OAuth2/OIDC | [可观测性](11-microservices-observability.md)、[微服务安全](17-microservices-security.md) |
| 云原生交付 | Kubernetes、灰度、契约测试、回滚 | [Kubernetes 云原生](18-kubernetes-cloud-native.md)、[交付治理](19-microservices-delivery.md) |

## 技术选型

| 能力 | 常用方案 | 注意点 |
|---|---|---|
| 注册发现 | Nacos、Kubernetes Service、Consul | 统一健康状态和实例元数据 |
| 同步调用 | OpenFeign、HTTP、Dubbo、gRPC | 区分声明式 HTTP 与二进制 RPC |
| 配置中心 | Nacos、Spring Cloud Config、GitOps | 密钥不能进入普通配置仓库 |
| 网关 | Spring Cloud Gateway | 限流、鉴权、超时和动态路由 |
| 流量治理 | Sentinel、Resilience4j | 应用侧规则要和容量模型一致 |
| 分布式事务 | Seata、Outbox、Inbox、Saga | 优先避免跨服务强一致 |
| 异步通信 | Kafka、RabbitMQ、Cloud Stream | 至少一次语义和幂等消费 |
| 可观测性 | Micrometer、OTel、Prometheus、Grafana | 统一 Trace ID、指标和日志 |

## Spring Cloud Alibaba 与 Spring Cloud

生产项目应使用官方 BOM 固定兼容版本，不要独立升级 Boot、Cloud 和 Alibaba 三条版本线。

- Java、Spring Boot、Spring Cloud 和 Spring Cloud Alibaba 使用兼容组合。
- 兼容矩阵以发行版官方文档和 BOM 为准。
- 升级前执行契约测试、配置兼容测试和压测。
- 不要在同一项目混用多套注册发现、配置刷新和熔断抽象。

## 最小生产闭环

1. 服务注册、发现和健康检查。
2. OpenFeign 或 HTTP 客户端与负载均衡。
3. Gateway 统一入口、鉴权和限流。
4. 配置外置与密钥脱敏。
5. 超时、重试、熔断和幂等。
6. 结构化日志、指标、Trace 和告警。
7. 容量、发布、回滚和故障演练。
