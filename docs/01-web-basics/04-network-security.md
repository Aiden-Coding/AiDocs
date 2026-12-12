---
title: 现代网络协议与 Web 安全防护规范
sidebar_label: 4. 网络与安全
sidebar_position: 4
---

## 现代网络协议与 Web 安全防护规范

对现代 Web 开发者而言，网络传输效率与系统安全性直接决定了线上产品的生命力。本章将对 HTTP 协议演进、浏览器缓存控制、Web 安全攻防以及跨域（CORS）机制进行全方位的底层解析。

---

## 一、 HTTP 协议的演进 (HTTP/1.1 -> HTTP/2 -> HTTP/3)

从最初的文本协议到现在的二进制协议，HTTP 的每一次大版本迭代都极大地提升了网络资源的加载速度。

### 1.1 HTTP/1.1 的瓶颈与优化

- **核心特性**：默认启用持久连接（`Connection: keep-alive`），支持管道化（Pipelining，但几乎未在主流浏览器中默认启用）。
- **瓶颈**：
  - **队头阻塞 (Head-of-Line Blocking)**：在同一个 TCP 连接上，所有请求都必须按顺序排队。如果前一个请求由于服务器处理缓慢而延迟，后面的所有请求都会被阻塞。
  - **头部冗余**：每次请求和响应都必须携带大量相同的文本 HTTP 头部（Headers），造成带宽的极大浪费。

### 1.2 HTTP/2 的底层突破

HTTP/2 引入了**二进制分帧层（Binary Framing Layer）**，这是其所有核心性能优势的基石：

- **多路复用 (Multiplexing)**：在一个 TCP 连接上，多个请求与响应被拆分为独立的二进制帧，交错并并行发送。完全消除了 HTTP 层的队头阻塞，使得浏览器可以并发无限个请求。
- **头部压缩 (HPACK)**：使用 HPACK 算法建立静态和动态索引表，传输时仅发送索引号，对相同头部信息进行极致压缩。
- **服务器推送 (Server Push)**：服务器可以在客户端请求 HTML 时，主动将 CSS、JS 等静态资源推送至客户端缓存。

### 1.3 HTTP/3 的基于 UDP 变革

尽管 HTTP/2 解决了 HTTP 层面上的队头阻塞，但它依然基于 **TCP 协议**。如果 TCP 发生丢包，由于 TCP 的可靠性机制，整个 TCP 连接的滑动窗口都必须暂停，从而导致**传输层的队头阻塞**。

HTTP/3 彻底抛弃了 TCP，采用基于 UDP 协议的 **QUIC 协议**：

- **解决传输层队头阻塞**：QUIC 的多个并发流在丢包时互不干扰，单个流发生丢包只会阻塞该流，其他流的数据包依然能够正常交付。
- **极速握手 (0-RTT)**：QUIC 结合了加密（TLS 1.3）与连接建立过程，使得客户端可以在第一次握手时就直接发送应用数据。
- **连接迁移**：通过“连接 ID”而非 TCP 的“四元组（源 IP、源端口、目的 IP、目的端口）”标识连接。即使用户从 Wi-Fi 切换到 5G 导致 IP 发生改变，网络连接也不会中断，无感继续传输。

---

## HTTP 方法、状态码与报文语义

接口设计应遵循 HTTP 的资源语义，而不是把所有操作都使用 `POST`：

| 方法 | 语义 | 安全性 | 幂等性 |
| :--- | :--- | :--- | :--- |
| `GET` | 获取资源或查询结果 | 安全 | 幂等 |
| `HEAD` | 获取与 `GET` 相同的响应头，不返回正文 | 安全 | 幂等 |
| `POST` | 创建资源或执行非幂等处理 | 非安全 | 非幂等 |
| `PUT` | 用请求体替换目标资源 | 非安全 | 幂等 |
| `PATCH` | 对目标资源做局部修改 | 非安全 | 通常不保证幂等，需由业务约定 |
| `DELETE` | 删除目标资源 | 非安全 | 幂等 |

常用状态码分组：

- `2xx`：请求成功。`200` 表示成功并返回正文，`201` 表示资源已创建，`204` 表示成功且无正文。
- `3xx`：重定向或缓存协商。浏览器对重定向状态码执行新导航，`304` 表示协商缓存仍有效。
- `4xx`：客户端请求或权限错误。`400` 参数无法处理，`401` 未认证，`403` 已认证但无权限，`404` 资源不存在或有意隐藏资源。
- `5xx`：服务端处理失败。`500` 通用内部错误，`502` 上游代理收到无效响应，`503` 暂时不可用。

---

## 二、 HTTPS 与 TLS 加密握手原理

