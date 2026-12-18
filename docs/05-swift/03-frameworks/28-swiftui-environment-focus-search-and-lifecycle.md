---
title: SwiftUI环境、焦点、搜索与生命周期
sidebar_position: 28
---

# SwiftUI环境、焦点、搜索与生命周期

本章覆盖跨视图配置、输入焦点、搜索、场景生命周期和状态恢复。

## Environment

```swift
private struct AccentColorKey: EnvironmentKey {
    static let defaultValue = Color.accentColor
}

extension EnvironmentValues {
    var appAccentColor: Color {
        get { self[AccentColorKey.self] }
        set { self[AccentColorKey.self] = newValue }
    }
}

struct RootView: View {
    var body: some View {
        AppView()
            .environment(\.appAccentColor, .orange)
    }
}
```

环境适合主题、布局、依赖和只读配置；不要把频繁变化的业务状态塞入环境而不管理所有权。

## Preference 与几何读取

Preference 可向上传递测量、锚点或可见性。几何读取应处理可变尺寸和安全区域。

```swift
.background {
    GeometryReader { proxy in
        Color.clear.preference(
            key: RowWidthKey.self,
            value: proxy.size.width
        )
    }
}
.onPreferenceChange(RowWidthKey.self) { width in
    self.width = width
}
```

## Focus

```swift
@FocusState private var focusedField: Field?

TextField("邮箱", text: $email)
    .focused($focusedField, equals: .email)

SecureField("密码", text: $password)
    .focused($focusedField, equals: .password)

Button("登录") {
    focusedField = nil
}
```

提交后清除焦点，校验失败时聚焦第一个错误字段。

## Search

```swift
.searchable(text: $query, prompt: "搜索任务")
.task(id: query) {
    await search(query)
}
```

搜索任务应取消旧请求、去抖输入、区分加载和空结果，并保存最近查询。

## Toolbar 与菜单命令

```swift
.toolbar {
    ToolbarItem(placement: .primaryAction) {
        Button("新建", systemImage: "plus", action: create)
    }
}
```

macOS 和 iPad 应提供命令、快捷键和键盘导航；移动端应保留可触达的替代入口。

## Scene 生命周期

```swift
@main
struct TaskApp: App {
    @State private var model = TaskModel()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environment(model)
        }
        .commands {
            TextEditingCommands()
        }
    }
}
```

使用 `.task(id:)`、`.onAppear`、`.onDisappear`、`.onOpenURL` 和 scene phase 区分挂载、后台、前台和窗口关闭。

## 状态恢复

- `@AppStorage` 适合少量用户偏好。
- `@SceneStorage` 适合窗口和场景临时状态。
- 文件和领域状态应持久化到模型或存储层。
- 不把令牌、钥匙串和健康数据放入普通偏好存储。

## 完成标准

- 能区分 Environment、Preference 和业务状态所有权。
- 能管理焦点、搜索取消和键盘提交。
- 能实现 toolbar、快捷键和 Scene 生命周期。
- 能选择 AppStorage、SceneStorage 或持久化模型恢复状态。
