---
title: 后台任务与健康数据综合练习
sidebar_position: 7
---

# 后台任务与健康数据综合练习

实现一个步数摘要应用，至少覆盖后台刷新、健康数据读取、图表和认证中的两项。

## 功能

- 请求健康数据读取权限。
- 使用后台刷新更新本地摘要。
- 在空数据、拒绝、网络失败和恢复场景中显示明确状态。
- 使用 Swift Charts 展示最近七天数据。
- 为图表和摘要提供 VoiceOver 文本等价信息。

## 模型

```swift
enum HealthState: Equatable {
    case idle
    case loading
    case denied
    case empty
    case loaded([DailyStep])
    case failed(String)
}

struct DailyStep: Identifiable, Equatable, Sendable {
    let id: Date
    let count: Double
}
```

## 后台流程

- 注册唯一后台任务标识。
- 调度最短有效刷新间隔。
- 后台读取只传递不可变摘要快照。
- 保存进度或摘要后再标记任务完成。
- 任务取消或超时后保留可恢复状态。

## 测试

- 权限拒绝与空结果。
- 后台任务成功、失败和取消。
- 数据排序、时区和重复日期。
- 图表无数据和异常值。
- 严格并发检查下的 HealthKit 结果。

## 验收清单

- 所有健康数据读取遵循用户授权。
- 不在普通偏好设置中保存令牌或敏感数据。
- 后台任务不假设固定执行时间。
- 图表、摘要和界面状态可本地化和无障碍访问。
- 至少使用一个自动化测试覆盖正常和拒绝场景。
