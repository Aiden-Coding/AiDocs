---
title: SwiftUI导航与界面展示
sidebar_position: 26
---

# SwiftUI导航与界面展示

导航状态应属于可预测的数据模型，而不只是视图中的临时局部变量。

## NavigationStack

```swift
struct Router: Hashable {
    enum Destination: Hashable {
        case detail(Task.ID)
        case settings
    }
}

struct TaskAppRoot: View {
    @State private var path: [Router.Destination] = []

    var body: some View {
        NavigationStack(path: $path) {
            TaskListView()
                .navigationDestination(for: Router.Destination.self) { destination in
                    switch destination {
                    case .detail(let id):
                        TaskDetailView(id: id)
                    case .settings:
                        SettingsView()
                    }
                }
        }
    }
}
```

栈外路由可编码为枚举，支持深层链接、返回和状态恢复。

## TabView

```swift
enum Tab: Hashable {
    case tasks
    case activity
    case profile
}

struct MainView: View {
    @State private var selectedTab: Tab = .tasks

    var body: some View {
        TabView(selection: $selectedTab) {
            TaskTab().tabItem { Label("任务", systemImage: "checklist") }.tag(Tab.tasks)
            ActivityTab().tabItem { Label("动态", systemImage: "clock") }.tag(Tab.activity)
            ProfileTab().tabItem { Label("我的", systemImage: "person") }.tag(Tab.profile)
        }
    }
}
```

不要在 Tab 切换时丢失需要恢复的导航栈。

## NavigationSplitView

```swift
NavigationSplitView {
    SidebarView(selection: $selection)
} content: {
    TaskListView(category: selection)
} detail: {
    DetailView(selection: selection)
}
.navigationSplitViewStyle(.balanced)
```

三栏结构适合 iPad 和 macOS；窄屏应自动回退为栈导航。

## Sheet、全屏覆盖与警告

```swift
@State private var editor: EditorMode?

.sheet(item: $editor) { mode in
    EditorView(mode: mode)
}
.alert("删除任务?", isPresented: $showDeleteAlert) {
    Button("取消", role: .cancel) {}
    Button("删除", role: .destructive, action: delete)
}
```

展示状态应保存模型或枚举，不保存任意 View 实例。每个弹出界面应定义关闭、取消、保存和错误恢复。

## 深层链接

使用单一路由解析入口：

```swift
struct DeepLink: Hashable {
    let tab: Tab
    let destination: Router.Destination?
}

func apply(_ link: URL) -> DeepLink? {
    guard link.scheme == "aidocs",
          link.host == "tasks",
          let taskID = link.pathComponents.last,
          !taskID.isEmpty,
          taskID != "/" else {
        return nil
    }

    return DeepLink(
        tab: .tasks,
        destination: .detail(taskID)
    )
}
```

生产实现应校验 scheme、host、参数、版本和权限，并忽略无效路径。

## 完成标准

- 能使用枚举表达导航目标。
- 能恢复导航栈、选择项和 Tab 状态。
- 能在 split view 和窄屏之间自动适配。
- 能实现 sheet、alert、深层链接和无效路由降级。
