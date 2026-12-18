---
sidebar_position: 10
---

# 内存安全与数据竞争调试

Swift 的内存安全分为 ARC 生命周期、线程数据隔离和 Unsafe 操作边界。本章提供定位方法，而不是只列调试工具。

## 1. 内存泄漏定位

常见强引用环：

```swift
final class Worker {
    var completion: (() -> Void)?

    func start() {
        completion = { [weak self] in
            self?.finish()
        }
    }

    deinit {
        print("worker released")
    }
}
```

定位顺序：

1. 从持有者使用 Debug Memory Graph。
2. 查看对象到持有者的回引用。
3. 找到闭包、delegate、通知和缓存中的强引用。
4. 只在语义允许时使用 weak/unowned。
5. 确认 `deinit` 是否实际触发。

## 2. weak 与 unowned

- weak：对象可能先释放，引用变为 nil。
- unowned：对象承诺生命周期更长或同时释放，失效后可能触发异常。
- weak 常用于可选、视图和回调持有者。
- unowned 常用于生命周期严格配对且不应为可选的父子关系。

## 3. GCD 数据竞争

共享可变状态不能只靠串行队列意图保证线程安全：

```swift
actor Counter {
    private var value = 0

    func increment() {
        value += 1
    }

    func current() -> Int {
        value
    }
}
```

把共享状态放进 actor 是显式隔离；保留锁时应说明锁保护范围和锁序。

## 4. Thread Sanitizer

为 Scheme 启用 Thread Sanitizer 后运行并发测试。数据竞争报告应记录：

- 两次访问位置。
- 创建共享对象的位置。
- 线程或 actor 隔离边界。
- 修复后的重新运行结果。

不要把 TSan 作为 CI 唯一保障；它只能发现运行到的竞争。

## 5. Memory Graph 与 Leaks

在 Xcode Memory Graph 中搜索：

- 未释放的 ViewController。
- 未取消的 Task。
- 重复注册的 Notification。
- 被闭包捕获的单例。
- 保持高峰的缓存。

Leaks 和 Allocations 应配合真实操作场景：

1. 初始化对象。
2. 进入和退出页面。
3. 执行重复刷新。
4. 检查对象计数是否回落。

## 6. Swift 6 数据竞争迁移

迁移顺序：

1. 划分数据所有权。
2. 为不可变数据添加 Sendable。
3. 将共享可变状态移入 actor。
4. 将 UI 回写隔离到 `@MainActor`。
5. 使用锁封装第三方可变类。
6. 最后审核 `@unchecked Sendable`。

如果必须使用锁：

```swift
final class SafeCache: @unchecked Sendable {
    private let lock = NSLock()
    private var storage: [String: Data] = [:]

    func get(_ key: String) -> Data? {
        lock.withLock { storage[key] }
    }

    func set(_ key: String, value: Data) {
        lock.withLock { storage[key] = value }
    }
}
```

## 完成标准

- 修复一个闭包强引用环。
- 修复一个共享可变状态并跑过并发测试。
- 在 Memory Graph 中确认一个对象已释放。
- 在迁移记录中解释每个 `@unchecked Sendable` 的安全证明。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
