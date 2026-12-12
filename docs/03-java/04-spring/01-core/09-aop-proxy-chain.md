---
title: Spring AOP 代理选择与切面链路深度解析
hide_title: true
sidebar_label: AOP 代理与执行链路
sidebar_position: 9
---

## Spring AOP 代理选择与切面链路深度解析

Spring AOP 的底层实现是动态代理。理解代理对象的生成策略（JDK vs CGLIB）以及多切面叠加时的拦截器链（Interceptor Chain）执行模型，是掌握 Spring 高级特性的必经之路。

---

## 一、 代理策略的选择：JDK 还是 CGLIB？

Spring 在 `DefaultAopProxyFactory` 中决定为某个 Bean 创建哪种代理。

### 1. 核心判断逻辑

Spring 默认遵循以下优先级进行代理选择：

1. **强制性强制 CGLIB**：如果设置了 `proxy-target-class="true"`（或 Spring Boot 2.x+ 默认 `spring.aop.proxy-target-class=true`），则统一使用 CGLIB。
2. **JDK 动态代理**：如果目标类实现了**至少一个接口**，且未开启强制 CGLIB，则使用 JDK 动态代理。
3. **CGLIB 代理**：如果目标类**没有实现任何接口**，则使用 CGLIB。

现代 Spring 应用中还要区分代理类型和代理目标的限制：

- JDK 动态代理只暴露接口方法，使用接口类型注入时更不容易依赖实现类方法。
- CGLIB 代理生成目标类子类，代理通常要求类和被增强方法不是 `final`，构造器仍会被 Spring 创建正常实例后增强。
- 强制使用 CGLIB 能得到一致的代理类型，但代理类内部不应依赖非公开构造或被反射框架特殊处理。
- `@Configuration(proxyBeanMethods=true)` 依赖代理解决配置类 Bean 调用的一致性，与业务 `@Transactional` 或 `@Async` 的代理机制是相邻概念，但目标和作用范围不同。

### 2. 对比与优劣

$$
\begin{array}{|l|l|l|}
\hline
\textbf{维度} & \textbf{JDK 动态代理} & \textbf{CGLIB 代理} \\
\hline
\text{实现原理} & \text{Java 反射机制 (Proxy/InvocationHandler)} & \text{ASM 字节码转换生成子类} \\
\hline
\text{限制} & \text{目标类必须实现接口} & \text{目标类及方法不能被 final 修饰} \\
\hline
\text{性能 (创建)} & \text{较快} & \text{较慢 (涉及字节码生成)} \\
\hline
\text{性能 (运行)} & \text{较慢 (拦截时多一跳反射)} & \text{较快 (直接方法调用)} \\
\hline
\end{array}
$$

---

## 二、 AOP 拦截器链的执行模型

当一个方法被多个切面（`@Around`, `@Before`, `@After` 等）增强时，Spring 将其封装为一条**拦截器链（Interceptor Chain）**。

### 1. 责任链设计模式

Spring 将所有的 Advice（通知）通过对应的适配器转化为 `MethodInterceptor`，并存储在 `Advised` 容器中。

```mermaid
sequenceDiagram
    participant Proxy as CGLIB/JDK Proxy
    participant Chain as ReflectiveMethodInvocation
    participant Interceptor1 as Aspect1 (Before)
    participant Interceptor2 as Aspect2 (Around)
    participant Target as Target Method

    Proxy->>Chain: proceed()
    Chain->>Interceptor1: invoke()
    Interceptor1-->>Chain: proceed()
    Chain->>Interceptor2: invoke()
    Interceptor2->>Target: invoke target
    Target-->>Interceptor2: return result
    Interceptor2-->>Chain: return result
    Chain-->>Interceptor1: return result
    Interceptor1-->>Proxy: finish
```

### 2. 递归调用：`ReflectiveMethodInvocation.proceed()`

核心源码模型简化如下：

```java
public Object proceed() throws Throwable {
    // 1. 如果执行到了链的末尾，直接执行目标方法（Base Case）
    if (this.currentInterceptorIndex == this.interceptorsAndDynamicMethodMatchers.size() - 1) {
        return invokeJoinpoint();
    }

    // 2. 获取下一个拦截器
    Object interceptorOrInterceptionAdvice = this.interceptorsAndDynamicMethodMatchers.get(++this.currentInterceptorIndex);
    
    // 3. 递归调用直到 Base Case 触发
    return ((MethodInterceptor) interceptorOrInterceptionAdvice).invoke(this);
}
```

---

## 三、 AOP 避坑：内部调用失效

这是最经典的问题：在 `ServiceA` 的 `methodA`（无事务/无 AOP）中直接调用 `this.methodB`（有事务/有 AOP），则 `methodB` 的增强会失效。

### 1. 原理解析

`this` 指向的是原始的目标对象实例，而不是 Spring 容器创建的容器代理对象。只有通过代理对象发起的调用才会经过 `intercept()` 逻辑。

