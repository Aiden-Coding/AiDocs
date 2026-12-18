---
sidebar_position: 9
---

# Swift 6 并发迁移

Swift 6 将数据竞争检查从可选质量提升为语言级编译约束。迁移重点不是消除所有警告，而是明确数据跨隔离域传递的所有权与线程边界。

## 1. strict concurrency 检查

可在包清单中启用：

```swift
// Package.swift
.target(
    name: "Core",
    swiftSettings: [
        .enableUpcomingFeature("StrictConcurrency")
    ]
)
```

应用目标可逐模块迁移：先采用 warning，再按模块切到 error。Swift 6 mode 会启用完整并发检查。

## 2. Sendable 与值所有权

不可变或线程安全的数据可声明 `Sendable`：

```swift
struct Profile: Sendable {
    let id: Int
    let name: String
}
```

引用类型必须证明自身线程安全：

```swift
final class Cache: @unchecked Sendable {
    private let lock = NSLock()
    private var values: [String: Data] = [:]

    func value(for key: String) -> Data? {
        lock.withLock { values[key] }
    }
}
```

`@unchecked Sendable` 会关闭编译器检查，必须由实现者证明锁、不可变或隔离机制足够安全。

## 3. Actor 隔离

```swift
actor AccountStore {
    private var balances: [String: Decimal] = [:]

    func balance(for id: String) -> Decimal {
        balances[id, default: 0]
    }

    func update(id: String, amount: Decimal) {
        balances[id, default: 0] += amount
    }
}
```

跨 actor 调用为异步：

```swift
let value = await store.balance(for: "A001")
```

不要为了绕过编译器在所有类型上标注 `@unchecked Sendable`，应先明确共享状态边界。

## 4. Task 与任务取消

```swift
func download(ids: [Int]) async throws -> [Data] {
    try await withThrowingTaskGroup(of: Data.self) { group in
        for id in ids {
            group.addTask {
                try Task.checkCancellation()
                return try await fetch(id: id)
            }
        }

        var result: [Data] = []
        for try await item in group {
            result.append(item)
        }
        return result
    }
}
```

取消是协作式：子任务应定期检查 `Task.isCancelled` 或调用抛出取消检查。取消不保证立即终止网络请求或长计算。

## 5. MainActor 与 UI 更新

```swift
@MainActor
final class ViewModel: ObservableObject {
    @Published private(set) var items: [Item] = []

    func load() async {
        do {
            let result = try await service.fetchItems()
            items = result
        } catch {
            // 处理错误
        }
    }
}
```

在 `.load()` 中，调用结束后的状态回写会因 actor 隔离安全地回到主执行域。框架生命周期和回调也应明确标注或隔离。

## 6. 常见迁移模式

### 跨隔离发送回调

```swift
func update(completion: @Sendable @escaping (Data) -> Void) {
    Task.detached {
        let data = await fetchDetachedData()
        completion(data)
    }
}
```

回调参数应为 `Sendable`，或由目标 actor 接管。

### 非 Actor 类迁移

1. 构造不可变数据结构并标记 `Sendable`。
2. 将共享可变状态移入 actor。
3. 将 UI 状态放入 `@MainActor`。
4. 明确记录仍需线程锁保护的第三方对象。
5. 最后处理剩余 `@unchecked Sendable` 和隔离例外。

:::warning 渐进迁移
不要为了让编译器通过而把函数改成 `@MainActor(unsafe)`、忽略编译器诊断或封装所有不安全共享为 `@unchecked Sendable`。迁移应先修复真实所有权问题，再收紧检查级别。
:::

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
