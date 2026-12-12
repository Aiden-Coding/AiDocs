---
title: Vue 响应式追踪与渲染机制
sidebar_label: 12. 响应式与渲染机制
sidebar_position: 12
---

# Vue 响应式追踪与渲染机制

理解渲染流程有助于解释 `ref` 为什么要有 `.value`，以及状态变化后 Vue 如何更新 DOM。本篇介绍核心概念，不代表 Vue 内部实现的完整代码。

## 读取时收集依赖，写入时触发更新

JavaScript 无法直接监听普通局部变量的读写。Vue 因此通过 Proxy 拦截响应式对象属性访问，并通过 ref 对象的 getter / setter 跟踪 `.value`：

```ts
const state = reactive({ count: 0 })

watchEffect(() => {
  console.log(state.count)
})

state.count++
```

运行 `watchEffect` 时读取 `state.count`，Vue 将当前副作用登记为该属性的依赖。之后 `state.count++` 会触发相关副作用重新执行。可以把依赖关系想象为：

```text
响应式对象 + 属性 → 依赖该属性的副作用集合
```

Vue 内部还需处理条件分支、嵌套副作用、依赖清理、批量更新和集合类型等情况。上面的模型只是帮助理解的简化描述。

## 组件渲染的大致流程

1. **编译**：模板转换为 render 函数。
2. **挂载**：执行 render 函数生成虚拟 DOM，再创建真实 DOM。
3. **追踪**：渲染过程中读取到的响应式数据会成为当前组件的依赖。
4. **更新**：依赖变化后重新执行渲染逻辑，比较新旧虚拟 DOM，并应用必要的真实 DOM 更新。

应用代码一般只描述数据与模板关系，不需要手动操作虚拟 DOM。

## 模板编译器提供更新提示

Vue 同时控制模板编译器和运行时。编译阶段可以识别静态内容、动态属性和列表结构，并把更新所需的提示编码进渲染函数。运行时因此可以减少对不变内容的重复处理。

这就是 Vue 的“编译器参与的虚拟 DOM”思路。它不意味着开发者需要自行编写 patch 标记；模板仍是大多数场景下最清楚、最容易维护的组件写法。

## 在开发环境调试更新来源

当组件意外重复更新时，可以在开发环境使用 `onRenderTracked` 和 `onRenderTriggered` 观察依赖：

```vue
<script setup lang="ts">
import { onRenderTracked, onRenderTriggered } from 'vue'

onRenderTracked((event) => {
  debugger
  console.log('本次渲染跟踪了依赖', event.key)
})

onRenderTriggered((event) => {
  debugger
  console.log('该依赖触发了更新', event.key)
})
</script>
```

这些调试钩子只在开发环境生效。定位问题后应移除断点和临时日志。

## 学习结论

- `ref` 和 `reactive` 的读取与写入构成运行时依赖追踪。
- 组件更新来源于其 render 过程读取的响应式依赖。
- 模板编译器为运行时提供静态和动态信息，帮助减少无效比较。
- 先用 Devtools 和性能分析确认更新来源，再考虑调整状态边界或使用浅层响应式。

更多细节见 Vue 的[响应式原理说明](https://vuejs.org/guide/extras/reactivity-in-depth.html)和[渲染机制指南](https://vuejs.org/guide/extras/rendering-mechanism.html)。
