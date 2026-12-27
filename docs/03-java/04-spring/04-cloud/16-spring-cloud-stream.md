---
title: Spring Cloud Stream 事件驱动开发
hide_title: true
sidebar_label: Spring Cloud Stream
sidebar_position: 16
---

# Spring Cloud Stream 事件驱动开发

Spring Cloud Stream 在 Kafka、RabbitMQ 等 Broker 上抽象 Binder、Producer、Consumer 和消息函数，降低应用对具体 Broker API 的依赖。

## 核心模型

```mermaid
flowchart LR
    Application[业务应用] --> Function[Function / Supplier / Consumer]
    Function --> Binder[Stream Binder]
    Binder --> Kafka[Kafka]
    Binder --> Rabbit[RabbitMQ]
```

应用仍需理解分区、确认、重试、死信和消费语义，Binder 不会自动保证业务一致性。

## Supplier 与 Consumer

```java
@Bean
public Function<OrderEvent, NotificationEvent> orderToNotification() {
    return event -> new NotificationEvent(
        event.orderId(),
        "ORDER_CREATED"
    );
}
```

配置示例：

```yaml
spring:
  cloud:
    stream:
      bindings:
        orderToNotification-in-0:
          destination: order-events
          group: notification-service
        orderToNotification-out-0:
          destination: notification-events
```

函数模式适合无状态转换和消息处理；复杂编排应使用 Saga、状态机或应用级流程引擎。

## 分区与顺序

- Kafka 分区内可保持顺序，跨分区不能保证全局顺序。
- RabbitMQ 队列通常按投递顺序处理，但并发消费会打乱完成顺序。
- 使用稳定业务 key 设置分区。
- 不应把不同聚合根强行放入同一分区来换取全局顺序。

## 重试与死信

瞬时错误可在 Binder 内重试；不可重试错误应进入死信或告警。

```yaml
spring:
  cloud:
    stream:
      bindings:
        orderEvents-in-0:
          consumer:
            maxAttempts: 3
            backOffInitialInterval: 100
            backOffMaxInterval: 1000
            backOffMultiplier: 2
```

死信内容应保留：

- 原始消息。
- 失败原因。
- 重试次数。
- Trace Context。
- 修复和重放入口。

## 事务与可靠投递

```mermaid
flowchart LR
    TX[业务事务] --> Outbox[Outbox 表]
    Outbox --> Relay[消息转发器]
    Relay --> Broker[Broker]
    Broker --> Consumer[幂等消费者]
```

本地事务提交后再发送消息时应使用 Outbox。依赖消息中间件分布式事务只适合明确场景，不是默认方案。

## 运维检查

- 消费组和分区配置是否明确。
- 消息事件是否包含版本和唯一事件 ID。
- 消费者是否幂等。
- 死信和告警是否可人工处理。
- 消息堆积、处理延迟和重试量是否进入监控。
- Schema 变更是否向前或向后兼容。

## Kafka 完整案例

```java
@Bean
public Function<OrderEvent, OrderCreatedEvent> orderCreated() {
    return event -> new OrderCreatedEvent(
        event.eventId(),
        event.orderId(),
        event.amount()
    );
}
```

```yaml
spring:
  cloud:
    stream:
      bindings:
        orderCreated-in-0:
          destination: order-events
          group: inventory-service
        orderCreated-out-0:
          destination: inventory-events
      kafka:
        binder:
          brokers: kafka:9092
```

消费者应先记录幂等键，再执行外部副作用：

```java
@Bean
public Consumer<InventoryEvent> inventory() {
    return event -> {
        if (!processedEvents.tryInsert(event.eventId())) {
            return;
        }

        inventoryService.decrease(
            event.orderId(),
            event.sku(),
            event.quantity()
        );
    };
}
```

数据库去重记录应与业务状态原子提交，避免幂等记录成功而库存更新失败的分裂状态。

## RabbitMQ 完整案例

```java
@RabbitListener(queues = "notification.email")
public void consume(
    NotificationEvent event,
    Channel channel,
    @Header(AmqpHeaders.DELIVERY_TAG) long deliveryTag
) throws IOException {
    if (!processedEvents.tryInsert(event.eventId())) {
        channel.basicAck(deliveryTag, false);
        return;
    }

    try {
        mailService.send(event);
        channel.basicAck(deliveryTag, false);
    } catch (TransientException exception) {
        channel.basicNack(deliveryTag, false, false);
    } catch (PermanentException exception) {
        deadLetterPublisher.publish(event, exception);
        channel.basicAck(deliveryTag, false);
    }
}
```
