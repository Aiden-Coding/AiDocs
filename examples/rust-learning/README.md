# Rust 学习示例 Workspace

本目录为 `docs/04-rust` 的配套可运行源码仓库，全部 member crate 仅依赖 Rust 标准库（`std`），支持离线直接编译和测试。

## 运行方式

```bash
cargo test --workspace
cargo clippy --workspace --all-targets -- -D warnings
```

## 目录说明

| Crate | 对应知识点 |
| --- | --- |
| `ownership-pitfalls` | 借用 vs 克隆、NLL 借用区间、`Cow`、避免循环引用的 `Weak`、`RefCell` 运行时借用检查 |
| `idioms-and-types` | `From`/`TryFrom`、Newtype、Builder、Typestate、GAT、HRTB、`PhantomData`、Const 泛型 |
| `async-internals` | 纯 `std` 手写 `Future`、`Poll`、`Waker` 与极简执行器 |
| `concurrency-pitfalls` | 消息传递 vs `Arc<Mutex<T>>`、统一加锁顺序防死锁、原子计数、`Send`/`Sync` |
| `ffi-boundary` | `#[repr(C)]` 布局断言、`CString`/`CStr`、`SAFETY` 不变量安全封装 |
