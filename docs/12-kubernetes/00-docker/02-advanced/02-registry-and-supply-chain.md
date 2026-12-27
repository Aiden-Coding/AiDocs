---
title: 镜像仓库与供应链
sidebar_position: 2
---

# 镜像仓库与供应链

Registry 不只是存储服务，也是镜像来源、鉴权、签名、漏洞和部署策略的边界。

## 基本流程

```bash
docker login registry.example.com
docker tag app:1.0 registry.example.com/team/app:1.0.0
docker push registry.example.com/team/app:1.0.0
docker pull registry.example.com/team/app:1.0.0
docker logout registry.example.com
```

生产发布应使用受控账号、短期令牌和最小权限。不要把个人账号密码写入 CI 配置。

## 不可变发布

```bash
docker buildx imagetools inspect registry.example.com/team/app:1.0.0
docker buildx imagetools inspect \
  registry.example.com/team/app:1.0.0 \
  --format '{{json .Manifest}}'
```

部署中应保存：

- 镜像仓库和 tag。
- manifest digest。
- 构建来源提交 SHA。
- 构建时间和构建者身份。
- 基础镜像 digest。
- SBOM 和漏洞扫描结果。

## 镜像签名

签名能证明镜像由受信发布流程签出。策略应同时校验签名主体、仓库、digest 和有效期。

常见平台可使用 Cosign、Notary 或云厂商原生签名。签名验证应在 Registry、部署平台或准入控制中执行。

## SBOM 与扫描

```bash
docker sbom registry.example.com/team/app:1.0.0
docker scout quickview registry.example.com/team/app:1.0.0
```

扫描器负责发现已知依赖和层问题，不能证明运行时安全。高风险项应结合可达性、运行权限、暴露面和环境风险处置。

## 供应链保护

- 固定基础镜像 digest。
- 锁定包管理器依赖。
- 禁止外部构建脚本使用不可信 token。
- 保留构建日志和 provenance。
- 使用镜像保留、垃圾回收和不可变标签策略。
- 阻止未知来源或未签名镜像进入生产。
