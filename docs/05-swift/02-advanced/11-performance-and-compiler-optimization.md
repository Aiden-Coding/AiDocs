---
sidebar_position: 11
---

# Swift 性能与编译优化

性能优化先建立基线，再定位瓶颈。不要因为某类代码看起来有开销就重写。

## 1. 优化流程

1. 确定目标：启动、帧率、吞吐、尾延迟或内存。
2. 使用 Release 配置采集数据。
3. 固定代表性输入和硬件。
4. 定位最大成本。
5. 修复并重新基准测试。

Debug 配置适合逻辑调试，不应作为产品性能基线。

## 2. 值类型与引用计数

struct 通常减少堆对象和引用计数操作，但嵌套引用、COW 和大型容器仍可能产生成本：

```swift
struct Snapshot {
    var values: [Int]
}

var snapshot = Snapshot(values: Array(0..<1_000_000))
var copy = snapshot
copy.values[0] = 42
```

Swift 数组在共享存储发生写入时才复制。不要用直觉推测数组成本，应以优化报告和基准为准。

## 3. 泛型与存在类型

泛型可获得编译期专业化和内联；`any Protocol` 使用存在容器和动态派发：

```swift
func sum<T: Numeric>(_ values: [T]) -> T {
    values.reduce(T.zero, +)
}
```

协议约束、泛型约束和具体类型应按热路径成本和 API 稳定性选择。

## 4. 编译优化

Whole Module Optimization 可跨文件分析。在包的 Release 配置中优先使用构建系统提供的优化选项。

`@inlinable` 可跨模块公开内联实现，但会暴露实现细节并影响二进制兼容。不要标记所有公开 API。

## 5. 基准测试

```swift
import XCTest

func testParsingPerformance() {
    measure(metrics: [XCTClockMetric(), XCTMemoryMetric()]) {
        _ = parseLargePayload()
    }
}
```

基准应固定硬件、输入规模、构建配置、重复次数和外部依赖替代。

## 6. 常见有效优化

- 缓存重复计算和不可变格式化器。
- 使用合适集合并预分配已知规模。
- 将 JSON、图片和排序移出主线程。
- 延迟字符串格式化和日志插值。
- 避免列表滚动和动画中执行复杂查询。
- 避免重复网络请求和序列化。

常见误区：

- 所有类都改成 struct。
- 所有公开函数都标记为内联。
- 为不存在的热点缓存。
- 用毫秒级微基准替代用户可感知指标。

## 7. 性能诊断工具

- Time Profiler：CPU 热点。
- Allocations：临时与长期对象。
- Leaks：无法释放对象。
- Main Thread Checker：线程违规。
- Thread Sanitizer：共享可变状态。
- SwiftUI Profiler：重复视图评估。

## 完成标准

- 建立可重复基准。
- 找到一个真实主线程、内存或吞吐热点。
- 修复后记录优化前后数据。
- 能解释优化为何有效，而不只提供代码猜测。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
