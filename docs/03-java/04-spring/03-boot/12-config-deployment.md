---
title: Spring Boot 配置、容器化与生产部署
hide_title: true
sidebar_label: 配置与生产部署
sidebar_position: 12
---

## Spring Boot 配置、容器化与生产部署

生产部署重点不是把应用打成 Jar，而是确保配置来源、密钥、健康状态、流量切换与进程退出都可控制。

相关：[Fat Jar](04-springboot-fatjar.md)、[测试体系](11-testing-practice.md)、[Actuator 可观测性](10-actuator-observability.md)。

---

## 一、配置优先级

Spring Boot 从不同来源读取配置，通常遵循：命令行参数、环境变量、外部配置文件、打包配置文件、默认值。

常见方式：

```yaml
spring:
  config:
    import: optional:file:/opt/app/config/application-secrets.yml
  profiles:
    active: ${ACTIVE_PROFILE:prod}
```

环境变量会执行宽松绑定，例如：

```text
SPRING_DATASOURCE_URL
spring.datasource.url
```

生产密钥不写入镜像、Git 仓库或通用日志。使用平台 Secret、Kubernetes Secret 或外部配置中心，并限制读取权限。

---

## 二、Profile 与分组

```yaml
# application.yml
spring:
  profiles:
    group:
      prod:
        - mysql
        - redis
        - monitoring
```

目录约定：

```text
application.yml
application-mysql.yml
application-redis.yml
application-prod.yml
```

启动时：

```shell
java -jar app.jar --spring.profiles.active=prod,mysql
```

不要用 Profile 做复杂业务分支。只隔离环境基础设施配置，业务功能开关使用明确业务配置。

---

## 三、容器镜像

推荐分层构建，基础镜像固定供应链来源。

```dockerfile
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY target/app.jar app.jar

ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75"
EXPOSE 8080

ENTRYPOINT ["java","-jar","/app/app.jar"]
```

容器内应：

- 使用非 root 用户。
- 只复制运行所需文件。
- 固定基础镜像版本或摘要。
- 配置 CPU、内存限制与 JVM 堆关系。
- 不把密钥放进 `ENV` 或镜像层。

---

## 四、健康探针与优雅停机

```yaml
management:
  endpoint:
    health:
      probes:
        enabled: true

server:
  shutdown: graceful

spring:
  lifecycle:
    timeout-per-shutdown-phase: 20s
```

应用收到终止信号后：

1. 停止接收新请求。
2. 等待存量请求完成。
3. 停止消息监听与调度任务。
4. 关闭线程池、连接池和外部客户端。
5. 在超时后强制退出。

线程池关闭应在容器停机前完成，否则请求可能被提前中断。

---

## 五、原生镜像与 JVM 镜像

JVM 镜像适合多数常规服务：启动快、生态兼容性好、故障排查工具成熟。

原生镜像适合冷启动敏感场景，但需验证：

- 动态代理和反射配置。
- JNI 与第三方原生库。
- 运行时字节码生成。
- AOT 初始化副作用。
- 性能基准与 Debug 能力。

不要在生产上线前只依赖构建成功的原生镜像验证，必须跑完整集成测试。

---

## 六、发布检查清单

- 配置覆盖来源明确，无意外环境变量。
- 密钥读取权限最小化。
- 数据库迁移可回滚或前向兼容。
- 健康探针不依赖高成本检查。
- JVM 内存、容器内存和线程池协调。
- 日志脱敏并包含 trace ID。
- 镜像、构建参数和提交可追踪。
- 发布后观察错误率、延迟、饱和度和队列积压。
