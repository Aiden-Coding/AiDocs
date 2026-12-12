---
title: Vue 组件组合与依赖注入
sidebar_label: 1. 组件组合模式
sidebar_position: 1
---

# Vue 组件组合与依赖注入

组件除了通过 Props 和事件传递数据，还可以用插槽组合内容，用 `provide` / `inject` 传递跨层级依赖。根据组件关系选择最简单、最清晰的通信方式。

## 默认插槽与具名插槽

默认插槽适合可替换的主体内容；具名插槽适合有多个内容区域的布局：

```vue
<!-- PagePanel.vue -->
<template>
  <section class="panel">
    <header><slot name="header">面板</slot></header>
    <main><slot /></main>
    <footer><slot name="footer" /></footer>
  </section>
</template>
```

```vue
<PagePanel>
  <template #header>
    <h2>项目概览</h2>
  </template>

  <p>这里放置页面主体内容。</p>

  <template #footer>
    <button>查看详情</button>
  </template>
</PagePanel>
```

`#header` 是 `v-slot:header` 的缩写。父组件决定内容，子组件决定内容放置的位置和布局。

## 作用域插槽

子组件可以把数据作为插槽 Prop 暴露给父组件：

```vue
<!-- UserList.vue -->
<script setup lang="ts">
defineProps<{
  users: Array<{ id: number; name: string; role: string }>
}>()
</script>

<template>
  <ul>
    <li v-for="user in users" :key="user.id">
      <slot name="user" :user="user">
        {{ user.name }}
      </slot>
    </li>
  </ul>
</template>
```

```vue
<UserList :users="users">
  <template #user="{ user }">
    <strong>{{ user.name }}</strong>（{{ user.role }}）
  </template>
</UserList>
```

作用域插槽适合“子组件管理数据或遍历，父组件决定每项长什么样”的场景。简单布局优先使用普通插槽，避免抽象过度。

## 用 `provide` / `inject` 传递跨层级依赖

当中间组件只负责转发同一份数据时，可以考虑依赖注入：

```ts
// theme.ts
import type { InjectionKey, Ref } from 'vue'

export interface ThemeContext {
  theme: Ref<'light' | 'dark'>
  toggleTheme: () => void
}

export const themeKey: InjectionKey<ThemeContext> = Symbol('theme')
```

```vue
<!-- App.vue：提供数据的一端 -->
<script setup lang="ts">
import { provide, ref } from 'vue'
import { themeKey } from './theme'

const theme = ref<'light' | 'dark'>('light')

function toggleTheme() {
  theme.value = theme.value === 'light' ? 'dark' : 'light'
}

provide(themeKey, { theme, toggleTheme })
</script>

<template>
  <DeeplyNestedToolbar />
</template>
```

后代组件使用 `inject(themeKey)` 获取上下文。通常由提供方保留状态写入权，后代通过函数请求修改，避免到处直接改变共享状态。

## 通信方式怎么选

| 场景 | 推荐方式 |
| --- | --- |
| 父组件给直接子组件传数据 | Props |
| 子组件报告用户操作 | Emits 事件 |
| 布局把内容放入指定区域 | 插槽 |
| 跨多层组件共享局部上下文 | `provide` / `inject` |
| 多个页面共享业务状态 | Pinia |

依赖注入会降低中间层的传递负担，但也会让依赖不那么显眼。先从 Props、事件和插槽开始，在确实需要跨层共享时再使用 `provide` / `inject`。

更多细节见 [Vue 插槽指南](https://vuejs.org/guide/components/slots.html) 和 [依赖注入指南](https://vuejs.org/guide/components/provide-inject.html)。
