---
title: Linux 基础网络配置
hide_title: true
sidebar_label: 基础网络配置
sidebar_position: 3
---

## Linux 基础网络配置

基础网络配置包括网卡、地址、路由、DNS、主机名和网络管理服务。日常排查应先确认地址和路由，再检查防火墙、DNS 和上层应用。

---

## 一、查看网络状态

```bash
# 查看网卡、地址和状态
ip -br link
ip -br address

# 查看详细网卡信息
ip -s link show eth0
ethtool eth0

# 查看路由
ip route
ip -6 route

# 查看路由和策略规则
ip rule
ip route show table all

# 查看邻居表
ip neigh

# 查看监听端口和连接
ss -tunlp
ss -s
```

---

## 二、配置地址与路由

临时配置适合排障；重启后会丢失，应同步写入网络管理器或系统配置。

```bash
# 临时启用网卡
sudo ip link set eth0 up

# 添加 IPv4 地址
sudo ip address add 192.168.10.20/24 dev eth0

# 删除地址
sudo ip address del 192.168.10.20/24 dev eth0

# 添加默认路由
sudo ip route add default via 192.168.10.1 dev eth0

# 添加静态路由
sudo ip route add 10.20.0.0/16 via 192.168.10.254 dev eth0

# 查询到目标地址使用的路由
ip route get 10.20.1.8
```

修改地址前确认管理连接和控制台可用。远程操作最好通过现有连接、串口或带外回退的方式执行。

---

## 三、NetworkManager

NetworkManager 是桌面和多数主流发行版的常用网络管理器。

```bash
# 查看连接和设备
nmcli connection show
nmcli device status

# 查看指定连接详情
nmcli connection show "System eth0"

# 创建静态 IPv4 连接
sudo nmcli connection add type ethernet ifname eth0 con-name lan \
  ipv4.method manual ipv4.addresses 192.168.10.20/24 \
  ipv4.gateway 192.168.10.1 ipv4.dns 192.168.10.53

# 启用连接
sudo nmcli connection up lan

# DHCP 重新获取地址
sudo nmcli connection modify lan ipv4.method auto
sudo nmcli connection up lan
```

配置文件由 NetworkManager 管理时，不应同时直接修改旧的发行版网络脚本。

---

## 四、systemd-networkd

无图形服务器环境可使用 systemd-networkd。

```ini
# /etc/systemd/network/10-lan.network
[Match]
Name=eth0

[Network]
Address=192.168.10.20/24
Gateway=192.168.10.1
DNS=192.168.10.53
NTP=192.168.10.123

[Route]
Destination=10.20.0.0/16
Gateway=192.168.10.254
```

```bash
sudo networkctl reload
sudo networkctl status eth0
systemctl restart systemd-networkd
```

不要让 NetworkManager 与 systemd-networkd 同时接管同一网卡。

---

## 五、DNS 与主机名

```bash
# 查询 DNS
getent hosts example.com
dig example.com A
dig @8.8.8.8 example.com

# 查看 NSS 配置
cat /etc/nsswitch.conf

# 查看解析器配置
resolvectl status
cat /etc/resolv.conf

# 临时设置主机名
sudo hostnamectl set-hostname app01.example.com
hostnamectl

# 查看本地主机映射
cat /etc/hosts
```

`resolv.conf` 可能是系统管理器生成的符号链接或覆盖文件，应先确认由哪个服务管理，避免直接反复修改后被覆盖。

---

## 六、VLAN 与网络绑定

```bash
# 创建 VLAN 接口（需 iproute2 和内核模块）
sudo ip link add link eth0 name eth0.100 type vlan id 100
sudo ip address add 10.100.0.10/24 dev eth0.100
sudo ip link set eth0.100 up

# 删除 VLAN
sudo ip link delete eth0.100
```

bonding 适合结合交换机端口聚合或容灾链路使用：

```bash
# 查看绑定状态
cat /proc/net/bonding/bond0

# 查看内核模块参数
modinfo bonding
```

具体 bonding 模式应由交换机配置和平台文档共同确定，不应只在主机侧写参数。

---

## 七、策略路由

多运营商、多出口或容器网络场景可能需要策略路由。

```bash
# 查看策略表
cat /etc/iproute2/rt_tables

# 为源地址选择独立路由表
sudo ip rule add from 192.168.20.0/24 table 100
sudo ip route add default via 192.168.20.1 dev eth1 table 100
sudo ip route flush cache

# 验证策略选择
ip route get 8.8.8.8 from 192.168.20.20
```

策略路由和防火墙的状态应一起排查；响应包走错出口可能表现为客户端收不到数据。

---

## 八、网络故障流程

```mermaid
flowchart TD
    A[无法联网] --> B{网卡和地址正常?}
    B -- 否 --> C[检查连接管理器和链路状态]
    B -- 是 --> D{默认路由存在?}
    D -- 否 --> E[检查 DHCP、Gateway 和策略路由]
    D -- 是 --> F{能访问网关?}
    F -- 否 --> G[检查 VLAN、交换机和邻居表]
    F -- 是 --> H{能解析域名?}
    H -- 否 --> I[检查 resolv.conf 和 DNS]
    H -- 是 --> J{能访问目标端口?}
    J -- 否 --> K[检查防火墙和监听状态]
    J -- 是 --> L[检查应用协议与代理]
```

排查时先区分链路、地址、路由、DNS 和应用；不要只用 `ping 8.8.8.8` 判断完整网络可用性。
