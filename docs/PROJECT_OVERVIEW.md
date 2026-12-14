# 《金卜卜 · 星穹弈境》项目架构与当前进展总览 (PROJECT_OVERVIEW)

> 最后更新：`2026-12-14` · 当前线上版本：`v2.0.11`（Build `srv_1797257662520`） · 单元测试：`84/84` 通过

---

## 1. 线上环境与部署规范
- **游戏线上地址**：`https://bobochess.top/`（`www.bobochess.top` 同步支持 HTTPS；旧服 `game.salinna001.top` / `<LEGACY_VPS_IP>` 已正式弃用）
- **运营后台地址**：`https://bobochess.top/admin`
- **服务器信息**：香港 4C8G Ubuntu 22.04 VPS `<HK_PROD_VPS_IP>`（SSH 端口 `22`，用户 `root`，部署目录 `/opt/bobochess`，容器化架构：`Docker Compose (bobochess-app -> 127.0.0.1:2567)` + 宿主机 Nginx `bobochess.top.conf` + Certbot 自动续期 HTTPS + 每日 03:30 玩家数据自动备份保留 14 天）
- **部署唯一入口**：`powershell -ExecutionPolicy Bypass -File c:\aicodex\supperzizouqi\scripts\deploy-prod.ps1`
  - 脚本自动执行：Vitest 全量单测 → `tsc && vite build` → 智能增量打包（跳过服务器已有且数量一致的 `models` / `champions` / `voices` / `audio` / `sfx` / `images` 静态大资源，日常增量包仅 ~0.41 MB）→ SCP 上传解压 → 重启 `bobochess-app` 容器 → 验证 `/api/health` 与 `/api/liveops/config`。
  - **绝对禁区**：同台香港服务器还运行着 `agentsai.top`，**严禁触碰 `/etc/nginx/sites-enabled/agentsai.top.conf` 及其他项目配置**。
- **3 年开源商业化战略总纲**：详见 [THREE_YEAR_BLUEPRINT.md](THREE_YEAR_BLUEPRINT.md) 与 [OPENCORE_AND_COMMERCIAL_STRATEGY.md](OPENCORE_AND_COMMERCIAL_STRATEGY.md)。

---

## 2. 技术栈与核心代码地图

