---
title: 镜像与容器生命周期
sidebar_position: 3
---

# 镜像与容器生命周期

镜像是只读模板，容器是由镜像启动的运行实例。

## 常用生命周期

```bash
docker pull nginx:1.27-alpine
docker images
docker run -d --name web -p 8080:80 nginx:1.27-alpine
docker ps
docker stop web
docker start web
docker rm web
docker rmi nginx:1.27-alpine
```

镜像会被容器引用时不能直接删除。先停止并删除容器，再执行镜像清理。

## 镜像层

镜像由多个只读层构成：

1. 基础操作系统或精简运行时层。
2. 包安装与依赖层。
3. 应用构建产物层。
4. 配置、元数据和启动参数。

相同基础层可跨镜像复用；容器启动后会叠加可写层。频繁写入的应用数据不应依赖可写层持久保存。

## 命名与标签

```text
registry.example.com/team/app:1.0.0
|---------|  |--| |-|
 registry   repo  tag
```

- 不带 tag 的拉取默认使用 `latest`，但不代表稳定版本。
- 发布镜像应使用版本 tag 或不可变 digest。
- 同一 tag 可被覆盖，构建、部署和回滚都应记录 digest。

```bash
docker inspect nginx:1.27-alpine
docker image ls --digests
docker pull nginx@sha256:<digest>
```

## 清理与磁盘

```bash
docker container prune
docker image prune
docker volume ls
docker system df
docker system prune
```

不要在生产环境盲目执行 `docker system prune -a --volumes`。清理前确认未使用的卷、缓存和构建对象是否仍被回滚或恢复流程需要。
