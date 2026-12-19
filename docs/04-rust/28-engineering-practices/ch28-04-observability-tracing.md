---
title: "可观测性：Tracing 结构化日志"
sidebar_position: 4
---

# 可观测性：Tracing 结构化日志

传统日志只输出扁平文本，在异步高并发服务中很难把同一个请求的日志串联起来。`tracing` 是 Rust 生态事实标准的结构化可观测框架，核心概念是 **Event（事件）**、**Span（跨度/上下文区间）** 和 **Subscriber（订阅器）**。

## 依赖配置

```toml
[dependencies]
tracing = "0.1"
tracing-subscriber = { version = "0.3", features = ["env-filter", "json"] }
```

## 初始化 Subscriber 与级别过滤

程序入口处初始化全局订阅器，并通过 `RUST_LOG` 环境变量控制日志级别：

```rust
use tracing::{info, warn};
use tracing_subscriber::{fmt, EnvFilter};

fn init_tracing() {
    let filter = EnvFilter::try_from_default_env()
        .unwrap_or_else(|_| EnvFilter::new("info,my_service=debug"));

    fmt()
        .with_env_filter(filter)
        .with_target(true)
        .with_thread_ids(true)
        .init();
}

fn main() {
    init_tracing();
    info!(port = 8080, "服务启动");
    warn!(retry = 3, "下游响应偏慢");
}
```

> 生产环境建议在输出 JSON 时启用 `.json()`，便于对接 Loki、ELK 或 OpenTelemetry 采集管道。

## 使用 Span 追踪异步请求

与同步代码不同，异步任务在 `.await` 处可能被挂起并切换到其他线程恢复执行。因此**不能**手动 `let _guard = span.enter();` 跨越 `.await` 点，必须使用 `#[instrument]` 或 `Future::instrument`。

```rust
use tracing::{info, info_span, instrument, Instrument};

#[instrument(skip(password), fields(user_id = %user_id))]
async fn login(user_id: u64, password: &str) {
    let _ = password;
    info!("开始校验凭据");
    query_db(user_id).await;
    info!("登录成功");
}

async fn query_db(user_id: u64) {
    let span = info_span!("db_query", table = "users", user_id);
    async move {
        info!("执行 SQL 查询");
    }
    .instrument(span)
    .await;
}
```

## 常见踩坑

1. **在 `#[instrument]` 中意外打印敏感信息**：默认情况下宏会把所有实现 `Debug` 的参数记录为字段，密码、Token 或大结构体必须显式加 `skip(password)`。
2. **用 `span.enter()` 跨越 `.await`**：这会导致跨任务上下文串号，触发 `clippy::await_holding_lock` 或类似逻辑错乱；异步场景一律用 `.instrument(span)`。
3. **忘记初始化 Subscriber**：库代码只依赖 `tracing` 发事件，可执行程序必须调用订阅器初始化；否则所有日志会被静默丢弃。
4. **重复调用 `.init()` panic**：单元测试中多个测试并发调用 `.init()` 会 panic，可使用 `.try_init().ok()`。
