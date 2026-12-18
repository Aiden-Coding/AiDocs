---
title: CloudKit同步与冲突
sidebar_position: 18
---

# CloudKit同步与冲突

CloudKit 提供账户、容器、数据库、记录和订阅能力。同步模块应隔离网络状态和本地持久化状态。

## 数据库与记录

```swift
import CloudKit

let container = CKContainer(identifier: "iCloud.example.app")
let database = container.privateCloudDatabase

let record = CKRecord(recordType: "Item")
record["title"] = "Read Swift guide" as CKRecordValue

try await database.save(record)
```

使用可选包裹调用版本，避免假设账户一定可用。

## 增量同步

同步至少包含：

- 服务器变更令牌。
- 本地脏数据队列。
- 上传重试和退避。
- 冲突解决策略。
- 订阅或后台拉取入口。

设备离线时先持久化本地变更，再进入同步队列。

## 冲突策略

常见策略：

- 客户端最后写入：实现简单，可能丢失并发字段。
- 字段级合并：保留非冲突字段，但需要版本语义。
- 用户选择：适合无法安全合并的数据。
- 单一所有者：适合账户、会话或设备配置。

每条同步数据应记录修改时间、设备标识和版本来源。

## 隐私与账户

- 失败区分未登录、权限不足和网络不可达。
- 不把敏感凭据放入 CKRecord。
- 应用删除、账户注销和共享退出应触发本地清理。
- 尊重用户的同步开关和数据可删除性。

## 完成标准

- 能保存、读取、删除和订阅 CloudKit 记录。
- 能实现离线脏数据队列。
- 能处理服务器变更令牌和冲突。
- 能说明共享数据库、私有数据库和公开数据库差异。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
