---
title: Linux 日志、审计与集中观测
hide_title: true
sidebar_label: 日志审计与观测
sidebar_position: 4
---

## Linux 日志、审计与集中观测

日志用于定位故障、审计行为和检测异常；审计日志用于证明系统发生过什么操作。生产环境应统一时间、保留策略、传输安全和告警流程。

---

## 一、日志体系

```mermaid
flowchart LR
    A[应用和服务] --> B[journald 或应用文件]
    C[内核和系统组件] --> B
    D[审计事件 auditd] --> E[audit 日志]
    B --> F[rsyslog 或 journal 远程输出]
    E --> F
    F --> G[集中日志平台]
    G --> H[检索、告警与归档]
```

常见来源：

- `journald`: systemd Unit、内核和应用标准输出日志。
- `rsyslog/syslog-ng`: RFC 日志接收和转发。
- `auditd`: 身份、文件、系统调用和特权操作审计。
- 应用日志：业务状态、请求、错误和安全事件。
- 内核日志：设备、文件系统、网络和 OOM。

---

## 二、journald

```bash
# 查看本次启动日志
journalctl -b

# 查看指定服务
journalctl -u nginx -n 200

# 实时跟踪
journalctl -u myapp -f

# 按时间过滤
journalctl --since "2026-12-12 14:00" --until "2026-12-12 15:00"

# 内核日志
journalctl -k -b

# JSON 格式输出
journalctl -u myapp -o json-pretty
```

持久化日志配置：

```ini
# /etc/systemd/journald.conf
[Journal]
Storage=persistent
Compress=yes
SystemMaxUse=2G
SystemKeepFree=1G
MaxRetentionSec=30day
MaxFileSec=1day
ForwardToSyslog=no
```

修改后重启或重新加载 journald：

```bash
sudo systemctl restart systemd-journald
journalctl --disk-usage
sudo journalctl --vacuum-time=30d
```

---

## 三、rsyslog 与传统日志

```bash
# 查看 rsyslog 状态
systemctl status rsyslog

# 常见日志位置
ls -l /var/log
ls -l /var/log/messages
ls -l /var/log/syslog
ls -l /var/log/auth.log
ls -l /var/log/audit/audit.log
```

应用应记录稳定字段：

- 时间和时区。
- 服务名和实例名。
- 请求或追踪 ID。
- 用户或租户标识，注意脱敏。
- 级别、事件类型和错误码。
- 来源主机或 Pod 名称。

不要把密码、令牌、私钥、完整卡号或敏感请求体写入日志。

---

## 四、日志轮转

```bash
# 查看轮转配置
cat /etc/logrotate.conf
ls /etc/logrotate.d

# 调试轮转配置
logrotate -d /etc/logrotate.d/nginx

# 强制运行一次
sudo logrotate -f /etc/logrotate.d/nginx
```

典型配置：

```text
/var/log/myapp/*.log {
    daily
    rotate 14
    compress
    delaycompress
    missingok
    notifempty
    create 0640 myapp myapp
    sharedscripts
    postrotate
        systemctl reload myapp >/dev/null 2>&1 || true
    endscript
}
```

轮转后服务必须重新打开或重载日志文件。仅删除旧日志不会告知仍持有文件句柄的进程。

---

## 五、auditd

```bash
# 查看审计状态
sudo auditctl -s

# 查看审计规则
sudo auditctl -l

# 查看最近事件
sudo ausearch -ts recent
sudo aureport --summary

# 查看登录和身份事件
sudo ausearch -m USER_LOGIN,USER_AUTH -ts today
```

持久规则示例：

```text
# /etc/audit/rules.d/hardening.rules
-w /etc/passwd -p wa -k identity
-w /etc/shadow -p wa -k identity
-w /etc/sudoers -p wa -k privilege
-w /etc/ssh/sshd_config -p wa -k ssh
-w /usr/bin/sudo -p x -k privilege
-w /var/log/audit/ -p wa -k audit-log
```

加载规则：

```bash
sudo augenrules --load
sudo auditctl -l
```

审计规则会产生大量事件，应先评估存储、CPU 和保留需求，再扩展系统调用规则。

---

## 六、集中传输与保全

集中日志应满足：

- 主机和容器统一时间同步。
- 使用 TLS 或受控私网传输。
- 配置身份认证、重试和本地缓冲。
- 保留原始消息和主机标识。
- 避免集中平台成为单一故障点。
- 日志完整性、删除和篡改操作可审计。

网络中断时，本地缓冲不应无限增长。应结合磁盘容量、丢弃策略和告警阈值配置。

---

## 七、告警与故障场景

优先告警：

- 应用反复重启或崩溃。
- 认证失败率异常升高。
- sudo、审计配置或安全策略发生变化。
- 审计日志停止增长或磁盘剩余空间不足。
- 内核 OOM、磁盘 I/O 错误或硬件故障。
- 日志中出现大量重试、超时、拒绝或解析失败。

```bash
# 检查本机日志磁盘占用
journalctl --disk-usage
du -sh /var/log/*

# 检查最近 OOM
journalctl -k -b | grep -i -E 'oom|out of memory|killed process'

# 查看日志目录剩余空间
df -h /var/log
```
