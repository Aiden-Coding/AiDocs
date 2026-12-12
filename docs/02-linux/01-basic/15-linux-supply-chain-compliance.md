---
title: Linux 合规、SBOM 与软件供应链
hide_title: true
sidebar_label: 合规与软件供应链
sidebar_position: 14
---

## Linux 合规、SBOM 与软件供应链

Linux 合规不只检查配置，还要验证软件来源、包完整性、镜像内容、漏洞生命周期、审计证据和变更可追溯性。

---

## 一、供应链链路

```mermaid
flowchart LR
    A[源码与依赖] --> B[构建环境]
    B --> C[SBOM 与扫描]
    C --> D[包或镜像签名]
    D --> E[受控仓库]
    E --> F[Linux 主机或容器部署]
    F --> G[审计、验证与漏洞告警]
```

每个环节应记录：

- 构建来源和提交号。
- 依赖和包版本。
- 构建者、时间和环境。
- 签名者和证书。
- 漏洞、许可证和例外。
- 部署目标与验证结果。

---

## 二、软件包完整性

Debian/Ubuntu：

```bash
# 验证已安装包校验结果
debsums -s

# 验证仓库配置和包来源
apt-cache policy
apt-cache show nginx
```

RHEL 系：

```bash
# 验证已安装包
rpm -Va

# 查看软件包来源和签名
rpm -qi nginx
rpm -K nginx.rpm
```

包验证失败应区分配置文件改动、日志生成文件和真实二进制篡改。

---

## 三、仓库与镜像策略

受控仓库应具备：

- 启用发行版签名校验。
- 固定主要仓库和可信密钥。
- 禁止未知第三方包混入生产。
- 镜像分层、扫描和保留策略。
- 漏洞例外和修复期限。
- 构建产物与部署环境对应。

镜像示例：

```bash
# 固定镜像 digest
docker pull nginx@sha256:<digest>

# 查看镜像签名或 provenance
docker buildx imagetools inspect nginx@sha256:<digest>
```

实际签名工具取决于 Cosign、Sigstore、私有注册中心或平台策略，不能假设所有仓库都支持相同格式。

---

## 四、SBOM 与漏洞

```bash
# 常见 SBOM/vulnerability 工具示例
syft packages dir:/opt/app -o spdx-json
grype sbom:sbom.spdx.json
trivy fs /opt/app
```

SBOM 至少包含：

- 包名、版本和供应商。
- 直接和传递依赖。
- 文件或镜像位置。
- 校验和或 PURL。
- 生成工具和生成时间。

漏洞处置应区分：

- 是否可执行或可达。
- 镜像或主机是否实际暴露。
- 是否存在补丁、缓解或例外。
- 修复期限和负责人。

---

## 五、OpenSCAP 与基线合规

```bash
# 检查 OpenSCAP 是否可用
oscap --version

# 列出扫描配置文件
oscap info /usr/share/xml/scap/ssg-content/ssg-rhel10-ds.xml

# 执行基线扫描示例
sudo oscap xccdf eval \
  --profile pci-dss \
  --results /tmp/oscap-results.xml \
  --report /tmp/oscap-report.html \
  /usr/share/xml/scap/ssg-content/ssg-rhel10-ds.xml
```

配置文件和基线文件随发行版和版本变化；不要在其他发行版上直接使用 RHEL 10 内容文件。

---

## 六、文件完整性

```bash
# 查看 AIDE 状态
sudo aide --check

# 初始化数据库
sudo aide --init

# 更新数据库
sudo aide --update
```

完整性数据库应与目标系统、密钥和审计日志分离保存。首次初始化后应只由受控流程更新。

---

## 七、主机和容器持续审计

持续审计应覆盖：

- 包和内核版本漂移。
- 配置基线偏差。
- 暴露端口和特权服务。
- 审计日志完整性。
- 镜像和主机漏洞。
- 已撤销密钥和过期证书。
- 未授权模块、容器和启动项。

证据应保留：

- 扫描时间和基线版本。
- 主机、容器和镜像标识。
- 例外批准与到期时间。
- 修复版本、部署状态和验证结果。

---

## 八、故障与例外处理

发现供应链问题时：

1. 确认受影响主机、镜像和部署范围。
2. 隔离可写入或可执行的受影响实例。
3. 保留包、镜像、构建日志和签名证据。
4. 回退到已验证版本或停止发布。
5. 修复构建、仓库、密钥或配置根因。
6. 重新构建、签名、扫描和部署。
7. 更新 SBOM、审计证据和例外记录。

例外只能有限期存在，并设置负责人、补救措施、验证方式和到期告警。
