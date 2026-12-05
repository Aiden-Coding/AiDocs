---
name: course-to-markdown
description: "Convert course lecture transcripts (ASR text) and slide/PPT screenshots into structured Docusaurus Markdown study notes with complete data tables, Mermaid charts, and strict Markdownlint/MDX compliance. Use when the user provides lecture transcripts and slide images to generate Markdown notes."
user-invocable: true
disable-model-invocation: false
---

# 课程讲稿与截图转 Markdown 笔记指南

本 Skill 用于将**课程语音转写讲稿**与**课件/PPT 截图**整合为结构清晰、图表完整、符合 Docusaurus 与 Markdownlint 规范的高质量学习笔记。

## 适用场景

- 用户同时提供课程视频语音转文字稿与课件截图，要求整理成 Markdown 文档。
- 需要将行测/资料分析/专业课等包含大量数据图表、例题与公式的课程内容沉淀为可检索、可独立刷题的笔记。

## 核心处理流程

### 1. 语音转写纠偏与去噪

1. **结合截图校对文本**：以课件截图中的文字、数字、算式为准，修正语音识别（ASR）产生的同音错字与口语断句（例如机构/讲师名、专业术语、选项字母连读等）。
2. **过滤无关内容**：自动忽略课件中的课程广告页、引流二维码、微信号水印等营销信息，不写入笔记正文。
3. **核验算式与口误**：若讲师口述数量或中间结果与板书/数据不符，以实际算式和严谨推导为准。

### 2. 知识体系结构化

建议按以下标准骨架组织文档（可根据课程主题微调）：

1. **Frontmatter 与标题**：包含 `title`、`sidebar_label` 与一级标题，标题后附课程来源引用块。
2. **方法决策树**：使用 Mermaid `flowchart` 提炼各方法之间的适用边界与选择逻辑。
3. **分模块精讲**：每个核心方法包含：
   - 核心定义
   - 适用条件（提炼为编号清单）
   - 解题技巧与分步示例
   - 注意事项 / 易错点
   - 经典例题（含完整图表、题干选项、分步解析与答案）
4. **方法对比总结**：文末使用 Markdown 表格横向对比各方法的计算方向、适用场景与核心注意事项。

### 3. 完整还原原始图表与数据

**严禁只摘录解题用到的局部数字**，必须确保读者在不看原截图的情况下也能完整读题与做题：

- **表格类资料**：使用标准 Markdown 表格 1:1 还原全部行、列、指标名称、正负号与单位。
- **柱状图 / 折线图类资料**：采用“**完整数据表格 + Mermaid 可视化图表**”双保险形式：
  1. 先用 Markdown 表格精确列出各年份/分类的所有指标数值（含双轴图表中的辅助指标）。
  2. 再使用 Mermaid `xychart-beta` 还原核心指标的柱状/折线趋势（注意：`xychart-beta` 仅支持单 Y 轴，双轴图表应优先绘制题目核心考查的数据序列）。

`xychart-beta` 标准写法示例：

````markdown
```mermaid
xychart-beta
    title "2014~2018年新改建农村公路里程（万公里）"
    x-axis ["2014年", "2015年", "2016年", "2017年", "2018年"]
    y-axis "万公里" 0 --> 35
    bar [23, 25.1, 29.3, 28.5, 31.8]
    line [23, 25.1, 29.3, 28.5, 31.8]
```
````

### 4. Markdownlint 与 MDX 排版规范

生成或修改 Markdown 文件时，必须严格遵守以下规则：

1. **标题无尾部标点**：所有 `#` 至 `######` 标题末尾绝对不能出现 `：`、`:`、`？`、`?`、`.` 等标点符号。
2. **空行控制**：代码块、Mermaid 块、表格、列表、引用块前后必须留有且仅有**一个**空行；严禁连续出现两个及以上空行。
3. **MDX 与 KaTeX 兼容**：
   - 行内公式用 `$...$` 包裹，块级公式用 `$$...$$` 独占一行包裹。
   - 尖括号 `< >` 与非公式场景的大括号 `{ }` 需用反引号包裹，避免被 MDX 解析为 JSX/JS 表达式。
   - Mermaid 节点文本以及 `xychart-beta` 的 `title`、`x-axis`、`y-axis` 标签中包含括号、中文或特殊字符时，必须使用双引号 `"` 包裹。
4. **中英文纯净度**：严禁在中文语境中混入 `of`、`and`、`the`、`in` 等英文虚词。

## 输出前自检清单

- [ ] 所有例题均已还原完整原始图表或数据表格，无遗漏年份或指标。
- [ ] 截图中的所有数值、正负号、小数位数已与文档逐一核对。
- [ ] 广告页与无关水印已剔除。
- [ ] 所有标题末尾无标点符号，代码块/表格/列表前后有且仅有一个空行。
- [ ] Mermaid 图表与 KaTeX 公式语法正确，兼容 Docusaurus MDX 编译。
