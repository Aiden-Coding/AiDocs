---
title: Docker 容器安全加固
sidebar_position: 3
---

# Docker 容器安全加固

容器安全围绕镜像、进程权限、内核隔离、数据和宿主机边界设计。

## 非 Root 运行

Dockerfile 可创建固定 UID，并设置工作目录和文件所有权：

```dockerfile
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN addgroup -S app && adduser -S -u 10001 app -G app
COPY --chown=10001:10001 app.jar /app/app.jar
USER 10001
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
```

运行时可继续固定用户和只读根文件系统：

```bash
docker run -d \
  --read-only \
  --tmpfs /tmp:rw,noexec,nosuid,size=64m \
  --user 10001:10001 \
  app:1.0
```

应用需要写入的目录应挂载明确卷或 tmpfs，不应把根文件系统设为可写。

## 权限与 Capabilities

```bash
docker run -d \
  --cap-drop=ALL \
  --security-opt=no-new-privileges \
  --pids-limit=256 \
  app:1.0
```

只在确认业务需要时添加 capability。例如网络监听应避免依赖 `NET_BIND_SERVICE`，容器内可监听 8080。

## Seccomp、AppArmor 与 SELinux

- 默认 Seccomp 配置用于限制危险系统调用。
- 不要禁用安全配置处理敏捷或兼容问题，应定位缺失依赖或系统调用。
- AppArmor 和 SELinux 策略应与宿主机发行版和部署平台配合。
- 不挂载宿主机 Docker socket，除非工作负载本身是受信的容器平台组件。

## Rootless 与 Docker Socket

Rootless Docker 能减少 Daemon root 权限风险，但仍受宿主机内核和资源限制。

挂载 `/var/run/docker.sock` 等于向容器暴露宿主机控制面。即使不直接赋予 root，具备 socket 权限的容器可运行特权容器并逃逸到宿主机。

## 镜像与运行时检查

```bash
docker inspect app:1.0
docker run --rm app:1.0 id
docker sbom app:1.0
docker scout quickview app:1.0
```

生产基线至少检查：

- Root 用户。
- Privileged 模式。
- Host 网络、PID 和 IPC。
- Docker socket 挂载。
- 可写根文件系统。
- 额外 capability。
- Secret 和环境变量。
- 未固定 digest 的镜像。