### 2. 技术解决方案：露出代理（Expose Proxy）

1. **开启配置**：

    ```java
    @EnableAspectJAutoProxy(exposeProxy = true)
    ```

2. **手动获取代理**：

    ```java
    public void methodA() {
        // 利用 AopContext 获取当前线程绑定的代理对象执行
        ((ServiceA) AopContext.currentProxy()).methodB();
    }
    ```

    暴露代理只适用于确实需要绕过内部调用的局部场景；它建立了线程上下文耦合，也会让代理类型成为隐含依赖。优先考虑以下设计：

    1. 将需要增强的业务拆成独立 Spring Bean，由调用方注入专门的子服务。
    2. 把跨事务边界的调用放到上层编排方法中，让每次进入代理链的目标方法都是独立 Bean 方法。
    3. 若必须保留自调用，使用稳定的接口代理注入并只暴露当前代理需要的业务能力。
    4. 不要把增强逻辑封装在私有方法中；私有方法通常不会成为代理拦截入口。

    ### 3. 切面顺序与异常语义

    多个切面可通过 `@Order` 或实现 `Ordered` 指定执行顺序。数字越小越先进入外层：

    ```java
    @Aspect
    @Component
    @Order(10)
    public class AuditAspect {
        @Around("@annotation(Audit)")
        public Object audit(ProceedingJoinPoint joinPoint) throws Throwable {
            Object result = joinPoint.proceed();
            // 成功后记录审计
            return result;
        }
    }
    ```

    `@Before`、`@AfterReturning` 和 `@AfterThrowing` 是通知类别，不是独立事务边界。`@AfterReturning` 不会接管异常重写，只有 `@Around` 能决定是否继续调用、短路返回或转换异常。切面抛出异常时应明确其是否属于业务错误、可观测错误还是运维指标异常，避免日志切面反过来影响核心调用。

    ---

    ## 四、 代理生成与常见故障排查

    代理生成发生在 Bean 初始化后的后置处理阶段，常见原因和诊断方法如下：

    |现象|优先检查|处理方向|
    |:---|:---|:---|
    |注解增强无效|是否发生 `this.method()` 内部调用|拆分 Bean 或显式代理调用|
    |注入实现类失败|代理类型是否暴露接口而非实现类|按接口注入或确认代理策略|
    |切面顺序异常|多个切面是否实现了稳定的 `@Order`|通过统一约定指定优先级|
    |切面未切到私有/静态方法|目标是否为 Spring Bean 的公开实例方法|迁移增强点到公开业务方法|
    |代理相关循环依赖|是否在构造阶段调用增强方法或过早暴露 Bean|延迟到生命周期方法并检查三级缓存边界|

    排查时可用以下方式观察代理及切面链：

    - 检查注入对象是否为 JDK 代理或 CGLIB 子类。
    - 在切面入口记录切面顺序、目标类和方法签名。
    - 关闭或最小化切面组合，隔离具体通知导致的问题。
    - 使用测试直接验证代理类型、增强是否进入、异常是否传播。

    ```java
    @ExtendWith(SpringExtension.class)
    @ContextConfiguration(classes = TestConfig.class)
    class OrderServiceAopTest {

        @Autowired
        OrderService orderService;

        @Test
        void shouldUseProxyForPublicMethod() {
            assertThat(AopUtils.isAopProxy(orderService)).isTrue();
            assertThat(orderService.placeOrder(...)).isNotNull();
        }
    }
    ```

    测试只验证代理行为和可观察副作用，不绑定具体代理类；否则代理策略从 JDK 切换到 CGLIB 时测试会变脆。

    ---

    ## 五、 横向关联与验证清单

    - 代理与 Bean 初始化阶段的关系：[Spring Bean 生命周期](01-bean-lifecycle.md)。
    - 内部调用和三级缓存边界：[Spring 循环依赖深度进阶](10-circular-dependency-advanced.md)。
    - 事务代理、传播行为与失效场景：[Spring 声明式事务机制](05-transaction.md)。
    - 切面与异步代理组合时，确认线程上下文、异常传播和方法可见性都符合调用契约。

    实施检查：

    - 每个增强方法是否为公开实例方法且可由代理入口调用。
    - JDK 或 CGLIB 策略是否经过接口注入和实现类注入验证。
    - 多切面是否有稳定的 `@Order`。
    - 内部调用是否已拆分为独立 Bean，而不是隐藏依赖于 `AopContext`。
    - 切面异常是否不会改写核心业务语义或掩盖原始异常。

---

## 四、 总结

AOP 不仅仅是配置 `@Aspect`。深入理解 `BeanPostProcessor` 在初始化阶段如何钩入代理生成逻辑，以及 `proceed()` 的递归回溯模型，才能在处理复杂的嵌套事务和多维度日志切面时立于不败之地。
