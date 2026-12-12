---
title: TypeScript 核心类型系统与工程实践
sidebar_label: 6. TypeScript 核心类型
sidebar_position: 6
---

## TypeScript 核心类型系统与工程实践

TypeScript 是现代前端工程化（React 19、Vue 3、Docusaurus 等）的事实标准。它在 JavaScript 之上构建了一套**编译期静态类型系统**，能够在代码上线前拦截绝大多数拼写错误、空值异常与契约不一致问题。

---

## 一、 特殊类型与安全边界

TypeScript 除了基础原始类型（`string`、`number`、`boolean`、`symbol`、`bigint`）外，还引入了几个极易混淆的特殊类型：

| 类型 | 语义定位 | 类型安全性 | 典型使用场景 |
| :--- | :--- | :--- | :--- |
| `any` | 放弃一切类型检查（任意类型） | **极低**（会传染并破坏整个调用链检查） | 仅用于老旧 JS 项目渐进迁移的临时过渡 |
| `unknown` | **类型安全的顶层类型**（未知类型） | **极高**（必须先做类型收窄才能操作属性或调用） | 接收第三方接口响应、解析 `JSON.parse` 结果 |
| `void` | 函数没有显式返回值 | 高 | 事件回调类型、无返回值的副作用函数 |
| `never` | **永远不可能存在的值**（底类型） | 极高 | 抛出异常的函数、死循环、穷尽性检查（Exhaustiveness Check） |

```typescript
function handlePayload(input: unknown): void {
  // input.toUpperCase(); // 编译报错：'input' is of type 'unknown'
  if (typeof input === 'string') {
    console.log(input.toUpperCase()); // 收窄为 string 后可安全调用
  }
}
```

---

## 二、 `interface` 与 `type` 深度对比

| 对比维度 | `interface`（接口） | `type`（类型别名） |
| :--- | :--- | :--- |
| **描述能力** | 主要用于描述**对象、类与函数形状** | 可描述任意类型（原始类型、联合类型、元组、映射类型） |
| **扩展方式** | 使用 `extends` 继承 | 使用交叉类型 `&` 组合 |
| **声明合并** | **支持**：同名 `interface` 会自动合并属性 | **不支持**：重复声明同名 `type` 会编译报错 |
| **工程选型建议** | 定义组件 Props、数据结构契约、类实现契约时优先 | 定义联合类型、工具类型派生、复杂条件类型时使用 |

---

## 三、 联合类型、交叉类型与类型收窄

### 3.1 联合类型 (`|`) 与可辨识联合 (Discriminated Unions)

通过共享一个字面量标签字段（如 `status` 或 `type`），TypeScript 可以在分支判断中自动推导每个分支的精确类型，这是管理异步状态机与 Redux/Reducer Action 的黄金模式：

```typescript
type AsyncState<T> =
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; message: string };

function renderState(state: AsyncState<string[]>): string {
  switch (state.status) {
    case 'loading':
      return '加载中...';
    case 'success':
      return `共 ${state.data.length} 条数据`;
    case 'error':
      return `错误：${state.message}`;
    default: {
      // 利用 never 做穷尽性检查：若未来新增状态分支未处理，此处编译直接报错
      const _exhaustiveCheck: never = state;
      return _exhaustiveCheck;
    }
  }
}
```

### 3.2 常用类型收窄 (Type Narrowing) 手段

- **`typeof` 收窄**：识别 `string`、`number`、`boolean`、`undefined`、`function` 等基础类型。
- **`in` 操作符收窄**：判断对象中是否包含某个特定属性，如 `'message' in err`。
- **`instanceof` 收窄**：判断类实例归属，如 `err instanceof Error`。
- **自定义类型谓词（Type Predicate）**：使用 `val is TargetType` 封装可复用的类型守卫函数。

```typescript
interface ApiError {
  code: number;
  message: string;
}

function isApiError(err: unknown): err is ApiError {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    'message' in err
  );
}
```

---

## 四、 泛型与类型体操基础

泛型（Generics）允许在定义函数、接口或类时不预先指定具体类型，而是在**使用时由调用方动态传入或自动推导**，从而在代码复用与类型安全之间取得平衡。

### 4.1 泛型约束 (`extends`) 与索引查询 (`keyof`)

```typescript
// 约束 K 必须是对象 T 真实存在的键名之一
function getProperty<T extends object, K extends keyof T>(obj: T, key: K): T[K] {
  return obj[key];
}

const user = { id: 1, name: 'Alice' };
const userName = getProperty(user, 'name'); // 精确推导为 string
// getProperty(user, 'age'); // 编译报错："age" 不在 "id" | "name" 中
```

