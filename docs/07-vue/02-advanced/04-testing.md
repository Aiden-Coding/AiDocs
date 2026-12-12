---
title: Vue 组件与组合式函数测试
sidebar_label: 4. Vue 测试
sidebar_position: 4
---

# Vue 组件与组合式函数测试

测试能帮助发现回归问题，也会促使组件明确自己的输入和输出。常见层次包括单元测试、组件测试和端到端测试；本篇介绍基于 Vite 项目的单元与组件测试。

## 安装与配置 Vitest

Vue 官方脚手架可在创建项目时选择测试工具。已有 Vite 项目可以安装 Vitest、Vue Test Utils 和 DOM 环境：

```bash
npm install -D vitest @vue/test-utils happy-dom
```

在 `vite.config.ts` 中配置测试环境：

```ts
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  test: {
    environment: 'happy-dom',
  },
})
```

在 `package.json` 中添加脚本：

```json
{
  "scripts": {
    "test": "vitest",
    "test:run": "vitest run"
  }
}
```

如果项目已经通过 `create-vue` 配置了测试环境，不要重复添加插件或配置；按项目生成的 `vite.config.ts` 合并测试选项即可。

## 测试用户能观察到的行为

以一个计数器组件为例：

```vue
<!-- Counter.vue -->
<script setup lang="ts">
import { ref } from 'vue'

const count = ref(0)
</script>

<template>
  <button @click="count++">已点击 {{ count }} 次</button>
</template>
```

```ts
// Counter.test.ts
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import Counter from './Counter.vue'

describe('Counter', () => {
  it('点击按钮后显示新的计数', async () => {
    const wrapper = mount(Counter)

    await wrapper.get('button').trigger('click')

    expect(wrapper.get('button').text()).toContain('已点击 1 次')
  })
})
```

测试通过挂载组件、模拟用户点击、断言渲染文本，关注对使用者可见的结果，而不是组件内部变量名称或实现细节。`trigger` 返回 Promise，等待它可让断言在 Vue 更新 DOM 后执行。

## 测试 Props 和事件

```ts
const wrapper = mount(CounterButton, {
  props: { count: 4 },
})

await wrapper.get('button').trigger('click')

expect(wrapper.emitted('increment')).toHaveLength(1)
expect(wrapper.text()).toContain('4')
```

组件测试可以覆盖 Props 对视图的影响、用户事件、边界状态和事件载荷。对于网络请求，可在单元测试里替换外部依赖；关键用户流程再通过端到端测试检查浏览器中的完整行为。

## 测试组合式函数

不依赖组件实例的纯组合式逻辑，可以像普通 TypeScript 函数一样直接测试。若组合式函数使用生命周期钩子，则应在测试组件的 `setup` 中调用它，或者使用专门的挂载辅助函数提供 Vue 组件上下文。

## 测试建议

- 优先测试对用户重要的输出和操作，不把快照当作唯一断言。
- 测试正常路径、空状态、错误状态和关键边界值。
- 避免在每个测试中重复大量初始化代码，使用小型工厂函数整理测试数据。
- 组件测试适合快速反馈；浏览器差异、真实网络和跨页面流程需要端到端测试补充。

Vue 测试工具选择见 [官方测试指南](https://vuejs.org/guide/scaling-up/testing.html) 和 [Vue Test Utils 指南](https://test-utils.vuejs.org/guide/)。
