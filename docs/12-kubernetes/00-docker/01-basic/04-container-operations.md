---
title: 容器基本操作
sidebar_position: 4
---

# 容器基本操作

熟练掌握容器生命周期、日志和资源限制，是进入服务编排和故障排查的基础。

## 启动容器

```bash
docker run -d \
  --name api \
  --restart unless-stopped \
  -p 8080:8080 \
  -e APP_ENV=production \
  registry.example.com/team/api:1.0.0
```

- `-d` 后台运行。
- `--restart` 控制 Daemon 重启后的策略。
- `-p hostPort:containerPort` 发布端口。
- `-e` 提供环境变量；敏感值不应写入镜像层或 Shell 历史。

## 查看与进入

```bash
docker ps
docker ps -a
docker logs -f --tail 100 api
docker inspect api
docker exec -it api sh
docker stats api
docker top api
```

生产容器尽量只包含运行时依赖，因此精简镜像可能没有 `sh`、`curl` 或包管理器。排查时应优先使用日志、inspect、exec probe 和宿主机工具。

## 资源限制

```bash
docker run -d \
  --name limited \
  --memory 512m \
  --memory-reservation 256m \
  --cpus 1.0 \
  --pids-limit 256 \
  nginx:1.27-alpine
```

- 内存超限可能触发容器进程被 OOM Kill。
- CPU 限制是配额，不等于预留独占 CPU。
- PID 限制能防止进程或线程耗尽；也可能暴露应用线程配置问题。

## 复制与清理

```bash
docker cp api:/app/config.yaml ./config.yaml
docker stop api
docker rm api
docker container prune
```

容器外部状态应由持久卷或外部存储保存。`docker cp` 更适合诊断和一次性操作，不替代备份与发布流程。
