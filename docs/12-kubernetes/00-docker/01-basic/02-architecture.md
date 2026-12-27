---
title: Docker 容器运行时原理
sidebar_position: 2
---

# Docker 容器运行时原理

容器不是轻量虚拟机，而是受 Linux Namespaces 和 Cgroups 隔离的进程集合。

```mermaid
graph LR
    CLI[Docker CLI] --> API[Docker Engine API]
    API --> Daemon[Dockerd]
    Daemon --> Containerd
    Containerd --> Shim
    Shim --> Runc
    Runc --> Process[容器进程]
```

## 核心组件

| 组件 | 职责 |
|---|---|
| Docker CLI | 接收用户命令并调用 Engine API |
| Dockerd | 管理镜像、容器、网络、卷和构建 |
| Containerd | 管理容器生命周期和内容存储 |
| Shim | 解耦容器进程与高层运行时 |
| Runc | 根据 OCI Bundle 创建和启动容器进程 |
| Registry | 存储和分发镜像层与元数据 |

## Linux 隔离机制

- Namespace 隔离进程、网络、挂载、用户、UTS 和 IPC 视图。
- Cgroups 限制 CPU、内存、PID 和设备资源。
- Seccomp、Capabilities、AppArmor 和 SELinux 降低进程权限。
- OverlayFS 等联合文件系统组合只读镜像层和可写容器层。

容器共享宿主机内核，因此内核漏洞、资源耗尽和宿主机设备暴露仍需安全管理。

## OCI 标准

- OCI Image Spec 定义镜像清单、配置和文件层。
- OCI Runtime Spec 定义运行时如何创建容器进程。
- OCI Distribution Spec 定义镜像推送、拉取和鉴权协议。

理解 OCI 能帮助排查 Docker、Containerd、Kubernetes CRI 和第三方工具之间的兼容问题。
