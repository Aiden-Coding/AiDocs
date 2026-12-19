---
sidebar_position: 3
---

# GCD、锁与现代并发互操作

虽然 Swift 6 推荐使用 `async/await` 与 `Actor`，但在存量 iOS 工程、系统框架回调以及底层高性能组件中，GCD（Grand Central Dispatch）、`OperationQueue` 与传统锁机制依然随处可见。

## 1. GCD 核心概念与队列模型

### 1.1 任务执行方式与队列类型

| 维度 | 串行队列（Serial） | 并发队列（Concurrent） |
| --- | --- | --- |
| 同步派发（`sync`） | 阻塞当前线程，按顺序在当前线程执行 | 阻塞当前线程，在当前线程执行（不新开线程） |
| 异步派发（`async`） | 不阻塞当前线程，通常开 1 个线程顺序执行 | 不阻塞当前线程，系统按需调度多线程并发执行 |

### 1.2 经典死锁场景分析

`sync` 会等待提交的闭包执行完毕；若当前线程正在**同一个串行队列**上运行，再次向该队列 `sync` 提交任务就会造成相互等待的死锁。

```swift
// 错误示例：在主线程同步派发到主队列，必然死锁
DispatchQueue.main.sync {
    print("永远不会执行")
}

// 错误示例：在自定义串行队列内部 sync 到同一队列
let serialQueue = DispatchQueue(label: "com.example.serial")
serialQueue.async {
    serialQueue.sync {
        print("死锁")
    }
}
```

### 1.3 常用同步与编排工具

- **`DispatchGroup`**：等待多个异步任务全部完成后统一回调 `notify(queue:)`，成对调用 `enter()` / `leave()`。
- **`DispatchWorkItem`**：支持任务取消（`cancel()`）、依赖通知与 QoS 优先级设置。
- **`DispatchSemaphore`**：信号量，用于限制最大并发数。**避免在主线程或 Swift Concurrency 协作线程池中调用 `semaphore.wait()`**，否则极易造成线程饥饿甚至死锁。
- **Barrier 栅栏（读写锁）**：在自定义并发队列上使用 `queue.async(flags: .barrier)` 实现“多读单写”，注意不要对全局并发队列（`DispatchQueue.global()`）使用 `.barrier`，因为栅栏对全局队列无效。

```swift
final class ThreadSafeDictionary<Key: Hashable, Value> {
    private var storage: [Key: Value] = [:]
    private let queue = DispatchQueue(label: "com.example.dict", attributes: .concurrent)

    func value(for key: Key) -> Value? {
        queue.sync { storage[key] }
    }

    func setValue(_ value: Value?, for key: Key) {
        queue.async(flags: .barrier) {
            self.storage[key] = value
        }
    }
}
```

## 2. OperationQueue

`OperationQueue` 是在 GCD 之上的面向对象封装，适合需要**任务依赖、取消、暂停/恢复、最大并发数控制**的复杂任务流（例如图片下载队列或离线同步管线）。

- `maxConcurrentOperationCount = 1` 等价于串行队列。
- `operationB.addDependency(operationA)` 可显式声明执行先后顺序。
- 取消仅将 `isCancelled` 置为 `true`，自定义 `Operation` 内部需定期检查并提前返回。

## 3. 常用锁机制对比

| 锁类型 | 特点 | 适用场景 | 注意事项 |
| --- | --- | --- | --- |
| `os_unfair_lock` | 互斥锁，低开销，解决优先级反转 | 高频短耗时临界区保护 | 不可重入；Swift 中建议配合 `OSAllocatedUnfairLock`（iOS 16+）避免值拷贝问题 |
| `NSLock` / `NSRecursiveLock` | 面向对象封装，易用 | 普通临界区 / 递归场景 | 开销略高于 `os_unfair_lock` |
| `pthread_mutex` | POSIX 底层互斥锁 | 跨平台或需递归/条件变量控制 | C API 较繁琐 |
| `@synchronized`（OC） | 语法简洁，自动处理异常 | 仅 OC 旧代码 | 性能较差，Swift 不可用 |
| `DispatchQueue` + `.barrier` | 易于实现读写分离 | 读多写少的缓存结构 | 高频小操作可能有队列切换开销 |

:::tip Swift 中推荐的锁写法
在 iOS 16+ 与 Swift 5.9+ 环境中，若必须使用锁而非 `actor`，优先使用 `OSAllocatedUnfairLock` 或 Swift 6 提供的 `Synchronization.Mutex`，避免裸用 `os_unfair_lock` 结构体因值语义复制导致锁失效。
:::

## 4. GCD 与 Swift Concurrency 互操作

将旧的回调式 GCD / 网络 API 桥接到 `async/await`，可使用 `withCheckedContinuation` 或 `withCheckedThrowingContinuation`。**必须保证 continuation 在所有代码路径上恰好被 `resume` 一次**，多调崩溃、漏调内存泄漏。

```swift
func fetchLegacyData() async throws -> Data {
    try await withCheckedThrowingContinuation { continuation in
        legacyFetch { result in
            switch result {
            case .success(let data):
                continuation.resume(returning: data)
            case .failure(let error):
                continuation.resume(throwing: error)
            }
        }
    }
}
```

### 协作线程池避坑原则

- 不要在 `async` 函数中使用 `DispatchSemaphore.wait()`、`sleep()` 或阻塞型锁长时间占用线程，因为 Swift Concurrency 的协作线程池线程数量通常等于 CPU 核心数。
- 涉及文件重 IO 或 CPU 密集型同步工作时，可隔离到独立的非协作队列再通过 `continuation` 回传结果。

## 完成自查

- 能准确判断哪些 `sync`/`async` 组合会发生死锁。
- 能解释为什么不能对 `DispatchQueue.global()` 使用 `.barrier`。
- 能对比 `os_unfair_lock`、`NSLock`、`OSAllocatedUnfairLock` 与 `actor` 的适用场景。
- 能使用 `withCheckedThrowingContinuation` 安全封装旧回调接口。
