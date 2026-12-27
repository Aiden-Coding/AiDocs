---
id: readme
title: Kubernetes 学习路线
sidebar_position: 0
---

# Kubernetes (K8s) 从入门到精通

本系列文档旨在归纳总结 Kubernetes 的核心概念、架构原理以及生产实践。内容涵盖了从小白入门的基础操作，到高级调度的进阶指南，再到生产环境的排障与面试题。

## Docker 前置学习

Docker 是理解容器镜像、网络、存储和容器运行时的基础。建议先完成 [Docker 学习路线](00-docker/00-readme.md)，再进入 Kubernetes 集群与工作负载。

- [Docker 安装与架构](00-docker/01-basic/01-installation.md)
- [Docker 镜像与容器生命周期](00-docker/01-basic/03-image-lifecycle.md)
- [Dockerfile 构建最佳实践](00-docker/01-basic/05-dockerfile.md)
- [Docker Compose 实战](00-docker/01-basic/08-compose.md)
- [安全、可观测性与故障排查](00-docker/02-advanced/03-security.md)

## 目录导读

1. **集群安装**：[Minikube 本地学习环境](01-basic/00-cluster-installation.md)和 [kubeadm 自管集群](01-basic/00-cluster-installation.md)安装流程。
2. **应用部署**：[镜像准备、清单部署、Service 访问、滚动发布和回滚](01-basic/06-application-deployment.md)。
3. **基础入门**：了解 K8s 基本概念、Pod、Deployment、Service 和常用 `kubectl` 命令。
4. **核心架构**：理解控制平面、工作节点、调度链路、控制器和容器运行时。
5. **配置与健康检查**：掌握 ConfigMap、Secret、环境变量、探针和优雅终止。
6. **常用工作负载**：区分 Deployment、StatefulSet、DaemonSet、Job 和 CronJob。
7. **网络与存储**：理解 CNI、Service、Ingress、Gateway API、PV/PVC 和 StorageClass；按[网络与存储实操排障](02-advanced/09-network-storage-runbooks.md)检查 DNS、Service、NetworkPolicy 和 CSI。
8. **高级调度**：掌握 Taint、Toleration、亲和性、拓扑约束和资源扩缩。
9. **资源与弹性**：理解 requests、limits、QoS、HPA、VPA、配额和中断预算。
10. **安全与权限**：建设 RBAC、Pod Security、准入控制、网络隔离和密钥管理。
11. **可观测性**：使用指标、日志、事件、审计和告警定位集群及应用问题。
12. **部署交付**：掌握 Helm、Kustomize、GitOps 和滚动发布。
13. **集群运维**：掌握升级、备份恢复、节点维护、证书和容量规划。
14. **排障与最佳实践**：按应用、工作负载、网络、存储、节点和控制平面分层诊断。
15. **eBPF 与 Cilium**：[eBPF 技术与 Cilium 网络内核架构](02-advanced/04-ebpf-cilium-networking.md)。
16. **高频面试题**：查看 [Kubernetes 高频面试题](../14-interview/04-kubernetes/01-interview-k8s.md)。

## 推荐学习路径

- **入门**：集群安装 → 基础概念 → 核心架构 → 应用部署 → 配置与健康检查 → 常用工作负载。
- **网络存储**：网络与存储 → 高级调度 → 安全与权限。
- **生产运维**：资源与弹性 → 可观测性 → 部署交付 → 集群运维 → 排障。
