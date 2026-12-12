---
title: Linux 核心技术知识体系
hide_title: true
sidebar_label: 介绍 & 路线图
sidebar_position: 0
slug: /linux/
---

## Linux 核心技术知识体系

Linux 是现代后端工程师必须深入掌握的底层基石。无论是理解 JVM 内存管理、Netty 零拷贝，还是排查线上 CPU 飙高、网络抖动，都离不开对 Linux 内核机制的原生认知。本体系从内核原理出发，贯穿系统调用、网络协议栈，直达生产运维实战与高级底层调试。

---

## 工程师进阶路线图

```mermaid
mindmap
  root((Linux 专家成长之路))
    基础运维与服务守护
      文件系统与 VFS
      用户与权限管理
      进程与信号管理
      Systemd 深度剖析
      软件包与系统维护
      磁盘分区与存储管理
      启动流程与内核管理
      Bash Shell 自动化
      主机安全加固基线
      Ansible 配置自动化
      udev 与设备管理
      集中身份与目录服务
      证书与 PKI 管理
      云初始化与服务器供应
      合规与软件供应链
    内核原理与高级通信
      I/O 模型与多路复用
      虚拟内存与页表
      进程调度 CFS
      隔离 Namespaces & Cgroups
      进程间通信 IPC
      容器运行时实战
      KVM QEMU 虚拟化
      自定义内核与模块开发
    网络协议栈与安全
      TCP/IP 内核协议栈
      Socket 与网络缓冲区
      Netfilter 与本地防火墙
      网络连接跟踪 conntrack
      DNS DHCP 与时间同步
      VPN 与隧道网络
    性能调优与故障排查
      CPU 与内存性能分析
      内存泄漏定位与碎片管理
      磁盘 I/O 调优
      崩溃转储 KDUMP & Core Dump
      备份恢复与定时维护
      日志审计与集中观测
      高可用与故障切换
      监控告警与可观测性
      综合实战与故障演练
      生产故障与变更 Runbook
      eBPF 深度观测与安全
```

---

## 第一阶段：基础命令与系统管理

### 1.1 文件系统与核心命令

- [文件系统与核心命令速查](01-basic/01-filesystem-commands.md)：VFS 抽象层、inode/dentry 结构、硬链接与软链接本质，以及 find/awk/sed/xargs 生产级用法。
- [用户权限与安全模型](01-basic/02-user-permission.md)：DAC 自主访问控制、`rwx` 位与 `setuid/setgid/sticky` 特权位、`sudo` 提权机制与 `/etc/sudoers` 深度解析。
- [进程管理与信号机制](01-basic/03-process-management.md)：进程状态机（R/S/D/Z/T）、`fork/exec/wait` 调用链、信号传递模型与进程控制。
- [Systemd 深度剖析](01-basic/04-systemd-deep-dive.md)：Systemd PID 1 进程初始化流程、并行服务启动（套接字激活/D-Bus 激活）、Unit 全类型配置与依赖拓扑设计，以及 journald 日志管理与守护进程模型。
- [软件包与系统维护](01-basic/05-package-management.md)：Debian/RPM 软件包管理、仓库配置、事务回滚、包验证及系统升级策略。
- [磁盘、分区与存储管理](01-basic/06-storage-management.md)：块设备、分区、文件系统、LVM、交换空间、RAID 与存储故障排查。
- [Linux 启动流程与内核管理](01-basic/07-linux-boot-and-kernel.md)：UEFI/GRUB、initramfs、内核模块、sysctl 参数与启动故障排查。
- [Bash 与 Shell 自动化脚本](01-basic/08-bash-scripting.md)：参数解析、函数、管道、并发、错误处理、日志、trap 与生产脚本模板。
- [Linux 主机安全加固基线](01-basic/09-linux-security-hardening.md)：账户与 sudo、SSH、补丁、最小化服务、SELinux/AppArmor、审计和文件完整性。
- [Linux Ansible 配置自动化](01-basic/10-ansible-automation.md)：inventory、playbook、role、变量、Vault、幂等性、分批变更和回滚。
- [Linux udev 与设备管理](01-basic/11-udev-device-management.md)：设备事件、udev 规则、持久磁盘和网络命名、USB/串口及容器设备映射。
- [Linux 集中身份与目录服务](01-basic/12-identity-federation.md)：PAM、NSS、SSSD、LDAP/AD、Kerberos、MFA、SSH 公钥与 sudo 集中授权。
- [Linux 证书与 PKI 管理](01-basic/13-certificate-pki-management.md)：私钥、CSR、证书链、SAN、系统信任库、证书轮换、撤销与到期排查。
- [Linux 云初始化与服务器供应](01-basic/14-cloud-init-provisioning.md)：cloud-init/Ignition、主机名、网络、磁盘、密钥、软件包和幂等供应流程。
- [Linux 合规、SBOM 与软件供应链](01-basic/15-linux-supply-chain-compliance.md)：包完整性、镜像签名、SBOM、漏洞处置、OpenSCAP、AIDE 与审计证据。

---

## 第二阶段：内核原理深度剖析

### 2.1 I/O 模型

- [Linux I/O 模型与多路复用](02-kernel/01-io-model.md)：五种 I/O 模型对比、`select/poll/epoll` 实现差异、`epoll` LT/ET 触发模式与 `io_uring` 异步 I/O 内核原理。

### 2.2 内存管理

- [虚拟内存与内核内存管理](02-kernel/02-memory-management.md)：四级页表结构、`mmap/brk` 内存分配、Buddy System + Slab 分配器、OOM Killer 触发机制与 /proc/meminfo 解读。

