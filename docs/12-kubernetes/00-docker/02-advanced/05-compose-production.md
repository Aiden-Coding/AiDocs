---
title: Compose 生产配置
sidebar_position: 5
---

# Compose 生产配置

Docker Compose 可管理单机或边缘生产应用，但不等于分布式容器编排平台。

## 分环境覆盖

```yaml
# compose.yaml
services:
  api:
    image: registry.example.com/team/api:${API_TAG:?API_TAG required}
    restart: unless-stopped
    read_only: true
```

```yaml
# compose.prod.yaml
services:
  api:
    deploy:
      resources:
        limits:
          cpus: "1.0"
          memory: 512M
    logging:
      driver: json-file
      options:
        max-size: "50m"
        max-file: "5"
```

启动：

```bash
API_TAG=1.0.0 docker compose -f compose.yaml -f compose.prod.yaml up -d
docker compose -f compose.yaml -f compose.prod.yaml config
```

## Secrets

```yaml
services:
  api:
    secrets:
      - database_password

secrets:
  database_password:
    file: ./secrets/database_password
```

Secret 文件不应提交到 Git。生产应使用 Vault、云密钥管理或宿主机受控文件。

## 部署策略

Compose 单机部署应明确：

- 镜像 tag 和 digest。
- 网络端口和防火墙。
- 卷和备份。
- 启动顺序与健康检查。
- 日志轮转与磁盘容量。
- 更新、回滚和恢复步骤。
- 宿主机变更和重启策略。

更新示例：

```bash
docker compose pull api
docker compose up -d --no-deps api
docker compose ps
docker compose logs --tail=100 api
```

确认回滚版本后再执行：

```bash
API_TAG=0.9.0 docker compose up -d --no-deps api
```

Compose 适合单机、边缘和受控环境。大规模弹性、跨主机调度、自愈和滚动发布应使用 Kubernetes 或其他编排平台。
