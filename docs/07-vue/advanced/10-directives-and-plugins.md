---
title: Vue 自定义指令与插件
sidebar_label: 10. 指令与插件
sidebar_position: 10
---

# Vue 自定义指令与插件

组件负责界面组合，组合式函数负责复用状态逻辑。只有需要直接操作普通 DOM 元素时，才考虑自定义指令；需要为整个应用安装能力时，可以编写插件。

## 编写局部自定义指令

下面的 `v-focus` 在输入框挂载后获得焦点：

```vue
<script setup lang="ts">
const vFocus = {
  mounted(element: HTMLInputElement) {
    element.focus()
  },
}
</script>

<template>
  <input v-focus aria-label="搜索">
</template>
```

在 `<script setup>` 中，名称以 `v` 开头的变量可以作为局部指令使用；`vFocus` 对应模板中的 `v-focus`。局部指令适合限定在一个组件使用的行为。

## 接收指令参数和修饰符

```vue
<script setup lang="ts">
const vColor = {
  mounted(element: HTMLElement, binding: { value: string }) {
    element.style.color = binding.value
  },
  updated(element: HTMLElement, binding: { value: string }) {
    element.style.color = binding.value
  },
}
</script>

<template>
  <p v-color="textColor">主题色文本</p>
</template>
```

指令钩子可以读取 `binding.value`、`binding.arg` 和 `binding.modifiers`。复杂行为若能通过组件、`:class`、`:style` 或组合式函数表达，就不要用指令绕过 Vue 的声明式渲染。

## 编写应用级插件

插件通常通过 `app.use()` 安装，可以注册全局指令或组件，也可以用 `app.provide()` 提供可注入的依赖：

```ts
// src/plugins/logger.ts
import type { App, InjectionKey } from 'vue'

export interface Logger {
  info(message: string): void
}

export const loggerKey: InjectionKey<Logger> = Symbol('logger')

export const loggerPlugin = {
  install(app: App) {
    const logger: Logger = {
      info(message) {
        console.info(`[app] ${message}`)
      },
    }

    app.provide(loggerKey, logger)
  },
}
```

在入口中安装：

```ts
createApp(App)
  .use(loggerPlugin)
  .mount('#app')
```

组件可以用 `inject(loggerKey)` 获取依赖。`app.use()` 负责安装应用级插件；不要把许多无关能力塞进一个全局插件，也要少用全局属性，避免隐藏依赖。

## 适用边界

- 需要复用有状态逻辑：优先写组合式函数。
- 需要自定义某类 UI 的外观或交互：优先写组件。
- 需要对原生元素执行聚焦、观察尺寸等低层 DOM 操作：考虑自定义指令。
- 需要在应用启动时注册全局能力：考虑插件。

参考 [Vue 自定义指令指南](https://vuejs.org/guide/reusability/custom-directives.html) 和 [插件指南](https://vuejs.org/guide/reusability/plugins.html)。
