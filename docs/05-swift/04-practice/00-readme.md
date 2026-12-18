---
sidebar_position: 0
---

# Swift 工程实践

练习分为三条轨道：语言基础、应用开发、诊断与工程质量。每个项目都要求完成验收清单，不以跑通示例为终点。

## 练习顺序

1. [命令行任务追踪器](./01-cli-task-tracker.md)：枚举、集合、错误、协议与测试。
2. [SwiftUI 任务应用](./02-swiftui-task-app.md)：状态、持久化、并发、架构与可访问性。
3. [Swift Testing 与 Instruments 综合练习](./03-swift-testing-and-instruments.md)：测试、内存、主线程卡顿与数据竞争。
4. [macOS 菜单栏与桌面应用](./04-macos-app.md)：AppKit、SwiftUI、窗口、菜单和持久化。
5. [Server-side Swift API](./05-server-api.md)：路由、并发、持久化、测试和部署。
6. [跨平台系统能力综合练习](./06-system-capabilities.md)：持久化、同步、通知、系统集成、无障碍和平台复用。
7. [后台任务与系统服务综合练习](./07-background-and-health.md)：后台调度、健康数据、认证、图表和系统能力边界。
8. [SwiftUI完整案例库](./08-swiftui-cases.md)：计数器、列表、表单、导航、网络、持久化、动画和预览。

## 验收原则

- 正常、失败、边界和取消场景都要覆盖。
- 示例不只展示代码，还要说明所有权和线程边界。
- 每个项目至少有一个自动测试和一个诊断步骤。
- 完成后能用简短技术说明解释取舍。
