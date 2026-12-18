---
sidebar_position: 10
---

# UIKit 基础

UIKit 是 Apple 平台成熟的命令式 UI 框架。本章说明核心对象、布局、事件和容器控件，便于维护旧项目及混合 SwiftUI。

## 1. 核心对象

- `UIApplication` 管理应用级状态。
- `UIWindow`/`UIWindowScene` 承载场景窗口。
- `UIView` 是视图基类。
- `UIViewController` 管理视图生命周期和控制逻辑。
- `UINavigationController` 提供栈式导航。
- `UITabBarController` 提供标签页导航。

## 2. 程序化创建视图

```swift
import UIKit

final class ProfileViewController: UIViewController {
    private let nameLabel = UILabel()

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground

        nameLabel.text = "Alice"
        nameLabel.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(nameLabel)

        NSLayoutConstraint.activate([
            nameLabel.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            nameLabel.centerYAnchor.constraint(equalTo: view.centerYAnchor)
        ])
    }
}
```

新项目可以混合 Storyboard 和代码，但应统一优先级：一个页面要么清晰程序化，要么完整使用 Storyboard，避免布局系统来源分散。

## 3. 事件分发

UIKit 常见事件机制包括：

- Target-Action：按钮、控件事件。
- Delegate：对象能力回调。
- DataSource：容器控件提供数据。
- Closure：现代封装可将回调绑定到闭包。

```swift
let button = UIButton(type: .system)
button.setTitle("提交", for: .normal)
button.addAction(UIAction { [weak self] _ in
    self?.submit()
}, for: .touchUp)
```

闭包应使用 `[weak self]` 避免视图控制器与控件形成保留环。

## 4. TableView 与 CollectionView

列表控件通过数据源和委托分离数据与展示：

```swift
final class ItemsViewController: UIViewController {
    private let tableView = UITableView()
    private var items: [Item] = []

    override func viewDidLoad() {
        super.viewDidLoad()
        tableView.dataSource = self
        tableView.frame = view.bounds
        tableView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        tableView.register(UITableViewCell.self, forCellReuseIdentifier: "cell")
        view.addSubview(tableView)
    }
}

extension ItemsViewController: UITableViewDataSource {
    func tableView(_ tableView: UITableView, numberOfRowsInSection section: Int) -> Int {
        items.count
    }

    func tableView(_ tableView: UITableView, cellForRowAt indexPath: IndexPath) -> UITableViewCell {
        let cell = tableView.dequeueReusableCell(withIdentifier: "cell", for: indexPath)
        var configuration = cell.defaultContentConfiguration()
        configuration.text = items[indexPath.row].title
        cell.contentConfiguration = configuration
        return cell
    }
}
```

大型列表应使用 Diffable Data Source、稳定 identifier 和异步图片加载，避免在 `cellForRow` 中执行网络请求。

## 5. 生命周期

```swift
final class DetailViewController: UIViewController {
    override func viewWillAppear(_ animated: Bool) {
        super.viewWillAppear(animated)
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
    }

    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
    }
}
```

生命周期只负责展示和资源启动，业务状态应放在明确的 ViewModel、Service 或持久化层。

## 6. UIKit 与 SwiftUI

UIKit 页面可使用 `UIHostingController` 承载 SwiftUI；SwiftUI 页面可使用 `UIViewRepresentable` 或 `UIViewControllerRepresentable` 托管 UIKit。

```swift
let controller = UIHostingController(rootView: ProfileView())
navigationController?.pushViewController(controller, animated: true)
```

混合场景应明确数据所有权：UIKit 负责导航或容器，SwiftUI 负责叶子界面时，状态通过闭包或绑定回传，不在两套层级中维护重复真相源。

## 完成自查

- 能说明本章核心概念和适用边界。
- 能运行或改造至少一个完整代码案例。
- 能解释正常、失败和边界场景。
- 能说明相关内存、并发或生命周期影响。
- 能在练习或小项目中独立复用本章能力。
