---
title: "Axum 与 Tower 实战"
sidebar_position: 5
---

# Axum 与 Tower 实战

`axum` 是 Tokio 团队维护的现代 Web 框架，直接构建在 `tokio`、`hyper` 和 `tower` 之上。与上一节介绍的 [Actix Web](ch20-04-actix-web.md) 相比，Axum 最大特点是**不发明私有中间件协议**，而是复用 `tower::Service` 与 `tower::Layer` 生态，并与异步运行时零缝衔接。

## 最小依赖配置

```toml
[dependencies]
axum = "0.8"
serde = { version = "1", features = ["derive"] }
tokio = { version = "1", features = ["full"] }
tower = "0.5"
tower-http = { version = "0.6", features = ["timeout", "trace"] }
```

## 路由、Extractor 与共享 State

Axum 通过函数参数类型自动完成请求解析（Extractor）。共享状态通常使用 `Arc` 包装，并通过 `Router::with_state` 注入：

```rust
use std::sync::{Arc, atomic::{AtomicU64, Ordering}};
use axum::{
    extract::{Path, State},
    http::StatusCode,
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use serde::{Deserialize, Serialize};

#[derive(Clone, Default)]
struct AppState {
    hits: Arc<AtomicU64>,
}

#[derive(Deserialize)]
struct CreateItem {
    name: String,
}

#[derive(Serialize)]
struct ItemResp {
    id: u64,
    name: String,
}

enum ApiError {
    BadRequest(String),
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        match self {
            ApiError::BadRequest(msg) => (StatusCode::BAD_REQUEST, msg).into_response(),
        }
    }
}

async fn health(State(state): State<AppState>) -> String {
    let count = state.hits.fetch_add(1, Ordering::Relaxed) + 1;
    format!("ok (hits={count})")
}

async fn get_item(Path(id): Path<u64>) -> Result<Json<ItemResp>, ApiError> {
    if id == 0 {
        return Err(ApiError::BadRequest("id must be positive".to_string()));
    }
    Ok(Json(ItemResp {
        id,
        name: format!("item-{id}"),
    }))
}

async fn create_item(Json(payload): Json<CreateItem>) -> (StatusCode, Json<ItemResp>) {
    (
        StatusCode::CREATED,
        Json(ItemResp {
            id: 1,
            name: payload.name,
        }),
    )
}

#[tokio::main]
async fn main() {
    let state = AppState::default();
    let app = Router::new()
        .route("/health", get(health))
        .route("/items/{id}", get(get_item))
        .route("/items", post(create_item))
        .with_state(state);

    let listener = tokio::net::TcpListener::bind("127.0.0.1:3000")
        .await
        .expect("bind tcp listener");

    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await
        .expect("serve http");
}

async fn shutdown_signal() {
    let _ = tokio::signal::ctrl_c().await;
}
```

> 提示：Axum 0.8 路径参数使用 `/items/{id}` 语法（早期 0.7 及以前为 `/items/:id`）。

## 统一错误处理与响应

在 Handler 中返回 `Result<T, AppError>`，只需为 `AppError` 实现 `IntoResponse` 即可统一 HTTP 状态码与 JSON 错误体，避免在业务代码里散落状态码拼接。搭配 `thiserror` 详见 [thiserror：库错误处理](../23-error-handling-ecosystem/ch23-01-thiserror.md)。

## 复用 Tower 中间件

通过 `ServiceBuilder` 组合超时、链路日志等横切能力：

```rust
use std::time::Duration;
use tower::ServiceBuilder;
use tower_http::{timeout::TimeoutLayer, trace::TraceLayer};

let middleware = ServiceBuilder::new()
    .layer(TraceLayer::new_for_http())
    .layer(TimeoutLayer::new(Duration::from_secs(5)));

let app = app.layer(middleware);
```

## Axum 与 Actix Web 选型对比

| 维度 | Axum | Actix Web |
| --- | --- | --- |
| 运行时与生态 | 深度融入 Tokio / Hyper / Tower | 自带 Actix runtime（底层也基于 Tokio） |
| 中间件协议 | 标准 `tower::Layer` / `tower::Service` | 框架自有 Middleware trait |
| 多线程约束 | Handler 默认需满足 `Send` | 支持单线程 worker（允许 `!Send`） |
| 适用场景 | 微服务、gRPC（Tonic）共栈项目 | 对单线程吞吐和内建生态有偏好的服务 |

## 常见踩坑

1. **Extractor 顺序错误**：消费请求体的 extractor（如 `Json<T>`、`String`、`Bytes`）必须放在参数列表**最后一位**，否则编译报错。
2. **Handler 不满足 `Send`**：在 `async fn` 中持有了 `Rc`、`RefCell` 或跨 `.await` 的 `std::sync::MutexGuard`，会导致 Axum 路由注册时抛出复杂的 `Handler` trait 未实现错误。
3. **忘记超时与优雅关闭**：生产服务应结合 `TimeoutLayer` 与 `with_graceful_shutdown`，避免慢客户端长期占用连接。
