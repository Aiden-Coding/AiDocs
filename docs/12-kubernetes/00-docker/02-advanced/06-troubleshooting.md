---
title: Docker 容器故障排查
sidebar_position: 6
---

# Docker 容器故障排查

容器故障可按镜像、容器、网络、存储、资源和宿主机六层排查。

## 排查顺序

```mermaid
flowchart TD
    A[容器异常] --> B[查看 ps 与状态]
    B --> C[查看 logs 与 exit code]
    C --> D[查看 inspect 与事件]
    D --> E[网络或存储或资源]
    E --> F[宿主机与 Daemon]
```

## 启动失败

```bash
docker ps -a
docker inspect container_name
docker logs container_name
docker events --since 30m
```

重点检查：

- 镜像不存在或架构不兼容。
- ENTRYPOINT 或命令参数错误。
- 用户或文件权限错误。
- 环境变量缺失。
- 端口、卷或网络冲突。
- 宿主机磁盘、内存或 PID 耗尽。

## 网络问题

```bash
docker network ls
docker network inspect network_name
docker port container_name
docker exec container_name cat /etc/resolv.conf
ss -lntp
```

检查容器是否监听 `0.0.0.0`，而不是只监听回环。检查端口发布、DNS、代理、防火墙和容器网络。

## 存储问题

```bash
docker volume ls
docker volume inspect volume_name
docker system df
df -h
df -i
```

症状包括只读文件系统、权限拒绝、卷为空、磁盘满、inode 耗尽和数据库数据损坏。不要直接在生产容器删除或格式化卷。

## OOM 与资源

```bash
docker stats --no-stream
docker inspect container_name --format '{{json .State}}'
dmesg | tail -n 100
```

若容器状态是 OOM Killed，检查 JVM、Node.js、数据库或缓存堆大小与宿主机内存配额。

## 镜像与构建失败

```bash
docker build --progress=plain --no-cache -t app:test .
docker buildx build --progress=plain .
docker image inspect image_name
```

检查 base image、平台、私有 Registry 鉴权、构建上下文、缓存、包仓库和网络代理。

## Daemon 不可用

Linux：

```bash
sudo systemctl status docker
sudo journalctl -u docker --since "30 minutes ago"
sudo systemctl restart docker
docker info
```

重启 Docker Daemon 前确认容器运行时策略、现存容器影响和磁盘状态。只重启一个异常组件，不盲目重启整台宿主机。
