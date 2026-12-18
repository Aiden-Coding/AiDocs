---
title: SwiftUI视图、控件与表单
sidebar_position: 25
---

# SwiftUI视图、控件与表单

本章覆盖声明式界面的基础构件：文本、图片、集合、控件、表单和数据录入。

## 文本与图片

```swift
import SwiftUI

struct ProfileHeader: View {
    let name: String
    let imageURL: URL?

    var body: some View {
        HStack(spacing: 12) {
            AsyncImage(url: imageURL) { phase in
                switch phase {
                case .empty:
                    ProgressView()
                case .success(let image):
                    image.resizable().scaledToFill()
                case .failure:
                    Image(systemName: "person.crop.circle")
                        .symbolRenderingMode(.hierarchical)
                @unknown default:
                    EmptyView()
                }
            }
            .frame(width: 56, height: 56)
            .clipShape(Circle())

            Text(name)
                .font(.title2)
                .lineLimit(2)
                .textSelection(.enabled)
        }
    }
}
```

文本应使用动态字体和语义字体，不应固定所有字体大小。图片应提供加载、成功、失败和占位状态。

## List 与 ForEach

```swift
struct TaskList: View {
    let tasks: [Task]
    @Binding var selection: Task.ID?

    var body: some View {
        List(selection: $selection) {
            ForEach(tasks) { task in
                TaskRow(task: task)
                    .tag(task.id)
            }
            .onDelete { offsets in
                deleteTasks(at: offsets)
            }
        }
    }

    func deleteTasks(at offsets: IndexSet) {}
}
```

集合行应使用稳定 `Identifiable.ID`。不要把随机 UUID、索引或数组位置同时作为持久化身份。

## Grid 与集合布局

```swift
LazyVGrid(
    columns: [GridItem(.adaptive(minimum: 160), spacing: 12)],
    spacing: 12
) {
    ForEach(items) { item in
        ItemCard(item: item)
    }
}
```

`LazyVStack` 和 `LazyVGrid` 延迟创建视图，但不会替代分页、缓存或异步加载。

## 表单与控件

```swift
struct ProfileForm: View {
    @Bindable var model: ProfileModel
    @FocusState private var focusedField: Field?

    enum Field: Hashable {
        case name
        case bio
    }

    var body: some View {
        Form {
            Section("基本信息") {
                TextField("姓名", text: $model.name)
                    .focused($focusedField, equals: .name)
                TextField("简介", text: $model.bio)
                    .focused($focusedField, equals: .bio)
            }

            Section("偏好") {
                Toggle("通知", isOn: $model.notificationsEnabled)
                Picker("主题", selection: $model.theme) {
                    ForEach(ProfileModel.Theme.allCases, id: \.self) { theme in
                        Text(theme.label).tag(theme)
                    }
                }
            }
        }
        .onAppear {
            focusedField = .name
        }
    }
}
```

表单应区分草稿、已保存值和校验错误。提交失败后保留输入，清空草稿前确认用户意图。

## 菜单与上下文操作

```swift
Menu("更多操作") {
    Button("复制", systemImage: "doc.on.doc", action: copy)
    Button("删除", systemImage: "trash", role: .destructive, action: remove)
}
.contextMenu {
    Button("置顶", action: pin)
}
```

## 完成标准

- 能使用语义控件、稳定 ID、空状态和失败状态。
- 能根据平台密度选择 List、Grid 或自定义布局。
- 能实现表单校验、键盘焦点和提交恢复。
- 能为菜单和上下文操作提供无障碍标签与破坏性角色。
