---
sidebar_position: 11
---

# 扩展与类型体系

扩展可以为现有类型增加能力，而协议和泛型约束则决定这些能力何时可用。本章补齐基础类型体系与代码组织关系。

## 1. 类型扩展

扩展可添加计算属性、方法、下标、嵌套类型、初始化器和协议遵循：

```swift
extension Int {
    var isEven: Bool {
        self % 2 == 0
    }

    func clamped(to range: ClosedRange<Int>) -> Int {
        min(max(self, range.lowerBound), range.upperBound)
    }
}

print(18.isEven)
print(12.clamped(to: 1...10))
```

扩展不能为已有类型添加存储属性，也不能覆盖已有方法实现。

## 2. 构造便捷能力

扩展中的便利初始化器可简化调用：

```swift
extension URL {
    init?(_ string: String) {
        self.init(string: string)
    }
}

let url = URL("https://swift.org")
```

为扩展中的类型添加初始化器时，仍需遵守该类型的初始化规则和访问控制约束。

## 3. 协议遵循与默认实现

```swift
protocol IdentifiableEntity {
    var entityID: String { get }
}

struct Document: IdentifiableEntity {
    let entityID: String
}

extension IdentifiableEntity {
    var displayName: String {
        entityID
    }
}
```

协议扩展中的方法有静态派发和动态派发区别：声明在协议中的要求可由具体类型重写并通过 `any` 类型调用；只存在于协议扩展中的方法主要按静态约束派发。

## 4. 带约束的扩展

```swift
extension Array where Element: Comparable {
    func isSorted() -> Bool {
        elementsEqual(self.sorted())
    }
}

print([1, 2, 3].isSorted())
```

带约束的扩展适合提供只对特定元素类型成立的能力。不要把无关约束塞进核心类型。

## 5. 条件遵循

泛型类型可在条件满足时遵循协议：

```swift
struct Box<Value> {
    let value: Value
}

extension Box: Equatable where Value: Equatable {}
```

只有 `Value` 可比较时，`Box<Value>` 才遵循 `Equatable`：

```swift
let first = Box(value: 1)
let second = Box(value: 1)
print(first == second)
```

## 6. 泛型约束与主关联类型

```swift
protocol Repository<Item> {
    associatedtype Item

    func find(id: Int) -> Item?
}

struct MemoryRepository<Item>: Repository {
    private var storage: [Int: Item] = [:]

    func find(id: Int) -> Item? {
        storage[id]
    }
}
```

Swift 支持使用协议名后的主关联类型表达泛型：

```swift
func load(from repository: any Repository<String>) -> String? {
    repository.find(id: 1)
}
```

主关联类型语法的可用性取决于 Swift 工具链版本；跨版本使用时应明确最低 Swift 版本。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
