---
title: Vue 组合式函数与 TypeScript
sidebar_label: 7. 组合式函数与类型
sidebar_position: 7
---

# Vue 组合式函数与 TypeScript

组合式函数（Composable）是一个使用 Vue Composition API、用于复用有状态逻辑的普通函数。命名通常以 `use` 开头，例如 `useCounter`、`useSearch`。

## 从组件中抽取逻辑

创建 `src/composables/useCounter.ts`：

```ts
import { computed, ref } from 'vue'

export function useCounter(initialValue = 0) {
  const count = ref(initialValue)
  const doubled = computed(() => count.value * 2)

  function increment() {
    count.value++
  }

  function reset() {
    count.value = initialValue
  }

  return { count, doubled, increment, reset }
}
```

在组件中调用：

```vue
<script setup lang="ts">
import { useCounter } from './composables/useCounter'

const { count, doubled, increment, reset } = useCounter(5)
</script>

<template>
  <p>{{ count }} × 2 = {{ doubled }}</p>
  <button @click="increment">加一</button>
  <button @click="reset">重置</button>
</template>
```

每次调用 `useCounter` 都会创建独立的 `count`。组合式函数返回响应式引用，解构这些引用后仍可在模板中保持响应式。

## 为输入和返回值增加类型

TypeScript 可以推导大多数 Vue API 的类型；复杂数据可显式声明：

```ts
import { ref } from 'vue'

interface Task {
  id: number
  title: string
  done: boolean
}

const tasks = ref<Task[]>([])

function addTask(title: string): Task {
  const task: Task = {
    id: Date.now(),
    title,
    done: false,
  }
  tasks.value.push(task)
  return task
}
```

组件 Props 和事件也可以用类型声明：

```ts
const props = defineProps<{
  task: Task
  compact?: boolean
}>()

const emit = defineEmits<{
  toggle: [id: Task['id']]
}>()
```

类型只在开发和构建阶段检查，不会自动验证来自网络、URL 或用户输入的数据。外部数据仍需要运行时解析与校验。

## 组合式函数的设计建议

- 一项函数聚焦一个完整职责，例如分页、窗口尺寸、搜索或本地存储。
- 通过参数接收配置，通过返回值暴露调用方需要的状态和操作。
- 需要访问浏览器 API 时，注意服务端渲染环境可能没有 `window` 和 `document`。
- 资源由组合式函数创建时，也应提供对应的清理逻辑。

## 下一步

继续阅读[Vue Router 与 Pinia](08-router-pinia.md)，学习页面导航和跨组件共享状态。
