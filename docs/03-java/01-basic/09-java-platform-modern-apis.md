---
title: Java 模块与现代平台 API
hide_title: true
sidebar_label: 模块与现代平台 API
sidebar_position: 8
---

## Java 模块与现代平台 API

现代 Java 平台包括 Java 模块、标准 HTTP 客户端、进程 API、外部函数与内存 API，以及结构化并发等演进能力。生产代码应优先使用受支持的标准 API，避免依赖内部模块。

---

## 一、Java Platform Module System

模块定义示例：

```java
// module-info.java
module com.example.app {
    requires java.net.http;
    requires java.sql;

    exports com.example.app.api;
    opens com.example.app.model;
}
```

常用指令：

- `requires`: 声明依赖模块。
- `exports`: 导出包给其他模块。
- `opens`: 允许反射访问包。
- `uses`: 声明服务消费。
- `provides ... with`: 声明服务实现。

模块化适合分层产品、插件平台和强封装。普通 Spring 应用可先保持 classpath，等构建、依赖和 AOT 需求明确后再模块化。

---

## 二、Java HttpClient

```java
HttpClient client = HttpClient.newBuilder()
    .connectTimeout(Duration.ofSeconds(3))
    .followRedirects(HttpClient.Redirect.NORMAL)
    .build();

HttpRequest request = HttpRequest.newBuilder()
    .uri(URI.create("https://api.example.com/users"))
    .timeout(Duration.ofSeconds(5))
    .header("Accept", "application/json")
    .GET()
    .build();

HttpResponse<String> response =
    client.send(request, HttpResponse.BodyHandlers.ofString());

if (response.statusCode() != 200) {
    throw new IllegalStateException("Unexpected status: " + response.statusCode());
}
```

异步调用：

```java
CompletableFuture<HttpResponse<String>> future =
    client.sendAsync(request, HttpResponse.BodyHandlers.ofString());
```

生产注意：

- 为 HTTP/2、代理、TLS 和连接池设置明确策略。
- 限制超时和重试次数。
- 非幂等请求不要无差别重试。
- 不输出 Authorization 或 Cookie。
- 使用连接池和限流控制，不为每个请求创建 HttpClient。

---

## 三、Process API

```java
ProcessHandle current = ProcessHandle.current();
System.out.println(current.pid());
System.out.println(current.info().command());

try (Stream<ProcessHandle> children = current.children()) {
    children.forEach(handle -> System.out.println(handle.pid()));
}
```

启动外部进程应避免字符串拼接：

```java
ProcessBuilder pb = new ProcessBuilder(
    "java", "-version"
);
pb.redirectErrorStream(true);
Process process = pb.start();
```

生产中执行外部命令应使用白名单、参数数组、超时、工作目录、资源限制和日志脱敏。

---

## 四、Foreign Function and Memory API

Java 22 后 Foreign Function and Memory API 可用于受控本地库交互：

```java
try (Arena arena = Arena.ofConfined()) {
    MemorySegment segment = arena.allocateFrom("Hello");
    // 使用 Linker 调用 native 函数
}
```

适用场景：

- 显著性能收益且无法直接使用 JNI。
- 受控版本的本地库。
- 明确的生命周期和线程约束。

生产应避免未验证的指针、任意本地库加载、跨线程 Segment 和绕过安全审计。

---

## 五、结构化并发演进

```java
try (var scope = new StructuredTaskScope.ShutdownOnFailure()) {
    var user = scope.fork(() -> userService.find(userId));
    var orders = scope.fork(() -> orderService.find(userId));

    scope.join();
    scope.throwIfFailed();

    return new UserProfile(user.get(), orders.get());
}
```

结构化并发帮助表达任务父子生命周期、并行异常和取消语义。虚拟线程适合阻塞 I/O，但线程数不是唯一指标，仍需限流、超时和连接池。

---

## 六、现代平台迁移原则

- 优先使用受支持的 LTS API。
- 不依赖 `sun.*` 和未导出的内部模块。
- 不通过反射绕过模块封装，除非框架明确支持。
- JAR 结构、自动模块名和签名必须在升级后重新验证。
- 原生接口和内部 API 必须做兼容性测试。
- 构建和运行时使用一致的 JDK 主版本。
