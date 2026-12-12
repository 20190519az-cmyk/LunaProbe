<div align="center">

<img src="./frontend/public/logo.svg" width="92" height="92" alt="LunaProbe">

# LunaProbe · 月探

在 Cloudflare 上自托管的网站与服务器监控面板

简体中文 · [English](./README_EN.md) · [Agent 使用指南](./agent/README.md) · [下载最新版](https://github.com/MarSeventh/LunaProbe/releases/latest)

</div>

LunaProbe 把网站可用性和主机资源放在同一个仪表盘上。只监控网站时，无需安装客户端。想查看服务器负载时，再在对应主机上运行 `luna-agent`。前端和 API 由同一个 Cloudflare Worker 提供，数据保存在 D1。

## 功能

| 场景 | 可以做什么 |
| --- | --- |
| 网站监控 | 按目录管理 HTTP 接口，设置请求方法、请求头和请求体，查看响应时间、重试状态和错误详情 |
| 主机监控 | 按用途或地区分组，手动调整顺序。多列卡片用圆环展示 CPU、内存和磁盘占用，分组和排序保存在 D1 |
| 全球概览 | 在交互地球上查看主机，拖动旋转、缩放或定位节点。用 `⌘ / Ctrl + K` 搜索主机、地区、IP 和网站 |
| SSH 终端 | 管理员从主机卡片或详情页连接 SSH，支持密码和私钥认证 |
| 告警 | 配置离线、恢复和资源阈值通知，支持 Telegram、飞书、企业微信和 Resend 邮件 |
| 公开状态页 | 选择要展示的网站和主机，设置标题和说明，将状态页链接分享给访客 |

## 部署面板

需要一个 Cloudflare 账户和一个可运行 GitHub Actions 的仓库。部署前请确认你有权限管理目标 Worker 和 D1。

### 1. 准备 Cloudflare 资源

1. 在 Cloudflare 控制台创建 D1 数据库，记下名称和数据库 ID。
2. 在 **Workers & Pages** 创建一个空白 Worker，名称与 [wrangler.toml](./wrangler.toml) 中的 `name` 一致。已有实例请沿用原 Worker 和数据库，避免切换到空环境。
3. 在该 Worker 的 **Settings → Variables and Secrets** 中添加以下两个 **Secret**，保存并部署。为每个密钥在本机分别运行一次 `openssl rand -hex 32`，每次生成 64 位小写十六进制字符串。

| Worker Secret | 用途 |
| --- | --- |
| `JWT_SECRET` | 签发和验证面板登录凭据 |
| `AGENT_SECRET` | 签发和验证 Agent 首次注册令牌 |

两个值必须不同。不要使用普通文本变量，也不要把密钥写入 Git 或 GitHub Actions。后续向同一个 Worker 部署时，Wrangler 会保留这两个 Secret。

### 2. 配置 GitHub Actions

进入仓库 **Settings → Secrets and variables → Actions → New repository secret**，添加以下四项。

| Repository secret | 填写内容 |
| --- | --- |
| `CF_ACCOUNT_ID` | 目标 Cloudflare 账户 ID |
| `CF_API_TOKEN` | 有权读取并部署目标 Worker 的 Cloudflare API 令牌 |
| `D1_DATABASE_NAME` | D1 数据库名称 |
| `D1_DATABASE_ID` | D1 数据库 ID |

在 **Actions → Deploy to Cloudflare → Run workflow** 选择 `main`，或者推送到 `main`。[部署工作流](./.github/workflows/deploy.yml) 会检查 Worker 的 Secret 名称，无法读取或校验密钥值。若提示缺少 Secret，请确认目标账户、Worker 名称以及变量类型。

### 3. 首次使用

1. 访问 Worker 地址。首次 API 请求会自动创建表并执行尚未应用的迁移，无需手工导入 SQL。
2. 新数据库的初始账号为 `admin`，密码为 `admin123`。**在开放访问前立即修改密码**，并检查用户注册开关和通知渠道。
3. 添加一个网站，等候下一次定时检查。默认 Cron 每分钟触发一次。需要主机数据时，按下节安装 Agent。

## 接入服务器

在 **主机监控 → 添加客户端** 中复制安装命令，在目标主机上执行。每台主机使用单独的令牌，须在 **24 小时** 内完成首次注册。注册后仍会用它上报数据，请勿分享命令、终端截图或服务配置。

[安装脚本](./install-agent.sh) 从本仓库的 GitHub Releases 下载程序并校验 SHA-256。提供 Linux、macOS 和 Windows 的 AMD64 / ARM64 版本。Linux 可自动注册 systemd 服务，其他平台的启动、更新和卸载方式见 [Agent 指南](./agent/README.md)。

> 下载需要目标主机能访问安装脚本和 Release。私有仓库不支持匿名一键安装。维护者可推送 `v` 开头的版本标签，由 [发布工作流](./.github/workflows/build.yml) 构建六个程序和 `SHA256SUMS`。自行维护分支时，请同步修改面板中的脚本地址和脚本中的下载地址。

## 主机位置与 SSH

升级后的首次 API 请求自动执行迁移 `0010`。已有 Agent 无需升级，下次上报时 Worker 从 Cloudflare 请求中获取出口 IP 和大致位置，保存在 D1，不调用第三方定位服务。若使用代理，显示的是代理出口。在 **主机 → 更多 → 编辑客户端** 可修改国家或地区、城市和坐标，切回自动识别即可使用最新上报位置。地球连线是视觉效果，不代表实测网络流量。公开状态页不展示主机 IP 和定位信息。

管理员通过 HTTPS 打开面板，点击主机卡片上的终端图标，填写 SSH 用户名、端口（默认 22）和密码或私钥。首次连接请通过可信渠道核对 SHA256 主机指纹。指纹变化时先确认服务器是否更换了主机密钥。浏览器只记住指纹，SSH 凭据不写入 D1、浏览器存储或面板备份。

Worker 使用 30 秒有效的连接票据，将 WebSocket 转发到该管理员名下主机的上报出口 IP。手动定位不会改变连接目标。服务器须允许 Cloudflare Workers 通过公网 TCP 访问对应端口；内网地址、共享代理出口或未映射端口的 NAT 主机无法直连。单次连接最长 4 小时，刷新页面、网络中断或服务端发起密钥重协商时需重新连接。

SSH 协议代码改编自 [EdgeSSH](https://github.com/aozorae/EdgeSSH)，保留 [Apache 2.0 及相关许可](./frontend/public/licenses/EdgeSSH.txt)。终端使用 [xterm.js](https://xtermjs.org/)，地球数据来自 [Natural Earth](https://www.naturalearthdata.com/)。

## 手动备份与恢复

管理员通过 HTTPS 打开 **设置 → 备份与恢复**，验证当前管理员登录密码，另设至少 12 个字符的备份密码。浏览器使用 PBKDF2-SHA256（60 万次迭代、随机盐）派生密钥，用 AES-256-GCM 加密并下载 `.lunaprobe` 文件。备份密码不发送给服务器，丢失无法找回，请与文件分开保存。

- 完整备份包含用户、密码哈希、Agent 令牌和布局、监控、通知配置、状态页、系统设置及现有历史记录。精简备份不含历史指标、每日统计和通知历史。
- 只恢复可信文件。浏览器解密后会向当前 Worker 提交配置，校验数据库结构。核对预览信息，验证当前管理员密码，保存恢复前完整副本（使用同一备份密码）。
- **恢复会替换全部业务数据，精简恢复会清空历史。** 请在低峰时操作，副本生成后的写入不会保留。最终写入在一个 D1 事务内完成，失败自动回滚。响应中断时先刷新核实。成功后所有用户需重新登录；要撤销可再次恢复先前的副本。
- 跨环境恢复要求表结构一致。迁移记录、部署配置和 Worker Secrets 不会被覆盖，请单独保管。上报域名不变时，备份内已注册的 Agent 无需重装。
- 文件上限 128 MiB，配置总计 4 MiB，单张配置表或单条明细上限 1.5 MB。受浏览器内存和 D1 配额限制，大库建议使用 D1 原生导出。迁移 0009 自动创建历史分片暂存表；恢复完成后清空本次分片，中断残留由定时任务清理。

## 从旧版升级

- 先备份 D1，在原 Worker 上配置两个 Secret，再部署新代码。品牌和签名调整不需要额外的数据库迁移。
- 升级后重新登录，重新生成未使用的安装命令。已注册的 Agent 无需重装，轮换签名密钥也不会撤销数据库中的设备令牌。
- 检查历史通知渠道是否都由自己控制。不要回滚到使用 Worker 版本 ID 签名的旧代码。

## 本地开发

使用 Node.js 22、pnpm 9。只有构建 Agent 时才需要 Go 1.24 或更高版本。将独立的开发密钥写入根目录的 `.dev.vars`，每行一项，名称与 Worker Secret 相同。不要提交该文件。

```bash
pnpm install --frozen-lockfile
pnpm run build:frontend
pnpm --dir backend exec wrangler dev --config ../wrangler.toml --local --port 8787
```

另开终端运行 `pnpm run dev:frontend`，访问 [localhost:5173](http://localhost:5173)。Vite 将 `/api` 转发至本地 Worker。使用本地 D1，不要填入生产凭据。

## 许可证与二次开发声明

LunaProbe（月探）由 [MarSeventh](https://github.com/MarSeventh) 基于 [zaunist/xugou](https://github.com/zaunist/xugou) 二次开发并独立维护。主要改动包括主机分组和手动排序、资源圆环卡片、网站监控目录、独立签名密钥及 Agent 发布流程。感谢原作者和所有贡献者。项目沿用 [MIT 许可证](./LICENSE)，保留原项目版权声明。
