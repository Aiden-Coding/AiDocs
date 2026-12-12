---
title: Linux 备份、恢复与系统维护
hide_title: true
sidebar_label: 备份恢复与维护
sidebar_position: 3
---

## Linux 备份、恢复与系统维护

备份不是单纯复制文件，而是可验证、可恢复、可定时、可审计的数据保护机制。生产系统必须结合 RPO、RTO、保留策略和恢复演练共同设计。

---

## 一、备份策略

- RPO（恢复点目标）：数据最多允许丢失多少时间。
- RTO（恢复时间目标）：服务从故障发生到恢复可用允许多久。
- 备份介质：至少覆盖本地、异地或对象存储中的独立副本。
- 恢复粒度：支持整机、目录、文件、数据库或应用级恢复。
- 保留策略：区分每日、每周、每月和长期归档。
- 3-2-1 规则：至少 3 个副本、2 种介质、1 个异地副本。

```mermaid
flowchart LR
    A[生产数据] --> B[应用一致性备份]
    B --> C[本地快照或归档]
    C --> D[异地或对象存储副本]
    D --> E[恢复演练和校验]
    E --> F[保留与清理]
```

配置文件、数据库、应用数据和系统镜像通常需要不同备份方式。

---

## 二、文件备份：rsync

```bash
# 本地增量备份
sudo rsync -aHAX --numeric-ids \
    --delete --exclude='/proc/*' --exclude='/sys/*' \
    /srv/app/ /mnt/backup/app/

# 远程备份
rsync -aHAX --numeric-ids -e ssh \
    /srv/app/ backup@example.com:/backup/app/

# 预演删除与同步
rsync -aHAXn --delete /srv/app/ /mnt/backup/app/
```

`--delete` 会删除目标中不存在于源端的文件；正式执行前务必先用 `-n` 预演。

对 Linux 权限、ACL 或扩展属性敏感的目录，应保留 `-A`、`-X` 和 `--numeric-ids`；网络传输可增加校验或限制带宽。

---

## 三、归档与校验

```bash
# 创建压缩归档并记录文件元数据
tar --selinux --acls --xattrs -czvf app.tar.gz /srv/app

# 校验归档内容
tar -tzf app.tar.gz

# 生成校验和
sha256sum app.tar.gz > app.tar.gz.sha256

# 验证校验和
sha256sum -c app.tar.gz.sha256
```

归档恢复前应检查目标路径、所有者、符号链接和特殊文件。不要从不可信归档直接覆盖生产目录。

```bash
# 安全恢复到临时目录
mkdir -p /mnt/recovery/app
tar --extract --file app.tar.gz --directory /mnt/recovery/app
```

---

## 四、数据库与应用一致性

文件级备份可能在数据库写入过程中获得不一致快照。应使用数据库原生备份或应用暂停机制。

常见方式：

- MySQL：逻辑导出、物理备份、binlog 或平台快照。
- PostgreSQL：`pg_dump`、`pg_basebackup` 和归档恢复。
- Redis：原生持久化快照加复制或持久化配置。
- 文件应用：暂停写入、使用冻结快照或先停止服务再归档。

数据库备份应记录二进制版本、字符集、加密密钥、配置和恢复步骤。

---

## 五、快照与卷备份

块存储快照适合快速恢复整卷，但通常不是异地备份。

```bash
# 查看 LVM 快照
sudo lvs

# 创建一个 5G 快照
sudo lvcreate -L 5G -s -n app_snap /dev/vgdata/lvapp

# 备份快照挂载到只读目录
sudo mkdir -p /mnt/snapshot
sudo mount -o ro /dev/vgdata/app_snap /mnt/snapshot

# 删除快照
sudo lvremove /dev/vgdata/app_snap
```

快照容量耗尽会导致快照失效或原卷异常。云平台快照也要验证跨区域、跨账户和生命周期策略。

---

## 六、定时任务与日志轮转

```bash
# 查看用户 Cron
crontab -l

# 编辑用户 Cron
crontab -e

# 查看系统 Cron
ls /etc/cron.d
ls /etc/cron.daily
```

示例：

```cron
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin

15 2 * * * /opt/ops/backup-app.sh >> /var/log/backup-app.log 2>&1
```

定时任务应使用绝对路径、加锁、日志和超时：

```bash
# 防止重复执行
flock -n /run/backup-app.lock /opt/ops/backup-app.sh

# 限制执行时间
timeout 6h /opt/ops/backup-app.sh
```

查看日志轮转配置：

```bash
cat /etc/logrotate.conf
ls /etc/logrotate.d

# 强制执行一次轮转
sudo logrotate -f /etc/logrotate.d/nginx
```

日志轮转不会释放被已删除文件继续占用的磁盘空间；应配合 `lsof +L1` 和应用重载机制排查。

---

## 七、恢复演练

恢复演练应定期在隔离环境执行，而不是只检查备份命令是否成功。

验证清单：

- 备份任务是否成功完成并生成校验信息。
- 配置、密钥、证书和数据库版本是否齐全。
- 恢复后的应用能否重建索引和缓存。
- 数据完整性、账务状态和用户登录是否正常。
- 恢复时间是否满足 RTO。
- 数据丢失时间是否满足 RPO。
- 恢复后监控、告警、DNS 和负载均衡是否正常。

恢复演练应记录实际耗时、失败步骤和修正措施，并纳入变更流程。
