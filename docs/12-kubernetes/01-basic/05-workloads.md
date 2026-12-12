---
id: workloads
title: 常用工作负载与资源对象
sidebar_position: 5
---

# 常用工作负载与资源对象

控制器负责持续将实际状态调整到期望状态。选择工作负载时，应先确认应用是无状态、有状态、节点守护还是一次性任务。

## Deployment

Deployment 管理无状态应用副本，支持滚动更新、回滚和副本数扩缩。

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 3
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
        - name: web
          image: nginx:1.27
          ports:
            - containerPort: 80
```

滚动更新参数可以控制发布速度：

```yaml
strategy:
  type: RollingUpdate
  rollingUpdate:
    maxUnavailable: 1
    maxSurge: 1
```

## StatefulSet

StatefulSet 用于数据库、消息队列等有状态应用。它提供稳定 Pod 名称、稳定存储和按序部署能力。

- Pod 名称形如 `db-0`、`db-1`、`db-2`。
- 每个 Pod 可以通过 `volumeClaimTemplates` 获得独立 PVC。
- 配合 Headless Service 提供稳定 DNS。
- 使用有序更新时，默认按编号顺序逐个升级。

## DaemonSet

DaemonSet 确保匹配节点上运行一个 Pod 副本，常用于节点日志采集、节点监控和 CNI、存储或安全 Agent。

节点加入或标签变化时，DaemonSet 会自动创建或删除对应 Pod。

## Job

Job 确保指定数量的任务成功完成：

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: db-migrate
spec:
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: migrate
          image: example/migrate:1.0.0
  backoffLimit: 3
  ttlSecondsAfterFinished: 3600
```

## CronJob

CronJob 按计划创建 Job。生产配置应考虑并发策略、执行超时和历史记录：

```yaml
apiVersion: batch/v1
kind: CronJob
metadata:
  name: cleanup
spec:
  schedule: "0 2 * * *"
  concurrencyPolicy: Forbid
  successfulJobsHistoryLimit: 3
  failedJobsHistoryLimit: 3
  jobTemplate:
    spec:
      template:
        spec:
          restartPolicy: Never
          containers:
            - name: cleanup
              image: example/cleanup:1.0.0
```

## 选择指南

| 场景 | 推荐工作负载 |
| --- | --- |
| 无状态 Web/API | Deployment |
| 有稳定存储或网络标识的应用 | StatefulSet |
| 每个节点运行一个守护进程 | DaemonSet |
| 一次性数据迁移或批处理 | Job |
| 周期性任务 | CronJob |
