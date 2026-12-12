---
title: Linux DNS、DHCP 与时间同步
hide_title: true
sidebar_label: DNS、DHCP 与时间同步
sidebar_position: 4
---

## Linux DNS、DHCP 与时间同步

DNS、DHCP 和时间同步是基础设施底座。它们看似独立，但会共同影响认证、日志、证书、分布式事务、虚拟机和容器恢复。

---

## 一、DNS 解析链路

```mermaid
flowchart LR
    A[应用 getaddrinfo] --> B[systemd-resolved 或 NSS]
    B --> C[/etc/resolv.conf]
    C --> D[本地缓存或递归 DNS]
    D --> E[根 DNS 和权威 DNS]
```

常用诊断：

```bash
getent hosts example.com
dig example.com
dig +trace example.com
resolvectl status
cat /etc/resolv.conf
```

排查顺序：

1. 确认 NSS 使用哪个解析器。
2. 检查本地缓存和上游 DNS 可达性。
3. 查询 A/AAAA、CNAME、TXT 和 TTL。
4. 区分权威数据错误和客户端缓存。
5. 检查防火墙、UDP/TCP 53 和 DNSSEC 验证。

---

## 二、systemd-resolved

```bash
# 查看解析状态
resolvectl status

# 查看指定域名
resolvectl query example.com

# 清理缓存
sudo resolvectl flush-caches

# 查看统计
resolvectl statistics
```

不要在 `resolv.conf` 被自动管理时直接反复覆盖。应修改 NetworkManager、systemd-networkd 或 systemd-resolved 配置，再验证最终生成文件。

---

## 三、DHCP 客户端与租约

```bash
# NetworkManager 查看 DHCP
nmcli device show eth0

# systemd-networkd 状态
networkctl status eth0

# 查看租约文件
ls /var/lib/NetworkManager
ls /var/lib/dhcp
```

DHCP 信息通常包括地址、掩码、默认路由、DNS 和域名。排查时应确认：

- MAC 地址或 DUID 是否匹配。
- 交换机或 VLAN 是否进入正确 DHCP relay。
- 租约池是否耗尽。
- 静态地址和 DHCP 地址冲突。
- `release/renew` 是否更新 DNS 和策略路由。

临时续租应通过网络管理器，而不是手动修改最终地址文件。

---

## 四、DHCP 服务基础

以 dnsmasq 为轻量 DHCP/DNS 示例：

```ini
# /etc/dnsmasq.d/lab.conf
interface=eth1
dhcp-range=192.168.50.100,192.168.50.200,12h
dhcp-option=option:router,192.168.50.1
dhcp-option=option:dns-server,192.168.50.53
domain=lab.example.com
domain-needed
bogus-priv
```

启用或重载前先验证配置：

```bash
dnsmasq --test
sudo systemctl restart dnsmasq
sudo systemctl status dnsmasq
```

企业环境应使用具有冗余、审计和租约数据库的集中 DHCP 平台。不要让多个服务在同一网段提供冲突 DHCP。

---

## 五、DNS 服务基础

BIND 或 dnsmasq 可为测试和企业环境提供权威或递归解析。下面是 dnsmasq 转发示例：

```ini
# /etc/dnsmasq.d/forward.conf
server=10.20.0.53
server=10.20.0.54
no-resolv
cache-size=1000
```

权威 DNS 配置应使用受控 zone 文件、SOA、TTL、记录自动化和变更审计。递归解析应限制来源，避免开放解析器被用作反射攻击。

---

## 六、NTP 与 chrony

```bash
# 查看同步状态
timedatectl
timedatectl status

# 查看时区
timedatectl list-timezones
timedatectl set-timezone Asia/Shanghai

# chrony 源和偏移
chronyc sources
chronyc tracking

# chrony 同步状态
chronyc sourcestats
```

配置示例：

```text
# /etc/chrony.conf
server ntp1.example.com iburst
server ntp2.example.com iburst
driftfile /var/lib/chrony/drift
makestep 1.0 3
rtcsync
```

时间漂移会影响：

- Kerberos 和证书有效期。
- 日志关联和审计顺序。
- 数据库复制和分布式锁。
- 快照、备份和恢复演练。
- 虚拟机和容器休眠恢复。

虚拟机应使用宿主机和 guest 时间同步机制共同验证，不要同时启用冲突的强制时间回退策略。

---

## 七、联合故障流程

```mermaid
flowchart TD
    A[客户端无法访问名称] --> B{DHCP 地址和路由正常?}
    B -- 否 --> C[检查租约、VLAN 和 relay]
    B -- 是 --> D{DNS 服务器可达?}
    D -- 否 --> E[检查 resolv.conf 和防火墙]
    D -- 是 --> F{记录存在且 TTL 正确?}
    F -- 否 --> G[检查权威 zone 和缓存]
    F -- 是 --> H{证书或连接仍失败?}
    H -- 是 --> I[检查时间、证书和代理]
```
