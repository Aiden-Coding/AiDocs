---
title: Core Data持久化与迁移
sidebar_position: 17
---

# Core Data持久化与迁移

Core Data 是兼容性强的 Apple 对象图、持久化和查询框架。新项目可根据同步和平台需求选择 SwiftData。

## 容器与上下文

```swift
import CoreData

final class PersistenceController {
    static let shared = PersistenceController()
    let container: NSPersistentContainer

    init(inMemory: Bool = false) {
        container = NSPersistentContainer(name: "Model")
        if inMemory {
            container.persistentStoreDescriptions.first?.url =
                URL(fileURLWithPath: "/dev/null")
        }
        container.loadPersistentStores { _, error in
            if let error {
                fatalError("Core Data load failed: \(error)")
            }
        }
        container.viewContext.automaticallyMergesChangesFromParent = true
    }
}
```

主要隔离规则：

- UI 使用 `viewContext`。
- 后台写入使用独立私有上下文。
- 保存后合并对象变更，不跨线程传递托管对象。
- `NSManagedObject` ID 可跨上下文安全传递。

## 获取与批量操作

```swift
let request = Item.fetchRequest()
request.predicate = NSPredicate(format: "isCompleted == %@", NSNumber(value: false))
request.sortDescriptors = [NSSortDescriptor(key: "createdAt", ascending: false)]
request.fetchBatchSize = 50
```

批量更新和删除适合大量对象；执行后清理或合并受影响上下文。

## 模型迁移

- 轻量迁移适合字段和实体的兼容演进。
- 自定义迁移适合拆分、合并、加密或复杂值转换。
- 发布前验证从旧版本直接和跨多个版本升级。
- 迁移失败应保留诊断信息和恢复入口。

## 完成标准

- 能配置容器、上下文和持久化存储。
- 能使用谓词、排序、批量读取和后台保存。
- 能解释对象图、托管对象和持久化存储的区别。
- 能制定轻量迁移和自定义迁移策略。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
