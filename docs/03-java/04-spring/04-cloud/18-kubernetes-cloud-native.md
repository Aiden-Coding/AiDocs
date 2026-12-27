---
title: Spring Cloud 与 Kubernetes 云原生集成
hide_title: true
sidebar_label: Kubernetes 云原生集成
sidebar_position: 18
---

# Spring Cloud 与 Kubernetes 云原生集成

Kubernetes 可承担注册发现、负载均衡、配置和部署职责。Spring Cloud 微服务可以继续使用应用侧治理，也可以由平台下沉部分能力。

## 平台与应用职责

| 能力 | Kubernetes | Spring 应用 |
|---|---|---|
| 服务发现 | Service / DNS / Endpoint | 客户端缓存可选 |
| 配置 | ConfigMap / Secret | 绑定、动态刷新和校验 |
| 部署 | Deployment / Job | 优雅启动和关闭 |
| 弹性 | HPA / KEDA | 并发、超时和队列容量 |
| 流量治理 | Ingress / Service Mesh | 应用限流、重试和熔断 |
| 可观测性 | Node、Pod、Service 遥测 | 业务指标和 Trace |

不应同时维护两套冲突的服务发现、健康状态和流量策略。

## Discovery 与 DNS

可使用 Kubernetes Service DNS：

```text
order-service.namespace.svc.cluster.local
```

若使用 Spring Cloud Kubernetes：

- ServiceAccount 应只拥有必要发现权限。
- 需要区分同 namespace 和跨 namespace 权限。
- 应理解 Pod/IP 与 Service/Endpoint 的生命周期。
- Service 端口和应用 `server.port` 不能混淆。

应用侧重试应配合就绪探针和实例退出流程。

## ConfigMap 与 Secret

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: order-service
data:
  application.yaml: |
    order:
      timeout: 3s
```

Secret 不应提交到 Git：

- 使用 Secret 或外部 Secret Manager。
- 限制读取和绑定范围。
- Secret 变更需要轮换和重载策略。
- 日志和镜像构建不得保存解密值。

## 健康与优雅关闭

```yaml
management:
  endpoint:
    health:
      probes:
        enabled: true
spring:
  lifecycle:
    timeout-per-shutdown-phase: 20s
server:
  shutdown: graceful
```

配置 Liveness 和 Readiness：

- Liveness 检查进程是否需要重启。
- Readiness 检查是否能接收流量。
- 数据库不可用时应区分就绪状态与存活状态。
- Pod 退出前先停止接收流量，再等待并关闭线程池。

## 弹性与资源

微服务应配置：

- `requests` 和 `limits`。
- JVM 堆、元空间和原生内存限制。
- 线程池、数据库连接池和消息消费并发。
- HPA 基于业务指标或 CPU 和自定义指标。
- PodDisruptionBudget 和中断预算。

CPU limit 不等于 JVM 或线程池配额。容量压测应包含 GC、线程、连接池和网络延迟。

## Service Mesh

Istio、Linkerd 等网格可提供：

- mTLS。
- 金丝雀和流量路由。
- 重试、超时和熔断。
- Telemetry 和审计。

网格策略与应用配置可能重复或冲突：

- 重试次数应由同一层统一管理。
- 超时应检查所有调用路径的预算。
- 链路追踪应保留业务语义和采样策略。
- 平台故障不能由应用代码完全兜底。

## Deployment 完整案例

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: order-service
spec:
  replicas: 3
  strategy:
    rollingUpdate:
      maxUnavailable: 1
      maxSurge: 1
  selector:
    matchLabels:
      app: order-service
  template:
    metadata:
      labels:
        app: order-service
    spec:
      containers:
        - name: order-service
          image: registry.example.com/order-service:1.0.0
          ports:
            - containerPort: 8080
          env:
            - name: SPRING_PROFILES_ACTIVE
              value: prod
          resources:
            requests:
              cpu: 500m
              memory: 512Mi
            limits:
              cpu: "1"
              memory: 1Gi
          readinessProbe:
            httpGet:
              path: /actuator/health/readiness
              port: 8080
            initialDelaySeconds: 10
            periodSeconds: 5
          livenessProbe:
            httpGet:
              path: /actuator/health/liveness
              port: 8080
            initialDelaySeconds: 30
            periodSeconds: 10
          lifecycle:
            preStop:
              exec:
                command: ["sh", "-c", "sleep 10"]
```

Java 应用可以在优雅关闭期间拒绝新任务并等待已有任务：

```java
@Component
public class ShutdownHandler {

    @PreDestroy
    public void shutdown() {
        log.info("开始停止订单服务");
        taskExecutor.shutdown();
    }
}
```

生产中应同时配置 `terminationGracePeriodSeconds`、无故障退出和 Pod Disruption Budget。
