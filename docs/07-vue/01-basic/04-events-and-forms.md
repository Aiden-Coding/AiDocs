---
title: Vue 事件处理与表单绑定
sidebar_label: 4. 事件与表单
sidebar_position: 4
---

# Vue 事件处理与表单绑定

用户输入通常需要同步到响应式状态，再由状态驱动页面。Vue 提供事件指令 `@` 和表单绑定指令 `v-model`，可以减少手动读写 DOM 的代码。

## 处理事件

```vue
<script setup lang="ts">
import { ref } from 'vue'

const saved = ref(false)

function save() {
  saved.value = true
}
</script>

<template>
  <button @click="save">保存</button>
  <p v-if="saved">已保存</p>
</template>
```

事件处理器可以是函数名，也可以是简单表达式。复杂操作放入脚本函数，避免模板难以阅读。

## 用 `v-model` 绑定输入值

```vue
<script setup lang="ts">
import { ref } from 'vue'

const name = ref('')
const subscribed = ref(false)
const plan = ref('basic')
const topics = ref<string[]>([])
</script>

<template>
  <label>
    姓名
    <input v-model.trim="name" autocomplete="name">
  </label>

  <label>
    <input v-model="subscribed" type="checkbox">
    接收更新
  </label>

  <label>
    套餐
    <select v-model="plan">
      <option value="basic">基础版</option>
      <option value="pro">专业版</option>
    </select>
  </label>

  <label><input v-model="topics" type="checkbox" value="vue"> Vue</label>
  <label><input v-model="topics" type="checkbox" value="ts"> TypeScript</label>

  <pre>{{ { name, subscribed, plan, topics } }}</pre>
</template>
```

`v-model` 会按控件类型连接状态和值：文本输入、复选框、单选框和下拉列表的绑定结果并不相同。

## 常用修饰符

| 修饰符 | 效果 |
| --- | --- |
| `.trim` | 去掉输入文本首尾空格 |
| `.number` | 尝试把输入内容转换为数字 |
| `.lazy` | 改为在 `change` 事件后同步，而不是每次 `input` |

```vue
<input v-model.number="age" type="number">
```

修饰符不能替代业务校验。提交数据前仍应检查必填项、格式、范围和服务端响应。

## 构建带校验的提交表单

```vue
<script setup lang="ts">
import { ref } from 'vue'

const email = ref('')
const error = ref('')

function submit() {
  if (!email.value.includes('@')) {
    error.value = '请输入有效的邮箱地址'
    return
  }

  error.value = ''
  // 在这里调用服务或把数据交给父组件
}
</script>

<template>
  <form @submit.prevent="submit">
    <label for="email">邮箱</label>
    <input id="email" v-model.trim="email" type="email" required>
    <p v-if="error" role="alert">{{ error }}</p>
    <button type="submit">提交</button>
  </form>
</template>
```

`.prevent` 阻止浏览器默认表单跳转。真实项目还应考虑异步提交期间的禁用状态、请求失败反馈和服务端校验。

## 下一步

当输入区可以独立复用时，将它拆成组件。继续阅读[组件、Props、事件与插槽](05-components.md)。
