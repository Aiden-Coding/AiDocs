---
title: Vue TypeScript 泛型组件与模板引用
sidebar_label: 11. TypeScript 泛型组件
sidebar_position: 11
---

# Vue TypeScript 泛型组件与模板引用

普通组件的 Props 和事件可以通过类型声明获得检查与自动补全。组件需要接收不同类型的数据时，可用泛型保留调用方的数据类型，而不退化为 `any`。

## 声明带泛型的单文件组件

以可复用选项列表为例，组件只要求每个选项具有 `id`：

```vue
<script setup lang="ts" generic="T extends { id: string }">
defineProps<{
  items: readonly T[]
  modelValue?: T['id']
}>()

const emit = defineEmits<{
  'update:modelValue': [id: T['id']]
}>()
</script>

<template>
  <ul>
    <li v-for="item in items" :key="item.id">
      <button
        type="button"
        :aria-pressed="modelValue === item.id"
        @click="emit('update:modelValue', item.id)"
      >
        <slot name="item" :item="item">{{ item.id }}</slot>
      </button>
    </li>
  </ul>
</template>
```

使用时，TypeScript 可以根据传入的数组推导 `T`：

```vue
<script setup lang="ts">
import { ref } from 'vue'
import SelectList from './SelectList.vue'

const products = [
  { id: 'p1', name: '键盘', price: 299 },
  { id: 'p2', name: '鼠标', price: 159 },
]
const selectedProductId = ref<string>()
</script>

<template>
  <SelectList
    v-model="selectedProductId"
    :items="products"
  >
    <template #item="{ item }">
      {{ item.name }}：¥{{ item.price }}
    </template>
  </SelectList>
</template>
```

泛型单文件组件使用 `<script setup generic="...">`。若类型定义复杂，可以把约束和业务类型放在普通 TypeScript 模块中，再通过 `import type` 引入。

## 给模板 DOM 引用添加类型

DOM 引用在组件挂载前可能为空，因此类型要包含 `null`：

```vue
<script setup lang="ts">
import { onMounted, ref } from 'vue'

const searchInput = ref<HTMLInputElement | null>(null)

onMounted(() => {
  searchInput.value?.focus()
})
</script>

<template>
  <input ref="searchInput" aria-label="搜索">
</template>
```

`ref` 的名称需要和模板中的 `ref` 属性对应。访问 DOM 通常放在 `onMounted` 或用户操作回调中。

## 类型断言不能验证运行时数据

```ts
const user = await response.json() as User
```

上面的写法只告诉 TypeScript 如何看待这个值，不会验证服务端真的返回了符合 `User` 的结构。对网络响应、URL 参数和本地存储内容，应按需要执行运行时解析或校验。

## 工具链检查

Vite 开发服务器主要负责快速转译 TypeScript，不一定会执行完整类型检查。对于 Vue 单文件组件，可在项目脚本中使用 `vue-tsc` 做命令行类型检查；具体命令以脚手架当前生成的配置为准。

参考 [Vue TypeScript 指南](https://vuejs.org/guide/typescript/overview.html)、[Composition API 类型指南](https://vuejs.org/guide/typescript/composition-api.html) 和 [`<script setup>` 泛型说明](https://vuejs.org/api/sfc-script-setup.html#generics)。
