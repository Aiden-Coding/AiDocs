---
title: 创建第一个 Vue 3 应用
sidebar_label: 1. 快速开始
sidebar_position: 1
---

# 创建第一个 Vue 3 应用

Vue 是用于构建用户界面的渐进式框架。小页面可以只挂载一个交互组件；完整的前端应用则可以组合单文件组件、路由、状态管理和构建工具。

## 1. 使用官方脚手架创建项目

新项目推荐使用官方的 `create-vue` 脚手架。它会根据选择生成基于 Vite 的 Vue 项目：

```bash
npm create vue@latest
```

按提示填写项目名并选择功能。初学者可以先启用 TypeScript，其余选项可按项目需要决定。创建完成后进入目录并启动开发服务器：

```bash
cd my-vue-app
npm install
npm run dev
```

开发服务器会打印本地访问地址。脚手架生成的项目可能随版本增加配置选项，若选项与示例不同，以终端提示和 [Vue 快速开始文档](https://vuejs.org/guide/quick-start.html)为准。

## 2. 认识单文件组件

Vue 单文件组件通常把逻辑、模板和样式放在一个 `.vue` 文件里：

```vue
<script setup lang="ts">
import { ref } from 'vue'

const name = ref('Vue')
</script>

<template>
  <main class="greeting">
    <h1>你好，{{ name }}！</h1>
  </main>
</template>

<style scoped>
.greeting {
  padding: 1rem;
}
</style>
```

- `<script setup>` 使用 Composition API。顶层声明可以直接在模板里使用。
- `<template>` 描述页面结构，Vue 会根据状态更新页面。
- `<style scoped>` 将样式限制在当前组件，避免普通选择器影响其他组件。

`lang="ts"` 表示脚本使用 TypeScript；不需要 TypeScript 时可以写成 `<script setup>`。

## 3. 应用从哪里启动

脚手架通常通过 `src/main.ts` 创建 Vue 应用，再把根组件挂载到 `index.html` 中的 `#app` 元素：

```ts
import { createApp } from 'vue'
import App from './App.vue'

createApp(App).mount('#app')
```

`App.vue` 是根组件。随着项目变大，可以把页面拆分成多个小组件，再由根组件组合起来。

## 4. 修改根组件并观察热更新

在 `src/App.vue` 中将模板换成下面的内容，保存后开发服务器会更新页面：

```vue
<script setup lang="ts">
import { ref } from 'vue'

const count = ref(0)
</script>

<template>
  <main>
    <h1>计数器</h1>
    <p>当前计数：{{ count }}</p>
    <button @click="count++">加一</button>
  </main>
</template>
```

这里的 `count` 是响应式状态。按钮点击后它的值改变，模板会显示新值。下一篇会讲模板表达式、指令和事件绑定。

## 5. 常见目录

| 路径 | 用途 |
| --- | --- |
| `src/main.ts` | 创建 Vue 应用并注册全局插件 |
| `src/App.vue` | 根组件 |
| `src/components/` | 可复用的 UI 组件 |
| `public/` | 原样复制到构建产物根目录的静态文件 |
| `index.html` | 应用 HTML 入口 |

## 自检

- [ ] 能使用 `npm create vue@latest` 创建项目并启动开发服务器。
- [ ] 能指出 `<script setup>`、`<template>` 和 `<style>` 各自的用途。
- [ ] 知道 `createApp(App).mount('#app')` 如何挂载根组件。

## 下一步

继续阅读[模板语法与指令](02-template-syntax.md)，学习数据绑定、条件渲染、列表渲染和事件处理。
