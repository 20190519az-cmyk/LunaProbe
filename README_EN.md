# Xugo Monitor · A fork of XUGOU

<div align="center">

![XUGOU Logo](frontend/public/logo.svg)

XUGOU is a lightweight system monitoring platform based on CloudFlare, providing system monitoring and status page functionality.

English | [简体中文](./README.md)

</div>

## About this fork

[MarSeventh](https://github.com/MarSeventh) maintains this independent fork of [zaunist/xugou](https://github.com/zaunist/xugou). Thanks to the original author and contributors. The project retains the original MIT license and copyright notice.

This fork stores server groups and manual ordering in D1. The server dashboard uses compact cards with circular CPU, memory and disk gauges. Website monitoring adds folders, pause controls, retry status and error details.

## ✨ Core Features

- 🖥️ **System Monitoring**
  - Real-time monitoring of CPU, memory, disk, network and other system metrics
  - Support for custom monitoring intervals
  - Cross-platform support (agent written in Go, supporting all platforms where Go can compile)

- 🌐 **HTTP Monitoring**
  - Support for HTTP/HTTPS endpoint monitoring
  - Custom request methods, headers, and request bodies
  - Response time, status code and content validation

- 📊 **Data Visualization**
  - Real-time data chart display
  - Custom dashboards

- 🌍 **Status Page**
  - Customizable status page
  - Support for multiple monitoring items
  - Responsive design

- 👥 **User Management**
  - Supports new user registration
  - Supports multi-user management
  - Assignable permissions

## 🏗️ System Architecture

XUGOU adopts a modern system architecture, including the following components:

- **Agent**: Lightweight system monitoring client
- **Backend**: Backend service based on Cloudflare Workers
- **Frontend**: Modern frontend interface based on React + TypeScript

## 🚀 Quick Start

### Deploy the dashboard

1. Create a Cloudflare D1 database and choose a Worker name in [wrangler.toml](./wrangler.toml).
2. In GitHub Settings → Secrets and variables → Actions, set `CF_ACCOUNT_ID`, `CF_API_TOKEN`, `D1_DATABASE_NAME` and `D1_DATABASE_ID`. Keep their values out of version control.
3. Run **Deploy to Cloudflare** in Actions or push to `main`. The Worker initializes D1 on its first API request.
4. Sign in with `admin` and `admin123`. Change the initial password before allowing public access to the dashboard. Check that all notification channels belong to you.

### Install the agent

Open **Server Monitors → Add Agent** and copy the installation command. Keep its registration token private. This repository hosts both the [installer](./install-agent.sh) and the [release binaries](https://github.com/MarSeventh/xugo-monitor/releases/latest).

Before the first installation, maintainers must push a version tag starting with `v`. [GitHub Actions](./.github/workflows/build.yml) builds and publishes AMD64 and ARM64 binaries for Linux, macOS and Windows, together with `SHA256SUMS`. Manually running the workflow on a branch creates build artifacts only.

## License

[MIT](./LICENSE) · Copyright (c) 2024 XUGOU
