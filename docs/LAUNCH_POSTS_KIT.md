# 《BoboChess · 星穹弈境》全渠道中英文爆款首发帖合集（即拿即发）

> **核心导流三件套**（每篇帖子都已植入）：
> - 在线秒玩：`https://bobochess.top`
> - GitHub 开源：`https://github.com/mileslingfeng-source/bobochess`
> - 官方 Telegram 玩家群：`https://t.me/+CN7vYwbBPEQ0MGEx` · 客服/商务：`@vChloem`（`https://t.me/vChloem`）

---

## 1. Hacker News (`Show HN`) — 英文极客硬核版
> **发帖最佳时间**：北京时间 周二/周三/周四 晚上 21:00 – 23:30（美东上午 8–11 点）。

**Title**:
```
Show HN: BoboChess – A 60 FPS Web 3D Auto-Battler Engine (Babylon.js + Colyseus + Docker)
```

**Body**:
```text
Hi HN! I built BoboChess, a 60 FPS Web 3D multiplayer auto-battler (inspired by TFT / Auto Chess) that runs directly in desktop and mobile browsers with zero downloads.

Live server: https://bobochess.top
Source code (AGPL-3.0 + Commercial): https://github.com/mileslingfeng-source/bobochess

Some of the most interesting engineering problems I had to solve:
1. Zero frame drops in WebGL combat: eliminated runtime shader compilation via a shared material cache (`sharedMatCache`), moved floating combat damage text out of React's root tree, and replaced per-pixel `scene.pick()` with throttled 3D cone picking.
2. 60 FPS spectating without heavy bandwidth: instead of streaming 550ms unit coordinates over HTTP, spectating other live players runs a deterministic seeded combat simulation locally fast-forwarded to the server's authoritative phase timestamp.
3. Low-latency 8-player shared carousel: added zero-dependency Gzip middleware (~88% payload reduction) + <60B carousel movement packets + zero-buffering SSE push streams.
4. Full 100% original/CC0 assets & 1-command Docker Compose deployment.

I also included a fast "2-for-1 Hyper Mode" (2 copies to star up instead of 3) so you can hit explosive 3-star 5-cost boards in ~10 minutes.

Would love your feedback on the engine architecture, performance on your device, or gameplay balance!
Community Telegram: https://t.me/+CN7vYwbBPEQ0MGEx
```

---

## 2. Reddit (`r/webdev` & `r/gamedev` & `r/AutoChess`) — 英文视觉冲击版
> **强烈建议配图**：附一段 15–30 秒录屏（60 FPS 3D 团战 + 3★ 5 费大招特效），Reddit 视频贴曝光率比纯文字高 10 倍！

**Title (`r/webdev` / `r/gamedev`)**:
```
I open-sourced my 60 FPS Web 3D Auto-Battler built with Babylon.js, React, TypeScript & Node.js (playable in browser on PC & Mobile!)
```

**Body**:
```text
Hey everyone! After months of tuning WebGL performance and deterministic multiplayer sync, I'm excited to open-source **BoboChess**!

- 🎮 Play immediately in browser (no install): https://bobochess.top
- 💻 GitHub Repo (Docker 1-command self-host): https://github.com/mileslingfeng-source/bobochess
- 💬 Official Telegram Group: https://t.me/+CN7vYwbBPEQ0MGEx

**Tech Stack & Highlights:**
- **Babylon.js 7 + React 18 + TypeScript** — 62 original heroes, 76 items packed into a single 124KB WebP sprite atlas, 12 handcrafted 3D arena themes, responsive PC/iPad/Mobile landscape HUD.
- **Server-Authoritative Node.js + Colyseus** — Deterministic 60 FPS spectating, real-time 8-player shared carousel draft, and smart Bot AI.
- **2-for-1 Hyper Mode & 3-for-1 Classic Ranked** — Try the 2-for-1 mode if you want insane 3-star 5-cost chaos in under 10 minutes!

All code is dual-licensed (AGPL-3.0 + Commercial) with automated 84-test CI. Happy to answer any technical questions about Babylon.js optimization or multiplayer sync!
```

---

