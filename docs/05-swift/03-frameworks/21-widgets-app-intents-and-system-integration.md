---
title: Widgets、App Intents与系统集成
sidebar_position: 21
---

# Widgets、App Intents与系统集成

Widget 和系统动作把应用能力暴露给主屏幕、锁屏、Spotlight、Siri 和快捷指令。

## Widget

Widget 应使用小、可预测的数据快照。

```swift
import WidgetKit
import SwiftUI

struct MyWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "Summary", provider: Provider()) { entry in
            SummaryView(entry: entry)
        }
    }
}
```

时效性由 Timeline 决定：

- 过期后由系统刷新或占位。
- 下载数据应缓存。
- 不在界面重绘中执行网络请求。
- 共享容器和深层链接应保持稳定。

## App Intents

```swift
import AppIntents

struct OpenToday: AppIntent {
    static let title: LocalizedStringResource = "打开今日任务"

    func perform() async throws -> some IntentResult {
        .result()
    }
}
```

Intent 参数应类型明确，副作用应幂等，可撤销的动作应提供反向操作。

## 交互扩展

- Siri 和快捷指令：使用 App Shortcuts 和参数摘要。
- Share/Action Extension：接收限定类型并快速完成。
- URL Scheme / Universal Links：统一深层链接解析。
- Spotlight：按索引生命周期更新可搜索内容。
- Live Activity：展示短时、可取消的实时状态。

## 完成标准

- 能创建静态或动态 Widget Timeline。
- 能使用共享容器传递必要快照。
- 能实现 App Intent、深层链接和撤销语义。
- 能说明系统何时渲染、刷新或终止扩展进程。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
