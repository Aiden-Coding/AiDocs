---
title: Vue 3 入门与开发路线
sidebar_label: 介绍 & 学习路线
sidebar_position: 0
slug: /vue/
---

# Vue 3 入门与开发路线

本教程以 **Vue 3、Composition API、`<script setup>` 和 TypeScript** 为主线，从创建项目开始，逐步构建可交互的页面、拆分组件，并接入路由和全局状态。示例基于 Vue 单文件组件（`.vue`），适合已经了解 HTML、CSS 和 JavaScript 基础的读者。

## 学习路线

| 顺序 | 主题 | 学完后可以 |
| --- | --- | --- |
| 1 | [创建第一个 Vue 应用](basic/1-quick-start.md) | 使用官方脚手架运行开发服务器，读懂 `.vue` 文件结构 |
| 2 | [模板语法与指令](basic/2-template-syntax.md) | 绑定数据、处理条件和列表、响应用户事件 |
| 3 | [响应式状态](basic/3-reactivity.md) | 使用 `ref`、`reactive` 和 `computed` 管理界面状态 |
| 4 | [事件与表单](basic/4-events-and-forms.md) | 处理事件、构建输入表单并完成校验 |
| 5 | [组件、Props、事件与插槽](basic/5-components.md) | 拆分组件并建立清晰的父子数据流 |
| 6 | [侦听器与生命周期](basic/6-watchers-lifecycle.md) | 运行副作用、清理资源并安全响应状态变化 |
| 7 | [组合式函数与 TypeScript](basic/7-composables-typescript.md) | 抽取可复用逻辑并为它添加类型 |
| 8 | [Vue Router 与 Pinia](basic/8-router-pinia.md) | 为应用增加页面路由和共享状态 |

## 进阶应用开发

掌握基础后，可以继续学习组件组织、工程级路由与状态管理、测试和性能优化：

- [组件组合与依赖注入](advanced/1-component-patterns.md)：具名插槽、作用域插槽、`provide` / `inject`。
- [Vue Router 进阶](advanced/2-router-advanced.md)：动态路由、嵌套路由、懒加载和导航守卫。
- [Pinia Store 设计](advanced/3-pinia-practice.md)：异步 Action、响应式解构和 Store 边界。
- [Vue 组件测试](advanced/4-testing.md)：用 Vitest 和 Vue Test Utils 测试用户可见行为。
- [性能优化与发布检查](advanced/5-performance.md)：先测量，再处理首屏加载和更新性能。
- [内置组件与动画](advanced/6-built-in-components.md)：使用 Transition、Teleport、KeepAlive 等组件。
- [SSR 与 Nuxt 入门](advanced/7-ssr-nuxt.md)：理解服务端渲染、水合，并创建 Nuxt 应用。
- [安全与可访问性](advanced/8-security-accessibility.md)：避免模板注入并构建易操作的界面。
- [实战：任务清单应用](advanced/9-capstone-task-list.md)：组合响应式状态、组件事件、Pinia 和测试。
- [自定义指令与插件](advanced/10-directives-and-plugins.md)：封装 DOM 行为和应用级能力。
- [TypeScript 泛型组件](advanced/11-typescript-generics.md)：为可复用组件设计严格类型。
- [响应式与渲染机制](advanced/12-rendering-internals.md)：理解依赖追踪、虚拟 DOM 与编译优化。
- [API 请求与数据分层](advanced/13-api-data-layer.md)：分离请求、响应式状态和页面展示。

## 推荐学习顺序

先读第 1 至第 5 篇，完成一个由多个组件组成的小页面；然后学习侦听器、组合式函数、路由和 Pinia。Vue 也支持 Options API；掌握基本概念后，可以再通过[官方 API 风格说明](https://vuejs.org/guide/introduction.html#api-styles)了解两种写法的区别。

本教程参考 [Vue 官方指南](https://vuejs.org/guide/introduction.html)、[Vue Router](https://router.vuejs.org/) 和 [Pinia](https://pinia.vuejs.org/) 文档。工具链和生态库会持续更新，开始新项目时请以这些官方文档为准。
