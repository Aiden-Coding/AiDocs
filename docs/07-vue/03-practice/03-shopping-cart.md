---
title: Vue 综合实战：购物车工作台
sidebar_label: 3. 购物车工作台
sidebar_position: 3
---

# Vue 综合实战：购物车工作台

综合案例把商品列表、购物车、结算表单、持久化和测试组合成一个可运行的前端工作台。完成后可以浏览商品、维护购物车，并提交本地模拟订单。

## 功能目标

- 浏览本地商品并加入购物车。
- 调整数量、删除商品并计算总价。
- 提交订单前校验收件人和地址。
- 刷新页面后恢复购物车。
- 用 Vitest 覆盖购物车 Store 和结算表单。

## 创建项目和文件结构

```bash
npm create vite@latest vue-cart-workbench -- --template vue-ts
cd vue-cart-workbench
npm install
npm install pinia vue-router
npm install -D vitest @vue/test-utils jsdom
```

```text
src/
├── App.vue
├── main.ts
├── router.ts
├── components/
│   ├── CartSummary.vue
│   └── ProductCard.vue
├── data/
│   └── products.ts
├── pages/
│   ├── CartPage.vue
│   ├── CatalogPage.vue
│   ├── CheckoutPage.test.ts
│   └── CheckoutPage.vue
└── stores/
    ├── cart.test.ts
    └── cart.ts
```

保留 `package.json` 原有的开发、构建和预览脚本，并在 `scripts` 对象中增加测试命令：

```json
{
  "scripts": {
    "dev": "vite",
    "build": "vue-tsc -b && vite build",
    "preview": "vite preview",
    "test": "vitest --run"
  }
}
```

将 `vite.config.ts` 调整为：

```ts
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  test: {
    environment: 'jsdom',
  },
})
```

## 定义商品数据

```ts
// src/data/products.ts
export interface Product {
  id: number
  name: string
  price: number
  description: string
}

export const products: Product[] = [
  { id: 1, name: '机械键盘', price: 599, description: '紧凑布局，适合日常办公。' },
  { id: 2, name: '无线鼠标', price: 299, description: '轻巧便携，支持蓝牙连接。' },
  { id: 3, name: '显示器支架', price: 199, description: '帮助调整桌面显示器高度。' },
]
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

const storageKey = 'vue-cart-items'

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
      items.value.push({
        id: product.id,
        name: product.name,
        price: product.price,
        quantity: 1,
      })
    }
  }

  function changeQuantity(id: number, quantity: number) {
    const item = items.value.find(entry => entry.id === id)
    if (!item) return
    item.quantity = Math.max(1, Math.floor(quantity))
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
      window.localStorage.setItem(storageKey, JSON.stringify(items.value))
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

function restoreCart(items: Ref<CartItem[]>) {
  if (typeof window === 'undefined') return

  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? '[]')
    if (Array.isArray(saved)) items.value = saved as CartItem[]
  } catch {
    items.value = []
  }
}
```

Store 创建时从 `localStorage` 恢复购物车。只在浏览器环境访问浏览器 API；SSR 或构建阶段没有 `window` 时跳过恢复。示例假定本地存储内容由当前应用写入，生产项目还应验证外部或旧版本数据的结构。

## 创建商品卡片和商品目录

```vue
<!-- src/components/ProductCard.vue -->
<script setup lang="ts">
import type { Product } from '../data/products'

defineProps<{
  product: Product
}>()

const emit = defineEmits<{
  add: [product: Product]
}>()
</script>

<template>
  <article>
    <h2>{{ product.name }}</h2>
    <p>{{ product.description }}</p>
    <p>¥{{ product.price }}</p>
    <button type="button" @click="emit('add', product)">加入购物车</button>
  </article>
</template>
```

```vue
<!-- src/pages/CatalogPage.vue -->
<script setup lang="ts">
import ProductCard from '../components/ProductCard.vue'
import { products } from '../data/products'
import { useCartStore } from '../stores/cart'

const cart = useCartStore()
</script>

<template>
  <main>
    <h1>商品目录</h1>
    <p>购物车共 {{ cart.itemCount }} 件商品。</p>
    <ul>
      <li v-for="product in products" :key="product.id">
        <ProductCard :product="product" @add="cart.addProduct" />
      </li>
    </ul>
  </main>
</template>
```