### 2.3 进程调度与隔离

- [进程调度器 CFS 与实时调度](02-kernel/03-process-scheduler.md)：完全公平调度器 CFS vruntime 红黑树、调度类优先级、CPU 亲和性与 `cgroups` 资源隔离机制。
- [虚拟化 Namespaces & Cgroups](02-kernel/04-namespaces-cgroups.md)：Linux 6大命名空间、内核 `clone/unshare/setns` 系统调用、Cgroups v1 与 v2 单层级层次结构区别，以及容器化隔离的底层机理。

### 2.4 进程间通信

- [IPC 底层通信](02-kernel/05-ipc-deep-dive.md)：管道（Anon/FIFO Pipe）、共享内存（System V/POSIX SHM）、信号量、Unix 域套接字（UDS）等的高吞吐零拷贝及内存隔离通信技术。
- [容器运行时实战](02-kernel/06-container-runtime.md)：Docker/Podman、OCI、镜像、Cgroup 资源限制、容器网络、存储卷、安全加固与故障排查。
- [Linux KVM/QEMU 虚拟化](02-kernel/07-kvm-virtualization.md)：硬件虚拟化、libvirt、CPU/内存、virtio 网络与存储、快照迁移和故障排查。
- [Linux 自定义内核与模块开发](02-kernel/08-custom-kernel-modules.md)：源码配置、编译、模块、DKMS、签名、Secure Boot 与升级回退。

---

## 第三阶段：网络协议栈与安全

- [TCP/IP 内核协议栈深度解析](03-network/01-tcp-ip-stack.md)：内核 Socket 接收发送缓冲区、TCP 三次握手/四次挥手内核状态机、TIME_WAIT 大量积压根因与 `tcp_tw_reuse` 调优。
- [网络诊断工具实战](03-network/02-network-tools.md)：`tcpdump` 过滤语法与抓包分析、`ss/netstat` 连接状态诊断、`iperf3` 带宽测试与 `eBPF/bcc` 动态追踪。
- [Netfilter 与本地防火墙](03-network/03-firewall-netfilter.md)：Netfilter 内核框架五表五链、`iptables` 与新一代高性能 `nftables` 防火墙对比、高吞吐下 `conntrack` 连接跟踪表爆满引发丢包性能调优。
- [Linux 基础网络配置](03-network/04-network-configuration.md)：地址、路由、DNS、主机名、策略路由、VLAN、bonding 与 NetworkManager/systemd-networkd 配置。
- [Linux DNS、DHCP 与时间同步](03-network/05-dns-dhcp-time.md)：DNS 解析链路、systemd-resolved、DHCP 租约、dnsmasq/BIND 基础和 chrony/NTP。
- [Linux VPN 与隧道网络](03-network/06-vpn-and-tunneling.md)：WireGuard、OpenVPN、IPsec、SSH 隧道、路由转发、NAT 与隧道故障排查。

---

## 第四阶段：性能调优与故障排查

- [CPU 与内存性能调优](04-ops/01-performance-tuning.md)：`perf/flamegraph` 火焰图分析、`vmstat/mpstat/sar` 系统级监控、内存碎片与大页（HugePage）调优。
- [线上故障排查方法论](04-ops/02-troubleshooting.md)：CPU 100% 根因分析（`top/pidstat/strace`）、内存泄漏定位（`valgrind/smaps`）、磁盘 I/O 瓶颈排查（`iostat/iotop/blktrace`）。
- [崩溃转储 KDUMP & GDB](04-ops/03-kdump-debugger.md)：应用层 Core Dump 信号控制与高吞吐调优、内核 Panic 时的 KDUMP 双内核捕获转储流程，以及使用 GDB 和 Crash 实战分析崩溃堆栈。
- [备份、恢复与系统维护](04-ops/04-backup-recovery.md)：RPO/RTO、`rsync`、归档校验、快照、数据库一致性、Cron、日志轮转与恢复演练。
- [日志、审计与集中观测](04-ops/05-logging-audit.md)：journald、rsyslog、auditd、日志轮转、集中传输、告警和日志保全。
- [Linux 高可用与故障切换](04-ops/06-high-availability.md)：Keepalived、VRRP、HAProxy、Pacemaker、fencing、脑裂防护与切换演练。
- [Linux 监控、告警与可观测性](04-ops/07-monitoring-observability.md)：主机指标、Prometheus、Grafana、告警、SLO、错误预算、日志追踪关联与容量趋势。
- [Linux 综合实战实验与故障演练](04-ops/08-practical-labs.md)：启动、存储、网络、容器、故障排查、高可用和备份恢复实验。
- [Linux 生产故障与变更 Runbook](04-ops/09-incident-runbook.md)：事故分级、首分钟响应、止损、回滚、证据、沟通交接、恢复验证与复盘。
- [Linux eBPF 深度观测与安全](04-ops/10-ebpf-observability.md)：程序、Map、BTF、CO-RE、bpftrace、BCC、XDP、权限和生产性能限制。

---

## 关联知识推荐

- **Java NIO 与 Netty**：Linux epoll 是 Netty 高性能的底层支撑，见 [JDK NIO 核心三件套](../03-java/06-network/01-jdk-nio-fundamentals.md)。
- **容器与 K8s**：Linux cgroups/namespace 是容器隔离的基础，见 [Kubernetes 架构](../12-kubernetes/01-basic/02-architecture.md)。
- **JVM 调优**：Linux 内存管理与 JVM GC 调优紧密相关，见 [JVM 内存模型与 GC](../03-java/03-jvm/01-memory-gc.md)。
