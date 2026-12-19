---
sidebar_position: 9
---

# WKWebView 与混合开发（Hybrid）

在电商、内容资讯、运营活动等业务中，原生页面与 H5 页面混合开发非常普遍。本章覆盖 `WKWebView` 核心架构、JSBridge 双向通信、常见内存泄漏与白屏治理方案。

## 1. `WKWebView` 架构特点

相比早已废弃的 `UIWebView`，`WKWebView` 采用了**多进程架构**：

- Web 内容解析、JS 引擎（Nitro/JavaScriptCore）与渲染运行在独立的 WebContent 进程中。
- **优势**：网页崩溃或内存飙升不会直接拖垮原生 App 进程，JS 执行性能大幅提升。
- **代价**：原生与 H5 之间的通信需要跨进程序列化（IPC），且需重点关注白屏检测与 Cookie 同步问题。

## 2. JSBridge 双向通信

### 2.1 原生调用 JS

```swift
webView.evaluateJavaScript("window.onNativeEvent({ status: 'ready' })") { result, error in
    if let error {
        print("JS 执行失败: \(error)")
    }
}
```

### 2.2 JS 调用原生（`WKScriptMessageHandler`）

H5 通过 `window.webkit.messageHandlers.appBridge.postMessage({ action: 'share', title: 'Hello' })` 向原生发消息；原生端需通过 `WKUserContentController.add(_:name:)` 注册处理器。

### 2.3 必须规避的循环引用陷阱

`WKUserContentController` 会**强引用**传入的 `WKScriptMessageHandler`。若直接将 `UIViewController` 作为 handler 传入且未在合适时机移除，控制器将永久泄漏。

推荐做法：引入一层**弱引用代理（Weak ScriptMessageHandler Wrapper）**。

```swift
import WebKit

final class WeakScriptMessageHandler: NSObject, WKScriptMessageHandler {
    private weak var target: WKScriptMessageHandler?

    init(target: WKScriptMessageHandler) {
        self.target = target
    }

    func userContentController(
        _ userContentController: WKUserContentController,
        didReceive message: WKScriptMessage
    ) {
        target?.userContentController(userContentController, didReceive: message)
    }
}
```

注册时传入 `WeakScriptMessageHandler(target: self)`，并在视图控制器 `deinit` 中执行 `removeScriptMessageHandler(forName:)`。

## 3. Cookie、白屏与安全边界

- **Cookie 同步**：`WKWebView` 使用独立的 `WKWebsiteDataStore.httpCookieStore`，不会自动与 `HTTPCookieStorage.shared` 实时同步。登录态切换后需显式通过 `httpCookieStore.setCookie` / `delete` 同步或注入。
- **白屏检测与恢复**：当独立渲染进程因内存过高被系统回收时，系统会回调 `WKNavigationDelegate` 的 `webViewWebContentProcessDidTerminate(_:)`。务必在该回调中记录日志并触发受控 `webView.reload()`（限制最大重试次数防死循环）。
- **导航拦截与安全校验**：在 `decidePolicyFor navigationAction` 中严格校验 URL Scheme 与域名白名单，禁止任意未知域名通过 JSBridge 调用敏感原生能力（如获取定位、相册、Token）。

## 4. 体验优化思路

- **预热与复用池**：对高频打开活动页的应用，可提前预创建一个轻量 `WKWebView` 实例池，降低首次打开耗时。
- **资源离线化**：配合 `WKURLSchemeHandler` 拦截自定义 Scheme 或静态资源请求，优先从本地预置/更新的离线包中读取 CSS、JS 与图片资源，显著提升弱网首屏速度。

## 完成自查

- 能解释 `WKWebView` 多进程架构带来的优势与通信代价。
- 能写出规避 `WKScriptMessageHandler` 循环引用的弱引用代理。
- 能说明 `webViewWebContentProcessDidTerminate` 的触发原因及恢复策略。
- 能列举 JSBridge 的域名白名单与敏感权限校验原则。
