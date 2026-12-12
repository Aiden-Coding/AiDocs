---
title: Vue 中级实战：文章浏览器
sidebar_label: 2. 文章浏览器
sidebar_position: 2
---

# Vue 中级实战：文章浏览器

创建文章列表和详情页，通过公开 JSON API 异步加载数据，并处理加载、空数据和失败状态。

## 功能目标

- 首页展示文章列表。
- 点击文章进入动态详情路由。
- 列表和详情都处理异步加载状态。
- 请求失败时显示可重试操作。
- 已打开详情时，可通过返回按钮回到列表。

## 安装依赖

```bash
npm create vite@latest vue-article-browser -- --template vue-ts
cd vue-article-browser
npm install vue-router
npm run dev
```

示例使用公开接口 `https://jsonplaceholder.typicode.com`。正式项目应放置自己的请求封装和环境变量。

## 创建请求组合式函数

```ts
// src/composables/useArticles.ts
import { ref } from 'vue'

export interface Article {
  id: number
  title: string
  body: string
}

export async function fetchArticles(): Promise<Article[]> {
  const response = await fetch('https://jsonplaceholder.typicode.com/posts?_limit=10')
  if (!response.ok) throw new Error(`请求失败：${response.status}`)
  return response.json()
}

export async function fetchArticle(id: number): Promise<Article> {
  const response = await fetch(`https://jsonplaceholder.typicode.com/posts/${id}`)
  if (!response.ok) throw new Error(`请求失败：${response.status}`)
  return response.json()
}

export function useAsyncArticleLoader() {
  const article = ref<Article | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  async function load(id: number) {
    loading.value = true
    error.value = null
    try {
      article.value = await fetchArticle(id)
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : '文章加载失败'
    } finally {
      loading.value = false
    }
  }

  return { article, loading, error, load }
}
```

## 配置路由

```ts
// src/router.ts
import { createRouter, createWebHistory } from 'vue-router'
import ArticleDetail from './pages/ArticleDetail.vue'
import ArticleList from './pages/ArticleList.vue'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: ArticleList },
    { path: '/articles/:id', component: ArticleDetail, props: true },
  ],
})
```

在应用入口注册路由：

```ts
// src/main.ts
import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router'

createApp(App).use(router).mount('#app')
```

## 创建列表页面

```vue
<!-- src/pages/ArticleList.vue -->
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { fetchArticles, type Article } from '../composables/useArticles'

const articles = ref<Article[]>([])
const loading = ref(false)
const error = ref<string | null>(null)

async function load() {
  loading.value = true
  error.value = null
  try {
    articles.value = await fetchArticles()
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '文章加载失败'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <main>
    <h1>文章列表</h1>
    <p v-if="loading" role="status">正在加载…</p>
    <p v-else-if="error" role="alert">{{ error }}</p>
    <ul v-else>
      <li v-for="article in articles" :key="article.id">
        <RouterLink :to="`/articles/${article.id}`">
          {{ article.title }}
        </RouterLink>
      </li>
    </ul>
  </main>
</template>
```

## 创建详情页面

```vue
<!-- src/pages/ArticleDetail.vue -->
<script setup lang="ts">
import { watch } from 'vue'
import { useAsyncArticleLoader } from '../composables/useArticles'

const props = defineProps<{ id: string }>()
const { article, loading, error, load } = useAsyncArticleLoader()

watch(
  () => props.id,
  (id) => load(Number(id)),
  { immediate: true },
)
</script>

<template>
  <main>
    <RouterLink to="/">返回文章列表</RouterLink>
    <p v-if="loading" role="status">正在加载文章…</p>
    <p v-else-if="error" role="alert">{{ error }}</p>
    <article v-else-if="article">
      <h1>{{ article.title }}</h1>
      <p>{{ article.body }}</p>
    </article>
  </main>
</template>
```

## 验收清单

- 列表请求成功后显示文章标题。
- 切换路由参数后重新加载详情。
- 网络失败时保留错误提示，不显示旧文章。
- 重复进入详情时不会保留上一次的正文。
- 浏览器直接访问 `/articles/1` 时路由和页面都能正常工作。

## 扩展练习

- 增加搜索和分页参数。
- 为请求设置取消令牌，避免组件卸载后更新状态。
- 使用 `onErrorCaptured()` 捕获子组件异常。
- 使用 MSW 或 Mock API 隔离组件测试。
