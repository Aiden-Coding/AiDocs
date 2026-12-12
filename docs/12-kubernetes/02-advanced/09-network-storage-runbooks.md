---
id: network-storage-runbooks
title: 网络与存储实操排障
sidebar_position: 9
---

# 网络与存储实操排障

网络和存储功能由集群插件实现。确认集群安装了 CNI 和 CSI 驱动后，再使用 Kubernetes API 资源进行配置；插件安装参数、版本和底层云资源应以对应厂商文档为准。

## 检查 CNI

一个集群只能有一套负责 Pod 网络的 CNI 数据面。按选定插件的官方安装说明安装与 Kubernetes 版本兼容的版本：

- [Cilium 安装文档](https://docs.cilium.io/en/stable/installation/)
- [Calico 安装文档](https://docs.tigera.io/calico/latest/getting-started/kubernetes/)

安装后检查节点、系统 Pod 和插件状态：

```bash
kubectl get nodes -o wide
kubectl get pods -n kube-system -o wide
kubectl get events -A --sort-by=.lastTimestamp
```

不要在已有生产集群中直接叠加另一套 CNI。迁移 CNI 属于集群级变更，应单独制定迁移和回滚方案。

## 排查 DNS 与 Service

从应用所在 Namespace 检查 Service、EndpointSlice 和 DNS：

```bash
kubectl get service,endpointslices -n <namespace>
kubectl get pods -n <namespace> -l app=<label> -o wide
kubectl run dns-check -n <namespace> --rm -it \
  --restart=Never --image=busybox:1.36 -- \
  nslookup kubernetes.default.svc.cluster.local
```

如果 Service 无后端，核对 Service selector 与 Pod labels 是否一致，以及 Pod 是否 Ready。若 DNS 失败，检查 CoreDNS Pod、Service 和事件：

```bash
kubectl get pods,service -n kube-system -l k8s-app=kube-dns
kubectl logs -n kube-system -l k8s-app=kube-dns --all-containers
kubectl get endpointslices -n kube-system
```

不同发行版可能使用不同的 CoreDNS 标签。可先运行 `kubectl get pods -n kube-system --show-labels` 找出实际标签。

## NetworkPolicy 排查

NetworkPolicy 仅在支持策略的 CNI 上生效。确认所选策略适用于目标 Namespace 和 Pod，并检查入站、出站规则是否同时允许通信：

```bash
kubectl get networkpolicy -A
kubectl describe networkpolicy -n <namespace> <policy-name>
kubectl get pods -n <namespace> --show-labels
```

排障时先验证同一 Namespace 内的 DNS 与 Service，再检查 Namespace selector、Pod selector、端口和协议。避免通过添加全放行策略来长期绕过生产网络隔离。

## 检查 CSI 与 StorageClass

```bash
kubectl get csidrivers
kubectl get storageclass
kubectl get pv,pvc -A
kubectl describe pvc -n <namespace> <claim-name>
kubectl get events -n <namespace> --sort-by=.lastTimestamp
```

CSI 驱动和 StorageClass 通常由云平台或存储厂商提供。安装 CSI 驱动、创建存储类和配置快照控制器时，必须使用与后端存储匹配的官方步骤。

## PVC 与 Pod 示例

下面示例使用集群默认 StorageClass。若集群没有默认 StorageClass，应填写该 CSI 驱动提供的实际类名：

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: app-data
  namespace: demo
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 5Gi
```

Pod 通过 PVC 挂载卷：

```yaml
spec:
  containers:
    - name: app
      image: example/app:1.0.0
      volumeMounts:
        - name: data
          mountPath: /var/lib/app
  volumes:
    - name: data
      persistentVolumeClaim:
        claimName: app-data
```

`ReadWriteOnce` 表示卷可由单个节点读写，不等于只能被一个 Pod 使用。具体并发挂载行为还取决于存储驱动和访问拓扑。生产应用应按实际需求验证访问模式、扩容、故障切换和性能。

## 故障速查

| 状态或事件 | 优先检查 |
| --- | --- |
| PVC `Pending` | StorageClass 是否存在、Provisioner 是否运行、配额和存储容量 |
| `FailedAttachVolume` | 云磁盘区域/节点限制、CSI Controller 日志和云侧挂载权限 |
| `FailedMount` | CSI Node 插件、节点日志、卷格式和文件系统权限 |
| Pod 间无法访问 | CNI Agent、NetworkPolicy、Service selector 和 EndpointSlice |
| Service 无后端 | selector、Pod labels、Pod Ready 状态 |
| 域名无法解析 | CoreDNS 状态、DNS Service、NetworkPolicy 和上游转发配置 |

快照和恢复由 CSI Snapshot Controller、驱动和后端共同实现。只有确认目标集群安装了匹配的快照 CRD、Controller 和 CSI 插件后，才可按厂商流程创建 `VolumeSnapshot` 并演练恢复；PV 的 `Retain` 策略也不能替代备份。
