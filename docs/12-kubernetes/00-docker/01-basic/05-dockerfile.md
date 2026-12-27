---
title: Dockerfile 构建最佳实践
sidebar_position: 5
---

# Dockerfile 构建最佳实践

Dockerfile 决定镜像复现性、构建速度、运行权限和供应链安全。

## 最小化示例

```dockerfile
# syntax=docker/dockerfile:1
FROM eclipse-temurin:21-jre-alpine

WORKDIR /app
RUN addgroup -S app && adduser -S app -G app
COPY --chown=app:app app.jar /app/app.jar
USER app
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
```

## 多阶段构建

```dockerfile
# syntax=docker/dockerfile:1
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml .
RUN mvn dependency:go-offline
COPY src ./src
RUN mvn -DskipTests package

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=build /src/target/app.jar ./app.jar
USER 10001
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
```

构建阶段保留编译器、源码和缓存；运行阶段只保留 JRE 与应用产物。

## 缓存与上下文

`COPY` 的源文件变更会使其后续指令失效。因此应先复制依赖清单并安装依赖，再复制源码。

```dockerfile
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build
```

配合 `.dockerignore` 排除密钥、日志、依赖目录、构建产物和版本控制目录：

```text
.git
.idea
node_modules
dist
*.log
.env*
```

## 指令约定

- 使用固定版本或 digest 的基础镜像。
- 合理合并相关 `RUN`，减少不必要层。
- 使用 `COPY` 替代不必要的 `ADD`。
- 不在镜像中保存密码、私钥、证书和配置密钥。
- 使用 `HEALTHCHECK` 或外部探针表达应用健康状态。
- 使用 `USER` 避免默认 root。
- 使用 `ENTRYPOINT` 保存启动语义，使用 `CMD` 提供可覆盖参数。

构建后应检查最终镜像大小、用户、暴露端口、层和漏洞，而不是只确认容器能启动。
