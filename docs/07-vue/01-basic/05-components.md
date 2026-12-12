---
title: Vue 组件、Props、事件与插槽
sidebar_label: 5. 组件与数据流
sidebar_position: 5
---

# Vue 组件、Props、事件与插槽

组件把界面拆成可组合、可复用的单元。父组件通过 Props 向子组件传值，子组件通过事件向父组件报告用户操作；插槽则允许父组件提供要显示的内容。

## 定义并使用子组件

创建 `src/components/WelcomeCard.vue`：

```vue
<script setup lang="ts">
defineProps<{
  name: string
}>()
</script>

<template>
  <section class="card">
    <h2>你好，{{ name }}</h2>
    <slot>欢迎回来</slot>
  </section>
</template>
```

在父组件中导入并使用。使用 `<script setup>` 时，导入的组件可直接在模板里按 PascalCase 标签名使用：

```vue
<script setup lang="ts">
import WelcomeCard from './components/WelcomeCard.vue'
</script>

<template>
  <WelcomeCard name="小林">
    <p>今天继续学习 Vue。</p>
  </WelcomeCard>
</template>
```

`name` 是父组件传入的 Props；标签内部的 `<p>` 会替换子组件里的默认插槽内容。

## Props 只读，事件向上通知

子组件不应直接修改 Props。需要让父组件更新数据时，定义一个事件并在子组件中触发：

```vue
<!-- CounterButton.vue -->
<script setup lang="ts">
defineProps<{
  count: number
}>()

const emit = defineEmits<{
  increment: []
}>()
</script>

<template>
  <button @click="emit('increment')">
    已点击 {{ count }} 次；再加一
  </button>
</template>
```

```vue
<!-- 父组件 -->
<script setup lang="ts">
import { ref } from 'vue'
import CounterButton from './CounterButton.vue'

const count = ref(0)
</script>

<template>
  <CounterButton :count="count" @increment="count++" />
</template>
```

数据向下传，事件向上报。这个边界让组件的依赖更清楚，也更容易测试。

## 默认值与可选 Props

需要设置默认值时，可以使用 `withDefaults`：

```ts
interface Props {
  title?: string
  tags?: string[]
}

const props = withDefaults(defineProps<Props>(), {
  title: '未命名',
  tags: () => [],
})
```

对象或数组默认值使用工厂函数，避免不同组件实例意外共享同一个可变数组。

## 组件 `v-model`

需要把输入控件封装成组件时，可以用 `defineModel` 建立双向绑定（Vue 3.4 及以上）：

```vue
<!-- NameInput.vue -->
<script setup lang="ts">
const model = defineModel<string>({ required: true })
</script>

<template>
  <input v-model="model">
</template>
```

父组件可以这样使用：

```vue
<NameInput v-model="name" />
```

对较早的 Vue 3 项目，可使用 `modelValue` Props 和 `update:modelValue` 事件实现相同约定。查看[官方组件 `v-model` 文档](https://vuejs.org/guide/components/v-model.html)了解更多。

## 使用模板引用访问 DOM

Vue 通常根据状态更新页面；只有在聚焦输入框、测量尺寸或接入需要真实 DOM 节点的第三方库时，才直接访问 DOM。模板引用要等元素挂载后才能使用：

```vue
<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue'

const searchInput = useTemplateRef<HTMLInputElement>('searchInput')

onMounted(() => {
  searchInput.value?.focus()
})
</script>

<template>
  <input ref="searchInput" type="search" aria-label="搜索">
</template>
```

模板里的 `ref` 名称要和 `useTemplateRef()` 参数一致。Vue 3.5 及以上版本通常能根据模板推导元素类型；如果元素尚未挂载，或被 `v-if` 移除，引用值会是 `null`，所以访问时要检查它是否存在。

Vue 3.4 及更早版本可以用普通 `ref`：

```ts
import { onMounted, ref } from 'vue'

const searchInput = ref<HTMLInputElement | null>(null)

onMounted(() => {
  searchInput.value?.focus()
})
```

## 有选择地公开子组件方法

模板引用也可以指向子组件。`<script setup>` 组件默认不会把内部状态和方法公开给父组件；确实需要父组件调用的能力，可以用 `defineExpose()` 明确公开：

```vue
<!-- SearchBox.vue -->
<script setup lang="ts">
import { useTemplateRef } from 'vue'

const input = useTemplateRef<HTMLInputElement>('input')

function focus() {
  input.value?.focus()
}

defineExpose({ focus })
</script>

<template>
  <input ref="input" type="search" aria-label="搜索">
</template>
```

父组件在挂载后可以调用公开的方法：

```vue
<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue'
import SearchBox from './SearchBox.vue'

const searchBox = useTemplateRef('searchBox')

onMounted(() => {
  searchBox.value?.focus()
})
</script>

<template>
  <SearchBox ref="searchBox" />
</template>
```

父子组件通信仍应优先使用 Props 和事件。模板引用适合聚焦、滚动等命令式操作；只公开少量稳定的方法，避免父组件依赖子组件内部状态。更多细节见 [Vue 模板引用指南](https://vuejs.org/guide/essentials/template-refs.html)和 [`<script setup>` 的 `defineExpose()`](https://vuejs.org/api/sfc-script-setup.html#defineexpose)。

## 什么时候拆组件

- 一块 UI 有清楚的独立职责或需要在多处复用。
- 父组件同时处理了太多无关状态和交互。
- 组件需要独立预览、测试或维护。

不要只为减少几行代码而过度拆分。组件的输入、输出和职责应当足够清楚。

## 下一步

继续阅读[侦听器与生命周期](06-watchers-lifecycle.md)，处理请求、订阅和定时器等副作用。
