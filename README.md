# Xugo Monitor · XUGOU 二改版

<div align="center">

![XUGOU Logo](frontend/public/logo.svg)

XUGOU 是一个基于 CloudFlare 的轻量化系统监控平台，提供系统监控和状态页面功能。

[English](./README_EN.md) | 简体中文

</div>

## 项目来源

本仓库由 [MarSeventh](https://github.com/MarSeventh) 基于 [zaunist/xugou](https://github.com/zaunist/xugou) 二次开发，独立维护。感谢原作者和所有贡献者。项目沿用 MIT 许可证，保留原项目版权声明。

二改版支持服务器手动分组和组内排序，布局保存在 D1。主机卡片采用多列布局，用圆环展示 CPU、内存和磁盘使用率。网站监控增加了目录、暂停、重试状态和错误详情。

## ✨ 核心特性

- 🖥️ **系统监控**
  - 实时监控 CPU、内存、磁盘、网络等系统指标
  - 支持自定义监控间隔
  - 全平台支持（agent由go编写，理论上go能编译的平台都可以支持）

- 🌐 **HTTP 监控**
  - 支持 HTTP/HTTPS 接口监控
  - 自定义请求方法、头部和请求体
  - 响应时间、状态码和内容检查

- 📊 **数据可视化**
  - 实时数据图表展示
  - 自定义仪表盘

- 🌍 **状态页面**
  - 自定义状态页面
  - 支持多监控项展示
  - 响应式设计

- 👥 **用户管理**
  - 支持新用户注册
  - 支持多用户管理
  - 可分配不同权限

## 🏗️ 系统架构

XUGOU 采用现代化的系统架构，包含以下组件：

- **Agent**: 轻量级系统监控客户端
- **Backend**: 基于 Hono 开发的后端服务，支持部署在 Cloudflare Workers 上
- **Frontend**: 基于 React + TypeScript 的现代化前端界面

## 🚀 快速开始

### 部署面板

1. 在 Cloudflare 创建 D1 数据库，按需修改 [wrangler.toml](./wrangler.toml) 中的 Worker 名称。
2. 在 GitHub 仓库的 Settings → Secrets and variables → Actions 中配置 `CF_ACCOUNT_ID`、`CF_API_TOKEN`、`D1_DATABASE_NAME` 和 `D1_DATABASE_ID`。请勿把真实值写入仓库。
3. 在 Actions 里运行 **Deploy to Cloudflare**。向 `main` 推送也会触发部署。Worker 首次收到 API 请求时会初始化 D1。
4. 首次登录使用 `admin` 和 `admin123`。请在对外开放面板前修改初始密码，并在通知设置中确认所有接收渠道都由你控制。

### 安装 Agent

在「主机监控 → 添加客户端」中复制安装命令。请妥善保管命令中的注册令牌。脚本和二进制均由本仓库提供，详见 [Agent 安装与更新](./agent/README.md)。

[最新版本](https://github.com/MarSeventh/xugo-monitor/releases/latest) 包含 Linux、macOS 和 Windows 的 AMD64、ARM64 安装包，以及 `SHA256SUMS`。维护者首次使用前需推送一个 `v` 开头的版本标签，由 [GitHub Actions](./.github/workflows/build.yml) 自动构建并发布。仅在分支上手动运行构建会生成 Actions 构件，不会发布正式版。

## 许可证

[MIT](./LICENSE) · Copyright (c) 2024 XUGOU
