---
title: Linux 证书与 PKI 管理
hide_title: true
sidebar_label: 证书与 PKI 管理
sidebar_position: 12
---

## Linux 证书与 PKI 管理

证书管理包括私钥保护、证书签发、信任链、主机名校验、有效期、轮换和撤销。配置正确的 TLS 参数比简单启用 HTTPS 更重要。

---

## 一、证书体系

```mermaid
flowchart LR
    A[根 CA 或企业 CA] --> B[中间 CA]
    B --> C[服务端叶证书]
    C --> D[私钥和证书链]
    D --> E[服务配置]
    E --> F[客户端信任与主机名校验]
```

核心概念：

- 私钥：证明身份，必须保密。
- 公钥：包含在证书中，可公开。
- CSR：包含公钥和主题信息的签名申请。
- 叶证书：用于服务或客户端身份。
- 中间证书：连接叶证书与根 CA。
- 根 CA：受信锚点。
- CRL/OCSP：撤销状态查询机制。

---

## 二、生成和查看证书

```bash
# 生成 Ed25519 私钥
openssl genpkey -algorithm Ed25519 -out /etc/pki/tls/private/server.key

# 查看私钥摘要
openssl pkey -in /etc/pki/tls/private/server.key -pubout

# 查看证书
openssl x509 -in server.crt -noout -subject -issuer -dates -serial

# 查看完整证书链和 SAN
openssl x509 -in server.crt -noout -text |
  grep -A2 -E 'Subject Alternative Name|Subject:|Issuer:'

# 验证证书和私钥是否匹配
openssl x509 -noout -modulus -in server.crt |
  openssl sha256
openssl rsa -noout -modulus -in server.key |
  openssl sha256
```

私钥文件应使用 `0600` 权限，并由运行用户或受控 secret 系统读取。

---

## 三、使用 OpenSSL 签发内部证书

生成 CSR：

```bash
openssl req -new -key /etc/pki/tls/private/server.key \
  -out server.csr \
  -subj "/CN=app.example.com/O=Example"
```

临时测试 CA 只适合实验环境：

```bash
openssl req -x509 -new -nodes \
  -key test-ca.key -sha256 -days 365 \
  -out test-ca.crt \
  -subj "/CN=Example Test CA"
```

生产证书应由受控内部或公共 CA 签发，并记录颁发人、使用者、序列号、用途和有效期。

---

## 四、TLS 客户端验证

```bash
# 验证主机名和证书链
openssl s_client -connect app.example.com:443 -servername app.example.com \
  -verify_return_error

# 使用系统信任库
openssl s_client -connect app.example.com:443 -CApath /etc/ssl/certs

# 使用自定义信任文件
openssl s_client -connect app.example.com:443 \
  -CAfile /etc/pki/ca-trust/source/anchors/internal-ca.crt

# curl 验证证书
curl --fail --show-error --cacert internal-ca.crt \
  https://app.example.com
```

主机名必须出现在 SAN 中。不要在生产中通过 `--insecure` 或关闭主机名校验绕过证书错误。

---

## 五、系统信任库

Debian/Ubuntu：

```bash
sudo cp internal-ca.crt /usr/local/share/ca-certificates/
sudo update-ca-certificates
```

RHEL/Rocky/Alma：

```bash
sudo cp internal-ca.crt /etc/pki/ca-trust/source/anchors/
sudo update-ca-trust
```

查看信任结果：

```bash
openssl verify -CAfile /etc/ssl/certs/ca-certificates.crt server.crt
```

容器和应用可能使用独立信任库，修改宿主机信任不会自动影响 Java、Python、Nginx 或容器镜像。

---

## 六、证书链与服务配置

Nginx 通常将叶证书和中间证书合并为完整 chain：

```nginx
server {
    listen 443 ssl;
    server_name app.example.com;

    ssl_certificate /etc/pki/tls/certs/app-fullchain.crt;
    ssl_certificate_key /etc/pki/tls/private/app.key;
    ssl_protocols TLSv1.2 TLSv1.3;
}
```

```bash
sudo nginx -t
sudo systemctl reload nginx
```

不要把根 CA 私钥放在应用主机或 Web 容器中。叶证书应包含正确 SAN、中间链和足够有效期。

---

## 七、轮换与撤销

证书轮换流程：

```mermaid
flowchart TD
    A[监控到期和发放记录] --> B[提前生成新 CSR 和私钥]
    B --> C[CA 签发新证书]
    C --> D[验证链、SAN 和私钥]
    D --> E[预发布或灰度部署]
    E --> F[监控握手和错误]
    F --> G{验证通过?}
    G -- 是 --> H[保留旧证书作为回滚期]
    G -- 否 --> I[回滚并修复]
```

撤销场景：

- 私钥泄漏或主机失控。
- 证书用途或主机名发生变化。
- 员工或设备离线。
- CA 发现错误签发。

撤销后应更新 CRL/OCSP、密钥轮换、应用部署和审计记录。只删除证书文件不能撤销已签发证书。

---

## 八、到期与故障排查

```bash
# 检查远程证书剩余天数
echo | openssl s_client -connect app.example.com:443 2>/dev/null |
  openssl x509 -noout -enddate

# 检查本地证书剩余天数
openssl x509 -checkend 2592000 -noout -in server.crt

# 检查证书链
openssl s_client -showcerts -connect app.example.com:443

# 查看 TLS 协议握手
openssl s_client -tls1_3 -connect app.example.com:443
```

常见问题：

- 证书过期或尚未生效。
- SAN 不包含访问域名。
- 缺少中间证书。
- 系统或应用使用独立信任库。
- 私钥与证书不匹配。
- TLS1.2/1.3 协议或密码套件不兼容。
- 被轮换证书后负载均衡或缓存仍提供旧链。