商品卡片通过 `add` 事件向目录页提交商品；目录页再调用 Store Action 更新共享状态。

## 创建购物车摘要

```vue
<!-- src/components/CartSummary.vue -->
<script setup lang="ts">
import { useCartStore } from '../stores/cart'

const cart = useCartStore()

function updateQuantity(id: number, event: Event) {
  const input = event.target
  if (input instanceof HTMLInputElement) {
    cart.changeQuantity(id, Number(input.value))
  }
}
</script>

<template>
  <section aria-label="购物车商品">
    <p v-if="cart.items.length === 0" role="status">购物车为空。</p>
    <ul v-else>
      <li v-for="item in cart.items" :key="item.id">
        <h2>{{ item.name }}</h2>
        <p>单价：¥{{ item.price }}</p>
        <label>
          数量
          <input
            type="number"
            min="1"
            :value="item.quantity"
            @change="updateQuantity(item.id, $event)"
          >
        </label>
        <button type="button" @click="cart.removeItem(item.id)">
          删除 {{ item.name }}
        </button>
      </li>
    </ul>
    <p>商品件数：{{ cart.itemCount }}</p>
    <p>合计：¥{{ cart.totalPrice }}</p>
  </section>
</template>
```

```vue
<!-- src/pages/CartPage.vue -->
<script setup lang="ts">
import CartSummary from '../components/CartSummary.vue'
import { useCartStore } from '../stores/cart'

const cart = useCartStore()
</script>

<template>
  <main>
    <h1>购物车</h1>
    <CartSummary />
    <RouterLink v-if="cart.items.length > 0" to="/checkout">
      前往结算
    </RouterLink>
    <RouterLink v-else to="/">返回商品目录</RouterLink>
  </main>
</template>
```

## 创建结算表单

```vue
<!-- src/pages/CheckoutPage.vue -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import { useCartStore } from '../stores/cart'

const cart = useCartStore()
const recipient = ref('')
const address = ref('')
const submitted = ref(false)
const success = ref(false)

const valid = computed(
  () => recipient.value.trim().length > 0 && address.value.trim().length > 0,
)

function submitOrder() {
  submitted.value = true
  if (!valid.value || cart.items.length === 0) return

  // 此示例只模拟提交成功，不会发送真实订单请求。
  cart.clear()
  success.value = true
}
</script>

<template>
  <main>
    <h1>结算</h1>

    <section v-if="success" role="status">
      <p>订单已提交，感谢购买。</p>
      <RouterLink to="/">继续购物</RouterLink>
    </section>

    <section v-else-if="cart.items.length === 0">
      <p role="status">购物车为空。</p>
      <RouterLink to="/">返回商品目录</RouterLink>
    </section>

    <form v-else @submit.prevent="submitOrder" novalidate>
      <p>订单合计：¥{{ cart.totalPrice }}</p>
      <label>
        收件人
        <input v-model="recipient" autocomplete="name" required>
      </label>
      <label>
        收货地址
        <textarea v-model="address" autocomplete="street-address" required></textarea>
      </label>
      <p v-if="submitted && !valid" role="alert">
        请填写收件人和收货地址。
      </p>
      <button type="submit">提交订单</button>
    </form>
  </main>
</template>
```

## 配置路由和应用入口

```ts
// src/router.ts
import { createRouter, createWebHistory } from 'vue-router'
import CartPage from './pages/CartPage.vue'
import CatalogPage from './pages/CatalogPage.vue'
import CheckoutPage from './pages/CheckoutPage.vue'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: CatalogPage },
    { path: '/cart', component: CartPage },
    { path: '/checkout', component: CheckoutPage },
  ],
})
```

```vue
<!-- src/App.vue -->
<template>
  <header>
    <nav aria-label="主导航">
      <RouterLink to="/">商品目录</RouterLink>
      <RouterLink to="/cart">购物车</RouterLink>
    </nav>
  </header>
  <RouterView />
</template>
```

