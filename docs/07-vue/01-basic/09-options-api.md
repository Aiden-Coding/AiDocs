---
title: Vue Options API 对照与阅读指南
sidebar_label: 选读：Options API
sidebar_position: 9
---

# Vue Options API 对照与阅读指南

本教程主线使用 Composition API 和 `<script setup>`。Vue 3 也继续支持 Options API；读到既有项目、组件库或旧教程里的 `data`、`methods` 和 `mounted` 时，可以用本篇对照理解。

## 同一个计数器的两种写法

Options API 按选项组织组件状态、派生值、方法和生命周期。使用 `defineComponent()` 可以获得更好的 TypeScript 类型推导：

```vue
<script lang="ts">
import { defineComponent } from 'vue'

export default defineComponent({
  data() {
    return {
      count: 0,
    }
  },
  computed: {
    doubled(): number {
      return this.count * 2
    },
  },
  methods: {
    increment() {
      this.count++
    },
  },
  watch: {
    count(newValue, oldValue) {
      console.log(`计数从 ${oldValue} 变为 ${newValue}`)
    },
  },
  mounted() {
    console.log('计数器已挂载')
  },
})
</script>

<template>
  <button @click="increment">
    {{ count }} × 2 = {{ doubled }}
  </button>
</template>
```

Composition API 将这些逻辑写在同一个函数作用域中。模板保持相同，脚本改为：

```vue
<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

const count = ref(0)
const doubled = computed(() => count.value * 2)

function increment() {
  count.value++
}

watch(count, (newValue, oldValue) => {
  console.log(`计数从 ${oldValue} 变为 ${newValue}`)
})

onMounted(() => {
  console.log('计数器已挂载')
})
</script>

<template>
  <button @click="increment">
    {{ count }} × 2 = {{ doubled }}
  </button>
</template>
```

## 常见概念对照

| Options API | Composition API | 用途 |
| --- | --- | --- |
| `data()` | `ref()`、`reactive()` | 声明响应式状态 |
| `computed` | `computed()` | 声明派生状态 |
| `methods` | 普通函数 | 处理交互和业务操作 |
| `watch` | `watch()`、`watchEffect()` | 响应状态变化并执行副作用 |
| `mounted`、`updated` 等 | `onMounted()`、`onUpdated()` 等 | 在组件生命周期的特定阶段运行逻辑 |
| `props`、`emits` | `defineProps()`、`defineEmits()` | 声明组件输入和事件 |

Options API 的 `this` 指向组件实例，因此选项内的方法可以通过 `this.count` 访问状态。Composition API 使用局部变量和导入的 API 函数；在脚本中读取 `ref` 时要用 `.value`，模板中则会自动解包。

## 选择与阅读建议

Vue 3 对两种 API 风格都提供支持，它们共享模板语法、响应式系统和组件模型。维护现有项目时，沿用该项目的组织方式通常更容易保持一致；新建本教程这类单文件组件应用时，继续按 Composition API 主线学习即可。理解概念之间的对应关系后，阅读另一种风格的组件会容易很多。

掌握两种 API 的概念对应后，继续阅读 [组件组合与属性透传](../02-advanced/01-component-patterns.md)，学习插槽、跨层级状态和属性转发。也可以直接进入 [Vue Router 进阶](../02-advanced/02-router-advanced.md) 和 [Pinia Store 设计](../02-advanced/03-pinia-practice.md)。

参考 [Vue 官方 API 风格说明](https://vuejs.org/guide/introduction.html#api-styles)、[Options API 指南](https://vuejs.org/guide/introduction.html#options-api)和 [Options API 的 TypeScript 支持](https://vuejs.org/guide/typescript/options-api.html)。
