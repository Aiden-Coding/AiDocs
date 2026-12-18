---
title: 位置、地图、媒体与通知
sidebar_position: 19
---

# 位置、地图、媒体与通知

本章覆盖常见设备能力、权限和后台边界。

## Core Location 与 MapKit

```swift
import CoreLocation

final class LocationManager: NSObject, CLLocationManagerDelegate {
    let manager = CLLocationManager()

    func requestWhenInUse() {
        manager.requestWhenInUseAuthorization()
    }
}
```

位置更新应设置精度、时间间隔和停止条件。后台位置授权需要动态用途说明、能力和系统策略支持。

MapKit 功能包括：

- 标注、覆盖和区域。
- 地理编码与检索。
- 导航路线与运输方式。
- 地图快照和错误降级。

## AVFoundation 与媒体

```swift
import AVFoundation

let engine = AVAudioEngine()
// 配置 session、节点、输入/输出和中断恢复。
```

音频和相机会话应统一状态机：

- 权限检查。
- 会话配置。
- 中断恢复。
- 资源释放。
- 后台与路由切换。

视频、音频和图片处理应按需编码，避免主线程解码和重复缩放。

## 用户通知

```swift
import UserNotifications

let center = UNUserNotificationCenter.current()
let settings = await center.notificationSettings()

guard settings.authorizationStatus != .denied else {
    return
}
```

通知类型包括时间触发、位置触发和推送通知。推送载荷应小、可验证，并由服务端管理敏感数据。

## 完成标准

- 能处理位置、相机、麦克风和通知权限。
- 能停止位置、音频或相机会话并释放资源。
- 能解释前台、后台和锁屏场景限制。
- 能实现用户可取消的通知和媒体任务。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
