---
title: Linux udev 与设备管理
hide_title: true
sidebar_label: udev 与设备管理
sidebar_position: 10
---

## Linux udev 与设备管理

udev 在设备加入、变化或移除时根据规则创建和管理 `/dev` 节点、链接、权限、属性和系统动作。持久设备名可避免重启或热插拔后主机名或磁盘顺序变化。

---

## 一、设备事件链路

```mermaid
flowchart LR
    A[内核 Kobject 事件] --> B[uevent]
    B --> C[udev 守护进程]
    C --> D[匹配设备和属性规则]
    D --> E[创建或修改 /dev 节点]
    D --> F[设置权限和标签]
    D --> G[运行受控 systemd 动作]
```

查看设备树：

```bash
# 查看块设备
lsblk -o NAME,SIZE,TYPE,FSTYPE,LABEL,UUID,MODEL

# 查看设备热插拔事件
udevadm monitor

# 查看设备属性
udevadm info --query=property --name=/dev/sdb

# 查看设备及父节点
udevadm info --query=all --name=/dev/sdb
```

---

## 二、udev 规则

规则文件位于 `/etc/udev/rules.d/*.rules` 或系统包目录 `/usr/lib/udev/rules.d/`。

基本结构：

```text
# 匹配设备条件
ACTION=="add", SUBSYSTEM=="block", ATTR{...}=="...", \
SYMLINK+="..."
```

自定义规则应放在 `/etc/udev/rules.d/`：

```text
# /etc/udev/rules.d/60-disk-link.rules
SUBSYSTEM=="block", ENV{ID_SERIAL}=="MyDiskSerial", SYMLINK+="disk/myapp", GROUP="disk", MODE="0660"
```

设备属性常用来源：

- `ATTR{}`: sysfs 属性。
- `ENV{}`: udev 环境变量。
- `KERNEL`: 内核设备名。
- `SUBSYSTEM`: 设备子系统。
- `ACTION`: `add`、`remove` 或 `change`。
- `SYMLINK`: 创建持久符号链接。
- `MODE`、`GROUP`: 设置节点权限。

---

## 三、块设备持久命名

```bash
# 查看文件系统 UUID 和标签
blkid

# 查看经过 udev 生成的磁盘链接
ls -l /dev/disk/by-uuid
ls -l /dev/disk/by-id
ls -l /dev/disk/by-partuuid

# 查询设备序列号
udevadm info --query=property --name=/dev/sdb |
  grep -E 'ID_SERIAL|ID_MODEL|ID_PART_TABLE_UUID'
```

持久挂载优先使用 UUID 或 PARTUUID：

```text
UUID=1234-abcd /mnt/data ext4 defaults,noatime 0 2
```

自定义 `/dev/disk/by-*` 链接适合应用强绑定，但必须确保设备序列号唯一且不会被批量克隆设备复用。

---

## 四、网卡与接口命名

现代发行版使用 systemd/udev 持久命名策略：

- `enp1s0`: PCI 设备命名。
- `ens33`: 常见虚拟机或 PCI 槽位名。
- `eth0`: 传统命名或禁用预测命名后保留名。

```bash
# 查看命名策略和属性
udevadm info --query=property --path=/sys/class/net/eth0

# 查看网络管理器识别
networkctl list
```

网络规则应避免使用变量中的主机名和 MAC，除非配置确实需要绑定物理网卡。批量部署时应先核对 MAC 或 PCI 地址映射。

---

## 五、USB 与串口设备

```text
# /etc/udev/rules.d/70-usb-backup.rules
SUBSYSTEM=="block", ENV{ID_BUS}=="usb", \
ENV{ID_SERIAL}=="Vendor_Model_Serial", \
SYMLINK+="backup-usb", OWNER="root", GROUP="disk", MODE="0660"
```

串口设备示例：

```text
SUBSYSTEM=="tty", ATTRS{idVendor}=="067b", ATTRS{idProduct}=="2303", \
SYMLINK+="tty-usb-serial", GROUP="dialout", MODE="0660"
```

不要用可变的 `/dev/ttyUSB0` 作为持久配置。应用应监听持久符号链接或通过设备管理器发现新设备。

---

## 六、触发规则与调试

```bash
# 重新加载规则
sudo udevadm control --reload-rules

# 重新触发全部设备
sudo udevadm trigger

# 只触发指定设备
sudo udevadm trigger --action=change --subsystem-match=block

# 查看规则解析调试
udevadm test /sys/class/block/sdb
```

调试时先确认目标 sysfs 路径，再使用 `udevadm test` 查看匹配顺序和生成节点，不要直接在生产中使用无限循环触发规则。

---

## 七、容器中的设备

Docker 示例：

```bash
docker run --device=/dev/disk/by-id/example:/dev/appdisk:rw \
  --group-add disk myimage
```

容器映射设备前应确认：

- 宿主机设备不会被宿主机或其他容器重复挂载。
- SELinux/AppArmor 和 seccomp 允许设备访问。
- 容器重启后持久 `/dev` 链接仍指向同一设备。
- 设备热拔插不会留下失效映射。
- 特权容器尽量替换为最小设备映射。
