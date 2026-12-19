---
sidebar_position: 1
---

# Objective-C 混编与 Runtime 原理

现代 iOS 新项目普遍采用 Swift，但绝大多数中大型存量应用、系统底层框架和第三方 SDK 仍深度依赖 Objective-C。掌握 Swift 与 Objective-C 混编机制、方法派发差异以及 Objective-C Runtime 原理，是维护存量工程和排查底层问题的必备能力。

## 1. Swift 与 Objective-C 混编基础

### 1.1 双向调用配置

| 方向 | 桥接机制 | 常见位置与说明 |
| --- | --- | --- |
| Swift 调用 Objective-C | Bridging Header（`Project-Bridging-Header.h`） | 在 Xcode Build Settings 的 `Objective-C Bridging Header` 中配置头文件路径 |
| Objective-C 调用 Swift | 自动生成的 `ProductModuleName-Swift.h` | 仅暴露标记了 `@objc` 且继承自 `NSObject` 的类型与成员 |
| Swift Package 混编 | `module.modulemap` + C/OC Target | 一个 SPM Target 不能同时包含 Swift 和 OC 源码，需拆分 Target |

### 1.2 关键标注与可见性

- `@objc`：将 Swift 类、属性、方法暴露给 Objective-C Runtime，要求类型继承自 `NSObject` 或方法参数与返回值兼容 OC 类型。
- `@objcMembers`：批量将类及其扩展中的所有兼容成员暴露给 OC，可能增加二进制体积，建议按需标注。
- `dynamic`：强制通过 OC 消息派发（`objc_msgSend`）调用，而非 Swift 静态派发或 V-Table 派发，常用于 KVO 与 Method Swizzling。
- `@objc(CustomName)`：指定暴露给 OC 时的符号名，避免命名冲突并改善 OC 调用可读性。

```swift
import Foundation

@objc(LMLegacyLogger)
final class LegacyLogger: NSObject {
    @objc dynamic var logLevel: Int = 1

    @objc func log(message: String) {
        print("[Level \(logLevel)] \(message)")
    }
}
```

### 1.3 空值性与错误处理桥接

在 Objective-C 头文件中使用 `NS_ASSUME_NONNULL_BEGIN` / `NS_ASSUME_NONNULL_END` 标注可空性，避免 Swift 将所有参数和返回值导入为隐式解包可选值（如 `String!`）。

OC 中符合 `-(BOOL)doWorkWithError:(NSError **)error` 规范的方法，会自动桥接为 Swift 中的 `throws` 方法。

## 2. Swift 与 Objective-C 方法派发对比

| 派发方式 | 决定时机 | 适用场景 | 性能开销 | 动态性 |
| --- | --- | --- | --- | --- |
| Static Dispatch（直接派发） | 编译期 | 值类型（`struct`/`enum`）、`final class`、`private` 方法、非协议要求的 extension 方法 | 最低，支持内联优化 | 无 |
| V-Table（虚函数表） | 编译期构建，运行期查表 | 普通 `class` 可被重写的方法 | 较低 | 支持继承重写 |
| Witness Table（协议目击表） | 运行期查表 | 协议存在类型（`any Protocol`）方法调用 | 中等 | 支持多态 |
| Message Dispatch（消息派发） | 运行期 | Objective-C 方法、Swift 中标记 `@objc dynamic` 的方法 | 最高 | 支持 KVO、Swizzling、消息转发 |

```mermaid
flowchart LR
    A["方法调用"] --> B{"类型与修饰符"}
    B -->|"struct / enum / final"| C["Static Dispatch"]
    B -->|"class 非 final 方法"| D["V-Table"]
    B -->|"any Protocol"| E["Witness Table"]
    B -->|"OC / @objc dynamic"| F["objc_msgSend 消息派发"]
```

## 3. Objective-C Runtime 核心机制

### 3.1 对象、类与元类（`isa` 链）

