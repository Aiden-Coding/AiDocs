---
title: Web 核心基石知识体系
hide_title: true
sidebar_label: 介绍与学习路线
sidebar_position: 0
slug: /web-basics/
---

# Web 核心基石知识体系

本章节建立现代前端与全栈开发所需的 Web 基础。内容以浏览器平台为核心，串联语言语法、文档与样式、渲染执行、网络通信、安全、浏览器 API 和类型工程。

## 学习路线

```mermaid
mindmap
  root((Web 核心基石))
    语言基础
      JavaScript 执行模型
      作用域与闭包
      异步与事件循环
      TypeScript 类型系统
    页面结构
      HTML5 语义
      CSS 盒模型
      Flex 与 Grid
      响应式与无障碍
    浏览器平台
      DOM 与 BOM
      事件流与委托
      本地存储
      观察者 API
    网络与性能
      HTTP 与 HTTPS
      缓存与跨域
      关键渲染路径
      Web Vitals
    工程实践
      安全防护
      构建与类型检查
      运行时诊断
```

## 推荐阅读顺序

1. [HTML5 与现代布局](02-html5-css3-layouts.md)：建立语义结构、盒模型、Flex/Grid 和响应式布局能力。
2. [现代 JavaScript](01-modern-javascript.md)：掌握作用域、原型、异步、模块和运行时行为。
3. [DOM、BOM 与本地存储](05-dom-bom-storage.md)：理解页面交互、浏览器对象和客户端数据生命周期。
4. [浏览器渲染与性能](03-browser-rendering-performance.md)：分析关键渲染路径、重排重绘和 Web Vitals。
5. [网络与安全](04-network-security.md)：掌握 HTTP、HTTPS、缓存、CORS 和常见 Web 攻防。
6. [TypeScript 核心类型](06-typescript-essentials.md)：使用静态类型约束接口、状态与工具函数。

## 实践目标

完成本章节后，应能够：

- 从 URL 输入到页面渲染，说明浏览器完整执行链路。
- 在 Flex、Grid、响应式布局和容器查询之间做合理选型。
- 分析事件循环、Promise、闭包、原型链和模块加载的运行时行为。
- 选择合适的浏览器存储方案，并识别安全边界和数据生命周期。
- 区分强缓存、协商缓存、同源策略、CORS 与常见跨域方案。
- 解释 XSS、CSRF、CSP 和点击劫持的攻击路径及防护措施。
- 用 `unknown`、类型守卫、可辨识联合与工具类型编写可维护的 TypeScript。
- 使用 Core Web Vitals 和关键渲染路径定位页面性能问题。

## 关联学习

- [React 19 现代化开发体系](../06-react/00-readme.md)
- [Vue 现代化开发体系](../07-vue/00-readme.md)
- [Java NIO 与 Netty 网络编程](../03-java/06-network/02-netty-io.md)
- [Linux TCP/IP 协议栈](../02-linux/03-network/01-tcp-ip-stack.md)
