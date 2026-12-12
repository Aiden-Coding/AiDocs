---
id: interview-k8s
title: K8s 高频面试题
sidebar_position: 7
---

# Kubernetes 高频面试题解析

## 1. Pod 的创建流程

1. 用户通过 kubectl/API 提交 Pod 创建请求到 APIServer。
2. APIServer 将对象信息写入到 etcd。
3. Scheduler 监听到有未调度的 Pod，通过一系列过滤和打分算法计算出最佳 Node。
4. Scheduler 将绑定信息发回给 APIServer 并写入 etcd。
5. 对应 Node 上的 kubelet 监听到 Pod 被绑定到自己，开始调用容器运行时组件创建容器。
6. Kubelet 将 Pod 运行状态汇报给 APIServer。

## 2. Deployment 中的平滑升级原理

Deployment 并不直接管理 Pod，而是管理 ReplicaSet。在滚动更新时，Deployment 会新建一个带有新版本 Image 的 ReplicaSet 叫 RS-new，原来的叫 RS-old，然后在增加 RS-new 的副本数的同时，逐渐减少 RS-old 的副本数，最终达到完全更新。在此过程中，旧版的 Pod 只会在新的 Pod 就绪后才会被终结，从而保障服务不中断。

**修正说明**：上文“旧版 Pod 只会在新 Pod 就绪后才终结、从而保障服务不中断”的说法不适用于所有滚动更新参数。Deployment 依据 `maxSurge` 和 `maxUnavailable` 控制新旧 ReplicaSet 的扩缩；是否先缩减旧副本取决于可用副本数和发布进度。滚动更新不自动保证零中断，应用仍需正确配置 Readiness Probe 和优雅终止。

## 3. Kube-proxy 的几种工作模式有何区别

- **iptables**：kube-proxy 将 Service 和 EndpointSlice 状态同步为 Linux netfilter 规则。规则更新和转发成本受集群规模、规则后端与内核实现影响，不宜简单归纳为固定性能瓶颈。
- **IPVS**：使用 Linux IPVS 配置 Service 转发，同时仍依赖相关 netfilter 规则。它曾作为大型集群的替代模式，但不能仅凭查找数据结构推断端到端性能更优。
- **nftables**：较新的 Linux 代理模式，使用 nftables 同步 Service 规则；支持情况和默认模式取决于 Kubernetes 版本及发行版配置。
- **Userspace**：旧代理模式，已不属于现代 Kubernetes Linux 集群的可选模式。

Linux 节点常见模式为 `iptables`、`ipvs` 和 `nftables`；Windows 节点使用 `kernelspace`。模式默认值会随 Kubernetes 版本变化，升级前应检查 kube-proxy 配置和[官方代理模式文档](https://kubernetes.io/docs/reference/networking/virtual-ips/)。

## 4. 什么是 StatefulSet 及其与 Deployment 的区别

StatefulSet 主要用于管理有状态应用（如 MySQL集群、ZooKeeper 等），有三大特性：

1. **稳定的网络标识**：Pod 名称不变，可以通过 Headless Service 为每个 Pod 分配固定域名。
2. **稳定的持久化存储**：每个 Pod 都可以通过 `volumeClaimTemplates` 申请独立 PVC。当 Pod 重建时仍可重新挂载对应的持久卷，具体能力取决于 StorageClass 和存储驱动。
3. **有序的部署和扩展**：按编号顺序启动与停止，前面的就绪后才启动下一个。

## 5. 简述 LivenessProbe 和 ReadinessProbe

- **LivenessProbe (存活探针)**：判断容器是否还在运行，若失败，kubelet 会杀掉该容器然后根据重启策略重启。
- **ReadinessProbe (就绪探针)**：判断应用是否准备好接收流量，若失败，Endpoints Controller 会将该 Pod 的 IP 从关联的 Service 列表中被剔除。

## 6. HPA 的工作原理及其扩缩容抖动的解决方法

- **原理**：HPA 通过 Metrics Server 定期获取指标数据，计算期望副本数并调节工作负载。
- **抖动问题**：如果指标频繁波动，会导致 Pod 频繁创建和销毁，造成系统震荡（抖动）。
- **解决方法**：
  - **缩容延迟 (Cooldown)**：限制缩容的速度。通过配置稳定性窗口时间（`stabilizationWindowSeconds`），在此窗口期内，HPA 会选择计算出的副本最大值，避免因指标短暂下降而快速缩容。
  - **扩容策略**：在 HPA 的 `behavior` 字段中分别配置扩容（scaleUp）与缩容（scaleDown）的策略，以限制一定时间内新增/减少的副本百分比或绝对数量。

## 7. 简述 Helm 的核心概念与 Chart 结构

- **核心概念**：
  - **Chart**：Helm 包，包含在 Kubernetes 集群内运行应用程序所需的所有资源定义。
  - **Config**：包含合并到 Chart 中的配置信息，用于实例化模板。
  - **Release**：在 Kubernetes 集群中运行的 Chart 的一个特定实例。
- **Chart 基本结构**：

  ```text
  mychart/
  ├── Chart.yaml          # 声明 Chart 的元数据（名称、版本、描述）
  ├── values.yaml          # 模板的默认配置值
  ├── templates/           # K8s 资源清单的模板文件目录
  └── charts/              # 依赖的其他子 Chart 目录
  ```

## 8. 为什么在万级 K8s 集群中 eBPF/Cilium 相比 kube-proxy 展现出降维打击般的优势？

- **IPVS/Iptables 对大规模扩缩容的致命加锁瓶颈**：
  传统的 `kube-proxy` (IPVS) 虽优化了转发查找速度，但在面临 K8s 内部 Pod 大批量漫游、扩缩容时，每次变更 Endpoint 通信规则，底层的 Netfilter 均需要全系统执行**全局加锁并重新组装刷新**，导致线上大面积抖动丢包。
- **eBPF/Cilium 的 O(1) 替代机制**：
  Cilium 大胆废弃了 Linux 慢速的 `iptables` 链条，而是基于 **eBPF Map 哈希结构（`BPF_MAP_TYPE_HASH`）** 将 K8s Service IP 和 Endpoint 的映射关系固化在内核态。对规则的每一次增改，全过程是**并发读写、无锁、非阻塞的**，确保在大规模网络震荡下网络转发维持在恒定的 $O(1)$。
- **Sockmap 物理绕过协议栈**：
  Cilium 在套接字层注入 **`sockops` (Socket Operations)**，将同宿主机上的跨 Pod 通信的两个 Socket 极速登记在 `BPF_MAP_TYPE_SOCKMAP` 表中。当有 `write` 触发时，在内核态**直接把数据包的内存指针转移挂载到对应 Socket 接收队列的缓冲区**中，**物理免除了 TCP/IP 协议栈和 Veth Pair 多次内存拷贝开销**，直接将通讯耗时削减至单进程级别。
- **零 Sidecar 侵入 Hubble 可观测性**：
  Cilium 借助 eBPF 在内核 Linux 系统调用处的 `kprobe` 与 `Tracepoints` 无侵入钩子，用高性能零内存拷贝的 **Ring Buffer（环形缓冲区）** 向用户态实时、异步上报 HTTP/GRPC 原生报文，直接用零 Sidecar 成本获得了极佳的服务拓扑和 p99 性能大图展现。
