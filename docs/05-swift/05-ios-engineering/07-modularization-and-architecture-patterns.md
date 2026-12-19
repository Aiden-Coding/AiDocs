---
sidebar_position: 7
---

# 模块化、组件化与路由架构

当团队规模扩大到十人以上、业务模块超过十几个时，单体工程会出现**编译耗时剧增、代码耦合严重、多人修改冲突频繁、无法独立测试**等问题。本章介绍 iOS 模块化/组件化的分层原则与主流解耦方案。

## 1. 模块化分层原则

典型的三层或四层单向依赖架构：

```mermaid
flowchart TD
    Shell["主工程壳 App Target (装配 / 入口 / 环境变量)"] --> BizA["业务模块 A (如 Feed)"]
    Shell --> BizB["业务模块 B (如 Profile)"]
    BizA -.->|"禁止直接依赖, 通过接口/路由通信"| BizB
    BizA --> Domain["共享领域与接口层 (Protocols / Router)"]
    BizB --> Domain
    Domain --> Core["基础组件层 (网络 / 存储 / 日志 / UI 组件库)"]
```

核心约束：**下层不能依赖上层，同层业务模块之间禁止直接 `import`**。

## 2. 常见组件解耦方案对比

| 方案 | 原理 | 优点 | 缺点 |
| --- | --- | --- | --- |
| **SPM 本地多包 + 协议接口** | 将每个模块拆为 `FeatureXInterface` 与 `FeatureX`，由主工程注入实现 | 编译期强类型安全、零运行时反射开销、现代 Swift 首选 | 需要提前设计清晰的接口边界 |
| **Protocol-Class 注册表** | 中间件维护 `Protocol -> Class/Factory` 字典，启动或首次调用时解析 | 解耦彻底，适合大型多团队 | 依赖注册时机，缺乏编译期完整性校验 |
| **URL Router（路由表）** | 通过 `myapp://product/detail?id=123` 统一跳转 | 天然兼容 Deep Link、Push 通知与 H5 跳原生 | 复杂对象传参不便，URL 字符串易拼错 |
| **Target-Action（如 CTMediator）** | 通过 Runtime 反射调用约定命名的 `Target_X` 类与 `Action_Y` 方法 | 无需维护中心注册表，OC 时代流行 | 强依赖 OC Runtime 与字符串约定，对纯 Swift 不友好 |
| **Coordinator 模式** | 将页面跳转逻辑从 `UIViewController` / SwiftUI `View` 抽离到独立协调器 | 复用页面流程、降低视图控制器职责 | 需要合理管理子 Coordinator 生命周期防泄漏 |

## 3. 推荐的现代 Swift 实践

1. **接口与实现分离（SPM）**：为业务模块拆出轻量的 `Interface` Target（仅含协议、路由枚举与共享 DTO），其他模块只需依赖 `Interface`，极大缩短增量编译时间。
2. **依赖注入容器**：在主工程 Composition Root 统一注册并装配具体实现，单元测试时可直接替换为 Mock 实现。
3. **统一 Deep Link 路由**：内部页面跳转使用强类型枚举（`enum AppRoute: Hashable`），外部链接（Push、Universal Links、H5）经解析器统一转换为 `AppRoute`。

## 4. 遗留项目渐进式重构策略

- 不要试图一次性重写整个老工程，先从**最底层通用能力**（日志、网络、埋点、设计系统）抽离出独立 SPM 包。
- 对新业务需求采用新架构（如 MVVM + `@Observable` 或 Coordinator）并放在独立 Feature 模块中。
- 在重构关键路径前补齐针对核心业务逻辑的快照或单元测试，确保行为等价。

## 完成自查

- 能画出“主工程壳 -> 业务层 -> 接口层 -> 基础层”的单向依赖图。
- 能对比 SPM 接口分离、Protocol 注册、URL Router 与 Target-Action 的优缺点。
- 能说明如何在不触发全量重写的前提下对老项目进行渐进式模块化。
