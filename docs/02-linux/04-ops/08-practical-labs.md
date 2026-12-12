---
title: Linux 综合实战实验与故障演练
hide_title: true
sidebar_label: 综合实战与演练
sidebar_position: 7
---

## Linux 综合实战实验与故障演练

本章提供可重复的实验场景，用于验证 Linux 基础、存储、网络、容器、监控和恢复能力。实验应在隔离环境或快照环境执行，不要直接在生产主机触发故障。

---

## 一、实验环境

推荐至少准备：

- 1 台控制节点和 2 台实验节点。
- 1 块测试磁盘或可丢弃虚拟磁盘。
- 宿主机快照或可重建虚拟机。
- 管理网络和测试网络。
- 受控软件包仓库或本地镜像缓存。

实验前记录：

- 系统版本、内核、架构和发行版。
- 网卡、地址、路由和防火墙状态。
- 磁盘、挂载点和文件系统。
- 软件包或容器运行时版本。
- 当前服务、日志和监控基线。

---

## 二、启动与内核实验

目标：理解 GRUB、initramfs、内核模块和失败回退。

实验步骤：

1. 记录当前内核和启动项：

```bash
uname -r
ls -l /boot
grubby --default-kernel
journalctl -b
```

2. 查看当前 Target 和启动耗时：

```bash
systemctl get-default
systemd-analyze blame
systemd-analyze critical-chain
```

3. 临时加载或卸载一个安全的非关键模块：

```bash
sudo modprobe loop
lsmod | grep loop
sudo modprobe -r loop
```

4. 使用快照内核启动进入救援模式，确认可回退。

验收标准：

- 能找到失败阶段和对应日志。
- 能区分 GRUB、initramfs、根挂载和 PID 1 问题。
- 能保留旧内核并执行受控回退。

---

## 三、存储与备份实验

目标：验证分区、文件系统、空间耗尽和恢复。

实验步骤：

1. 创建测试分区或 LVM 逻辑卷。
2. 格式化为 ext4 或 XFS。
3. 写入 `/etc/fstab`，使用 UUID 持久挂载。
4. 使用快照或复制建立恢复副本。
5. 模拟文件系统填满或 inode 耗尽。
6. 清理、卸载并执行恢复演练。

```bash
lsblk -f
df -hT
df -i
sudo findmnt --verify
sudo mount -a
```

验收标准：

- 能定位字节容量和 inode 耗尽。
- 能找出删除后仍被进程占用的文件。
- 能验证备份校验和并恢复目录。
- 能确认快照不是唯一备份。

---

## 四、网络与防火墙实验

目标：验证地址、路由、DNS、端口、策略和抓包。

实验步骤：

1. 在两台节点配置固定地址和路由。
2. 配置 DNS 或本地测试解析。
3. 启动 HTTP 和 TCP 测试服务。
4. 使用防火墙允许和拒绝不同端口。
5. 在客户端抓包验证 SYN、ACK 和重传。

```bash
ip -br address
ip route
ip route get 10.20.0.20
getent hosts test.example.com
ss -lntp
sudo tcpdump -ni eth0 host 10.20.0.20 and port 8080
```

验收标准：

- 能区分链路、地址、路由、DNS 和应用错误。
- 能找到防火墙丢弃或策略路由出口错误。
- 能解释监听端口和实际流量方向。
- 能恢复网络后验证端到端连通性。

---

## 五、容器与资源限制实验

目标：验证 Cgroup、卷、网络和安全配置。

实验步骤：

1. 运行只读 root filesystem 的容器。
2. 限制 CPU、内存、进程数和临时目录。
3. 创建具名卷并写入数据。
4. 删除容器后确认卷数据仍存在。
5. 模拟内存超限并查看退出原因。

```bash
docker run -d --name lab \
  --read-only --memory 128m --pids-limit 64 \
  --tmpfs /tmp:rw,nosuid,nodev,noexec \
  nginx:1.27-alpine

docker stats
docker inspect lab --format '{{.State.OOMKilled}} {{.State.ExitCode}}'
docker logs lab
```

验收标准：

- 能区分容器 OOM 和宿主机 OOM。
- 能验证非特权运行和只读根文件系统。
- 能解释卷、容器可写层和宿主机目录区别。
- 能定位容器网络、DNS 或端口映射问题。

---

## 六、故障排查综合演练

目标：按固定流程定位 CPU、内存、磁盘和网络问题。

场景一：CPU 飙高。

```bash
uptime
top -bn1
pidstat -u -p ALL 1 10
perf top
```

场景二：内存不足。

```bash
free -h
vmstat 1
ps aux --sort=-%mem | head
journalctl -k -b | grep -i -E 'oom|killed'
```

场景三：磁盘 I/O 变慢。

```bash
iostat -xz 1
iotop -oPa
journalctl -k -b | grep -i -E 'I/O error|timeout|nvme|scsi'
```

场景四：网络不可用。

```bash
ip -br link
ip -br address
ip route
ss -lntp
curl -v --max-time 5 http://127.0.0.1:8080
```

验收标准：

- 能区分应用、内核、硬件和外部依赖。
- 能给出时间线、证据和根因假设。
- 能先止损，再修复，最后做恢复验证。
- 能记录指标、日志、配置和变更。

---

## 七、高可用切换演练

目标：验证 VIP、负载均衡和服务后端恢复。

实验步骤：

1. 部署两台 HAProxy 或 Keepalived 节点。
2. 配置后端健康检查和共享 VIP。
3. 持续发送请求。
4. 停止主节点、后端或健康检查进程。
5. 观察切换时间、丢包和会话恢复。
6. 回切并确认数据一致性。

验收标准：

- 切换时间符合预设目标。
- 失效节点不能继续写入共享资源。
- 客户端恢复不依赖人工清除缓存。
- 监控和告警在切换时触发。

---

## 八、备份恢复演练

实验步骤：

1. 创建应用配置、数据库和文件备份。
2. 记录校验和、备份时间和保留策略。
3. 在隔离环境恢复数据。
4. 验证业务登录、查询和写入。
5. 计算实际 RPO 和 RTO。

验收标准：

- 能证明备份可恢复，而不是只证明任务成功。
- 能验证密钥、配置、版本和依赖完整。
- 能区分恢复测试成功与业务完整性验证。
- 能识别恢复步骤中的人工和自动化缺口。

---

## 九、综合验收清单

- 能解释 Linux 启动和服务依赖链。
- 能定位文件系统、内存和 I/O 瓶颈。
- 能区分网络链路、路由、DNS 和防火墙问题。
- 能安全使用容器、Cgroup 和持久卷。
- 能执行系统安全基线和审计检查。
- 能完成证书签发、验证和轮换。
- 能执行日志、指标和追踪关联排障。
- 能进行备份恢复和高可用切换演练。
- 能把实验结论形成可复现故障报告。
