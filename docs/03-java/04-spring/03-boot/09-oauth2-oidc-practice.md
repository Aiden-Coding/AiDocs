---
title: Spring OAuth2 与 OIDC 实战
hide_title: true
sidebar_label: OAuth2 与 OIDC 实战
sidebar_position: 9
---

## Spring OAuth2 与 OIDC 实战

OAuth2 解决授权委托，OIDC 在 OAuth2 上增加身份信息和登录会话。Spring 应用应区分客户端应用、资源服务器和授权服务器，不要把密码、角色或业务权限放入不可控的自定义 Token。

相关：[Security 架构](07-spring-security-architecture.md)、[条件装配](08-springboot-conditional-autoconfig.md)、[微服务可观测性](../04-cloud/11-microservices-observability.md)。

---

## 一、三种角色

```mermaid
flowchart LR
    U[用户] --> C[OAuth2/OIDC 客户端]
    C --> AS[授权服务器]
    AS --> U
    AS --> C
    C --> RS[资源服务器]
```

角色：

- Resource Owner：用户或系统授权主体。
- Client：前端、后端或移动应用。
- Authorization Server：登录、同意、签发和撤销。
- Resource Server：校验访问令牌并执行授权。

常见流程：

- 浏览器或移动应用登录：Authorization Code + PKCE。
- 服务间调用：Client Credentials。
- 不再推荐：Password Grant。
- 不再推荐：Implicit Flow。

---

## 二、OIDC 登录客户端

```yaml
spring:
  security:
    oauth2:
      client:
        registration:
          internal:
            client-id: order-web
            client-secret: ${OAUTH2_CLIENT_SECRET}
            authorization-grant-type: authorization_code
            redirect-uri: "{baseUrl}/login/oauth2/code/{registrationId}"
            scope: openid,profile,email,orders.read
        provider:
          internal:
            issuer-uri: https://identity.example.com
```

```java
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    SecurityFilterChain security(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth
                .requestMatchers("/public/**").permitAll()
                .anyRequest().authenticated()
            )
            .oauth2Login(Customizer.withDefaults())
            .logout(logout -> logout.logoutSuccessUrl("/"));
        return http.build();
    }
}
```

OIDC 登录应配置：

- Issuer 和受信授权服务器。
- 状态、nonce 和 PKCE。
- HTTPS 和安全 Cookie。
- 用户映射和首次登录策略。
- 账号禁用、退出和会话撤销。

---

## 三、资源服务器

```yaml
spring:
  security:
    oauth2:
      resourceserver:
        jwt:
          issuer-uri: https://identity.example.com
```

```java
@Bean
SecurityFilterChain api(HttpSecurity http) throws Exception {
    http.securityMatcher("/api/**")
        .authorizeHttpRequests(auth -> auth
            .requestMatchers("/api/public/**").permitAll()
            .requestMatchers("/api/admin/**").hasAuthority("SCOPE_admin")
            .anyRequest().authenticated()
        )
        .oauth2ResourceServer(oauth2 ->
            oauth2.jwt(jwt -> jwt.jwtAuthenticationConverter(converter()))
        );
    return http.build();
}
```

资源服务器主要验证：

- 签名和算法。
- issuer 和 audience。
- exp、nbf 和 iat。
- scope 与自定义权限。
- 令牌撤销或短有效期。

不要只检查 Token 是否存在，要校验受众、发行者和要求权限。

---

## 四、自定义权限映射

```java
@Bean
JwtAuthenticationConverter converter() {
    JwtGrantedAuthoritiesConverter scopes =
        new JwtGrantedAuthoritiesConverter();
    scopes.setAuthorityPrefix("SCOPE_");

    JwtAuthenticationConverter converter =
        new JwtAuthenticationConverter();
    converter.setJwtGrantedAuthoritiesConverter(scopes);
    return converter;
}
```

企业 Token 通常使用：

- `scp` 或 `scope`: OAuth 范围。
- `roles` 或 `groups`: 应用角色。
- `azp` 或 `aud`: 客户端和受众。
- 自定义 `permissions`: 细粒度权限。

权限映射应保持稳定，并在网关和应用之间明确职责。

---

## 五、前后端场景

浏览器前端：

- 使用 Authorization Code + PKCE。
- 不把长周期 refresh token 暴露给不受信 JavaScript。
- BFF 模式可以用服务端代理和安全 Cookie。
- 配置 CSRF、SameSite、Secure 和域边界。

移动或桌面客户端：

- 使用系统浏览器，不嵌入不受控 WebView。
- 使用 PKCE 和短周期令牌。
- 安全存储刷新令牌。
- 检查重定向 URI 和应用身份。

---

## 六、生产检查

- 授权服务器和资源服务器时钟同步。
- JWKS 缓存、刷新和证书轮换。
- 短期访问令牌和受控刷新令牌。
- 撤销、退出和禁用账号联动。
- 日志脱敏，不记录完整 Token。
- 错误区分 401 未认证和 403 无权限。
- 方法级授权覆盖敏感操作。
- 多租户时按 tenant、audience 和 issuer 隔离。
