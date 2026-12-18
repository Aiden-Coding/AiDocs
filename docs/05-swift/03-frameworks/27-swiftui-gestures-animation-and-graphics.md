---
title: SwiftUI手势、动画与绘图
sidebar_position: 27
---

# SwiftUI手势、动画与绘图

动画应表达状态变化，不应遮盖业务逻辑、等待状态或用户意图。

## 手势

```swift
struct DraggableCard: View {
    @State private var offset: CGSize = .zero

    var body: some View {
        CardView()
            .offset(offset)
            .gesture(
                DragGesture()
                    .onChanged { offset = $0.translation }
                    .onEnded { value in
                        withAnimation(.spring) {
                            offset = value.translation.width > 100
                                ? CGSize(width: 300, height: 0)
                                : .zero
                        }
                    }
            )
    }
}
```

手势同时应提供按钮、键盘或替代操作，避免只靠拖动完成关键功能。

## 组合手势

使用 `simultaneously`、`sequenced` 和 `exclusive` 明确手势优先级。命名手势状态并在失败时恢复到初始状态。

```swift
let gesture = LongPressGesture(minimumDuration: 0.5)
    .sequenced(before: DragGesture())
```

## Animation 与 Transition

```swift
withAnimation(.spring(duration: 0.35)) {
    isExpanded.toggle()
}

if isExpanded {
    DetailPanel()
        .transition(.move(edge: .trailing).combined(with: .opacity))
}
```

动画应在减少动态效果配置下降级为直接状态切换。

## MatchedGeometryEffect

```swift
@Namespace private var namespace

if isExpanded {
    DetailView()
        .matchedGeometryEffect(id: "card", in: namespace)
} else {
    CardView()
        .matchedGeometryEffect(id: "card", in: namespace)
}
```

每个匹配 ID 在一次几何空间中应唯一。

## TimelineView 与 Canvas

```swift
TimelineView(.animation) { context in
    Canvas { canvas, size in
        let angle = context.date.timeIntervalSinceReferenceDate
        let origin = CGPoint(x: size.width / 2, y: size.height / 2)
        canvas.fill(
            Path(ellipseIn: CGRect(x: origin.x - 20, y: origin.y - 20, width: 40, height: 40)),
            with: .color(.blue)
        )
    }
}
```

动画 Canvas 仅用于高频绘制；普通界面优先使用语义 View 或 Shape。

## 完成标准

- 能实现取消、失败和恢复的手势状态机。
- 能区分隐式动画、显式动画和状态驱动动画。
- 能实现 matched geometry 和减少动态效果降级。
- 能选择 View、Shape、Canvas 或 TimelineView。
