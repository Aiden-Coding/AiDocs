---
title: Pinia Store 设计与异步状态管理
sidebar_label: 3. Pinia 实践
sidebar_position: 3
---

# Pinia Store 设计与异步状态管理

Pinia 为 Vue 应用提供可组合、可调试的共享状态。Store 通常按业务职责拆分，封装状态、派生值和操作状态的 Action。

## 用 Store 封装异步操作

下面的 Store 为用户列表管理加载状态、错误和数据：

```ts
// src/stores/users.ts
import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

interface User {
  id: number
  name: string
}

export const useUsersStore = defineStore('users', () => {
  const users = ref<User[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const userCount = computed(() => users.value.length)

  async function fetchUsers() {
    loading.value = true
    error.value = null

    try {
      const response = await fetch('/api/users')
      if (!response.ok) throw new Error(`请求失败：${response.status}`)
      users.value = await response.json() as User[]
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : '未知错误'
    } finally {
      loading.value = false
    }
  }

  return { users, loading, error, userCount, fetchUsers }
})
```

网络请求被封装在 `fetchUsers` Action 中，组件只需要触发操作并展示 Store 状态。实际项目要校验服务端 JSON 的结构，不要仅依赖 TypeScript 类型断言。

## 在组件中使用 Store

```vue
<script setup lang="ts">
import { onMounted } from 'vue'
import { useUsersStore } from '../stores/users'

const usersStore = useUsersStore()

onMounted(() => {
  void usersStore.fetchUsers()
})
</script>

<template>
  <p v-if="usersStore.loading">加载中…</p>
  <p v-else-if="usersStore.error" role="alert">{{ usersStore.error }}</p>
  <ul v-else>
    <li v-for="user in usersStore.users" :key="user.id">{{ user.name }}</li>
  </ul>
</template>
```

组件也可以根据用户操作调用 Action。由 Store 维护跨组件共享的数据，由组件维护只在自身生命周期内使用的 UI 状态。

## 解构 Store 时保持响应性

直接解构 Store 的状态字段会得到当时的值。需要解构状态或 Getter 时，使用 `storeToRefs`：

```ts
import { storeToRefs } from 'pinia'
import { useUsersStore } from '../stores/users'

const usersStore = useUsersStore()
const { users, loading, error, userCount } = storeToRefs(usersStore)
const { fetchUsers } = usersStore
```

Action 是函数，可以直接从 Store 解构；状态和 Getter 则通过 `storeToRefs` 保持响应式。

## Store 的边界与安全

- 不要把所有临时 UI 状态都放进一个超大的全局 Store。
- Store 之间的依赖应保持简单，避免循环依赖和难以追踪的隐式调用。
- API 错误、加载中和空结果是不同状态，界面应分别处理。
- SSR 应用需要正确隔离每个请求的 Store 实例，不能把用户相关状态写入服务器进程级共享对象。
- 前端 Store 不是安全边界。敏感数据的授权和验证必须放在服务端。

更多内容见 [Pinia 定义 Store](https://pinia.vuejs.org/core-concepts/) 和 [Actions](https://pinia.vuejs.org/core-concepts/actions.html)。
