---
id: cluster-operations
title: 集群升级、备份与节点维护
sidebar_position: 8
---

# 集群升级、备份与节点维护

集群运维应以可恢复性为目标，并在升级前验证组件兼容性。

## 升级前准备

- 逐小版本升级 Kubernetes，不跨越发行版不支持的版本范围。
- 检查节点操作系统、容器运行时、CNI、CSI、Ingress、Metrics 和 CRD 兼容性。
- 查询已弃用 API，并用 `kubectl-convert` 或配置检测工具更新清单。
- 备份 etcd 或平台提供的托管集群备份。
- 在测试或预生产集群完整演练升级。

## 控制平面与节点升级

托管集群应按照云平台流程升级控制平面和节点池。自建集群通常先升级控制平面，再逐节点升级 kubelet 和容器运行时。

### kubeadm 升级操作顺序

kubeadm 集群每次只升级一个 Kubernetes 次版本。下列命令展示操作顺序，`v1.xx.y` 必须替换为官方支持的目标补丁版本，并按操作系统包管理器更新对应组件。先在主控制平面将 kubeadm 更新到目标版本，再检查计划：

```bash
sudo kubeadm upgrade plan
```

在第一个控制平面节点应用控制平面升级：

```bash
sudo kubeadm upgrade apply v1.xx.y
```

在其他控制平面节点更新 kubeadm 软件包后：

```bash
sudo kubeadm upgrade node
```

每台控制平面节点和工作节点在更新 kubelet 前都应按官方步骤 Drain。以工作节点为例，Drain 后更新 kubeadm、kubelet 和 kubectl 软件包，再运行：

```bash
kubectl drain <node-name> --ignore-daemonsets
sudo kubeadm upgrade node
sudo systemctl daemon-reload
sudo systemctl restart kubelet
kubectl uncordon <node-name>
```

按目标版本官方步骤锁定/解锁软件包；控制平面节点和工作节点的 kubelet/kubectl 升级顺序略有不同，不能直接把工作节点示例照搬到控制平面。检查 CNI 是否需要单独升级。若 Drain 被 PDB 阻止，应先处理副本数或维护窗口，不要用强制删除绕过可用性保护。逐个节点完成升级后检查：

```bash
kubectl get nodes -o wide
kubectl get pods -A
kubectl get events -A --sort-by=.lastTimestamp
```

升级流程会随 Kubernetes 版本和发行版变化，完整步骤见 [kubeadm 升级官方指南](https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-upgrade/)。

节点维护流程：

```bash
kubectl cordon node-name
kubectl drain node-name --ignore-daemonsets --delete-emptydir-data
# 在节点完成维护后
kubectl uncordon node-name
```

不要在高峰期无计划执行 Drain。确认 PDB、工作负载副本数和剩余节点容量能够承接迁移。

## etcd 与资源备份

etcd 快照应包含集群配置和全部 Kubernetes 资源状态。使用外部密钥或云备份时应同时验证：

- 控制平面证书。
- etcd 快照。
- 持久卷数据。
- Helm Release 或 GitOps 源配置。
- Ingress、DNS 和负载均衡器配置。

恢复演练应验证应用数据一致性，而不仅是对象恢复成功。

### kubeadm 单控制平面 etcd 快照示例

以下示例适用于 kubeadm 默认的本地 etcd，假设控制平面主机上已安装与集群 etcd 版本兼容的 `etcdctl` 和 `etcdutl`，证书路径未变更。外部 etcd、托管集群和自定义证书路径需使用各自的备份方法。

```bash
sudo mkdir -p /var/backups/kubernetes
sudo env ETCDCTL_API=3 etcdctl \
  --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \
  --key=/etc/kubernetes/pki/etcd/healthcheck-client.key \
  snapshot save /var/backups/kubernetes/etcd-snapshot.db

sudo etcdutl snapshot status \
  /var/backups/kubernetes/etcd-snapshot.db \
  --write-out=table
```

快照成功后应加密并复制到控制平面之外的存储位置，限制读取权限，并定期演练校验和恢复。

### 恢复注意事项

恢复 etcd 会替换集群状态，不是普通回滚操作。恢复前必须停止所有 API Server 实例，再按同一拓扑恢复每个 etcd 成员，最后重启控制平面组件。单/多成员、etcd 版本和静态 Pod 配置不同，操作命令不能通用化；严格遵循 [etcd 备份与恢复官方指南](https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/)和集群发行版的恢复手册，并先在隔离环境演练。

## 证书与组件监控

- 监控证书到期时间并提前轮换。
- 监控 APIServer 延迟和错误率。
- 监控 etcd 磁盘延迟、数据库大小和 Leader 状态。
- 监控控制器和调度器工作队列与失败次数。
- 监控节点、磁盘、内存、PID 和网络资源压力。

## 容量规划

容量模型至少包含：

- 控制平面吞吐和 etcd 容量。
- 节点 CPU、内存和临时存储。
- Pod 密度与 DaemonSet 开销。
- Ingress、NAT 网关和 CNI 地址容量。
- PV、Snapshot 和存储 IOPS 配额。
- 峰值流量、升级和故障时的冗余度。
