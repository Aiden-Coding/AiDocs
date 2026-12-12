---
title: Vue 与 Vite 生产构建和部署
sidebar_label: 19. 构建与部署
sidebar_position: 19
---

# Vue 与 Vite 生产构建和部署

开发服务器用于快速反馈；部署时应发布生产构建产物，并确认资源路径、环境变量和路由回退规则与托管平台配置一致。

## 构建并本地预览

Vue 官方脚手架默认使用 Vite。常见 npm 脚本如下：

```bash
npm run build
npm run preview
```

构建结果通常写入 `dist/`，可用 `preview` 在本地检查构建产物。`preview` 是检查用的本地服务器，不应直接当作生产服务器。实际目录和命令以项目 `package.json` 为准。

## 区分环境变量

Vite 根据运行模式读取 `.env` 文件，例如 `.env.development` 和 `.env.production`：

```dotenv
# .env.production
VITE_API_BASE_URL=https://api.example.com
```

在前端代码中通过 `import.meta.env` 读取：

```ts
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL
```

所有 `VITE_` 开头的值都会被打包进浏览器代码，用户可以查看它们。不要把私钥、数据库密码或服务端访问令牌放入 `VITE_*` 变量；需要保密的配置应留在服务端。

可创建 `src/vite-env.d.ts` 为自定义变量声明类型：

```ts
interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
```

## 部署到站点子路径

若应用部署在域名根目录之外，例如 `/docs/`，需要配置 Vite `base`，并让 Vue Router 使用同一个基础路径：

```ts
// vite.config.ts
export default defineConfig({
  base: '/docs/',
  plugins: [vue()],
})
```

```ts
// src/router.ts
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})
```

`import.meta.env.BASE_URL` 由 Vite 根据 `base` 提供。部署后检查页面脚本、CSS、图片和路由链接是否都带有正确前缀。

## 配置 SPA 路由回退

使用 HTML5 History 模式时，客户端可以处理 `/users/42` 等路径；但用户直接刷新这个 URL 时，请求会先到达静态服务器。服务器需要将未知页面路径回退到 `index.html`，同时继续正常提供静态资源。若使用 hash 路由，则 URL 片段不会作为 HTTP 路径发送给服务器，但地址形式也会不同。

## 发布前检查

- [ ] `dist/` 中包含应用入口及所需静态资源。
- [ ] 生产 API 地址正确，前端 bundle 中没有密钥。
- [ ] 子路径部署时 `base` 与 Router history base 一致。
- [ ] 直接打开和刷新嵌套路由不会返回 404。
- [ ] 在目标托管环境检查控制台错误、网络请求和缓存策略。

参考 Vite 的[生产构建指南](https://vite.dev/guide/build.html)、[静态部署指南](https://vite.dev/guide/static-deploy.html)和[环境变量说明](https://vite.dev/guide/env-and-mode.html)。
