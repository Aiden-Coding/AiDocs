---
sidebar_position: 12
---

# Xcode、Swift 工具链与第一个项目

本章建立 Swift 开发循环：工具链、编辑器、构建、运行、测试和调试。

## 1. 工具链概览

常用命令：

```bash
swift --version
xcrun swift --version
swift package init --type executable
swift run
swift test
```

`swiftc` 是编译器入口，`swift` 命令可编译和运行源文件或启动 REPL。Xcode 负责工程、构建配置、模拟器、调试器、签名与打包。

```bash
swift 'print("Hello, Swift")'
```

## 2. 第一个可执行包

```bash
mkdir HelloSwift
cd HelloSwift
swift package init --type executable
swift run
swift test
```

入口文件和包清单：

```swift
// Sources/HelloSwift/main.swift
print("Hello, Swift")
```

```swift
// Package.swift
// swift-tools-version: 6.0

import PackageDescription

let package = Package(
    name: "HelloSwift",
    targets: [
        .executableTarget(name: "HelloSwift")
    ]
)
```

Swift 6 包清单应固定工具链兼容范围，不应假设所有 CI 和机器使用相同 Xcode。

## 3. Xcode Project 与 Package

选择：

- 命令行工具、核心库、SDK 和后端包：SPM 优先。
- iOS/macOS 应用：使用 Xcode Project 或 Xcode-integrated SPM。
- 工作区包含多个包：使用本地包拆分核心逻辑与平台层。

目标之间应使用明确依赖，不引用源文件目录外的隐藏配置。

## 4. 编译诊断

遇到以下错误时先定位类型和作用域：

- `cannot find 'name' in scope`
- `value of optional type`
- `converting value of type`
- `type 'X' does not conform`
- `main actor-isolated` / `sending`

读诊断时按顺序处理：

1. 第一条原始错误，而不是最后一条级联错误。
2. 声明值的类型。
3. 当前 actor、模块和访问级别。
4. 最小可复现代码。
5. 修复根因后重新编译整个目标。

## 5. 调试循环

断点适合检查：

- 输入参数和局部状态。
- 任务是否真正执行。
- actor 隔离切换。
- 可选值解包和错误分支。
- 生命周期进入、退出或重复创建。

修改状态前先确认线程和调用栈；不要依赖打印替代结构化日志。

## 6. 第一个测试

```swift
import Testing

@Test
func greetingContainsName() {
    let greeting = greet(name: "Alice")
    #expect(greeting == "Hello, Alice")
}
```

测试应覆盖正常值、边界值、错误和取消；不要只断言没有异常。

## 完成标准

- 使用命令行或 Xcode 完成一次构建、运行和测试。
- 能解释目标、模块、包、工具链和工作区的关系。
- 能在断点中检查至少一个局部变量和调用栈。
- 至少有两个正常或失败测试。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
