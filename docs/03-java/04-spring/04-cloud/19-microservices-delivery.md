---
title: 微服务交付、灰度与故障治理
hide_title: true
sidebar_label: 交付、灰度与回滚
sidebar_position: 19
---

# 微服务交付、灰度与故障治理

微服务交付不是只执行镜像构建。发布前需要兼容性验证、容量预算、回滚方案、健康检查和可观测性。

## 发布闭环

```mermaid
flowchart LR
    Build[构建制品] --> Test[契约与集成测试]
    Test --> Verify[压测与安全验证]
    Verify --> Canary[灰度发布]
    Canary --> Observe[观测与流量验证]
    Observe --> Promote[全量发布]
    Observe --> Rollback[回滚]
```

## 制品与版本

发布制品应记录：

- Git Commit。
- 构建流水线。
- 镜像 digest。
- 配置版本。
- 数据库迁移版本。
- 依赖版本和兼容范围。

禁止使用同一可变 tag 代表不同构建。回滚时应同时恢复配置、数据库兼容策略和镜像版本。

## 契约测试

Consumer-Driven Contract 可验证调用方需要的响应字段，而不是依赖完整数据库实体。

测试应覆盖：

- 新增字段的兼容性。
- 删除字段和枚举值。
- 错误响应和状态码。
- 分页、排序和空值。
- 4xx/5xx 不被重试。
- 下游超时和降级。

数据库迁移应遵循向前兼容：

- 新旧应用同时运行时不能立即删除旧列。
- 分阶段扩展、双写、切换和清理。
- 回滚前确认数据结构和业务语义兼容。

## 灰度发布

常见策略：

- 按百分比切流。
- 按用户、租户或 Header。
- 按地域或机房。
- 按客户端版本。
- 蓝绿切换和快速回滚。

灰度期间至少观察：

- 错误率、延迟和吞吐。
- 重试、熔断和回退。
- 数据库慢查询和连接池。
- 日志中新增异常。
- 特定租户或灰度用户的成功率。

## 压测与容量

压测应覆盖正常、突发、慢下游和局部实例故障：

- 硬件容量和 Pod 副本。
- JVM Heap、GC 和线程池。
- 数据库连接池和慢 SQL。
- 网络连接和连接池。
- 消息消费并发和积压。
- 网关限流和下游限流。

压测结论应包含容量上限、降级阈值和告警阈值。

## 故障演练

建议演练：

- 单实例宕机。
- 注册中心不可用。
- 配置中心不可用。
- 数据库慢查询。
- 下游超时和熔断。
- 消息积压和重复消费。
- 磁盘、内存和连接池耗尽。
- 错误配置发布和回滚。

演练前确认影响范围、止损条件、恢复入口和数据备份。

## 上线 Runbook

每次发布应有：

- 发布目标和变更摘要。
- 前置检查和数据库迁移。
- 流量切换步骤。
- 健康、日志和指标检查。
- 回滚触发条件。
- 回滚步骤和数据恢复。
- 复盘和跟踪事项。

## Spring Cloud Contract 案例

生产者契约：

```groovy
Contract.make {
    description "查询订单"
    request {
        method GET()
        url "/api/orders/123"
    }
    response {
        status OK()
        headers {
            contentType(applicationJson())
        }
        body([
            id: "123",
            status: "CREATED"
        ])
    }
}
```

调用方 Pact 测试应验证 HTTP 状态、关键字段和错误语义，而不是要求完整响应结构完全一致。

```java
@SpringBootTest
@AutoConfigureMockMvc
class OrderContractTest {

    @Test
    void shouldGetOrder(mockMvc) throws Exception {
        mockMvc.perform(get("/api/orders/123"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value("123"))
            .andExpect(jsonPath("$.status").value("CREATED"));
    }
}
```

## 灰度发布脚本案例

```bash
#!/usr/bin/env bash
set -euo pipefail

VERSION="$1"
NAMESPACE="production"

kubectl -n "$NAMESPACE" set image deployment/order-service \
  order-service="registry.example.com/order-service:${VERSION}"

kubectl -n "$NAMESPACE" rollout status deployment/order-service --timeout=5m

curl -fsS "http://order-service/actuator/health/readiness"

kubectl -n "$NAMESPACE" get pods -l app=order-service
```

脚本只适合已验证的灰度步骤。回滚时应保留旧镜像：

```bash
kubectl -n production rollout undo deployment/order-service
kubectl -n production rollout status deployment/order-service --timeout=5m
```
