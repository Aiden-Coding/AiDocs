---
title: "惯用法与类型转换模式"
sidebar_position: 6
---

# 惯用法与类型转换模式

Rust 标准库定义了一组正交的转换与抽象 trait，加上 Newtype、Builder、Typestate 等惯用法，能在零运行时开销下大幅提升 API 的安全性与易用性。本节配套源码见 `examples/rust-learning/idioms-and-types/`。

## 常见转换 Trait 选型矩阵

| Trait | 是否消耗所有权 | 是否可失败 | 典型场景 |
| --- | --- | --- | --- |
| `From<T>` / `Into<U>` | 是 | 否 | 无损值转换、错误类型向上包装（`?` 自动调用） |
| `TryFrom<T>` / `TryInto<U>` | 是 | 是（返回 `Result`） | 数值收窄、校验后的领域对象构造 |
| `AsRef<T>` / `AsMut<T>` | 否（借用） | 否 | 让函数同时接受 `&str`/`String` 或 `&Path`/`PathBuf` |
| `Borrow<T>` | 否（借用） | 否 | `HashMap` 查找等要求 `Hash`/`Eq`/`Ord` 语义一致的场景 |
| `Cow<'a, B>` | 按需克隆 | 否 | 大多数情况只需借用，少数情况才修改并拥有数据 |

> 准则：实现转换时优先实现 `From` / `TryFrom`，标准库会自动给出对应的 `Into` / `TryInto` 毯子实现。

## 使用 `Cow` 消除无效分配

当函数在多数路径下直接返回输入切片，仅在少数路径下拼接或替换字符串时，返回 `Cow<'a, str>` 可以避免无谓的堆分配：

```rust
use std::borrow::Cow;

fn normalize_space(input: &str) -> Cow<'_, str> {
    if input.contains('\t') {
        Cow::Owned(input.replace('\t', "    "))
    } else {
        Cow::Borrowed(input)
    }
}
```

## Newtype 模式

用单元结构体包裹原始类型，既防止“参数顺序传反”（如 `UserId` 与 `OrderId` 都是 `u64`），也能绕过孤儿规则为外部类型实现外部 trait：

```rust
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct UserId(pub u64);

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct OrderId(pub u64);
```

## Builder 模式

当配置结构体字段较多且存在默认值或校验逻辑时，Builder 模式比大量参数构造器更易读：

```rust
#[derive(Debug, PartialEq, Eq)]
pub struct RequestConfig {
    timeout_ms: u64,
    retries: u32,
}

#[derive(Default)]
pub struct RequestConfigBuilder {
    timeout_ms: Option<u64>,
    retries: Option<u32>,
}

impl RequestConfigBuilder {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn timeout_ms(mut self, ms: u64) -> Self {
        self.timeout_ms = Some(ms);
        self
    }

    pub fn retries(mut self, n: u32) -> Self {
        self.retries = Some(n);
        self
    }

    pub fn build(self) -> RequestConfig {
        RequestConfig {
            timeout_ms: self.timeout_ms.unwrap_or(3_000),
            retries: self.retries.unwrap_or(2),
        }
    }
}
```

## Typestate 模式（编译期状态机）

利用 `PhantomData<S>` 与不同的泛型标记类型，将状态流转约束前移到编译期，让“未登录就发请求”“未连接就读数据”直接无法编译：

```rust
use std::marker::PhantomData;

pub struct Draft;
pub struct Published;

pub struct Article<State> {
    title: String,
    _state: PhantomData<State>,
}

impl Article<Draft> {
    pub fn new(title: impl Into<String>) -> Self {
        Self {
            title: title.into(),
            _state: PhantomData,
        }
    }

    pub fn publish(self) -> Article<Published> {
        Article {
            title: self.title,
            _state: PhantomData,
        }
    }
}

impl Article<Published> {
    pub fn title(&self) -> &str {
        &self.title
    }
}
```

## `AsRef` 与 `Borrow` 的常见误区

- 如果只是想让参数同时接收 `String` 和 `&str`，用 `input: &str`（Deref 强制转换）通常比 `input: impl AsRef<str>` 更简洁，且不会导致多余的泛型单态化。
- 实现 `Borrow<T>` 时必须保证借用值与原值的 `Eq`、`Ord`、`Hash` 结果**完全一致**，否则放进 `HashMap` 或 `BTreeMap` 会出现查不到数据的逻辑 Bug。
