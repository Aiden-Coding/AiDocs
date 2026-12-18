---
title: 区间、相等、恒等与集合进阶
sidebar_position: 14
---

# 区间、相等、恒等与集合进阶

本章补齐区间运算、相等语义、引用恒等和集合底层选择。

## 区间运算符

```swift
let closed = 1...5
let halfOpen = 1..<5
let fromOne = 1...
let throughFive = ...5
```

- 闭区间包含上界。
- 半开区间适合数组切片和长度区间。
- 单侧区间适合连续序列，但必须确认目标类型支持该区间。

字符串索引不可跨字符串直接转换；使用相同字符串的对应索引。

## 相等与恒等

值类型通常遵循 `Equatable`，引用类型可同时实现值语义或恒等语义。

```swift
struct User: Equatable, Hashable {
    let id: UUID
    var name: String
}

final class Session {}

let left = Session()
let right = left

left === right
left !== Session()
```

使用 `==` 描述值相等，使用 `===` 描述引用指向同一实例。字典键应遵循稳定且一致的 `Hashable`。

## 高阶集合操作

常用操作应保持短小、可组合且避免重复遍历：

```swift
let names = users
    .filter { $0.isActive }
    .map(\.name)
    .sorted()

let total = products.reduce(0) { $0 + $1.price }
```

延迟序列适合处理大数据流，但不要在重复遍历时依赖可变副作用。

集合选择：

- `Array`：有序、随机访问、批量追加。
- `Dictionary`：按键查找。
- `Set`：成员关系和去重。
- `Range`：数值区间和边界表达。
- 自定义 `Sequence` / `Collection`：稳定下标语义和惰性遍历。

## 字典与排序边界

字典的合并、默认值和分组应明确处理重复键。

```swift
let grouped = Dictionary(grouping: users, by: \.department)
let count = counts["admin", default: 0]
```

排序基于比较器，原地变更使用 `sort`，返回新集合使用 `sorted`。

## 完成标准

- 能正确选择闭区间、半开区间和单侧区间。
- 能解释 `Equatable`、`Hashable`、`==` 和 `===` 的区别。
- 能组合集合高阶函数并分析遍历复杂度。
- 能为领域数据选择合适集合。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
