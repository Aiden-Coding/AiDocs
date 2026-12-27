---
title: BuildKit 与 Buildx
sidebar_position: 1
---

# BuildKit 与 Buildx

BuildKit 是现代 Docker 构建引擎，支持并行、缓存、Secret、SSH、跨平台和多输出。

## 启用与检查

Docker Desktop 和当前 Docker Engine 通常包含 Buildx：

```bash
docker buildx version
docker buildx ls
docker buildx inspect
```

创建独立构建器：

```bash
docker buildx create --name prod --driver docker-container --use
docker buildx inspect --bootstrap
```

## 构建缓存

```bash
docker buildx build \
  --progress=plain \
  --cache-from type=registry,ref=registry.example.com/team/app:buildcache \
  --cache-to type=registry,ref=registry.example.com/team/app:buildcache,mode=max \
  -t registry.example.com/team/app:1.0.0 \
  --push .
```

缓存分为：

- `type=local`：本地目录缓存。
- `type=registry`：可跨 CI 节点共享。
- `type=gha`：GitHub Actions 缓存。
- `type=s3`：对象存储缓存，需自行治理生命周期。

缓存会加速构建，但不能替代可复现的依赖锁定。

## 多平台镜像

```bash
docker buildx build \
  --platform linux/amd64,linux/arm64 \
  -t registry.example.com/team/app:1.0.0 \
  --push .
```

跨平台构建要确认依赖、原生库、编译器、base image 和发布脚本支持目标架构。

## Build Secret 与 SSH

```bash
docker buildx build \
  --secret id=npm,src="$HOME/.npmrc" \
  --ssh default \
  -t app:1.0 .
```

Secret 不应被写入镜像层或构建日志。镜像不应包含私钥、npm token 或租户凭证。

## 多输出

```bash
docker buildx build \
  --output type=docker \
  -t app:1.0 .

docker buildx build \
  --output type=oci,dest=app.oci.tar .
```
