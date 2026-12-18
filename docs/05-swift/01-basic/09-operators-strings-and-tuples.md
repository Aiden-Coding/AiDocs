---
sidebar_position: 9
---

# 运算符、字符串、元组与下标

本章补齐基础语言中常用但容易语义混淆的部分：运算符重载、Unicode 字符串、正则匹配、元组和自定义下标。

## 1. 运算符与优先级

Swift 运算符是类型定义的函数。内置运算符不可随意改变优先级组，但可为自定义类型实现等价、算术和比较运算：

```swift
struct Vector2D: Equatable {
    var x: Double
    var y: Double

    static func + (lhs: Vector2D, rhs: Vector2D) -> Vector2D {
        Vector2D(x: lhs.x + rhs.x, y: lhs.y + rhs.y)
    }
}

let distance = Vector2D(x: 3, y: 4) + Vector2D(x: 1, y: 2)
```

自定义运算符只有在确实能提高领域表达力时才值得引入：

```swift
infix operator <|>: MultiplicationPrecedence

func <|> (lhs: Int, rhs: Int) -> Int {
    lhs * rhs
}
```

业务代码优先使用命名函数，避免自定义运算符降低可读性。

## 2. 字符串与 Unicode

Swift 的 `Character` 表示扩展字素簇，可能由多个 Unicode 标量组成：

```swift
let text = "e\u{301}" // e + 组合音标
print(text.count) // 1 个 Character
print(text.utf8.count)
```

字符串按字符范围索引，不支持整数下标：

```swift
let name = "Swift"
let start = name.startIndex
let end = name.index(start, offsetBy: 3)
print(name[start..<end])
```

字符串切片通常是 `Substring`。需要长期持有时，显式转换为 `String`。

```swift
let firstWord = String(name.prefix(5))
```

## 3. 格式化与正则

```swift
let price = 19.5
let formatted = String(format: "%.2f 元", price)
```

`String(format:)` 在 Apple 平台依赖 Foundation。跨平台业务优先使用 `FormatStyle`：

```swift
import Foundation

let localePrice = price.formatted(.currency(code: "CNY").locale(Locale(identifier: "zh_CN")))
```

Swift 5.7+ 可使用原生 Regex：

```swift
let emailRegex = /[\w.-]+@[\w.-]+\.\w+/

if let match = "a@example.com".firstMatch(of: emailRegex) {
    print(match.output)
}
```

Regex 表达式为编译期类型，并可传递和组合。服务器输入校验仍应结合长度限制、归一化和业务规则。

## 4. 元组

元组适合临时组合少量局部值，不适合替代长期领域模型：

```swift
let position = (x: 10, y: 20)
print(position.x)

let (x, y) = position
```

元组能作为函数返回值，但无法公开关联标签给类型系统之外的领域 API：

```swift
func parse(_ input: String) -> (success: Bool, count: Int) {
    let count = input.count
    return (count > 0, count)
}
```

字段持续增加、需要 Codable、协议和复用时，应改用结构体。

## 5. 下标

下标为类型实例提供方括号访问：

```swift
struct Grid {
    private var values: [[Int]]

    subscript(row: Int, column: Int) -> Int {
        get {
            values[row][column]
        }
        set {
            values[row][column] = newValue
        }
    }
}
```

下标应保持低复杂度并校验越界。对于集合类容器，应考虑越界的异常语义，并避免在下标中执行网络或持久化副作用。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
