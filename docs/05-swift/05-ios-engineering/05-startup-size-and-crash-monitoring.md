---
sidebar_position: 5
---

# 启动优化、包体积与 Crash 监控

线上体验决定产品口碑。本章系统梳理 iOS 启动耗时拆解、包体积瘦身策略、常见 Crash 类型分类、dSYM 符号化原理以及 MetricKit 监控方案。

## 1. 应用启动优化

iOS 启动分为冷启动、温启动和热启动。重点优化目标是**冷启动**，通常以 `main()` 函数执行为界分为两个阶段。

### 1.1 `pre-main` 阶段（系统加载期）

可以在 Xcode Scheme 的 Environment Variables 中添加 `DYLD_PRINT_STATISTICS=1`（或 iOS 15+ 使用 Instruments **App Launch** 模板）观察各子阶段耗时：

1. **dylib loading**：加载动态库。**优化**：合并非必要的自研动态库，将能静态链接的内部库改为静态库（官方建议控制自定义动态库数量）。
2. **rebase / binding**：指针地址修正与外部符号绑定。**优化**：减少 OC 类、分类（Category）、方法与冗余 C++ 虚函数数量。
3. **ObjC setup**：注册类、分类、检查 selector 唯一性。**优化**：清理无用 OC 类与未调用的 Category。
4. **initializers**：执行 `+load` 方法、C++ 静态构造函数（`__attribute__((constructor))`）。**优化**：将 `+load` 逻辑延后到 `+initialize` 或首次使用时懒加载。
5. **二进制重排**：通过 Clang 插桩（`-fsanitize-coverage=func,trace-pc-guard`）采集启动期间执行的函数顺序，生成 `.order` 文件并配置到 Build Settings 的 `Order File`，将启动热函数紧凑排列，显著减少冷启动时的缺页中断（Page Fault）。

### 1.2 `post-main` 阶段（业务初始化期）

从 `main()` 开始到首屏渲染完成（可交互）：

- 将非首屏必须的 SDK（统计、推送、热更新、广告等）延后到首帧渲染之后异步或分帧初始化。
- 避免在主线程执行磁盘同步读、数据库迁移或复杂 JSON 反序列化。
- 首页优先渲染轻量骨架屏或本地缓存快照，网络数据返回后局部刷新。

## 2. 包体积分析与瘦身

### 2.1 包体组成拆解

将 `.ipa` 解压即可分析主要占比：

- **可执行文件（Mach-O）**：代码段、常量与符号。可通过 Xcode 开启 `Generate Link Map File` 生成 LinkMap，统计各库和模块的代码体积。
- **静态资源**：图片、音视频、Lottie JSON、字体与本地模型。
- **多语言与第三方 Framework**。

### 2.2 高性价比瘦身手段

- **资源优化**：大图改用 **WebP / HEIF** 或从服务端下发，移除无用资源与重复切片，合理使用 Asset Catalogs 以享受 App Thinning（Slicing）。
- **编译与链接优化**：Release 开启 `-Os` / `-Osize`（优化体积）、`Dead Code Stripping`、`Deployment Postprocessing`、`Strip Linked Product`。
- **代码清理**：定期扫描并下线无用类、无用资源与历史 A/B 实验分支代码。

## 3. Crash 分类与线上监控

| 类型 | 典型原因 | 捕获与排查特点 |
| --- | --- | --- |
| `NSException` | 数组越界、KVC 异常、主线程 UI 错误、未识别 selector | 可通过 `NSSetUncaughtExceptionHandler` 捕获，栈信息清晰 |
| `Mach Exception` / `BSD Signal` | 野指针（`SIGSEGV`）、除零（`SIGFPE`）、`SIGABRT`、`SIGBUS` | 底层异常，需注册信号处理器；注意多 SDK 链式传递避免覆盖 |
| Watchdog（`0x8badf00d`） | 启动、切后台或主线程长时间阻塞被系统强杀 | 常规 Crash 捕获无法拦截，需借助系统诊断日志或 MetricKit |
| OOM / Jetsam | 内存超出系统上限被直接杀进程 | 无常规崩溃栈，需通过 FOOM 监控（记录状态标记 + 前后台切换排除）与内存水位上报定位 |
| Swift 运行时陷阱 | 强制解包 `nil`、整数溢出、数组越界、Swift 6 并发断言 | 常见于 `SIGTRAP` / `EXC_BREAKPOINT` |

### 3.1 dSYM 符号化原理

Release 包默认剥离了调试符号，线上收集到的崩溃日志通常只有十六进制内存地址。

- 每次打包归档（Archive）都会生成与二进制文件 `UUID` 一一对应的 `.dSYM` 文件。
- 符号化前必须校验崩溃日志中的 **Build UUID** 与 `.dSYM` 的 **UUID** 是否完全一致（`dwarfdump --uuid`）。
- 可使用 `atos` 命令行工具还原单条地址，或在 CI 流水线中自动将 dSYM 上传至崩溃平台（如 Firebase Crashlytics、Sentry、MetricKit 分析后端）。

```bash
# 使用 atos 还原单个堆栈地址示例
atos -arch arm64 -o MyApp.app.dSYM/Contents/Resources/DWARF/MyApp -l 0x100000000 0x10004a2b8
```

### 3.2 MetricKit 现代监控（iOS 13+ / 14+）

`MetricKit` 是 Apple 官方提供的零侵入端侧性能与诊断框架。遵循 `MXMetricManagerSubscriber` 协议即可定时收到：

- **`MXMetricPayload`**：启动耗时直方图、卡顿率（Hang Rate）、内存峰值、耗电与磁盘写入。
- **`MXDiagnosticPayload`（iOS 14+）**：Crash、Hang、CPU 异常和磁盘写入异常的结构化诊断报告（包含 JSON 调用树，可直接用于排查 Watchdog 和后台异常）。

## 完成自查

- 能区分 `pre-main` 与 `post-main` 两个启动阶段并各给出至少 3 项优化手段。
- 能解释二进制重排如何降低冷启动 Page Fault。
- 能说明 `NSException`、`SIGSEGV`、Watchdog 和 OOM 的差异。
- 能使用 `dwarfdump` 校验 UUID 并说明 `atos` 与 `.dSYM` 的符号化流程。
