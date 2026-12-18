---
sidebar_position: 14
---

# AppKit 与 macOS 原生开发

AppKit 是 macOS 桌面应用的原生命令式框架。SwiftUI 可承载现代视图，AppKit 仍负责窗口、菜单、拖拽和系统集成。

## 1. SwiftUI macOS 入口

```swift
import SwiftUI

@main
struct DesktopApp: App {
    var body: some Scene {
        WindowGroup("任务管理") {
            ContentView()
        }
        .commands {
            CommandGroup(replacing: .newItem) {
                Button("新建任务") {}
                    .keyboardShortcut("n")
            }
        }

        MenuBarExtra("状态", systemImage: "checkmark.circle") {
            StatusMenuView()
        }
    }
}
```

窗口、文档和菜单由 Scene 与命令组织。模型生命周期应匹配应用、窗口或文档作用域。

## 2. NSViewController 与 NSView

```swift
import AppKit

final class InfoViewController: NSViewController {
    private let label = NSTextField(labelWithString: "状态")

    override func loadView() {
        view = NSView()
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.addSubview(label)
        label.translatesAutoresizingMaskIntoConstraints = false

        NSLayoutConstraint.activate([
            label.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            label.centerYAnchor.constraint(equalTo: view.centerYAnchor)
        ])
    }
}
```

## 3. NSHostingController

SwiftUI 可嵌入 AppKit：

```swift
import AppKit
import SwiftUI

let hosting = NSHostingController(rootView: ProfileView())
let window = NSWindow(contentViewController: hosting)
window.title = "Profile"
window.setContentSize(NSSize(width: 480, height: 320))
window.makeKeyAndOrderFront(nil)
```

AppKit 负责窗口和系统集成，SwiftUI 负责叶子界面时可显著减少状态同步。

## 4. 菜单、快捷键与命令

桌面应用应提供：

- 菜单栏动作。
- 键盘快捷键。
- 上下文菜单。
- 工具栏。
- Dock 菜单。
- 最近文档。

快捷键应避免系统保留组合，并提供本地化显示。

## 5. 文档与持久化

macOS 文档应用可使用：

- `DocumentGroup` 管理窗口和文档。
- SwiftData 或 Core Data 保存数据。
- Security-Scoped Bookmark 保存用户授权目录。
- 自动保存和撤销机制。

不要假设应用容器之外的文件始终可写。

## 6. macOS 与 iOS 差异

| 关注点 | iOS | macOS |
|---|---|---|
| 窗口 | 场景和全屏常主导 | 多窗口、窗口恢复 |
| 输入 | 触摸、手势 | 鼠标、键盘、指针 |
| 导航 | 标签和导航栈 | 分栏、侧栏、工具栏 |
| 文件 | 权限受限沙盒 | 文档目录、书签、打开面板 |
| 菜单 | 少量或无菜单 | 菜单栏与快捷键 |

## 完成标准

- 创建一个多窗口或菜单栏应用。
- 至少实现一个 AppKit/SwiftUI 混合入口。
- 支持快捷键和窗口状态恢复。
- 明确沙盒、文件授权和持久化边界。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
