---
title: Docker 安装与常用环境
sidebar_position: 1
---

# Docker 安装与常用环境

Docker 客户端与 Docker Engine 分工明确：CLI 构造请求，Daemon 管理镜像、容器、网络和卷。

## Linux 安装

```bash
# Ubuntu/Debian 示例
sudo apt-get update
sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
sudo docker run --rm hello-world
```

若无法免 sudo 使用 Docker，应将用户加入 `docker` 组后重新登录：

```bash
sudo usermod -aG docker "$USER"
newgrp docker
docker run --rm hello-world
```

生产服务器优先使用发行版支持的官方 Docker Engine 包，并锁定可审计版本。

## macOS 与 Windows

- macOS 和 Windows 可使用 Docker Desktop。
- Windows 容器场景可选 Windows 容器模式；Linux 开发通常使用 WSL 2。
- 虚拟机、WSL 和桌面应用需要足够的 CPU、内存、交换区和磁盘空间。

## 状态检查

```bash
docker version
docker info
docker context ls
docker compose version
docker buildx version
```

重点检查：

- `Client` 与 `Server` 是否能正常通信。
- `Server` 是否显示预期的容器运行时和架构。
- 默认 context 是否指向远程或公司环境中的 Engine。
- 磁盘、端口和代理配置是否影响拉取与构建。

## 镜像源与代理

企业环境应通过受控 Registry 或镜像代理拉取基础镜像。不要在生产主机中配置不可信的公共 mirror。代理配置应同时覆盖 Docker Engine 和构建容器。

```json
{
  "proxies": {
    "httpProxy": "http://proxy.example.com:8080",
    "httpsProxy": "http://proxy.example.com:8080",
    "noProxy": "127.0.0.1,localhost,.example.com"
  }
}
```

修改配置后重载 Engine：

```bash
sudo systemctl daemon-reload
sudo systemctl restart docker
docker info
```
