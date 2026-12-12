---
title: Linux 主机安全加固基线
hide_title: true
sidebar_label: 主机安全加固
sidebar_position: 8
---

## Linux 主机安全加固基线

安全加固应从最小化暴露面、最小权限、补丁管理、审计和恢复能力共同入手。单一规则不能替代资产识别、基线验证和持续监控。

---

## 一、安全基线流程

```mermaid
flowchart TD
    A[识别资产和业务责任] --> B[最小化安装与开放端口]
    B --> C[账户、sudo 和 SSH 加固]
    C --> D[补丁与内核更新]
    D --> E[强制访问控制和审计]
    E --> F[日志、告警与文件完整性]
    F --> G[持续扫描和定期演练]
```

加固前记录基线配置、变更窗口、回滚方法和服务负责人。

---

## 二、账户与 sudo

```bash
# 查看登录账户
getent passwd

# 查看用户组
groups deploy

# 查看 sudo 权限
sudo -l -U deploy

# 查看 sudo 日志
journalctl -t sudo
```

原则：

- 禁止共享账号，使用唯一登录身份。
- 人工登录使用普通用户和 sudo，不让应用账号交互登录。
- SSH 禁用直接 root 登录和密码登录。
- sudo 按最小命令范围授权，不给普通部署账号无条件 `ALL=(ALL) ALL`。
- 服务账号使用非登录 Shell 和受限主目录。
- 离职或角色变更后及时撤销密钥、账号和 sudo 配置。

---

## 三、SSH 基线

```ini
# /etc/ssh/sshd_config
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitEmptyPasswords no
PubkeyAuthentication yes
X11Forwarding no
AllowTcpForwarding no
AllowUsers deploy
MaxAuthTries 3
LoginGraceTime 30
ClientAliveInterval 300
ClientAliveCountMax 2
```

修改后先检查配置，再重载：

```bash
sudo sshd -t
sudo systemctl reload sshd
sudo sshd -T
```

生产环境应限制源地址、使用跳板机或 VPN，并通过密钥轮换和证书撤销管理密钥生命周期。

---

## 四、补丁与软件源

```bash
# Debian / Ubuntu
apt update
apt list --upgradable

# RHEL 系
dnf check-update
dnf upgrade --security
```

补丁策略应区分：

- 紧急安全更新：建立快速评估和维护窗口流程。
- 内核更新：验证驱动、initramfs、文件系统和服务兼容性。
- 常规更新：通过测试环境、金丝雀和回滚保留最低风险。
- 应用依赖：使用锁文件或固定版本，并扫描已知漏洞。

不应只把包升级频率当作安全状态；仍需检查开放端口、服务配置、密钥和运行进程。

---

## 五、最小化服务与端口

```bash
# 查看监听端口
ss -lntup

# 查看已启用服务
systemctl list-unit-files --state=enabled

# 查看失败或异常服务
systemctl --failed

# 禁用未使用服务
sudo systemctl disable --now cups
```

服务关闭前确认依赖关系、监控代理、时钟同步、日志收集和云平台要求。不要盲目禁用所有未识别服务。

---

## 六、强制访问控制

SELinux 和 AppArmor 可以限制进程被入侵后可访问的资源。

```bash
# SELinux
getenforce
sestatus
ausearch -m avc -ts recent

# AppArmor
sudo aa-status
```

加固时应先观察拒绝日志，再修正标签或配置，不要直接关闭强制访问控制。

生产策略：

- SELinux 使用 Enforcing，并维持正确的 file context 和 boolean。
- AppArmor 为高价值服务使用 profile。
- 容器使用适合工作负载的 runtime profile 和 seccomp。
- 审计拒绝日志，区分误配置和真实入侵尝试。

---

## 七、文件完整性与审计

```bash
# 查看常见审计状态
sudo auditctl -s

# 查看最近审计事件
sudo ausearch -ts recent

# 查看审计配置
cat /etc/audit/audit.rules
```

常见审计目标：

- `/etc/passwd`、`/etc/shadow`、`/etc/sudoers` 和 SSH 配置。
- 日志目录、系统二进制和启动配置。
- 特权命令执行和用户身份切换。
- 网络配置、模块加载和容器运行时。

文件完整性工具可记录未授权修改，但规则、告警和日志保留必须同步配置。

---

## 八、内核与文件系统基线

```bash
# 查看关键网络参数
sysctl net.ipv4.ip_forward
sysctl net.ipv4.conf.all.rp_filter
sysctl kernel.kptr_restrict
sysctl kernel.dmesg_restrict

# 查看挂载选项
findmnt /
findmnt /tmp
findmnt /var
```

常见系统加固方向：

- `/tmp` 使用 `nosuid,nodev,noexec` 或独立挂载时评估兼容性。
- 危险目录避免 `SUID/SGID` 和无关可执行权限。
- 限制核心转储和未授权内核日志读取。
- 设置合理的资源限制和系统调用隔离。
- 容器、虚拟机和数据库等服务使用专用用户和文件系统边界。

不要在未测试兼容性的情况下批量设置 `nosuid/noexec`，业务二进制、脚本和数据库可能依赖特定挂载行为。

---

## 九、安全验证清单

```bash
# 验证登录与身份
sudo -l
sudo passwd -S deploy

# 验证监听端口
ss -lntup

# 验证服务状态
systemctl is-enabled sshd
systemctl is-active sshd

# 验证补丁状态
apt list --upgradable
dnf check-update

# 验证审计状态
sudo auditctl -s
```

上线前至少确认：

- 无不必要账户、端口和服务。
- SSH 与 sudo 策略符合访问控制要求。
- 补丁和漏洞扫描完成。
- 强制访问控制处于预期状态。
- 日志可远程保全并可被告警。
- 文件完整性与审计规则已启用。
- 加固回滚步骤和应急恢复已演练。
