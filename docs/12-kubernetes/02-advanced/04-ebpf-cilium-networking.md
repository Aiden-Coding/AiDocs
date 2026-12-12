---
title: eBPF 与 Cilium 网络架构
hide_title: true
sidebar_label: eBPF 与 Cilium 网络
---

# eBPF 与 Cilium 网络架构

Cilium 是基于 eBPF 的 Kubernetes CNI 实现，覆盖 Pod 连通性、Service 负载均衡、网络策略和流量可观测性。实际数据路径由内核版本、网卡能力、Cilium 配置和集群拓扑共同决定，不应把某一种优化路径当成所有集群的默认行为。

## eBPF 在网络路径中的位置

eBPF 程序可挂载到 Linux 网络栈中的不同 Hook。Cilium 根据用途组合这些 Hook，而不是把所有数据包都放在 XDP 层处理。

```mermaid
flowchart LR
    NIC[网卡收包] --> XDP[XDP 可选早期过滤]
    XDP --> Stack[Linux 网络栈]
    Stack --> TC[TC ingress/egress]
    TC --> Policy[身份与 L3/L4 策略]
    Policy --> Service[Service 后端选择]
    Service --> Pod[目标 Pod]
    Policy --> Proxy[Envoy L7 代理 可选]
    Proxy --> Pod
```

- **XDP**：网卡接收路径的早期 Hook，可用于高效过滤；是否可用取决于驱动、设备和配置。
- **TC**：在网络设备上处理 ingress/egress，常用于 Pod 流量转发和 L3/L4 策略。
- **Socket Hook**：Cilium 可利用 `sockops` 和 `sk_msg` 等 Hook 监测 TCP 状态，并在支持的本地流量路径上执行 Socket 层加速。
- **eBPF Map**：保存 Service、Endpoint、身份和策略等数据。它们由 Cilium agent 管理，具体更新与查找开销取决于工作负载和实现。

Socket 层重定向只适用于特定流量和配置；它不代表一般 Pod 通信都会绕过 TCP/IP 协议栈，也不意味着数据包被直接搬运到另一个 Socket 的接收缓冲区而没有协议处理。

## Cilium 与 Kubernetes Service

Cilium 可使用 eBPF 实现 Service 的后端选择和 NAT，从而在符合条件的集群中替代 kube-proxy。是否启用 kube-proxy replacement，应先核对 Cilium 版本、Linux 内核、路由模式、负载均衡需求和 Kubernetes 部署方式。

- eBPF Service 转发不等于集群完全不再使用 iptables；主机防火墙、容器运行时或其他组件仍可能使用它。
- 哈希表查找通常具有良好的规模特性，但整体延迟和吞吐仍应通过目标环境基准测试验证。
- XDP 是可选的加速/过滤路径，不是所有 Service 流量都会经过的通用负载均衡入口。
- 切换或移除 kube-proxy 可能中断现存连接。不要在生产集群直接照抄替换命令。

新集群或已有集群的部署参数，请按当前版本的 [Cilium kube-proxy replacement 指南](https://docs.cilium.io/en/stable/network/kubernetes/kubeproxy-free/) 和 [Helm 安装指南](https://docs.cilium.io/en/stable/installation/k8s-install-helm/)执行。

安装后可检查 Agent 状态：

```bash
kubectl -n kube-system get pods -l k8s-app=cilium
kubectl -n kube-system exec ds/cilium -- cilium-dbg status
```

## 网络策略与 L7 代理

Cilium 支持 Kubernetes NetworkPolicy，也提供扩展的 `CiliumNetworkPolicy`。L3/L4 规则由数据面执行；配置 HTTP 等 L7 规则时，匹配流量会被导向 Cilium 集成的 Envoy 代理进行协议解析和策略判断。

```yaml
apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata:
  name: order-api
  namespace: prod
spec:
  endpointSelector:
    matchLabels:
      app: order-api
  ingress:
    - fromEndpoints:
        - matchLabels:
            app: api-gateway
      toPorts:
        - ports:
            - port: "8080"
              protocol: TCP
          rules:
            http:
              - method: "GET"
                path: "/api/v1/orders/.*"
```

L7 策略有代理资源、协议识别和可用性方面的成本。违反 HTTP L7 规则时，Cilium 可通过代理返回 HTTP 拒绝响应（例如 403）；这不是 eBPF 程序直接在 TCP 层生成 HTTP 响应。上线前应在测试环境验证允许和拒绝路径，并配置代理容量和故障监控。

## Hubble 网络可观测性

Hubble 基于 Cilium 的网络流事件提供可观测性。节点级 Hubble API 默认观察本节点流量；部署 Hubble Relay 后可聚合查询集群范围流量，Hubble UI 可展示服务依赖和流量。

Hubble 适合检查流量来源、目标、协议、策略判定和丢弃原因。L7 事件需要相应的 L7 可观测性配置；Hubble 不会自动捕获任意应用的 RPC Trace、业务延迟百分位或全部 HTTP 5xx 指标。这些数据应由应用埋点、Tracing 和指标系统提供。

启用方式、Relay、UI 和 CLI 以 [Hubble 官方指南](https://docs.cilium.io/en/stable/observability/hubble/)为准。验证流量可按官方 [Hubble CLI 指南](https://docs.cilium.io/en/stable/observability/hubble/hubble-cli/)操作。

## 延伸阅读

- [Cilium eBPF Datapath](https://docs.cilium.io/en/stable/network/ebpf/intro/)
- [Cilium L7 Network Policy](https://docs.cilium.io/en/stable/security/policy/layer7/)
- [Network Observability with Hubble](https://docs.cilium.io/en/stable/observability/hubble/)
