---
sidebar_position: 1
---

# 练习：命令行任务追踪器

目标：用 Swift 包实现可持久化的任务清单，覆盖基础语法、集合、错误和测试。

## 功能

- 添加、删除、完成任务。
- 按状态和标题排序。
- JSON 持久化。
- 无效参数和损坏文件错误处理。

## 模型

```swift
struct TaskItem: Codable, Identifiable {
    let id: UUID
    var title: String
    var isCompleted: Bool
}

enum TaskStoreError: Error {
    case invalidTitle
    case fileUnreadable
}
```

## 建议结构

```text
Sources/
  TaskCLI/
  TaskCore/
Tests/
  TaskCoreTests/
```

核心逻辑不要依赖标准输入和标准输出。

## 测试

使用 Swift Testing 覆盖：

- 空标题拒绝。
- 重复 ID 不覆盖。
- 完成状态可切换。
- JSON 文件缺失时行为一致。
- 无效 JSON 不破坏原文件。

## 验收清单

- [ ] 支持最少四条命令。
- [ ] 所有持久化错误可见且可恢复。
- [ ] 核心逻辑无控制台和文件系统耦合。
- [ ] 至少六个正常、失败或边界测试。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
