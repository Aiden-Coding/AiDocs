---
title: Vue API 请求与数据分层
sidebar_label: 13. API 与数据分层
sidebar_position: 13
---

# Vue API 请求与数据分层

页面请求数据时，容易把 URL、加载状态、错误处理和 UI 全塞在一个组件里。把传输层、响应式请求状态和页面展示分开，可以让代码更容易复用和测试。

## 先封装 HTTP 响应处理

```ts
// src/services/http.ts
export async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal })

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }

  // T 是调用方提供的静态类型；生产项目还应按 API 契约校验运行时数据。
  return await response.json() as T
}
```

这一层统一处理网络协议细节，不依赖 Vue 组件或 Pinia。

## 把请求状态封装为组合式函数

```ts
// src/composables/useUser.ts
import { ref, watch, type Ref } from 'vue'
import { getJson } from '../services/http'

interface User {
  id: string
  name: string
}

export function useUser(userId: Ref<string>) {
  const user = ref<User | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  watch(userId, async (id, _oldId, onCleanup) => {
    const controller = new AbortController()
    onCleanup(() => controller.abort())

    loading.value = true
    error.value = null

    try {
      user.value = await getJson<User>(
        `/api/users/${encodeURIComponent(id)}`,
        controller.signal,
      )
    } catch (cause) {
      if (controller.signal.aborted) return
      error.value = cause instanceof Error ? cause.message : '请求失败'
      user.value = null
    } finally {
      if (!controller.signal.aborted) loading.value = false
    }
  }, { immediate: true })

  return { user, loading, error }
}
```

侦听器注册清理函数后，如果 `userId` 改变或组件停止侦听，旧请求会被取消，避免过期响应覆盖新用户的数据。

## 在页面中组合状态和视图

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useUser } from './composables/useUser'

const userId = ref('u-123')
const { user, loading, error } = useUser(userId)
</script>

<template>
  <p v-if="loading">正在加载…</p>
  <p v-else-if="error" role="alert">加载失败：{{ error }}</p>
  <section v-else-if="user">
    <h1>{{ user.name }}</h1>
  </section>
</template>
```

## 何时提升到 Pinia

局部页面只使用一次的数据，可以留在组件或组合式函数中。如果多个页面需要共享同一份数据、需要缓存或需要统一触发业务操作，再考虑将状态放入 Pinia。不要把服务端数据、临时输入状态和所有请求结果都无差别地塞进全局 Store。

## 分层职责速查

| 层 | 负责内容 | 依赖 Vue 吗 |
| --- | --- | --- |
| `services/` | HTTP、序列化、API 协议 | 否 |
| `composables/` | 响应式请求状态和可复用逻辑 | 是 |
| `stores/` | 跨组件共享的业务状态 | 是，通常使用 Pinia |
| `components/`、`pages/` | 交互和展示 | 是 |

这只是常见组织方式，不是必须采用的目录规范。项目规模小时，可以从少量文件开始，出现重复职责后再拆分。
