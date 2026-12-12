---
id: networking-storage
title: K8s 网络与存储
sidebar_position: 3
---

# K8s 网络与存储

## Kubernetes 网络模型 (CNI)

K8s 制定了统一的网络模型，要求每个 Pod 都拥有一个独立的 IP，且：

- 节点上的 Pod 可以不经过 NAT 和其他节点上的 Pod 通信。
- 节点上的代理（比如系统守护进程、kubelet）可以和节点上的所有 Pod 通信。

主流的 CNI (Container Network Interface) 插件有 Calico、Flannel、Cilium 等。

## Ingress

虽然 Service 可以暴露服务（通过 NodePort 或 LoadBalancer），但对于七层（HTTP/HTTPS）协议的流量转发，Ingress 是更好的选择。

- **Ingress 资源**：定义路由规则、主机名、路径等到 Service 的映射。
- **Ingress 控制器**：如 Nginx Ingress Controller，负责读取 Ingress 资源配置，将其转化为反向代理规则。

## Kubernetes 存储架构

容器的生命周期是短暂的，这就需要持久化存储来保存数据。

### PV (PersistentVolume)

PV 是集群中由管理员配置或使用 StorageClass 动态配置的一段网络存储。它和节点一样具有集群级抽象，生命周期独立于使用 PV 的任何单个 Pod。

### PVC (PersistentVolumeClaim)

PVC 是用户对存储的请求。Pod 像消耗 Node 节点资源一样消耗 PV 资源。用户在 PVC 中声明自己所需的存储容量及访问模式（如 ReadWriteOnce, ReadWriteMany）。

### StorageClass

用于动态提供存储。当用户创建 PVC 并指定 StorageClass 时，K8s 会通过对应的存储插件（Provisioner）自动创建 PV，无需管理员人工介入。

## Service 与 EndpointSlice

Service 为一组具有相同标签的 Pod 提供稳定访问入口。Pod IP 会随着重建变化，但 Service 的 ClusterIP 或 DNS 名称保持稳定。

- `selector` 控制 Service 管理哪些 Pod。
- EndpointSlice 保存后端 Pod 地址。
- kube-proxy 或 CNI 负责实现 Service 数据面。
- Headless Service 不分配 ClusterIP，常用于 StatefulSet 的稳定 DNS。

```yaml
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  selector:
    app: web
  ports:
    - port: 80
      targetPort: 8080
```

集群内部可通过 `web.default.svc.cluster.local` 访问该 Service。

## Ingress 与 Gateway API

Ingress 用于将 HTTP/HTTPS 流量路由到集群内 Service。Ingress 资源不直接处理流量，需要 Ingress Controller 实现。

Gateway API 是新一代网关 API，可以将基础设施配置与应用路由拆分：

- `GatewayClass`：描述控制器实现。
- `Gateway`：描述监听器、端口和证书。
- `HTTPRoute`、`TCPRoute` 等：描述流量路由规则。

生产环境应根据团队分权和网络能力选择 Ingress 或 Gateway API。

## PV 生命周期

PVC 创建后会经历申请、绑定、使用和释放：

1. PVC 声明容量和访问模式。
2. 静态或动态 Provisioner 提供或绑定 PV。
3. Pod 挂载 PVC。
4. PVC 删除后，PV 根据 `persistentVolumeReclaimPolicy` 执行 `Retain` 或 `Delete`。`Recycle` 已弃用，不应作为新集群的回收方案。

常见访问模式：

- `ReadWriteOnce`：允许单个节点上的多个 Pod 读写。
- `ReadOnlyMany`：允许多个节点只读。
- `ReadWriteMany`：允许多个节点读写。
- `ReadWriteOncePod`：限制为单个 Pod 读写（需存储驱动支持）。

文件系统只读与存储访问模式是两类不同限制，不应混用。
