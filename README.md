<div align="center">

# 🌌 BoboChess · 星穹弈境

**60 FPS Web 3D Auto-Battler Engine & Live Multiplayer Strategy Game**
*Built with Babylon.js · React · TypeScript · Node.js · Colyseus · Docker*

[![Play Live](https://img.shields.io/badge/Play%20Live-bobochess.top-f5c95d?style=for-the-badge&logo=googlechrome&logoColor=081022)](https://bobochess.top)
[![Telegram Group](https://img.shields.io/badge/Telegram-Official%20Group-26A5E4?style=for-the-badge&logo=telegram&logoColor=white)](https://t.me/+CN7vYwbBPEQ0MGEx)
[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0%20%2B%20Commercial-38bdf8?style=for-the-badge)](LICENSE)
[![CI Gate](https://img.shields.io/badge/QA%20Tests-94%2F94%20Passing-4ade80?style=for-the-badge)](.github/workflows/ci.yml)
[![Docker Ready](https://img.shields.io/badge/Docker-1--Command%20Deploy-2496ed?style=for-the-badge&logo=docker&logoColor=white)](docker-compose.yml)

**🌐 Instant Play (No Download · No Forced Login) / 免下载点开即玩**: **[https://bobochess.top](https://bobochess.top)**
**✈️ Official Telegram Community / 官方玩家大群**: **[Join Group](https://t.me/+CN7vYwbBPEQ0MGEx)** · **💬 Support & Commercial Licensing / 客服与商业授权**: **[@vChloem](https://t.me/vChloem)**

<br />

<a href="https://bobochess.top">
  <img src="public/share-poster.jpg" alt="BoboChess · 星穹弈境 — 60 FPS Web 3D Auto-Battler" width="88%" />
</a>

</div>

---

## ✨ Why BoboChess? (核心亮点)

- **⚡ 60 FPS WebGL 3D Engine (Babylon.js)** — Zero runtime shader compilation (`sharedMatCache`), GPU-accelerated combat VFX, cone-based 3D unit picking, and responsive **PC / iPad / Mobile Landscape** HUD.
- **🔒 Server-Authoritative Multiplayer & Low-Latency Sync** — Gzip-compressed state sync, `<60B` real-time 8-player shared carousel input, zero-buffering SSE push streams, and **60 FPS deterministic client-side spectating**.
- **🚀 Signature Modes**:
  - **2-for-1 Hyper Mode (2合1 极速爽局)** — Faster star-ups, explosive 5-cost 3★ ultimates, built for thrilling 10-minute matches.
  - **3-for-1 Classic Ranked (3合1 经典排位)** — Authentic competitive economy, interest brackets, augments, and Elo ladder.
- **🤖 Smart Deterministic Bot AI** — Full shared-pool drafting, real economy/interest management, carousel grabbing, and deterministic Bot-vs-Bot combat simulation.
- **🐳 Production Docker Architecture** — One-command self-hosting via `docker compose` with automatic HTTPS (Caddy) or host Nginx integration.

---

## 🚀 Quick Start (1-Command Docker)

```bash
git clone https://github.com/mileslingfeng-source/bobochess.git
cd bobochess
cp .env.example .env

# Run standalone with automatic HTTPS (Caddy) or local HTTP
docker compose --profile standalone up -d --build
```

### Local Development (Node.js 22+)
```bash
npm ci
npm test              # Runs full 94-test QA & multiplayer regression suite
npx tsc --noEmit      # Strict TypeScript check
npm run server        # Authoritative Node.js/Colyseus game server (:2567)
npm run dev           # Vite 3D client (:5173)
```

---

## 🏗️ Open-Core Architecture (开源引擎 vs 官方商业版)

BoboChess follows an **Open-Core Dual-Licensing** model to keep the engine open and thriving while funding long-term development:

| Module | Community Engine (`AGPL-3.0`) | Official / Commercial Pro (`bobochess.top`) |
| :--- | :---: | :---: |
| 60 FPS Babylon.js 3D Combat Engine & Hex Board | ✅ Included | ✅ Included |
| Deterministic Multiplayer Sync & 8-Player Carousel | ✅ Included | ✅ Included |
| Smart Bot AI & 2-for-1 / 3-for-1 Ruleset | ✅ Included | ✅ Included |
| Docker Compose Self-Hosting & QA Regression Suite | ✅ Included | ✅ Included |
| 12 Handcrafted 3D Arena Themes & Prestige Cosmetics | ❌ Base Arena Only | ✅ Full Vault |
| Payment Gateways, Battle Pass & Anti-Cheat Risk Engine | ❌ | ✅ Included |
| Enterprise LiveOps BI & Official Ranked Ladder | ❌ | ✅ Included |

---

## 💛 Support Development & Sponsors (赞助支持)

Love playing on **[bobochess.top](https://bobochess.top)** or learning from the engine? Support the founder and unlock the exclusive **「星穹创始者 / Astral Founder」** badge on the official server:

- **国内赞助（爱发电）**: `https://afdian.com/a/bobochess`
- **Global Sponsors**: GitHub Sponsors / Ko-fi (`https://ko-fi.com/bobochess`)
- **Direct Founder Support & Business (Telegram)**: [@vChloem](https://t.me/vChloem)
- **Official Player Community (Telegram Group)**: [https://t.me/+CN7vYwbBPEQ0MGEx](https://t.me/+CN7vYwbBPEQ0MGEx)

---

## 📜 Licensing, Commercial Rights & Contributing

- **Open-Source License**: [GNU AGPL-3.0](LICENSE) — If you run a modified version as a public network game server, you **must** disclose your complete corresponding source code under AGPL-3.0.
- **Commercial License**: Need closed-source commercial rights, store publishing (Steam / WeChat Mini-Games / CrazyGames / App Store), or custom studio licensing? See [COMMERCIAL_LICENSE.md](COMMERCIAL_LICENSE.md).
- **Trademarks**: `BoboChess`, `bobochess.top`, `星穹弈境`, and `金卜卜` are protected trademarks — see [TRADEMARK.md](TRADEMARK.md).
- **Contributing**: All external Pull Requests require signing [CLA.md](CLA.md) and passing our automated CI QA Gate. See [CONTRIBUTING.md](CONTRIBUTING.md).
