---
title: 使用 Vite 打包 Vue 组件库
sidebar_label: 21. Vue 组件库打包
sidebar_position: 21
---

# 使用 Vite 打包 Vue 组件库

当多个应用需要复用同一组 Vue 组件时，可以把组件整理为库并发布为 npm 包。库需要明确导出入口、依赖关系、样式文件和消费者使用方式。

## 建立组件库入口

```text
src/
  components/
    BaseButton.vue
  style.css
  index.ts
```

```ts
// src/index.ts
import type { App } from 'vue'
import BaseButton from './components/BaseButton.vue'
import './style.css'

export { BaseButton }

export default {
  install(app: App) {
    app.component('BaseButton', BaseButton)
  },
}
```

消费者可以按需导入单个组件，也可以通过 `app.use()` 注册整个库。

## 配置 Vite Library Mode

```ts
// vite.config.ts
import { resolve } from 'node:path'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [vue()],
  build: {
    lib: {
      entry: resolve(import.meta.dirname, 'src/index.ts'),
      name: 'AcmeVueUi',
      fileName: 'acme-vue-ui',
      formats: ['es', 'cjs'],
    },
    rolldownOptions: {
      external: ['vue'],
    },
  },
})
```

Vue 应作为 `peerDependency`，并在打包时 externalize，避免库和应用各自带入一份 Vue 运行时。当前 Vite 文档使用 `build.lib` 配置 Library Mode；底层构建配置选项会随 Vite 版本变化，升级时以安装版本的文档和类型定义为准。

## 配置 package.json

```json
{
  "name": "@acme/vue-ui",
  "type": "module",
  "files": ["dist"],
  "main": "./dist/acme-vue-ui.cjs",
  "module": "./dist/acme-vue-ui.js",
  "exports": {
    ".": {
      "import": "./dist/acme-vue-ui.js",
      "require": "./dist/acme-vue-ui.cjs"
    },
    "./style.css": "./dist/acme-vue-ui.css"
  },
  "peerDependencies": {
    "vue": "^3.0.0"
  }
}
```

Vite Library Mode 可以构建 JavaScript 和 CSS 文件。若组件库需要提供 TypeScript 声明文件，还需在构建流程中生成并发布 `.d.ts`，并在 `package.json` 中提供 `types` / `exports.types` 指向；单靠上述 Vite 配置不会自动完成类型声明生成。

## 验证消费者体验

发布前从组件库目录打包，并在示例应用中安装本地产物，确认消费者可以：

```ts
import { BaseButton } from '@acme/vue-ui'
import '@acme/vue-ui/style.css'
```

检查 ESM / CommonJS 入口、Vue peer dependency、样式引入和类型补全。组件库还应提供稳定的 Props、事件和 CSS 接口，并为主题和可访问性留出扩展点。

详见 [Vite Library Mode 文档](https://vite.dev/guide/build.html#library-mode)。
