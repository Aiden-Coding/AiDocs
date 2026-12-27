---
title: Docker 容器网络
sidebar_position: 6
---

# Docker 容器网络

容器网络负责端口发布、服务发现、跨容器通信与外部隔离。

## 网络类型

| 类型 | 适用场景 |
|---|---|
| bridge | 单机容器默认网络 |
| user-defined bridge | Compose 或一组相关容器 |
| host | 容器直接使用宿主机网络 |
| none | 无网络能力 |
| macvlan/ipvlan | 容量独立 MAC 或 IP 的特殊网络 |

```bash
docker network ls
docker network create appnet
docker run -d --name db --network appnet postgres:17
docker run -d --name api --network appnet registry.example.com/team/api:1.0
docker network inspect appnet
```

同一 user-defined bridge 网络中的容器可通过容器名解析。例如 `api` 可访问 `db:5432`，无需绑定宿主机端口。

## 端口发布

```bash
docker run -d -p 127.0.0.1:8080:80 nginx:1.27-alpine
```

- `-p 8080:80` 发布到宿主机所有地址。
- `127.0.0.1:8080:80` 只允许本机访问。
- 宿主机防火墙和云安全组仍可拦截或暴露端口。
- 容器端口与宿主机端口可以不同。

## 服务发现与 DNS

默认 bridge 网络不提供自动容器名解析。自定义网络和 Compose 网络提供内置 DNS。

```bash
docker exec api getent hosts db
docker exec api sh -c 'wget -qO- http://db:5432'
```

精简镜像可能没有 DNS 调试工具，应使用应用日志和 `/proc` 或宿主机抓包辅助诊断。

## 常见问题

- 容器只能解析公网域名，但不能解析邻居容器名：检查网络是否为自定义网络。
- 容口已发布但无法访问：检查端口占用、防火墙、代理和监听地址。
- 应用监听 `127.0.0.1`：容器内只监听回环，宿主机流量无法到达。
- 代理变量导致容器访问内网代理：检查 `HTTP_PROXY`、`HTTPS_PROXY` 和 `NO_PROXY`。
