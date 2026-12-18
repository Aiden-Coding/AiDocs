---
title: 无障碍与本地化
sidebar_position: 22
---

# 无障碍与本地化

无障碍和本地化是功能正确性的一部分，不应在发布阶段临时补充。

## 无障碍

SwiftUI 应尽可能使用语义控件：

- 使用按钮、链接、选择器和文本字段，而非颜色或手势模拟控件。
- 为图片、图标和装饰元素设置合适的标签或隐藏。
- 为动态状态提供可预测的公告。
- 支持 Dynamic Type，避免固定高度截断文本。
- 支持 VoiceOver、Switch Control、键盘导航和减少动态效果。

UIKit 可使用：

```swift
control.isAccessibilityElement = true
control.accessibilityLabel = "保存草稿"
control.accessibilityTraits = .button
control.accessibilityHint = "保存当前编辑内容"
```

不要把完整视觉布局直接当作屏幕阅读器层级。

## 本地化

```swift
Text("tasks.title")
Text(String(localized: "tasks.count", defaultValue: "You have \(count) tasks"))
```

字符串目录应包含：

- 语言目录。
- 格式化日期、数字和货币。
- 复数规则。
- 性别和上下文分支。
- 从右到左布局。
- 翻译注释和占位符文档。

## 日期与数字

使用 `Locale`、`TimeZone` 和 `Calendar` 格式化，不自行拼接日期与数字。

```swift
let text = date.formatted(.dateTime
    .locale(Locale.current)
    .timeZone(.current))
```

## 完成标准

- 能通过 VoiceOver 验证阅读顺序和操作标签。
- 能适配 Dynamic Type 和缩放文本。
- 能在 XCTest 或手动测试中检查对比度和交互区域。
- 能使用字符串目录、复数和日期格式化本地化应用。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
