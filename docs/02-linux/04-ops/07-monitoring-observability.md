---
title: Linux 监控、告警与可观测性
hide_title: true
sidebar_label: 监控与可观测性
sidebar_position: 6
---

## Linux 监控、告警与可观测性

可观测性由指标、日志和追踪组成。Linux 主机监控应覆盖资源瓶颈、服务健康、饱和度和容量趋势，而不仅是单一 CPU 百分比。

---

## 一、监控数据链路

```mermaid
flowchart LR
    A[node_exporter 或应用] --> B[Prometheus 抓取]
    C[日志与审计] --> D[日志平台]
    E[分布式追踪] --> F[Trace 平台]
    B --> G[告警规则]
    D --> G
    G --> H[通知与值班流程]
    B --> I[Grafana 仪表盘]
    D --> I
    F --> I
```

指标回答“发生了什么”，日志回答“为什么发生”，追踪回答“请求经过哪里”。三者应使用主机、服务和追踪 ID 关联。

---

## 二、主机指标

常用 node_exporter 指标包括：

- `node_cpu_seconds_total`: CPU 时间和状态。
- `node_memory_MemAvailable_bytes`: 可用内存。
- `node_filesystem_avail_bytes`: 文件系统剩余容量。
- `node_filesystem_files_free`: inode 剩余数量。
- `node_disk_io_time_seconds_total`: 磁盘 I/O 时间。
- `node_network_receive_drop_total`: 接收丢包。
- `node_load1/5/15`: 平均负载。

基础告警：

```promql
# 可用内存低于 10%
(1 - node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes) > 0.90

# 根分区可用容量低于 10%
node_filesystem_avail_bytes{mountpoint="/"} /
node_filesystem_size_bytes{mountpoint="/"} < 0.10

# inode 可用数量低于 10%
node_filesystem_files_free{fstype!=""} /
node_filesystem_files{fstype!=""} < 0.10
```

告警阈值应结合业务峰值、保留策略和恢复时间，不要只设置绝对值。

---

## 三、服务与进程监控

```bash
# 查看进程状态
systemctl status nginx
systemctl is-active nginx

# 查看监听端口
ss -lntp

# 查看进程限制
cat /proc/1/status | grep -E 'Threads|FDSize'

# 查看进程资源
ps -eo pid,ppid,%cpu,%mem,rss,stat,cmd --sort=-%cpu | head
```

应用监控应包括：

- HTTP 状态码和延迟直方图。
- 队列长度和积压时间。
- 数据库连接池和慢查询。
- 错误重试、超时和熔断次数。
- JVM 堆、GC 或进程级内存指标。
- 线程、goroutine、协程或 worker 进程数量。

健康检查不能只返回 HTTP 200；应区分活性和就绪性。

---

## 四、容量与饱和度

| 资源 | 饱和指标 | 常见误判 |
|:---|:---|:---|
| CPU | 调度延迟、CPU throttling、负载 | CPU 使用率不等于可用容量 |
| 内存 | 可用内存、OOM、swap 回收 | cache 占用不等于内存泄漏 |
| 磁盘 | await、queue depth、IOPS、吞吐 | 大文件顺序读与数据库随机读不同 |
| 网络 | 延迟、丢包、重传、队列丢弃 | ping 正常不代表带宽足够 |
| 文件句柄 | limit、已打开和泄漏趋势 | 大量 socket 不一定是 leak |
| 进程 | 线程、worker、D 状态和 zombie | 进程数峰值不代表业务负载 |

容量告警应结合趋势预测，而不是只在资源耗尽后告警。

---

## 五、告警设计

良好告警应包含：

- 可操作的描述和目标资源。
- 严重级别和影响范围。
- 首次发生、持续时间和恢复条件。
- 运行手册和负责人。
- 关联日志、仪表盘和追踪入口。

避免告警风暴：

- 使用分组和抑制规则。
- 区分重复告警和同一根因告警。
- 使用持续时间和合并窗口。
- 对维护窗口静音并记录原因。
- 不对正常重启、扩缩容或部署过程产生无意义告警。

---

## 六、SLO 与错误预算

```text
可用性 SLO = 成功请求数 / 总请求数
延迟 SLO = 在阈值内完成的请求比例
错误预算 = 1 - SLO
```

示例：

- 月度可用性 SLO 99.9%。
- P95 HTTP 延迟低于 300 ms。
- 业务错误率低于 0.1%。
- SLO 窗口覆盖流量高峰和维护场景。

错误预算消耗达到阈值时应暂停非必要变更，优先解决可靠性问题。

---

## 七、日志与追踪关联

日志和指标应使用相同主机、服务、环境和实例标签。请求日志应包含：

- 追踪 ID 或 correlation ID。
- 用户、租户或会话标识的脱敏版本。
- 请求方法、状态码和延迟。
- 依赖服务、重试和错误类型。
- 不包含密码、令牌或完整敏感请求体。

追踪采样应兼顾故障诊断和存储成本。生产异常请求可采用尾采样，正常请求进行低比例采样。

---

## 八、故障观测流程

```bash
# 查看系统负载和资源
uptime
free -h
df -h
df -i
iostat -xz 1
sar -n DEV 1

# 查看当前告警和服务状态
curl -fsS http://prometheus:9090/api/v1/alerts
systemctl --failed

# 查看最近异常
journalctl -p warning..alert -b
```

排查顺序：

1. 确认影响面、时间范围和业务 SLI。
2. 检查部署、配置或依赖变更。
3. 看指标趋势和饱和点。
4. 查日志、审计和追踪中的共享因果链。
5. 记录修复和恢复数据。
6. 事后补充告警、仪表盘和回归测试。
