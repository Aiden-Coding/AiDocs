---
title: Linux 软件包与系统维护
hide_title: true
sidebar_label: 软件包与系统维护
sidebar_position: 4
---

## Linux 软件包与系统维护

软件包管理器负责解析依赖、下载软件、执行安装脚本并记录文件归属。生产环境应优先使用发行版官方仓库，避免混用不同软件源。

---

## 一、包管理体系

| 发行版系列 | 底层工具 | 常用前端 | 包格式 |
|:---|:---|:---|:---|
| Debian / Ubuntu | `dpkg` | `apt`, `apt-get` | `.deb` |
| RHEL / Rocky / Alma | `rpm` | `dnf`, `yum` | `.rpm` |
| SUSE | `rpm` | `zypper` | `.rpm` |
| Alpine | `apk` | `apk` | `.apk` |

不同发行版的软件包名、配置路径和命令可能不同。升级前应确认发行版支持周期和架构。

---

## 二、Debian / Ubuntu：APT

```bash
# 更新仓库索引
sudo apt update

# 查看可升级包
apt list --upgradable

# 安装或升级包
sudo apt install nginx
sudo apt install --only-upgrade nginx

# 升级整个系统
sudo apt update
sudo apt full-upgrade

# 卸载软件和配置
sudo apt remove nginx
sudo apt purge nginx

# 清理不再需要的依赖
sudo apt autoremove
sudo apt clean
```

### 查找包归属与未配置包

```bash
# 搜索包
apt-cache search nginx

# 查看版本、依赖和仓库来源
apt-cache policy nginx

# 查询文件由哪个包提供
dpkg -S /usr/bin/curl

# 验证包文件是否被修改
debsums -s

# 修复半安装状态
sudo dpkg --configure -a
sudo apt --fix-broken install
```

### 仓库与版本固定

```bash
# 查看当前启用源
grep -R "^[^#]" /etc/apt/sources.list /etc/apt/sources.list.d/
```

为关键业务依赖固定版本时，可使用 apt pinning：

```text
# /etc/apt/preferences.d/nginx
Package: nginx
Pin: version 1.24.*
Pin-Priority: 1001
```

---

## 三、RHEL 系：DNF / RPM

```bash
# 查询并安装包
dnf search nginx
sudo dnf install nginx

# 升级系统
sudo dnf upgrade --refresh

# 删除包及依赖
sudo dnf remove nginx

# 查看仓库
dnf repolist

# 查询文件归属
rpm -qf /usr/bin/curl

# 验证已安装包
rpm -V nginx

# 查看最近软件事务
dnf history
sudo dnf history undo <transaction-id>
```

DNF 事务日志可用于回退单次批量变更，但回退不能替代配置备份和数据库备份。

---

## 四、生产升级流程

```mermaid
flowchart TD
    A[确认当前版本和发行版生命周期] --> B[检查备份与回滚方案]
    B --> C[在测试环境完成升级]
    C --> D[更新排障与变更记录]
    D --> E[生产维护窗口升级]
    E --> F[验证服务、端口、日志和监控]
    F --> G{验证通过?}
    G -- 是 --> H[观察一段时间后关闭变更]
    G -- 否 --> I[执行回滚或应急修复]
```

升级前至少检查：

- 应用对发行版、glibc、OpenSSL 和数据库版本兼容性。
- 第三方仓库是否支持目标版本。
- `/etc` 中的本地配置是否会被包管理器覆盖。
- 磁盘、内存和快照是否满足升级后回滚需求。
- 是否存在长时间锁定、强制重启或内核重启要求。

---

## 五、本地包与源码安装

优先安装发行版包。直接下载单文件二进制时应验证校验和和数字签名：

```bash
sha256sum package.tar.gz
gpg --verify package.tar.gz.asc package.tar.gz
```

源码编译后应明确安装前缀，避免覆盖系统包：

```bash
./configure --prefix=/opt/myapp
make -j"$(nproc)"
sudo make install
```

更推荐使用容器镜像、语言包或固定版本二进制管理业务应用，使用包管理器管理操作系统组件。

---

## 六、常见故障排查

| 现象 | 排查方向 |
|:---|:---|
| 仓库签名错误 | 时间、代理、证书、密钥和仓库地址 |
| 依赖冲突 | 混用仓库、固定版本、发行版升级不完整 |
| 安装后服务未启动 | `systemctl status`、journal 日志和端口占用 |
| `dpkg` 或 RPM 数据库锁 | 等待当前事务；确认无残留进程后修复 |
| 文件被意外覆盖 | `debsums`、`rpm -V`、备份和版本控制 |
| 磁盘升级失败 | 释放 `/var`、日志清理和包缓存检查 |
