---
id: observability
title: 可观测性、指标与日志
sidebar_position: 6
---

# 可观测性、指标与日志

生产 Kubernetes 集群至少需要指标、日志、事件和分布式追踪四类数据。目标是从告警定位到对象、节点、网络或应用根因。

## Metrics Server

Metrics Server 提供 CPU 和内存的短期指标，主要用于 HPA、`kubectl top` 和轻量资源查看。

```bash
kubectl top nodes
kubectl top pods -A --sort-by=memory
```

Metrics Server 不替代 Prometheus。需要历史趋势、告警、应用指标和自定义指标时，应部署 Prometheus 或兼容的遥测平台。

## Prometheus 与告警

常见采集对象：

- Node Exporter：节点 CPU、内存、磁盘和网络。
- kube-state-metrics：Deployment、Pod、Node 等 Kubernetes 对象状态。
- 应用 `/metrics`：业务延迟、错误率和队列长度。
- CNI 与 Ingress：网络、连接和流量指标。

告警应包含症状、影响范围和可操作项。例如避免只告警 CPU 使用率，应同时关注请求延迟、错误率和饱和度。

若集群已安装 Prometheus Operator 和 kube-state-metrics，可用 `PrometheusRule` 监控期望副本与可用副本差异：

```yaml
apiVersion: monitoring.coreos.com/v1
kind: PrometheusRule
metadata:
  name: workload-health
  namespace: monitoring
spec:
  groups:
    - name: kubernetes-workloads
      rules:
        - alert: DeploymentReplicasUnavailable
          expr: kube_deployment_spec_replicas > kube_deployment_status_replicas_available
          for: 10m
          labels:
            severity: warning
          annotations:
            summary: Deployment has unavailable replicas
            description: "A Deployment has fewer available replicas than requested."
```

应用前确认目标 Prometheus 会发现该 Namespace 中的规则资源，并在其配置中加上团队、环境等必要标签和路由信息。PrometheusRule CRD 不属于 Kubernetes 内置 API。

扩缩容指标异常时，先确认 Metrics API 是否可用，再检查 HPA 事件：

```bash
kubectl get apiservices v1beta1.metrics.k8s.io
kubectl top pods -n <namespace>
kubectl describe hpa -n <namespace> <hpa-name>
kubectl get events -n <namespace> --sort-by=.lastTimestamp
```

## 日志

容器标准输出和标准错误应由节点 Agent 收集到集中式日志系统：

```bash
kubectl logs pod-name -c app
kubectl logs pod-name -c app --previous
kubectl logs -n kube-system daemonset-name
```

日志应带有请求 ID、Pod、Namespace、节点和应用版本，便于跨服务关联。

集中日志方案通常由节点 Agent 收集容器标准输出，并转发到具备访问控制和保留策略的日志后端。上线前应验证 DaemonSet 覆盖全部目标节点、日志字段解析、时钟同步、敏感字段脱敏和磁盘缓冲上限；具体 Agent 与后端安装参数按其官方文档配置。

## Kubernetes 事件

事件记录调度失败、镜像拉取、探针、卷挂载和控制器状态变化：

```bash
kubectl get events -A --sort-by=.lastTimestamp
kubectl describe pod pod-name
kubectl describe node node-name
```

事件通常是短期数据，不应作为唯一持久审计记录。

## 审计与追踪

- API 审计日志应记录谁在何时修改了哪些资源。
- 分布式追踪应关联入口、RPC、数据库和外部依赖。
- 审计日志和追踪数据应设置保留策略、脱敏规则和访问控制。

排障顺序应由用户请求和业务影响开始，再逐层下钻到应用、Pod、节点、网络和存储。
