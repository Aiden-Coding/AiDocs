---
title: 属性、方法与嵌套类型
sidebar_position: 13
---

# 属性、方法与嵌套类型

属性保存状态，方法封装行为。嵌套类型用于表达只属于外部类型的局部领域模型。

## 属性

`stored property` 保存值；`computed property` 根据其他状态计算值。

```swift
struct Temperature {
    var celsius: Double

    var fahrenheit: Double {
        get { celsius * 9 / 5 + 32 }
        set { celsius = (newValue - 32) * 5 / 9 }
    }

    static let absoluteZero = Temperature(celsius: -273.15)
}
```

常用属性类型：

- `lazy var`：首次读取后初始化。
- `weak` / `unowned`：引用语义属性；用于避免所有权环。
- `@mainActor`：隔离主线程状态；不应在普通模型中混合 UI 依赖。
- `static` / `class`：类型属性或可重写的类型级行为。
- property observer：`willSet` 和 `didSet`，用于同步派生状态或诊断无效写入。

不要在单个 computed property 中执行网络、文件、数据库或耗时工作。

## 方法

实例方法可读取和修改实例数据。值类型修改自身时使用 `mutating`。

```swift
struct Counter {
    private(set) var value = 0

    mutating func increment(by amount: Int = 1) {
        precondition(amount >= 0)
        value += amount
    }

    static func format(_ value: Int) -> String {
        value.formatted(.number)
    }
}
```

类型方法使用 `static`；允许协议重写的类型方法可使用 `class`。

## 下标

下标用于通过索引或键快速访问集合抽象。

```swift
struct Matrix {
    let rows: Int
    let columns: Int
    private var storage: [Int]

    subscript(row: Int, column: Int) -> Int {
        get {
            storage[row * columns + column]
        }
        set {
            storage[row * columns + column] = newValue
        }
    }
}
```

下标默认不应执行隐藏的耗时任务。

## 可选链与嵌套类型

可选链在任意节点为空时安全返回 `nil`。

```swift
struct Author {
    var profile: Profile?
}

struct Profile {
    var displayName: String?
}

let author: Author? = nil
let name = author?.profile?.displayName
```

嵌套类型可限制类型命名空间：

```swift
enum LoadingState {
    case idle
    case loading
    case content([Item])
    case failure(LoadingError)

    struct LoadingError: Error {
        let message: String
    }

    struct Item: Identifiable {
        let id: String
    }
}
```

## 完成标准

- 能区分存储属性、计算属性、类型属性和惰性属性。
- 能为值类型和引用类型选择合适的属性观察与方法实现。
- 能安全使用可选链、下标和嵌套类型。
- 能解释属性与方法的访问控制边界。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
