---
title: Vue Router 与 Pinia 入门
sidebar_label: 8. 路由与 Pinia
sidebar_position: 8
---

# Vue Router 与 Pinia 入门

页面数量增加后，通常需要根据 URL 显示不同页面；多个页面都要访问的数据则适合放进共享 Store。Vue 生态分别由官方的 Vue Router 和 Pinia 提供这两类能力。

## 安装依赖

在现有 Vue 项目目录中安装：

```bash
npm install vue-router pinia
```

## 配置 Vue Router

创建 `src/router.ts`：

```ts
import { createRouter, createWebHistory } from 'vue-router'
import HomePage from './pages/HomePage.vue'
import AboutPage from './pages/AboutPage.vue'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: HomePage },
    { path: '/about', name: 'about', component: AboutPage },
  ],
})
```

在入口中注册 Router 和 Pinia：

```ts
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { router } from './router'

createApp(App)
  .use(createPinia())
  .use(router)
  .mount('#app')
```

根组件中放置导航和页面出口：

```vue
<template>
  <nav>
    <RouterLink to="/">首页</RouterLink>
    <RouterLink to="/about">关于</RouterLink>
  </nav>
  <RouterView />
</template>
```

`RouterLink` 导航到路由，`RouterView` 显示当前匹配的页面。使用 HTML5 History 模式部署时，服务器需要把应用路由回退到 `index.html`；否则直接打开子路径可能得到 404。更多配置见 [Vue Router 官方指南](https://router.vuejs.org/guide/)。

## 创建 Pinia Store

创建 `src/stores/cart.ts`：

```ts
import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

export const useCartStore = defineStore('cart', () => {
  const itemCount = ref(0)
  const hasItems = computed(() => itemCount.value > 0)

  function addItem() {
    itemCount.value++
  }

  function clear() {
    itemCount.value = 0
  }

  return { itemCount, hasItems, addItem, clear }
})
```

组件中使用 Store：

```vue
<script setup lang="ts">
import { useCartStore } from './stores/cart'

const cart = useCartStore()
</script>

<template>
  <p>购物车商品数：{{ cart.itemCount }}</p>
  <button @click="cart.addItem">添加商品</button>
  <button @click="cart.clear">清空</button>
</template>
```

Pinia Store 通常以业务领域拆分。局部交互状态仍留在组件里；当多个页面或多个组件需要读写同一份状态时，再考虑提升到 Store。Pinia 的 API、插件和 SSR 注意事项见[官方文档](https://pinia.vuejs.org/)。

## 什么时候需要全局状态

- 登录用户、购物车、跨页面筛选条件等需要在多个组件之间共享的数据。
- 业务状态有明确的读取和修改入口，需要统一调试或复用。
- 单个组件内部的输入展开状态、悬浮状态等，通常不需要放进全局 Store。

## 学完之后

现在你已经串起了 Vue 应用从模板、响应式状态、组件复用到路由和共享状态的基本开发流程。可继续学习 [Vue 官方指南](https://vuejs.org/guide/)、TypeScript 进阶、测试和服务端渲染等主题。

继续阅读 [组件组合与属性透传](../02-advanced/01-component-patterns.md)，进一步组织多组件页面和跨组件通信方式。维护已有 Options API 项目时，也可以对照阅读 [Options API 对照指南](09-options-api.md)。
