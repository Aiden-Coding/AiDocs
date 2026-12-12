---
title: Vue 模板语法与常用指令
sidebar_label: 2. 模板语法
sidebar_position: 2
---

# Vue 模板语法与常用指令

Vue 模板是带有增强语法的 HTML。模板可以读取组件状态，并通过指令声明属性绑定、条件显示、列表重复和事件监听。

## 文本与属性绑定

双大括号用于文本插值；`v-bind` 将表达式结果绑定到 HTML 属性，常缩写成 `:`：

```vue
<script setup lang="ts">
import { ref } from 'vue'

const title = ref('学习 Vue')
const imageUrl = ref('/images/vue-logo.svg')
const isDisabled = ref(false)
</script>

<template>
  <h1>{{ title }}</h1>
  <img :src="imageUrl" :alt="title">
  <button :disabled="isDisabled">开始</button>
</template>
```

插值和绑定表达式适合放简短表达式；复杂计算应提取为脚本中的函数或 `computed`。

## 条件渲染：`v-if` 与 `v-show`

```vue
<template>
  <p v-if="status === 'success'">保存成功</p>
  <p v-else-if="status === 'loading'">正在保存…</p>
  <p v-else>等待操作</p>

  <aside v-show="showHelp">操作帮助</aside>
</template>
```

- `v-if` 按条件创建或销毁元素，适合不常切换的分支。
- `v-show` 始终保留元素，只切换 CSS 显示状态，适合频繁显示/隐藏。
- `v-else` 和 `v-else-if` 要紧跟对应的 `v-if` 分支。

## 列表渲染：`v-for`

```vue
<script setup lang="ts">
const todos = [
  { id: 101, text: '熟悉模板语法', done: true },
  { id: 102, text: '编写一个组件', done: false },
]
</script>

<template>
  <ul>
    <li v-for="todo in todos" :key="todo.id">
      <span>{{ todo.text }}</span>
      <span v-if="todo.done">（完成）</span>
    </li>
  </ul>
</template>
```

`key` 为每一项提供稳定身份，帮助 Vue 在插入、删除和排序时正确复用 DOM。优先使用数据中的唯一 ID，不要在列表会变动时用数组索引充当 key。

## 事件监听：`v-on`

`v-on` 常缩写成 `@`：

```vue
<script setup lang="ts">
import { ref } from 'vue'

const message = ref('还没有点击')

function updateMessage(event: MouseEvent) {
  const button = event.currentTarget as HTMLButtonElement
  message.value = `点击了：${button.textContent}`
}
</script>

<template>
  <button @click="updateMessage">更新消息</button>
  <p>{{ message }}</p>
</template>
```

常见修饰符：

| 修饰符 | 用途 |
| --- | --- |
| `.prevent` | 调用 `event.preventDefault()`，常用于表单提交 |
| `.stop` | 阻止事件继续冒泡 |
| `.once` | 只处理一次事件 |
| `.enter` | 只响应 Enter 键 |

```vue
<form @submit.prevent="save">
  <input @keyup.enter="search">
</form>
```

## 动态 class 和 style

绑定对象可按状态切换 class，也可以绑定行内样式：

```vue
<script setup lang="ts">
import { ref } from 'vue'

const isActive = ref(true)
const color = ref('teal')
</script>

<template>
  <p :class="{ active: isActive }" :style="{ color }">
    状态会反映到样式中
  </p>
</template>
```

## 常见误区

- `{{ value }}` 会作为文本显示；需要动态设置属性时用 `:src="value"` 等属性绑定。
- 不要在模板里写大型业务逻辑。抽成命名函数或计算属性后更容易阅读和复用。
- `v-if` 和 `v-for` 尽量不要放在同一个元素上。先用 `computed` 过滤出列表，再渲染结果。

## 下一步

阅读[响应式状态](03-reactivity.md)，了解为什么修改 `ref` 能触发页面更新。
