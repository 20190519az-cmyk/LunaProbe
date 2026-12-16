<div align="center">

<h1><img src="./docs/images/lunaprobe.svg" width="100%" alt="LunaProbe"></h1>

**一屏掌握全球主机资源与网站可用性。**

**LunaProbe · 月探** 是一款自托管监控面板。部署在 Cloudflare 上，无需为面板单独租用服务器。

[![Agent release](https://img.shields.io/github/v/release/MarSeventh/LunaProbe?label=Agent&color=008f82)](https://github.com/MarSeventh/LunaProbe/releases/latest)
[![Deploy to Cloudflare](https://github.com/MarSeventh/LunaProbe/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/MarSeventh/LunaProbe/actions/workflows/deploy.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-5966c3)](./LICENSE)

简体中文 · [English](./README_EN.md) · [界面预览](#界面预览) · [快速部署](#快速部署) · [备份与升级](#备份与升级) · [反馈问题](https://github.com/MarSeventh/LunaProbe/issues)

</div>

![月探概览：全球主机分布、网站可用率与主机上报覆盖率热力图、最近状态变化](./docs/images/overview-zh.webp)

月探将网站和 API 的可用率、响应时间与全球主机的资源占用集中展示，支持多渠道告警、浏览器 SSH 和公开状态页。仅监控网站和 API 时无需安装 Agent。

## 界面预览

概览把异常网站和离线主机标红置顶。两张热力图分别展示近 24 小时的网站可用率和主机上报覆盖率，每格代表一小时。下方列出最近的故障和恢复时间。

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="./docs/images/hosts-zh.webp"><img src="./docs/images/hosts-zh.webp" width="100%" alt="按分组对比资源占用"></a><br>
      <strong>主机监控</strong>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="./docs/images/status-zh.webp"><img src="./docs/images/status-zh.webp" width="100%" alt="分享指定主机与网站的状态"></a><br>
      <strong>公开状态页</strong>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="./docs/images/websites-zh.webp"><img src="./docs/images/websites-zh.webp" width="100%" alt="查看 30 天可用率和 24 小时响应时间"></a><br>
      <strong>网站监控</strong>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="./docs/images/ssh-zh.webp"><img src="./docs/images/ssh-zh.webp" width="100%" alt="从主机卡片打开终端排查问题"></a><br>
      <strong>浏览器 SSH</strong>
    </td>
  </tr>
</table>

点击图片可查看大图。截图中的主机、指标和终端输出均为演示数据。

## 快速部署

准备一个 Cloudflare 账户，先 [Fork LunaProbe](https://github.com/MarSeventh/LunaProbe/fork)，再到自己的仓库启用 GitHub Actions。部署完成后，Cloudflare Workers 运行面板和定时检查，D1 保存监控数据。

### 1. 配置 Cloudflare

1. 创建 **D1 数据库**，记下数据库名称和 ID。
2. 在 **Workers & Pages** 创建一个空白 Worker。在自己的仓库中，把 [wrangler.toml](./wrangler.toml) 顶部的 `name` 改成这个 Worker 的名称，保留 D1 占位符。
3. 在本机运行下面的命令 **两次**，分别生成两个不同的密钥，每个密钥都是 64 位小写十六进制字符串。

```bash
openssl rand -hex 32
```

打开该 Worker 的 **Settings → Variables and Secrets**，添加以下两项，类型均选 **Secret**，然后保存并部署。

| Worker 密钥 | 用途 |
| --- | --- |
| `JWT_SECRET` | 面板登录和 SSH 连接验证 |
| `AGENT_SECRET` | 主机首次注册验证 |

这两个密钥只填在 Cloudflare，不要提交到代码仓库或填入 GitHub Actions。请另外妥善保存一份。

### 2. 配置 GitHub Actions

打开 **你的 Fork → Settings → Secrets and variables → Actions → New repository secret**，添加以下四项：

| Repository secret | 填写内容 |
| --- | --- |
| `CF_ACCOUNT_ID` | Cloudflare 账户 ID，不是域名的 Zone ID |
| `CF_API_TOKEN` | 有权读取和部署目标 Worker 的 Cloudflare API 令牌 |
| `D1_DATABASE_NAME` | 第一步创建的数据库名称 |
| `D1_DATABASE_ID` | 同一数据库的 ID |

在 **Actions → Deploy to Cloudflare → Run workflow** 选择 `main`。以后向 `main` 推送也会触发[部署工作流](./.github/workflows/deploy.yml)。完成后，在 Cloudflare 打开该 Worker 的 HTTPS 地址。

### 3. 首次登录

首次访问会自动初始化数据库，无需手动导入 SQL。

> [!IMPORTANT]
> 新面板的默认账号是 `admin`，密码是 `admin123`。请先限制面板访问，登录后立即在 **设置 → 个人资料** 修改密码，再到 **设置 → 用户管理** 确认是否允许新用户注册。

## 备份与升级

升级前请创建完整备份，保留原 Worker 名称、密钥和 D1 绑定。部署后数据库会自动更新。

备份文件不包含 Worker 密钥和部署配置，请单独保存。备份密码丢失后无法找回。**恢复会覆盖当前账号和数据，精简备份还会清空历史记录。**

## 致谢

浏览器终端使用 [EdgeSSH](https://github.com/aozorae/EdgeSSH) 的 SSH 协议代码（[许可](./frontend/public/licenses/EdgeSSH.txt)）、[xterm.js](https://xtermjs.org/) 和 [JetBrains Mono](https://www.jetbrains.com/lp/mono/)（[许可](./frontend/public/licenses/Terminal-and-font.txt)）。地球数据来自 [Natural Earth](https://www.naturalearthdata.com/)，国旗图标来自 [flag-icons](https://github.com/lipis/flag-icons)（[许可](./frontend/public/licenses/flag-icons.txt)）。

## 许可证与二次开发声明

LunaProbe（月探）由 [MarSeventh](https://github.com/MarSeventh) 基于 [zaunist/xugou](https://github.com/zaunist/xugou) 二次开发并独立维护，沿用 [MIT 许可证](./LICENSE)，保留原项目版权声明。感谢原作者和所有贡献者。
