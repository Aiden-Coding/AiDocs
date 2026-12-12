---
title: Linux 云初始化与服务器供应
hide_title: true
sidebar_label: 云初始化与服务器供应
sidebar_position: 13
---

## Linux 云初始化与服务器供应

服务器供应是镜像启动到业务可用的自动化过程。cloud-init 或 Ignition 应负责一次性初始化，Ansible 等工具负责持续配置，包管理器负责软件版本。

---

## 一、初始化链路

```mermaid
flowchart LR
    A[镜像模板] --> B[云平台或 PXE 元数据]
    B --> C[cloud-init 或 Ignition]
    C --> D[主机名、用户、网络和磁盘]
    C --> E[软件包与文件写入]
    C --> F[SSH 密钥和服务启动]
    F --> G[Ansible 持续配置]
    G --> H[监控、审计与业务验证]
```

初始化逻辑应幂等、可审计，并在失败时留下明确日志。

---

## 二、cloud-init

```bash
# 查看初始化状态
cloud-init status
cloud-init status --long

# 查看最终实例数据
cloud-init query --all

# 查看初始化日志
journalctl -u cloud-init
sudo cat /var/log/cloud-init.log
sudo cat /var/log/cloud-init-output.log

# 重跑前先清理状态（仅测试环境）
sudo cloud-init clean --logs --reboot
```

不要在已有生产主机上随意清理 cloud-init 状态。

---

## 三、cloud-config 示例

```yaml
#cloud-config
hostname: app01
preserve_hostname: false

users:
  - name: deploy
    groups: [sudo]
    shell: /bin/bash
    sudo: ["ALL=(ALL) NOPASSWD: /usr/bin/systemctl"]
    ssh_authorized_keys:
      - ssh-ed25519 AAAA... replace-with-real-key

ssh_pwauth: false
disable_root: true

package_update: true
packages:
  - curl
  - chrony

write_files:
  - path: /etc/ssh/sshd_config.d/90-cloud-init.conf
    permissions: "0600"
    content: |
      PasswordAuthentication no
      PermitRootLogin no

runcmd:
  - systemctl enable --now chrony
  - systemctl reload sshd
```

示例中的 sudo 权限应缩小到实际部署命令，不要直接复制为生产无限授权。

---

## 四、网络和磁盘初始化

云平台通常通过元数据或 systemd-networkd/NetworkManager 配置网络。自定义网络配置前应确认发行版云网络数据源。

```yaml
network:
  version: 2
  ethernets:
    eth0:
      dhcp4: true
      set-name: eth0
```

磁盘初始化应避免覆盖已有数据：

```yaml
disk_setup:
  /dev/vdb:
    table_type: gpt
    layout: true
    overwrite: false

fs_setup:
  - label: app
    filesystem: xfs
    device: /dev/vdb1
    overwrite: false

mounts:
  - [LABEL=app, /srv/app, xfs, "defaults,nofail", "0", "2"]
```

多磁盘、NVMe 命名和云卷顺序不确定时，应优先使用标签、UUID 或平台设备映射，而不是硬编码 `/dev/vdb`。

---

## 五、Ignition 与不可变系统

Ignition 常用于 Fedora CoreOS 等不可变或最小系统：

- 在首次启动前读取 JSON 配置。
- 只执行一次，不依赖运行时包管理。
- 使用 systemd Units、文件、磁盘和用户声明。
- 配置失败时应阻止或显式报告实例就绪状态。

不可变系统不要把长期配置直接写入运行时，只读根文件系统；可写数据应放入卷或外部存储。

---

## 六、供应失败排查

```bash
# cloud-init 阶段和模块
cloud-init status --long
cloud-init analyze show

# 查看实例元数据来源
journalctl -u cloud-init-local
journalctl -u cloud-init
journalctl -u cloud-final

# 验证网络和 DNS
ip -br address
ip route
resolvectl status

# 验证磁盘和挂载
lsblk -f
findmnt
```

常见失败：

- 用户数据格式、缩进或 Base64 编码错误。
- 云平台替换网络配置后连接中断。
- 主机名、磁盘或密钥权限不正确。
- 包仓库不可达或软件源证书失效。
- 初始化脚本假设非幂等操作或固定设备名。
- SSH 公钥未进入目标用户或目录。

供应完成判据应包括主机名、地址、登录、时钟、磁盘、服务和监控注册。
