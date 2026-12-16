<div align="center">

<h1><img src="./docs/images/lunaprobe.svg" width="100%" alt="LunaProbe"></h1>

**一屏掌握全球主机资源与网站可用性。**

**LunaProbe · 月探** 是一款自托管监控面板。部署在 Cloudflare 上，无需为面板单独租用服务器。

[![Agent release](https://img.shields.io/github/v/release/MarSeventh/LunaProbe?label=Agent&color=008f82)](https://github.com/MarSeventh/LunaProbe/releases/latest)
[![Deploy to Cloudflare](https://github.com/MarSeventh/LunaProbe/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/MarSeventh/LunaProbe/actions/workflows/deploy.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-5966c3)](./LICENSE)

简体中文 · [English](./README_EN.md) · [快速部署](#快速部署) · [监控网站](#监控网站) · [接入主机](#接入主机) · [备份与升级](#备份与升级) · [反馈问题](https://github.com/MarSeventh/LunaProbe/issues)

</div>

![月探概览：全球主机分布、网站可用率与主机上报覆盖率热力图、最近状态变化](./docs/images/overview-zh.webp)

添加网址就能监控网站和 API，**无需安装 Agent**。在服务器上安装 `luna-agent` 后，网站变慢时就能对照响应时间和主机负载，直接从主机卡片打开 SSH 终端排查。服务中断、恢复或资源占用超过阈值时，月探会通过你选定的渠道通知你。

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

## 监控网站

1. 打开 **网站 → 创建监控**，填写名称和 URL，设置检查间隔和预期状态码。检查 API 时还可以指定请求方法、请求头、请求体和超时时间。
2. 在 **网站分组** 中选择已有目录或新建目录。例如，把 `API` 和 `Web` 放进 `Luna` 目录，就能在侧栏一起查看。
3. 保存后，在网站详情中点击 **手动检查** 验证配置。选择网站即可查看近 30 天的可用率和近 24 小时的响应时间。

## 接入主机

在 **主机 → 添加客户端** 为每台主机单独生成安装命令，并在 **24 小时内**完成首次注册。Agent 后续上报仍会使用命令中的令牌，请勿公开完整命令或服务配置。

- **Linux**：在主机上运行安装命令。使用 systemd 的主机可自动安装并启动服务。
- **macOS**：执行安装命令后，按提示手动启动 Agent。
- **Windows**：从 [Releases](https://github.com/MarSeventh/LunaProbe/releases/latest) 下载匹配的 `.exe`，按 [Agent 安装指南](./agent/README.md#安装和首次注册) 启动。

无法直连 GitHub 时，可使用[下载代理](./agent/README.md#github-下载代理)。请只使用可信的代理。

收到首次上报后，主机卡片会显示 CPU、内存、磁盘和网络数据。打开 **更多操作 → 设置分组** 整理主机，点击 **调整排序** 改变显示顺序。分组和顺序会在设备间同步。

### 在地图上定位主机

在概览中旋转、缩放地球，或按 <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>K</kbd> 搜索主机、网站、分组、地区或 IP。地球连线仅用于展示，不代表实际网络流量。

月探根据 Agent 的出口 IP 识别大致位置。使用代理时，地图可能显示代理所在地。在主机卡片的 **更多操作 → 编辑客户端** 中可手动修改国家或地区、城市和坐标，也可以切回自动识别。

### 在浏览器中连接 SSH

管理员通过 HTTPS 登录后，点击自己主机卡片上的终端图标，填写 SSH 用户名、端口（默认 `22`）和密码或私钥。**首次连接或指纹变化时，请通过可信渠道核对主机指纹。** 浏览器只记住指纹，SSH 凭据不会写入数据库或面板备份。

<details>
<summary>主机在线，为什么连不上 SSH？</summary>

Agent 能主动上报，不代表 Worker 能从公网连回主机。请确认上报的出口 IP 和 SSH 端口可达，并检查防火墙和端口映射。修改地图位置不会改变 SSH 连接地址。

</details>

## 接收告警与分享状态

- **接收告警**：在 **设置 → 通知 → 渠道** 添加 Telegram、飞书、企业微信或 Resend 邮件渠道。进入 **通知设置**，启用通知并选择渠道和事件。可以统一设置，也可以为单个网站或主机指定规则。想知道主机何时恢复，请勾选「客户端恢复在线时发送通知」。
- **分享状态**：在 **设置 → 状态页** 填写标题和说明，勾选要公开的主机和网站，预览后分享链接。公开页面不显示主机 IP 和位置，请避免在显示名称中包含敏感信息。

## 备份与升级

管理员通过 HTTPS 打开 **设置 → 备份与恢复**，选择备份方式，验证登录密码，再设置至少 12 个字符的备份密码。浏览器会加密并下载 `.lunaprobe` 文件。

- **完整备份**：保存账号、主机、监控、通知、状态页、系统设置及现有历史记录，适合升级前或迁移面板时使用。
- **精简备份**：保留账号、主机和配置，不含历史记录。

备份密码丢失后无法找回，请与文件分开保管。Worker 密钥和部署配置不在备份中，需单独保存。

### 恢复数据

> [!WARNING]
> 恢复会覆盖当前面板的所有账号和数据。使用精简备份还会清空现有历史记录。

1. 在 **从文件恢复** 中选择可信的备份文件，输入备份密码，点击 **校验并预览**。
2. 核对账号、主机和网站数量，输入当前管理员密码，下载并保存恢复前的完整副本。
3. 点击 **确认覆盖并恢复**。完成后，所有用户需要用备份中的账号重新登录。若需撤销，可恢复刚下载的副本。

如果备份超过 128 MiB 或面板提示数据过大，请改用 D1 原生导出。

### 升级面板

先做完整备份，再将上游更新同步到自己的 `main` 分支。保留原 Worker 名称、密钥和 D1 绑定，部署后数据库会自动更新。上报地址不变时，已注册的 Agent 无需重装。

[更新 Agent](./agent/README.md#维护) · [卸载 Agent](./agent/README.md#卸载)

## 致谢

浏览器终端使用 [EdgeSSH](https://github.com/aozorae/EdgeSSH) 的 SSH 协议代码（[许可](./frontend/public/licenses/EdgeSSH.txt)）、[xterm.js](https://xtermjs.org/) 和 [JetBrains Mono](https://www.jetbrains.com/lp/mono/)（[许可](./frontend/public/licenses/Terminal-and-font.txt)）。地球数据来自 [Natural Earth](https://www.naturalearthdata.com/)，国旗图标来自 [flag-icons](https://github.com/lipis/flag-icons)（[许可](./frontend/public/licenses/flag-icons.txt)）。

## 许可证与二次开发声明

LunaProbe（月探）由 [MarSeventh](https://github.com/MarSeventh) 基于 [zaunist/xugou](https://github.com/zaunist/xugou) 二次开发并独立维护，沿用 [MIT 许可证](./LICENSE)，保留原项目版权声明。感谢原作者和所有贡献者。
