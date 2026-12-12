<div align="center">

<img src="./frontend/public/logo.svg" width="92" height="92" alt="LunaProbe">

# LunaProbe

Self-hosted website and server monitoring on Cloudflare

[简体中文](./README.md) · English · [Agent guide (中文)](./agent/README.md) · [Latest release](https://github.com/MarSeventh/LunaProbe/releases/latest)

</div>

LunaProbe tracks website uptime and host resources in one dashboard. Website checks run on Cloudflare without an agent. To collect host metrics, run `luna-agent` on each server. A single Worker serves the frontend and API, with D1 for storage.

## Features

| Area | What you can do |
| --- | --- |
| Websites | Organize HTTP checks into folders, set methods, headers and request bodies, and inspect latency, retries and errors. |
| Servers | Group and reorder hosts across devices. Compare CPU, memory and disk usage on compact cards with circular gauges. D1 stores your layout. |
| Overview | Rotate the globe, zoom in or focus on a host. Search by server, region, IP or website with `⌘ / Ctrl + K`. |
| SSH terminal | Administrators can open a browser terminal from a server card or its details. |
| Alerts | Receive outage, recovery and resource threshold notifications via Telegram, Feishu, WeCom or Resend email. |
| Public status | Choose which websites and hosts to share, then publish a page with your own title and description. |

## Deploy the dashboard

Use a Cloudflare account with access to Workers and D1, and a GitHub repository with Actions enabled.

### 1. Prepare Cloudflare

1. Create a D1 database. Record its name and database ID.
2. In **Workers & Pages**, create a blank Worker matching the `name` in [wrangler.toml](./wrangler.toml). For upgrades, keep your existing Worker and database.
3. Open **Settings → Variables and Secrets** for that Worker. Add the following two **Secret** bindings, then save and deploy. Run `openssl rand -hex 32` locally once per key. Each result must be 64 lowercase hexadecimal characters.

| Worker secret | Purpose |
| --- | --- |
| `JWT_SECRET` | Signs and verifies dashboard sessions |
| `AGENT_SECRET` | Signs and verifies initial agent registrations |

Use different values. Keep them out of plaintext variables, Git and GitHub Actions. Wrangler preserves these secrets across deployments to the same Worker.

### 2. Configure GitHub Actions

Go to **Settings → Secrets and variables → Actions → New repository secret** and add:

| Repository secret | Value |
| --- | --- |
| `CF_ACCOUNT_ID` | Target Cloudflare account ID |
| `CF_API_TOKEN` | Cloudflare API token with permission to read and deploy the target Worker |
| `D1_DATABASE_NAME` | D1 database name |
| `D1_DATABASE_ID` | D1 database ID |

Run **Actions → Deploy to Cloudflare → Run workflow** on `main` or push to `main`. The [deployment workflow](./.github/workflows/deploy.yml) checks secret names but cannot read or validate the values. If the check fails, verify the account, Worker name and binding types.

### 3. First sign-in

1. Open the Worker URL. The first API request initializes D1 and applies pending migrations automatically.
2. On a new database, sign in with `admin` / `admin123`. **Change the password before allowing public access.** Review registration settings and notification channels.
3. Add a website and wait for the next scheduled check. The default Cron Trigger runs every minute.

## Connect a server

Copy an installation command from **Server Monitors → Add Agent** and run it on the target machine. Use a separate token per host. Complete initial registration within **24 hours**. The agent keeps using this token to report metrics. Do not publish installation commands, terminal screenshots or service files.

The [installer](./install-agent.sh) downloads release binaries from this repository and verifies their SHA-256 checksums. Linux with systemd supports automatic service setup. On macOS, start the downloaded binary manually. On Windows, download the matching executable and run it with the dashboard URL and token.

> The host needs access to the raw script and release assets. Anonymous installation requires a public repository. Maintainers can push a version tag starting with `v` to [build and publish](./.github/workflows/build.yml) Linux, macOS and Windows binaries for AMD64 and ARM64 plus `SHA256SUMS`. For a separate distribution, update the script URL in the frontend and download URL in the installer.

## Host locations and SSH

Migration `0010` runs on the first API request after deployment. Existing agents need no update. On the next report the Worker stores the egress IP and approximate location supplied by Cloudflare in D1 without querying an external service. A proxy may change the detected location. Use **Servers → More → Edit** to override the country, city and coordinates or return to automatic detection. Arcs are visual effects, not measured traffic. The public status page omits host addresses and geolocation.

Over HTTPS, select the terminal icon and enter an SSH username, port (default 22), and password or private key. Verify the SHA256 host fingerprint independently on first use and whenever it changes. Only the fingerprint is remembered locally. SSH credentials stay in browser memory and are excluded from D1 and backups.

A 30-second ticket authorizes a WebSocket relay to the admin's own agent's observed egress IP, independent of location overrides. The SSH port must be publicly reachable over TCP from Cloudflare Workers. Private addresses, shared proxies and NAT without port forwarding are unsupported. Reconnect after four hours, a page reload, a connection loss or server-initiated rekeying.

SSH protocol adapted from [EdgeSSH](https://github.com/aozorae/EdgeSSH) under [Apache 2.0 and related licenses](./frontend/public/licenses/EdgeSSH.txt). Terminal: [xterm.js](https://xtermjs.org/). Map data: [Natural Earth](https://www.naturalearthdata.com/).

## Manual backup and restore

Admins can use **Settings → Backup & restore** over HTTPS. Verify the current admin password and choose a separate passphrase of at least 12 characters. The browser encrypts the `.lunaprobe` file with AES-256-GCM and PBKDF2-SHA256 (600,000 iterations, random salt). The backup passphrase never goes to the server. Store it separately; it cannot be recovered.

Full backups include accounts, password hashes, agent tokens and layout, monitors, notification configuration, status pages, settings and retained history. Configuration-only backups omit metrics, daily statistics and notification history.

Only restore trusted files to a matching schema. Preview sends decrypted configuration to the current Worker for validation. Save the full safety copy encrypted with the same passphrase. **Restore replaces all business data. Configuration-only restore clears history.** Avoid concurrent edits: later writes are not preserved. Final writes use one D1 transaction. Check the result before retrying if disconnected. Sign in again with a restored account; restore the safety copy to undo.

Deployment settings, migration records and Worker secrets are not replaced. Existing agents in the backup can continue using the same reporting domain. File limit: 128 MiB; core data: 4 MiB overall and 1.5 MB per table or individual history record. Use native D1 export for larger databases.

## Upgrade

- Back up D1 and set both secrets on the current Worker before deployment. The new branding and signing keys require no separate database migration.
- Sign in again and regenerate unused installation commands. Registered agents do not need reinstalling. Rotating signing keys does not revoke existing device tokens in D1.
- Review old notification channels. Avoid rolling back to versions that sign tokens with Worker version IDs.

## Local development

Use Node.js 22 and pnpm 9. Building the agent also requires Go 1.24 or later. Set separate development keys in an untracked `.dev.vars` file at the repository root using the same two Worker secret names, one assignment per line.

```bash
pnpm install --frozen-lockfile
pnpm run build:frontend
pnpm --dir backend exec wrangler dev --config ../wrangler.toml --local --port 8787
```

Run `pnpm run dev:frontend` in another terminal and open [localhost:5173](http://localhost:5173). Vite proxies `/api` to the local Worker. Use local D1 storage and keep production credentials out of the development environment.

## License and attribution

LunaProbe is an independent fork of [zaunist/xugou](https://github.com/zaunist/xugou), maintained by [MarSeventh](https://github.com/MarSeventh). Changes include manual host grouping and ordering, resource gauges, website folders, separate signing keys and an independent agent release pipeline. Thanks to the original author and contributors. The project retains the original [MIT license](./LICENSE) and copyright notice.
