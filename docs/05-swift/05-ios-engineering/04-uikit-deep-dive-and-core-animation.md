---
sidebar_position: 4
---

# UIKit 深度与 Core Animation 渲染原理

维护中大型 iOS 应用时，仅了解 UIKit 基础控件远远不够。本章深入剖析 Auto Layout 布局机制、现代 `UICollectionView` 列表架构、Core Animation 渲染流水线以及流畅度优化方法。

## 1. Auto Layout 布局原理

Auto Layout 基于线性方程求解器（Cassowary）计算视图的 `frame`。

### 1.1 固有尺寸与优先级

- **`intrinsicContentSize`（固有内容尺寸）**：`UILabel`、`UIButton`、`UIImageView` 等控件根据自身内容计算出的默认宽高。
- **Content Hugging Priority（抗拉伸）**：优先级越**高**，视图越不愿意被拉大（默认 250）。
- **Content Compression Resistance Priority（抗压缩）**：优先级越**高**，视图越不愿意被压小（默认 750）。

典型场景：水平排列“标题 + 时间”两个 `UILabel`，时间必须完整显示，标题过长时截断。此时只需将时间标签的 `horizontal` 抗压缩优先级提高到 `.required`（1000），或将标题标签的抗压缩优先级调低。

### 1.2 常见布局性能与冲突

- **避免嵌套过深的 `UIStackView` 和冗余约束**：约束求解复杂度随相互依赖的约束数量上升。
- **读懂 `UnsatisfiableConstraints` 日志**：优先利用 `constraint.identifier` 或 Xcode View Debugger（Debug View Hierarchy）快速定位冲突视图。
- 列表中尽量固定或缓存动态文本高度，避免在滚动时高频触发全量 `layoutIfNeeded()`。

## 2. 现代 `UICollectionView` 架构

在 iOS 13+ / 14+ 之后，推荐使用 **`UICollectionViewCompositionalLayout` + `UICollectionViewDiffableDataSource`** 替代传统的 `UICollectionViewFlowLayout` 与手动 `reloadData()`。

```swift
import UIKit

enum FeedSection: Hashable {
    case main
}

struct FeedItem: Hashable {
    let id: UUID
    let title: String
}

func makeLayout() -> UICollectionViewLayout {
    UICollectionViewCompositionalLayout { _, _ in
        let itemSize = NSCollectionLayoutSize(
            widthDimension: .fractionalWidth(1.0),
            heightDimension: .estimated(64)
        )
        let item = NSCollectionLayoutItem(layoutSize: itemSize)
        let group = NSCollectionLayoutGroup.vertical(layoutSize: itemSize, subitems: [item])
        let section = NSCollectionLayoutSection(group: group)
        section.interGroupSpacing = 8
        section.contentInsets = NSDirectionalEdgeInsets(top: 12, leading: 16, bottom: 12, trailing: 16)
        return section
    }
}
```

### 优势与注意事项

- **Diffable Data Source** 基于 `Hashable` 快照（`NSDiffableDataSourceSnapshot`）自动计算最小增量动画，彻底消除 `performBatchUpdates` 崩溃。
- 确保标识符（Item Identifier）只包含轻量且稳定的 ID（如 `UUID` 或 `String`），内容变更时调用 `snapshot.reconfigureItems(...)` 而非盲目重建整页。
- 大型列表应实现 `UICollectionViewDataSourcePrefetching`，提前发起图片下载与数据准备，并在 `cancelPrefetchingForItemsAt` 中取消无效任务。

## 3. `UIView` 与 `CALayer` 及渲染流水线

### 3.1 `UIView` 与 `CALayer` 分工

- `UIView` 继承自 `UIResponder`，负责**事件响应、布局管理**以及作为 `CALayer` 的委托（`CALayerDelegate`）。
- `CALayer` 继承自 `NSObject`，负责**内容绘制、几何变换、动画与视觉呈现**。

