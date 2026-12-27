---
title: Docker 资源限制与可观测性
sidebar_position: 4
---

# Docker 资源限制与可观测性

生产容器需要可验证的资源配额、健康状态、日志和指标。

## CPU 与内存

```bash
docker run -d \
  --name api \
  --cpus=1.0 \
  --cpu-shares=1024 \
  --memory=512m \
  --memory-reservation=256m \
  --pids-limit=256 \
  api:1.0
```

- `--memory` 是硬上限。
- `--cpus` 是平均配额，不是宿主机独占核数。
- 内存压力会触发缓存回收、OOM Kill 或宿主机 swap 压力。
- `--pids-limit` 会影响线程池、工作进程和数据库连接。

## 日志

```bash
docker inspect api --format '{{.HostConfig.LogConfig}}'
docker logs --since 10m api
```

配置日志轮转：

```json
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "50m",
    "max-file": "5"
  }
}
```

应用应输出结构化日志到 stdout/stderr，由容器平台统一采集。

## 健康检查

```dockerfile
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/health || exit 1
```

健康检查应只表达依赖就绪和业务可服务状态，不应执行耗时或破坏性操作。

## 统计与指标

```bash
docker stats --no-stream
docker inspect api --format '{{json .State}}'
```

大规模环境应采集：

- 容器 CPU、内存、网络、块 I/O。
- 重启次数与退出码。
- OOM 和 PID 限制事件。
- 镜像磁盘占用与卷容量。
- 日志速率、错误率和延迟。
- Docker/Containerd Daemon 状态。

告警应结合宿主机容量和应用 SLO，避免把单个容器短时峰值误判为系统故障。
