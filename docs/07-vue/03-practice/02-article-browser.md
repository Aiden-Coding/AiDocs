---
title: Vue 中级实战：文章浏览器
sidebar_label: 2. 文章浏览器
sidebar_position: 2
---

# Vue 中级实战：文章浏览器

创建文章列表和详情页，通过公开 JSON API 异步加载数据，并处理加载、空数据、错误、重试和路由切换时的过期请求。

## 功能目标

- 首页展示文章列表。
- 点击文章进入动态详情路由。
- 列表和详情都处理加载、空数据和错误状态。
- 请求失败后可以重试。
- 切换详情路由时取消旧请求，避免旧结果覆盖新页面。
- 浏览器直接访问详情地址时也能显示页面。

## 创建项目并安装依赖

```bash
npm create vite@latest vue-article-browser -- --template vue-ts
cd vue-article-browser
npm install
npm install vue-router
```

示例使用公开接口 `https://jsonplaceholder.typicode.com`。运行开发服务器需要网络；断网或接口不可用时，可以检查错误提示和重试按钮。

```bash
npm run dev
```

项目文件如下，按后续代码创建或替换对应文件：

```text
src/
├── App.vue
├── main.ts
├── router.ts
├── composables/
│   └── useArticles.ts
└── pages/
    ├── ArticleList.vue
    └── ArticleDetail.vue
```

## 创建请求组合式函数

```ts
// src/composables/useArticles.ts
import { ref } from 'vue'

export interface Article {
  id: number
  title: string
  body: string
}

const apiBase = 'https://jsonplaceholder.typicode.com'

export async function fetchArticles(signal?: AbortSignal): Promise<Article[]> {
  const response = await fetch(`${apiBase}/posts?_limit=10`, { signal })
  if (!response.ok) throw new Error(`请求失败：${response.status}`)
  return response.json() as Promise<Article[]>
}

export async function fetchArticle(
  id: number,
  signal?: AbortSignal,
): Promise<Article> {
  const response = await fetch(`${apiBase}/posts/${id}`, { signal })
  if (!response.ok) throw new Error(`请求失败：${response.status}`)
  return response.json() as Promise<Article>
}

export function useAsyncArticleLoader() {
  const article = ref<Article | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  async function load(id: number, signal: AbortSignal) {
    if (!Number.isInteger(id) || id < 1) {
      article.value = null
      loading.value = false
      error.value = '文章编号无效'
      return
    }

    loading.value = true
    error.value = null
    article.value = null

    try {
      article.value = await fetchArticle(id, signal)
    } catch (cause) {
      if (signal.aborted) return
      error.value = cause instanceof Error ? cause.message : '文章加载失败'
    } finally {
      if (!signal.aborted) loading.value = false
    }
  }

  return { article, loading, error, load }
}
```

详情请求接收 `AbortSignal`。路由参数变化或页面卸载时会取消请求；已取消的请求不会清除新请求的加载状态，也不会写入错误信息。

## 配置路由和应用入口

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

```vue
<!-- src/App.vue -->
<template>
  <header>
    <RouterLink to="/">文章列表</RouterLink>
  </header>
  <RouterView />
</template>
```

```ts
// src/main.ts
import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router'

createApp(App).use(router).mount('#app')
```

`RouterView` 是当前路由页面的显示位置。Vite 开发服务器和预览服务器支持单页应用回退，可直接打开 `/articles/1` 验证详情页。

## 创建列表页面

```vue
<!-- src/pages/ArticleList.vue -->
<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { fetchArticles, type Article } from '../composables/useArticles'

const articles = ref<Article[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
let controller: AbortController | undefined

async function load() {
  controller?.abort()
  const currentController = new AbortController()
  controller = currentController
  loading.value = true
  error.value = null
  articles.value = []

  try {
    articles.value = await fetchArticles(currentController.signal)
  } catch (cause) {
    if (currentController.signal.aborted) return
    error.value = cause instanceof Error ? cause.message : '文章加载失败'
  } finally {
    if (controller === currentController) loading.value = false
  }
}

onMounted(() => void load())
onUnmounted(() => controller?.abort())
</script>

<template>
  <main>
    <h1>文章列表</h1>
    <p v-if="loading" role="status">正在加载…</p>
    <div v-else-if="error" role="alert">
      <p>文章列表加载失败：{{ error }}</p>
      <button type="button" @click="load">重试</button>
    </div>
    <p v-else-if="articles.length === 0">暂时没有文章。</p>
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
import { ref, watch } from 'vue'
import { useAsyncArticleLoader } from '../composables/useArticles'

const props = defineProps<{ id: string }>()
const { article, loading, error, load } = useAsyncArticleLoader()
const retryToken = ref(0)

function retry() {
  retryToken.value++
}

watch(
  [() => props.id, retryToken],
  ([id], _oldValues, onCleanup) => {
    const controller = new AbortController()
    onCleanup(() => controller.abort())
    void load(Number(id), controller.signal)
  },
  { immediate: true },
)
</script>

<template>
  <main>
    <RouterLink to="/">返回文章列表</RouterLink>
    <p v-if="loading" role="status">正在加载文章…</p>
    <div v-else-if="error" role="alert">
      <p>文章加载失败：{{ error }}</p>
      <button type="button" @click="retry">
        重试
      </button>
    </div>
    <article v-else-if="article">
      <h1>{{ article.title }}</h1>
      <p>{{ article.body }}</p>
    </article>
  </main>
</template>
```

重试时会使用当前路由参数发起新请求；路由参数变化后，侦听器清理函数会取消前一次请求。

## 验收清单

- 列表请求成功后显示文章标题，空列表时显示空状态。
- 点击标题进入对应详情，返回链接回到列表。
- 断网或接口失败时，列表和详情都显示错误及重试按钮；恢复网络后重试可以加载数据。
- 从一个详情快速切换到另一个详情时，最终只显示当前路由对应的文章。
- 浏览器直接访问 `/articles/1` 并刷新后，详情页仍能正常显示。
- `npm run build` 成功。

## 扩展练习

- 增加搜索和分页参数。
- 使用 MSW 或 Mock API 隔离组件测试。
- 为路由增加 404 页面和文章不存在状态。
