---
title: Linux 磁盘、分区与存储管理
hide_title: true
sidebar_label: 磁盘、分区与存储管理
sidebar_position: 5
---

## Linux 磁盘、分区与存储管理

Linux 存储链路从块设备、分区或逻辑卷逐层经过文件系统，最终挂载到 VFS 目录树。排查磁盘问题时应同时检查设备、挂载、inode、容量和 I/O 延迟。

---

## 一、设备与分区

```bash
# 块设备树
lsblk -f

# 磁盘分区与大小
sudo fdisk -l

# 查看磁盘序列号和队列信息
sudo lsblk -o NAME,SIZE,TYPE,FSTYPE,MOUNTPOINTS,MODEL,SERIAL

# 查看块设备 I/O 特征
cat /sys/block/sda/queue/scheduler
```

常见设备名：

- `/dev/vda`, `/dev/xvda`: 虚拟机磁盘。
- `/dev/nvme0n1`: NVMe 设备，分区为 `/dev/nvme0n1p1`。
- `/dev/sda`: SATA 或 SCSI 磁盘，分区为 `/dev/sda1`。
- `/dev/md0`: 软件 RAID 设备。
- `/dev/mapper/*`: LVM 或设备映射器设备。

---

## 二、分区与文件系统

```bash
# 创建 GPT 分区（交互模式）
sudo fdisk /dev/vdb

# 格式化为 ext4
sudo mkfs.ext4 /dev/vdb1

# 格式化为 XFS
sudo mkfs.xfs /dev/vdb1

# 检查 ext4 文件系统（只应在卸载或只读状态执行）
sudo e2fsck -f /dev/vdb1

# 临时挂载
sudo mkdir -p /mnt/data
sudo mount -o noatime /dev/vdb1 /mnt/data
```

使用 `UUID` 或 `PARTUUID` 写入 `/etc/fstab`，避免设备名变化：

```bash
# 查看持久标识
sudo blkid /dev/vdb1

# /etc/fstab 示例
UUID=1234-abcd /mnt/data ext4 defaults,noatime 0 2
```

修改后先验证：

```bash
sudo findmnt --verify
sudo mount -a
```

---

## 三、LVM

LVM 在物理卷、卷组和逻辑卷之间提供动态扩容能力。

```mermaid
flowchart LR
    A[物理磁盘 /dev/sdb] --> B[PV 物理卷]
    C[物理磁盘 /dev/sdc] --> D[PV 物理卷]
    B --> E[VG 卷组]
    D --> E
    E --> F[LV 根文件系统]
    E --> G[LV 数据目录]
    E --> H[LV 交换空间]
```

```bash
# 创建物理卷和卷组
sudo pvcreate /dev/sdb /dev/sdc
sudo vgcreate vgdata /dev/sdb /dev/sdc

# 创建逻辑卷
sudo lvcreate -L 20G -n lvapp vgdata
sudo mkfs.xfs /dev/vgdata/lvapp
sudo mkdir -p /srv/app
sudo mount /dev/vgdata/lvapp /srv/app

# 查看 LVM 状态
sudo pvs
sudo vgs
sudo lvs

# 在线扩容逻辑卷和文件系统
sudo lvextend -L +10G /dev/vgdata/lvapp
sudo xfs_growfs /srv/app
```

ext4 可使用 `resize2fs` 而不是 `xfs_growfs`：

```bash
sudo resize2fs /dev/vgdata/lvapp
```

扩容前确认后端卷组容量和存储阵列健康状态。

---

## 四、交换空间

交换空间不能替代内存，但可缓冲内存压力和支持休眠场景。

```bash
# 查看交换使用
free -h
swapon --show

# 创建交换分区或交换文件
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile

# /etc/fstab
/swapfile none swap sw 0 0

# 查看或调整 swappiness
cat /proc/sys/vm/swappiness
sudo sysctl vm.swappiness=10
```

容器环境通常不依赖 swap；生产服务应先定位内存泄漏，再决定交换策略。

---

## 五、容量与 inode 排查

磁盘已满不一定等于字节容量耗尽；inode 耗尽同样会导致新建文件失败。

```bash
# 字节容量
df -hT

# inode 容量
df -i

# 最大目录
du -xh --max-depth=1 /var | sort -h | tail -20

# 找出已删除但仍被进程占用的文件
lsof +L1

# 找出占用最多块的普通文件
find / -xdev -type f -printf '%s %p\n' 2>/dev/null | sort -rn | head -20
```

若日志占满磁盘，应先确认业务保留策略，再轮转或归档，不要直接删除正在写入的日志文件而不通知进程。

