---
sidebar_position: 2
---

# RunLoop 与事件响应链

RunLoop 与事件响应链是 UIKit 和 AppKit 能够持续响应触摸、定时器、滚动和界面刷新的核心机制。理解它们有助于排查卡顿、定时器失效、手势冲突以及视图点击无响应等经典问题。

## 1. RunLoop 核心机制

### 1.1 RunLoop 是什么

RunLoop 本质上是一个“事件循环”：有事件时唤醒线程处理，无事件时让线程进入休眠以节省 CPU 与电量。每个线程都一一对应一个 RunLoop 对象：

- **主线程**的 RunLoop 由系统在 `UIApplicationMain` 启动时自动创建并运行。
- **子线程**的 RunLoop 默认不创建，首次调用 `RunLoop.current` 或 `CFRunLoopGetCurrent()` 时懒加载，且需手动调用 `run()` 启动。

### 1.2 核心组成元素

| 概念 | 作用 | 常见实例 |
| --- | --- | --- |
| `CFRunLoopMode` | 运行模式，隔离不同场景下的事件源与定时器 | `defaultMode`、`trackingMode`、`commonModes` |
| `Source0` | 应用内部主动触发的事件，需手动唤醒 RunLoop | 触摸事件分发、`performSelector:onThread:` |
| `Source1` | 基于 Mach Port 的内核事件，可主动唤醒线程 | 硬件触摸接收、进程间通信 |
| `Timer` | 基于时间的触发器 | `NSTimer`、`CADisplayLink` |
| `Observer` | 监听 RunLoop 状态切换 | UI 刷新、自动释放池释放、卡顿检测 |

### 1.3 RunLoop 状态切换与卡顿监控原理

```mermaid
flowchart TD
    A["kCFRunLoopEntry 进入循环"] --> B["kCFRunLoopBeforeTimers"]
    B --> C["kCFRunLoopBeforeSources"]
    C --> D["处理 Source0 与 Blocks"]
    D --> E["kCFRunLoopBeforeWaiting 即将休眠"]
    E --> F["休眠等待 Port/Timer 唤醒"]
    F --> G["kCFRunLoopAfterWaiting 被唤醒"]
    G --> H["处理唤醒事件与 Timer"]
    H --> B
```

- **滚动时定时器暂停的原因**：`Timer` 默认添加到 `defaultMode`，而 `UIScrollView` 滑动时主线程 RunLoop 会切换到 `trackingMode`。解决方法是将 `Timer` 加入 `commonModes`（`RunLoop.main.add(timer, forMode: .common)`）。
- **卡顿监控原理**：在主线程 RunLoop 注册 `CFRunLoopObserver`，在子线程结合 `DispatchSemaphore` 监控主线程是否长时间停留在 `kCFRunLoopBeforeSources` 或 `kCFRunLoopAfterWaiting` 状态。若连续多次超过阈值（例如 50ms 或 80ms），则抓拍主线程调用栈并上报。
- **常驻线程与自动释放池**：在子线程启动 RunLoop 前需至少添加一个 `Port`、`Source` 或 `Timer`，否则 Loop 会立即退出；每次休眠前系统会释放自动释放池，避免常驻线程内存持续增长。

## 2. 事件传递与响应链（Responder Chain）

UIKit 处理用户触摸分为两个阶段：**第一阶段是自上而下的 Hit-Testing（寻找最合适的响应视图）**，**第二阶段是自下而上的事件响应（沿着 Responder Chain 冒泡）**。

### 2.1 Hit-Testing 寻找目标视图

当手指触摸屏幕后，事件由 `UIApplication` -> `UIWindow` -> 逐层调用视图的 `hitTest(_:with:)`：

1. 检查自身能否接收事件：`isUserInteractionEnabled == true`、`isHidden == false`、`alpha > 0.01`。
2. 调用 `point(inside:with:)` 判断触摸点是否在自身坐标系内。
3. 若在内部，则**倒序**遍历 `subviews`（后添加的视图位于最上层），递归调用子视图的 `hitTest(_:with:)`。
4. 若某子视图返回非 `nil`，直接将该视图作为最佳响应者返回；否则返回自身 `self`。

```swift
// 常见实战：扩大按钮可点击热区而不改变布局尺寸
final class ExpandedHitButton: UIButton {
    var hitTestEdgeInsets = UIEdgeInsets(top: -12, left: -12, bottom: -12, right: -12)

    override func point(inside point: CGPoint, with event: UIEvent?) -> Bool {
        let expandedBounds = bounds.inset(by: hitTestEdgeInsets)
        return expandedBounds.contains(point)
    }
}
```

### 2.2 响应者链（Responder Chain）

找到最佳响应视图后，若它不处理事件（或调用了 `super.touchesBegan`），事件会沿着 `next` 指针向上传递：

`UIView` -> 父视图 `UIView` -> 根视图 -> 所属 `UIViewController` -> `UIWindow` -> `UIApplication` -> `AppDelegate`

若直到链路末端仍无人处理，事件被系统丢弃。

### 2.3 手势识别器与 Responder 冲突

`UIGestureRecognizer` 拥有高于视图 `touchesBegan/Moved/Ended` 的默认优先级：

- 手势识别成功时，默认会向关联视图发送 `touchesCancelled`，中断普通触摸事件。
- 若需保留按钮点击或列表滑动与自定义手势共存，可通过 `UIGestureRecognizerDelegate` 的 `shouldRecognizeSimultaneouslyWith`、`shouldRequireFailureOf` 或 `cancelsTouchesInView = false` 进行精细控制。

## 3. 常见排查清单

- 按钮或视图点击无响应：检查父视图是否超出 `bounds`（默认 `hitTest` 跳过超出父视图范围的子视图）、`isUserInteractionEnabled`（`UILabel` 与 `UIImageView` 默认为 `false`）、`alpha <= 0.01` 或 `isHidden == true`。
- 滑动列表时动画/倒计时卡停：检查 `Timer` 是否误放在 `.default` 模式。
- 页面退出后 `NSTimer` 导致控制器无法释放：`Timer` 会强引用 target，需使用 block API 配合 `[weak self]` 或在 `deinit` 之前显式 `invalidate()`。

## 完成自查

- 能解释主线程与子线程 RunLoop 的创建时机及 Mode 切换影响。
- 能说明基于 RunLoop Observer 的卡顿监控实现思路。
- 能手写扩大按钮点击热区的 `point(inside:with:)` 重写代码。
- 能描述 Hit-Testing 与 Responder Chain 的方向差异及手势识别器介入时机。
