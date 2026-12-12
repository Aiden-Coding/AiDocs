---
title: Vue 侦听器与生命周期
sidebar_label: 6. 侦听器与生命周期
sidebar_position: 6
---

# Vue 侦听器与生命周期

组件会经历创建、挂载、更新和卸载等阶段。生命周期钩子让我们在合适时机执行代码；`watch` 用于在指定响应式状态改变时运行副作用。

## 常用生命周期钩子

使用 Composition API 时，钩子在 `<script setup>` 顶层注册：

```vue
<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'

let timer: number | undefined

onMounted(() => {
  timer = window.setInterval(() => {
    console.log('每秒执行一次')
  }, 1000)
})

onUnmounted(() => {
  if (timer !== undefined) {
    window.clearInterval(timer)
  }
})
</script>
```

- `onMounted`：组件首次挂载到 DOM 后运行，适合读取模板 DOM 或启动浏览器端任务。
- `onUpdated`：组件因响应式状态更新 DOM 后运行。避免在其中无条件修改状态，以免造成重复更新。
- `onUnmounted`：组件卸载后运行，适合清理定时器、事件监听和订阅。

## 用 `watch` 观察明确的数据源

```vue
<script setup lang="ts">
import { ref, watch } from 'vue'

const keyword = ref('')

watch(keyword, (newKeyword, oldKeyword) => {
  console.log(`搜索词从「${oldKeyword}」变为「${newKeyword}」`)
})
</script>

<template>
  <input v-model="keyword" placeholder="输入搜索词">
</template>
```

`watch` 也可观察 getter 或多个数据源。默认情况下，它只在依赖变化后运行；如需在创建时先运行一次，可配置 `immediate: true`。

## 用 `watchEffect` 自动收集依赖

当副作用使用的数据源较多时，可以使用 `watchEffect`，它会在首次运行时跟踪同步读取到的响应式状态：

```ts
import { ref, watchEffect } from 'vue'

const firstName = ref('Lin')
const lastName = ref('Chen')

watchEffect(() => {
  document.title = `${firstName.value} ${lastName.value}`
})
```

`watch` 适合明确指定“观察什么、变化后做什么”；`watchEffect` 适合让依赖从副作用代码中自动推导。不要用侦听器替代简单的派生值，派生值应优先用 `computed`。

## 清理过期副作用

搜索联想等异步任务可能在较新的请求之后才返回。使用侦听器的清理回调取消旧请求：

```vue
<script setup lang="ts">
import { ref, watch } from 'vue'

const keyword = ref('')
const results = ref<string[]>([])

watch(keyword, async (value, _oldValue, onCleanup) => {
  if (!value.trim()) {
    results.value = []
    return
  }

  const controller = new AbortController()
  onCleanup(() => controller.abort())

  const response = await fetch(`/api/search?q=${encodeURIComponent(value)}`, {
    signal: controller.signal,
  })
  results.value = await response.json() as string[]
})
</script>
```

上面假设服务端返回字符串数组；真实项目应根据 API 定义响应类型，并处理网络错误。清理旧请求可避免过期响应覆盖新结果。

## 常见误区

- 为 `setInterval`、DOM 监听和订阅配对清理逻辑。
- 如果需要在状态变化后读取已更新的 DOM，可使用 `nextTick` 或合适的 watcher flush 时机。
- 深度侦听大型对象可能产生较高开销；尽量观察需要的字段或 getter。

## 下一步

把多组件都需要的逻辑抽出来，阅读[组合式函数与 TypeScript](07-composables-typescript.md)。
