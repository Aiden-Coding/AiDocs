---
title: Pinia Store 与 Vue 组合式函数测试
sidebar_label: 20. Store 与组合式函数测试
sidebar_position: 20
---

# Pinia Store 与 Vue 组合式函数测试

Pinia Store 需要 Pinia 实例才能运行；使用插件或组件实例的组合式函数也需要测试环境提供对应依赖。本篇在 Vitest 基础上补充这些测试方式。

## 独立测试 Store

每个测试创建全新的 Pinia，避免测试之间共享状态：

```ts
// src/stores/tasks.test.ts
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useTasksStore } from './tasks'

describe('tasks store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('添加任务并更新未完成数量', () => {
    const store = useTasksStore()

    store.addTask('  阅读指南  ')

    expect(store.tasks).toHaveLength(1)
    expect(store.tasks[0].title).toBe('阅读指南')
    expect(store.remainingCount).toBe(1)
  })
})
```

Store 单元测试可以直接检查状态、Getter 和 Action 的业务结果，不需要挂载组件。

## 在组件测试中模拟 Store

安装 Pinia 的测试工具：

```bash
npm install -D @pinia/testing
```

`createTestingPinia` 默认会把 Action 替换为 spy，适合检查组件是否调用了正确操作：

```ts
import { mount } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import { expect, it, vi } from 'vitest'
import App from '../App.vue'
import { useTasksStore } from '../stores/tasks'

it('提交任务时调用 Store Action', async () => {
  const wrapper = mount(App, {
    global: {
      plugins: [createTestingPinia({ createSpy: vi.fn })],
    },
  })
  const store = useTasksStore()

  await wrapper.get('#new-task').setValue('阅读指南')
  await wrapper.get('form').trigger('submit')

  expect(store.addTask).toHaveBeenCalledWith('阅读指南')
})
```

如果要检查 Action 的真实状态变化，可使用 `createTestingPinia({ stubActions: false, createSpy: vi.fn })`；否则优先在 Store 单元测试中验证业务逻辑，保持组件和 Store 的责任分离。

## 测试组合式函数

只依赖 Vue 响应式 API 的组合式函数通常可以直接调用：

```ts
const counter = useCounter(3)
expect(counter.count.value).toBe(3)

counter.increment()
expect(counter.count.value).toBe(4)
```

如果组合式函数使用 `onMounted`、`onUnmounted`、`provide` 或 `inject`，需要通过测试宿主组件调用它。测试结束时卸载宿主应用，验证定时器、监听器和订阅是否清理。

## 测试边界怎么划分

- Store 测试：验证状态变化、Getter 和业务 Action。
- 组件测试：验证 Props、用户操作、可见结果，以及 Action 的调用。
- 端到端测试：验证浏览器中多个页面和真实导航组成的用户流程。

尽量避免在同一个测试里重复检查组件、Store 和后端的所有细节。更多实践见 [Pinia 测试指南](https://pinia.vuejs.org/cookbook/testing.html)和 [Vue 测试指南](https://vuejs.org/guide/scaling-up/testing.html)。
