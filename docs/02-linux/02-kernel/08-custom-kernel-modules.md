---
title: Linux 自定义内核与模块开发
hide_title: true
sidebar_label: 自定义内核与模块
sidebar_position: 7
---

## Linux 自定义内核与模块开发

生产环境应优先使用发行版签名内核和 DKMS。只有明确需要自定义驱动、内核功能或回溯补丁时，才编译定制内核或外部模块。

---

## 一、内核源码与配置

发行版常见源码入口：

```bash
# 查看运行内核和发行版配置
uname -r
cat /boot/config-"$(uname -r)"

# 查看 Debian 内核包源
apt-cache policy linux-headers-"$(uname -r)"

# 查看 RHEL 内核包信息
rpm -q kernel-devel
dnf info kernel-devel
```

自定义源码流程：

```bash
git clone --depth 1 --branch v6.x https://git.kernel.org/pub/scm/linux/kernel/git/stable/linux.git
cd linux
make defconfig
make menuconfig
```

不要直接从任意二进制或第三方仓库下载内核源码。应校验标签、签名或发行版来源。

---

## 二、编译内核

```bash
# 并行编译内核和模块
make -j"$(nproc)"

# 安装模块
sudo make modules_install

# 安装内核和引导项
sudo make install
```

发行版构建流程通常提供更安全的打包方式，例如 Debian 的构建工具或 RHEL 的驱动构建系统。直接 `make install` 应只用于受控实验环境。

编译前确认：

- 源码版本与发行版补丁兼容。
- 处理器、固件、文件系统和网络驱动包含所需支持。
- initramfs 能加载根文件系统、加密或多路径模块。
- 存在旧内核回退入口。
- 生成的内核已签名或平台允许加载。

---

## 三、外部内核模块

最小模块示例：

```c
// hello.c
#include <linux/module.h>
#include <linux/kernel.h>
#include <linux/init.h>

static int __init hello_init(void)
{
    printk(KERN_INFO "hello: module loaded\n");
    return 0;
}

static void __exit hello_exit(void)
{
    printk(KERN_INFO "hello: module unloaded\n");
}

module_init(hello_init);
module_exit(hello_exit);

MODULE_LICENSE("GPL");
MODULE_AUTHOR("Example");
MODULE_DESCRIPTION("Hello module");
MODULE_VERSION("1.0");
```

```make
# Makefile
obj-m += hello.o

KDIR := /lib/modules/$(shell uname -r)/build

all:
	make -C $(KDIR) M=$(PWD) modules

clean:
	make -C $(KDIR) M=$(PWD) clean
```

编译：

```bash
make
sudo insmod hello.ko
dmesg | tail
sudo rmmod hello
```

生产模块应使用发行版内核头文件，并通过 DKMS 在内核升级后自动重建。

---

## 四、DKMS

```bash
# 安装 DKMS 和头文件示例
sudo apt install dkms linux-headers-"$(uname -r)"
sudo dnf install dkms kernel-devel

# 查看模块状态
dkms status

# 添加并构建模块
sudo dkms add -m mymodule -v 1.0
sudo dkms build -m mymodule -v 1.0
sudo dkms install -m mymodule -v 1.0
```

DKMS 不保证模块代码与新内核 API 完全兼容；升级后仍应运行回归测试。

---

## 五、模块签名与安全启动

```bash
sudo modprobe mymodule
lsmod | grep mymodule
modinfo mymodule
journalctl -k | grep -iE 'module|signature|secure boot'
```

Secure Boot 或内核强制签名可能拒绝未签名模块。签名流程应使用受控密钥：

- 私钥仅存于签名平台。
- 公钥或证书加入受信密钥数据库。
- 签名操作和版本可审计。
- 不把平台密钥交给普通构建节点。

不要为绕过验证而随意关闭 Secure Boot。

---

## 六、内核升级与回退

升级流程：

1. 在测试环境构建或安装新内核。
2. 验证存储、网络、容器、显卡或特定驱动。
3. 保留旧内核和 GRUB 启动项。
4. 更新 initramfs 和模块依赖。
5. 重启并验证服务、日志和监控。
6. 回退到旧内核时确认不兼容的模块和固件也回退。

```bash
uname -r
ls -l /lib/modules
journalctl -k -b
systemctl --failed
```
