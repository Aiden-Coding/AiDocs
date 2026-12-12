---
id: security-rbac
title: 安全、RBAC 与网络策略
sidebar_position: 5
---

# K8s 安全体系

## RBAC (基于角色的访问控制)

RBAC 是 K8s 授权验证默认且最重要的手段。它定义了四个核心资源：

1. **Role**：在特定 Namespace 内定义一组操作权限（如针对 pods 的 get, list 操作）。
2. **ClusterRole**：定义集群级别的操作权限。
3. **RoleBinding**：将 Role 绑定到具体的用户、组或 ServiceAccount，使其在特定命名空间具有相应权限。
4. **ClusterRoleBinding**：将 ClusterRole 绑定生效于整个集群。

## Network Policy (网络策略)

默认情况下，K8s 集群中所有的 Pod 之间都是互通的。NetworkPolicy 允许通过标签选择器（Label Selectors）控制 Pod 的入站（Ingress）和出站（Egress）流量。

要使 NetworkPolicy 生效，所使用的 CNI 插件必须支持该功能（如 Calico 支持，基础版本的 Flannel 不支持）。

## Security Context (安全上下文)

定义了 Pod 或 Container 的特权与访问控制设置，例如：

- `runAsUser` / `runAsGroup`：指定以哪个系统用户/组的身份运行容器。
- `privileged`：容器能否开启特权模式（类似于宿主机的 root 权限）。
- `capabilities`：用于增加或删除容器可以获得的 Linux Capabilities（如禁止网络配置能力）。
- `readOnlyRootFilesystem`：使容器的根文件系统以只读方式挂载。

## 最小权限示例

应用通常应使用独立的 ServiceAccount，并禁用无关 API 权限：

```yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: web
---
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: web-reader
rules:
  - apiGroups: [""]
    resources: ["configmaps"]
    resourceNames: ["demo-config"]
    verbs: ["get", "watch"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: web-reader
subjects:
  - kind: ServiceAccount
    name: web
roleRef:
  kind: Role
  name: web-reader
  apiGroup: rbac.authorization.k8s.io
```

工作负载通过 `spec.serviceAccountName: web` 使用该身份。

## Pod Security

使用 Pod Security Admission 限制 Namespace 中 Pod 的安全等级：

- `privileged`：允许特权能力。
- `baseline`：阻止已知高风险配置。
- `restricted`：强制最小权限基线。

推荐至少在生产 Namespace 启用 `restricted` 模式，并通过明确的例外运行有审计要求的系统组件。

## 准入控制与供应链安全

准入控制器可以在资源持久化前校验或修改对象。常见策略包括：

- 禁止特权容器和主机命名空间。
- 强制只读根文件系统和非 root 用户。
- 限制允许的镜像仓库。
- 禁止 `latest` 或不可验证的镜像 Tag。
- 强制镜像签名和漏洞门禁。

镜像供应链安全还应覆盖：

- 镜像构建来源和构建日志。
- 镜像扫描与定期重建。
- 固定不可变 Tag 或镜像摘要。
- Registry 认证和轮换凭证。

## 密钥管理

Secret 默认是 Base64 编码，不是加密机制。生产集群应启用 etcd 静态加密、最小读取权限和密钥轮换。

优先使用外部密钥管理系统或 CSI Secret Store，将密钥同步到 Secret 或直接挂载到 Pod，避免将明文提交到 Git。
