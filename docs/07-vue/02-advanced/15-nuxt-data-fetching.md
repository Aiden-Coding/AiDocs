---
title: Nuxt useFetch 与服务端数据获取
sidebar_label: 15. Nuxt 数据获取
sidebar_position: 15
---

# Nuxt `useFetch` 与服务端数据获取

Nuxt 页面可能先在服务器渲染，再在浏览器水合。如果在组件 `setup` 中直接调用普通 `$fetch` 加载首屏数据，同一请求可能在服务器和浏览器各发起一次。`useFetch` 和 `useAsyncData` 会将服务器结果序列化到 Nuxt payload，供客户端水合时复用。

## 用 `useFetch` 读取 API

```vue
<!-- app/pages/index.vue -->
<script setup lang="ts">
interface Notice {
  id: string
  title: string
}

const {
  data: notices,
  status,
  error,
  refresh,
} = await useFetch<Notice[]>('/api/notices')
</script>

<template>
  <main>
    <h1>公告</h1>

    <p v-if="status === 'pending'">加载中…</p>
    <p v-else-if="error" role="alert">暂时无法加载公告。</p>
    <ul v-else-if="notices">
      <li v-for="notice in notices" :key="notice.id">{{ notice.title }}</li>
    </ul>

    <button type="button" @click="refresh">重新加载</button>
  </main>
</template>
```

`data`、`status` 和 `error` 都是响应式引用。网络返回类型的泛型不会在运行时校验 JSON，数据边界仍需要根据实际 API 契约做解析和验证。

## 动态 URL 与自动刷新

当请求 URL 依赖路由参数时，传入 getter。依赖变化后，Nuxt 会重新请求：

```vue
<script setup lang="ts">
const route = useRoute()
const userId = computed(() => String(route.params.id))

const { data: user, status, error } = await useFetch(
  () => `/api/users/${encodeURIComponent(userId.value)}`,
)
</script>
```

## 何时使用 `$fetch` 或 `useAsyncData`

- **`useFetch`**：常见 HTTP 请求，需要 SSR 结果传给客户端，并使用返回的响应式状态。
- **`useAsyncData`**：需要组合多个异步操作、传递自定义 key 或更细致控制缓存与执行逻辑。
- **`$fetch`**：用户点击后提交表单、删除记录等事件触发的请求，通常不需要作为首屏 SSR 数据。

不要为了规避水合重复请求，把所有请求都移到 `onMounted`；这样会让首屏先显示空状态，也失去 SSR 数据传递的好处。

## Nuxt 服务端 API 路由

可以在 `server/api/` 下定义同源服务端接口：

```ts
// server/api/notices.get.ts
export default defineEventHandler(() => {
  return [
    { id: 'n1', title: '欢迎使用任务中心' },
    { id: 'n2', title: '本周五进行系统维护' },
  ]
})
```

生产项目应在服务端路由中校验参数和权限，并从安全的数据源读取信息。客户端隐藏按钮不能代替服务端鉴权。

细节见 Nuxt 的[数据获取指南](https://nuxt.com/docs/4.x/getting-started/data-fetching)、[`useFetch` API](https://nuxt.com/docs/4.x/api/composables/use-fetch) 和 [`useAsyncData` API](https://nuxt.com/docs/4.x/api/composables/use-async-data)。