```ts
// src/main.ts
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { router } from './router'

createApp(App)
  .use(createPinia())
  .use(router)
  .mount('#app')
```

## 编写 Store 测试

```ts
// src/stores/cart.test.ts
import { nextTick } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useCartStore } from './cart'

beforeEach(() => {
  window.localStorage.clear()
  setActivePinia(createPinia())
})

describe('cart store', () => {
  it('合并重复商品并计算件数和总价', () => {
    const cart = useCartStore()
    cart.addProduct({ id: 1, name: '键盘', price: 599 })
    cart.addProduct({ id: 1, name: '键盘', price: 599 })

    expect(cart.itemCount).toBe(2)
    expect(cart.totalPrice).toBe(1198)
  })

  it('限制最小数量并支持删除', () => {
    const cart = useCartStore()
    cart.addProduct({ id: 1, name: '键盘', price: 599 })
    cart.changeQuantity(1, 0)
    expect(cart.items[0].quantity).toBe(1)

    cart.removeItem(1)
    expect(cart.items).toHaveLength(0)
  })

  it('保存并在新 Store 中恢复购物车', async () => {
    const cart = useCartStore()
    cart.addProduct({ id: 2, name: '鼠标', price: 299 })
    await nextTick()

    expect(window.localStorage.getItem('vue-cart-items')).toContain('鼠标')

    setActivePinia(createPinia())
    const restoredCart = useCartStore()
    expect(restoredCart.items).toEqual([
      { id: 2, name: '鼠标', price: 299, quantity: 1 },
    ])
  })

  it('忽略无法解析的本地存储内容', () => {
    window.localStorage.setItem('vue-cart-items', '{')
    setActivePinia(createPinia())

    expect(useCartStore().items).toEqual([])
  })
})
```

## 编写结算表单测试

```ts
// src/pages/CheckoutPage.test.ts
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useCartStore } from '../stores/cart'
import CheckoutPage from './CheckoutPage.vue'

function mountCheckout() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const cart = useCartStore()
  cart.addProduct({ id: 1, name: '键盘', price: 599 })

  const wrapper = mount(CheckoutPage, {
    global: { plugins: [pinia], stubs: ['RouterLink'] },
  })
  return { cart, wrapper }
}

beforeEach(() => {
  window.localStorage.clear()
})

describe('checkout page', () => {
  it('收件信息不完整时保留购物车并显示错误', async () => {
    const { cart, wrapper } = mountCheckout()

    await wrapper.get('form').trigger('submit')

    expect(wrapper.get('[role="alert"]').text()).toContain('请填写')
    expect(cart.items).toHaveLength(1)
    wrapper.unmount()
  })

  it('有效提交后显示成功并清空购物车', async () => {
    const { cart, wrapper } = mountCheckout()

    await wrapper.get('input').setValue('小林')
    await wrapper.get('textarea').setValue('上海市')
    await wrapper.get('form').trigger('submit')

    expect(wrapper.get('[role="status"]').text()).toContain('订单已提交')
    expect(cart.items).toHaveLength(0)
    wrapper.unmount()
  })
})
```

## 运行与验收

启动开发服务器并手动验收功能：

```bash
npm run dev
```

停止开发服务器后，运行自动化测试、构建并预览产物：

```bash
npm test
npm run build
npm run preview
```

- 商品目录中每张卡片都能加入购物车，重复加入会增加数量。
- 购物车页面可以修改数量和删除商品，件数与合计同步更新；数量最低为 1。
- 刷新页面后购物车恢复；损坏的本地存储内容不会阻止页面启动。
- 收件人或地址为空时显示错误且保留购物车；信息完整时显示本地模拟提交成功并清空购物车。
- 通过目录、购物车和结算之间的导航，并直接打开 `/cart`、`/checkout` 验证路由页面。
- `npm test` 和 `npm run build` 均成功。

## 扩展练习

- 接入真实商品 API 和订单接口，分别处理加载、成功和失败状态。
- 为购物车和结算表单增加路由守卫。
- 使用 Playwright 完成从加入商品到提交订单的端到端流程。
- 接入 `vue-i18n`，支持中英文商品与表单文案。
