---
sidebar_position: 3
---

# 练习：Swift Testing 与 Instruments

目标：用自动测试和系统诊断定位性能、内存和并发问题。

## 测试任务

为网络与持久化模块增加：

- 正常解码和缺失字段。
- HTTP 4xx/5xx。
- 模型转换和分页。
- actor 并发访问。
- 任务取消和超时。

```swift
import Testing

@Test("网络失败保留缓存")
func networkFailureKeepsCache() async throws {
    let cache = InMemoryArticleCache()
    let repository = ArticleRepository(
        network: FailingNetwork(),
        cache: cache
    )

    await #expect(throws: ArticleError.network) {
        try await repository.fetchLatest()
    }
    #expect(!cache.all.isEmpty)
}
```

## Instruments 任务

### Time Profiler

定位列表滚动卡顿：

- 记录主线程最高耗时函数。
- 区分数据预处理、解码和视图创建。
- 修复后对比采样结果。

### Leaks 与 Allocations

执行进入和退出页面至少 20 次：

- 检查页面对象是否回落。
- 检查 Task、通知和闭包是否释放。
- Memory Graph 画出剩余引用链。

### Thread Sanitizer

并发执行读写、缓存和任务取消：

- 修复每个真实报告。
- 确认测试并发不依赖确定性睡眠。

### SwiftUI Profiler

- 找到重复评估 `body` 的视图。
- 检查状态粒度。
- 使用更精确的参数和状态隔离。

## 验收清单

- [ ] 至少十个 Swift Testing 测试。
- [ ] 正常、失败、取消和并发场景都有覆盖。
- [ ] Time Profiler 找到并修复一个主线程热点。
- [ ] Leaks 或 Memory Graph 找到并修复一个引用问题。
- [ ] Thread Sanitizer 或严格并发检查通过。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
