---
title: Docker 与 CI/CD
sidebar_position: 7
---

# Docker 与 CI/CD

CI/CD 应使用可复现构建、不可变镜像和最小权限发布流程。

## 基本流水线

```mermaid
flowchart LR
    A[提交代码] --> B[依赖测试]
    B --> C[构建镜像]
    C --> D[扫描与签名]
    D --> E[推送 Registry]
    E --> F[部署制品]
    F --> G[健康验证]
```

流水线至少包含：

1. 单元测试和静态检查。
2. 固定依赖与锁文件校验。
3. BuildKit 构建。
4. 镜像扫描和 SBOM。
5. 签名与 provenance。
6. 推送不可变 tag 和 digest。
7. 部署、健康检查和回滚。

## CI 构建示例

```bash
docker buildx create --use
docker buildx build \
  --platform linux/amd64,linux/arm64 \
  --cache-from type=registry,ref=registry.example.com/team/app:buildcache \
  --cache-to type=registry,ref=registry.example.com/team/app:buildcache,mode=max \
  -t registry.example.com/team/app:${GIT_SHA} \
  --push .
```

Tag 应同时基于提交 SHA、构建 ID 和语义版本，避免每次使用 `latest`。

## 测试镜像

```bash
docker run --rm \
  --network test \
  registry.example.com/team/app:${GIT_SHA} \
  test
```

测试应覆盖：

- 容器以非 root 启动。
- 主进程接收信号并优雅退出。
- 健康检查和依赖就绪。
- 配置缺失时快速失败。
- 日志和指标可采集。
- 只读根文件系统兼容性。

## 部署制品

CI 不应直接把编译产物复制到生产主机。部署系统应接收镜像 digest、配置版本和部署参数，并记录审批与回滚记录。

## 凭证与权限

- Registry 凭证只授予构建节点和发布流水线。
- 部署凭证不能用于镜像构建或源码拉取。
- 使用短期 OIDC 身份替代长期密码。
- 隔离 PR 构建与生产发布。
- 防止构建日志、缓存和镜像层暴露 Secret。
