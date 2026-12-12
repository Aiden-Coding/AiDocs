---
title: Vue 单文件组件样式组织
sidebar_label: 17. 样式组织
sidebar_position: 17
---

# Vue 单文件组件样式组织

Vue 单文件组件可以把模板、逻辑和样式放在一起。样式需要根据作用范围和复用方式决定放在组件内还是全局样式文件中。

## 局部样式与全局样式

```vue
<template>
  <article class="notice-card">
    <h2>{{ title }}</h2>
    <slot />
  </article>
</template>

<style scoped>
.notice-card {
  border: 1px solid #d6d9df;
  border-radius: 0.75rem;
  padding: 1rem;
}
</style>
```

`scoped` 会为当前组件样式生成作用域标记，适合组件自身布局。重置样式、字体、主题变量和基础排版通常放在全局 CSS 文件，再从应用入口导入：

```ts
// src/main.ts
import './styles/global.css'
```

局部样式中的 class 仍应明确命名。`scoped` 不是 Shadow DOM，也不会自动隔离所有子组件内部样式。

## 父组件调整子组件根节点

父组件的 scoped 样式不会穿透并控制子组件全部内部节点；不过子组件根节点会同时受父子双方样式影响，便于父组件控制布局。确实需要选中子组件内部节点时，可以使用 `:deep()`：

```vue
<style scoped>
.form :deep(input[aria-invalid='true']) {
  border-color: #b42318;
}
</style>
```

深度选择器会穿过组件边界，容易和第三方组件实现细节耦合。优先通过 Props、class 或 CSS 自定义属性提供样式接口。

## 使用动态 CSS 值

SFC 的样式可以通过 `v-bind()` 读取组件状态：

```vue
<script setup lang="ts">
import { ref } from 'vue'

const accent = ref('#087e8b')
</script>

<template>
  <p class="accent-text">主题色会随状态变化</p>
</template>

<style scoped>
.accent-text {
  color: v-bind(accent);
}
</style>
```

复杂主题更适合通过 CSS 自定义属性管理，例如在根节点设置 `--color-accent`，组件通过 `var(--color-accent)` 使用。

## CSS Modules

需要避免 class 命名冲突并希望显式引用局部 class 时，可以使用 `<style module>`：

```vue
<script setup lang="ts">
import { useCssModule } from 'vue'

const styles = useCssModule()
</script>

<template>
  <button :class="styles.primary">保存</button>
</template>

<style module>
.primary {
  border-radius: 0.5rem;
  padding: 0.5rem 1rem;
}
</style>
```

CSS Modules 会生成局部类名，适合需要显式组合 class 的组件；它和 `scoped` 是不同的样式隔离方案，不必在每个组件里同时使用。

## 选择建议

- 全站重置、字体、颜色 token：全局样式。
- 组件自身布局和外观：`<style scoped>`。
- 需要代码里显式读取映射后的 class：CSS Modules。
- 用户可配置的主题值：CSS 自定义属性或 SFC `v-bind()`。

更多细节见 [SFC CSS 特性文档](https://vuejs.org/api/sfc-css-features.html)。
