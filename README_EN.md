<div align="center">

<h1><img src="./docs/images/lunaprobe.svg" width="100%" alt="LunaProbe"></h1>

**Server resources and website uptime across the globe, at a glance.**

**LunaProbe** is a self-hosted monitoring dashboard that runs on Cloudflare. No dedicated server required.

[![Agent release](https://img.shields.io/github/v/release/MarSeventh/LunaProbe?label=Agent&color=008f82)](https://github.com/MarSeventh/LunaProbe/releases/latest)
[![Deploy to Cloudflare](https://github.com/MarSeventh/LunaProbe/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/MarSeventh/LunaProbe/actions/workflows/deploy.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-5966c3)](./LICENSE)

[简体中文](./README.md) · English · [Quick start](#quick-start) · [Monitor a website](#monitor-a-website) · [Connect a host](#connect-a-host) · [Backups and upgrades](#backups-and-upgrades) · [Report an issue](https://github.com/MarSeventh/LunaProbe/issues)

</div>

![LunaProbe overview with a globe of hosts, hourly heatmaps for website uptime and host reporting coverage, and recent status changes](./docs/images/overview-en.webp)

Monitor websites and APIs with just a URL. **No agent required.** Install `luna-agent` on your servers to compare response times with host load and open an SSH terminal from a host card. Get alerts for outages, recoveries and high resource usage.

## Screenshots

The overview puts failing sites and offline hosts first, highlighted in red. Two heatmaps show website availability and host reporting coverage over the past 24 hours. Each square represents one hour. Recent outages and recoveries appear below each heatmap.

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="./docs/images/hosts-en.webp"><img src="./docs/images/hosts-en.webp" width="100%" alt="Compare resource usage by group"></a><br>
      <strong>Host monitoring</strong>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="./docs/images/status-en.webp"><img src="./docs/images/status-en.webp" width="100%" alt="Choose which sites and hosts to share"></a><br>
      <strong>Public status page</strong>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="./docs/images/websites-en.webp"><img src="./docs/images/websites-en.webp" width="100%" alt="Track 30 days of uptime and 24 hours of latency"></a><br>
      <strong>Website monitoring</strong>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="./docs/images/ssh-en.webp"><img src="./docs/images/ssh-en.webp" width="100%" alt="Open a terminal from a host card"></a><br>
      <strong>Browser SSH</strong>
    </td>
  </tr>
</table>

Click an image to enlarge it. Hosts, metrics and terminal output are simulated.

## Quick start

Create a Cloudflare account, [fork LunaProbe](https://github.com/MarSeventh/LunaProbe/fork) and enable GitHub Actions in your fork. A Cloudflare Worker runs the dashboard and scheduled checks. D1 stores your monitoring data.

### 1. Configure Cloudflare

1. Create a **D1 database** and note its name and database ID.
2. In **Workers & Pages**, create a blank Worker. In your fork, set `name` at the top of [wrangler.toml](./wrangler.toml) to that Worker's name. Leave the D1 placeholders intact.
3. Run the following command locally **twice** to generate two different secrets, each with 64 lowercase hexadecimal characters.

```bash
openssl rand -hex 32
```

Open the Worker's **Settings → Variables and Secrets**, add both values as **Secret** entries, then save and deploy.

| Worker secret | Purpose |
| --- | --- |
| `JWT_SECRET` | Dashboard sign-in and SSH authorization |
| `AGENT_SECRET` | Initial host registration |

Set these secrets in Cloudflare only. Keep a secure copy separate from your repository and GitHub Actions.

### 2. Configure GitHub Actions

In **your fork → Settings → Secrets and variables → Actions → New repository secret**, add the following:

| Repository secret | Value |
| --- | --- |
| `CF_ACCOUNT_ID` | Cloudflare account ID, not a domain's zone ID |
| `CF_API_TOKEN` | Cloudflare API token with permission to read and deploy the target Worker |
| `D1_DATABASE_NAME` | Database name from step 1 |
| `D1_DATABASE_ID` | ID of that same database |

Go to **Actions → Deploy to Cloudflare → Run workflow** and select `main`. Future pushes to `main` also run the [deployment workflow](./.github/workflows/deploy.yml). When it finishes, open the Worker's HTTPS URL in Cloudflare.

### 3. Sign in

LunaProbe initializes the database on first use. No SQL import is required.

> [!IMPORTANT]
> A new dashboard starts with username `admin` and password `admin123`. Restrict access during setup. Change the password immediately under **Settings → Profile**, then review registration under **Settings → User Management**.

## Monitor a website

1. Go to **Sites → Create Monitor**. Enter a name, URL, check interval and expected status code. For APIs, you can also set the request method, headers, body and timeout.
2. Under **Group**, choose an existing folder or create one. For example, put `API` and `Web` in a folder called `Luna` to see them together in the sidebar.
3. Save the monitor and run a manual check from the site details. Select a site to see 30 days of uptime and 24 hours of response times.

## Connect a host

Under **Hosts → Add Agent**, generate a separate installation command for each host. Complete registration within **24 hours**. The agent keeps using the token to report metrics, so keep the command and service configuration private.

- **Linux**: Run the command on your host. On systems with systemd, the installer can set up and start the service automatically.
- **macOS**: Run the command, then follow the instructions to start the agent manually.
- **Windows**: Download the matching `.exe` from [Releases](https://github.com/MarSeventh/LunaProbe/releases/latest) and follow the [agent guide (Chinese)](./agent/README.md#安装和首次注册).

If you can't reach GitHub directly, use a trusted [download proxy](./agent/README.md#github-下载代理).

After the first report, the host card shows CPU, memory, disk and network metrics. Use **More actions → Set Group** to organize hosts and **Reorder** to move them. Groups and ordering sync across devices.

### Locate a host

Rotate or zoom in on the globe, or press <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>K</kbd> to find a host, website, group, region or IP. The arcs on the globe do not represent measured traffic.

LunaProbe estimates location from the agent's public IP. If the agent uses a proxy, you may see the proxy's location. Choose **More actions → Edit Agent** on a host card to set the country, city and coordinates or switch back to automatic detection.

### Connect over SSH

Sign in as an administrator over HTTPS and click the terminal icon on one of your host cards. Enter the SSH username, port (default `22`) and password or private key. **Verify the host fingerprint through a trusted channel on first use and whenever it changes.** The browser remembers only the fingerprint. SSH credentials are not saved in the database or dashboard backups.

<details>
<summary>Why is my host online but SSH won't connect?</summary>

The agent sends outbound reports. For SSH, the Worker needs to reach the host's reported public IP and SSH port. Check the IP address, firewall and port forwarding. Editing the map location won't change the SSH destination.

</details>

## Alerts and public status

- **Receive alerts**: Add Telegram, Feishu, WeCom or Resend email under **Settings → Notifications → Channels**. In **Notification Settings**, enable notifications and select your channels and events. Set defaults for all monitors or customize rules for individual sites and hosts. Enable recovery alerts to hear when a host comes back online.
- **Share a status page**: Under **Settings → Status Page**, enter a title and description, choose the hosts and sites to publish, then preview the page and share its link. Public pages omit host IP addresses and locations. Keep sensitive information out of display names.

## Backups and upgrades

Sign in as an administrator over HTTPS and open **Settings → Backup & restore**. Choose a backup mode, verify your login password and set a backup passphrase of at least 12 characters. Your browser encrypts and downloads a `.lunaprobe` file.

- **Full backup** includes accounts, hosts, monitors, notifications, status pages, system settings and retained history. Use it before an upgrade or a move to another instance.
- **Configuration only** includes accounts, hosts and settings without history.

Store the passphrase separately from the file. It cannot be recovered. Keep separate copies of your Worker secrets and deployment settings, which are not included in the backup.

### Restore your data

> [!WARNING]
> Restoring a backup replaces all accounts and data on the current dashboard. A configuration-only restore also clears existing history.

1. Under **Restore from file**, select a trusted backup, enter the passphrase and click **Verify & preview**.
2. Check the account, host and site counts. Enter your current administrator password and save a full copy of the current data.
3. Click **Replace & restore**. Everyone must sign in again using an account from the backup. To undo the restore, use the safety copy you just saved.

For backups over 128 MiB or if the dashboard reports a size limit, use D1's native export instead.

### Upgrade the dashboard

Make a full backup, then sync upstream changes to your fork's `main` branch. Keep your existing Worker name, secrets and D1 binding. LunaProbe updates the database automatically after deployment. Registered agents don't need to be reinstalled if the reporting URL stays the same.

[Update the agent](./agent/README.md#维护) · [Uninstall the agent](./agent/README.md#卸载)

## Acknowledgements

The browser terminal uses SSH code adapted from [EdgeSSH](https://github.com/aozorae/EdgeSSH) ([licenses](./frontend/public/licenses/EdgeSSH.txt)), [xterm.js](https://xtermjs.org/) and [JetBrains Mono](https://www.jetbrains.com/lp/mono/) ([licenses](./frontend/public/licenses/Terminal-and-font.txt)). Map data comes from [Natural Earth](https://www.naturalearthdata.com/) and flags from [flag-icons](https://github.com/lipis/flag-icons) ([license](./frontend/public/licenses/flag-icons.txt)).

## License and attribution

LunaProbe is an independent fork of [zaunist/xugou](https://github.com/zaunist/xugou), maintained by [MarSeventh](https://github.com/MarSeventh). It retains the original [MIT license](./LICENSE) and copyright notice. Thanks to the original author and all contributors.
