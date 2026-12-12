---
title: Linux 高可用与故障切换
hide_title: true
sidebar_label: 高可用与故障切换
sidebar_position: 5
---

## Linux 高可用与故障切换

高可用不仅是 VIP 和双节点复制，还包括健康检查、仲裁、fencing、数据一致性、流量切换和恢复演练。

---

## 一、高可用架构

```mermaid
flowchart LR
    A[客户端] --> B[负载均衡或 DNS]
    B --> C[HAProxy 或 Keepalived 节点 A]
    B --> D[HAProxy 或 Keepalived 节点 B]
    C --> E[应用或数据库后端]
    D --> E
    F[集群仲裁和 Fencing] --> C
    F --> D
```

常见组件：

- Keepalived: VRRP、VIP 和健康检查。
- HAProxy: TCP/HTTP 负载均衡和健康检查。
- Pacemaker/Corosync: Linux 集群资源和故障切换。
- Fencing: 隔离失效节点，避免脑裂。
- 仲裁: 在集群分区中决定可继续运行的一方。

---

## 二、Keepalived 与 VRRP

```ini
# /etc/keepalived/keepalived.conf
global_defs {
    router_id lb01
}

vrrp_script chk_haproxy {
    script "/usr/bin/killall -0 haproxy"
    interval 2
    weight -30
}

vrrp_instance VI_1 {
    state BACKUP
    interface eth0
    virtual_router_id 51
    priority 90
    advert_int 1
    authentication {
        auth_type PASS
        auth_pass <CHANGE_ME>
    }
    track_script {
        chk_haproxy
    }
    virtual_ipaddress {
        192.168.10.100/24
    }
}
```

启动前检查：

```bash
sudo keepalived -t
sudo systemctl enable --now keepalived
ip addr show
sudo journalctl -u keepalived -n 200
```

VRRP 认证密钥不应长期使用可预测值。交换机和云网络可能拦截 VRRP 多播；云环境通常使用平台负载均衡而不是直接绑定 VIP。

---

## 三、HAProxy 健康检查

```haproxy
frontend http_front
    bind *:80
    default_backend app_back

backend app_back
    balance roundrobin
    option httpchk GET /health
    server app01 192.168.10.11:8080 check
    server app02 192.168.10.12:8080 check
```

健康检查应验证真实业务能力，而不是只检查端口。示例：

- 数据库连接是否可用。
- 依赖缓存或对象存储是否就绪。
- 应用是否处于只读、维护或启动状态。
- 后端延迟是否超过阈值。

---

## 四、VIP 切换与网络

```bash
# 查看 VIP
ip addr show

# 查看邻居和 ARP
ip neigh

# 查看 VRRP 数据包或接口流量
sudo tcpdump -ni eth0 vrrp

# 验证 VIP 连通性
ping 192.168.10.100
```

IP 切换后，接收方可能缓存旧 MAC。应用应缩短或主动刷新 ARP/邻居缓存，并验证长连接能否快速重建。

---

## 五、Pacemaker 与集群资源

Pacemaker 管理节点、资源和约束，Corosync 负责节点通信。

```bash
# 查看集群状态
sudo pcs status

# 查看节点
sudo pcs node status

# 查看资源
sudo pcs resource status

# 查看失败资源
sudo pcs resource cleanup
```

集群资源示例应先验证发行版支持的命令和资源代理：

```bash
pcs resource create vip IPaddr2 \
  ip=192.168.10.100 cidr_netmask=24 \
  op monitor interval=10s
```

生产集群应包含：

- 至少一个有效仲裁来源。
- 失效节点强制 fencing。
- 心跳和管理网络冗余。
- 集群存储锁或共享存储一致性。
- 资源依赖和站点约束。

---

## 六、脑裂与 fencing

脑裂是多个节点同时认为自己拥有资源或写入共享数据的危险状态。

预防措施：

- 双节点集群使用有效仲裁或 watchdog。
- fencing 使用独立 IPMI、云 API 或交换机端口。
- 不允许两个节点同时挂载同一共享文件系统而无集群锁。
- 网络分区时只让仲裁方继续运行。
- fencing 测试应在维护窗口执行并保留恢复方法。

---

## 七、故障切换演练

```bash
# 模拟后端故障
systemctl stop app

# 查看负载均衡状态
curl -fsS http://192.168.10.100/health

# 查看 Keepalived 状态
journalctl -u keepalived -n 200

# 查看 HAProxy 状态
journalctl -u haproxy -n 200
```

演练应验证：

- 客户端长连接是否合理重建。
- VIP 或负载均衡切换耗时。
- 数据库复制、锁和主节点角色一致。
- 应用是否进入只读或完全恢复状态。
- 监控和告警是否触发。
- fence 后失效节点是否不能重新写入共享存储。
- 回切是否使用受控流程而不是自动抖动切换。
