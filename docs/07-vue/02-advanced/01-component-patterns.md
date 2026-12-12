---
title: Vue 组件组合、依赖注入与属性透传
sidebar_label: 1. 组件组合与属性透传
sidebar_position: 1
---

# Vue 组件组合、依赖注入与属性透传

组件除了通过 Props 和事件传递数据，还可以用插槽组合内容，用 `provide` / `inject` 传递跨层级依赖。组件包装原生元素时，还要理解父组件传入的 `class`、`aria-*` 和事件监听器如何透传。根据组件关系选择最简单、最清晰的通信方式。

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

## 组件透传属性

传给组件、但没有声明为 Props 或组件事件的属性和监听器，称为透传属性。单根节点组件会默认把它们放到根节点上；常见例子有 `class`、`style`、`id`、`aria-*` 和原生事件监听器。

```vue
<!-- ActionButton.vue -->
<script setup lang="ts">
defineProps<{
  disabled?: boolean
}>()

const emit = defineEmits<{
  click: [event: MouseEvent]
}>()
</script>

<template>
  <button type="button" :disabled="disabled" @click="emit('click', $event)">
    保存
  </button>
</template>
```

使用时，`disabled` 会作为组件 Prop 传入；`class` 和 `aria-label` 会落到根 `<button>` 上，父组件的 `class` 会与按钮自身的 class 合并。因为组件声明了 `click` 事件，父组件的 `@click` 会作为组件事件处理：

```vue
<ActionButton
  class="primary-button"
  aria-label="保存更改"
  @click="save"
/>
```

组件有多个根节点时，Vue 无法判断透传属性应放到哪个节点。可以关闭自动继承，再把 `$attrs` 显式绑定到目标元素：

```vue
<!-- SearchField.vue -->
<script setup lang="ts">
defineOptions({ inheritAttrs: false })
</script>

<template>
  <label class="search-field">
    <span>搜索</span>
    <input v-bind="$attrs" type="search">
  </label>
</template>
```

这里调用方传入的 `class`、`aria-label` 和未声明的事件监听器都会绑定到 `<input>`，而不是外层 `<label>`。`defineOptions()` 从 Vue 3.3 起可在 `<script setup>` 中设置组件选项。若根节点只有一个，默认继承通常最简单；需要把属性转发到特定内部元素，或组件有多个根节点时，再显式控制继承行为。

## 通信方式怎么选

| 场景 | 推荐方式 |
| --- | --- |
| 父组件给直接子组件传数据 | Props |
| 子组件报告用户操作 | Emits 事件 |
| 布局把内容放入指定区域 | 插槽 |
| 跨多层组件共享局部上下文 | `provide` / `inject` |
| 多个页面共享业务状态 | Pinia |

依赖注入会降低中间层的传递负担，但也会让依赖不那么显眼。先从 Props、事件和插槽开始，在确实需要跨层共享时再使用 `provide` / `inject`。

更多细节见 [Vue 插槽指南](https://vuejs.org/guide/components/slots.html)、[依赖注入指南](https://vuejs.org/guide/components/provide-inject.html)和[透传属性指南](https://vuejs.org/guide/components/attrs.html)。
