---
title: Java 消息中间件：Kafka 与 RabbitMQ 实战
hide_title: true
sidebar_label: Kafka 与 RabbitMQ 实战
sidebar_position: 11
---

## Java 消息中间件：Kafka 与 RabbitMQ 实战

消息系统解决异步解耦、削峰填谷和多消费者事件分发，但不会自动解决重复消费、顺序、丢失和幂等问题。生产设计应先定义语义，再选择技术。

---

## 一、Kafka 与 RabbitMQ 对比

| 特性 | Kafka | RabbitMQ |
|:---|:---|:---|
| 模型 | 日志分区、消费者拉取 | 队列、Exchange 路由、消费者推送 |
| 顺序 | 分区内有序 | 队列内大致有序 |
| 重放 | 保留日志，可按偏移回放 | 通常消费后确认或丢弃 |
| 吞吐 | 高吞吐、批量追加日志 | 中高吞吐、灵活路由 |
| 适用 | 事件流、日志、数据管道 | 任务队列、复杂路由、短延迟 |

RocketMQ 还提供事务消息和更强的延时/重试能力。选择时应结合运维、容量、重复消费和数据回放需求。

---

## 二、消息可靠性模型

可靠性至少包含：

- 生产者确认或同步发送。
- Broker 持久化和副本策略。
- 消费者确认时机。
- 重试、死信和告警。
- 幂等消费和去重。
- 消息 key、顺序和分区约束。
- 审计和可观测性。

```mermaid
flowchart LR
    A[业务事务提交] --> B[发送业务消息]
    B --> C[Broker 存储]
    C --> D[消费者处理]
    D --> E{处理成功?}
    E -- 是 --> F[确认或提交偏移]
    E -- 否 --> G[重试队列]
    G --> H[死信队列或告警]
```

---

## 三、Spring Kafka

生产者：

```java
@Service
public class OrderEventPublisher {

    private final KafkaTemplate<String, OrderEvent> kafkaTemplate;

    public OrderEventPublisher(KafkaTemplate<String, OrderEvent> kafkaTemplate) {
        this.kafkaTemplate = kafkaTemplate;
    }

    public CompletableFuture<SendResult<String, OrderEvent>> publish(OrderEvent event) {
        return kafkaTemplate.send("order-events", event.orderId(), event)
            .toCompletableFuture();
    }
}
```

消费者：

```java
@KafkaListener(
    topics = "order-events",
    groupId = "inventory-service",
    concurrency = "3"
)
public void consume(
    @Payload OrderEvent event,
    @Header(KafkaHeaders.RECEIVED_KEY) String key,
    Acknowledgment acknowledgment
) {
    inventoryService.process(event);
    acknowledgment.acknowledge();
}
```

Kafka 配置应明确：

- `acks=all`
- 最小 ISR 副本数。
- 重试和幂等生产者。
- 手动提交或事务偏移策略。
- 分区 key 和消费者并发。

---

## 四、Spring RabbitMQ

生产者：

```java
@Service
public class NotificationPublisher {

    private final RabbitTemplate rabbitTemplate;

    public NotificationPublisher(RabbitTemplate rabbitTemplate) {
        this.rabbitTemplate = rabbitTemplate;
    }

    public void publish(String routingKey, NotificationEvent event) {
        rabbitTemplate.convertAndSend(
            "notification.exchange",
            routingKey,
            event
        );
    }
}
```

消费者：

```java
@RabbitListener(queues = "notification.email")
public void consume(
    NotificationEvent event,
    Channel channel,
    @Header(AmqpHeaders.DELIVERY_TAG) long deliveryTag
) throws IOException {
    if (notificationService.process(event)) {
        channel.basicAck(deliveryTag, false);
    } else {
        channel.basicNack(deliveryTag, false, false);
    }
}
```

RabbitMQ 应配置：

- `publisher confirms`
- durable queue、exchange 和持久消息。
- TTL、重试和 dead-letter exchange。
- prefetch 上限。
- 手动确认或自动确认的明确语义。

---

## 五、幂等与重复消费

消费者必须假设消息至少送达一次。

```java
public void process(Event event) {
    String key = event.eventId();

    if (!processedEventRepository.tryInsert(key)) {
        return;
    }

    accountService.apply(event);
}
```

幂等键应覆盖：

- 业务唯一事件 ID。
- 订单状态或版本号。
- 数据库唯一约束。
- 账户余额或库存的原子更新。
- 外部系统幂等请求键。

分布式事务仍应优先使用本地事务、Outbox、Inbox 或 Saga，而不是把事务边界直接跨 Broker 和数据库。

---

## 六、重试与死信

重试策略应区分：

- 可重试瞬时错误：网络、限流、短暂依赖不可用。
- 不可重试数据错误：格式、状态、权限、校验失败。
- 单条消息阻塞：超时、重复异常或 poison message。

建议：

- 指数退避或延时队列。
- 最大重试次数。
- 死信队列和告警。
- 可人工修复和重放。
- 重放前校验幂等和业务状态。

---

## 七、故障排查

```bash
# Kafka 消费组
bin/kafka-consumer-groups.sh --bootstrap-server kafka:9092 --describe --group inventory-service

# RabbitMQ 队列状态
rabbitmqctl list_queues name messages consumers

# RabbitMQ 连接和通道
rabbitmqctl list_connections
rabbitmqctl list_channels
```

常见问题：

- 消费延迟：分区不足、并发不足或下游慢。
- 重复消费：提交时机、崩溃窗口或幂等缺失。
- 顺序错乱：多个分区、并发线程或重试跳队。
- 消息堆积：生产突增、死锁或消费者异常。
- 数据丢失：未确认、客户端关闭或复制策略不足。
