---
sidebar_position: 12
---

# SwiftUI 全栈课程项目

本项目串联 Foundation、URLSession、async/await、SwiftUI、SwiftData、测试和诊断。

## 项目目标

构建一个离线优先的文章阅读应用：

- 列表和详情页。
- 网络分页加载。
- 本地缓存与收藏。
- 加载、空数据、错误和重试。
- 搜索和排序。
- 深色模式和无障碍支持。

## 应用入口

```swift
import SwiftData
import SwiftUI

@main
struct ArticleApp: App {
    @State private var path: [ArticleRoute] = []

    var body: some Scene {
        WindowGroup {
            NavigationStack(path: $path) {
                ArticleListView()
                    .navigationDestination(for: ArticleRoute.self) { route in
                        switch route {
                        case .detail(let id):
                            ArticleDetailView(id: id)
                        }
                    }
            }
        }
        .modelContainer(for: SavedArticle.self)
    }
}

enum ArticleRoute: Hashable {
    case detail(Int)
}
```

应用入口只负责组合根容器、持久化容器和顶层路由，不直接执行网络或数据库逻辑。

## 第一阶段：领域模型

```swift
import Foundation

struct Article: Codable, Identifiable, Sendable {
    let id: Int
    let title: String
    let summary: String
    let publishedAt: Date
}

enum ArticleError: Error {
    case invalidURL
    case network
    case decoding
}
```

验收：

- 模型与 JSON 映射分离。
- 日期和未知字段策略明确。
- 模型不引用 SwiftUI 类型。

## 第二阶段：Repository

```swift
protocol ArticleRepository: Sendable {
    func fetchArticles(page: Int) async throws -> [Article]
}

struct APIArticleRepository: ArticleRepository {
    let session: URLSession
    let baseURL: URL

    func fetchArticles(page: Int) async throws -> [Article] {
        let url = baseURL.appending(path: "articles")
        let (data, response) = try await session.data(from: url)
        guard let http = response as? HTTPURLResponse,
              (200...299).contains(http.statusCode) else {
            throw ArticleError.network
        }
        return try JSONDecoder().decode([Article].self, from: data)
    }
}
```

`URLSession` 与 JSON 解码属于 Repository，不应直接散落在 View。

## 第三阶段：持久化

使用 SwiftData 保存收藏或离线快照：

```swift
import SwiftData

@Model
final class SavedArticle {
    @Attribute(.unique) var id: Int
    var title: String
    var summary: String

    init(article: Article) {
        id = article.id
        title = article.title
        summary = article.summary
    }
}
```

远端数据与持久化实体可以分离。网络模型负责传输，数据库模型负责存储和查询。

## 第四阶段：状态与视图

```swift
@MainActor
@Observable
final class ArticleListModel {
    var articles: [Article] = []
    var isLoading = false
    var errorMessage: String?

    private let repository: any ArticleRepository

    init(repository: any ArticleRepository) {
        self.repository = repository
    }

    func load() async {
        isLoading = true
        defer { isLoading = false }

        do {
            articles = try await repository.fetchArticles(page: 1)
            errorMessage = nil
        } catch {
            errorMessage = "加载失败，请重试"
        }
    }
}
```

View 只负责展示状态和发送意图，不直接构造和持有 Repository 实现。

## 第五阶段：测试

使用 Swift Testing 测试：

```swift
import Testing

@Test
func loadFailureKeepsErrorState() async {
    let model = await ArticleListModel(repository: FailingRepository())
    await model.load()
    #expect(model.errorMessage != nil)
    #expect(model.articles.isEmpty)
}
```

测试矩阵：

- 正常解码。
- 网络失败。
- 取消任务。
- 空列表。
- 重试成功。
- 收藏持久化。
- 无障碍与深色模式人工验收。

## 第六阶段：诊断

检查：

- `body` 是否重复评估。
- 列表滚动是否卡主线程。
- 下载失败是否已取消。
- SwiftData 查询是否阻塞 UI。
- 页面退出后任务或订阅是否释放。

使用 Time Profiler、SwiftUI Profiler、Leaks、Thread Sanitizer 和完整并发检查。

## 验收清单

- [ ] 启动后加载网络或缓存数据。
- [ ] 错误与重试可恢复。
- [ ] 收藏和离线缓存可持久化。
- [ ] 任务取消不会更新已离开的页面。
- [ ] Repository、Model、持久化与视图边界清晰。
- [ ] 最少覆盖正常、失败、取消、空数据和持久化。
- [ ] 主线程卡顿和重复渲染已诊断。
- [ ] 应用入口只组合根视图、路由和持久化容器。
- [ ] 至少支持列表、详情、深层链接和返回栈恢复。
- [ ] Loading、Empty、Success、Error 和取消状态均可预览。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
