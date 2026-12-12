---
title: Java gRPC 与 Protobuf 实战
hide_title: true
sidebar_label: gRPC 与 Protobuf
sidebar_position: 11
---

## Java gRPC 与 Protobuf 实战

gRPC 基于 HTTP/2 和 Protobuf，适合跨语言、低延迟、强类型的内部 RPC。生产使用应同时设计协议兼容、超时、取消、重试、负载均衡、TLS 和可观测性。

---

## 一、协议与调用模式

```protobuf
syntax = "proto3";

package order.v1;
option java_multiple_files = true;
option java_package = "com.example.order.grpc";

service OrderService {
  rpc GetOrder(GetOrderRequest) returns (Order);
  rpc WatchOrders(WatchRequest) returns (stream Order);
  rpc UploadOrders(stream Order) returns (UploadSummary);
  rpc Chat(stream OrderRequest) returns (stream Order);
}

message GetOrderRequest {
  string order_id = 1;
}

message Order {
  string order_id = 1;
  string status = 2;
  int64 total_cents = 3;
}

message WatchRequest {
  string customer_id = 1;
}

message UploadSummary {
  int64 accepted = 1;
  int64 rejected = 2;
}

message OrderRequest {
  string order_id = 1;
}
```

四种模式：

- Unary: 一请求一响应。
- Server streaming: 一请求多响应。
- Client streaming: 多请求一响应。
- Bidirectional streaming: 双向流。

---

## 二、Maven 构建

```xml
<dependencies>
    <dependency>
        <groupId>io.grpc</groupId>
        <artifactId>grpc-netty-shaded</artifactId>
        <version>1.68.0</version>
    </dependency>
    <dependency>
        <groupId>io.grpc</groupId>
        <artifactId>grpc-protobuf</artifactId>
        <version>1.68.0</version>
    </dependency>
    <dependency>
        <groupId>io.grpc</groupId>
        <artifactId>grpc-stub</artifactId>
        <version>1.68.0</version>
    </dependency>
</dependencies>
```

使用 Maven 或 Gradle protobuf 插件生成 Java 消息和 Stub。生成代码应提交到构建输出而不是依赖手写修改。

---

## 三、服务端实现

同步服务示例：

```java
@GrpcService
public class OrderGrpcService
    extends OrderServiceGrpc.OrderServiceImplBase {

    private final OrderService orderService;

    public OrderGrpcService(OrderService orderService) {
        this.orderService = orderService;
    }

    @Override
    public void getOrder(
        GetOrderRequest request,
        StreamObserver<Order> responseObserver
    ) {
        try {
            com.example.order.model.Order order =
                orderService.findById(request.getOrderId());

            responseObserver.onNext(toGrpc(order));
            responseObserver.onCompleted();
        } catch (OrderNotFoundException exception) {
            responseObserver.onError(
                Status.NOT_FOUND
                    .withDescription("order not found")
                    .withCause(exception)
                    .asRuntimeException()
            );
        }
    }
}
```

服务端应在取消、超时和流关闭时停止工作：

```java
Context context = Context.current();
if (context.isCancelled()) {
    return;
}
```

不要在 RPC 线程中执行长时间同步阻塞 I/O。

---

## 四、客户端调用

```java
ManagedChannel channel = ManagedChannelBuilder
    .forAddress("order.example.com", 443)
    .useTransportSecurity()
    .build();

OrderServiceGrpc.OrderServiceBlockingStub stub =
    OrderServiceGrpc.newBlockingStub(channel)
        .withDeadlineAfter(2, TimeUnit.SECONDS);

GetOrderRequest request = GetOrderRequest.newBuilder()
    .setOrderId("order-123")
    .build();

try {
    Order order = stub.getOrder(request);
} catch (StatusRuntimeException exception) {
    if (exception.getStatus().getCode() == Status.Code.NOT_FOUND) {
        // 处理业务不存在
    }
    throw exception;
} finally {
    channel.shutdown();
}
```

生产 Channel 应复用，不应每次请求创建；客户端应配置保持活动、重连、服务发现和负载均衡。

---

## 五、流式调用

服务端流示例：

```java
@Override
public void watchOrders(
    WatchRequest request,
    StreamObserver<Order> responseObserver
) {
    watchManager.subscribe(
        request.getCustomerId(),
        order -> responseObserver.onNext(toGrpc(order)),
        () -> responseObserver.onCompleted()
    );
}
```

流式调用需要处理：

- 背压和客户端消费速度。
- 流关闭与资源注销。
- 服务端取消和超时。
- 重连后的断点或游标。
- 每条消息的幂等键。

---

## 六、拦截器与元数据

```java
ServerInterceptor interceptor = (call, headers, next) -> {
    String traceId = headers.get(
        Metadata.Key.of("trace-id", Metadata.ASCII_STRING_MARSHALLER)
    );
    return Contexts.interceptCall(
        Context.current().withValue(TRACE_ID, traceId),
        call,
        headers,
        next
    );
};
```

拦截器适合：

- 身份认证和租户校验。
- Deadline 和取消日志。
- Trace context 和指标。
- 限流与审计。
- 重复请求幂等信息。

不要把敏感令牌写入明文日志或普通错误响应。

---

## 七、重试与 Deadline

只对幂等、明确重试安全的 RPC 重试。

```text
客户端总预算: 3s
第 1 次调用: 1s
第 2 次调用: 1s
最多重试一次
```

重试配置应考虑：

- `UNAVAILABLE`、短时 `DEADLINE_EXCEEDED`。
- 不重试参数错误、权限错误和资源已存在。
- 使用最大重试次数和总 Deadline。
- 配合幂等键和下游幂等能力。
- 不为非幂等扣款或下单无限重试。

---

## 八、错误处理与协议兼容

使用稳定 gRPC Status：

| 状态 | 场景 |
|:---|:---|
| `INVALID_ARGUMENT` | 参数无效 |
| `NOT_FOUND` | 资源不存在 |
| `ALREADY_EXISTS` | 唯一冲突 |
| `PERMISSION_DENIED` | 已认证但无权限 |
| `UNAUTHENTICATED` | 身份无效或缺失 |
| `RESOURCE_EXHAUSTED` | 限流或配额 |
| `UNAVAILABLE` | 下游或实例不可用 |
| `DEADLINE_EXCEEDED` | 超时 |

Protobuf 向后兼容：

- 不修改已有字段编号。
- 新字段使用新编号。
- 不将标量字段改成不兼容类型。
- 不删除字段而不给出弃用策略。
- 使用 `reserved` 保留已删除编号。
- 优先新增字段而不是改变现有语义。

---

## 九、生产检查

- Channel 和 Stub 生命周期受控。
- TLS、证书轮换和主机名校验。
- Deadline、重试和总超时预算。
- 流取消和资源清理。
- 拦截器指标、日志和 trace 透传。
- 负载均衡和健康检查。
- 协议兼容测试和跨语言交叉验证。
