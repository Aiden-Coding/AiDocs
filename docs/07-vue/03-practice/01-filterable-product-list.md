---
title: Vue 入门实战：商品筛选列表
sidebar_label: 1. 商品筛选列表
sidebar_position: 1
---

# Vue 入门实战：商品筛选列表

建立一个纯前端商品目录。用户可以搜索名称、按分类筛选、排序并清除筛选条件。

## 功能目标

- 搜索商品名称，忽略首尾空格和大小写。
- 按分类筛选商品。
- 按价格升序或降序排列。
- 无匹配结果时显示空状态。

## 创建项目

```bash
npm create vite@latest vue-product-list -- --template vue-ts
cd vue-product-list
npm install
npm run dev
```

## 定义商品数据和派生状态

```ts
// src/data/products.ts
export interface Product {
  id: number
  name: string
  category: 'keyboard' | 'mouse' | 'display'
  price: number
}

export const products: Product[] = [
  { id: 1, name: '机械键盘', category: 'keyboard', price: 599 },
  { id: 2, name: '人体工学鼠标', category: 'mouse', price: 299 },
  { id: 3, name: '27 英寸显示器', category: 'display', price: 1299 },
  { id: 4, name: '静音键盘', category: 'keyboard', price: 399 },
]
```

```vue
<!-- src/App.vue -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import { products, type Product } from './data/products'

const keyword = ref('')
const category = ref<'all' | Product['category']>('all')
const sort = ref<'default' | 'price-asc' | 'price-desc'>('default')

const visibleProducts = computed(() => {
  const normalizedKeyword = keyword.value.trim().toLowerCase()
  const filtered = products.filter((product) => {
    const matchesKeyword = product.name.toLowerCase().includes(normalizedKeyword)
    const matchesCategory = category.value === 'all'
      || product.category === category.value
    return matchesKeyword && matchesCategory
  })

  if (sort.value === 'price-asc') {
    return [...filtered].sort((a, b) => a.price - b.price)
  }
  if (sort.value === 'price-desc') {
    return [...filtered].sort((a, b) => b.price - a.price)
  }
  return filtered
})

function resetFilters() {
  keyword.value = ''
  category.value = 'all'
  sort.value = 'default'
}
</script>

<template>
  <main>
    <h1>商品目录</h1>

    <label>
      搜索
      <input v-model="keyword" type="search" placeholder="输入商品名称">
    </label>

    <label>
      分类
      <select v-model="category">
        <option value="all">全部</option>
        <option value="keyboard">键盘</option>
        <option value="mouse">鼠标</option>
        <option value="display">显示器</option>
      </select>
    </label>

    <label>
      排序
      <select v-model="sort">
        <option value="default">默认</option>
        <option value="price-asc">价格从低到高</option>
        <option value="price-desc">价格从高到低</option>
      </select>
    </label>

    <button type="button" @click="resetFilters">清除筛选</button>

    <ul v-if="visibleProducts.length">
      <li v-for="product in visibleProducts" :key="product.id">
        {{ product.name }} - ¥{{ product.price }}
      </li>
    </ul>
    <p v-else role="status">没有匹配商品。</p>
  </main>
</template>
```

## 验收清单

- 输入关键词后，商品列表立即更新。
- 分类和关键词同时生效。
- 排序不修改原始商品数组。
- 清除筛选后恢复全部商品、默认排序。
- 搜索无结果时显示状态文字。

## 扩展练习

- 把筛选控件拆成独立组件，并通过事件向父组件提交筛选值。
- 使用模板引用让页面加载后聚焦搜索框。
- 补充 Vitest 测试，覆盖关键词、分类和排序组合。
