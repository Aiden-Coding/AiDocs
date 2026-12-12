---
title: Linux 容器运行时实战
hide_title: true
sidebar_label: 容器运行时实战
sidebar_position: 5
---

## Linux 容器运行时实战

容器不是独立虚拟机，而是基于 Linux Namespaces、Cgroups、文件系统和网络能力组合出的受限进程环境。理解运行时链路有助于排查构建、启动、网络、存储和资源限制问题。

---

## 一、OCI 容器栈

```mermaid
flowchart LR
    A[用户 Docker 或 Podman 命令] --> B[客户端或守护进程]
    B --> C[CRI 或容器引擎]
    C --> D[containerd 或 CRI-O]
    D --> E[runc 等 OCI 运行时]
    E --> F[Namespace + Cgroup + Mount]
```

常见组件：

- 镜像规范：定义文件系统层、配置和元数据。
- 容器规范：定义进程、Namespace、Cgroup、安全配置和挂载。
- 守护进程：`dockerd`、`containerd` 或 CRI-O。
- OCI 运行时：通常为 `runc`，负责启动容器进程。
- CLI：`docker`、`podman` 或 Kubernetes CRI 客户端。

---

## 二、安装与运行时选择

Docker 适合桌面和传统 Docker Engine 场景；Podman 适合 rootless、systemd 和无守护进程场景。

```bash
# 查看 Docker 信息
docker info

# 查看容器运行时
docker info --format '{{.Runtimes}}'

# 查看 Podman 信息
podman info

# 启动测试容器
docker run --rm hello-world
podman run --rm docker.io/library/hello-world
```

生产节点应锁定镜像仓库来源、运行时版本和 Kubernetes 组件兼容性，不要混用不同发行版安装源和未验证仓库。

---

## 三、镜像与容器生命周期

```bash
# 拉取、列出和检查镜像
docker pull nginx:1.27-alpine
docker image ls
docker image inspect nginx:1.27-alpine

# 创建并后台运行
docker run -d --name web --read-only --pids-limit 256 \
  -p 127.0.0.1:8080:80 nginx:1.27-alpine

# 查看状态和日志
docker ps
docker logs --tail 100 web

# 进入容器排障
docker exec -it web /bin/sh

# 停止并删除
docker stop web
docker rm web
```

镜像是不可变交付物。运行时修改容器文件系统不应作为主部署流程；需要持久化的数据应放入卷或外部存储。

---

## 四、资源限制

```bash
# 限制 CPU 和内存
docker run -d --name app \
  --cpus 1.5 --memory 512m --memory-reservation 256m \
  nginx:1.27-alpine

# 限制进程数和只读根文件系统
docker run -d --name api \
  --read-only --tmpfs /tmp:rw,nosuid,nodev,noexec \
  --pids-limit 128 nginx:1.27-alpine

# 查看容器资源使用
docker stats

# 查看底层 Cgroup
docker inspect app --format '{{.HostConfig.CgroupParent}}'
```

容器内可见的 CPU 数量不一定等于宿主机配额。排查 CPU 节流时应同时检查宿主机 Cgroup、运行时配置和调度指标。

---

## 五、网络与端口

```bash
# 查看 Docker 网络
docker network ls
docker network inspect bridge

# 创建隔离网络
docker network create app-net

# 将容器加入网络
docker run -d --name api --network app-net nginx:1.27-alpine

# 使用固定宿主机端口
docker run -d --name web -p 127.0.0.1:8080:80 nginx:1.27-alpine

# 查看容器网络和端口
docker port web
docker exec web ip addr
```

Docker 默认 NAT、bridge 和端口映射可能与宿主机防火墙、SELinux/AppArmor 规则或云安全组交互。排查时应检查容器端口、宿主机端口、策略路由和外部防火墙。

---

## 六、存储卷与持久化

```bash
# 创建具名卷
docker volume create app-data

# 挂载具名卷
docker run -d --name db \
  -v app-data:/var/lib/app \
  nginx:1.27-alpine

# 查看卷详情
docker volume inspect app-data

# 只读挂载配置
docker run --rm -v "$PWD/config:/config:ro" nginx:1.27-alpine
```

容器删除不会自动删除具名卷，但主机目录数据仍可能因为错误挂载、权限或 UID 映射丢失可用性。数据库应使用平台原生卷、快照和备份，而不是依赖容器可写层。

---

## 七、安全加固

```bash
# 非特权运行示例
docker run -d --name app \
  --user 10001:10001 --read-only --pids-limit 128 \
  --security-opt no-new-privileges \
  nginx:1.27-alpine

# 探查镜像层和漏洞
docker history nginx:1.27-alpine
docker image inspect nginx:1.27-alpine
```

推荐基线：

- 使用最小镜像和固定标签或 digest。
- 不以 root 运行业务进程。
- 禁用未使用的 capabilities 和特权模式。
- 不挂载 Docker socket、主机 `/` 或 `/proc`，除非受控特权工具确实需要。
- 限制读写文件系统、进程数、内存和 CPU。
- 扫描镜像并验证构建来源和签名。
- 使用只读配置和独立 Secret 管理。

---

## 八、故障排查

```bash
# 守护进程和运行时日志
journalctl -u docker -n 200
journalctl -u containerd -n 200

# 查看容器详细状态
docker inspect web

# 查看退出原因
docker inspect web --format '{{.State.ExitCode}} {{.State.Error}}'

# 查看进程、网络和挂载
docker exec web ps -ef
docker exec web cat /proc/1/status
docker exec web cat /proc/mounts
```

常见现象：

- 镜像启动失败：检查入口命令、工作目录、环境变量和架构。
- Permission denied：检查 UID/GID、SELinux/AppArmor、卷权限和只读挂载。
- 容器无网络：检查 veth、bridge、防火墙、DNS 和端口映射。
- OOM Killed：检查应用内存、宿主机内存和 Cgroup 限制。
- 运行缓慢：检查 CPU 节流、磁盘 I/O、网络丢包和宿主机资源争用。
