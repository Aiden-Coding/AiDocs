---
id: application-deployment
title: Kubernetes 应用部署与发布
sidebar_position: 6
---

# Kubernetes 应用部署与发布

本指南以 Deployment 和 ClusterIP Service 为例，演示镜像准备、部署、验证、升级、回滚和清理。正式部署前先确认 `kubectl` 当前 Context 指向目标集群。

## 准备容器镜像

Kubernetes 节点需要从镜像仓库拉取应用镜像。先构建镜像并推送到集群节点可访问的 Registry：

```bash
docker build -t registry.example.com/team/web:1.0.0 .
docker push registry.example.com/team/web:1.0.0
```

将示例镜像地址替换为自己的镜像仓库和版本。生产环境优先使用不可变版本或镜像摘要，不要依赖 `latest`。

私有 Registry 需配置 `imagePullSecret`，并仅向所需 Namespace 授予读取权限。

## 编写资源清单

以下清单创建独立 Namespace、两个应用副本和一个内部 Service。将镜像地址替换为实际推送的镜像，并确保应用监听 8080 且提供对应健康检查路径。

```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: demo
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
  namespace: demo
spec:
  replicas: 2
  selector:
    matchLabels:
      app: web
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxUnavailable: 0
      maxSurge: 1
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
        - name: web
          image: registry.example.com/team/web:1.0.0
          ports:
            - name: http
              containerPort: 8080
          resources:
            requests:
              cpu: 100m
              memory: 128Mi
            limits:
              cpu: 500m
              memory: 512Mi
          startupProbe:
            httpGet:
              path: /health/startup
              port: http
            periodSeconds: 5
            failureThreshold: 30
          readinessProbe:
            httpGet:
              path: /health/ready
              port: http
            periodSeconds: 5
          livenessProbe:
            httpGet:
              path: /health/live
              port: http
            periodSeconds: 10
---
apiVersion: v1
kind: Service
metadata:
  name: web
  namespace: demo
spec:
  type: ClusterIP
  selector:
    app: web
  ports:
    - name: http
      port: 80
      targetPort: http
```

应用若没有独立的启动探针路径，可调整探针配置；探针 URL 必须与应用实际实现一致。

## 预览并部署

保存清单为 `web.yaml` 后，先检查资源是否合法，再部署：

```bash
kubectl config current-context
kubectl apply --dry-run=server -f web.yaml
kubectl diff -f web.yaml
kubectl apply -f web.yaml
```

等待发布完成并检查副本、Pod、事件和 Service 后端：

```bash
kubectl rollout status deployment/web -n demo
kubectl get deployment,pods,service -n demo -o wide
kubectl describe deployment web -n demo
kubectl get endpointslices -n demo
```

若 Pod 无法启动，检查 `kubectl describe pod` 事件和容器日志，重点排查镜像拉取、资源调度、探针、配置和卷挂载。

## 访问应用

ClusterIP 只在集群内部可访问。可临时通过端口转发在本机验证：

```bash
kubectl port-forward -n demo service/web 8080:80
```

然后访问 `http://localhost:8080`。生产对外服务通常使用 Ingress 或 Gateway API，并配置 DNS、TLS、访问控制和负载均衡；集群还需安装对应 Controller。

## 发布新版本与回滚

更新清单中的镜像版本后重新应用：

```bash
kubectl apply -f web.yaml
kubectl rollout status deployment/web -n demo
kubectl rollout history deployment/web -n demo
```

发布失败时回滚到上一版：

```bash
kubectl rollout undo deployment/web -n demo
kubectl rollout status deployment/web -n demo
```

只有在 Deployment 保留了相应修订历史时才能回滚。数据库 Schema 变更应采用向前兼容策略，不能假设应用回滚会自动恢复数据。

## 清理资源

```bash
kubectl delete -f web.yaml
```

删除 Namespace 会删除其中所有命名空间资源；清理前确认没有需要保留的工作负载或数据。
