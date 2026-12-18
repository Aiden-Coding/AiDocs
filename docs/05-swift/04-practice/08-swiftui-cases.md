---
title: SwiftUI完整案例库
sidebar_position: 8
---

# SwiftUI完整案例库

案例按从简单到完整应用排序。每个案例应独立运行、覆盖正常状态，并至少添加一个失败或边界状态。

## 案例1：计数器与状态

```swift
import SwiftUI

struct CounterView: View {
    @State private var count = 0

    var body: some View {
        VStack(spacing: 20) {
            Text(count.formatted())
                .font(.largeTitle)
                .monospacedDigit()

            HStack {
                Button("减少") {
                    count -= 1
                }
                .buttonStyle(.bordered)

                Button("增加") {
                    count += 1
                }
                .buttonStyle(.borderedProminent)
            }
        }
        .padding()
    }
}

#Preview {
    CounterView()
}
```

验收：按钮更新数值；负数和零分别可观察；页面重建后状态符合业务预期。

## 案例2：任务列表与删除

```swift
import SwiftUI

struct PracticeTask: Identifiable, Hashable {
    let id = UUID()
    var title: String
    var isCompleted = false
}

struct TaskListCase: View {
    @State private var tasks = [
        PracticeTask(title: "学习 Swift"),
        PracticeTask(title: "完成 SwiftUI 案例")
    ]
    @State private var draft = ""

    var body: some View {
        NavigationStack {
            VStack {
                HStack {
                    TextField("新任务", text: $draft)
                        .textFieldStyle(.roundedBorder)
                    Button("添加") {
                        let title = draft.trimmingCharacters(in: .whitespaces)
                        guard !title.isEmpty else { return }
                        tasks.append(PracticeTask(title: title))
                        draft = ""
                    }
                }
                .padding(.horizontal)

                List {
                    ForEach($tasks) { $task in
                        Toggle(task.title, isOn: $task.isCompleted)
                    }
                    .onDelete { tasks.remove(atOffsets: $0) }
                }
            }
            .navigationTitle("任务")
        }
    }
}
```

验收：空输入不会创建任务；删除后身份稳定；完成状态可双向修改。

## 案例3：表单校验与焦点

```swift
import SwiftUI

struct ProfileFormCase: View {
    @State private var name = ""
    @State private var email = ""
    @State private var error: String?
    @FocusState private var focusedField: Field?

    enum Field {
        case name
        case email
    }

    var body: some View {
        Form {
            TextField("姓名", text: $name)
                .focused($focusedField, equals: .name)

            TextField("邮箱", text: $email)
                .textInputAutocapitalization(.never)
                .keyboardType(.emailAddress)
                .focused($focusedField, equals: .email)

            if let error {
                Text(error).foregroundStyle(.red)
            }

            Button("保存") {
                guard !name.trimmingCharacters(in: .whitespaces).isEmpty else {
                    error = "请输入姓名"
                    focusedField = .name
                    return
                }
                guard email.contains("@") else {
                    error = "请输入有效邮箱"
                    focusedField = .email
                    return
                }
                error = nil
            }
        }
    }
}
```

验收：提交失败保留输入；聚焦第一个错误字段；成功后清除错误。

## 案例4：导航与详情

```swift
import SwiftUI

enum CaseRoute: Hashable {
    case detail(String)
    case settings
}

struct NavigationCase: View {
    @State private var path: [CaseRoute] = []

    var body: some View {
        NavigationStack(path: $path) {
            List(["Swift", "SwiftUI", "SwiftData"], id: \.self) { item in
                NavigationLink(value: CaseRoute.detail(item)) {
                    Text(item)
                }
            }
            .navigationTitle("主题")
            .navigationDestination(for: CaseRoute.self) { route in
                switch route {
                case .detail(let name):
                    Text("详情：\(name)")
                case .settings:
                    Text("设置")
                }
            }
        }
    }
}
```

验收：返回栈可恢复；深层链接可映射到枚举；未知路由显示降级界面。

## 案例5：async/await网络加载

