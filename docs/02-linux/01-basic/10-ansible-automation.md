---
title: Linux Ansible 配置自动化
hide_title: true
sidebar_label: Ansible 配置自动化
sidebar_position: 9
---

## Linux Ansible 配置自动化

Ansible 使用声明式任务和幂等模块批量管理主机。生产环境应把 inventory、变量、角色和密钥分离，并在变更前执行语法、差异和安全检查。

---

## 一、核心组件

```mermaid
flowchart LR
    A[控制节点] --> B[Inventory 主机清单]
    A --> C[Playbook 任务编排]
    C --> D[Role 可复用配置]
    C --> E[Variables 与 Vault]
    A --> F[SSH 或受控连接]
    F --> G[目标主机模块执行]
```

常用目录：

```text
inventory/
  production.yml
  staging.yml
group_vars/
host_vars/
roles/
playbooks/
ansible.cfg
```

---

## 二、安装与配置

```bash
# Debian / Ubuntu 安装示例
sudo apt install ansible

# RHEL 系安装示例
sudo dnf install ansible-core

# 查看版本
ansible --version

# 测试 SSH 可达性
ansible all -i inventory/production.yml -m ping
```

推荐配置：

```ini
# ansible.cfg
[defaults]
inventory = inventory/production.yml
roles_path = roles
host_key_checking = True
retry_files_enabled = False
stdout_callback = yaml

[privilege_escalation]
become = True
become_method = sudo
```

生产环境不应关闭 SSH host key checking，除非使用受控的已知主机密钥机制替代。

---

## 三、Inventory

```yaml
# inventory/production.yml
all:
  vars:
    ansible_user: deploy
    ansible_python_interpreter: /usr/bin/python3

  children:
    web:
      hosts:
        web01:
          ansible_host: 192.168.10.11
        web02:
          ansible_host: 192.168.10.12

    database:
      hosts:
        db01:
          ansible_host: 192.168.10.21
```

使用分组表达业务角色，而不是把环境、机房、版本和职责混在同一层级。

---

## 四、Playbook

```yaml
# playbooks/web.yml
- name: Configure web hosts
  hosts: web
  become: true
  vars:
    nginx_port: 80

  tasks:
    - name: Install nginx
      ansible.builtin.package:
        name: nginx
        state: present

    - name: Enable nginx
      ansible.builtin.service:
        name: nginx
        enabled: true
        state: started

    - name: Create application directory
      ansible.builtin.file:
        path: /srv/app
        state: directory
        owner: deploy
        group: deploy
        mode: "0755"
```

执行：

```bash
# 语法检查
ansible-playbook -i inventory/production.yml playbooks/web.yml --syntax-check

# 差异预览
ansible-playbook -i inventory/production.yml playbooks/web.yml --check --diff

# 限制主机
ansible-playbook -i inventory/production.yml playbooks/web.yml --limit web01

# 正式执行
ansible-playbook -i inventory/production.yml playbooks/web.yml
```

---

## 五、幂等性与安全变量

```yaml
- name: Deploy configuration
  ansible.builtin.template:
    src: nginx.conf.j2
    dest: /etc/nginx/nginx.conf
    owner: root
    group: root
    mode: "0644"
  notify: Reload nginx

handlers:
  - name: Reload nginx
    ansible.builtin.service:
      name: nginx
      state: reloaded
```

敏感变量应使用 Ansible Vault：

```bash
ansible-vault encrypt_string 'database-password' --name 'db_password'
ansible-vault view group_vars/production.yml
```

不要把 Vault 密钥提交到仓库，也不要把解密文件放在共享目录中长期保存。

---

## 六、配置变更流程

```mermaid
flowchart TD
    A[编写 inventory 与 role] --> B[语法检查]
    B --> C[本地或测试环境执行]
    C --> D[Check + Diff 预览]
    D --> E[金丝雀或分批执行]
    E --> F[验证服务与监控]
    F --> G{通过?}
    G -- 是 --> H[继续剩余主机]
    G -- 否 --> I[停止并回滚]
```

生产执行应使用分批、串行和超时：

```bash
ansible-playbook -i inventory/production.yml playbooks/web.yml \
  --limit web --serial 1 --forks 5
```

---

## 七、常见排查

```bash
# 查看主机变量
ansible-inventory -i inventory/production.yml --host web01

# 查看 inventory 图
ansible-inventory -i inventory/production.yml --graph

# 列出模块参数
ansible-doc ansible.builtin.service

# 输出详细日志
ansible-playbook -vvv -i inventory/production.yml playbooks/web.yml
```

常见问题：

- SSH 权限失败：检查用户、sudo、密钥和 host key。
- Python 模块失败：确认目标 Python 路径和依赖。
- 配置未生效：检查变量优先级、模板或 handler。
- 部分主机失败：使用 `--limit` 缩小范围并查看失败事件。
- 并行覆盖：串行执行、状态锁和幂等模块。