- 每个实例对象包含一个 `isa` 指针，指向其**类对象**（存放实例方法列表、属性列表、协议列表）。
- 类对象的 `isa` 指向其**元类对象**（存放类方法列表）。
- 根元类（通常为 `NSObject` 的元类）的 `isa` 指向自己，其 `superclass` 指向根类 `NSObject`。

### 3.2 `objc_msgSend` 与消息转发三阶段

当调用 `[obj foo]` 时，Runtime 先在类的方法缓存（`cache_t`）中查找，未命中则查找方法列表并沿 `superclass` 链向上搜索。若最终未找到实现，进入消息转发三阶段：

1. **动态方法解析**：`+resolveInstanceMethod:` 或 `+resolveClassMethod:`，可通过 `class_addMethod` 动态补全实现。
2. **备用接收者**：`-forwardingTargetForSelector:`，将消息快速转发给另一个能响应的对象。
3. **完整消息转发**：`-methodSignatureForSelector:` 返回方法签名后，系统封装 `NSInvocation` 并调用 `-forwardInvocation:`；仍未处理则触发 `unrecognized selector sent to instance` 崩溃。

### 3.3 KVC 与 KVO 底层原理

- **KVC（Key-Value Coding）**：通过字符串键动态读写属性。`setValue:forKey:` 会按顺序查找 `set<Key>:`、`_set<Key>:` 等方法；若无 setter 且 `+accessInstanceVariablesDirectly` 返回 `YES`，则按 `_<key>`、`_is<key>`、`<key>`、`is<key>` 顺序直接访问成员变量。
- **KVO（Key-Value Observing）**：基于 `isa-swizzling` 实现。首次添加观察者时，Runtime 动态生成子类 `NSKVONotifying_ClassName`，重写被观察属性的 setter（插入 `willChangeValueForKey:` 与 `didChangeValueForKey:`），并将实例的 `isa` 指向该动态子类。

:::warning Swift 中使用 KVO 的前提
纯 Swift 类的属性默认走静态或 V-Table 派发，无法自动触发 OC 的 KVO。必须继承 `NSObject` 并使用 `@objc dynamic` 修饰属性；现代纯 Swift 代码应优先使用 `@Observable` 或 `Combine`。
:::

### 3.4 Associated Object 与 Method Swizzling

- **Associated Object（关联对象）**：在 OC Category 或 Swift `extension` 中无法直接添加存储属性，可借助 `objc_setAssociatedObject` / `objc_getAssociatedObject` 挂载附加数据。数据存储在全局 `AssociationsManager` 管理的哈希表中，而非对象自身内存。
- **Method Swizzling（方法交换）**：利用 `method_exchangeImplementations` 在运行期交换两个方法的 `IMP`。常见于埋点或全局兼容补丁，但必须遵守以下安全边界：
  - 仅在线程安全的单次入口执行（如 Swift 中使用 `static let` 惰性初始化）。
  - 交换前先尝试 `class_addMethod`，避免意外修改父类方法实现。
  - 在团队内部建立注册清单，严禁在业务模块中随意滥用，防止难以排查的调用链冲突。

## 4. 渐进式迁移建议

1. 为旧 OC 头文件补齐 `NS_ASSUME_NONNULL_BEGIN/END` 与泛型标注（如 `NSArray<User *> *`）。
2. 新功能统一使用 Swift 编写，通过协议或薄包装层隔离旧 OC 类型。
3. 替换旧的 `KVO`、`NotificationCenter` 字符串通知与 `NSObject` 继承树，逐步收敛到 `@Observable` 与 `async/await`。

## 完成自查

- 能说清 Bridging Header 与 `ProductModuleName-Swift.h` 的作用边界。
- 能对比 Static、V-Table、Witness Table 与 `objc_msgSend` 四种派发机制。
- 能画出 `objc_msgSend` 未命中后的消息转发三阶段流程。
- 能解释 KVO 的 `isa-swizzling` 原理及 Swift 中使用 `@objc dynamic` 的原因。
- 能说明 Method Swizzling 的常见风险与防御措施。