```swift
import SwiftUI

struct Post: Codable, Identifiable {
    let id: Int
    let title: String
}

@MainActor
@Observable
final class PostModel {
    enum State: Equatable {
        case idle
        case loading
        case loaded([Post])
        case failed(String)
    }

    var state: State = .idle
    private var loadTask: Task<Void, Never>?

    func load() {
        loadTask?.cancel()
        loadTask = Task {
            state = .loading
            do {
                try await Task.sleep(for: .milliseconds(300))
                try Task.checkCancellation()
                guard let url = URL(string: "https://jsonplaceholder.typicode.com/posts") else {
                    throw URLError(.badURL)
                }
                let (data, response) = try await URLSession.shared.data(from: url)
                guard let http = response as? HTTPURLResponse,
                      (200...299).contains(http.statusCode) else {
                    throw URLError(.badServerResponse)
                }
                let posts = try JSONDecoder().decode([Post].self, from: data)
                state = posts.isEmpty ? .failed("暂无数据") : .loaded(Array(posts.prefix(10)))
            } catch is CancellationError {
                state = .idle
            } catch {
                state = .failed(error.localizedDescription)
            }
        }
    }

    func cancel() {
        loadTask?.cancel()
    }
}

struct PostListCase: View {
    @State private var model = PostModel()

    var body: some View {
        VStack {
            switch model.state {
            case .idle:
                Button("加载文章", action: model.load)
            case .loading:
                ProgressView("加载中")
                Button("取消", action: model.cancel)
            case .loaded(let posts):
                List(posts) { post in
                    Text(post.title)
                }
            case .failed(let message):
                ContentUnavailableView("加载失败",
                    systemImage: "exclamationmark.triangle",
                    description: Text(message))
                Button("重试", action: model.load)
            }
        }
    }
}
```

验收：加载、取消、失败、重试和空数据互不覆盖；旧任务不得更新新状态。

## 案例6：SwiftData持久化

```swift
import SwiftData
import SwiftUI

@Model
final class SavedNote {
    var text: String
    var createdAt: Date

    init(text: String, createdAt: Date = .now) {
        self.text = text
        self.createdAt = createdAt
    }
}

struct SwiftDataCase: View {
    @Environment(\.modelContext) private var modelContext
    @Query(sort: \SavedNote.createdAt, order: .reverse) private var notes: [SavedNote]
    @State private var draft = ""

    var body: some View {
        NavigationStack {
            List {
                ForEach(notes) { note in
                    Text(note.text)
                }
                .onDelete { offsets in
                    for index in offsets {
                        modelContext.delete(notes[index])
                    }
                }
            }
            .navigationTitle("笔记")
            .toolbar {
                ToolbarItem(placement: .primaryAction) {
                    Button("保存", systemImage: "plus") {
                        let text = draft.trimmingCharacters(in: .whitespacesAndNewlines)
                        guard !text.isEmpty else { return }
                        modelContext.insert(SavedNote(text: text))
                        try? modelContext.save()
                        draft = ""
                    }
                }
            }
            .safeAreaInset(edge: .bottom) {
                TextField("新笔记", text: $draft)
                    .textFieldStyle(.roundedBorder)
                    .padding()
            }
        }
    }
}

#Preview {
    SwiftDataCase()
        .modelContainer(for: SavedNote.self, inMemory: true)
}
```

验收：重启后数据仍存在；删除、保存失败和重复提交可恢复；查询不阻塞主线程。

## 案例7：手势与动画

```swift
import SwiftUI

struct GestureAnimationCase: View {
    @State private var dragOffset: CGSize = .zero
    @State private var expanded = false

    var body: some View {
        VStack {
            RoundedRectangle(cornerRadius: 20)
                .fill(expanded ? Color.orange : Color.blue)
                .frame(width: expanded ? 220 : 120, height: expanded ? 220 : 120)
                .offset(dragOffset)
                .gesture(
                    DragGesture()
                        .onChanged { dragOffset = $0.translation }
                        .onEnded { value in
                            withAnimation(.spring) {
                                dragOffset = value.translation.width > 100
                                    ? CGSize(width: 220, height: 0)
                                    : .zero
                            }
                        }
                )

            Button(expanded ? "收起" : "展开") {
                withAnimation(.spring(duration: 0.35)) {
                    expanded.toggle()
                }
            }
        }
        .animation(.default, value: expanded)
        .accessibilityAction(.activate) {
            expanded.toggle()
        }
    }
}
```

验收：手势、按钮和无障碍操作具有等价结果；取消或失败后状态回到安全位置。

## 案例8：可测试状态与预览

```swift
enum ArticleState: Equatable {
    case loading
    case empty
    case loaded([String])
    case failed(String)
}

struct ArticleStateView: View {
    let state: ArticleState

    var body: some View {
        switch state {
        case .loading:
            ProgressView()
        case .empty:
            ContentUnavailableView("暂无文章",
                systemImage: "doc",
                description: Text("稍后再试"))
        case .loaded(let titles):
            List(titles, id: \.self) { title in
                Text(title)
            }
        case .failed(let message):
            ContentUnavailableView("加载失败",
                systemImage: "exclamationmark.triangle",
                description: Text(message))
        }
    }
}

#Preview("加载中") {
    ArticleStateView(state: .loading)
}

#Preview("成功") {
    ArticleStateView(state: .loaded(["Swift", "SwiftUI"]))
}

#Preview("失败") {
    ArticleStateView(state: .failed("网络不可用"))
}
```

验收：每个状态都可独立预览；快照测试不依赖真实网络；失败文案和重试入口可本地化。