---

## 六、软件 RAID

常用 mdadm 矩阵：

| RAID 级别 | 容量效率 | 容错能力 | 典型用途 |
|:---|:---|:---|:---|
| RAID 0 | 全容量 | 无冗余 | 临时高速缓存 |
| RAID 1 | 约一半 | 一块及以上视数量而定 | 系统盘或镜像 |
| RAID 5 | 单盘冗余 | 容错一块 | 老式通用存储 |
| RAID 6 | 双盘冗余 | 容错两块 | 大容量阵列 |
| RAID 10 | 约一半 | 多块视布局而定 | 数据库等高 I/O |

```bash
# 查看阵列状态
cat /proc/mdstat
sudo mdadm --detail /dev/md0

# 创建 RAID 1 示例
sudo mdadm --create /dev/md0 --level=1 --raid-devices=2 /dev/sdb1 /dev/sdc1
```

硬件 RAID 卡、云盘快照和 mdadm 不是互相替代的备份方案。仍需定期恢复演练。

---

## 七、I/O 故障快速诊断

```bash
# 每秒查看磁盘 I/O
iostat -xz 1

# 找出正在进行 I/O 的进程
iotop -oPa

# 查看设备延迟和队列深度
sudo nvme list
cat /sys/block/nvme0n1/stat

# 查看内核存储错误
journalctl -k -b --since "1 hour ago"
dmesg -T | grep -iE "I/O error|nvme|scsi|ata|ext4|xfs"
```

优先区分：

- 设备故障：存在介质错误、超时或重复连接。
- 队列拥塞：`await`、`aqu-sz` 或服务端请求队列持续升高。
- 容量问题：字节容量或 inode 耗尽。
- 文件系统问题：只读重挂载、日志错误或元数据异常。
- 缓存误判：查看物理磁盘而不仅是 Page Cache 命中率。

---

## 八、网络文件系统与块存储

### 8.1 NFS

NFS 适合共享只读或受控读写目录，但高可用、权限、延迟和网络中断语义需要提前设计。

```bash
# 查看 NFS 支持
mount | grep nfs

# 临时挂载
sudo mkdir -p /mnt/nfs
sudo mount -t nfs4 10.20.0.10:/exports/app /mnt/nfs

# 查看挂载参数和状态
nfsstat -m
findmnt /mnt/nfs

# NFS 客户端统计
nfsstat -c
```

常见挂载选项：

- `rw` 或 `ro`: 数据可写性。
- `hard` 或 `soft`: 文件系统请求阻塞还是超时后失败。
- `timeo` 与 `retrans`: 超时和重传参数。
- `sec=krb5/krb5i/krb5p`: Kerberos 身份认证和安全级别。

生产数据建议优先使用 `hard` 并配合合理超时，避免应用把临时网络故障误认为数据丢失。还应确认服务器端导出限制和 UID/GID 映射一致。

### 8.2 SMB / CIFS

SMB/CIFS 常用于 Windows 互操作和部分 NAS。

```bash
# 查看 SMB 工具
mount.cifs --help

# 临时挂载
sudo mkdir -p /mnt/smb
sudo mount -t cifs //nas.example.com/share /mnt/smb \
  -o credentials=/root/.smbcredentials,uid=1000,gid=1000,file_mode=0640,dir_mode=0750
```

凭据文件应限制权限：

```bash
sudo chmod 600 /root/.smbcredentials
```

避免在 `/etc/fstab` 中明文保存密码。文件模式、目录模式、用户名映射和 SMB ACL 应在客户端和服务器同时核对。

### 8.3 iSCSI

iSCSI 将远端块设备映射到本机，应用通常直接格式化为 XFS/ext4；不要让多个主机同时挂载同一个没有共享锁支持的文件系统。

```bash
# 发现目标
sudo iscsiadm -m discovery -t sendtargets -p 10.20.0.20

# 登录目标
sudo iscsiadm -m node -T iqn.example:lun0 -p 10.20.0.20 --login

# 查看会话
sudo iscsiadm -m session

# 查看映射设备
lsblk

# 登出会话
sudo iscsiadm -m node -T iqn.example:lun0 -p 10.20.0.20 --logout
```

配置前确认：

- 网络多路径、超时和故障切换策略。
- CHAP 或互相认证。
- LUN masking 和主机发起者白名单。
- 文件系统共享锁与集群文件系统能力。
- 快照、备份和返回数据一致性。

网络存储故障排查应同时检查多路径、MTU、丢包、会话状态、存储阵列延迟和文件系统日志，不要只看挂载点是否存在。