### 前端（Vite + React + TypeScript + Babylon.js）
| 模块路径 | 核心职责 |
| :--- | :--- |
| [src/game/CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts) | 游戏主引擎：棋盘交互（3D 圆锥拾取）、60 FPS 确定性战斗循环、多真人锁步同步、观战 60 FPS 本地推演、选秀、商店持久化、主场/客场传送演出、自适应稳帧、弱网保护 |
| [src/game/VfxSystem.ts](file:///c:/aicodex/supperzizouqi/src/game/VfxSystem.ts) | 3D 特效系统：对象池投射物/光环、`sharedMatCache` 共享材质池（零战斗期 Shader 编译）、维迦暗物质陨石、菲兹巨鲨破土、三星五费灭世演出 |
| [src/game/SoundSystem.ts](file:///c:/aicodex/supperzizouqi/src/game/SoundSystem.ts) | 音频引擎：双轨流式 HTMLAudio 1.15s Crossfade BGM、12 个官方 LoL/TFT `.ogg` 真实战斗音效、备战铃声/倒计时古铜钟声、英雄升星语音 |
| [src/game/bgmManifest.ts](file:///c:/aicodex/supperzizouqi/src/game/bgmManifest.ts) | 赛季 BGM 清单（换赛季只需修改 `ACTIVE_SEASON_BGM_ID` 一行）：大厅 Joth（CC0）、S1 主选 cynicmusic（CC0）、S2 备选 Juhani Junkala（CC0） |
| [src/game/CarouselSystem.ts](file:///c:/aicodex/supperzizouqi/src/game/CarouselSystem.ts) | 3D 共享选秀岛：8 人门位分配、血量倒序放行、160ms 真人位置同步与光幕同步解除、左/右键自由移动 |
| [src/game/CharacterView.ts](file:///c:/aicodex/supperzizouqi/src/game/CharacterView.ts) & [modelManifest.ts](file:///c:/aicodex/supperzizouqi/src/game/modelManifest.ts) | 60+2 名手绘 3D 弈子渲染、体型成长缩放（泰坦/血手）、阵亡平滑倒地与淡出、隐藏英雄判空保护 |
| [src/game/LootOrbView.ts](file:///c:/aicodex/supperzizouqi/src/game/LootOrbView.ts) | 3D 物理法球掉落与磁吸拾取、平衡后的蓝/金球装备与极低概率金铲/金锅/纹章掉率 |
| [src/game/units.ts](file:///c:/aicodex/supperzizouqi/src/game/units.ts) | 60 名商店弈子 + 2 名约德尔专属隐藏 5 费（`fizz`、`veigar`）完整数值与技能定义 |
| [src/shared/core/statCalculator.ts](file:///c:/aicodex/supperzizouqi/src/shared/core/statCalculator.ts) | 1–5 费 3★ 阶梯成长模型（`getThreeStarProfile`）、现代云顶 Set 10–13 扣血公式、泰坦/大天使/心之钢等成长装备结算 |
| [src/shared/data/synergies.ts](file:///c:/aicodex/supperzizouqi/src/shared/data/synergies.ts) | 全羁绊定义（含 3/5/7 约德尔与隐藏 5 费随机抽取逻辑 `pickNextYordlePortalCandidate`） |
| [src/shared/data/carouselPlan.ts](file:///c:/aicodex/supperzizouqi/src/shared/data/carouselPlan.ts) | 分阶段选秀轮盘生成器（已大幅下调金铲/金锅/纹章/冠冕概率） |
| [src/services/onlineClient.ts](file:///c:/aicodex/supperzizouqi/src/services/onlineClient.ts) | 网络层：NTP 时钟校准（3s 超时）、SSE 指数退避自动重连 + 切网自愈、云端异常与 480px 压缩截屏自动上报 |
| [src/App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx) & [src/styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css) | 主 HUD、隔离渲染的 `DamagePopLayer`、`rAF` 帧合并、3-2-1 备战大字钟声倒计时、开局城邦展示胶囊、1/3/Q/R/Space/D/F/Alt+1~5 全热键 |
| [src/admin/AdminApp.tsx](file:///c:/aicodex/supperzizouqi/src/admin/AdminApp.tsx) | 运营管理后台：玩家/对局/数据分析 + **云端异常监控与现场截屏预览中心** |

### 后端（Node.js + Express + TypeScript）
| 模块路径 | 核心职责 |
| :--- | :--- |
| [server/index.ts](file:///c:/aicodex/supperzizouqi/server/index.ts) | 权威对局同步、SSE 实时推送、排行榜、运营配置、异常监控 API |
| [server/telemetryStore.ts](file:///c:/aicodex/supperzizouqi/server/telemetryStore.ts) | 持久化云端崩溃/异常与截屏仓库（`server/data/telemetry/`）：60s 同错去重、100 条环形上限、7 天 TTL、12 MB 磁盘配额与每小时自动 GC |
| [server/data/](file:///c:/aicodex/supperzizouqi/server/data/) | 线上持久数据（`accounts.json`、`matches.json`、`match_analytics.json`、`telemetry/`）— 部署时永不覆盖 |

### 静态音频与美术资产（均已自托管）
- `public/assets/audio/`：3 首 CC0 无版权可商用 BGM MP3（`bgm_lobby.mp3`、`bgm_match_s1.mp3`、`bgm_match_s2.mp3`）
- `public/assets/sfx/`：12 个官方 LoL/TFT `.ogg` 真实战斗音效（劈砍、暴击、弓箭、冰箭、法术、击杀、重砸、影斩、巨鲨）
- `public/assets/champions/`：62 张英雄立绘（含 `fizz.jpg`、`veigar.jpg`）
- `public/assets/voices/`：英雄升星语音

---

## 3. 已上线核心玩法与关键数值基线（防回退清单）
1. **约德尔羁绊（3/5/7）**：已移除 2 约德尔；商店 5 名约德尔全员 3★ 后，不再出普通 5 费卡，3/5 约德尔每回合召 1 张【菲兹】，7 约德尔激活【维迦】但每回合依然**严格限召 1 张**（在未满 3★ 的菲兹与维迦中随机 1 张）。
2. **隐藏 5 费技能机制**：
   - **菲兹【巨鲨强袭】**：2.0 秒深海漩涡+鲨鳍蓄势后巨鲨破土；**1★ 半径 2 格（3.5）**、**2★ 半径 2.5 格（4.5）**，仅 **3★ 升级为全屏【三巨鲨吞天】**。
   - **维迦【怒火风暴】**：10 秒全屏暗物质陨石雨（1★ 20 颗 / 2★ 30 颗 / 3★ 99 颗），掉落带尾焰的锯齿暗曜石陨石。
3. **扣血公式**：严格遵循现代云顶 Set 10–13（阶段基础扣血 + 存活敌方英雄数 × 1，阶段 2-1 剩 4 怪扣 6 血，绝不出现 10 血异常）。
4. **3★ 阶梯强度**：1–4 费 3★ 全面补强；3★ 5 费保留 4.8× 血量、免控与 30% 全能吸血的 1v9 统治力，同时将爆发倍率下调至合理区间（团战约 10–16 秒）。
5. **商店防刷漏洞**：每回合商店卡牌与锁店状态按 `matchKey + roundIndex` 持久化至 `localStorage`，刷新浏览器重连还原同一批商店卡。
6. **战斗节奏与观感**：1.15s 主场/客场星光传送入场演出 + 离场回传特效；备战开局星铃 + 最后 5s 高亮 + 最后 3/2/1s 屏幕中央大数字与古铜钟声。