HTTP 协议本身以明文传输，极易遭受窃听、篡改与中间人劫持。**HTTPS = HTTP + TLS（传输层安全协议）**，它通过“非对称加密协商密钥 + 对称加密传输数据 + CA 数字证书验证身份”的混合机制保障通信安全。

### 2.1 TLS 握手核心流程

```mermaid
sequenceDiagram
    participant Client as 浏览器 (Client)
    participant Server as 服务器 (Server)

    Client->>Server: "ClientHello (TLS 版本、支持密码套件、随机数 1)"
    Server-->>Client: "ServerHello (选定密码套件、随机数 2) + CA 数字证书 + 公钥"
    Note over Client: 校验证书链与域名有效性
    Client->>Server: "发送预主密钥 (用服务器公钥加密)"
    Note over Client,Server: 双方基于 3 个随机数生成相同的会话对称密钥
    Client->>Server: "Finished (对称加密校验)"
    Server-->>Client: "Finished (握手完成，开始加密传输 HTTP 数据)"
```

### 2.2 TLS 1.2 与 TLS 1.3 的性能演进

- **TLS 1.2**：通常需要 **2-RTT**（两次往返）完成握手，且允许部分老旧弱加密套件。
- **TLS 1.3**：废弃不安全算法，在首次请求中即可携带密钥交换参数（Key Share），将握手压缩至 **1-RTT**，并在会话恢复时支持 **0-RTT**，大幅降低首字节时间（TTFB）。

---

## 三、 浏览器缓存控制机制 (Caching Strategy)

合理配置浏览器缓存能大幅降低服务器带宽消耗，并实现瞬时加载的秒开体验。缓存可分为**强缓存**与**协商缓存**。

### 3.1 强缓存 (Strong Cache)

如果强缓存命中，浏览器将**不会向服务器发送请求**，而是直接从本地（内存 `from memory cache` 或磁盘 `from disk cache`）读取资源，返回 HTTP `200 OK (from cache)`。

- **`Cache-Control` (HTTP/1.1，推荐优先级最高)**：
  - `private` / `public`：指定资源只能被浏览器客户端缓存，还是允许 CDN 等中间代理服务器缓存。
  - `max-age=31536000`：强缓存的有效时长（单位秒）。
  - `no-cache`：绕过强缓存，**必须向服务器发起协商缓存校验**。
  - `no-store`：**禁止任何缓存**，每次都必须重新下载资源。
- **`Expires` (HTTP/1.0，冷备份)**：
  - 指定一个绝对过期的格林威治时间戳。缺点是依赖客户端系统时间，若本地时间不准确则强缓存失效。

### 3.2 协商缓存 (Validation Cache)

当强缓存过期后，浏览器必须向服务器发起请求，校验本地资源是否依然新鲜。

#### 3.2.1 协商缓存的控制机制

1. **基于修改时间的校验**：
   - **响应头**：`Last-Modified`（资源最后修改时间）。
   - **请求头**：`If-Modified-Since`（下次请求时携带）。
   - **缺点**：时间精度仅到秒级；有些资源仅被修改了时间戳但实际内容未变，也会导致缓存失效。
2. **基于唯一标识 (Hash) 的校验 (推荐优先级更高)**：
   - **响应头**：`ETag`（资源内容的唯一 Hash 值）。
   - **请求头**：`If-None-Match`（下次请求时携带）。
   - **优点**：能够极其精准地识别文件内容是否有实质性修改。

#### 3.2.2 状态码反馈机制

- **304 Not Modified**：服务器发现数据未变更，直接返回 304，通知客户端使用本地旧缓存。
- **200 OK**：服务器发现数据已被更改，直接返回 200 以及最新的文件字节流和 ETag。

---

## 四、 Web 核心安全攻防 (XSS、CSRF、CSP 与点击劫持)

开发中必须对用户输入的任何数据持有怀疑态度，建立坚固的安全防线。

### 4.1 跨站脚本攻击 (XSS - Cross-Site Scripting)

- **概念**：攻击者通过向网页中注入恶意的 JavaScript 脚本，在受害者的浏览器上执行，从而盗取 Cookie、发起恶意操作。
- **三种主要类型**：
  1. **反射型**：恶意脚本直接通过 URL 参数或表单提交，被服务器不经处理直接拼接到响应 HTML 中返回。
  2. **存储型 (危害最大)**：恶意脚本被提交并存储到了服务器数据库（如博客评论区），所有访问该页面的正常用户都会被攻击。
  3. **DOM 型**：整个攻击过程纯在客户端执行，由 JS 误用 `innerHTML` 或 `eval` 直接从 URL (`location.search`) 提取参数注入 DOM 引起。
