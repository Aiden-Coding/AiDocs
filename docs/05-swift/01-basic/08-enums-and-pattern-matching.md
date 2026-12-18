---
sidebar_position: 8
---

# 枚举与模式匹配

枚举（Enum）不仅是有限状态集合，也能承载关联数据、提供计算属性、实现协议和递归结构。配合模式匹配，可以让状态处理保持穷尽和类型安全。

## 1. 基础枚举与关联值

```swift
enum OrderState {
    case pending
    case paid(amount: Decimal)
    case shipped(trackingNumber: String)
    case cancelled(reason: String)
}

func describe(_ state: OrderState) -> String {
    switch state {
    case .pending:
        return "等待支付"
    case .paid(let amount):
        return "已支付 \(amount)"
    case .shipped(let trackingNumber):
        return "已发货，运单 \(trackingNumber)"
    case .cancelled(let reason):
        return "已取消：\(reason)"
    }
}
```

枚举可以拥有方法和计算属性，但不能存储可变实例属性。关联值属于该枚举项，不属于整个枚举实例。

## 2. 原始值与可选原始值

原始值适合与外部协议、持久化标识或配置数据映射：

```swift
enum HTTPMethod: String {
    case get = "GET"
    case post = "POST"
    case delete = "DELETE"
}

enum Priority: Int {
    case low = 1
    case medium
    case high
}

let method = HTTPMethod(rawValue: "POST")
print(method ?? .get)
```

`rawValue` 初始化器返回可选值。原始值类型可以是 `String`、字符或符合协议约束的数值；关联值枚举不能同时用原始值语义。

## 3. 模式匹配

除了 `switch`，还可在条件语句中匹配关联值：

```swift
let state = OrderState.shipped(trackingNumber: "SF123")

if case .shipped(let trackingNumber) = state {
    print(trackingNumber)
}

guard case .paid(let amount) = state else {
    return
}
print(amount)
```

元组模式可同时匹配多个状态：

```swift
let response: (status: Int, body: Data?) = (200, nil)

switch response {
case (200..., .some(let body)):
    print(body.count)
case (200..<300, nil):
    print("成功但无响应体")
case (400..., _):
    print("请求参数或权限错误")
default:
    print("其他状态")
}
```

## 4. 递归枚举与间接存储

递归类型必须在递归路径上使用 `indirect` 或引用类型，避免枚举布局无限递归：

```swift
indirect enum JSONValue {
    case number(Double)
    case string(String)
    case array([JSONValue])
    case object([String: JSONValue])
    case null
}

enum SingleLinkedNode {
    indirect case node(value: Int, next: SingleLinkedNode?)
}
```

优先使用标准库的可选、数组和字典模型结构。只有在递归值确实属于业务语义时，再引入递归枚举。

## 5. 实用枚举能力

`CaseIterable` 可枚举无关联值的所有 case：

```swift
enum Theme: String, CaseIterable, Codable {
    case system
    case light
    case dark
}

print(Theme.allCases.count)
```

:::tip 枚举演进
业务枚举不要盲目使用默认分支。对密封状态逐个匹配时，新增枚举项会触发编译器报错，强制审查所有分支。

跨模块或外部库可能新增 case 时，可谨慎使用 `@unknown default` 保留未来兼容性：

```swift
switch someExternalEnum {
case .known:
    break
@unknown default:
    break
}
```
:::

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
