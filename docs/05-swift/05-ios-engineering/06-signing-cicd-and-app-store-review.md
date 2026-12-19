---
sidebar_position: 6
---

# 签名机制、CI/CD 与 App Store 提审

从开发机调试到 App Store 审核上线，签名、工程化自动化与合规检查是 iOS 交付中最容易踩坑的环节。本章梳理签名体系核心概念、常见工程化工具链以及提审避坑指南。

## 1. iOS 代码签名体系详解

iOS 要求设备上运行的每一份应用与动态库都必须经过合法签名。核心由四个元素组成：

| 概念 | 作用 | 开发/发布常见类型 |
| --- | --- | --- |
| Certificate（证书） | 由 Apple CA 签发，证明“你是谁”（绑定开发机私钥） | Apple Development、Apple Distribution |
| Identifier（App ID） | 应用的唯一标识（Bundle ID）及所开启的能力（Push、iCloud、App Groups） | Explicit App ID（支持完整 Capability）、Wildcard（通配） |
| Provisioning Profile（描述文件） | 将 **证书 + App ID + 允许安装的设备 UDID（非商店包）+ Entitlements** 打包签名 | Development、Ad Hoc、App Store、Enterprise |
| Entitlements（权限清单） | 声明应用实际请求的系统受保护能力 | 必须与 App ID 及 Profile 中授权的集合保持一致 |

### 常见签名报错快速定位

- **`No signing certificate found`**：钥匙串缺少对应证书的私钥（仅有 `.cer` 文件不够，需导出包含私钥的 `.p12`）。
- **`Provisioning profile doesn't include signing certificate`**：Profile 创建时未勾选当前电脑使用的证书，重新编辑生成并刷新。
- **`Provisioning profile doesn't include the xxx entitlement`**：Xcode 开启了某个 Capability（如 Associated Domains 或 Push Notifications），但 Developer 后台 App ID 未同步启用或 Profile 未重新下载。

## 2. 依赖管理与工程化工具链

### 2.1 包管理对比：SPM vs CocoaPods

| 维度 | Swift Package Manager（SPM） | CocoaPods |
| --- | --- | --- |
| 官方集成 | Xcode 原生集成，无需额外环境 | 依赖 Ruby / Bundler |
| 项目侵入性 | 低（不修改 `.xcodeproj` 主体结构） | 较高（生成 `.xcworkspace` 与 `Pods` 工程） |
| 二进制与复杂资源支持 | 现代版本支持 XCFramework，部分老 OC 生态略弱 | 生态极其成熟，支持复杂 `podspec` 脚本 |
| 选型建议 | 新项目与纯 Swift 库**首选** | 存量老工程、强依赖 OC Podspec 生态时保留 |

### 2.2 工程生成与多环境配置

- **XcodeGen / Tuist**：通过 YAML 或 Swift DSL 声明工程结构并动态生成 `.xcodeproj` / `.xcworkspace`，从根本上消除多人协作时的 `project.pbxproj` Git 冲突。
- **`.xcconfig` 多环境隔离**：将 Debug、Staging、Release 的 `API_BASE_URL`、Bundle ID、App Name、签名方式等拆分为独立的 `.xcconfig` 文件，避免将环境配置硬编码在业务代码或频繁修改 Build Settings。

### 2.3 CI/CD 流水线（fastlane / Xcode Cloud）

典型的自动化发布流水线包含：

1. 环境检查与依赖恢复（SPM / CocoaPods 缓存）。
2. 代码规范与测试门禁（`SwiftLint`、`xcodebuild test` / Swift Testing）。
3. 证书同步（`fastlane match` 将加密证书与 Profile 托管在独立私有 Git 仓库）。
4. 打包归档与导出 IPA（`gym` / `xcodebuild archive` + `-exportArchive`）。
5. 上传符号表（`.dSYM`）与分发包（TestFlight / `pilot` 或 Xcode Cloud 工作流）。

## 3. App Store 提审与合规避坑

提审前建议逐项核对以下高频拒审项：

1. **隐私清单 `PrivacyInfo.xcprivacy`**：自 2024 年起，调用 `UserDefaults`、文件时间戳、系统启动时间、磁盘空间等 **Required Reason API** 必须显式声明原因代码，否则上传会被拦截或邮件警告。
2. **账号删除能力（Guideline 5.1.1(v)）**：凡是支持在 App 内创建账号的应用，必须同时提供**App 内直接发起账号删除**的入口，不能仅引导用户联系客服或发邮件。
3. **ATT（App Tracking Transparency）**：若进行跨 App/网站用户追踪或集成广告归因 SDK，必须申请 `NSUserTrackingUsageDescription` 并通过 `ATTrackingManager` 获取授权；用户拒绝后不得强制限制核心功能。
4. **权限文案具体明确**：`Info.plist` 中的相机、相册、定位、麦克风用途描述必须准确解释“为何需要以及用于哪个具体功能”，避免只写“用于更好体验”。
5. **支付合规（Guideline 3.1.1）**：数字商品、会员订阅、虚拟币必须使用 **In-App Purchase（StoreKit）**，且订阅页面需清晰展示价格、周期、自动续费说明与恢复购买入口。
6. **最小可测试账户**：若应用需要登录，必须在 App Store Connect 的审核备注中提供可直接体验全部核心功能的测试账号与密码（避免短信验证码阻塞审核）。
7. **无占位内容与稳定网络**：避免空页面、`Lorem ipsum`、明显指向“敬请期待”的死按钮，确保审核人员在 IPv6-only 网络环境下可正常访问核心接口。

## 完成自查

- 能说清 Certificate、App ID、Provisioning Profile 与 Entitlements 四者关系。
- 能排查至少 3 类常见 Xcode 签名错误。
- 能解释为何团队协作中推荐使用 `.xcconfig` 和 XcodeGen/Tuist。
- 能对照提审清单检查 `PrivacyInfo.xcprivacy`、账号删除、ATT 和 StoreKit 合规项。
