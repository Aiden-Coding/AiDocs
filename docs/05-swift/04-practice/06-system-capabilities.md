---
title: 跨平台系统能力综合练习
sidebar_position: 6
---

# 跨平台系统能力综合练习

实现一个个人记录应用，至少覆盖持久化、通知、地图或位置、Widget 和无障碍中的三项。

## 功能

- 本地保存记录并支持离线查看。
- 使用通知提醒定时任务。
- 在地图或位置界面展示当前位置或已保存位置。
- 提供 Widget 快照和深层链接。
- 支持动态字体、VoiceOver、深色模式和本地化。

## 分层

```text
Domain/
  Record
  Location
  SyncState

Data/
  SwiftData/Core Data
  CloudKit
  Repository

Platform/
  iOS App
  Widget
  macOS/watchOS扩展
```

领域模型不得直接依赖 UIKit、SwiftUI、CLLocation 或 CKRecord。

## 权限与失败

- 权限拒绝时保留功能入口和设置说明。
- 网络、同步、通知和位置失败互不阻塞。
- 取消同步或通知任务后清理订阅。
- 所有交易、同步记录和重复更新可去重。

## 测试

- Repository 正常、失败、离线、恢复场景。
- Swift Testing 验证领域状态和同步冲突。
- 无障碍测试阅读顺序、标签和动态字体。
- Widget Timeline 和深层链接可独立验证。
- 使用 Memory Graph 和 Thread Sanitizer 检查循环和数据竞争。

## 验收清单

- 至少一个系统能力具备完整权限、失败和取消流程。
- Widget 使用缓存快照，不在渲染过程发起网络请求。
- 本地化至少覆盖一种额外语言和动态日期格式。
- 代码能够在 iOS 与至少一个其他 Apple 平台共享领域逻辑。
- 发布清单覆盖隐私、无障碍、签名和回滚。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
