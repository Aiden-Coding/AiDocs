---
title: Bash 与 Shell 自动化脚本
hide_title: true
sidebar_label: Bash 与 Shell 自动化
sidebar_position: 7
---

## Bash 与 Shell 自动化脚本

生产脚本应具备参数校验、错误传播、日志记录、幂等性和清理机制。把一次性 Shell 命令维护成可靠脚本，通常比把复杂业务逻辑继续堆在终端中更安全。

---

## 一、脚本安全模板

```bash
#!/usr/bin/env bash

set -Eeuo pipefail
IFS=$'\n\t'

readonly SCRIPT_NAME="${0##*/}"

log() {
    printf '[%s] INFO %s\n' "$(date '+%F %T')" "$*"
}

die() {
    printf '[%s] ERROR %s\n' "$(date '+%F %T')" "$*" >&2
    exit 1
}

cleanup() {
    [[ -n "${TMP_DIR:-}" && -d "$TMP_DIR" ]] && rm -rf -- "$TMP_DIR"
}

trap cleanup EXIT

[[ $# -eq 1 ]] || die "用法: $SCRIPT_NAME <config-file>"
readonly CONFIG_FILE="$1"
[[ -f "$CONFIG_FILE" ]] || die "配置文件不存在: $CONFIG_FILE"

TMP_DIR="$(mktemp -d)" || die "无法创建临时目录"
log "开始处理 $CONFIG_FILE"
```

关键开关：

- `set -e`: 命令失败时退出，但应结合上下文和管道测试验证。
- `set -u`: 未定义变量立即报错。
- `set -o pipefail`: 管道中任意命令失败都会使管道失败。
- `set -E`: `ERR` trap 可以传播到函数和子函数。
- `IFS=$'\n\t'`: 减少空格、制表符和换行对参数拆分的意外影响。

---

## 二、参数与选项

```bash
#!/usr/bin/env bash
set -Eeuo pipefail

die() {
    printf 'ERROR: %s\n' "$*" >&2
    exit 1
}

usage() {
    cat <<EOF
用法: ${0##*/} [-c config] [-n] host
  -c config  指定配置文件
  -n         只执行试运行
EOF
}

CONFIG=''
DRY_RUN=false

while getopts ':c:n' opt; do
    case "$opt" in
        c) CONFIG="$OPTARG" ;;
        n) DRY_RUN=true ;;
        :) die "选项 -$OPTARG 缺少参数" ;;
        \?) die "未知选项: -$OPTARG" ;;
    esac
done
shift "$((OPTIND - 1))"

[[ $# -eq 1 ]] || { usage >&2; exit 2; }
HOST="$1"
```

需要非选项参数或复杂子命令时，`getopts` 足以覆盖多数运维场景；更复杂的界面可使用语言级 CLI 框架。

---

## 三、条件与循环

```bash
# 判断文件、目录和命令
[[ -f "$CONFIG_FILE" ]] && echo "配置存在"
[[ -d "$TARGET" ]] || mkdir -p "$TARGET"
command -v curl >/dev/null || die "缺少 curl"

# 读取文件
while IFS= read -r line; do
    printf '行: %s\n' "$line"
done < "$CONFIG_FILE"

# 遍历数组
hosts=('api1' 'api2' 'api3')
for host in "${hosts[@]}"; do
    printf '检查 %s\n' "$host"
done

# 带时间限制的等待
for ((i = 1; i <= 30; i++)); do
    curl -fsS "http://127.0.0.1/health" >/dev/null && break
    sleep 1
done
curl -fsS "http://127.0.0.1/health" >/dev/null || die "服务未就绪"
```

避免用字符串分割代替数组。包含空格或换行的文件名，应配合 `-print0` 和 `read -d ''`。

---

## 四、函数、管道与并发

```bash
wait_for_port() {
    local host="$1"
    local port="$2"
    local timeout="${3:-30}"

    for ((i = 0; i < timeout; i++)); do
        if timeout 1 bash -c ">/dev/tcp/$host/$port" 2>/dev/null; then
            return 0
        fi
        sleep 1
    done
    return 1
}

# 安全处理包含空格的文件名
find /var/log -type f -name '*.log' -print0 |
    while IFS= read -r -d '' file; do
        printf '归档 %q\n' "$file"
    done

# 限制并发
printf '%s\n' api1 api2 api3 |
    xargs -P 4 -I '{}' ssh '{}' 'hostname'
```

并发脚本应设置上限，避免一次性打开数千个 SSH、HTTP 或数据库连接。

---

## 五、日志与信号

```bash
readonly LOG_FILE='/var/log/my-maintenance.log'

log() {
    printf '[%s] %s\n' "$(date '+%F %T')" "$*" | tee -a "$LOG_FILE"
}

on_interrupt() {
    printf '收到中断信号，停止任务\n' >&2
    exit 130
}

trap on_interrupt INT TERM
```

Cron 环境通常没有完整的交互式环境变量，应使用绝对路径、显式 `PATH` 和明确的工作目录。

---

## 六、静态检查与测试

```bash
# 安装后运行 ShellCheck
shellcheck deploy.sh

# 跟踪执行过程
bash -x deploy.sh

# 不执行具体命令的测试方式示例
./deploy.sh --dry-run production
```

正式变更前至少验证：

- 缺少参数、未知选项和不存在文件。
- 权限不足、磁盘满、网络中断和依赖缺失。
- 中断或失败时临时文件是否清理。
- 重复执行是否幂等。
- 并发执行是否会相互覆盖或重复操作。
