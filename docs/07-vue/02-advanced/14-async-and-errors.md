---
title: Vue 异步组件与错误处理
sidebar_label: 14. 异步组件与错误
sidebar_position: 14
---

# Vue 异步组件与错误处理

按需加载组件可以拆分代码块；应用还要为加载失败、请求错误和组件异常提供清楚反馈。加载状态和错误状态应由界面显式表达，而不是让用户看到空白区域。

## 延迟加载组件

```ts
import { defineAsyncComponent } from 'vue'

const ReportsPanel = defineAsyncComponent(
  () => import('./components/ReportsPanel.vue'),
)
```

只有组件首次渲染时，浏览器才会请求对应的代码块。适合不常打开、体积较大或被隔离为独立功能的组件。

## 为组件加载提供状态

```ts
import { defineAsyncComponent } from 'vue'
import ComponentLoading from './components/ComponentLoading.vue'
import ComponentLoadError from './components/ComponentLoadError.vue'

const ReportsPanel = defineAsyncComponent({
  loader: () => import('./components/ReportsPanel.vue'),
  loadingComponent: ComponentLoading,
  errorComponent: ComponentLoadError,
  delay: 150,
  timeout: 10_000,
})
```

`delay` 可以避免快速加载时短暂闪过加载提示；`timeout` 限制等待时间。加载组件失败时，显示错误组件并提供重试或返回上一页等操作。

使用 Vue Router 时，路由组件懒加载有 Router 自己的语法：

```ts
{ path: '/reports', component: () => import('./pages/ReportsPage.vue') }
```

不要把路由组件再包进 `defineAsyncComponent`；路由加载和普通异步组件是不同机制。

## 捕获后代组件异常

`onErrorCaptured` 可以捕获后代组件渲染、生命周期等过程中向上传播的 Vue 错误，并显示局部错误界面：

```vue
<script setup lang="ts">
import { onErrorCaptured, ref } from 'vue'

const errorMessage = ref<string | null>(null)
const attempt = ref(0)

onErrorCaptured((cause) => {
  errorMessage.value = cause instanceof Error ? cause.message : '组件发生错误'
  return false
})

function retry() {
  errorMessage.value = null
  attempt.value++
}
</script>

<template>
  <section v-if="errorMessage" role="alert">
    <p>此区域暂时无法显示：{{ errorMessage }}</p>
    <button type="button" @click="retry">重试</button>
  </section>
  <div v-else :key="attempt">
    <slot />
  </div>
</template>
```

局部错误边界通过递增 key 重建插槽内容。重试前仍要确保错误根因已处理，例如修复输入、刷新数据或清除失效缓存。

## 设置应用级错误处理器

```ts
const app = createApp(App)

app.config.errorHandler = (error, instance, info) => {
  console.error('Vue 应用错误：', info, error)
  // 生产项目可在这里将错误发送到监控系统
}

app.mount('#app')
```

应用级处理器适合统一记录未处理的 Vue 错误，不应把错误消息或敏感数据直接暴露给终端用户。网络请求、定时任务和其他普通异步函数也应在各自的调用点使用 `try/catch`，并更新界面状态。

参考 [异步组件指南](https://vuejs.org/guide/components/async.html)、[生命周期错误捕获 API](https://vuejs.org/api/composition-api-lifecycle.html#onerrorcaptured) 和 [应用级错误处理器](https://vuejs.org/api/application.html#app-config-errorhandler)。
