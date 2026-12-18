---
title: Task取消、TaskLocal与分布式Actor
sidebar_position: 13
---

# Task取消、TaskLocal与分布式Actor

本章补充现代并发中的取消传播、上下文传递和跨进程隔离。

## 取消传播

```swift
func fetchData() async throws -> Data {
    try Task.checkCancellation()
    guard let url = URL(string: "https://example.com/data") else {
        throw URLError(.badURL)
    }
    let (data, response) = try await URLSession.shared.data(from: url)
    try Task.checkCancellation()
    guard (response as? HTTPURLResponse)?.statusCode == 200 else {
        throw URLError(.badServerResponse)
    }
    return data
}
```

每个异步 API 都应响应取消：

- 检查 `Task.isCancelled` 或调用 `Task.checkCancellation()`。
- 将取消映射为业务可识别的状态。
- 清理取消时的资源和任务句柄。
- 不忽略子任务取消的聚合结果。

## TaskLocal

`@TaskLocal` 可以把请求上下文沿结构化并发传播，而不污染函数参数。

```swift
enum RequestContext {
    @TaskLocal static var traceID: String?
}

func process() async {
    await RequestContext.$traceID.withValue(UUID().uuidString) {
        await fetchAndLog()
    }
}
```

日志追踪、租户上下文、测试配置适合 TaskLocal；业务持久状态不应放入隐藏全局上下文。

## 分布式 Actor

分布式 Actor 为跨进程调用提供类型安全边界。实现必须提供具体传输层，并确保跨边界参数遵循序列化和 Sendable 约束。

```swift
distributed actor AccountService {
    distributed func balance(for id: String) async throws -> Decimal {
        0
    }
}
```

分布式调用通常比普通 actor 调用增加网络失败、超时、重试和幂等性问题。先定义传输、编解码和失败语义，再实现业务调用。

## 隔离边界

- UI 更新使用 `@MainActor`。
- 共享可变状态优先使用 actor。
- 不可变值类型优先遵循 `Sendable`。
- 可取消长任务使用结构化并发和作用域。
- 不跨隔离传递未验证的可变引用。

## 完成标准

- 能在网络、文件和算法任务中传播取消。
- 能解释取消为何不是线程中断。
- 能使用 TaskLocal传递短生命周期上下文。
- 能识别分布式 actor 的序列化、重试和幂等要求。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
