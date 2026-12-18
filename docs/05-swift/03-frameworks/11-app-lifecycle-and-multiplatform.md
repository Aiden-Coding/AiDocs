---
sidebar_position: 11
---

# 应用生命周期与多平台结构

生命周期和平台入口决定初始化、后台恢复、通知、窗口和跨平台复用方式。本章从 UIKit 和 SwiftUI 两条路径说明关键边界。

## 1. UIApplication 与 UIScene

iOS 13 后，应用可拥有多个窗口场景。入口职责通常分为：

- `UIApplicationDelegate`：应用级能力、启动配置、推送与远程回调。
- `UISceneDelegate`：单场景生命周期、窗口创建和状态恢复。
- `SceneSession`：场景实例、持久化和恢复信息。

SwiftUI 可通过 `@main` 和 `App`/`Scene` 壳描述入口：

```swift
import SwiftUI

@main
struct AppEntry: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var appDelegate

    var body: some Scene {
        WindowGroup {
            ContentView()
        }
    }
}
```

只有需要 UIKit 原始回调时才使用 `UIApplicationDelegateAdaptor`；普通 SwiftUI 状态不应放进 AppDelegate。

## 2. UIKit 入口

传统入口：

```swift
@main
final class AppDelegate: UIResponder, UIApplicationDelegate {}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(
        _ scene: UIScene,
        willConnectTo session: UISceneSession,
        options connectionOptions: UIScene.ConnectionOptions
    ) {
        guard let windowScene = scene as? UIWindowScene else { return }
        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = UINavigationController(
            rootViewController: MainViewController()
        )
        window?.makeKeyAndVisible()
    }
}
```

## 3. 状态迁移

常见场景状态：

- inactive：即将失去或获得活动能力。
- active：可交互。
- background：不在前台运行。
- suspended：由系统挂起。

常见恢复策略：

1. `sceneDidBecomeActive` 刷新弱实时状态。
2. `sceneDidEnterBackground` 保存必要状态并停止非必要任务。
3. `sceneWillEnterForeground` 恢复订阅或用户可见状态。
4. `sceneDidDisconnect` 释放不会随场景保留的资源。

不要假设应用一定会收到所有通知；系统可直接终止进程。

## 4. 后台任务与通知

后台时应区分短任务、下载、定位、音频等后台模式：

- 快速保存状态：主事件内完成或短任务。
- 设备能力：按平台能力申请。
- 长时间网络：优先 `URLSession` 后台会话或框架生命周期策略。
- 推送通知：区分静默通知与界面通知。

后台任务到期后必须及时结束：

```swift
func saveBeforeSuspension(completion: @escaping () -> Void) {
    let task = UIApplication.shared.beginBackgroundTask {
        completion()
    }

    // 保存完成后
    UIApplication.shared.endBackgroundTask(task)
}
```

实际实现应保存 task identifier 并处理 expiry 逻辑，避免重复结束或泄漏。

## 5. 多平台分层

推荐分层：

```text
Shared/
  Models/
  Services/
  Business/
iOS/
  Views/
  Navigation/
macOS/
  Views/
  WindowController/
```

共享层应包含平台无关的数据、协议和业务状态；平台层负责窗口、导航、权限、剪贴板、文件和交互。

## 6. 平台差异

| 平台 | 主要入口 | 典型差异 |
|---|---|---|
| iOS | UIWindowScene | 手势、通知、后台能力 |
| iPadOS | UIWindowScene | 分栏、拖拽、键盘、Stage Manager |
| macOS | Window/WindowGroup | 菜单栏、多窗口、快捷键 |
| watchOS | WKApplication | 受限生命周期和小屏交互 |
| tvOS | UIWindowScene | 焦点引擎和遥控器 |
| visionOS | WindowGroup/ImmersiveSpace | 3D 空间、眼手交互 |

跨平台文档应明确最低部署目标。`@Environment`、平台条件编译和依赖注入可隔离差异，不应在共享业务逻辑中直接引用 UIKit 或 AppKit 类型。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
