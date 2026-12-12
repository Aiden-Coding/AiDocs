---
id: cluster-installation
title: Kubernetes 集群安装指南
sidebar_position: 0
---

# Kubernetes 集群安装指南

先按学习、开发或生产环境选择集群方案。Minikube 适合个人本地学习；kubeadm 用于在 Linux 主机上搭建自管集群；生产环境也可以使用云厂商托管集群。

## 方案选择

| 方案 | 适用场景 | 运维责任 |
| --- | --- | --- |
| Minikube | 本地学习、功能验证 | 个人维护本地 VM 或容器 |
| kind | CI、测试、多节点本地集群 | 个人维护 Docker/Podman 环境 |
| kubeadm | 自管 Linux 集群、理解集群组件 | 团队负责主机、控制平面、升级和备份 |
| 托管 Kubernetes | 生产业务 | 云厂商管理部分控制平面，用户仍负责工作负载和集群配置 |

不要把本地单节点集群当作高可用生产环境。生产选型还需评估控制平面冗余、网络插件、存储、备份、监控和升级策略。

## 本地安装：Minikube

### 安装工具

需要安装容器或虚拟机驱动，以及 `kubectl` 和 Minikube。Windows 用户可使用 winget 安装 `kubectl`；Minikube 安装包和 macOS/Linux 安装方式见官方安装指南。

```powershell
winget install -e --id Kubernetes.kubectl
kubectl version --client
```

