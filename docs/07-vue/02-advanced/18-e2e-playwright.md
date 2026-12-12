---
title: Vue 应用 Playwright 端到端测试
sidebar_label: 18. Playwright 端到端测试
sidebar_position: 18
---

# Vue 应用 Playwright 端到端测试

组件测试验证单个组件的渲染和交互；端到端测试在真实浏览器中启动整个应用，覆盖路由、状态管理、资源和网络等完整链路。Playwright 可以在 Chromium、Firefox 和 WebKit 中运行同一组测试。

## 初始化 Playwright

在 Vue 项目根目录运行官方安装向导：

```bash
npm init playwright@latest
```

根据向导选择 TypeScript、测试目录和是否生成 CI 配置。向导会添加 Playwright Test 配置与示例测试；如果浏览器尚未安装，再运行：

```bash
npx playwright install
```

## 配置本地开发服务器

在 `playwright.config.ts` 中配置应用地址和开发服务器：

```ts
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL: 'http://127.0.0.1:5173',
    ...devices['Desktop Chrome'],
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --strictPort',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: !process.env.CI,
  },
})
```

如果 Vite 项目改过开发端口，要同步修改 `baseURL` 和 `webServer.url`。项目已有配置时合并这些选项，不要覆盖现有 reporter、重试次数或 CI 设置。

## 测试真实用户流程

以下示例使用[任务清单实战](09-capstone-task-list.md)中的“新任务”输入框：

```ts
// e2e/tasks.spec.ts
import { expect, test } from '@playwright/test'

test('用户可以添加并完成任务', async ({ page }) => {
  await page.goto('/')

  await page.getByRole('textbox', { name: '新任务' }).fill('阅读 Vue 文档')
  await page.getByRole('button', { name: '添加' }).click()

  const task = page.getByRole('listitem').filter({ hasText: '阅读 Vue 文档' })
  await expect(task).toBeVisible()
  await expect(page.getByRole('status')).toContainText('还剩 1 项未完成')

  await task.getByRole('checkbox').check()
  await expect(page.getByRole('status')).toContainText('还剩 0 项未完成')
})
```

测试通过角色和可访问名称定位元素，更接近用户实际使用页面的方式。避免依赖 Vue 私有状态、易变的 CSS 选择器或固定等待时间；使用 Playwright 的自动等待断言。

## 测试运行与调试

```bash
npx playwright test
npx playwright test e2e/tasks.spec.ts --project="Desktop Chrome"
npx playwright show-report
```

先为关键路径编写少量稳定测试，再按需要增加浏览器覆盖。失败时查看 HTML 报告、截图和 trace，确认是应用问题还是环境问题。

Vue 官方推荐将 E2E 测试用于跨页面真实用户流程，参见[Vue 测试指南](https://vuejs.org/guide/scaling-up/testing.html)和 [Playwright Test 文档](https://playwright.dev/docs/intro)。
