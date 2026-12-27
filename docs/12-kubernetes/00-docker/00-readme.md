---
title: Docker 学习路线
hide_title: true
sidebar_label: 介绍 & 路线图
sidebar_position: 0
slug: /docker/
---

# Docker 学习路线

Docker 用于构建、分发和运行容器化应用。本专栏作为 Kubernetes 前置篇，重点建立镜像、容器、网络、存储、运行时和生产交付的完整认知。

## 学习目标

| 阶段 | 能力目标 | 关键产物 |
|---|---|---|
| 基础入门 | 安装环境、运行容器、理解镜像与容器生命周期 | 可运行的单容器应用 |
| 镜像工程 | 编写 Dockerfile、控制构建上下文与缓存 | 可复现的多阶段镜像 |
| 服务编排 | 配置网络、持久化和多容器服务 | 可启动的 Compose 应用 |
| 生产进阶 | 管理供应链、安全、资源、日志和交付 | 可部署、可诊断、可回滚的镜像 |

```mermaid
mindmap
  root((Docker 工程能力))
    环境与运行时
      Docker Desktop
      Docker Engine
      Containerd
      OCI
    镜像与构建
      Registry
      Dockerfile
      BuildKit
      Buildx
    容器运行
      Namespace
      Cgroups
      网络
      持久化存储
    工程交付
      Compose
      安全加固
      可观测性
      CI/CD
```

## 推荐学习顺序

1. 完成 [安装与架构](01-basic/01-installation.md)，确认 Docker CLI、Daemon 和容器运行时状态。
2. 理解 [镜像与容器生命周期](01-basic/03-image-lifecycle.md)，区分镜像、容器、层和仓库。
3. 练习 [容器基本操作](01-basic/04-container-operations.md)，掌握启动、日志、进入、资源限制和清理。
4. 编写 [Dockerfile](01-basic/05-dockerfile.md)，掌握缓存、多阶段构建和非 root 用户。
5. 学习 [容器网络](01-basic/06-networking.md) 与 [数据存储](01-basic/07-storage.md)。
6. 使用 [Docker Compose](01-basic/08-compose.md) 组合应用、数据库、网络和卷。
7. 进入 BuildKit、供应链、安全、可观测性、CI/CD 和故障排查。
8. 完成 [综合实验](02-advanced/08-practical-labs.md)，再学习 Kubernetes 集群和工作负载。

## 基础文档

- [Docker 安装与架构](01-basic/01-installation.md)
- [容器运行时原理](01-basic/02-architecture.md)
- [镜像与容器生命周期](01-basic/03-image-lifecycle.md)
- [容器基本操作](01-basic/04-container-operations.md)
- [Dockerfile 构建最佳实践](01-basic/05-dockerfile.md)
- [容器网络](01-basic/06-networking.md)
- [数据存储与持久化](01-basic/07-storage.md)
- [Docker Compose 实战](01-basic/08-compose.md)

## 进阶文档

- [BuildKit 与 Buildx](02-advanced/01-buildkit-buildx.md)
- [镜像仓库与供应链](02-advanced/02-registry-and-supply-chain.md)
- [容器安全加固](02-advanced/03-security.md)
- [资源限制与可观测性](02-advanced/04-resource-observability.md)
- [Compose 生产配置](02-advanced/05-compose-production.md)
- [容器故障排查](02-advanced/06-troubleshooting.md)
- [Docker 与 CI/CD](02-advanced/07-cicd.md)
- [综合实验](02-advanced/08-practical-labs.md)

## 下一站

- [Kubernetes 学习路线](../00-readme.md)
- [Kubernetes 集群安装](../01-basic/00-cluster-installation.md)