Minikube 安装方式因操作系统和驱动不同而异。请参考 [Minikube 安装指南](https://minikube.sigs.k8s.io/docs/start/)，Windows 可使用 Docker Desktop 或 Hyper-V 驱动。

### 创建和验证集群

Docker Desktop 已启动时，可以创建本地集群：

```powershell
minikube start --driver=docker
kubectl config current-context
kubectl get nodes
kubectl get pods -A
```

若使用其他驱动，按 Minikube 官方驱动文档替换 `--driver` 参数。切换集群前检查当前 Context，避免把测试资源误部署到生产集群：

```powershell
kubectl config get-contexts
kubectl config use-context minikube
```

本地集群停止和删除：

```powershell
minikube stop
minikube delete
```

## 自管集群：kubeadm 流程

kubeadm 面向 Linux 主机。正式安装前需对照 Kubernetes 当前版本文档逐项核对系统要求和命令，不要将不同 Kubernetes 次版本的仓库或软件包混用。

### 主机准备

至少准备一台控制平面主机和所需工作节点，并确认：

- 操作系统、内核和 CPU 架构受目标 Kubernetes 版本支持。
- 每台主机有唯一主机名、MAC 地址和产品 UUID。
- 主机间网络互通，并开放控制平面、kubelet、etcd 和 CNI 所需端口。
- 已配置容器运行时，例如 containerd，并核对 cgroup driver。
- Swap 配置符合目标版本及 kubelet 的要求。
- 节点时间同步、DNS 和防火墙策略正常。

### 安装组件并初始化控制平面

在所有节点安装与目标集群版本兼容的 `kubeadm`、`kubelet` 和 `kubectl`。具体仓库配置和安装命令请使用 [安装 kubeadm 官方指南](https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/install-kubeadm/)。

在控制平面节点执行初始化。Pod CIDR 必须与选用的 CNI 插件配置一致；如果 CNI 不需要预设 CIDR，不要添加该参数：

```bash
sudo kubeadm init --pod-network-cidr=<与所选 CNI 匹配的 Pod CIDR>
```

初始化成功后，按终端提示配置当前用户的 kubeconfig。常见 Linux 用户配置方式：

```bash
mkdir -p "$HOME/.kube"
sudo cp -i /etc/kubernetes/admin.conf "$HOME/.kube/config"
sudo chown "$(id -u):$(id -g)" "$HOME/.kube/config"
```

安装与 Kubernetes 版本兼容的 CNI 插件后，确认控制平面和系统 Pod 状态：

```bash
kubectl get nodes
kubectl get pods -n kube-system
```

### 加入工作节点

在每台工作节点执行 `kubeadm init` 输出的 `kubeadm join` 命令。加入后回到控制平面确认节点就绪：

```bash
kubectl get nodes -o wide
```

不要在文档、脚本仓库或聊天记录中长期保存 Join Token。若 Token 过期，应在控制平面重新生成。

## 实操示例：Ubuntu 24.04 + kubeadm + containerd

以下流程假设所有主机运行 Ubuntu Server 24.04 LTS、使用 systemd 和 amd64，并安装 Kubernetes 1.37、containerd 1.x 与 Calico 3.33.1。Kubernetes 官方当前文档版本为 1.37；升级到其他次版本时，必须同步调整 apt 仓库 URL 并按对应版本官方指南复核命令。

此示例创建一个控制平面节点和一个或多个工作节点，不构成高可用集群。生产环境先规划 API Server 负载均衡、网段、防火墙、存储和备份。

### 1. 准备所有主机

以下命令在控制平面和每个工作节点上分别执行。先确认主机名唯一，节点间网络可达，系统时间同步，并按 [Kubernetes 所需端口](https://kubernetes.io/docs/reference/networking/ports-and-protocols/)配置防火墙。

关闭 Swap。`swapoff` 只对当前启动有效；还需通过系统配置持久禁用 Swap，重启后再次用 `swapon --show` 确认无输出：

```bash
sudo swapoff -a
swapon --show
```

加载网络所需内核模块并启用 IPv4 转发：

```bash
cat <<EOF | sudo tee /etc/modules-load.d/k8s.conf
overlay
br_netfilter
EOF

sudo modprobe overlay
sudo modprobe br_netfilter

cat <<EOF | sudo tee /etc/sysctl.d/k8s.conf
net.bridge.bridge-nf-call-iptables = 1
net.bridge.bridge-nf-call-ip6tables = 1
net.ipv4.ip_forward = 1
EOF

sudo sysctl --system
```

### 2. 安装并配置 containerd

在 Ubuntu 软件仓库安装 containerd，并生成默认配置：

```bash
sudo apt-get update
sudo apt-get install -y containerd
sudo mkdir -p /etc/containerd
containerd config default | sudo tee /etc/containerd/config.toml
```

编辑 `/etc/containerd/config.toml`，确保 `cri` 不在 `disabled_plugins` 列表中，并为 containerd 1.x 的 `runc` 配置启用 systemd cgroup：

```toml
[plugins."io.containerd.grpc.v1.cri".containerd.runtimes.runc.options]
  SystemdCgroup = true
```

配置项在 containerd 2.x 中的位置不同；请按[官方容器运行时指南](https://kubernetes.io/docs/setup/production-environment/container-runtimes/)使用对应版本的配置。保存后启动并验证：

```bash
sudo systemctl enable --now containerd
sudo systemctl restart containerd
sudo systemctl status containerd --no-pager
containerd --version
```

### 3. 安装 Kubernetes 组件

在所有节点添加 Kubernetes 1.37 apt 仓库并安装 `kubelet`、`kubeadm` 和 `kubectl`：

```bash
sudo apt-get update
sudo apt-get install -y apt-transport-https ca-certificates curl gpg
sudo mkdir -p -m 755 /etc/apt/keyrings
curl -fsSL https://pkgs.k8s.io/core:/stable:/v1.37/deb/Release.key |
  sudo gpg --dearmor -o /etc/apt/keyrings/kubernetes-apt-keyring.gpg

echo 'deb [signed-by=/etc/apt/keyrings/kubernetes-apt-keyring.gpg] https://pkgs.k8s.io/core:/stable:/v1.37/deb/ /' |
  sudo tee /etc/apt/sources.list.d/kubernetes.list

sudo apt-get update
sudo apt-get install -y kubelet kubeadm kubectl
sudo apt-mark hold kubelet kubeadm kubectl
sudo systemctl enable --now kubelet
```

`pkgs.k8s.io` 仓库按 Kubernetes 次版本区分；正常系统更新不会升级被 hold 的 Kubernetes 软件包。集群升级时按[kubeadm 升级指南](https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-upgrade/)显式解锁并升级。

在执行 `kubeadm init` 或 `kubeadm join` 前，kubelet 可能因尚无集群配置而反复重启；此阶段属于预期行为。

### 4. 初始化控制平面并安装 Calico

以下命令只在控制平面主机执行。示例使用 Calico 默认 Pod CIDR `192.168.0.0/16`；确认它不与主机、VPC、Service CIDR 或现有网络重叠。若更改 CIDR，必须同时修改 kubeadm 参数和 Calico 的 IPPool 配置。

```bash
sudo kubeadm init \
  --cri-socket=unix:///run/containerd/containerd.sock \
  --pod-network-cidr=192.168.0.0/16
```

配置当前 Linux 用户使用集群：

```bash
mkdir -p "$HOME/.kube"
sudo cp -i /etc/kubernetes/admin.conf "$HOME/.kube/config"
sudo chown "$(id -u):$(id -g)" "$HOME/.kube/config"
```

安装匹配 Kubernetes 1.36 及以上版本的 Calico 3.33.1 CRD、Operator 和默认资源配置：

```bash
kubectl create -f https://raw.githubusercontent.com/projectcalico/calico/v3.33.1/manifests/v3_projectcalico_org.yaml
kubectl create -f https://raw.githubusercontent.com/projectcalico/calico/v3.33.1/manifests/tigera-operator.yaml
kubectl create -f https://raw.githubusercontent.com/projectcalico/calico/v3.33.1/manifests/custom-resources.yaml
```

等待 Calico 和 CoreDNS 就绪：

```bash
kubectl get tigerastatus
kubectl get pods -n kube-system -w
kubectl get nodes -o wide
```

若使用私有镜像仓库、非默认 Pod CIDR 或自定义网络路由，先按 [Calico 安装文档](https://docs.tigera.io/calico/latest/getting-started/kubernetes/quickstart)调整配置，不要直接使用默认 `custom-resources.yaml`。

### 5. 加入工作节点并验收

在每台已完成前述主机准备、containerd 和 Kubernetes 组件安装的工作节点上，运行控制平面 `kubeadm init` 输出的 `kubeadm join` 命令。该命令含短期认证 Token，不要提交到版本控制。

回到控制平面确认所有节点为 `Ready`，并检查系统组件：

```bash
kubectl get nodes -o wide
kubectl get pods -A
kubectl get events -A --sort-by=.lastTimestamp
```

节点 `NotReady` 时先检查 CNI Pod、`containerd` 和 kubelet 日志；CoreDNS 在 Pod 网络插件安装完成前不会就绪。

### 生产环境注意事项

- 高可用控制平面需要多个控制平面节点和稳定的 API Server 负载均衡入口；单节点 `kubeadm init` 不会自动形成高可用。
- 先规划 Pod、Service 和主机网段，避免网段重叠。
- 配置 etcd 备份并演练恢复；有状态应用还需单独备份持久卷数据。
- 安装 Ingress/Gateway、StorageClass、指标和日志组件，并验证证书轮换和集群升级流程。
- 通过自动化工具管理主机和集群配置，减少手工节点之间的差异。

完整操作步骤见 [kubeadm 创建集群官方指南](https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/)。

## Windows 上连接集群

Windows 可以运行 `kubectl` 并连接本地或远程集群；远程访问还需要管理员提供 kubeconfig 和相应凭证：

```powershell
kubectl config get-contexts
kubectl config use-context <context-name>
kubectl cluster-info
kubectl get nodes
```

从可信管理员处安全获取 kubeconfig。它通常包含集群凭证，不要提交到 Git，也不要将文件内容贴到公开渠道。`kubectl` 客户端版本应与集群版本保持在官方支持的偏差范围内，参见 [Windows 安装 kubectl](https://kubernetes.io/docs/tasks/tools/install-kubectl-windows/)。
