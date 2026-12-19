---
title: "Rust 常见开发问题与坑"
sidebar_position: 7
---

# Rust 常见开发问题与坑

初学者在入门阶段常卡在所有权与借用（见[所有权常见坑](../04-understanding-ownership/ch04-05-ownership-pitfalls.md)），进入真实项目后，则会频繁遇到字符串 UTF-8、锁跨 `.await`、取消安全、孤儿规则与 Cargo features 等问题。本页按领域汇总高频踩坑点及修复方式。

## 集合与借用

### 遍历集合时同时修改集合

在 `for item in &vec` 中直接调用 `vec.push(...)` 会同时持有不可变与可变借用，编译器会拒绝。推荐改为**先收集待修改内容/索引，再统一修改**，或使用 `retain`：

```rust
let mut nums = vec![1, 2, 3, 4, 5];
nums.retain(|n| n % 2 == 0);
assert_eq!(nums, vec![2, 4]);
```

### 从 `Option<T>` 或 `Result<T, E>` 中意外移出值

直接 `if let Some(s) = self.name` 会试图把 `String` 移出借用结构体（触发 `E0507`）。只需要读取时使用 `as_ref()` 或 `&self.name`：

```rust
struct User {
    name: Option<String>,
}

impl User {
    fn name_len(&self) -> usize {
        self.name.as_deref().map_or(0, str::len)
    }
}
```

## 生命周期与泛型

### 在结构体里过度保存引用

把结构体写成 `struct Service<'a> { cfg: &'a Config }` 会让 `'a` 传染到所有引用该结构体的函数与 trait 实现中。除非明确在做零拷贝解析器或短期视图，业务服务结构体优先持有所有权（`String`、`Config`）或共享智能指针（`Arc<Config>`）。

### 滥用 `'static` 约束

看到编译器提示 `may not live long enough` 时，不要无脑添加 `T: 'static`。注意 `T: 'static` 表示“类型 `T` 不包含非 `'static` 的短期引用”，并不意味着值必须永远活在静态内存里；它常见于 `tokio::spawn` 等需要跨线程转移的任务边界。

## 字符串与 UTF-8

### 按字节索引中文字符串引发 panic

Rust 的 `String` 和 `&str` 是 UTF-8 编码，不能使用 `s[0]` 索引。对多字节字符强行切片 `&s[0..1]` 会在运行时直接 panic：

```rust
let s = "你好Rust";
assert_eq!(s.chars().next(), Some('你'));
assert!(s.is_char_boundary(3));
assert_eq!(&s[0..3], "你");
```

需要按 Unicode 标量值处理时使用 `.chars()`，涉及字节切片时先确认 `is_char_boundary` 或使用 `get(0..3)`。

### 路径与字符串混用

文件系统路径不一定总是合法 UTF-8。操作路径时使用 `Path` / `PathBuf` 与 `OsStr` / `OsString`，不要到处 `.to_str().unwrap()`。

## 并发与锁

### 持有 `std::sync::MutexGuard` 跨越 `.await`

在异步任务中持标准库互斥锁跨越 `.await`，不仅会导致 Future 不满足 `Send`（编译失败），在单线程执行器上还可能直接**死锁**。修复原则：

1. 在 `.await` 前通过独立代码块或显式 `drop(guard)` 释放锁。
2. 若确实需要在持锁期间做异步 I/O，再改用 `tokio::sync::Mutex`。

### 锁顺序不一致引发死锁

两个线程分别以 `lock_a -> lock_b` 和 `lock_b -> lock_a` 加锁会相互等待。统一加锁顺序或优先使用消息传递（`mpsc` channel）可从根本上消除此类死锁。详见 `examples/rust-learning/concurrency-pitfalls/`。

### 忽略 `Mutex` 中毒（Poisoning）

如果某个线程在持有 `MutexGuard` 时发生 panic，该锁会进入 poisoned 状态。生产代码中不要随意用 `.lock().unwrap()` 在单点故障后引发连锁 panic，应根据业务一致性决定恢复还是终止。

## 异步编程

### 忘记 `.await` 导致代码静默不执行

Rust 的 `Future` 是惰性的：调用 `async fn` 只会创建一个待轮询的值，编译器通常会给出 `unused_must_use` 警告，千万不要用 `let _ = do_work();` 静默丢弃。

### 在异步线程中执行阻塞操作

在 `async fn` 中直接调用 `std::thread::sleep`、同步文件读写或重型 CPU 循环，会卡住 Tokio worker 线程，导致同线程上的其他任务全部饥饿。必须使用 `tokio::time::sleep`、`tokio::task::spawn_blocking` 或专用线程池（如 Rayon）。

### `select!` 忽略取消安全性

当 `tokio::select!` 某个分支先完成时，其余未完成分支的 Future 会被直接 drop。例如 `AsyncReadExt::read_exact` 在被丢弃时可能已消费部分字节，重入会导致协议数据错位。优先选择文档明确标注 cancel-safe 的方法，或把需要跨循环保持状态的操作移到 `select!` 外部。

## 错误处理

### 库代码直接暴露 `anyhow::Error`

`anyhow` 适合应用程序顶层快速汇总上下文，但不利于下游库调用方用 `match` 做精准恢复。库应优先使用 `thiserror` 定义具体错误枚举（见[错误处理生态](../23-error-handling-ecosystem/ch23-00-error-ecosystem.md)）。

### Debug 与 Release 整数溢出行为差异

Debug 模式下整数溢出会 panic，而 Release 模式下默认**回绕（wrap）**。涉及资金、协议长度、计费等敏感运算时，必须显式使用 `checked_*`、`saturating_*` 或 `wrapping_*` 方法。

## Trait、模块与 Cargo

### 触发孤儿规则（Orphan Rule / `E0117`）

Rust 不允许为“外部类型”实现“外部 trait”。常见解决方案是使用 Newtype 包装外部类型，再为包装类型实现目标 trait。

### Cargo Features 设计成互斥开关

Cargo 会对同一依赖的 features 执行**并集（可加性）**合并。如果将 `tls-native` 和 `tls-rustls` 设计成互斥开关，上游不同依赖同时启用二者会导致编译失败或 `--all-features` 不可用。

### 跨 FFI 边界发生 panic unwind

Rust panic 跨越 `extern "C"` 边界属于未定义行为（UB）。在暴露给 C 的回调入口处，必须保证不会 panic 或使用 `std::panic::catch_unwind` 拦截并转换为错误码。
