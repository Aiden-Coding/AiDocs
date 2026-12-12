---
title: Linux VPN 与隧道网络
hide_title: true
sidebar_label: VPN 与隧道网络
sidebar_position: 5
---

## Linux VPN 与隧道网络

VPN 和隧道用于跨不可信网络传输私有流量或建立受控接入链路。配置前应明确加密边界、路由范围、认证方式、NAT、DNS 和访问策略。

---

## 一、隧道类型

| 类型 | 特点 | 常见场景 |
|:---|:---|:---|
| WireGuard | 配置简单、内核态、UDP | 站点互联、远程访问 |
| OpenVPN | 兼容性好、TCP/UDP、证书或用户认证 | 企业远程访问 |
| IPsec / IKEv2 | 网络层加密、VPN 网关兼容性高 | 分支与云网络互联 |
| GRE / VXLAN | 封装网络，不直接提供加密 | 隧道传输、覆盖网络 |
| SSH 隧道 | 使用现有 SSH 加密通道 | 临时转发和运维访问 |

GRE 或 VXLAN 不应直接暴露在公网上作为安全通道；应结合 IPsec、WireGuard 或受控防火墙使用。

---

## 二、WireGuard

```bash
# 查看或安装 WireGuard
wg --help
sudo systemctl status wg-quick@wg0

# 查看接口和密钥交换状态
sudo wg show
sudo wg show wg0
```

密钥生成：

```bash
umask 077
wg genkey | sudo tee /etc/wireguard/server.key
sudo wg pubkey < /etc/wireguard/server.key |
  sudo tee /etc/wireguard/server.pub
```

服务端示例：

```ini
# /etc/wireguard/wg0.conf
[Interface]
Address = 10.244.0.1/24
ListenPort = 51820
PrivateKey = <SERVER_PRIVATE_KEY>

[Peer]
PublicKey = <CLIENT_PUBLIC_KEY>
AllowedIPs = 10.244.0.2/32
```

启动：

```bash
sudo wg-quick up wg0
sudo wg-quick down wg0
sudo systemctl enable --now wg-quick@wg0
```

生产环境应使用密钥文件权限、防火墙端口白名单和最小 `AllowedIPs`。不要把私钥提交到配置仓库或日志中。

---

## 三、路由与转发

站点到站点或远程访问可能需要 Linux 转发：

```bash
sudo sysctl -w net.ipv4.ip_forward=1
sudo sysctl -w net.ipv6.conf.all.forwarding=1

# 查看 WireGuard 路由
ip route
ip route get 10.244.0.2

# 查看策略路由
ip rule
ip route show table all
```

NAT 示例：

```bash
sudo nft add rule inet filter forward iifname "wg0" oifname "eth0" accept
sudo nft add rule inet filter forward iifname "eth0" oifname "wg0" ct state established,related accept
```

持久规则应写入 nftables 配置或发行版防火墙管理工具，避免只在终端临时执行。

---

## 四、OpenVPN 与证书

OpenVPN 常用场景：

- 用户证书或多因素认证远程接入。
- IPv4/IPv6 和内网路由下发。
- 与 RADIUS、LDAP 或企业身份系统集成。

启动前检查：

```bash
sudo openvpn --test-crypto
sudo openvpn --config /etc/openvpn/server.conf

journalctl -u openvpn-server@server -n 200
```

证书应使用受控 CA 签发并定期轮换。服务端证书和私钥权限应只允许 root 读取；撤销证书时同步更新 CRL 或 OCSP 机制。

---

## 五、SSH 隧道

```bash
# 本地端口转发：访问本机 3307 转发到数据库 3306
ssh -N -L 127.0.0.1:3307:db.example.com:3306 jump.example.com

# 远程端口转发：谨慎使用
ssh -N -R 127.0.0.1:8080:app.example.com:80 jump.example.com

# 动态 SOCKS 代理
ssh -N -D 127.0.0.1:1080 jump.example.com
```

临时隧道应设置 `ExitOnForwardFailure=yes` 和短时连接：

```bash
ssh -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 \
  -N -L 127.0.0.1:3307:db.example.com:3306 jump.example.com
```

生产主机应禁止不必要的 TCP 转发、GatewayPorts 和不受控 SSH 代理。

---

## 六、故障排查

```bash
# 检查接口和密钥交换
ip addr
sudo wg show

# 检查监听端口
sudo ss -lunp

# 检查路由
ip route get 10.244.0.2

# 检查防火墙和连接状态
sudo nft list ruleset
sudo conntrack -L

# 抓包验证隧道和解密后流量
sudo tcpdump -ni wg0
sudo tcpdump -ni eth0 port 51820
```

常见错误：

- Peer 公钥或 AllowedIPs 配置错误。
- 防火墙只放通 UDP 端口但未允许转发。
- 客户端未配置 DNS 或完整内网路由。
- NAT 变化导致源端点重新协商。
- 服务端和客户端系统时钟或证书过期。
- VPN 路径覆盖默认路由后管理连接中断。
