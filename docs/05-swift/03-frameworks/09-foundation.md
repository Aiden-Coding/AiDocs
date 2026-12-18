---
sidebar_position: 9
---

# Foundation 基础框架

Foundation 提供文件、日期、时区、格式化、网络类型、序列化和通知等跨平台基础能力，是多数 Swift 应用的标准支撑层。

## 1. Date、Calendar 与 TimeZone

`Date` 表示绝对时间点；展示时再结合 `Calendar`、`TimeZone` 和用户 Locale：

```swift
import Foundation

let now = Date()
var calendar = Calendar(identifier: .gregorian)
calendar.timeZone = TimeZone(identifier: "Asia/Shanghai")!

let components = calendar.dateComponents([.year, .month, .day], from: now)
let tomorrow = calendar.date(byAdding: .day, value: 1, to: now)
```

不要用时区的格式化输出反推绝对时间。持久化跨地区时间时优先保存 `Date`、时间戳或 ISO 8601 字符串，并明确时区策略。

## 2. Locale 与格式化

```swift
let currency = 1284.5.formatted(
    .currency(code: "CNY")
    .locale(Locale(identifier: "zh_CN"))
)

let dateText = now.formatted(
    .dateTime
    .year()
    .month()
    .day()
    .locale(Locale(identifier: "zh_CN"))
)
```

格式化展示不应作为持久化或计算依据。比较、排序和存储应使用结构化值。

## 3. URL 与 URLComponents

```swift
var components = URLComponents()
components.scheme = "https"
components.host = "api.example.com"
components.path = "/users"
components.queryItems = [
    URLQueryItem(name: "page", value: "2"),
    URLQueryItem(name: "search", value: "swift")
]

let url = components.url
```

不要手工拼接未经编码的 URL 查询参数。使用 `URLComponents` 和 `URLQueryItem` 自动处理百分号编码。

## 4. Data 与 JSON

```swift
struct User: Codable {
    let id: Int
    let name: String
}

let json = #"{"id":1,"name":"Alice"}"#.data(using: .utf8)!
let decoder = JSONDecoder()
decoder.keyDecodingStrategy = .convertFromSnakeCase

let user = try decoder.decode(User.self, from: json)
```

缺失字段、类型不符、未知字段和空值应由具体模型策略处理。不要把所有 JSON 转成 `[String: Any]` 后继续在业务层传递。

## 5. FileManager 与文件 URL

```swift
let fileManager = FileManager.default
let directory = fileManager.urls(
    for: .documentDirectory,
    in: .userDomainMask
)[0]

let fileURL = directory.appendingPathComponent("profile.json")
try json.write(to: fileURL, options: .atomic)
```

文档目录适合用户可见数据；缓存目录适合可重建数据；临时目录适合短生命周期内容。

## 6. NotificationCenter

```swift
import Combine
import UIKit

NotificationCenter.default.publisher(
    for: UIApplication.didEnterBackgroundNotification
)
.sink { _ in
    print("进入后台")
}
```

现代观察者应保存订阅并在生命周期结束时取消。UIKit 通知处理应回到主线程并避免在通知回调中执行重活。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
