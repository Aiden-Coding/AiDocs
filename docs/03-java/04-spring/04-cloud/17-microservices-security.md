---
title: 微服务全链路安全架构
hide_title: true
sidebar_label: 微服务安全与令牌传递
sidebar_position: 17
---

# 微服务全链路安全架构

微服务安全包括用户认证、API 授权、服务间身份、密钥管理和网关边界。不能只在网关校验 JWT，然后让内网服务信任任意请求。

## 安全边界

```mermaid
flowchart LR
    User[用户] --> Gateway[Gateway]
    Gateway --> Auth[OIDC / OAuth2]
    Gateway --> ServiceA[用户令牌资源服务]
    ServiceA --> ServiceB[服务间 mTLS / token]
    ServiceA --> Secret[密钥管理]
```

## 网关职责

Gateway 可统一处理：

- JWT 验签和 `exp`、`iss`、`aud` 校验。
- 登录重定向或 Bearer Token 校验。
- CORS、限流、请求大小和安全 Header。
- 令牌过期响应和审计日志。
- 路由级权限、租户和灰度标识。

业务微服务应作为资源服务器继续校验请求，而不是只相信 Gateway 传入的 Header。

## OAuth2 与 OIDC

- Authorization Server 签发和轮换令牌。
- Resource Server 校验 Access Token。
- 客户端使用授权码和 PKCE。
- 用户角色、租户和资源权限映射到 Authority。
- Refresh Token 只保存于受控客户端。
- 短期 Access Token 与集中撤销策略配合。

不要把客户端密钥或用户凭证写入前端、日志、镜像或 Git。

## 服务间调用

常用方案：

- 用户令牌透传：适合保留用户身份，但需限制下游权限。
- 交换令牌：Auth Server 对用户令牌换取受限 audience。
- mTLS：用于服务身份和传输认证，配合细粒度授权。
- 机密凭据：适合系统任务，但应短期、最小权限和可轮换。

选择方案时应明确：

- 用户身份和服务身份分别是谁。
- 下游能执行什么操作。
- 租户和资源是否隔离。
- Token 是否可撤销、可审计和可观察。

## 内部 Header 防伪

网关和代理不应无条件信任外部传入的 `X-User-ID`、租户或角色 Header。

```text
外部请求
  -> 网关清除身份 Header
  -> 网关校验令牌
  -> 网关写入受信身份 Header
  -> 内部服务校验签名或 mTLS
```

最安全方式是通过签名、mTLS 或服务身份令牌传递调用者身份。

## 密钥与密文

- 私钥和数据库密码使用 Secret Manager 或 Vault。
- 启动时注入只读密钥。
- 实施密钥轮换和版本恢复演练。
- 日志、链路和异常中脱敏 Token。
- 定期检查配置仓库历史、镜像层和构建日志。

## 微服务安全检查

- `/actuator` 是否只暴露安全端点。
- CORS 是否限制来源和方法。
- CSRF 是否针对浏览器 Cookie 正确启用。
- 公开接口是否避免越权和枚举。
- 下游服务是否可绕过网关直接访问。
- 内部调用是否具备身份、授权和审计。

## OAuth2 Resource Server 案例

```java
@Configuration
@EnableMethodSecurity
public class ResourceServerConfiguration {

    @Bean
    SecurityFilterChain securityFilterChain(
        HttpSecurity http,
        JwtDecoder jwtDecoder
    ) throws Exception {
        http.csrf(csrf -> csrf.disable())
            .authorizeHttpRequests(authorize -> authorize
                .requestMatchers("/actuator/health").permitAll()
                .requestMatchers("/admin/**").hasRole("ADMIN")
                .anyRequest().authenticated()
            )
            .oauth2ResourceServer(oauth2 -> oauth2
                .jwt(jwt -> jwt.jwtAuthenticationConverter(
                    jwtAuthenticationConverter()
                ))
            );
        return http.build();
    }

    @Bean
    JwtAuthenticationConverter jwtAuthenticationConverter() {
        var converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(
            jwt -> jwt.getClaimAsStringList("roles").stream()
                .map(role -> new SimpleGrantedAuthority("ROLE_" + role))
                .collect(Collectors.toList())
        );
        return converter;
    }
}
```

方法级权限应与请求级规则共同使用：

```java
@PreAuthorize("hasRole('ADMIN') or #tenantId == authentication.name")
public Order updateOrder(String tenantId, OrderCommand command) {
    return orderService.update(tenantId, command);
}
```

## Gateway 鉴权案例

```yaml
spring:
  cloud:
    gateway:
      routes:
        - id: order-service
          uri: lb://order-service
          predicates:
            - Path=/api/orders/**
          filters:
            - RemoveRequestHeader=X-User-Id
            - StripPrefix=1
            - TokenRelay
```

Gateway 中不要无条件透传外部 `X-User-Id`。身份 Header 应由网关校验令牌后重新写入，或者由 mTLS 和签名进行端到端验证。
