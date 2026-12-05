---
name: git-release-push
description: "自动暂存、提交本地代码变更并推送到远程仓库，确保提交信息包含 release 关键词。当用户要求自动提交并推送到远程、发布更新或要求 commit message 包含 release 时触发。"
user-invocable: true
disable-model-invocation: false
---

# Git 自动发布与远程推送 (git-release-push)

本 Skill 用于将当前工作区的代码与文档变更自动暂存、生成包含 `release` 关键词的提交信息、完成本地提交并推送到远程仓库。

## 适用场景

- 用户要求“自动提交代码到远程”、“一键提交并 push”。
- 用户要求提交信息（Commit Message）中必须包含 `release` 关键词（常见于触发 CI/CD 发布或版本归档流程）。
- 在 Chat 中通过 `/git-release-push` 触发。

## 标准执行流程

### 1. 检查工作区与变更内容

先检查当前分支、远程仓库状态及变更文件列表：

```powershell
git status -sb
git diff --stat
```

- **无变更处理**：若工作区干净（nothing to commit），直接向用户汇报当前无变更可提交，终止流程。
- **敏感文件检查**：若发现 `.env`、私钥或临时调试产物等敏感/无关文件，提示用户或排除后再暂存。

### 2. 暂存变更

将需要发布的变更全部加入暂存区：

```powershell
git add -A
```

再次核对即将提交的文件清单（`git status -s`）。

### 3. 生成包含 `release` 关键词的提交信息

根据变更内容自动总结摘要，**提交信息必须显式包含 `release` 关键词**，推荐采用以下格式之一：

- **标准格式**：`release: <简明变更摘要>`
  - 示例：`release: 新增除法运算速算笔记与相关文档`
- **约定式提交兼容格式**：`chore(release): <简明变更摘要>` 或 `docs(release): <简明变更摘要>`
  - 示例：`docs(release): 补充速算先导课第四节除法运算`

规范要求：

- 标题控制在 `50` 字符以内，结尾不加句号。
- 若涉及多模块改动，可补充简短正文（Body）说明主要更新点。

### 4. 执行本地提交

使用 `git commit` 提交暂存区的变更：

```powershell
git commit -m "release: <简明变更摘要>"
```

### 5. 推送到远程仓库

1. 查看当前分支名与追踪关系：

```powershell
git branch --show-current
git remote -v
```

2. 执行推送：

```powershell
git push
```

- **新分支未关联远端**：若提示没有上游分支（no upstream branch），改用 `git push -u origin <当前分支名>`。
- **推送被拒（non-fast-forward）**：**严禁使用 `--force` 强推**，应先向用户报告远端存在新提交，建议执行 `git pull --rebase` 处理冲突后再推送。

### 6. 输出执行报告

推送成功后，向用户简要汇报：

- 目标分支与远程仓库名称
- 最终 Commit Hash 与完整的 Commit Message（确认包含 `release`）
- 本次推送的文件数量或状态确认
