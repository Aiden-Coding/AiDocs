---
title: Docker Compose 实战
sidebar_position: 8
---

# Docker Compose 实战

Compose 使用声明式文件管理多容器应用、网络、卷、环境变量和依赖关系。

## 基础示例

```yaml
services:
  web:
    image: nginx:1.27-alpine
    ports:
      - "8080:80"
    depends_on:
      api:
        condition: service_healthy
    restart: unless-stopped

  api:
    build: ./api
    environment:
      DATABASE_URL: postgres://app:secret@db:5432/app
    healthcheck:
      test: ["CMD-SHELL", "wget -qO- http://localhost:8080/health || exit 1"]
      interval: 10s
      timeout: 3s
      retries: 5
    restart: unless-stopped

  db:
    image: postgres:17
    environment:
      POSTGRES_DB: app
      POSTGRES_USER: app
      POSTGRES_PASSWORD: secret
    volumes:
      - db-data:/var/lib/postgresql/data

volumes:
  db-data:
```

示例中的数据库密码只用于演示；生产环境应使用 Compose secrets、外部密钥管理或受控环境注入。

## 常用命令

```bash
docker compose up -d
docker compose ps
docker compose logs -f api
docker compose exec api sh
docker compose restart api
docker compose down
docker compose down -v
```

`docker compose down -v` 会删除命名卷，执行前必须确认备份和数据价值。

## 环境覆盖

```yaml
# compose.override.yaml
services:
  api:
    volumes:
      - ./api:/src
```

开发覆盖文件可挂载源码，生产覆盖文件应只调整镜像、端口、资源和安全策略。不要把开发卷映射带入生产。

## 健康检查与启动依赖

`depends_on` 表达服务启动顺序，不等于应用就绪。应用仍应实现重试、连接池恢复和初始化幂等性。

## 配置校验

```bash
docker compose config
docker compose config --services
docker compose build
docker compose pull
docker compose up --wait
```
