---
title: Vue 安全与可访问性实践
sidebar_label: 8. 安全与可访问性
sidebar_position: 8
---

# Vue 安全与可访问性实践

安全和可访问性从组件设计阶段就应考虑。Vue 会对普通文本插值进行转义，但这不代表所有动态输入都可以不经检查地渲染。

## 不要把不可信内容当作模板

用户文本应作为普通内容显示：

```vue
<template>
  <p>{{ comment }}</p>
</template>
```

避免把用户输入拼成 Vue 模板或传给 `compile`。模板会被编译并执行，其中的表达式不能来自不可信输入。

## 谨慎使用 `v-html` 和动态 URL

`v-html` 会把字符串解释为 HTML：

```vue
<div v-html="articleHtml"></div>
```

除非内容可信或已经经过适合场景的 HTML 清理，否则不要这样渲染用户提交的内容。动态 `href` 也要防止 `javascript:` 等危险协议；数据应在服务端验证和清理，前端不能取代后端安全校验。

避免把用户输入绑定为事件处理代码、模板或任意 CSS。动态样式只允许经过业务约束的属性和值。

## 使用语义化 HTML 和可操作表单

原生元素带有键盘和辅助技术语义。交互控件优先使用 `<button>` 和 `<a>`，避免用任意 `<div @click>` 模拟按钮。

```vue
<form @submit.prevent="submit">
  <label for="task-title">任务名称</label>
  <input id="task-title" v-model="title" required>

  <p v-if="error" role="alert">{{ error }}</p>
  <button type="submit">添加任务</button>
</form>
```

每个输入应有清晰标签；错误信息要和对应字段关联。按钮应能通过键盘聚焦和激活，焦点样式不应被移除。

## 让动态界面向辅助技术报告状态

加载结果或操作反馈可使用适当的实时区域：

```vue
<p role="status" aria-live="polite">{{ statusMessage }}</p>
```

路由切换后应考虑页面标题和焦点位置；弹窗打开后应把焦点移入，关闭后恢复到触发它的控件。动画应尊重用户的减少动态效果偏好。

## 实用检查清单

- [ ] 所有交互都可以只用键盘完成，焦点顺序合理。
- [ ] 输入框有可见标签，错误信息能被辅助技术读取。
- [ ] 文本、图标和控件具有足够对比度，不只用颜色传递状态。
- [ ] 不用未经清理的 `v-html` 渲染用户输入。
- [ ] 动态链接经过协议验证，服务端也执行访问权限校验。
- [ ] 页面和弹窗的标题、焦点移动与关闭行为清晰。

详细指南见 Vue 官方的[安全建议](https://vuejs.org/guide/best-practices/security.html)和[可访问性指南](https://vuejs.org/guide/best-practices/accessibility.html)。
