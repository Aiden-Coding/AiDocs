---
title: Vue 2 到 Vue 3 迁移要点
sidebar_label: 16. Vue 2 迁移
sidebar_position: 16
---

# Vue 2 到 Vue 3 迁移要点

Vue 2 项目迁移到 Vue 3 不只是升级依赖，还要检查组件库、插件、构建工具和运行时 API。先盘点项目依赖与测试覆盖，再逐项迁移，可以降低一次性改动带来的风险。

## 变化速查

| Vue 2 写法 | Vue 3 方向 | 说明 |
| --- | --- | --- |
| `new Vue({ ... }).$mount('#app')` | `createApp(App).mount('#app')` | 插件、全局组件和配置属于应用实例 |
| 组件 `v-model` 使用 `value` / `input` | `modelValue` / `update:modelValue` | 支持多个具名 `v-model` |
| `:title.sync="title"` | `v-model:title="title"` | `.sync` 已移除 |
| 模板过滤器 `{{ price \| currency }}` | 计算属性或格式化函数 | Filters 已移除，模板表达式回归 JavaScript |
| `beforeDestroy` / `destroyed` | `beforeUnmount` / `unmounted` | 生命周期名称调整 |
| 实例 `$on`、`$off`、`$once` 作为事件总线 | 组件 emits 或单独事件工具 | Vue 实例事件 API 已移除 |
| 异步组件直接返回 Promise 的函数 | `defineAsyncComponent(() => import(...))` | 明确标记异步组件 |

## 全局 API 改为应用实例

Vue 2 的插件和全局组件通常配置在全局 `Vue` 对象上：

```js
// Vue 2
Vue.use(MyPlugin)
new Vue({ render: h => h(App) }).$mount('#app')
```

Vue 3 将应用配置放到 `createApp` 返回的实例上：

```ts
// Vue 3
const app = createApp(App)
app.use(MyPlugin)
app.component('BaseButton', BaseButton)
app.mount('#app')
```

每个应用实例可以有独立插件和配置，减少多个 Vue 应用之间的全局状态冲突。

## 组件 `v-model` 协议变化

Vue 2 自定义组件默认使用 `value` Props 和 `input` 事件；Vue 3 默认使用 `modelValue` 和 `update:modelValue`：

```vue
<!-- Vue 3 子组件 -->
<script setup lang="ts">
defineProps<{ modelValue: string }>()
const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()
</script>

<template>
  <input
    :value="modelValue"
    @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
  >
</template>
```

多个模型值可以使用具名 `v-model`，例如 `v-model:title`。在迁移自定义输入组件时，先统一父子组件约定，再更新调用方。

## 推荐迁移步骤

1. 列出 Vue、UI 库、Router、状态库、表单库和构建工具的版本及兼容情况。
2. 补上核心流程的自动化测试，特别是表单、路由和共享状态。
3. 阅读 Vue 官方迁移指南，处理组件事件、`v-model`、过滤器、生命周期和自定义指令等改动。
4. 按依赖关系逐批升级，并在每批后运行类型检查、测试和生产构建。
5. 检查控制台警告、SSR 水合结果和第三方组件行为，再部署验证。

Vue 官方迁移指南详细记录了每项变化，也提供迁移构建等工具信息。具体路径取决于项目依赖和部署方式，开始前请先检查[官方破坏性变更列表](https://v3-migration.vuejs.org/breaking-changes/)和 [`v-model` 迁移说明](https://v3-migration.vuejs.org/breaking-changes/v-model.html)。
