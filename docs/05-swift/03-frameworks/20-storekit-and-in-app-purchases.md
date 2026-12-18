---
title: StoreKit与应用内购买
sidebar_position: 20
---

# StoreKit与应用内购买

应用内购买涉及产品配置、交易验证、订阅状态和恢复机制。

## 产品加载

```swift
import StoreKit

func loadProducts(ids: Set<String>) async throws -> [Product] {
    try await Product.products(for: ids)
}
```

产品类型包括消耗型、非消耗型、自动续订订阅和非续订订阅。

## 购买与交易监听

每个应用启动时监听交易更新：

```swift
for await result in Transaction.updates {
    if case let .verified(transaction) = result {
        await grantEntitlement(for: transaction)
        await transaction.finish()
    }
}
```

必须区分验签成功和验签失败。已完成交易不应重复授权；不可取消的结果应持久化去重标识。

## 订阅状态

订阅状态至少包括：

- 生效中。
- 宽限期。
- 续订失败。
- 已取消但仍在有效期。
- 用户主动退款或撤销。

使用 `Transaction.currentEntitlements` 和 StoreKit 状态 API，而非只依赖本地内存。

## 服务端与隐私

- App Store Server API 可用于退款、续订、通知和审计。
- 不在客户端保存永久共享密钥或私钥。
- 购买前展示本地化价格、周期和取消信息。
- 服务端授权应重新验签并防止重放。

## 完成标准

- 能加载产品、购买商品和监听交易。
- 能区分验签成功、失败和未知交易。
- 能实现恢复购买和订阅状态机。
- 能说明退款、续订、宽限期和撤销处理。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
