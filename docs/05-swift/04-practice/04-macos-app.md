---
sidebar_position: 4
---

# 练习：macOS 菜单栏与桌面应用

目标：创建一个可持久化、可恢复窗口状态的 macOS 任务应用。

## 功能

- 主窗口任务列表。
- 菜单栏状态入口。
- 新建、删除、完成任务。
- SwiftData 或 Core Data 持久化。
- 快捷键和 Dock 操作。
- 深色模式、动态字体和无障碍。

## 推荐结构

```text
App/
  Scenes/
  Models/
  Services/
  Persistence/
  AppKit/
Tests/
  Models/
  Persistence/
```

共享业务逻辑不应直接引用 AppKit 或 SwiftUI。

## 工程要求

- 菜单动作复用与主窗口相同的 Model。
- 窗口退出后保存必要状态。
- 启动时恢复数据和窗口。
- 文件授权使用 Security-Scoped Bookmark。
- 快捷键不与系统保留组合冲突。

## 测试

- 持久化恢复。
- 新建和删除边界。
- 窗口模型生命周期。
- 损坏或不可读存储。
- 无障碍标签和键盘导航。

## 验收清单

- [ ] 主窗口与菜单栏入口共享真实状态。
- [ ] 退出与启动后数据可恢复。
- [ ] 至少一个窗口使用 AppKit 或 NSHostingController。
- [ ] 快捷键、动态字体和深色模式可用。
- [ ] 至少六个模型或持久化测试。
