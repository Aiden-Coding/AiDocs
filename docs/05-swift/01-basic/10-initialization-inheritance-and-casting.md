---
sidebar_position: 10
---

# 初始化、继承与类型转换

本章补齐类型生命周期和类继承体系：结构体初始化、类初始化链、反初始化、继承、重写与类型转换。

## 1. 类初始化链

指定初始化器负责初始化全部存储属性；便利初始化器必须委托到同一类型的指定初始化器：

```swift
class User {
    let id: UUID
    var name: String

    init(id: UUID, name: String) {
        self.id = id
        self.name = name
    }

    convenience init(name: String) {
        self.init(id: UUID(), name: name)
    }
}
```

子类初始化遵循两阶段规则：

1. 初始化所有继承和新增的存储属性。
2. 可选地调用父类初始化器之前，不能访问 `self` 的继承方法或属性。

```swift
class Admin: User {
    var level: Int

    init(id: UUID, name: String, level: Int) {
        self.level = level
        super.init(id: id, name: name)
    }
}
```

## 2. 默认、可失败与必需初始化器

值类型可使用成员初始化器；自定义指定初始化器会改变自动生成的成员初始化器可见性：

```swift
struct ServerConfig {
    let host: String
    let port: Int
}

let config = ServerConfig(host: "127.0.0.1", port: 8080)
```

可失败初始化器表示有效状态无法建立：

```swift
struct URLConfig {
    let url: URL

    init?(rawURL: String) {
        guard let url = URL(string: rawURL) else { return nil }
        self.url = url
    }
}
```

跨模块继承的父类初始化器若标记 `required`，子类必须实现：

```swift
class Service {
    required init() {}
}

class HTTPService: Service {
    required init() {}
}
```

## 3. deinit 与资源释放

只有类能声明反初始化器。`deinit` 不应作为业务事务提交点，因为对象是否立即释放取决于生命周期和引用图：

```swift
class FileSession {
    init() {
        print("打开会话")
    }

    deinit {
        print("关闭会话")
    }
}
```

资源应提供显式 `close()`、取消或作用域控制；类之间的强引用环会阻止 `deinit` 被调用。

## 4. 继承、重写与多态

```swift
class Shape {
    var area: Double { 0 }

    func draw() {
        print("绘制形状")
    }
}

class Rectangle: Shape {
    let width: Double
    let height: Double

    init(width: Double, height: Double) {
        self.width = width
        self.height = height
    }

    override var area: Double { width * height }

    override func draw() {
        print("绘制矩形")
    }
}

let shape: Shape = Rectangle(width: 10, height: 20)
shape.draw()
```

使用 `final` 阻止继承或重写。若需要组合能力而不是层级复用，优先使用协议与结构体。

## 5. 类型转换

| 操作 | 含义 |
|---|---|
| `as` | 编译期已知可转换或协议桥接 |
| `as?` | 返回可选值，转换失败为 `nil` |
| `as!` | 强制转换，失败触发运行时异常 |
| `is` | 检查运行时类型或协议遵循 |

```swift
let value: Any = Rectangle(width: 2, height: 3)

if let rectangle = value as? Rectangle {
    print(rectangle.area)
}

if value is Rectangle {
    print("是 Rectangle")
}
```

协议转换用于检查类型是否遵循协议：

```swift
protocol Drawable {
    func draw()
}

if let drawable = value as? Drawable {
    drawable.draw()
}
```

避免把强制转换 `as!` 放在边界外部。解析用户输入、网络响应或插件数据时，优先使用 `as?` 和校验。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
