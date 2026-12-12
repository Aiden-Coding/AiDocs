---
title: Vue 性能优化与发布检查
sidebar_label: 5. 性能与发布
sidebar_position: 5
---

# Vue 性能优化与发布检查

Vue 对常见界面已经做了许多优化。遇到性能问题时，先通过浏览器 Performance 面板、Vue Devtools 和构建产物分析确认瓶颈，再针对测量结果调整代码。

## 首屏加载：拆分路由代码

按需加载不常用页面可以减少初始 JavaScript：

```ts
const routes = [
  {
    path: '/analytics',
    component: () => import('./pages/AnalyticsPage.vue'),
  },
]
```

用户进入页面时再请求对应代码块。拆分过细会增加请求和管理成本，优先按页面或较大的功能边界拆分。

## 大列表：稳定 key 和窗口化渲染

列表渲染应使用稳定唯一的 `key`。如果页面需要渲染数千条记录，仅减少响应式追踪还不够，因为浏览器仍需创建大量 DOM 节点。可以考虑分页、虚拟滚动或只渲染可见区间。

## 大型不可变数据使用浅层响应式

默认响应式会深度代理对象。对于大型、外部管理或不可变数据，可以考虑 `shallowRef`：

```ts
import { shallowRef } from 'vue'

interface RecordItem {
  id: number
  title: string
}

const records = shallowRef<RecordItem[]>([])

function replaceRecords(nextRecords: RecordItem[]) {
  records.value = nextRecords
}
```

浅层 Ref 只追踪 `.value` 的替换。直接执行 `records.value.push(...)` 不会触发更新；应创建新数组再整体赋值。浅层 API 会改变更新方式，只有测量确认深层代理是瓶颈时再采用。

## 避免不必要的计算和渲染

- 把派生值写成 `computed`，不要在模板中重复进行昂贵计算。
- 为 `v-for` 使用稳定 `key`，避免使用随机值或易变化的数组索引。
- 大型列表考虑分页或虚拟化，减少 DOM 节点数量。
- 检查组件边界和状态位置，让变化范围尽量小。
- 评估第三方依赖对首屏包体积的影响，避免只为一个小功能引入大体积依赖。

## 发布前检查

- 确认开发配置、API 地址和生产环境变量分离。
- 构建并实际预览生产产物，检查路由刷新、资源路径和 404 页面。
- 检查图片大小、字体加载、页面标题和基本可访问性。
- 监控错误和核心用户体验指标，用线上数据验证优化效果。
- 使用 History 路由时配置服务器回退规则，并确认静态资源仍返回正确状态码。

性能优化指南还介绍了依赖大小、SSR/SSG 和更新性能，详见 [Vue 官方性能指南](https://vuejs.org/guide/best-practices/performance.html)。
