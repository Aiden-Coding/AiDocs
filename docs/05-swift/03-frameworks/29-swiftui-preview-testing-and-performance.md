---
title: SwiftUI预览、测试与性能
sidebar_position: 29
---

# SwiftUI预览、测试与性能

SwiftUI 应用需要从预览、快照、测试和 Instruments 多层验证重绘与状态。

## Preview

```swift
#Preview("加载中") {
    TaskDetailView(state: .loading)
}

#Preview("成功") {
    TaskDetailView(state: .loaded(Task(id: "1", title: "Read")))
}

#Preview("错误") {
    TaskDetailView(state: .failed("Network unavailable"))
}
```

每个主要状态至少提供一组成功、空、加载、失败和取消预览。预览应注入 Mock Repository，不发起真实网络请求。

## View 测试

Swift Testing 可验证状态转换和输入输出：

```swift
import Testing

@Test
func failedLoadPreservesRetryState() async {
    let repository = MockTaskRepository(result: .failure(TestError()))
    let model = TaskModel(repository: repository)

    await model.load()

    #expect(model.state == .failed)
    #expect(model.canRetry)
}
```

视图快照或无障碍检查应验证结构，而不是把像素快照当作唯一测试。

## 重绘诊断

检查以下问题：

- body 中是否存在耗时计算或网络请求。
- 是否读取了未被需要的可观察属性。
- 是否在列表中创建了随机 ID 或重复身份。
- 是否反复创建格式化器、日期计算和图片解码。
- 是否在父视图重绘时反复创建引用对象。

使用 `@Observable` 和细粒度视图拆分减少无关重绘。

## Instruments

- Time Profiler：定位 body、格式化和主线程耗时。
- SwiftUI Profiler：定位视图更新和重绘。
- Leaks / Allocations：定位循环引用和对象增长。
- Thread Sanitizer：定位数据竞争和错误隔离。

性能结论应基于可重复场景和基准数据，不用预览器手感替代诊断。

## 完成标准

- 至少覆盖加载、空、成功、失败和取消预览。
- 至少验证 ViewModel 或 Reducer 的正常和失败状态。
- 能定位一次多余重绘或主线程卡顿。
- 能用诊断工具验证修复前后的变化。