## 3. V2EX（`/go/share` 分享创造）& 掘金 — 中文开发者爆款版

**标题**：
```
开源了我自研的 60 FPS Web 3D 自走棋引擎 BoboChess（Babylon.js + React + Node.js/Colyseus），浏览器免下载即玩，支持 2合1 极速爽局！
```

**正文**：
```markdown
折腾了很久，终于把自己从零打磨的 3D Web 自走棋 **《BoboChess · 星穹弈境》** 完成了 100% 版权清零与 Docker 容器化，正式在 GitHub 开源！

- 🌐 **在线秒玩（香港 4C8G 低延迟，PC / iPad / 手机横屏全适配）**：https://bobochess.top
- 💻 **GitHub 开源仓库（求个 Star 鼓励！）**：https://github.com/mileslingfeng-source/bobochess
- ✈️ **官方 Telegram 玩家大群**：https://t.me/+CN7vYwbBPEQ0MGEx
- 💬 **客服 / 商业授权 / 赞助联系**：Telegram `@vChloem`（https://t.me/vChloem）

### 为什么做这个项目？（几个硬核技术点）
1. **WebGL 团战零卡顿优化**：战斗期彻底杜绝 `new StandardMaterial()` 运行时 Shader 编译，用 `sharedMatCache` 材质池 + 脱离 React 根树的独立飘字层 + 3D 圆锥拾取替代全场景射线检测，中端手机横屏也能稳 60 FPS。
2. **真 60 FPS 观战（告别幻灯片）**：观战其他真人战斗时不走高带宽帧同步，而是用服务端同种子 + 权威时间戳在客户端确定性快进推演，丝滑到看不出在观战。
3. **联机低延迟重构**：零依赖 Gzip 压缩（同步包带宽直降 88%）+ `<60B` 选秀实时位置包 + 零缓冲 SSE 推流 + 服务端真实确定性 Bot 战斗结算。
4. **独创「2合1 极速爽局」模式**：2 张升 2★、4 张升 3★，10 分钟一把追出三星五费灭世大招，摸鱼解压极爽！
5. **100% 原创/CC0 资产 + Docker 一键部署**：62 位原创星穹英雄立绘、76 枚原创神器 WebP 图集、12 套原创 3D 棋盘，支持 `docker compose up` 一键拉起。

项目采用 **AGPL-3.0 + 商业双许可**，欢迎各位大佬提 Issue、PR，也欢迎直接进服切磋！觉得好玩的话别忘了给 GitHub 点个 Star ⭐
```

---

## 4. B 站 / 抖音 30 秒高燃短视频脚本（最吸真实玩家！）

- **0–3 秒（黄金钩子）**：画面直接放手机横屏秒开 `bobochess.top` + 3★ 5 费全屏大招炸屏。
  - 配音/大字：**「别下载 5 个 G 了！我用网页手搓了一款 3D 自走棋，点开链接 3 秒就能玩，还把源码全开源了！」**
- **4–12 秒（爽点轰炸）**：快速剪辑「2合1 极速追三」+「8 人选秀抢卡」+「12 套 3D 典藏棋盘丝滑切换」。
  - 配音：**「独创 2合1 极速爽局，两张就升二星，十分钟一把把把追三星五费！手机、iPad、电脑浏览器打开直接联机！」**
- **13–22 秒（技术秀肌肉）**：切 3 秒 VS Code + GitHub 仓库 + 60 FPS 帧率监控。
  - 配音：**「纯 Babylon.js + TypeScript 从零搓出 60 帧 3D 战斗和联机同步，今天正式开源，欢迎大佬来 Star 一起共创！」**
- **23–30 秒（强行动号召）**：大字展示 `bobochess.top` + Telegram 群。
  - 配音：**「地址就在评论区置顶，免费免下载，来试试你能几回合追出三星五费！」**
- **置顶评论文案**：
  > 浏览器直接玩（电脑/手机横屏通用）：`bobochess.top`
  > GitHub 开源地址：搜 `mileslingfeng-source/bobochess`
  > 官方玩家交流群（Telegram）：`https://t.me/+CN7vYwbBPEQ0MGEx` · 客服/反馈：`@vChloem`
