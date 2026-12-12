---
id: deployment-delivery
title: Helm、Kustomize 与 GitOps
sidebar_position: 7
---

# Helm、Kustomize 与 GitOps

Kubernetes 发布应使用可版本化、可审计、可回滚的声明式交付方式。

## Helm

Helm 使用 Chart 管理资源模板和配置：

```text
mychart/
├── Chart.yaml
├── values.yaml
├── templates/
└── charts/
```

常用命令：

```bash
helm upgrade --install web ./mychart \
  --namespace prod \
  --create-namespace \
  --values values-prod.yaml

helm history web -n prod
helm rollback web 2 -n prod
```

生产环境应固定 Chart 版本、镜像版本和仓库来源。不要把生产密钥明文写入 `values.yaml`。

## Kustomize

Kustomize 使用基础配置和 Overlay 管理环境差异：

```text
base/
  kustomization.yaml
  deployment.yaml
overlays/
  dev/kustomization.yaml
  prod/kustomization.yaml
```

预览最终清单：

```bash
kubectl kustomize overlays/prod
kubectl apply -k overlays/prod
```

## GitOps

GitOps 将 Git 仓库作为期望状态来源：

1. 开发者提交或合并应用清单。
2. ArgoCD、Flux 等控制器读取仓库。
3. 控制器将集群状态调和到目标配置。
4. Drift 被检测并修复或告警。

应用配置和基础设施配置应分仓或分目录管理，并根据环境设置审批和密钥策略。

## 发布策略

- `RollingUpdate`：默认策略，逐步替换旧副本。
- `Recreate`：先删除再创建，适用于不允许双版本运行的场景。
- 蓝绿发布：同时运行两套版本并切换入口。
- 金丝雀发布：先向少量流量或少量实例发布。

发布前应验证镜像可拉取、探针就绪、资源配额、PDB 和回滚条件。
