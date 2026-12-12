---
id: resource-scaling
title: 资源配额、QoS 与弹性伸缩
sidebar_position: 5
---

# 资源配额、QoS 与弹性伸缩

资源管理的目标是保证应用正常运行，同时避免异常工作负载占满整个节点。

## requests 与 limits

- `requests`：调度和配额计算依据。
- `limits`：运行时允许使用的上限。
- CPU 超限时容器会被限流，不会直接停止进程。
- 内存超限时容器进程可能触发 OOM 并被重启。

```yaml
resources:
  requests:
    cpu: "100m"
    memory: "128Mi"
  limits:
    cpu: "500m"
    memory: "512Mi"
```

未设置 `requests` 时调度器无法准确评估节点容量；只设置 limits 而不设置 requests 时，通常会引入不可预测的调度行为。

## QoS 等级

Kubernetes 根据 requests 和 limits 自动划分 QoS：

- `Guaranteed`：所有容器都设置且 requests 等于 limits。
- `Burstable`：至少设置部分资源请求。
- `BestEffort`：不设置资源请求和限制。

节点发生资源压力时，低优先级 QoS 更容易被驱逐。

## HPA 与 VPA

HPA 根据 CPU、内存或自定义指标调整副本数。生产配置应设置指标容忍窗口和扩缩策略：

```yaml
behavior:
  scaleUp:
    stabilizationWindowSeconds: 30
  scaleDown:
    stabilizationWindowSeconds: 300
```

VPA 根据历史资源使用情况推荐或更新容器资源。VPA 与 HPA 需要避免针对相同 CPU 或内存指标形成冲突。

## PodDisruptionBudget

PDB 降低节点维护或驱逐时的服务中断：

```yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: web-pdb
spec:
  minAvailable: 2
  selector:
    matchLabels:
      app: web
```

PDB 只能约束自愿中断，不保证节点故障或强制删除时零中断。

## LimitRange 与 ResourceQuota

`LimitRange` 可以为 Namespace 设置默认资源值和最小/最大值。`ResourceQuota` 限制 Namespace 的 CPU、内存、PVC、对象数量和请求数量。

生产集群应同时考虑租户配额、节点容量、调度器碎片和业务突发流量。
