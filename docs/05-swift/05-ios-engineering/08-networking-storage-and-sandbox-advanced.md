---
sidebar_position: 8
---

# 沙盒、存储选型与网络进阶

真实生产环境下的 iOS 应用需要正确管理本地文件生命周期、在多种持久化方案间权衡，并处理弱网、缓存、断点续传、实时通信与证书校验等进阶网络需求。

## 1. iOS 沙盒目录体系

每个 iOS 应用运行在独立的沙盒中，关键目录职责如下：

| 目录 | 路径获取方式 | 是否参与 iCloud/iTunes 备份 | 典型用途 |
| --- | --- | --- | --- |
| `Documents/` | `.documentDirectory` | 是（默认） | 用户生成且不可再生的重要文档 |
| `Library/Application Support/` | `.applicationSupportDirectory` | 是（默认） | 数据库文件（SwiftData/Core Data/SQLite）、业务配置 |
| `Library/Caches/` | `.cachesDirectory` | 否 | 网络缓存、图片缓存、可重新下载的离线包（系统存储紧张时可能被清理） |
| `tmp/` | `NSTemporaryDirectory()` | 否 | 临时文件，应用退出或系统回收时会被清理 |
| App Group 共享目录 | `containerURL(forSecurityApplicationGroupIdentifier:)` | 否 | 主 App 与 Widget / Notification Extension 之间共享数据 |

:::tip 避免大文件误进 iCloud 备份
若因业务需要必须在 `Documents` 或 `Application Support` 存放可重新生成的较大文件，需设置 `URLResourceValues.isExcludedFromBackup = true`，否则可能导致 App Store 审核被拒。
:::

## 2. 本地存储选型对比

| 方案 | 底层机制 | 适用场景 | 不适用场景 |
| --- | --- | --- | --- |
| `UserDefaults` | plist 文件（内存常驻缓存） | 小量用户偏好设置、功能开关 | 敏感信息（Token/密码）、大数组或大 JSON |
| `Keychain` | 加密数据库（硬件辅助保护） | Token、私钥、密码、设备凭据 | 大容量业务数据、高频读写缓存 |
| `FileManager` + `Codable` | JSON/二进制文件 | 轻量离线快照、小规模配置缓存 | 复杂多条件查询、高频并发部分更新 |
| `SwiftData` / `Core Data` | 对象图 + SQLite | 结构化关系型数据、iCloud 同步 | 跨平台复用、极致自定义 SQL 调优 |
| `SQLite` / `GRDB` | 关系型数据库 | 大数据量、复杂联表查询、全文检索（FTS5）、跨平台 | 极简 KV 配置 |
| `MMKV` | mmap 内存映射 + Protobuf | 高频 KV 读写、启动配置、跨进程缓存 | 关系型查询与明文敏感凭据（未加密时） |

## 3. 网络层进阶能力

### 3.1 `URLCache` 与 HTTP 缓存

- `URLSession` 默认支持基于 `Cache-Control`、`ETag`、`Last-Modified` 的标准 HTTP 缓存。
- 可通过自定义 `URLCache(memoryCapacity:diskCapacity:)` 限制内存与磁盘配额，或按接口策略设置 `request.cachePolicy`（如 `.returnCacheDataElseLoad`、`.reloadIgnoringLocalCacheData`）。

### 3.2 大文件下载与断点续传

- 使用 `URLSessionDownloadTask` 下载大文件（流式写盘，避免直接 `data(for:)` 将几百 MB 数据加载进内存）。
- 暂停或失败时调用 `cancel(byProducingResumeData:)` 获取 `resumeData` 并持久化；恢复时使用 `session.downloadTask(withResumeData:)` 继续下载。
- 若需应用切到后台仍保持下载，应使用 `URLSessionConfiguration.background(withIdentifier:)` 并处理 AppDelegate 中的 `handleEventsForBackgroundURLSession`。

### 3.3 实时通信：WebSocket 与 SSE

- **WebSocket**：`URLSession.shared.webSocketTask(with: url)` 提供全双工通信，适合聊天、实时行情、协作白板。需自行设计心跳保活（`sendPing`）、指数退避重连与前后台切换策略。
- **SSE（Server-Sent Events）**：基于单向 HTTP 长连接逐行推送文本事件（如 AI 对话流式输出），可通过 `URLSession.shared.bytes(for: request)` 配合 `bytes.lines` 实现简洁的 `AsyncSequence` 消费。

### 3.4 证书校验与 Pinning 实践

对于金融、政企等高安全场景，可在 `URLSessionDelegate` 的 `urlSession(_:didReceive:completionHandler:)` 中校验证书公钥指纹（Public Key Pinning），比绑定整张叶子证书更利于平滑轮换。务必同时内置**主用 + 备用**公钥哈希，避免证书到期导致全局断网。

## 完成自查

- 能准确说明 `Documents`、`Application Support`、`Caches`、`tmp` 和 App Group 的备份与清理规则。
- 能根据数据量、查询复杂度、安全性和跨平台需求选择合适存储方案。
- 能说明 `URLSessionDownloadTask` 断点续传与后台下载的基本流程。
- 能区分 WebSocket 与 SSE 的适用场景。
