---
sidebar_position: 16
---

# Swift 安全、密钥与隐私工程

安全来自密钥生命周期、数据边界、权限、审计和最小化收集，而不是单一加密函数。

## 1. 密钥存储

iOS/macOS 应优先使用 Keychain 存储令牌、证书和私钥：

```swift
let query: [String: Any] = [
    kSecClass as String: kSecClassGenericPassword,
    kSecAttrAccount as String: "api-token",
    kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly,
    kSecValueData as String: Data("redacted".utf8)
]

SecItemAdd(query as CFDictionary, nil)
```

不要把密钥放进源码、Git、UserDefaults、未加密 plist、日志、崩溃报告或普通缓存。

长期私钥应评估 Secure Enclave 能力。所有设备不一定支持硬件密钥保护。

## 2. CryptoKit

```swift
import CryptoKit

let key = SymmetricKey(size: .bits256)
let sealed = try AES.GCM.seal(Data("hello".utf8), using: key)
let restored = try AES.GCM.open(sealed, using: key)
```

密钥应来自 Keychain、Secure Enclave 或受控密钥派生流程，不应写入源码。

哈希不能替代密码存储；密码应使用服务器受控的盐、慢哈希和速率限制。

## 3. 网络安全

- 使用 HTTPS。
- 校验证书和域名。
- 生产环境不要禁用证书校验。
- 配置超时和受控重试。
- 日志脱敏 Authorization 头。
- 持久化令牌时最小化保存范围。

证书 Pinning 可提高中间人攻击成本，但会增加证书轮换成本，应使用受控发布流程。

## 4. 认证与会话

- 短期 access token。
- 受控 refresh token。
- 服务器撤销能力。
- 登出清除本地敏感状态。
- 后台恢复时校验会话有效性。

客户端不是权限边界：金额、角色和资源所有权必须在服务器再次校验。

## 5. 隐私与数据最小化

数据分类：

- 必需业务数据。
- 可选诊断数据。
- 用户可见数据。
- 高风险身份与支付数据。

每项收集应明确目的、保留期限、共享范围、撤回方式和删除能力。

## 6. 输入与输出安全

- 校验长度、类型、格式和范围。
- 防止路径穿越和文件覆盖。
- SQL 使用参数化语句。
- HTML、日志和 URL 输出做上下文转义。
- 沙盒与用户授权控制文件访问。

## 7. 发布隐私清单

发布前检查：

- Privacy Manifest。
- 第三方 SDK 收集能力。
- 权限请求文案。
- Analytics 和 Tracking 开关。
- 隐私政策和数据删除入口。

## 完成标准

- 令牌存储与清除可重复演练。
- 加密密钥来源和生命周期明确。
- 网络日志不含敏感头和内容。
- 权限与隐私清单一致。
- 服务器再次校验所有业务权限。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
