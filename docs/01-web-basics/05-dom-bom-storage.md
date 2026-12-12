---
title: DOM 事件模型、BOM 与浏览器本地存储
sidebar_label: 5. DOM 事件与本地存储
sidebar_position: 5
---

## DOM 事件模型、BOM 与浏览器本地存储

在前端工程中，无论是 React 合成事件系统的底层原理、SPA 单页应用的路由跳转，还是离线缓存与跨标签页状态同步，本质上都建立在浏览器提供的 **DOM 事件流**、**BOM API** 与 **本地存储体系**之上。

---

## 一、 DOM 事件流与事件委托机制

### 1.1 DOM 事件流三阶段

W3C 标准规定，一个完整的 DOM 事件传播包含三个阶段：

```mermaid
flowchart TD
    Window["Window"] -->|"1. 捕获阶段 (Capture)"| Document["Document"]
    Document -->|"1. 捕获阶段"| Parent["父容器 (ul)"]
    Parent -->|"2. 目标阶段 (Target)"| Target["目标元素 (li)"]
    Target -->|"3. 冒泡阶段 (Bubble)"| Parent
    Parent -->|"3. 冒泡阶段"| Document
    Document -->|"3. 冒泡阶段"| Window
```

- **捕获阶段（Capture Phase）**：事件从 `window` 自上而下向目标元素传播（`addEventListener(type, fn, true)` 在此阶段触发）。
- **目标阶段（Target Phase）**：事件到达实际触发事件的节点 `event.target`。
- **冒泡阶段（Bubble Phase）**：事件从目标元素自下而上逐级回传到 `window`（默认 `useCapture: false` 在此阶段触发；注意 `focus`、`blur`、`scroll` 等部分事件默认不冒泡）。

### 1.2 事件控制方法精确对比

| 方法 / 属性 | 核心作用 | 常见误区 |
| :--- | :--- | :--- |
| `event.target` | 实际触发事件的**最深层子元素** | 容易与 `currentTarget` 混淆 |
| `event.currentTarget` | **当前绑定监听器**的元素 | 在异步回调中读取可能已被重置为 `null`（原生事件需提前解构） |
| `event.preventDefault()` | 阻止浏览器默认行为（如 `<a>` 跳转、表单提交） | 不会阻止事件继续冒泡 |
| `event.stopPropagation()` | 阻止事件继续向上冒泡或向下捕获 | 同一个元素上绑定的**其他同类监听器**仍会执行 |
| `event.stopImmediatePropagation()` | 阻止冒泡，并立即阻断当前元素上剩余同类监听器 | 仅在需要强拦截插件或第三方监听器时使用 |

### 1.3 事件委托 (Event Delegation)

当列表中存在成百上千个子元素时，为每个子元素单独绑定监听器会带来高昂的内存开销，且动态增删子节点时还需要反复解绑。**事件委托**利用事件冒泡机制，将监听器统一绑定在父容器上：

```typescript
const listEl = document.getElementById('todo-list');

listEl?.addEventListener('click', (event: MouseEvent) => {
  const target = event.target as HTMLElement;
  // 使用 closest 精准匹配目标子元素，兼容点击内部图标或文本节点
  const item = target.closest<HTMLElement>('[data-item-id]');
  if (!item || !listEl.contains(item)) {
    return;
  }
  console.log('点击任务 ID:', item.dataset.itemId);
});
```

---

## DOM 创建、遍历与批量更新

使用原生 DOM API 应明确区分节点创建、树结构修改和批量更新：

```typescript
const list = document.querySelector<HTMLUListElement>('#todo-list');
const fragment = document.createDocumentFragment();

for (const title of ['学习 DOM', '理解事件流', '完成练习']) {
  const item = document.createElement('li');
  item.textContent = title;
  item.className = 'todo-item';
  fragment.appendChild(item);
}

list?.appendChild(fragment);
```

- `parentNode`、`children`、`firstElementChild` 与 `nextElementSibling` 遍历元素节点，不应直接假设文本节点不存在。
- `querySelector()` / `querySelectorAll()` 支持 CSS 选择器，适合一次性查询。
- `createDocumentFragment()` 可在离线片段中完成批量节点构建，最后一次性插入文档，减少布局回溯。
- 修改大量节点时应先完成离线构建，再一次性替换或插入；动画、测量和重排应放在读写分离的批次中。

## 二、 现代 BOM 核心 API 与路由基石

浏览器对象模型（BOM）提供了操作窗口、历史记录与视口观察的能力。

### 2.1 SPA 前端路由的两大基石

现代单页应用（如 React Router、Docusaurus）实现“URL 变化但页面不刷新”，依赖以下两种 BOM 机制：

1. **Hash 模式（`location.hash` + `hashchange` 事件）**：
   - URL 形如 `https://example.com/#/docs/intro`。`#` 后的片段不会发送给服务器，兼容性极佳且无需服务端额外配置，但 URL 美观度与 SEO 表现较弱。
2. **History 模式（`history.pushState` / `replaceState` + `popstate` 事件）**：
   - 调用 `history.pushState(state, '', '/docs/intro')` 可无刷新修改路径。
   - **关键陷阱**：`pushState` 与 `replaceState` 不会触发 `popstate` 事件（仅浏览器前进、后退或调用 `history.back()` 时触发），且服务端必须配置将未知路径回退（Fallback）到 `index.html`，否则直接刷新子路由会返回 `404`。

### 2.2 高性能现代观察者 API (Observers)

相比轮询或绑定高频事件，现代浏览器提供了异步、低开销的观察者接口：

