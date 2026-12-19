---
title: "CLI 与数据库实践：Clap 与 SQLx"
sidebar_position: 5
---

# CLI 与数据库实践：Clap 与 SQLx

第 12 章用标准库 `std::env::args` 演示了命令行解析原理。真实工程中，CLI 工具通常选用 `clap` 派生宏，异步数据库访问则广泛采用 `sqlx`。

## CLI 实战：Clap Derive 模式

```toml
[dependencies]
clap = { version = "4", features = ["derive"] }
```

通过结构体和枚举直接声明参数、默认值、环境变量回退与子命令：

```rust
use std::path::PathBuf;
use clap::{Parser, Subcommand};

#[derive(Parser, Debug)]
#[command(name = "aidoc", version, about = "文档检查小工具")]
struct Cli {
    /// 目标配置文件路径
    #[arg(short, long, default_value = "config.toml")]
    config: PathBuf,

    /// 详细输出级别
    #[arg(short, long, action = clap::ArgAction::Count)]
    verbose: u8,

    #[command(subcommand)]
    command: Command,
}

#[derive(Subcommand, Debug)]
enum Command {
    /// 校验文档格式
    Check {
        /// 待校验目录
        dir: PathBuf,
        /// 遇错立即失败
        #[arg(long)]
        strict: bool,
    },
    /// 导出统计摘要
    Stats {
        #[arg(long, default_value = "json")]
        format: String,
    },
}

fn main() {
    let cli = Cli::parse();
    println!("{cli:?}");
}
```

### CLI 开发常见注意点

- 业务数据输出到 `stdout`，错误与日志输出到 `stderr`，方便管道组合。
- 错误发生时返回非零退出码（例如使用 `std::process::ExitCode` 或在 `main() -> anyhow::Result<()>` 中传播）。
- 单元测试解析逻辑时优先用 `Cli::try_parse_from(["aidoc", "stats"])`，避免直接依赖真实进程参数。

## 数据库实战：SQLx 异步连接池与事务

`sqlx` 是纯 Rust 异步 SQL 工具包（非重量级 ORM），支持 PostgreSQL、MySQL 与 SQLite，并提供参数化查询、连接池与数据库迁移。

```toml
[dependencies]
sqlx = { version = "0.8", features = ["runtime-tokio", "postgres", "macros", "migrate"] }
tokio = { version = "1", features = ["full"] }
```

### 连接池与参数化查询

始终使用绑定参数防止 SQL 注入：

```rust
use sqlx::{postgres::PgPoolOptions, PgPool};

async fn connect_db(database_url: &str) -> Result<PgPool, sqlx::Error> {
    PgPoolOptions::new()
        .max_connections(10)
        .connect(database_url)
        .await
}

async fn find_user_email(pool: &PgPool, user_id: i64) -> Result<Option<String>, sqlx::Error> {
    sqlx::query_scalar("SELECT email FROM users WHERE id = $1")
        .bind(user_id)
        .fetch_optional(pool)
        .await
}
```

### 显式事务与回滚保障

`sqlx::Transaction` 实现 `Drop`：如果在 `.commit().await` 之前因 `?` 提前返回或发生 panic，事务会在析构时自动触发回滚。

```rust
async fn transfer(pool: &PgPool, from: i64, to: i64, amount: i64) -> Result<(), sqlx::Error> {
    let mut tx = pool.begin().await?;

    sqlx::query("UPDATE accounts SET balance = balance - $1 WHERE id = $2")
        .bind(amount)
        .bind(from)
        .execute(&mut *tx)
        .await?;

    sqlx::query("UPDATE accounts SET balance = balance + $1 WHERE id = $2")
        .bind(amount)
        .bind(to)
        .execute(&mut *tx)
        .await?;

    tx.commit().await
}
```

### 数据库开发常见坑

1. **连接池过大**：`max_connections` 不是越大越好，过高会导致数据库上下文切换与锁竞争加剧。
2. **编译期校验与离线 CI**：使用 `sqlx::query!` 宏时，编译期需要连接数据库或预先通过 `cargo sqlx prepare` 生成 `.sqlx/` 元数据供离线构建使用。
3. **跨 `.await` 持锁更新**：不要先在 Rust 内存里读余额再放锁计算写回，应通过 SQL 条件更新或数据库事务隔离级别保证原子性。
