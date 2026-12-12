---
title: Vue 响应式状态：ref、reactive 与 computed
sidebar_label: 3. 响应式状态
sidebar_position: 3
---

# Vue 响应式状态：`ref`、`reactive` 与 `computed`

响应式系统会跟踪组件读取了哪些状态。当这些状态变化时，Vue 会更新依赖它们的界面。日常开发主要使用 `ref` 保存状态、`computed` 描述派生值。

## 使用 `ref` 声明状态

```vue
<script setup lang="ts">
import { ref } from 'vue'

const count = ref(0)
const nickname = ref('小明')

function increment() {
  count.value++
}
</script>

<template>
  <p>{{ nickname }}：{{ count }}</p>
  <button @click="increment">加一</button>
</template>
```

在 JavaScript / TypeScript 中通过 `.value` 读取或修改 ref；在模板顶层使用时，Vue 会自动解包，所以写 `{{ count }}`，不写 `count.value`。`ref` 可以保存基本类型，也可以保存对象和数组。

## 使用 `reactive` 声明对象状态

```ts
import { reactive } from 'vue'

const form = reactive({
  username: '',
  rememberMe: false,
})

form.username = 'lin'
```

`reactive` 返回对象的响应式代理，适合把一组字段作为对象管理。使用它时注意：

- 代理对象本身应保持同一个引用。直接把 `form` 整体换成另一个对象会失去原来的响应式连接。
- 直接解构基本类型字段会得到普通值；之后读取这个值不会跟踪 `form` 的变化。
- `ref` 可以包裹任意类型，是更通用的状态声明方式。

因此，初学时通常优先用 `ref`；当一组对象字段需要一起组织时，可以使用 `reactive`。

## 使用 `computed` 表示派生状态

计算属性根据已有状态计算结果，并缓存到依赖状态发生变化为止：

```vue
<script setup lang="ts">
import { computed, ref } from 'vue'

const price = ref(12.5)
const quantity = ref(3)
const total = computed(() => price.value * quantity.value)
</script>

<template>
  <label>
    数量
    <input v-model.number="quantity" type="number" min="1">
  </label>
  <p>总价：{{ total.toFixed(2) }}</p>
</template>
```

计算属性应该保持为纯计算：读取其他状态并返回结果。不要在 getter 中修改状态或发起网络请求。需要根据变化执行副作用时，使用 `watch`。

## 状态更新与 DOM 更新时机

Vue 会批量安排 DOM 更新，而不是每次赋值后立即同步改动页面。如果必须在更新后的 DOM 上测量尺寸，可以等待 `nextTick`：

```ts
import { nextTick, ref } from 'vue'

const visible = ref(false)

async function openPanel() {
  visible.value = true
  await nextTick()
  // 此时可以读取刚显示面板的 DOM 尺寸
}
```

## 常见误区

```ts
const count = ref(0)

count.value++ // 在脚本中需要 .value
```

- 在脚本中忘记 `.value` 会修改 ref 对象本身的属性，而不是其保存的值。
- 把 `computed` 当成普通变量赋值。默认计算属性是只读的，应修改它依赖的源状态。
- 直接解构 `reactive` 对象的原始字段，之后误以为解构变量仍然响应式。

## 下一步

继续学习[事件与表单](04-events-and-forms.md)，把响应式状态连接到输入控件和用户操作。
