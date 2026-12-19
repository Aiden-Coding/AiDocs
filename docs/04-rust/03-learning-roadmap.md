---
title: "Rust 学习路线图"
sidebar_position: 0.3
---

# Rust 学习路线图

本页将 `docs/04-rust` 的全部章节（第 1–20 章 TRPL 基础体系与第 21–28 章现代生态及工程实践）整合为一条可落地的学习路线，并标明配套源码位置与自检清单。

## 全局路线图

```mermaid
flowchart TD
    S1["阶段一: 起步与基础语法 (ch01-ch03)"] --> S2["阶段二: 所有权与类型建模 (ch04-ch08)"]
    S2 --> S3["阶段三: 错误处理、抽象与测试 (ch09-ch12)"]
    S3 --> S4["阶段四: 函数式、智能指针与并发 (ch13-ch16)"]
    S4 --> S5["阶段五: 异步与现代生态 (ch20-ch24)"]
    S4 --> S6["阶段六: 高级特性与类型系统 (ch17-ch19, ch25)"]
    S5 --> S7["阶段七: 性能、WASM 与工程实践 (ch26-ch28)"]
    S6 --> S7
    S7 --> S8["常备速查: 常见坑点与附录 (ch28-07, ch28-08, appendix)"]
```

## 分阶段学习清单

### 阶段一：起步与基础语法

- 必读章节：[安装与入门](01-getting-started/ch01-00-getting-started.md)、[猜数字游戏](02-guessing-game/ch02-00-guessing-game-tutorial.md)、[通用编程概念](03-common-concepts/ch03-00-common-programming-concepts.md)、[`let-else` 控制流](03-common-concepts/ch03-06-let-else.md)。
- 掌握标准：能独立用 Cargo 创建、编译、运行项目；理解不可变性、遮蔽、表达式与语句、模式匹配基础。
- 配套工具：安装 `rustfmt`、`clippy` 与 `rust-analyzer`（见[附录 D：实用开发工具](29-appendix/appendix-04-useful-development-tools.md)）。

### 阶段二：所有权与类型建模

- 必读章节：[认识所有权](04-understanding-ownership/ch04-00-understanding-ownership.md)、[所有权常见坑](04-understanding-ownership/ch04-05-ownership-pitfalls.md)、[结构体](05-structs/ch05-00-structs.md)、[枚举与模式匹配](06-enums/ch06-00-enums.md)、[模块系统](07-packages-crates-modules/ch07-00-managing-growing-projects-with-packages-crates-and-modules.md)、[常见集合](08-common-collections/ch08-00-common-collections.md)。
- 掌握标准：能分辨移动与复制、借用区间（NLL）、切片与所有权类型；熟练用 `struct` 和 `enum` 建模业务状态。
- 配套源码：`examples/rust-learning/ownership-pitfalls/` 与 `docs/16-listings/`（ch04–ch08）。

### 阶段三：错误处理、泛型抽象与测试

- 必读章节：[错误处理](09-error-handling/ch09-00-error-handling.md)、[泛型、Trait 与生命周期](10-generics-traits-lifetimes/ch10-00-generics.md)、[自动化测试](11-testing/ch11-00-testing.md)、[I/O 命令行项目](12-io-project/ch12-00-an-io-project.md)。
- 掌握标准：能正确使用 `Result`、`Option` 与 `?`；能编写 trait bound 与基础生命周期标注；能组织单元测试与集成测试。

### 阶段四：函数式、Cargo 与并发基础

- 必读章节：[闭包与迭代器](13-functional-features/ch13-00-functional-features.md)、[进一步认识 Cargo](14-cargo-crates/ch14-00-more-about-cargo.md)、[智能指针](15-smart-pointers/ch15-00-smart-pointers.md)、[无畏并发](16-concurrency/ch16-00-concurrency.md)。
- 掌握标准：熟悉 `Fn`/`FnMut`/`FnOnce`、迭代器适配器、`Box`/`Rc`/`Arc`/`RefCell`/`Mutex` 选型以及 `Send`/`Sync`。
- 配套源码：`examples/rust-learning/concurrency-pitfalls/`。

### 阶段五：异步编程与现代生态