### 4.2 条件类型与 `infer` 推断

`T extends U ? X : Y` 允许在类型层面进行条件分支判断；配合 `infer` 关键字，可以在条件类型中提取内部嵌套类型（如提取 Promise 返回值或函数参数类型）。

---

## 工程配置与类型边界

新项目应从 `strict: true` 开始，而不是通过大量类型断言补齐宽松配置留下的漏洞：

```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true
  }
}
```

这些选项的重点不是形式上的“开启所有检查”，而是让运行时边界可见：

- `noUncheckedIndexedAccess` 会提醒数组或对象索引可能返回 `undefined`。
- `exactOptionalPropertyTypes` 区分“属性不存在”和“属性值为 `undefined`”。
- `noImplicitOverride` 要求派生类的覆盖方法显式使用 `override`。
- `noFallthroughCasesInSwitch` 防止 `switch` 分支意外穿透。

类型断言只适合开发者拥有编译器无法证明的外部事实，例如经过运行时校验后从未知结构中恢复更精确的类型；不能把断言作为替代输入校验的手段。

### 声明文件与模块边界

项目源码优先使用显式导出与类型推导；第三方非类型化包可通过局部声明文件补充最小契约：

```typescript
// src/types/legacy-widget.d.ts
declare module 'legacy-widget' {
  export interface WidgetOptions {
    theme?: 'light' | 'dark';
  }

  export function createWidget(
    element: HTMLElement,
    options?: WidgetOptions
  ): { destroy(): void };
}
```

声明文件只描述真实公共 API，不应为了让导入通过编译而为整个模块声明 `any`。包级类型若被多个模块复用，应放在公共类型入口并通过显式导出暴露。

## 五、 常用内置工具类型 (Utility Types)

TypeScript 内置了基于映射类型（Mapped Types）与条件类型构建的工具集，掌握其底层实现有助于阅读第三方库源码：

| 工具类型 | 作用说明 | 简化实现原理 |
| :--- | :--- | :--- |
| `Partial<T>` | 将 `T` 的所有属性转为可选 | `{ [P in keyof T]?: T[P] }` |
| `Required<T>` | 将 `T` 的所有属性转为必选 | `{ [P in keyof T]-?: T[P] }` |
| `Readonly<T>` | 将 `T` 的所有属性转为只读 | `{ readonly [P in keyof T]: T[P] }` |
| `Pick<T, K>` | 从 `T` 中挑选指定键集合 `K` | `{ [P in K]: T[P] }` |
| `Omit<T, K>` | 从 `T` 中剔除指定键集合 `K` | `Pick<T, Exclude<keyof T, K>>` |
| `Record<K, T>` | 构造键类型为 `K`、值类型为 `T` 的对象映射 | `{ [P in K]: T }` |
| `ReturnType<T>` | 提取函数类型 `T` 的返回值类型 | `T extends (...args: any) => infer R ? R : any` |

---

## 六、 核心自检与常见误区

### 6.1 核心自检清单

- [ ] 能够解释为什么应优先使用 `unknown` 替代 `any`，并写出安全收窄 `unknown` 的守卫函数。
- [ ] 能够说出 `interface` 与 `type` 的核心差异，并熟练运用可辨识联合与 `never` 实现穷尽性检查。
- [ ] 理解 `extends` 泛型约束与 `keyof` 索引类型的配合方式。
- [ ] 熟悉 `Partial`、`Pick`、`Omit`、`Record` 与 `ReturnType` 的使用场景及映射实现。

### 6.2 常见误区与方案

| 误区 | 错误做法导致的灾难 | 正确做法 |
| :--- | :--- | :--- |
| 到处使用 `as` 类型断言 | 强行欺骗编译器通过检查，导致运行时出现 `Cannot read properties of undefined` 崩溃。 | 使用类型守卫（`typeof`、`in`、`is` 谓词）进行真实运行时校验与收窄。 |
| 开启宽松模式关闭 `strict` | 隐式 `any` 与 `strictNullChecks` 缺失，使类型系统形同虚设。 | 在 `tsconfig.json` 中始终开启 `"strict": true`。 |
| 过度嵌套复杂“类型体操” | 业务代码可读性急剧下降，IDE 类型提示变慢甚至报错难以定位。 | 业务代码保持类型简洁直观，复杂条件类型仅沉淀在公共工具库内部。 |
