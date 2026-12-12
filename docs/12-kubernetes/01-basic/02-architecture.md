---
id: architecture
title: K8s 体系架构与组件
sidebar_position: 2
---

# K8s 体系架构与组件

Kubernetes 集群主要由**控制平面 (Control Plane)** 和 **数据平面 / 工作节点 (Node)** 组成。

## 控制平面 (Control Plane)

控制平面的组件构成了系统的全局决策中心，负责响应集群事件（例如调度、扩缩容等）。

1. **kube-apiserver**
   - K8s 控制平面的前端，所有针对控制平面的操作和 API 调用都需要经过这里。
   - 提供了网关、认证授权通道以及准入控制的功能。

2. **etcd**
   - 兼具一致性和高可用性的键值数据库，K8s 所有的集群状态数据、配置数据均保存在 etcd 中。

3. **kube-scheduler**
   - 负责监控新创建且尚未被分配到某个 Node 的 Pod，并在集群中为其选择一个合适的 Node。
   - 调度策略包括资源限制、亲和性/反亲和性规范、污点容忍等。

4. **kube-controller-manager**
   - 运行一系列不同控制器的进程。
   - 主要包括节点控制器、副本控制器（ReplicaSet Controller）、端点控制器等，负责维护集群的状态，比如故障检测、自动扩展和滚动更新。

## 工作节点组件 (Node Components)

节点组件运行在每一个 Node 上，负责维护运行的 Pod 并提供 Kubernetes 环境。

1. **kubelet**
   - 在集群每个节点上运行的代理。它保证容器都运行在 Pod 中。
   - kubelet 接收通过各种机制提供给它的 PodSpecs，确保这些 PodSpecs 中描述的容器处于健康的运行状态。

2. **kube-proxy**
   - 集群中每个节点上运行的网络代理，实现 Kubernetes 服务（Service）概念的一部分。
   - 维护节点上的网络规则。这些网络规则允许从集群内部或外部的网络会话与 Pod 进行网络通信。

3. **容器运行时 (Container Runtime)**
   - 负责运行容器的软件。常见的包块 containerd、CRI-O 等（Docker shim 已经被弃用并移除）。

## Pod 创建与调度链路

```mermaid
sequenceDiagram
    participant U as 用户/kubectl
    participant A as kube-apiserver
    participant E as etcd
    participant S as kube-scheduler
    participant K as kubelet
    participant R as 容器运行时

    U->>A: 提交 Pod 或控制器资源
    A->>E: 写入期望状态
    S->>A: Watch 未调度 Pod
    S->>S: 过滤节点并计算得分
    S->>A: 写入 Pod 节点绑定
    K->>A: Watch 已绑定 Pod
    K->>R: 通过 CRI 创建容器
    K->>A: 汇报容器与 Pod 状态
```

创建请求经过认证、授权和准入控制后才会持久化到 etcd。Scheduler 不负责启动容器，只负责选择节点并写回绑定关系。kubelet 负责拉取镜像、调用运行时、管理生命周期并持续汇报状态。

## 控制器循环

Deployment、ReplicaSet、StatefulSet 等控制器都遵循相同模型：

1. 读取期望状态。
2. 通过 API Watch 观察实际状态。
3. 对比期望与实际。
4. 创建、更新或删除资源。
5. 循环等待下一次变化。

这种不断对比和修正的机制称为声明式调度与状态调和。

## 关键通信关系

- 所有组件主要通过 kube-apiserver 读取或写入状态，不直接依赖其他组件的数据。
- kubelet 与容器运行时通过 CRI 通信。
- kube-proxy 或 CNI 实现 Service 和 Pod 网络。
- 云平台控制器负责创建负载均衡器、磁盘等基础设施资源。

## 高可用控制平面

生产集群通常运行多实例 kube-apiserver、kube-scheduler 和 kube-controller-manager，并通过负载均衡器统一暴露 APIServer。etcd 建议使用奇数节点以保证多数派一致性。任意单个控制平面组件故障都不应影响既有工作负载，但新的变更和调度能力可能受影响。
