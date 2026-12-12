---
title: Vue SSR 与 Nuxt 入门
sidebar_label: 7. SSR 与 Nuxt
sidebar_position: 7
---

# Vue SSR 与 Nuxt 入门

普通 Vue 单页应用主要在浏览器创建页面。服务端渲染（SSR）会在服务器先输出 HTML，再由浏览器接管页面并完成水合（hydration）。Nuxt 在 Vue 之上提供了 SSR、文件路由、数据获取和部署能力。

## SPA、SSR 与 SSG

| 方式 | 页面何时生成 | 常见使用场景 |
| --- | --- | --- |
| SPA / CSR | 浏览器加载 JavaScript 后生成页面 | 登录后应用、内部管理后台 |
| SSR | 每个请求由服务器生成 HTML | 内容需要尽快展示、页面数据随请求变化 |
| SSG | 构建时预先生成静态 HTML | 文档、博客、内容相对固定的营销页 |

SSR 不会自动让应用更快：服务器渲染会增加服务器成本和部署复杂度。若页面内容可在构建时确定，SSG 往往更简单；若不需要 SEO 或更快的首屏内容，客户端渲染可能已经足够。

## 创建 Nuxt 项目

当前 Nuxt 4 入门命令：

```bash
npm create nuxt@latest my-nuxt-app
cd my-nuxt-app
npm run dev -- -o
```

Nuxt 4 默认采用 `app/` 目录结构。`app/pages/` 根据文件生成路由，`app/app.vue` 是应用根组件：

```vue
<!-- app/app.vue -->
<template>
  <main>
    <NuxtPage />
  </main>
</template>
```

```vue
<!-- app/pages/index.vue，对应 / -->
<script setup lang="ts">
const title = 'Nuxt 首页'
</script>

<template>
  <h1>{{ title }}</h1>
</template>
```

运行命令、Node.js 要求和模板选项会随着 Nuxt 版本调整，创建项目时请查看 [Nuxt 官方安装指南](https://nuxt.com/docs/4.x/getting-started/installation)。

## 编写同时运行于服务端和浏览器的代码

SSR 应用的组件代码可能先在服务器运行，再在浏览器运行。不要在模块顶层直接访问 `window`、`document` 或 `localStorage`：服务器没有这些浏览器 API。

```vue
<script setup lang="ts">
import { onMounted, ref } from 'vue'

const language = ref('')

onMounted(() => {
  language.value = navigator.language
})
</script>

<template>
  <p v-if="language">浏览器语言：{{ language }}</p>
</template>
```

`onMounted` 只在客户端挂载时执行，适合访问 DOM 或浏览器 API。Nuxt 也提供客户端专用文件和组件约定；优先使用框架提供的能力。

## 避免水合不匹配

服务器 HTML 与客户端首次渲染结果需要一致。随机数、当前本地时间、不同服务端和客户端时区、非法 HTML 嵌套等，都可能导致水合不匹配。首次渲染需要的状态应从服务端安全地传递到客户端；只依赖浏览器的信息应在挂载后显示。

Nuxt 提供自己的数据获取和状态序列化方式。不要把每次请求的用户数据存在模块顶层的单例状态中，避免不同请求间共享数据。

更多概念见 [Vue SSR 指南](https://vuejs.org/guide/scaling-up/ssr.html)、[Nuxt 介绍](https://nuxt.com/docs/4.x/getting-started/introduction) 和 [Nuxt 页面路由](https://nuxt.com/docs/4.x/directory-structure/app/pages)。
