---
title: Vue Router 动态路由、懒加载与导航守卫
sidebar_label: 2. Vue Router 进阶
sidebar_position: 2
---

# Vue Router 动态路由、懒加载与导航守卫

基础路由把 URL 映射到页面组件。实际应用还需要处理参数、嵌套布局、按需加载和导航权限。

## 动态路由参数

路由路径中的 `:id` 是动态参数：

```ts
const routes = [
  {
    path: '/users/:id',
    name: 'user-detail',
    component: () => import('./pages/UserDetailPage.vue'),
  },
]
```

页面通过 `useRoute` 读取参数。URL 从 `/users/12` 改成 `/users/13` 时，Router 可能复用同一个页面组件实例，因此需要观察参数变化：

```vue
<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const userName = ref('')

watch(
  () => route.params.id,
  async (id) => {
    const response = await fetch(`/api/users/${encodeURIComponent(String(id))}`)
    const user = await response.json() as { name: string }
    userName.value = user.name
  },
  { immediate: true },
)
</script>

<template>
  <h1>{{ userName }}</h1>
</template>
```

生产代码应加入加载、错误和请求取消处理，并验证服务端返回数据。

## 嵌套路由与布局

父路由可以提供共享布局，子路由在父页面的 `<RouterView />` 中显示：

```ts
const routes = [
  {
    path: '/settings',
    component: () => import('./layouts/SettingsLayout.vue'),
    children: [
      { path: '', name: 'settings-home', component: () => import('./pages/SettingsHome.vue') },
      { path: 'profile', name: 'settings-profile', component: () => import('./pages/ProfileSettings.vue') },
    ],
  },
]
```

访问 `/settings/profile` 时，先渲染 `SettingsLayout`，再在其路由出口渲染 `ProfileSettings`。子路径不以 `/` 开头时，会相对父路由组合。

## 路由懒加载

使用动态 `import()` 加载路由组件，打包工具可以将页面拆分为独立代码块，用户进入对应路由时再下载：

```ts
{
  path: '/reports',
  component: () => import('./pages/ReportsPage.vue'),
}
```

Vue Router 原生支持懒加载路由组件。配置路由时直接返回动态导入函数即可；不要再把同一个路由组件额外包进 `defineAsyncComponent`。

## 使用返回值编写导航守卫

全局前置守卫可以放行、取消或重定向导航：

```ts
router.beforeEach((to) => {
  const isSignedIn = Boolean(localStorage.getItem('session'))

  if (to.meta.requiresAuth && !isSignedIn) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
})
```

路由可以声明 `meta`：

```ts
{
  path: '/account',
  name: 'account',
  component: () => import('./pages/AccountPage.vue'),
  meta: { requiresAuth: true },
}
```

守卫中不返回值表示继续；返回 `false` 取消；返回路由位置对象则重定向。若项目使用 Pinia，可在应用插件注册后从守卫中读取 Store。不要在没有排除登录页的情况下把所有未登录路由都重定向到登录页，否则可能形成循环。

前端守卫改善导航体验，但不能代替服务端权限校验。真正的数据访问权限必须由服务端检查。

配置和行为细节见 [Vue Router 路由懒加载](https://router.vuejs.org/guide/advanced/lazy-loading.html) 与[导航守卫](https://router.vuejs.org/guide/advanced/navigation-guards.html)。
