---
title: Spring Cloud Config 与 Config Bus
hide_title: true
sidebar_label: 配置中心与广播刷新
sidebar_position: 15
---

# Spring Cloud Config 与 Config Bus

Spring Cloud Config 将配置集中到 Git 或其他后端；Config Bus 可广播配置刷新事件。Nacos 是常见替代方案，选型应基于运维、密钥和一致性需求。

## 配置结构

```text
config-repo/
  application.yml
  application-dev.yml
  order-service.yml
  order-service-prod.yml
```

常见优先级：

```text
应用名 + profile
应用名默认配置
全局 profile
全局默认配置
本地配置
```

使用共享配置时应明确覆盖优先级，避免不可预期的变量覆盖。

## Config Server

```yaml
spring:
  cloud:
    config:
      server:
        git:
          uri: https://config.example.com/platform/config.git
          default-label: main
          clone-on-start: true
```

生产仓库应：

- 使用只读部署密钥。
- 限制可修改分支和环境目录。
- 禁止提交数据库密码、私钥和云凭证。
- 对配置变更执行审计和回滚。

## 客户端刷新

```yaml
spring:
  config:
    import: optional:configserver:http://config-server:8888
  cloud:
    config:
      fail-fast: true
```

动态刷新不等于所有 Bean 都会自动更新：

- `@RefreshScope` Bean 会被重建。
- 普通 `@Value` 字段需要刷新作用域或重启。
- `@ConfigurationProperties` 应配合绑定和变更事件。
- 数据源、线程池、签名密钥等配置应考虑安全重建。

## Config Bus

Config Bus 通过消息中间件广播 `/actuator/busrefresh`，适合配置变更驱动全实例刷新。

```text
Git Webhook
  -> Config Server
  -> Bus Topic
  -> 全部服务实例
  -> 选择性刷新
```

运行中应限制刷新范围：

- 指定应用名和 profile。
- 支持单实例和灰度刷新。
- 记录变更来源、提交 ID 和操作人。
- 并发刷新前验证配置解密和连接池影响。

## 密钥管理

配置中心不是密钥保险箱。生产应使用：

- KMS/Vault 或云 Secret Manager。
- 加密配置的密钥轮换。
- Secret 最小读取权限。
- 日志脱敏和审计。

## 与 Nacos 选型

| 场景 | Config | Nacos |
|---|---|---|
| Git 可审计配置 | 优势明显 | 需额外治理 |
| 注册发现与配置合一 | 需组合组件 | 原生支持 |
| 公网多区域运维 | 需自行设计 | 需部署高可用集群 |
| 复杂配置标签和命名空间 | 需自建结构 | 原生 Namespace / Group |

新项目应避免同时部署 Config Server 与 Nacos 配置模块，除非明确需要双平台迁移或隔离。

## 完整刷新案例

使用 `@ConfigurationProperties` 集中管理可刷新的配置：

```java
@RefreshScope
@Component
@ConfigurationProperties(prefix = "order")
public class OrderProperties {
    private Duration timeout = Duration.ofSeconds(3);
    private int maxRetries = 2;

    public Duration getTimeout() {
        return timeout;
    }

    public void setTimeout(Duration timeout) {
        this.timeout = timeout;
    }

    public int getMaxRetries() {
        return maxRetries;
    }

    public void setMaxRetries(int maxRetries) {
        this.maxRetries = maxRetries;
    }
}
```

监听刷新事件可以校验配置并执行安全重建：

```java
@Component
public class ConfigRefreshListener {

    @EventListener
    public void onRefresh(RefreshScopeRefreshedEvent event) {
        log.info("配置刷新完成");
    }
}
```

生产刷新接口应限制访问：

```yaml
management:
  endpoints:
    web:
      exposure:
        include: health,info,busrefresh
  endpoint:
    busrefresh:
      enabled: true
```

刷新前先校验配置格式、密钥可读性和下游连接。刷新失败应保留旧配置并告警。
