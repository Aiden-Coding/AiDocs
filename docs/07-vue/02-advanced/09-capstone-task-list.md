---
title: 实战：构建 Vue 任务清单应用
sidebar_label: 9. 实战任务清单
sidebar_position: 9
---

# 实战：构建 Vue 任务清单应用

这个小项目把响应式状态、组件通信、Pinia、表单和测试组合起来。完成后，应用可以添加任务、标记完成、按状态筛选并删除任务。

## 功能目标

- 新增任务，拒绝空白标题。
- 切换任务完成状态，并显示未完成数量。
- 按全部、未完成、已完成筛选。
- 删除任务。
- 用组件事件保持表单、列表和 Store 之间的边界。

## 第一步：创建 Store

```ts
// src/stores/tasks.ts
import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

export interface Task {
  id: string
  title: string
  done: boolean
}

export type TaskFilter = 'all' | 'active' | 'done'

export const useTasksStore = defineStore('tasks', () => {
  const tasks = ref<Task[]>([])
  const filter = ref<TaskFilter>('all')

  const visibleTasks = computed(() => {
    if (filter.value === 'active') return tasks.value.filter(task => !task.done)
    if (filter.value === 'done') return tasks.value.filter(task => task.done)
    return tasks.value
  })

  const remainingCount = computed(
    () => tasks.value.filter(task => !task.done).length,
  )

  function addTask(title: string) {
    const normalizedTitle = title.trim()
    if (!normalizedTitle) return

    tasks.value.unshift({
      id: crypto.randomUUID(),
      title: normalizedTitle,
      done: false,
    })
  }

  function toggleTask(id: string) {
    const task = tasks.value.find(item => item.id === id)
    if (task) task.done = !task.done
  }

  function removeTask(id: string) {
    tasks.value = tasks.value.filter(task => task.id !== id)
  }

  return { tasks, filter, visibleTasks, remainingCount, addTask, toggleTask, removeTask }
})
```

`visibleTasks` 和 `remainingCount` 是派生数据，因此使用 `computed`。Store 的 Action 是修改状态的明确入口。若应用需要 SSR，应确认运行环境支持 `crypto.randomUUID()`，并为每个服务端请求创建独立 Store。

## 第二步：创建任务表单

```vue
<!-- src/components/TaskForm.vue -->
<script setup lang="ts">
import { ref } from 'vue'

const emit = defineEmits<{
  add: [title: string]
}>()

const title = ref('')

function submit() {
  const value = title.value.trim()
  if (!value) return
  emit('add', value)
  title.value = ''
}
</script>

<template>
  <form @submit.prevent="submit">
    <label for="new-task">新任务</label>
    <input id="new-task" v-model="title" maxlength="120" required>
    <button type="submit">添加</button>
  </form>
</template>
```

表单通过 `add` 事件提交文字，不直接依赖 Pinia；这样表单组件更容易单独复用和测试。

## 第三步：创建任务列表

```vue
<!-- src/components/TaskList.vue -->
<script setup lang="ts">
import type { Task } from '../stores/tasks'

defineProps<{
  tasks: Task[]
}>()

const emit = defineEmits<{
  toggle: [id: string]
  remove: [id: string]
}>()
</script>

<template>
  <ul>
    <li v-for="task in tasks" :key="task.id">
      <label>
        <input
          type="checkbox"
          :checked="task.done"
          @change="emit('toggle', task.id)"
        >
        <span :class="{ completed: task.done }">{{ task.title }}</span>
      </label>
      <button type="button" @click="emit('remove', task.id)">
        删除 {{ task.title }}
      </button>
    </li>
  </ul>
</template>

<style scoped>
.completed {
  text-decoration: line-through;
}
</style>
```

## 第四步：组合页面

```vue
<!-- src/App.vue -->
<script setup lang="ts">
import { storeToRefs } from 'pinia'
import TaskForm from './components/TaskForm.vue'
import TaskList from './components/TaskList.vue'
import { useTasksStore } from './stores/tasks'

const store = useTasksStore()
const { filter, visibleTasks, remainingCount } = storeToRefs(store)
</script>

<template>
  <main>
    <h1>任务清单</h1>
    <TaskForm @add="store.addTask" />

    <fieldset>
      <legend>筛选任务</legend>
      <label><input v-model="filter" type="radio" value="all"> 全部</label>
      <label><input v-model="filter" type="radio" value="active"> 未完成</label>
      <label><input v-model="filter" type="radio" value="done"> 已完成</label>
    </fieldset>

    <p role="status">还剩 {{ remainingCount }} 项未完成</p>
    <TaskList
      :tasks="visibleTasks"
      @toggle="store.toggleTask"
      @remove="store.removeTask"
    />
  </main>
</template>
```

确保入口中注册 Pinia：

```ts
createApp(App).use(createPinia()).mount('#app')
```

## 第五步：补充测试

参考[Vue 测试教程](04-testing.md)，至少覆盖以下行为：

1. 输入空白内容后，任务数量不变。
2. 新增任务后，标题显示在列表中，未完成计数增加。
3. 切换完成状态后，任务能按筛选条件正确出现或隐藏。
4. 删除任务后，列表和未完成计数同步更新。

## 练习扩展

- 将任务保存在 `localStorage`，并确保只在客户端访问浏览器 API。
- 为任务增加编辑功能和截止日期。
- 添加 Router 页面，分别展示“今天”和“已归档”任务。
- 用 `<TransitionGroup>` 为新增、删除和排序添加过渡。
- 为列表补充空状态、加载状态和失败提示。

完成后可继续 [Vue 代码实战案例](../03-practice/00-readme.md)，按难度练习商品筛选、文章异步加载和购物车持久化。