- **核心防护方案**：
  - **HTML 转义 (Escape)**：将所有用户输入的特殊字符进行实体编码（如 `<` 转为 `&lt;`，`>` 转为 `&gt;`）。
  - **设置 `HttpOnly`**：在服务器设置 Cookie 时指定 `HttpOnly` 属性，使客户端 JS 无法通过 `document.cookie` 读取该 Cookie，有效防范 Token 被窃。

### 4.2 跨站请求伪造 (CSRF - Cross-Site Request Forgery)

- **概念**：攻击者引诱受害者访问第三方恶意网站，该网站利用受害者在目标网站已登录的登录凭证（自动携带 Cookie），伪造受害者的身份向目标网站发送恶意请求（如转账、修改密码）。
- **核心防护方案**：
  - **Anti-CSRF Token 校验**：服务器要求客户端在除 Cookie 外的自定义 Header 或 POST 表单中，显式携带一个随机且一次性的 Token，因第三方网站无法跨域读取 Token，故无法伪造请求。
  - **SameSite Cookie 属性**：将敏感 Cookie 设置为 `SameSite=Lax` 或 `SameSite=Strict`，限制第三方网站跨站请求时自动携带 Cookie。

### 4.3 内容安全策略 (CSP - Content Security Policy)

- **概念**：通过配置 HTTP 响应头 `Content-Security-Policy`，告知浏览器哪些外部资源（JS、CSS、图片、iframe）是被允许加载和执行的。它可以从根本上阻断 XSS 脚本向外发包或执行 inline 脚本。
- **示例**：

  ```http
  Content-Security-Policy: default-src 'self'; script-src 'self' https://trustedscripts.com
  ```

### 4.4 点击劫持 (Clickjacking)

- **概念**：攻击者将目标网站嵌入透明的 `<iframe>` 中，诱导用户在不知情的情况下点击伪装页面上的按钮，实则触发目标网站的操作。
- **核心防护方案**：
  - 配置响应头 `X-Frame-Options: DENY`（禁止任何页面嵌入）或 `SAMEORIGIN`（仅允许同源嵌入）。
  - 在现代浏览器中，更推荐使用 CSP 指令：`Content-Security-Policy: frame-ancestors 'self'`。

---

## Cookie、会话与安全响应头

Cookie 除了存储会话标识，还受域、路径、生命周期和安全属性约束：

| 属性 | 作用 |
| :--- | :--- |
| `Domain` | 控制可接收该 Cookie 的主机域范围 |
| `Path` | 限制 Cookie 在哪些 URL 路径下携带 |
| `Expires` / `Max-Age` | 设置持久有效期；缺失时表示会话 Cookie |
| `Secure` | 仅通过 HTTPS 请求发送 |
| `HttpOnly` | 禁止 JavaScript 读取，降低会话令牌被脚本窃取的风险 |
| `SameSite=Strict/Lax/None` | 控制第三方上下文是否携带 Cookie；`None` 必须配合 `Secure` |

除业务安全策略外，可叠加以下浏览器侧防护：

- `Strict-Transport-Security`：强制后续访问使用 HTTPS，通常在生产域名和子域按部署范围谨慎配置。
- `X-Content-Type-Options: nosniff`：禁止部分资源类型嗅探。
- `Referrer-Policy`：限制跨站请求携带的来源信息。
- `Permissions-Policy`：限制摄像头、麦克风、地理位置等敏感能力。
- `frame-ancestors`：替代或补充 `X-Frame-Options` 控制嵌套能力。

> HTTP 页面加载 HTTPS 子资源或脚本仍可能触发混合内容策略。生产环境应统一使用 HTTPS，并在部署阶段通过内容检查、重定向或 CSP 报告发现旧的 `http://` 资源引用。

## 五、 同源策略与 CORS 跨域控制机制

### 5.1 同源策略 (Same-Origin Policy)

同源策略是浏览器最核心的安全基石。它规定：若两个 URL 的**协议 (Protocol)、域名 (Host) 和端口 (Port)** 任何一个不同，则这两个 URL 互为**跨域**。同源策略限制了跨域的 JS 脚本读取本地 DOM、Cookie 或是发起跨域的 XMLHTTPRequest/Fetch 请求。

### 5.2 CORS 跨域资源共享 (Cross-Origin Resource Sharing)

CORS 是 W3C 标准，它允许浏览器通过向服务器发送特定的 HTTP 头部，来安全地打破跨域限制。

#### 5.2.1 简单请求 vs 预检请求 (Preflight Request)

