---
title: Linux 启动流程与内核管理
hide_title: true
sidebar_label: 启动流程与内核管理
sidebar_position: 6
---

## Linux 启动流程与内核管理

Linux 开机过程可以分为固件、引导加载、内核启动、initramfs 和用户态初始化。排查无法启动、内核升级回退或模块加载失败时，应沿着这条链路逐层检查。

---

## 一、启动链路

```mermaid
flowchart LR
    A[固件 UEFI 或 BIOS] --> B[Boot Loader GRUB]
    B --> C[加载内核镜像和 initramfs]
    C --> D[内核初始化硬件与驱动]
    D --> E[挂载根文件系统]
    E --> F[启动 PID 1]
    F --> G[Systemd 多用户或图形 Target]
```

---

## 二、UEFI 与 GRUB

```bash
# 查看固件模式
ls -d /sys/firmware/efi

# 查看启动分区
sudo efibootmgr -v

# 查看系统磁盘分区
lsblk -f

# 更新 RHEL 系统 GRUB 配置
sudo grub2-mkconfig -o /boot/grub2/grub.cfg

# 更新 Debian / Ubuntu GRUB 配置
sudo update-grub

# 查看 GRUB 启动日志
journalctl -b | grep -i grub
```

UEFI 使用 EFI 系统分区保存 Boot Loader；传统 BIOS 使用磁盘引导扇区或 GRUB 核心映像。修改配置前应保留旧启动项并确认恢复介质可用。

常见问题：

- 找不到根设备：检查 UUID、文件系统、加密卷或 initramfs 驱动。
- 找不到内核：检查 `/boot` 容量、内核文件和引导配置。
- 系统卡在启动目标：使用 rescue、emergency 或单用户模式诊断。

---

## 三、initramfs

initramfs 是早期用户态临时根文件系统，为挂载真实根文件系统提供存储、加密、网络和多路径驱动。

```bash
# 查看当前内核
uname -r

# 查看 initramfs
ls -lh /boot

# RHEL 系统重建 initramfs
sudo dracut --force

# Ubuntu / Debian 重建 initramfs
sudo update-initramfs -u -k "$(uname -r)"
```

系统已启动但修改了磁盘控制器、加密配置或 LVM 后，应确认新硬件驱动已包含在 initramfs 中。

---

## 四、内核模块

内核模块可以按需加载，属于内核扩展但不必编译进内核主文件。

```bash
# 查看已加载模块
lsmod

# 查看模块详情
modinfo ext4

# 临时加载模块
sudo modprobe ext4

# 临时卸载模块
sudo modprobe -r ext4

# 查看模块依赖
modprobe --show-depends ext4

# 查看当前模块参数
cat /sys/module/ext4/parameters/*
```

持久加载配置放入 `/etc/modules-load.d/*.conf`：

```text
# /etc/modules-load.d/network.conf
br_netfilter
overlay
```

持久模块参数放入 `/etc/modprobe.d/*.conf`：

```text
# /etc/modprobe.d/disable-usb.conf
options usb-storage quirks=example:vendor
```

不要直接修改内核源目录中的参数文件；临时实验结束后应恢复系统配置。

---

## 五、内核参数

运行时参数位于 `/proc/sys`，持久配置位于 `/etc/sysctl.d/*.conf` 或 `/etc/sysctl.conf`。

```bash
# 查看参数
sysctl net.ipv4.ip_forward

# 临时修改
sudo sysctl -w net.ipv4.ip_forward=1

# 查看持久配置
sysctl --system

# 配置示例
echo 'net.ipv4.ip_forward = 1' | sudo tee /etc/sysctl.d/99-ip-forward.conf
sudo sysctl --system
```

内核参数优先级可能被后续配置覆盖，应使用 `sysctl --system` 验证最终加载结果。

---

## 六、启动故障排查

```bash
# 查看本次启动日志
journalctl -b

# 查看上一次启动日志
journalctl -b -1

# 查看内核事件
journalctl -k -b

# 查看失败服务
systemctl --failed

# 查看开机耗时
systemd-analyze
systemd-analyze blame

# 切换到救援目标
sudo systemctl rescue
```

排查顺序：

1. 确认固件是否识别磁盘和 Boot Loader。
2. 确认 GRUB 是否找到内核和 initramfs。
3. 检查根文件系统 UUID、加密卷和驱动。
4. 检查 PID 1 是否正常启动，以及失败的 Unit。
5. 根据错误日志回退内核、驱动或启动参数。

内核更新后应保留旧内核至少一到两个版本，直到应用、网络、存储和监控均通过验证。
