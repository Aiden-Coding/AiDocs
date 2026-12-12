---
title: Linux 集中身份与目录服务
hide_title: true
sidebar_label: 集中身份与目录服务
sidebar_position: 11
---

## Linux 集中身份与目录服务

集中身份可统一账号、组、SSH 公钥、sudo 策略和审计。Linux 需要区分身份源、认证源、授权策略和本地缓存。

---

## 一、身份链路

```mermaid
flowchart LR
    A[登录、sudo 或 SSH] --> B[PAM 认证框架]
    B --> C[NSS 身份查询]
    C --> D[SSSD 或 LDAP/NIS 客户端]
    D --> E[AD、LDAP 或 IdP]
    E --> F[授权策略与组映射]
    F --> G[本地缓存与审计]
```

常用组件：

- NSS: 解析用户、组、主机和服务。
- PAM: 控制登录、密码、会话和 MFA。
- LDAP: 集中目录查询协议。
- AD: Microsoft 域身份与 Kerberos。
- SSSD: 缓存身份、认证和授权规则。
- MFA: TOTP、U2F、FIDO2 或企业身份代理。

---

## 二、查看与诊断

```bash
# 查看 NSS 配置
cat /etc/nsswitch.conf

# 查询集中用户
getent passwd deploy
getent group devops

# 查看 PAM 配置
ls /etc/pam.d

# 查看 SSSD 状态
systemctl status sssd
sssctl status
sssctl user-checks deploy

# 清理本地缓存
sss_cache -E
```

排查时应区分“用户不存在”“认证失败”“授权拒绝”和“缓存过期”。

---

## 三、SSSD 与 LDAP

```ini
# /etc/sssd/sssd.conf
[sssd]
domains = company.example
services = nss,pam

[domain/company.example]
id_provider = ldap
auth_provider = ldap
ldap_uri = ldaps://ldap1.example.com,ldaps://ldap2.example.com
ldap_search_base = dc=example,dc=com
cache_credentials = true

# /etc/nsswitch.conf
passwd: files systemd sss
group: files systemd sss
shadow: files sss
```

配置后应验证服务和缓存：

```bash
sudo chmod 600 /etc/sssd/sssd.conf
sudo systemctl restart sssd
sss_cache -E
getent passwd deploy
```

LDAP 应使用 LDAPS 或 StartTLS，不应在生产中以明文 LDAP 暴露凭据或目录数据。

---

## 四、AD 与 Kerberos

常见加入域流程使用发行版工具或企业部署工具：

```bash
# 查看 Kerberos 凭据
klist

# 获取测试凭据
kinit deploy@EXAMPLE.COM

# 查看领域配置
realm list
```

生产域集成应统一确认：

- DNS 和时间同步。
- 域名、realm 和搜索基础。
- UPN 与本地用户名映射。
- Unix 属性和主组映射。
- sudo 和 SSH 授权规则来源。
- 账号禁用、会话和密钥撤销。

时间漂移会直接导致 Kerberos 认证失败。

---

## 五、PAM 与 MFA

PAM 配置分模块控制，但规则修改应谨慎：

```text
# SSH 示例，不代表所有发行版通用
auth required pam_sss.so
auth required pam_faillock.so
auth sufficient pam_u2f.so
```

验证前应保留现有控制台或不受影响的管理连接。错误的 PAM 文件可能导致所有 SSH 登录失败。

常见策略：

- 本地登录和远程登录分离。
- 管理组使用额外 MFA 或跳板机。
- 失败次数限制和解锁流程可审计。
- 密码策略由集中目录统一管理。
- 无需密码的服务账号不应被通用 PAM 登录规则意外允许。

---

## 六、SSH 公钥与 sudo 授权

集中公钥和 sudo 可以通过 SSSD、LDAP 或企业代理下发。

```bash
# 测试 ssh-key 目录
sssd -i

# 查看 SSH 登录日志
journalctl -u sshd -n 200

# 查看 sudo 授权
sudo -l -U deploy
```

授权必须遵循最小权限：

- 按组而不是个人用户名分配机器角色。
- sudo 规则按主机、命令和组限制。
- 密钥轮换和失效时间可审计。
- 离职账号同时撤销目录、SSH 证书和 sudo 权限。
- 不把个人密钥长期保存到共享 root 文件。

---

## 七、故障排查

```bash
# 检查 DNS 和时间
getent hosts ldap.example.com
timedatectl status

# 检查域可达性
ldapsearch -x -H ldaps://ldap1.example.com -b dc=example,dc=com

# 查看认证日志
journalctl -t sshd -n 200
journalctl -t pam_sss -n 200

# 检查 SSSD 服务
systemctl status sssd
journalctl -u sssd -n 200
```

常见问题：

- DNS 不可解析或多个域名冲突。
- 时钟漂移导致 Kerberos 或证书认证失败。
- LDAP TLS 证书未受信。
- NSS 查询成功但 PAM 认证失败。
- SSSD 缓存过期或缓存不可刷新。
- sudo 或 SSH 公钥策略未下发。