- **简单请求**：满足使用 `GET`/`POST`/`HEAD` 方法且只携带常规 Header（如 `Accept`/`Content-Type: text/plain`）的请求。浏览器会直接发起请求。
- **预检请求**：凡是不满足简单请求条件的请求（如 `Content-Type: application/json` 或使用了 `PUT`/`DELETE` 方法）。浏览器会**首先自动发送一个 `OPTIONS` 方法的预检请求**，向服务器询问是否允许该跨域操作。只有收到允许的响应后，才会发送真正的业务请求。

#### 5.2.2 CORS 常用响应头配置

```http
Access-Control-Allow-Origin: https://myreactapp.com      # 允许跨域的白名单来源
Access-Control-Allow-Methods: GET, POST, PUT, DELETE    # 允许的 HTTP 方法
Access-Control-Allow-Headers: Content-Type, Authorization # 允许的自定义 Header
Access-Control-Allow-Credentials: true                  # 是否允许跨域携带 Cookie
```

### 5.3 常见跨域解决方案

1. **Proxy 反向代理 (开发环境首选)**：
   - **原理**：同源策略是浏览器的限制，服务器与服务器之间不存在跨域限制。
   - **实施**：通过配置 Webpack Dev Server / Vite 的 proxy，或者在生产环境使用 Nginx 反向代理，将客户端的跨域请求代发给真实的后端服务器，使浏览器认为是在同源下通信。
2. **JSONP (淘汰边缘)**：
   - **原理**：利用 `<script>` 标签不受跨域限制的漏洞，通过动态创建 script 并接收一个回调函数来获取数据。由于**仅支持 GET 请求**且存在安全隐患，现代开发已不再推荐使用。

---

## 六、 现代 Web 通信与请求全链路

### 6.1 从输入 URL 到页面展示的完整链路

1. **URL 解析与缓存检查**：检查浏览器强缓存，命中则直接返回本地资源。
2. **DNS 域名解析**：依次查询浏览器缓存、系统 hosts、本地 DNS 与根/权威 DNS，获取服务器 IP。
3. **建立连接**：TCP 三次握手（HTTP/1.1 与 HTTP/2）或 QUIC 握手（HTTP/3），随后完成 TLS 加密握手。
4. **发送与接收 HTTP 报文**：服务器处理请求并返回状态码与响应体。
5. **浏览器解析与渲染**：构建 DOM 与 CSSOM，执行 JS，经历 Layout、Paint 与 GPU 合成输出像素。

### 6.2 现代实时通信方案对比

| 通信方式 | 传输方向 | 底层协议 | 典型适用场景 |
| :--- | :--- | :--- | :--- |
| **Fetch / XHR** | 单向请求-响应 | HTTP | 常规 REST / GraphQL 接口调用 |
| **SSE (Server-Sent Events)** | 服务端单向推送到客户端 | HTTP 长连接（`text/event-stream`） | AI 流式输出打字机效果、行情/通知推送 |
| **WebSocket** | 全双工双向实时通信 | `ws://` / `wss://`（基于 TCP） | 在线协同编辑、即时聊天、多人游戏 |

---

## 七、 核心自检与常见误区

### 7.1 核心自检清单

- [ ] 能够对比 HTTP/1.1、HTTP/2（多路复用、HPACK）与 HTTP/3（QUIC 解决传输层队头阻塞）的核心差异。
- [ ] 能够讲清 HTTPS 如何结合非对称加密、对称加密与 CA 证书保证传输安全。
- [ ] 能够结合 `Cache-Control` 与 `ETag` 设计前后端缓存策略（HTML 协商缓存 + 带 Hash 静态资源长期强缓存）。
- [ ] 能够准确区分 XSS 与 CSRF 的攻击路径与对应的防护手段（转义、`HttpOnly`、`SameSite`、CSP）。
- [ ] 能够判断一个跨域请求是否会触发 `OPTIONS` 预检请求，并配置正确的 CORS 响应头。

### 7.2 常见误区与方案

| 误区 | 错误做法导致的灾难 | 正确做法 |
| :--- | :--- | :--- |
| 对 `index.html` 设置超长强缓存 | 前端发版后，用户长时间无法获取新版入口文件与 JS Hash 引用。 | `index.html` 使用 `Cache-Control: no-cache`（协商缓存），静态资源使用 `max-age=31536000, immutable`。 |
| 跨域携带 Cookie 时通配 Origin | 设置 `Access-Control-Allow-Origin: *` 且 `Allow-Credentials: true`，浏览器直接拒绝响应。 | 携带凭证时，`Access-Control-Allow-Origin` 必须指定明确的来源域名。 |
| 用 `localStorage` 存敏感令牌却忽视 XSS | 一旦页面存在 XSS 漏洞，攻击脚本可直接读取并窃取令牌。 | 敏感会话令牌优先存于 `HttpOnly; Secure; SameSite=Lax` Cookie，并配合严格 CSP。 |