- 必读章节：[Web 服务器与 Actix](20-web-server/ch20-00-final-project-a-web-server.md)、[Axum 与 Tower 实战](20-web-server/ch20-05-axum-and-tower.md)、[Async/Await 异步编程](21-async-await/ch21-00-async.md)、[Serde 序列化生态](22-serde-ecosystem/ch22-00-serde.md)、[错误处理生态](23-error-handling-ecosystem/ch23-00-error-ecosystem.md)、[高级测试](24-testing-advanced/ch24-00-advanced-testing.md)。
- 掌握标准：理解 `Future` 惰性轮询与 `Waker`；知道何时用 `spawn_blocking`、有界队列背压与取消安全；区分库错误（`thiserror`）与应用错误（`anyhow`）。
- 配套源码：`examples/rust-learning/async-internals/`。

### 阶段六：面向对象、模式匹配与类型系统深化

- 必读章节：[面向对象特性](17-oop/ch17-00-oop.md)、[模式与匹配](18-patterns/ch18-00-patterns.md)、[高级特性](19-advanced-features/ch19-00-advanced-features.md)、[类型系统深化](25-type-system-advanced/ch25-00-type-system.md)、[惯用法与类型转换](28-engineering-practices/ch28-06-idioms-and-conversions.md)。
- 掌握标准：熟练运用 `From`/`Into`、`TryFrom`、`AsRef`、`Cow`、Newtype、Builder 与 Typestate；了解 GAT、HRTB、`PhantomData` 与 Const 泛型。
- 配套源码：`examples/rust-learning/idioms-and-types/`。

### 阶段七：性能、WASM 与生产工程实践

- 必读章节：[性能优化](26-performance/ch26-00-performance.md)、[WebAssembly](27-wasm/ch27-00-wasm.md)、[Rust 工程实践](28-engineering-practices/ch28-00-engineering-practices.md)（含 features/`build.rs`、CI/MSRV/安全审计、FFI 安全边界、`tracing` 可观测性、`clap` 与 `sqlx`）。
- 掌握标准：能配置 Cargo features、MSRV 与 CI 检查；能在最小化 `unsafe` 边界中写出完整的 `// SAFETY:` 依据。
- 配套源码：`examples/rust-learning/ffi-boundary/`。

## 常见坑点与排障速查

| 主题 | 文档入口 | 适用时机 |
| --- | --- | --- |
| 所有权专题坑点 | [所有权常见坑](04-understanding-ownership/ch04-05-ownership-pitfalls.md) | 刚接触借用检查器、移动与 `clone()` 取舍 |
| 全栈工程常见坑 | [Rust 常见开发问题与坑](28-engineering-practices/ch28-07-common-pitfalls.md) | 遇到生命周期传染、锁跨 `.await`、取消安全、孤儿规则等问题 |
| 报错码速查表 | [高频编译器错误码速查](28-engineering-practices/ch28-08-compiler-errors-cheatsheet.md) | 见到 `E0382`、`E0502`、`E0597`、`E0277`、`E0117` 等错误时快速定位 |
| 版本差异参考 | [附录 E：版本（Editions）](29-appendix/appendix-05-editions.md) | 在 2018 / 2021 / 2024 Edition 间迁移或阅读旧代码 |

## 可运行源码索引

| 目录 | 覆盖知识点 | 运行命令 |
| --- | --- | --- |
| `docs/16-listings/` | TRPL 第 2–20 章原书代码清单 | 按对应清单目录运行 `cargo test` 或 `cargo run` |
| `examples/rust-learning/ownership-pitfalls/` | 移动/借用、NLL、`Cow`、`Weak`、`RefCell` | `cargo test -p ownership-pitfalls` |
| `examples/rust-learning/idioms-and-types/` | `From`/`TryFrom`、Newtype、Builder、Typestate、GAT、HRTB、`PhantomData`、Const 泛型 | `cargo test -p idioms-and-types` |
| `examples/rust-learning/async-internals/` | 纯 `std` 手写 `Future`、`Poll`、`Waker` 与极简执行器 | `cargo test -p async-internals` |
| `examples/rust-learning/concurrency-pitfalls/` | 消息传递、`Arc<Mutex<T>>`、锁顺序防死锁、原子操作 | `cargo test -p concurrency-pitfalls` |
| `examples/rust-learning/ffi-boundary/` | `#[repr(C)]` 布局断言、`CString`/`CStr`、`SAFETY` 安全封装 | `cargo test -p ffi-boundary` |
