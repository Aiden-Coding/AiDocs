---
title: Docker 数据存储与持久化
sidebar_position: 7
---

# Docker 数据存储与持久化

容器可写层适合运行时变化，不适合长期数据保存。

## 存储类型

| 类型 | 生命周期 | 常用场景 |
|---|---|---|
| 容器可写层 | 随容器删除 | 临时运行状态 |
| Volume | 独立于容器 | 数据库、上传文件、应用状态 |
| Bind mount | 依赖宿主机路径 | 开发源码、配置、日志 |
| tmpfs | 内存中 | 临时密钥、缓存、敏感数据 |

## 创建 Volume

```bash
docker volume create app-data
docker run -d --name db \
  -v app-data:/var/lib/postgresql/data \
  postgres:17
docker volume inspect app-data
```

Volume 应由应用或平台完成目录所有权初始化。挂载后可使用宿主机目录，但应避免以宿主机 root 修改容器数据。

## Bind Mount

```bash
docker run -d \
  --mount type=bind,src=/srv/app/config,dst=/app/config,readonly \
  registry.example.com/team/app:1.0
```

生产配置应避免把整个工作目录或宿主机根目录挂入容器。只读挂载能降低意外修改风险。

## Backup 与 Restore

```bash
docker run --rm \
  -v app-data:/data:ro \
  -v "$PWD":/backup \
  alpine tar czf /backup/app-data.tar.gz -C /data .

docker run --rm \
  -v app-data:/data \
  -v "$PWD":/backup \
  alpine tar xzf /backup/app-data.tar.gz -C /data
```

数据库不能只复制运行中的数据目录。应使用数据库原生一致性备份，并定期恢复演练。

## 容量与清理

```bash
docker system df -v
docker volume ls
docker volume inspect app-data
docker volume prune
```

删除卷前确认是否属于现存容器、备份策略和恢复流程。日志、缓存和数据库卷需要独立容量告警。
