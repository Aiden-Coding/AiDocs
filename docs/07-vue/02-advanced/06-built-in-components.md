---
title: Vue 内置组件与动画
sidebar_label: 6. 内置组件与动画
sidebar_position: 6
---

# Vue 内置组件与动画

Vue 提供了一些用于过渡、缓存和调整 DOM 挂载位置的内置组件。它们保留 Vue 的组件数据流，同时处理常见的浏览器行为。

## 用 `<Transition>` 为状态变化添加动画

```vue
<script setup lang="ts">
import { ref } from 'vue'

const showDetails = ref(false)
</script>

<template>
  <button @click="showDetails = !showDetails">
    {{ showDetails ? '收起' : '展开' }}
  </button>

  <Transition name="fade">
    <section v-if="showDetails" class="details">
      <h2>详情</h2>
      <p>这块内容会在进入和离开时播放过渡。</p>
    </section>
  </Transition>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 180ms ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
```

`Transition` 只对单个元素或组件的进入、离开应用过渡。可以配合 `v-if`、`v-show` 或动态组件使用。动画优先使用 `opacity` 和 `transform`，减少动画期间的布局计算。

## 用 `<TransitionGroup>` 动画化列表

```vue
<TransitionGroup name="list" tag="ul">
  <li v-for="item in items" :key="item.id">
    {{ item.label }}
  </li>
</TransitionGroup>
```

列表每一项必须有稳定且唯一的 `key`。`TransitionGroup` 会把过渡 class 加到列表项上，位置变化可使用 `*-move` class 设置动画。

```css
.list-enter-active,
.list-leave-active,
.list-move {
  transition: opacity 160ms ease, transform 160ms ease;
}

.list-enter-from,
.list-leave-to {
  opacity: 0;
  transform: translateY(-0.25rem);
}

.list-leave-active {
  position: absolute;
}
```

## 用 `<Teleport>` 放置弹窗

弹窗在逻辑上属于当前组件，但视觉上通常需要脱离父元素的 `overflow` 或层叠上下文。`Teleport` 可以把模板片段渲染到应用 DOM 外的目标节点：

```html
<!-- index.html 中，位于 #app 之外 -->
<div id="app"></div>
<div id="modal-root"></div>
```

```vue
<Teleport to="#modal-root">
  <div v-if="open" class="modal-backdrop">
    <section class="modal" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
      <h2 id="dialog-title">确认操作</h2>
      <button @click="open = false">关闭</button>
    </section>
  </div>
</Teleport>
```

`Teleport` 只改变 DOM 输出位置，组件的逻辑父子关系和事件关系仍保持不变。完整弹窗还需处理焦点进入与返回、Escape 键关闭和背景滚动；SSR 场景也需要按官方指南处理传送目标。

## 用 `<KeepAlive>` 缓存动态组件

```vue
<KeepAlive :max="5">
  <component :is="activeTabComponent" />
</KeepAlive>
```

切换标签时，`KeepAlive` 会缓存已停用组件实例，让它再次出现时保留内部状态。缓存组件使用 `onActivated` 和 `onDeactivated` 处理激活与停用；它们与组件真正挂载、卸载的生命周期不同。谨慎设置缓存范围和数量，避免缓存不再需要的页面。

## 实验性：用 `<Suspense>` 协调异步依赖

`Suspense` 可以等待组件树中的异步依赖，并在等待期间显示统一的后备界面。依赖包括带顶层 `await` 的 `<script setup>` 组件和异步组件：

```vue
<!-- ProfilePanel.vue：演示一个异步依赖 -->
<script setup lang="ts">
const profile = await new Promise<{ name: string }>((resolve) => {
  setTimeout(() => resolve({ name: '小林' }), 300)
})
</script>

<template>
  <p>你好，{{ profile.name }}</p>
</template>
```

```vue
<Suspense>
  <template #default>
    <ProfilePanel />
  </template>

  <template #fallback>
    <p role="status">正在载入个人资料…</p>
  </template>
</Suspense>
```

初次渲染遇到异步依赖时，`fallback` 会显示；依赖全部完成后，Vue 显示默认内容。真实项目可将示例中的 Promise 换成数据请求。`Suspense` 自身不提供错误界面，异步失败仍需在父级用 `onErrorCaptured()` 等方式处理，可参考[异步组件与错误处理](14-async-and-errors.md)。

截至本教程核对的 Vue 官方文档，`Suspense` 仍标记为**实验性功能**，尚未承诺稳定，API 也可能变化。简单组件的独立加载状态优先考虑 `defineAsyncComponent`；路由页面使用 Vue Router 的懒加载；只有需要协调组件树中的多个异步依赖时，再评估 `Suspense`。使用前请确认目标 Vue 版本和官方说明。

更多示例见 Vue 官方的 [Transition](https://vuejs.org/guide/built-ins/transition.html)、[TransitionGroup](https://vuejs.org/guide/built-ins/transition-group.html)、[Teleport](https://vuejs.org/guide/built-ins/teleport.html)、[KeepAlive](https://vuejs.org/guide/built-ins/keep-alive.html) 和 [Suspense](https://vuejs.org/guide/built-ins/suspense.html) 文档。
