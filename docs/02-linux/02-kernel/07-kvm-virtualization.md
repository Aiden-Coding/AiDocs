---
title: Linux KVM/QEMU 虚拟化
hide_title: true
sidebar_label: KVM 虚拟化
sidebar_position: 6
---

## Linux KVM/QEMU 虚拟化

KVM 将 Linux 内核变为 Type-1 类型虚拟机管理器，QEMU 提供设备模拟，libvirt 提供统一生命周期管理接口。生产虚拟化平台应统一确认 CPU 虚拟化、IOMMU、NUMA、存储和网络设计。

---

## 一、平台架构

```mermaid
flowchart LR
    A[libvirt API] --> B[libvirtd]
    B --> C[QEMU 用户态进程]
    C --> D[KVM 内核模块]
    D --> E[CPU 虚拟化扩展]
    C --> F[virtio 设备]
    F --> G[Linux 桥接或 OVS]
    F --> H[块设备、LVM 或存储池]
```

常用组件：

- `kvm.ko`, `kvm_intel.ko` 或 `kvm_amd.ko`: CPU 虚拟化支持。
- `qemu-kvm`: 虚拟机设备和进程模拟。
- `libvirtd`: 域、网络和存储池管理守护进程。
- `virsh`: libvirt 命令行。
- `virt-manager`: 图形管理工具。
- `virtio-*`: 高性能半虚拟化磁盘、网络和控制设备。

---

## 二、宿主机准备

```bash
# 检查 CPU 虚拟化标志
grep -E 'vmx|svm' /proc/cpuinfo

# 检查 KVM 模块
lsmod | grep kvm

# 检查 IOMMU 信息
cat /proc/cmdline
dmesg | grep -i iommu

# 查看 libvirt 服务
systemctl status libvirtd
systemctl enable --now libvirtd

# 查看宿主机虚拟化能力
virt-host-validation
```

Intel 通常需要启用 `intel_iommu=on`；AMD 通常需要启用 `amd_iommu=on`。具体内核参数应参考发行版文档和主板固件设置。

虚拟机迁移前应确认宿主机 CPU 特性一致、共享存储可用、时钟同步和网络 MTU 一致。

---

## 三、虚拟机生命周期

```bash
# 使用交互向导安装
virt-install --name app01 \
  --memory 4096 --vcpus 2 \
  --disk size=40,format=qcow2 \
  --cdrom /var/lib/libvirt/images/ubuntu.iso \
  --network network=default \
  --graphics spice

# 列出运行中和全部虚拟机
virsh list
virsh list --all

# 启动、关机和强制关闭
virsh start app01
virsh shutdown app01
virsh destroy app01

# 查看和备份 XML
virsh dumpxml app01 > app01.xml
```

强制关闭只用于无响应场景，不能替代操作系统关机和应用一致性备份。

---

## 四、CPU 与内存

```bash
# 查看虚拟机状态和配置
virsh dominfo app01
virsh vcpuinfo app01

# 临时设置内存和 vCPU
virsh setmem app01 6G --live
virsh setvcpus app01 4 --live

# 查看宿主机 NUMA
numactl --hardware
```

生产虚拟机应避免过量分配或盲目固定 CPU。NUMA 跨节点、内存气泡和宿主机竞争会显著影响延迟。大页、CPU pinning 和 NUMA 绑定应先基准测试再启用。

---

## 五、虚拟网络

```bash
# 查看和启动网络
virsh net-list --all
virsh net-start default
virsh net-autostart default

# 查看桥接和虚拟网卡
ip -br link
brctl show

# 查看虚拟机网卡配置
virsh domiflist app01
```

libvirt 默认 NAT 网络适合本地测试，生产通常使用 bridge、macvtap、SR-IOV 或 Open vSwitch。桥接端口应配置正确的 VLAN 和物理交换机端口。

---

## 六、存储与快照

```bash
# 查看存储池
virsh pool-list --all
virsh pool-info default

# 查看磁盘
virsh domblklist app01

# 创建并删除快照
virsh snapshot-create-as app01 before-change
virsh snapshot-list app01
virsh snapshot-revert app01 before-change
virsh snapshot-delete app01 before-change
```

建议：

- 使用 raw 或企业存储后端时，评估是否支持在线快照。
- 确认 guest 内文件系统一致性和应用 flush。
- 快照不是异地备份，也可能影响链式磁盘性能。
- 生产数据应通过数据库、应用或存储平台原生备份恢复。

---

## 七、迁移与高可用

```bash
# 在线迁移到另一主机
virsh migrate --live app01 qemu+ssh://host02/system

# 查看迁移能力
virsh domjobinfo app01
```

迁移前检查：

- CPU、固件、设备和 libvirt/QEMU 版本兼容。
- 网络和存储延迟是否满足停机窗口。
- 虚拟机是否使用本地磁盘、直通设备或唯一硬件。
- 迁移失败时是否保留源机可用状态。

高可用需要共享存储、fencing、仲裁和恢复演练，不是只执行一次 live migrate。

---

## 八、故障排查

```bash
# 虚拟机日志
virsh dominfo app01
virsh domstats app01
virsh domblkstat app01

# libvirt 日志
journalctl -u libvirtd -n 200

# 查看宿主机内核错误
journalctl -k -b

# QEMU XML 语法检查
virsh define --validate app01.xml
```

常见问题：

- 虚拟机无法启动：CPU、内存、存储池或设备冲突。
- 网络不可用：桥接、VLAN、OVS、防火墙或 DHCP 未就绪。
- 磁盘延迟：宿主机 I/O、队列深度、qcow2 链或存储后端。
- 虚拟机卡顿：CPU steal、内存回收、NUMA 或宿主机节流。
- 迁移失败：共享存储、网络带宽、CPU 特性或直通设备限制。