### 3.2 渲染流水线（16.67ms / 8.33ms 预算）

在 60Hz 屏幕上每帧预算为 **16.67ms**，在 120Hz ProMotion 屏幕上仅 **8.33ms**。

```mermaid
flowchart LR
    A["App 阶段: Layout / Display / Prepare / Commit"] --> B["IPC 提交 Layer Tree 到 Render Server"]
    B --> C["Render Server: Core Animation 解析与提交 GPU"]
    C --> D["GPU 顶点着色 / 光栅化 / 离屏渲染 / 合成"]
    D --> E["帧缓冲区 -> 屏幕 VSync 信号显示"]
```

- **掉帧（Jank）根源**：CPU 在主线程耗时过长（复杂布局、JSON 解析、主线程解压缩图片），或 GPU 渲染负担过重（大量透明混合、离屏渲染、大图缩放），错过下一个 VSync 信号。

### 3.3 离屏渲染（Offscreen Rendering）

当 GPU 无法在当前帧缓冲区直接完成绘制，必须额外开辟缓冲区先绘制再合成时，就会触发离屏渲染。

| 常见触发场景 | 优化建议 |
| --- | --- |
| `cornerRadius` + `masksToBounds = true` 且同时存在**子视图或内容/边框需要裁剪** | 纯色圆角只设 `cornerRadius` 即可；复杂圆角图片可在后台预渲染裁剪，或使用 `UIBezierPath` 遮罩/预合成 |
| `shadow*` 属性未指定 `shadowPath` | 显式设置 `layer.shadowPath = UIBezierPath(rect: bounds).cgPath` |
| `layer.mask` 遮罩 | 优先使用带透明通道的遮罩图或 Core Graphics 合成 |
| `shouldRasterize = true`（光栅化） | 仅适用于内容**静态且复杂**的 Layer，频繁变化会适得其反 |
| `UIBlurEffect` 毛玻璃 | 控制毛玻璃面积与叠加层级 |

在 Xcode Simulator 中可开启 **Debug -> Color Offscreen-Rendered**（黄色标记）与 **Color Blended Layers**（红色标记）直观排查问题。

## 4. 图片异步解码与下采样（Downsampling）

`UIImage(contentsOfFile:)` 仅在图片真正显示到屏幕时才在**主线程**解码成位图。若将一张 4000x3000 的原图直接塞进 100x100 的缩略图控件，不仅造成主线程卡顿，还会瞬间占用约 `4000 * 3000 * 4 ≈ 48MB` 内存。

```swift
import ImageIO
import UIKit

func downsampleImage(at imageURL: URL, to pointSize: CGSize, scale: CGFloat) -> UIImage? {
    let sourceOptions = [kCGImageSourceShouldCache: false] as CFDictionary
    guard let imageSource = CGImageSourceCreateWithURL(imageURL as CFURL, sourceOptions) else {
        return nil
    }

    let maxDimensionInPixels = max(pointSize.width, pointSize.height) * scale
    let downsampleOptions = [
        kCGImageSourceCreateThumbnailFromImageAlways: true,
        kCGImageSourceShouldCacheImmediately: true,
        kCGImageSourceCreateThumbnailWithTransform: true,
        kCGImageSourceThumbnailMaxPixelSize: maxDimensionInPixels
    ] as CFDictionary

    guard let downsampledImage = CGImageSourceCreateThumbnailAtIndex(imageSource, 0, downsampleOptions) else {
        return nil
    }
    return UIImage(cgImage: downsampledImage)
}
```

## 完成自查

- 能解释 Hugging 与 Compression Resistance 优先级在多标签布局中的配合方式。
- 能使用 `CompositionalLayout` + `DiffableDataSource` 搭建现代列表。
- 能画出从 App 主线程到 GPU VSync 的渲染流水线并解释 60/120Hz 帧预算。
- 能列举常见离屏渲染触发条件及 `shadowPath`、下采样等优化方案。
