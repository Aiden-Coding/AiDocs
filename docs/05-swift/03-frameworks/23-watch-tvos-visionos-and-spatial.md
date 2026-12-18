---
title: watchOS、tvOS与visionOS
sidebar_position: 23
---

# watchOS、tvOS与visionOS

跨平台开发应共享领域模型与网络层，根据每个平台的信息密度和交互方式重组界面。

## 平台差异

| 平台 | 主要交互 | 应用约束 |
|---|---|---|
| iOS/iPadOS | 触控、键盘、鼠标 | 生命周期、分屏、后台 |
| macOS | 鼠标、键盘、窗口 | 菜单、窗口、文档 |
| watchOS | 数字表冠、触控、语音 | 短任务、通知和健康数据 |
| tvOS | 遥控器、焦点引擎 | 焦点、距离和大屏阅读 |
| visionOS | 眼睛、手势、指针 | 空间容器、深度和沉浸模式 |

## watchOS

- 优先短任务和压缩界面。
- 使用 Complication、通知和健康数据边界。
- 支持独立运行和 iPhone 同步。
- 保持后台任务小且可取消。

## tvOS

- 每个可聚焦元素都应清楚可见。
- 支持遥控器方向和 Siri 搜索。
- 不依赖悬停、触控手势或微小文字。
- 使用大型图片和清晰焦点状态。

## visionOS 与空间应用

visionOS 支持窗口、Volume 和 ImmersiveSpace：

- 窗口适合传统信息与表单。
- Volume 适合有限的三维对象。
- ImmersiveSpace 适合沉浸体验，不应无权限占用注意力。
- 眼睛焦点只能作为辅助交互，不替代可访问按钮。

保持实体和模型坐标单位明确，不把屏幕像素假设为世界单位。

## 共享分层

```text
Shared/
  Domain
  UseCases
  Repository
  Models

Platform/
  iOS
  macOS
  watchOS
  tvOS
  visionOS
```

共享包应避免依赖 UIKit、SwiftUI 或硬件标识。

## 完成标准

- 能为至少一个扩展平台建立独立目标。
- 能说明平台约束和共享层边界。
- 能在 watchOS 或 tvOS 实现可用导航。
- 能为 visionOS 选择窗口、Volume 或沉浸空间。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
