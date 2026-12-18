---
sidebar_position: 2
---

# 练习：SwiftUI 任务应用

目标：实现支持网络同步、本地缓存和严格并发检查的任务应用。

## 功能

- 任务列表、详情和新建页。
- 本地 SwiftData 持久化。
- URLSession 拉取远端任务。
- 搜索、筛选和排序。
- 加载、空、错误和离线状态。
- 支持导航、Tab、表单、列表或网格展示。
- 支持 sheet、上下文菜单、手势和深层链接。
- 支持展开动画、matched geometry 和减少动态效果。

## 架构

```text
View -> Model/Reducer -> TaskRepository -> API or SwiftData
```

Repository 可同时读取缓存和远端数据，但 View 不直接操作持久化实现。

路由状态应独立于视图：

```swift
enum AppRoute: Hashable {
    case detail(Task.ID)
    case settings
}

struct TaskRootView: View {
    @State private var path: [AppRoute] = []

    var body: some View {
        NavigationStack(path: $path) {
            TaskListView()
                .navigationDestination(for: AppRoute.self) { route in
                    switch route {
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

## 并发要求

- 网络请求使用 `async throws`。
- 跨页面退出后不更新已弃用状态。
- 子任务可取消。
- 共享可变状态使用 actor 或明确锁。
- `@MainActor` 标注所有模型回写。
- 搜索和刷新任务使用结构化并发并传播取消。
- 路由和深层链接不得绕过模型的加载与错误状态。

## 测试

覆盖：

- 首次加载和缓存命中。
- 网络失败和重试。
- 任务取消。
- 搜索空结果。
- SwiftData 持久化恢复。
- 导航栈、Tab、sheet 和深层链接。
- 表单校验、焦点、键盘提交和保存恢复。
- 手势取消、动画降级和无障碍操作。
- Loading、Empty、Success、Error 和取消预览。

## 验收清单

- [ ] 启动时展示缓存并可刷新。
- [ ] 网络失败不覆盖本地缓存。
- [ ] 页面退出后异步回调不会更新无效状态。
- [ ] 加载、空、错误和成功界面可人工检查。
- [ ] 至少覆盖 Repository 和状态模型。
- [ ] 导航栈、深层链接和返回操作可恢复。
- [ ] 至少一个完整表单支持校验和焦点。
- [ ] 至少一个手势提供键盘或按钮替代操作。
- [ ] Loading、Empty、Success、Error 和取消预览可单独打开。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
