---
id: config-health
title: 配置、密钥与健康检查
sidebar_position: 4
---

# 配置、密钥与健康检查

应用配置应与镜像和运行环境解耦。Kubernetes 使用 ConfigMap 管理非敏感配置，使用 Secret 管理敏感信息，并通过探针描述应用健康状态。

## ConfigMap

ConfigMap 可以通过环境变量或 Volume 注入容器：

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: demo-config
data:
  APP_MODE: production
  LOG_LEVEL: info
```

```yaml
spec:
  containers:
    - name: app
      envFrom:
        - configMapRef:
            name: demo-config
      volumeMounts:
        - name: config
          mountPath: /etc/demo
          readOnly: true
  volumes:
    - name: config
      configMap:
        name: demo-config
```

环境变量通常只在容器启动时读取。Volume 中的 ConfigMap 支持自动更新，但应用仍需监听文件变化或重启 Pod。

## Secret

Secret 不应提交到 Git 明文。创建示例：

```bash
kubectl create secret generic db-secret \
  --from-literal=username=demo \
  --from-literal=password='change-me'
```

生产环境应结合外部密钥管理系统、加密存储和最小权限。不要把 Secret 当作不可逆加密存储。

```yaml
env:
  - name: DB_PASSWORD
    valueFrom:
      secretKeyRef:
        name: db-secret
        key: password
```

## 三类探针

- `startupProbe`：确认慢启动应用是否完成初始化。
- `livenessProbe`：确认进程是否需要重启。
- `readinessProbe`：确认 Pod 是否允许接收流量。

```yaml
containers:
  - name: app
    image: example/app:1.0.0
    startupProbe:
      httpGet:
        path: /health/startup
        port: 8080
      failureThreshold: 30
      periodSeconds: 2
    livenessProbe:
      httpGet:
        path: /health/live
        port: 8080
      initialDelaySeconds: 10
      periodSeconds: 10
    readinessProbe:
      httpGet:
        path: /health/ready
        port: 8080
      periodSeconds: 5
```

探针不是所有健康问题的解决方案。存活探针失败会重启容器，阈值必须结合应用恢复时间配置，避免启动抖动或重启循环。

## 优雅终止

应用收到 `SIGTERM` 后应停止接收新请求、排空正在处理的请求并释放资源：

```yaml
spec:
  terminationGracePeriodSeconds: 30
  containers:
    - name: app
      lifecycle:
        preStop:
          exec:
            command: ["/bin/sh", "-c", "sleep 5"]
```

配合 Deployment 的滚动更新策略和服务就绪状态，可以减少更新过程中的连接中断。
