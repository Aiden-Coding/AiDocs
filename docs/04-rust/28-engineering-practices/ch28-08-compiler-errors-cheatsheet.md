---
title: "高频编译器错误码速查"
sidebar_position: 8
---

# 高频编译器错误码速查

学习 Rust 时，编译器错误信息是最可靠的老师。遇到不熟悉的错误码，除了查看本表，还可以随时在终端运行 `rustc --explain E0382` 获取官方完整解释。

## 总览速查表

| 错误码 | 含义 | 首选排查方向 |
| --- | --- | --- |
| `E0382` | 使用了已移动（moved）的值 | 改为借用 `&T`、调整使用顺序，或确认确需独立副本后再 `clone()` |
| `E0502` | 同时存在不可变借用与可变借用 | 缩短不可变引用使用区间（NLL），避免读写重叠 |
| `E0499` | 同一作用域存在多个可变借用 | 拆分可变借用生命周期，或按字段/索引分别借用 |
| `E0507` | 无法从借用内容中移出非 `Copy` 值 | 使用 `.as_ref()` / `.as_deref()` / `std::mem::take` / `.clone()` |
| `E0515` | 返回了局部变量的引用 | 改为返回拥有所有权的值（如 `String`），而非 `&String` |
| `E0597` | 借用的值活得不够久 | 检查变量定义顺序与作用域，让被借用值比引用更晚释放 |
| `E0716` | 创建了临时值但在使用时已释放 | 把临时表达式先绑定到 `let` 变量，延长其作用域 |
| `E0621` | 函数参数需要显式生命周期标注 | 用 `'a` 关联输入引用与输出引用，不要盲目改 `'static` |
| `E0373` | 闭包捕获的引用可能比被借用值活得久 | 跨线程或返回闭包时使用 `move`，或把引用改为 `Arc` |
| `E0277` | 类型未实现所需的 Trait Bound | 补齐 `#[derive(...)]`、实现 trait，或排查异步 `Send` 约束 |
| `E0117` | 违反孤儿规则（Orphan Rule） | 用 Newtype 元组结构体包裹外部类型后再实现 trait |
| `E0308` | 类型不匹配 | 检查函数末尾是否多加分号变成 `()`，或 `String` / `&str` 混用 |

## 典型错误对照示例

### `E0507`：无法从借用中移出值

```rust,ignore,does_not_compile
struct Profile {
    bio: Option<String>,
}

fn bio_len(profile: &Profile) -> usize {
    match profile.bio {
        Some(b) => b.len(), // E0507: cannot move out of `profile.bio`
        None => 0,
    }
}
```

修复：改为借用匹配或使用 `as_deref()`：

```rust
struct Profile {
    bio: Option<String>,
}

fn bio_len(profile: &Profile) -> usize {
    profile.bio.as_deref().map_or(0, str::len)
}
```

### `E0716`：临时值过早释放

```rust,ignore,does_not_compile
fn main() {
    let s = String::from("hello").as_str(); // E0716: temporary value dropped
    println!("{s}");
}
```

修复：先把拥有所有权的 `String` 绑定到变量：

```rust
fn main() {
    let owned = String::from("hello");
    let s = owned.as_str();
    println!("{s}");
}
```

### `E0277`：异步任务不满足 `Send`

常见原因是 `async` 块里持有了 `Rc<T>`、`RefCell<T>` 或跨 `.await` 的 `std::sync::MutexGuard`，却被传给了 `tokio::spawn`。

排查步骤：

1. 看编译器指出的具体 `future is not Send` 路径和行号。
2. 检查该 `.await` 之前仍在作用域内的局部变量。
3. 把 `MutexGuard` 放进独立 `{ ... }` 块或显式 `drop`，确保不跨越 `.await`；单线程类型替换为 `Arc` / 通道 / 原子类型。

### `E0308`：分号导致返回值变成 `()`

```rust,ignore,does_not_compile
fn add(a: i32, b: i32) -> i32 {
    a + b; // E0308: expected `i32`, found `()`
}
```

修复：去掉末尾分号，使其成为返回表达式。
