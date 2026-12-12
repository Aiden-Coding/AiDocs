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
| 1 | [创建第一个 Vue 应用](01-basic/01-quick-start.md) | 使用官方脚手架运行开发服务器，读懂 `.vue` 文件结构 |
| 2 | [模板语法与指令](01-basic/02-template-syntax.md) | 绑定数据、处理条件和列表、响应用户事件 |
| 3 | [响应式状态](01-basic/03-reactivity.md) | 使用 `ref`、`reactive` 和 `computed` 管理界面状态 |
| 4 | [事件与表单](01-basic/04-events-and-forms.md) | 处理事件、构建输入表单并完成校验 |
| 5 | [组件、Props、事件、插槽与模板引用](01-basic/05-components.md) | 拆分组件、建立父子数据流，并在需要时访问 DOM 或子组件公开方法 |
| 6 | [侦听器与生命周期](01-basic/06-watchers-lifecycle.md) | 运行副作用、清理资源并安全响应状态变化 |
| 7 | [组合式函数与 TypeScript](01-basic/07-composables-typescript.md) | 抽取可复用逻辑并为它添加类型 |
| 8 | [Vue Router 与 Pinia](01-basic/08-router-pinia.md) | 为应用增加页面路由和共享状态 |
| 9 | [Options API 对照与阅读指南](01-basic/09-options-api.md) | 阅读既有 Options API 代码并理解它与 Composition API 的对应关系 |

## 进阶应用开发

掌握基础后，可以继续学习组件组织、工程级路由与状态管理、测试和性能优化：

- [组件组合、依赖注入与属性透传](02-advanced/01-component-patterns.md)：具名插槽、`provide` / `inject`、透传属性及其显式转发。
- [Vue Router 进阶](02-advanced/02-router-advanced.md)：动态路由、嵌套路由、懒加载和导航守卫。
- [Pinia Store 设计](02-advanced/03-pinia-practice.md)：异步 Action、响应式解构和 Store 边界。
- [Vue 组件测试](02-advanced/04-testing.md)：用 Vitest 和 Vue Test Utils 测试用户可见行为。
- [性能优化与发布检查](02-advanced/05-performance.md)：先测量，再处理首屏加载和更新性能。
- [内置组件与动画](02-advanced/06-built-in-components.md)：使用 Transition、Teleport、KeepAlive，并了解实验性 Suspense 的适用边界。
- [SSR 与 Nuxt 入门](02-advanced/07-ssr-nuxt.md)：理解服务端渲染、水合，并创建 Nuxt 应用。
- [安全与可访问性](02-advanced/08-security-accessibility.md)：避免模板注入并构建易操作的界面。
- [实战：任务清单应用](02-advanced/09-capstone-task-list.md)：组合响应式状态、组件事件、Pinia 和测试。
- [自定义指令与插件](02-advanced/10-directives-and-plugins.md)：封装 DOM 行为和应用级能力。
- [TypeScript 泛型组件](02-advanced/11-typescript-generics.md)：为可复用组件设计严格类型。
- [响应式与渲染机制](02-advanced/12-rendering-internals.md)：理解依赖追踪、虚拟 DOM 与编译优化。
- [API 请求与数据分层](02-advanced/13-api-data-layer.md)：分离请求、响应式状态和页面展示。
- [异步组件与错误处理](02-advanced/14-async-and-errors.md)：为按需加载和运行时异常提供反馈。
- [Nuxt 数据获取](02-advanced/15-nuxt-data-fetching.md)：用 SSR 友好的方式加载数据并处理状态。
- [Vue 2 到 Vue 3 迁移](02-advanced/16-vue2-migration.md)：识别常见破坏性变更并规划升级顺序。
- [单文件组件样式组织](02-advanced/17-style-strategies.md)：组合全局 CSS、scoped 样式和动态主题。
- [Playwright 端到端测试](02-advanced/18-e2e-playwright.md)：在真实浏览器中验证用户流程。
- [Vite 构建与部署](02-advanced/19-vite-build-deploy.md)：管理环境变量、资源路径和静态发布。
- [Pinia 与组合式函数测试](02-advanced/20-testing-stores-composables.md)：隔离 Store、插件和生命周期依赖。
- [Vue 组件库打包](02-advanced/21-component-library.md)：用 Vite library mode 导出可复用组件。
- [Vue I18n 多语言](02-advanced/22-i18n.md)：组织翻译消息、切换语言和格式化数字。

## 代码实战案例

从 [实战案例索引](03-practice/00-readme.md)选择按难度排列的完整练习：

- [商品筛选列表](03-practice/01-filterable-product-list.md)：响应式状态、筛选、排序和空状态。
- [文章浏览器](03-practice/02-article-browser.md)：路由、异步请求、加载状态和错误重试。
- [购物车工作台](03-practice/03-shopping-cart.md)：Pinia、持久化、表单校验、组件和 Store 测试。
- [任务清单应用](02-advanced/09-capstone-task-list.md)：组合式响应式状态与组件通信的综合项目。

## 推荐学习顺序

先读第 1 至第 5 篇，完成一个由多个组件组成的小页面；然后学习侦听器、组合式函数、路由和 Pinia。维护使用 Options API 的项目时，可选读 [Options API 对照指南](01-basic/09-options-api.md)，了解它与 Composition API 的对应关系。

基础学完后，先完成 [商品筛选列表](03-practice/01-filterable-product-list.md)；熟悉路由和异步请求后，再做 [文章浏览器](03-practice/02-article-browser.md)；掌握 Pinia、测试和工程化后，挑战 [购物车工作台](03-practice/03-shopping-cart.md)。

本教程参考 [Vue 官方指南](https://vuejs.org/guide/introduction.html)、[Vue Router](https://router.vuejs.org/) 和 [Pinia](https://pinia.vuejs.org/) 文档。工具链和生态库会持续更新，开始新项目时请以这些官方文档为准。
