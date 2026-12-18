---
sidebar_position: 5
---

# 练习：Server-side Swift API

目标：使用 Vapor 或 Hummingbird 实现可测试、可部署的任务 API。

## API

```text
GET    /health
GET    /tasks
POST   /tasks
PATCH  /tasks/:id
DELETE /tasks/:id
```

## 模块结构

```text
App/
  HTTP/
  Services/
  Repositories/
  Models/
  Persistence/
Tests/
  HTTP/
  Services/
  Repositories/
```

## 功能要求

- 参数校验和统一错误响应。
- 连接池或嵌入式测试数据库。
- 并发安全缓存或 Repository。
- 请求日志关联 ID。
- 健康检查和就绪检查。
- 优雅关闭。

## 数据模型

```swift
struct TaskRequest: Content, Sendable {
    let title: String
    let isCompleted: Bool?
}

struct TaskResponse: Content, Sendable {
    let id: UUID
    let title: String
    let isCompleted: Bool
}
```

请求模型不要直接当作数据库模型使用。

## 测试

- 正常创建、查询和更新。
- 空标题和长度越界。
- 不存在资源。
- 幂等重复请求。
- 数据库失败和事务回滚。
- 并发读写。

## 部署

- 固定 Swift 和 Linux 版本。
- multi-stage Docker 构建。
- 非 root 用户运行。
- 环境 Secret 注入。
- 数据库迁移和回滚。
- 健康检查、日志和指标。

## 验收清单

- [ ] 所有接口有成功、失败和边界测试。
- [ ] HTTP、业务和持久化边界清晰。
- [ ] 数据库迁移可重复执行。
- [ ] 日志和响应不泄露密钥或内部异常。
- [ ] Docker 镜像可启动并通过健康检查。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
