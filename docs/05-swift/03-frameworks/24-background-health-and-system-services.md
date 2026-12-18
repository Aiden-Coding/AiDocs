---
title: 后台任务、健康与系统服务
sidebar_position: 24
---

# 后台任务、健康与系统服务

后台执行、健康数据、认证和图表能力需要同时处理权限、生命周期、成本和系统策略。

## 后台任务

```swift
import BackgroundTasks

func registerRefreshTask() {
    BGTaskScheduler.shared.register(
        forTaskWithIdentifier: "example.app.refresh",
        using: nil
    ) { task in
        guard let refreshTask = task as? BGAppRefreshTask else {
            task.setTaskCompleted(success: false)
            return
        }

        scheduleRefresh()
        refreshTask.setTaskCompleted(success: true)
    }
}

func scheduleRefresh() {
    let request = BGAppRefreshTaskRequest(identifier: "example.app.refresh")
    request.earliestBeginDate = Date(timeIntervalSinceNow: 15 * 60)

    do {
        try BGTaskScheduler.shared.submit(request)
    } catch {
        print("Schedule failed: \(error)")
    }
}
```

后台任务应短、可取消、可重试，并在完成前持久化进度。不要假设系统每次都在预期时间执行。

## HealthKit

```swift
import HealthKit

let store = HKHealthStore()

func readSteps() async throws -> [HKSample] {
    guard let stepType = HKQuantityType.quantityType(forIdentifier: .stepCount) else {
        throw NSError(
            domain: "HealthKit",
            code: 1,
            userInfo: [NSLocalizedDescriptionKey: "Step count type unavailable"]
        )
    }
    try await store.requestAuthorization(toShare: [], read: [stepType])

    let predicate = HKQuery.predicateForSamples(
        withStart: .now.addingTimeInterval(-86400),
        end: .now,
        options: .strictStartDate
    )
    let descriptor = HKSampleQueryDescriptor(
        predicates: [.sample(type: stepType, predicate: predicate)],
        sortDescriptors: [SortDescriptor(\.startDate, order: .reverse)]
    )
    return try await descriptor.result(for: store)
}
```

健康数据是高度敏感数据：

- 单独申请读取或写入权限。
- 不在界面中推断用户诊断结论。
- 尊绝接权限拒绝和空数据。
- 避免未经用户授权的服务端上传。

## AuthenticationServices 与 Passkeys

使用 `ASAuthorizationController` 或平台提供的登录组件处理：

- Apple 登录。
- Passkeys 和关联域。
- OAuth 或 OpenID Connect。
- 会话刷新、注销和账户删除。

令牌只保存于钥匙串或受平台保护的凭据存储，不写入普通偏好设置。

## Swift Charts 与可视化

图表应在数据更新、空数据、异常值和无障碍场景下保持可读：

```swift
import Charts
import SwiftUI

struct StepChart: View {
    let values: [(Date, Double)]

    var body: some View {
        Chart(values, id: \.0) { date, count in
            BarMark(
                x: .value("Date", date),
                y: .value("Steps", count)
            )
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(
            values.isEmpty
                ? "No step data"
                : "Seven day step chart"
        )
    }
}
```

图表的视觉编码应通过文本摘要和可访问标签提供等价信息。

## 其他系统服务

按项目需求继续覆盖：

- Contact、Calendar、Reminder 授权和数据最小化。
- PhotoKit、相册创建和资产保存。
- GameKit 或 Family Controls 的平台约束。
- RealityKit 和 ARKit 的空间会话生命周期。
- HomeKit 的家庭数据和配件能力。
- CallKit、MusicKit 或 Speech 的专用会话恢复。

## 完成标准

- 能注册、调度和完成至少一种后台任务。
- 能处理后台任务超时、取消和持久化恢复。
- 能为健康或隐私数据实现权限、拒绝和空数据分支。
- 能说明认证令牌、图表可访问性和系统服务限制。
