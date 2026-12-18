---
sidebar_position: 15
---

# Server-side Swift 基础

Swift 可用于 API、微服务、CLI 和云原生工具。常见框架包括 Vapor 和 Hummingbird。

## 1. 工具链与部署

```bash
swift --version
swift package init --type executable
swift run
swift test
```

Linux 部署应固定 Swift 版本和操作系统镜像，不应假设 macOS 构建产物可直接复制到服务器。

## 2. Vapor 路由示例

```swift
import Vapor

func routes(_ app: Application) throws {
    app.get("health") { _ -> HTTPStatus in
        .ok
    }

    app.get("users", ":id") { request async throws -> User in
        guard let id = request.parameters.get("id"),
              let value = Int(id) else {
            throw Abort(.badRequest)
        }
        return User(id: value, name: "Alice")
    }
}

struct User: Content, Sendable {
    let id: Int
    let name: String
}
```

路由应只负责协议和参数，业务逻辑分入 Handler、Service 和 Repository。

## 3. 分层

```text
HTTP -> Handler -> Service -> Repository -> Database
```

每层只依赖必要协议：

- Handler：解析请求和编码响应。
- Service：业务规则、幂等和事务编排。
- Repository：持久化和第三方接口。
- Database：连接池和数据存储。

不要把数据库类型泄露到 HTTP 响应模型。

## 4. 数据库与连接池

请求应复用连接池，不应为每个请求创建独立数据库连接：

```text
Handler -> Service -> Pool Checkout -> Transaction -> Pool Return
```

事务应覆盖原子业务状态变化，并与幂等键、超时和重试一起设计。

## 5. 并发与 Sendable

Swift 6 服务端应避免共享可变全局状态：

- 共享缓存使用 actor 或线程安全容器。
- 后台任务使用结构化生命周期。
- 日志和指标实现明确线程安全。
- Repository 和 Service 使用依赖注入。

## 6. 错误响应

```json
{
  "code": "VALIDATION_ERROR",
  "message": "invalid request",
  "requestId": "..."
}
```

不要向客户端暴露数据库异常、内部路径、令牌或堆栈。

## 7. 部署

生产部署至少包含：

- 固定 multi-stage Docker 基线。
- 非 root 用户运行。
- 健康检查和就绪检查。
- Secret 注入和脱敏日志。
- 优雅关闭。
- 数据库迁移与回滚。

## 完成标准

- API 有健康检查、参数校验和统一错误。
- 请求响应模型与持久化模型分离。
- 数据库连接池和迁移可运行。
- Docker 构建、测试和优雅关闭可自动执行。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
