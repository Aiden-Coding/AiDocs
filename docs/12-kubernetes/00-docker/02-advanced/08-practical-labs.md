---
title: Docker 综合实验
sidebar_position: 8
---

# Docker 综合实验

综合实验通过可运行场景串联镜像构建、网络、存储、健康检查和故障排查。

## 实验一：构建并运行 Web 服务

```bash
mkdir -p docker-lab && cd docker-lab
cat > Dockerfile <<'EOF'
FROM nginx:1.27-alpine
COPY index.html /usr/share/nginx/html/index.html
EOF

cat > index.html <<'EOF'
<h1>Docker Lab</h1>
EOF

docker build -t docker-lab:web .
docker run -d --name web -p 127.0.0.1:8080:80 docker-lab:web
curl -f http://127.0.0.1:8080
docker logs web
```

验收标准：

- 镜像可复现构建。
- 宿主机只能从回环地址访问。
- 容器重启后服务恢复。
- 日志可由 Docker 采集。

## 实验二：API 与 PostgreSQL

```yaml
services:
  api:
    build: ./api
    environment:
      DATABASE_URL: postgres://app:lab@db:5432/app
    ports:
      - "127.0.0.1:8080:8080"
    depends_on:
      db:
        condition: service_healthy

  db:
    image: postgres:17
    environment:
      POSTGRES_DB: app
      POSTGRES_USER: app
      POSTGRES_PASSWORD: lab
    volumes:
      - app-db:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app -d app"]
      interval: 5s
      timeout: 3s
      retries: 10

volumes:
  app-db:
```

演练：

1. 启动 API 和数据库。
2. 写入测试数据。
3. 重启 API，确认重连。
4. 重启数据库，确认健康恢复。
5. 删除容器但保留卷，确认数据仍在。
6. 删除卷并恢复备份。

## 实验三：资源与 OOM

```bash
docker run -d --name limited \
  --memory=64m \
  --pids-limit=128 \
  alpine sh -c 'while true; do :; done'

docker stats --no-stream limited
docker inspect limited --format '{{json .State}}'
docker logs limited
```

观察进程、状态和宿主机日志。不要在生产节点运行造成资源耗尽的压测。

## 实验四：故障演练

按以下场景逐项复现：

- 错误镜像 tag。
- 端口占用。
- 数据库 DNS 不可解析。
- PostgreSQL volume 权限错误。
- OOM Kill。
- 磁盘满。
- 错误环境变量。
- 不可用 Registry。
- 容器以 root 启动。
- 日志不断增长。

每次演练都记录症状、证据、根因、修复和预防措施。完成后进入 [Kubernetes 学习路线](../../00-readme.md)。
