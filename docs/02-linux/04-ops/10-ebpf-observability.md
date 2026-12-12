---
title: Linux eBPF 深度观测与安全
hide_title: true
sidebar_label: eBPF 深度观测
sidebar_position: 9
---

## Linux eBPF 深度观测与安全

eBPF 是运行于受验证沙箱中的内核字节码，可挂载到 kprobe、tracepoint、网络、cgroup 和安全事件。它适合动态观测，但生产部署仍需考虑内核兼容、权限、资源和负载。

---

## 一、eBPF 架构

```mermaid
flowchart LR
    A[bpftrace 或 BCC 用户程序] --> B[bpf 系统调用]
    B --> C[内核校验器]
    C --> D[JIT 或解释执行]
    D --> E[Tracepoint、Kprobe、网络或 Cgroup]
    D --> F[eBPF Map]
    F --> G[用户态读取、聚合或告警]
```

核心概念：

- 程序：内核中的受验证事件逻辑。
- Map：程序与用户态共享的数据结构。
- Hook：tracepoint、kprobe、socket、XDP、TC、LSM 或 cgroup。
- BTF：内核和类型元数据。
- CO-RE：减少内核结构偏移差异的可移植编译方式。

---

## 二、环境检查

```bash
# 查看内核和挂载点
uname -r
mount | grep bpf

# 查看 bpftool
bpftool version
bpftool prog show
bpftool map show

# 检查特权和内核参数
sysctl kernel.unprivileged_bpf_disabled
```

现代生产环境通常限制非特权 BPF、公开 BTF 和内核符号。诊断节点应在受控主机运行并记录审计。

---

## 三、bpftrace 实用程序

```bash
# 安装提示
# Ubuntu/Debian: apt install bpftrace
# RHEL 系: dnf install bpftrace

# 列出可用工具或探针
bpftrace -l
bpftrace -l 'kprobe:vfs_*'

# 跟踪进程 open 系统调用
bpftrace -e 'tracepoint:syscalls:sys_enter_openat { printf("%d %s\n", pid, str(args->filename)); }'

# 统计 exec 进程
bpftrace -e 'tracepoint:sched:sched_process_exec { @[comm] = count(); }'

# 查看文件读延迟直方图
bpftrace -e 'kprobe:vfs_read { @start[tid] = nsecs; } kretprobe:vfs_read /@start[tid]/ { @us = hist((nsecs - @start[tid])/1000); delete(@start[tid]); }'
```

短时采集和聚合优先于大范围原始事件输出，避免日志量打爆存储。

---

## 四、BCC 与常用追踪工具

```bash
# 进程和 TCP
tcpconnect
tcpaccept
tcpretrans

# 系统调用和磁盘
syscount
biolatency
biosnoop

# 调度和网络
runqlat
tcplife
```

不同发行版的 BCC 包名和工具输出可能变化。使用前确认内核头文件、Python 环境和内核版本兼容。

---

## 五、网络与 XDP

```bash
# 查看网络接口附加的 eBPF 程序
bpftool net

# 查看持久附加点
tc filter show dev eth0 ingress

# 查看内核是否支持 XDP
grep -w XDP /boot/config-"$(uname -r)"
```

XDP 可在网卡接收路径早期丢包、统计或重定向，但不能替代防火墙和路由策略。部署前需要在隔离网络验证卸载能力、驱动兼容和回滚方式。

---

## 六、生产安全与限制

生产使用 eBPF 时应：

- 降低采样率和收集窗口。
- 使用非特权或受控 CAP_BPF/管理工具权限。
- 限制 Maps 内存和输出速率。
- 固定工具和内核兼容性版本。
- 记录加载、卸载、目标主机和访问者。
- 使用只读或短期诊断策略。

不要在未授权主机加载任意字节码，或在生产运行无限输出的实时跟踪。

---

## 七、故障排查

常见问题：

- 校验器拒绝：栈、循环、指针或 Map 使用不符合版本限制。
- CO-RE 偏移错误：缺少 BTF 或版本差异。
- Hook 找不到：内核未编译相关 tracepoint 或 kprobe。
- 权限拒绝：缺少 CAP_BPF、根限权或内核策略限制。
- 性能下降：事件量、哈希聚合或高频 kprobe 导致开销。

排查命令：

```bash
sudo dmesg | tail
sudo bpftool prog show
sudo bpftool map show
sudo bpftool net
sudo bpftool feature probe
```