| 观察者 API | 监听目标 | 典型应用场景 |
| :--- | :--- | :--- |
| `IntersectionObserver` | 元素与视口（或祖先容器）的交叉比例 | 图片懒加载、无限滚动加载、元素曝光埋点 |
| `ResizeObserver` | 任意 DOM 元素内容区或边框尺寸变化 | ECharts 图表自适应缩放、动态布局重算 |
| `MutationObserver` | DOM 树结构、属性或文本节点的变更 | 富文本编辑器监听、水印防篡改监控 |

### 2.3 location、navigator 与 history 边界

BOM 提供了常用的窗口状态和浏览器能力查询：

- `location` 负责 URL 读写、导航、协议、主机、端口、路径和查询参数。
- `navigator` 提供用户代理、语言、在线状态、剪贴板等能力；功能应先做特性检测或降级。
- `history.length`、`history.state` 可辅助导航状态管理，但不能依赖它读取任意跨域页面历史。
- `window.open()` 与弹窗策略受浏览器拦截规则约束；异步回调中直接打开窗口可能被拦截。

---

## 三、 浏览器本地存储全景对比

合理选择客户端存储方案，需要综合考量容量上限、生命周期、网络携带开销与并发读写能力：

| 存储方案 | 容量上限 | 生命周期 | 是否随请求发送 | 读写特性与适用场景 |
| :--- | :--- | :--- | :--- | :--- |
| **Cookie** | 约 `4KB` | 可设 `Expires` / `Max-Age`，否则会话结束失效 | **是**（同源请求自动携带，浪费带宽） | 适合存储会话凭证（配合 `HttpOnly`、`Secure`、`SameSite`） |
| **localStorage** | 约 `5MB` | 永久保存，除非用户或代码显式清除 | 否 | 同步阻塞读写；适合保存主题偏好、轻量级持久化配置 |
| **sessionStorage** | 约 `5MB` | 仅限**当前标签页**，关闭即销毁 | 否 | 同步阻塞读写；适合多步骤表单草稿、单页临时状态 |
| **IndexedDB** | 通常为磁盘可用空间的相当比例（可达数百 MB 以上） | 永久保存 | 否 | **异步非阻塞**、支持索引与事务；适合离线应用、大型结构化数据缓存 |

> [!CAUTION]
> `localStorage` 与 `sessionStorage` 均仅支持字符串键值对，存储对象时必须序列化；且**绝对不要**在其中明文保存高敏感的鉴权令牌或用户隐私数据，因为同源下的任意 XSS 脚本均可直接读取。

离线 Web 应用还可使用 Cache Storage 保存 HTTP 响应，但它属于服务工作线程（Service Worker）的资源缓存策略，不是通用的结构化数据数据库：

- 优先缓存版本化、不可变的静态资源（JS、CSS、图片）。
- HTML 导航通常采用网络优先或并发校验策略，避免旧入口引用被删除的资源。
- 缓存容量受浏览器配额和清理策略影响，不能假设永久保留。
- 缓存失效应由资源 URL Hash、缓存名称版本或显式删除逻辑共同管理。

---

## 四、 跨标签页通信方案

在多标签页协同场景（如一个标签页退出登录，其他标签页同步跳转登录页）中，常见实现方式如下：

1. **`BroadcastChannel` API（现代首选）**：同一源下的多个标签页、iframe 或 Worker 只需订阅同名频道即可实时广播消息。

   ```typescript
   const channel = new BroadcastChannel('auth-sync');
   // 发送消息
   channel.postMessage({ type: 'LOGOUT' });
   // 接收消息
   channel.onmessage = (event) => {
     if (event.data.type === 'LOGOUT') {
       window.location.reload();
     }
   };
   ```

2. **`window` 的 `storage` 事件**：当同源的**其他标签页**修改 `localStorage` 时，当前标签页会触发 `storage` 事件（注意：修改者自身标签页不会触发该事件）。
3. **`SharedWorker`**：多个同源页面共享同一个后台 Worker 线程，适合需要维护统一长连接（如共享单个 WebSocket）的复杂场景。

---

## 五、 核心自检与常见误区

### 5.1 核心自检清单

- [ ] 能够清晰画出 DOM 事件捕获、目标与冒泡三阶段的流转顺序，并区分 `target` 与 `currentTarget`。
- [ ] 能够手写基于 `closest` 的事件委托逻辑，并说明其相比逐个绑定的性能优势。
- [ ] 能够解释 History 路由刷新 `404` 的原因及服务端回退配置方式。
- [ ] 能够根据数据体积、生命周期与安全边界，在 Cookie、`localStorage`、`sessionStorage` 与 `IndexedDB` 之间做出正确选型。

### 5.2 常见误区与方案

| 误区 | 错误做法导致的灾难 | 正确做法 |
| :--- | :--- | :--- |
| 用 `localStorage` 频繁写入大数据 | `localStorage` 是同步 I/O，大数据序列化与写入会直接阻塞主线程导致页面卡顿。 | 大体积结构化数据使用异步的 `IndexedDB`，避免阻塞渲染。 |
| 事件委托直接判断 `e.target.tagName` | 点击按钮内部的 `<span>` 或 `<svg>` 图标时，`target` 不是按钮本身导致逻辑失效。 | 使用 `e.target.closest('button')` 向上查找最近的匹配祖先元素。 |
| 监听 `scroll` 计算元素是否进入视口 | 高频触发 `getBoundingClientRect()` 引起强制同步布局与掉帧。 | 使用 `IntersectionObserver` 异步监听元素可见性变化。 |
