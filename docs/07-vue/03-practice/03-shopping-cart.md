---
title: Vue 综合实战：购物车工作台
sidebar_label: 3. 购物车工作台
sidebar_position: 3
---

# Vue 综合实战：购物车工作台

综合案例把商品列表、购物车、结算表单、持久化和测试组合成一个完整前端工作台。

## 功能目标

- 浏览商品并加入购物车。
- 调整数量、删除商品并计算总价。
- 提交订单前校验收件人和地址。
- 刷新页面后恢复购物车。
- 至少覆盖 Store 和关键用户流程测试。

## 项目结构

```text
src/
├── components/
│   ├── CartSummary.vue
│   └── ProductCard.vue
├── stores/
│   └── cart.ts
├── pages/
│   ├── CatalogPage.vue
│   └── CheckoutPage.vue
├── router.ts
└── App.vue
```

创建项目并安装依赖：

```bash
npm create vite@latest vue-cart-workbench -- --template vue-ts
cd vue-cart-workbench
npm install pinia vue-router
npm install -D vitest @vue/test-utils jsdom
npm run dev
```

在 `package.json` 增加测试脚本：

```json
{
  "scripts": {
    "test": "vitest --run"
  }
}
```

## 实现 Pinia 购物车

```ts
// src/stores/cart.ts
import { computed, ref, watch, type Ref } from 'vue'
import { defineStore } from 'pinia'

export interface CartItem {
  id: number
  name: string
  price: number
  quantity: number
}

export const useCartStore = defineStore('cart', () => {
  const items = ref<CartItem[]>([])

  const itemCount = computed(
    () => items.value.reduce((total, item) => total + item.quantity, 0),
  )
  const totalPrice = computed(
    () => items.value.reduce((total, item) => total + item.price * item.quantity, 0),
  )

  function addProduct(product: Omit<CartItem, 'quantity'>) {
    const existing = items.value.find(item => item.id === product.id)
    if (existing) {
      existing.quantity++
    } else {
      items.value.push({ ...product, quantity: 1 })
    }
  }

  function changeQuantity(id: number, quantity: number) {
    const item = items.value.find(entry => entry.id === id)
    if (!item) return
    item.quantity = Math.max(1, quantity)
  }

  function removeItem(id: number) {
    items.value = items.value.filter(item => item.id !== id)
  }

  function clear() {
    items.value = []
  }

  restoreCart(items)

  watch(items, () => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('vue-cart-items', JSON.stringify(items.value))
    }
  }, { deep: true })

  return {
    items,
    itemCount,
    totalPrice,
    addProduct,
    changeQuantity,
    removeItem,
    clear,
  }
})
```

Store 模块加载时应从 `localStorage` 恢复数据。只在浏览器环境读取浏览器 API；SSR 或构建阶段没有 `window` 时应跳过恢复逻辑。

```ts
export function restoreCart(items: Ref<CartItem[]>) {
  if (typeof window === 'undefined') return

  try {
    const saved = JSON.parse(localStorage.getItem('vue-cart-items') ?? '[]')
    if (Array.isArray(saved)) items.value = saved
  } catch {
    items.value = []
  }
}
```

## 创建商品卡片

```vue
<!-- src/components/ProductCard.vue -->
<script setup lang="ts">
defineProps<{
  id: number
  name: string
  price: number
}>()

const emit = defineEmits<{
  add: [product: { id: number; name: string; price: number }]
}>()
</script>

<template>
  <article>
    <h2>{{ name }}</h2>
    <p>¥{{ price }}</p>
    <button type="button" @click="emit('add', { id, name, price })">
      加入购物车
    </button>
  </article>
</template>
```

## 创建结算表单

```vue
<!-- src/pages/CheckoutPage.vue -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import { useCartStore } from '../stores/cart'

const store = useCartStore()
const recipient = ref('')
const address = ref('')
const submitted = ref(false)

const valid = computed(
  () => recipient.value.trim().length > 0 && address.value.trim().length > 0,
)

function submitOrder() {
  submitted.value = true
  if (!valid.value || store.items.length === 0) return

  // 连接真实后端时，在这里发送订单请求并等待成功结果。
  store.clear()
}
</script>

<template>
  <main>
    <h1>结算</h1>
    <p v-if="store.items.length === 0" role="status">购物车为空</p>

    <form v-else @submit.prevent="submitOrder">
      <label>
        收件人
        <input v-model="recipient" required>
      </label>
      <label>
        收货地址
        <textarea v-model="address" required></textarea>
      </label>

      <p v-if="submitted && !valid" role="alert">
        请填写收件人和收货地址。
      </p>
      <button type="submit">提交订单，合计 ¥{{ store.totalPrice }}</button>
    </form>
  </main>
</template>
```

## Store 测试

```ts
// src/stores/cart.test.ts
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useCartStore } from './cart'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('cart store', () => {
  it('adds products and calculates totals', () => {
    const cart = useCartStore()
    cart.addProduct({ id: 1, name: '键盘', price: 599 })
    cart.addProduct({ id: 1, name: '键盘', price: 599 })

    expect(cart.itemCount).toBe(2)
    expect(cart.totalPrice).toBe(1198)
  })

  it('does not reduce quantity below one', () => {
    const cart = useCartStore()
    cart.addProduct({ id: 1, name: '键盘', price: 599 })
    cart.changeQuantity(1, 0)

    expect(cart.items[0].quantity).toBe(1)
  })
})
```

## 验收清单

- 同一商品重复加入时数量增加，Store 总价同步更新。
- 数量不能低于 1，删除商品后合计正确。
- 刷新页面后购物车可以恢复。
- 收件人或地址为空时不能进入成功提交状态。
- Store 测试和结算组件测试全部通过。

## 扩展练习

- 接入真实商品 API 和订单接口，区分加载、成功和失败状态。
- 为购物车和结算表单增加路由守卫。
- 使用 Playwright 完成从加入商品到提交订单的端到端流程。
- 接入 `vue-i18n`，支持中英文商品与表单文案。
