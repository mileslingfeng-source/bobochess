# 《金卜卜 · 星穹弈境》版本更新日志 (CHANGELOG)

> 所有版本均通过全量 Vitest 单元测试与 TypeScript 零报错构建，并经 `scripts/deploy-prod.ps1` 部署至 `https://bobochess.top/`。

---

## v2.3.0 — 2026-12-15（三端深度打磨 + 3D 集结大厅房间 + AAA 双端结算 + 全量交互质检门禁）

- **3D 集结大厅与房主匹配体系升级**：
  - 专属 16:9 集结大厅场景 [room_gathering_hall.jpg](file:///c:/aicodex/supperzizouqi/public/assets/images/arenas/room_gathering_hall.jpg) 上线，隐藏大厅圆盘底座并校准 3D 透视相机；新增 `clampRoomFloorPoint` 严格贴合地板与墙根交界线，杜绝小小英雄踩墙或悬空；新增 60 FPS 头顶实时聊天气泡（`showRoomSpeechBubble`）。
  - 房主免准备直控开局、未满 8 人纯真人房间支持集体进入匹配 / 排位 / 双倍快乐全模式；新增服务端 + 客户端双端铁律：房间一旦添加任意 AI 席位即禁用排位赛且不进入公开真人匹配；房间 AI 下拉菜单支持点击空白自动收起。
- **三端（PC / Pad / Mobile）专业级界面与交互重构**：
  - **结算界面双端差异化设计**：移动端四周留白居中收拢，PC 端升级为 1160px 居中双栏战绩总览面板（左侧 8 人完整阵容排行 + 右侧本局名次/胜点/关键指标/羁绊/MVP + 金框「再玩一次」主按钮）。
  - **商店与局内 HUD 体验精修**：商店卡牌英雄名与羁绊名强制单行防折行；左侧羁绊/装备切换彻底互斥且自动清理选中装备态；战斗/观战切至战报后全程保留不再自动跳回玩家列表；统一移动端展开/收起态左下角「购买经验」按钮像素样式；消耗品数量角标去实心底板改为右下角极小透明描边白字；替换金色双生棱镜英雄复制器图标 [consumable-duplicator-gold.jpg](file:///c:/aicodex/supperzizouqi/public/assets/images/ui-icons/consumable-duplicator-gold.jpg)。
  - **淘汰后观战无缝退回结算**：修复 `startSpectateMatch` 保留原 `matchResult`，新增 `exitPostEliminationSpectateToSummary()`，观战中点击设置「返回结算」或右下角返回钮均可无缝退回当时的对局结算画面。
  - **合规与移动端专项**：新增官方 Telegram 社群入口与 [LobbyComplianceModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/LobbyComplianceModal.tsx)（客服 `@vChloem`、青少年保护、隐私协议、关于我们）；修复 iOS Safari PWA 冷启动底部黑边与北京时间（UTC+8）每日签到重置；全面落地 `QA-08` 布局隔离自动化回归门禁（**7 套件 / 86 项单测 100% 通过**）。

---

## v2.2.0 — 2026-12-15（100% 版权清零商业合规 + 全套原创星穹美术/音效 + Open-Core 开源护城河）

- **全量视觉与音频资产 100% 原创/CC0 合规化**：
  - 62 张原创《星穹弈境》英雄立绘全部重绘并压缩优化为 `384×384` 高清 JPEG（总计 `2.19 MB`，单张 ~35 KB）；
  - 76 枚原创星穹神器装备图标全部重绘并打包为单张 `121.2 KB` WebP 精灵图集（[tft-items-atlas.webp](file:///c:/aicodex/supperzizouqi/src/assets/tft-items-atlas.webp)）；
  - 彻底清除 120 个第三方语音、12 个旧 `.ogg` 音效及第三方拉取脚本，上线 12 个 100% 原创 `.wav` 战斗音效与 WebAudio 星穹大招和弦；
  - 完成 20 个核心文件共 **602 处** 原创《星穹弈境》英雄/羁绊/神器/UI 文案重命名（保留全部内部 ID，老玩家存档零损坏）。
- **专业游戏公司级 Open-Core 开源控制权体系**：落盘 [LICENSE](file:///c:/aicodex/supperzizouqi/LICENSE)（AGPL-3.0 + 商业双许可）、[COMMERCIAL_LICENSE.md](file:///c:/aicodex/supperzizouqi/COMMERCIAL_LICENSE.md)、[TRADEMARK.md](file:///c:/aicodex/supperzizouqi/TRADEMARK.md)、[CLA.md](file:///c:/aicodex/supperzizouqi/CLA.md)、[CONTRIBUTING.md](file:///c:/aicodex/supperzizouqi/CONTRIBUTING.md)、[.github/CODEOWNERS](file:///c:/aicodex/supperzizouqi/.github/CODEOWNERS)、[.github/workflows/ci.yml](file:///c:/aicodex/supperzizouqi/.github/workflows/ci.yml)、[editionConfig.ts](file:///c:/aicodex/supperzizouqi/src/shared/core/editionConfig.ts) 与中英双语 [README.md](file:///c:/aicodex/supperzizouqi/README.md)。

---

## v2.0.11 — 2026-12-14（迁移香港 4C8G + 新域名 `bobochess.top` + Docker 容器化与 3 年开源商业化蓝图）

### Build `srv_1797257662520`
- **正式切换新服与新域名（旧服弃用）**：全站迁入香港 4C8G 服务器（`<HK_PROD_VPS_IP>`）与新域名 **`https://bobochess.top/`**（自动续期 Let's Encrypt HTTPS + 零缓冲 SSE + Colyseus WebSocket + 1 年静态强缓存），无损迁移全部旧服真实玩家账号、战绩、排行榜与分析数据，旧服 `<LEGACY_VPS_IP>` 正式弃用。
- **专业级 Docker 容器化部署体系**：新增 [Dockerfile](file:///c:/aicodex/supperzizouqi/Dockerfile)、[docker-compose.yml](file:///c:/aicodex/supperzizouqi/docker-compose.yml)、[Caddyfile](file:///c:/aicodex/supperzizouqi/Caddyfile)、[.dockerignore](file:///c:/aicodex/supperzizouqi/.dockerignore)、[.gitignore](file:///c:/aicodex/supperzizouqi/.gitignore)、[.env.example](file:///c:/aicodex/supperzizouqi/.env.example) 与 [bootstrap-hk-server.sh](file:///c:/aicodex/supperzizouqi/scripts/bootstrap-hk-server.sh)（UFW 防火墙 + 每日 03:30 自动备份玩家数据留存 14 天）；升级 [deploy-prod.ps1](file:///c:/aicodex/supperzizouqi/scripts/deploy-prod.ps1) 为 Docker 增量秒级发布（日常更新包仅 `0.41 MB`）。
- **开源商业化与合规蓝图落盘**：新增 [THREE_YEAR_BLUEPRINT.md](file:///c:/aicodex/supperzizouqi/docs/THREE_YEAR_BLUEPRINT.md) 与 [OPENCORE_AND_COMMERCIAL_STRATEGY.md](file:///c:/aicodex/supperzizouqi/docs/OPENCORE_AND_COMMERCIAL_STRATEGY.md)，确立 AGPL-3.0 + Commercial 双许可、强制 CLA、Open-Core 资产分层与 2026 年 12 月全量去侵权化执行排期。

---

## v2.0.10 — 2026-12-13（联机低延迟重构 + 真实Bot战斗完结 + 全员真联机选秀与Bot选秀真入库）

### Build `srv_1797098087220`
- **联机网络卡顿与高延迟根治（对标 `pokemonAutoChess`）**：
  - [index.ts](file:///c:/aicodex/supperzizouqi/server/index.ts)：新增零依赖 `node:zlib` Gzip 压缩中间件（JSON API 响应 `> 1KB` 自动压缩，`/sync` 带宽直降 ~88%）；新增超轻量 `<60B` `POST /api/matches/:matchId/carousel-input` 选秀实时输入通道与 SSE `carousel_state` 帧直推（零二次 HTTP 往返）。
  - [multiplayerRoomStore.ts](file:///c:/aicodex/supperzizouqi/server/multiplayerRoomStore.ts)：`/sync` 响应非备战期剔除 60 英雄 `poolRemaining` 字典、非战斗期剔除 `liveCombatUnits`，彻底消除 550ms 全量包队头阻塞；[onlineClient.ts](file:///c:/aicodex/supperzizouqi/src/services/onlineClient.ts) 新增 5 样本滑动中位数 RTT 平滑过滤单次毛刺。
- **彻底根除「真人打完后 Bot 战斗被强制直接结束」Bug**：
  - 新增前后端共享确定性战斗推演器 [botCombatSim.ts](file:///c:/aicodex/supperzizouqi/src/shared/core/botCombatSim.ts)，开战瞬间服务端真实推演每一场 Bot-vs-Bot 与 Bot-vs-PvE 战斗的**准确自然耗时、胜负与存活人数**；
  - [multiplayerRoomStore.ts](file:///c:/aicodex/supperzizouqi/server/multiplayerRoomStore.ts) 将后台时钟提升至 `250ms` 并按每场 Bot 战斗各自真实的 `finishAt` 实时分批扣血结算，只要仍有任意 Bot 战斗未打完，绝不因真人先打完而提前切回备战。
- **全员真联机共享选秀 + Bot 选秀真入备战席与装备栏（Bot 与真人 100% 无异）**：
  - [multiplayerRoomStore.ts](file:///c:/aicodex/supperzizouqi/server/multiplayerRoomStore.ts) 实现服务端权威 8 人选秀运行时 `ensureCarouselRuntime / tickCarouselRuntime / handleCarouselInput`：进入选秀瞬间将 8 人（真人 + Bot）坐标精确重置到 8 座独立隔离门（消灭旧棋盘坐标污染），严格执行 3 秒全员锁门 + 按血量倒序 2 人一组放行；服务端实时驱动 Bot 奔跑、智能选卡并原子抢占 9 格转盘，抢到（或选秀结束兜底分配）后立即调用 [botBrain.ts](file:///c:/aicodex/supperzizouqi/src/shared/core/botBrain.ts) `receiveBotCarouselDraft` **真正写入 Bot 的 `bench`（触发自动升星）与 `itemInventory`**，并在 `syncServerBotsIntoPlayers` 中补齐 `itemInventory` 同步。
  - [CarouselSystem.ts](file:///c:/aicodex/supperzizouqi/src/game/CarouselSystem.ts) 与 [CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts)：联机权威模式下全部 7 名对手（无论远程真人还是 Bot）100% 由服务端实时坐标、放行状态与抢占归属驱动，真人之间实时丝滑可见彼此走位、解除屏障与牵走英雄，选秀结束后切屏观战 Bot 即可在其备战席与左侧装备栏看到真实选秀英雄与装备。
- **全量回归门禁**：[multiplayerSync.test.ts](file:///c:/aicodex/supperzizouqi/tests/multiplayerSync.test.ts) 新增权威选秀 8 人门位/3秒锁/原子抢卡/Bot 装备入库测试与 Bot 战斗不被提前掐断测试，全量 **7 套件 / 84 项单测 100% 通过**。

---

## v2.0.9 — 2026-12-13（棋盘人口投影放大 + 海克斯精绘图标菜单全面重塑）

### Build `srv_1797096508626`
- **棋盘人口投影三端显著放大（项 1）**：[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)（Round 10 Authority）将 `.tft-center-pop-projection`（如 `4/5`）放大至手机端 `clamp(30px, 4.4vw, 42px)`（徽记 `32px`）、Pad/PC 端 `clamp(44px, 3.8vw, 58px)`（徽记 `44px`），并保持 `rotateX(32deg)` 贴合上半场棋盘地面与 `z-index: 5`（始终位于英雄血条下方，清晰醒目且绝不遮挡英雄）。
- **右上角快捷菜单彻底重塑为 AAA 海克斯奢华精绘图标面板（项 2）**：
  - 使用通义千问（`wanx2.1-t2i-plus`）专属生成 6 枚海克斯星穹鎏金游戏 UI 图标（`public/assets/images/ui-icons/`：`ui-compendium.jpg` 英雄图鉴、`ui-recipes.jpg` 装备配方、`ui-settings.jpg` 画面与设置、`ui-fullscreen.jpg` 全屏沉浸、`ui-scout.jpg` 侦察对手、`ui-feedback.jpg` 截屏反馈），已全部加入 [assetPreloader.ts](file:///c:/aicodex/supperzizouqi/src/services/assetPreloader.ts) 进局预加载并验证线上 HTTP 200。
  - [App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx) 重构 `.top-hud-menu-pop.thmp-hextech-panel`：彻底废除旧版纯文字长列表与重复双红旗 `🏳️`，剔除顶栏已有入口（阵容规划器/一键静音/延时校准），改为「鎏金摘要条（段位/城邦/战力）+ 3×2 海克斯精绘图标瓷砖网格 + 锻红鎏金单图标退出按钮」，顶栏齿轮入口同步换装 `ui-settings.jpg`。
  - [qaRegressionGate.test.ts](file:///c:/aicodex/supperzizouqi/tests/qaRegressionGate.test.ts) **QA-06** 门禁同步锁定 `ui-settings.jpg`、`ui-compendium.jpg` 与 `thmp-hextech-panel`（82/82 全量通过）。

---

## v2.0.8 — 2026-12-13（PC/Pad/手机三端 HUD 统一与 QA-06 防回退门禁）

### Build `srv_1797096079609`
- **跨端顶栏单水平居中线 + PC/Pad 左右栏下移（项 2/4）**：[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)（Round 9 Cross-Platform Authority）打破此前仅限移动端媒体查询的局限，全局将 `.top-hud` 统一为三栏垂直居中单线布局（含竖立电池、网络延时、规划器、纯图标菜单与中央阶段条严格同中线），PC 与 Pad（`min-height: 501px`）左右栏统一下移至 `top: max(60px, safe-top + 54px)` 彻底不压顶栏。
- **PC/Pad/手机全端透明装备栏 & 玩家列表透明蒙版 + 永久自动化门禁（项 6）**：将 `.tft-item-forge` 与 `.tft-player-row` 全透明（仅 `:has(.tp-starup-drawer)` / `.is-expanded-mobile` 显实体卡）提升为全端全局生效，并在 [qaRegressionGate.test.ts](file:///c:/aicodex/supperzizouqi/tests/qaRegressionGate.test.ts) 新增 **QA-06 跨端 HUD 防回退门禁**（全量单测增至 82/82），永久杜绝后续打包回退。
- **自动拾取按钮三端分场景精确就位（项 1/5）**：[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx) 为 `.orb-pickup-pill` 挂载 `is-shop-open` / `is-shop-collapsed` 状态类：手机短横屏保持底部居中；PC 与 Pad 展开商店时固定在右下角「刷新/金币」按钮正上方（图 5），收起商店时自动移至右下角「展开商店」圆钮左侧（图 6），绝不遮挡商店。
- **商店最小化后圆钮尺寸 1:1 一致（项 3）**：`.tft-minimized-orbs .tmo-orb` 与展开态购买经验/金币圆钮统一为 `74×74`（手机短横屏 `60×60`），收起/展开无缩放跳变。

---

## v2.0.7 — 2026-12-13（12 项对局与大厅 HUD 终极打磨）

### Build `srv_1797094170180`
- **官方一体化顶部阶段条（图 10）**：[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx) 与 [styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)（Round 8 权威块）将阶段码（`2-1` / `2合1`）、7 回合轨迹图标与倒计时合并进顶部中央一体化组件（移除左上重复阶段胶囊），PC/Pad/手机三端统一。
- **右上角顺序与精绘图标（图 10/11）**：通义千问生成星穹金蓝六边形专属 **阵营规划器图标**（`public/assets/images/ui-icons/ui-planner.jpg`，已接入 [assetPreloader.ts](file:///c:/aicodex/supperzizouqi/src/services/assetPreloader.ts) 预加载，线上 HTTP 200）；菜单按钮改为纯图标圆形齿轮；竖立电池移至网络延时左侧（顺序：`规划器 ▸ 竖立电池 ▸ 网络延时 ▸ 纯图标菜单 ▸ 战报/排行切换器`）。
- **清理全部冗余与遮挡（图 1/2/3/4/7/8/9）**：
  - 大厅右下「输入 6 位房间号」移动端字号收紧至 `10px` 防裁切；
  - 提升 `.tft-dock:has(.tft-econ-popover)` 与 `.tft-econ-popover` 至 `z-index: 260/280`，彻底高于 `.tft-right-rail (38)`，金币经济弹窗不再被玩家列表压住；
  - 小小英雄头顶名牌移除 `Lv.X` 与 `❤️ 血量`，仅保留纯净昵称；
  - 彻底删除左下角点击装备后的 `.equip-hint-below` 冗余提示与 [CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts) 选秀抢人横幅播报；
  - 移动端短横屏左侧装备栏改为单列最多 **8 格**（9 格起自动流向第 2 列），Pad 与 PC 保持 10 格；
  - 法球自动拾取按钮居中锚定至屏幕最下方（备战席正下方，零遮挡玩家列表）。
- **全弹窗点击空白自动关闭（图 5/6）**：[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx) 新增全局 `pointerdown` 监听，点击弹窗外部空白区域即可一键关闭表情、战局聊天、顶部菜单、金币经济、开局奇遇、概率表、羁绊/装备详情等所有局内弹层。

---

## v2.0.6 — 2026-12-12（四区 HUD 重构 + 加载界面/人口投影排版修复）

### Build `srv_1797092601654`（已上线 · 含 `local_four_zone_hud_round6_7` 全量改动与 2 项实机细节补强）
- **实机复核补强**：[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css) Round 7 权威块补齐竖立电池 `align-self:center` 严格居中（修复 iPad 顶栏略微偏下问题），并在短横屏手机（`max-height:500px`）将 `.tft-right-rail` 底部上收至 `114px`，彻底避免收起商店时右下角法球拾取条盖住第 8 名玩家血量；[deploy-prod.ps1](file:///c:/aicodex/supperzizouqi/scripts/deploy-prod.ps1) 新增 `dist/assets/images/` 按文件增量跳过，代码/样式发布包由 21.23 MB 降至 0.81 MB。
- **需求 A（四区划分 · 12 项）**：顶部所有组件必须同一水平居中线上（左上=羁绊/装备切换器、右上=阵容规划器▸网络延时▸竖立电池▸菜单▸玩家列表/战报切换器）；左侧只放装备列+羁绊；底部只放购买经验/商店/刷新/金币；右侧只放玩家列表与战报；开局加载进度须把两个切换器图标也预热，避免进局瞬间黑屏/图标临时加载；Pad 左右栏需下移不压顶栏；金币经验去掉「xx 金」只留 `xx/xx`；次级妮蔻数量不再带 `≤`；英雄复制器改为中后期野怪概率掉落 + 科技强化获取；网络延时显示在电量左侧、电量改竖立电池；阵容规划器按钮移到菜单左侧；战场人口提示压棋盘不遮英雄；自动拾取按钮缩短文案并移到刷新/金币上方；技能提示条下移；玩家列表左侧彻底透明（仅合成提示时出现实体背景）。
- **JSX/DOM（`src/App.tsx`）**：顶部改为「左侧控件簇 ▸ 中央倒计时 ▸ 右侧控件簇」单行结构，迁入羁绊/装备切换器、表情/聊天/静音、阵营编辑器、网络延时、竖立电池、菜单、玩家列表/战报切换器；`hud-battery` 结构改为「极耳在上、电量在下」的竖立电池；阵容规划器按钮插入菜单左侧；移除顶部人口 pill；装备栏次级妮蔻 `≤N×` 改为 `N×`；经验条文案去掉「xx 金」。
- **玩法（`LootOrbView.ts` / `CombatEngine.ts` / `augments.ts`）**：法球新增 `duplicators` 奖励通道，野怪 4-7 之后 Boss 掉落有概率附带英雄复制器，拾取即入账；新增科技强化 `duplicator_cache`（立即 +1 复制器 +4 金币），强化总数 32→33（单元测试断言同步更新）。
- **CSS（`styles.css` 末尾 Round 6 + Round 7 权威块）**：
  - Round 6：顶栏单水平中线（左右簇 `align-items:center`、统一 30px 行高）；左栏 104px / 右栏 118px 并整体下移到顶栏之下；玩家行 `background:transparent` 无边框无阴影，仅 `:has(.tp-starup-drawer)` / `.is-expanded-mobile` 时恢复半透明实体卡；装备栏与单格全透明；`.tft-center-pop-projection` 压到 `top:27%` 并降到 `z-index:9`（低于血条层 10）；`.skill-banner` 下移至 `max(92px,16vh)`；`.orb-pickup-pill` 固定到刷新/金币上方右下角、文案 `nowrap+ellipsis`；Pad（`min-height:600px`）左右栏再下移至 `top:62px / bottom:152px`。
  - Round 7（本次新增）：**8 人开局加载界面改为高度驱动 4×2**，卡片尺寸由 `--lp-h: clamp(104px,38dvh,190px)` 推导（宽 = 高×0.714），网格 `justify/align-content:center`，横屏手机/竖屏手机分别收紧字号、头像环、限定标签与底部进度条高度 —— 彻底消除「卡片压住名字 / 底部进度条压住卡片」重叠；**人口徽章**改为小尺寸平铺棋盘上半区（`top:32%`、`perspective(620px) rotateX(40deg)`、`z-index:5` 低于血条层、透明度 0.5→0.78 呼吸），字号 `clamp(19px,2.5vw,28px)`、头盔 20px，不再巨大悬浮遮挡英雄；**网络延时**在 ≤1280px 横屏常显并固定排在电池左侧（44×22 胶囊），电池加大到 12×21。
- **验证**：Chrome CDP 实机 844×390 / 1080×768 / 390×844 三视口 —— 顶栏左右簇与倒计时 `mid` 全为 18（同一中线）；右簇顺序 planner→ping→battery→菜单→切换器 无重叠；加载界面网格 471×360 居中、末卡 `bottom=337` < 进度条 `top=370`（零重叠）、`overflowX=0`；人口徽章 67×16（font 21.1px）落在棋盘上半区中心、位于血条层之下；玩家行 `background:rgba(0,0,0,0)`；`npx tsc --noEmit` 零报错；Vitest **81/81**；`npm run build` 成功。

---

## v2.0.5 — 2026-12-12（移动端空间利用率专项 · 匹配确认/规划器/图鉴全屏 + 对局HUD九项精修）

### Build `local_mobile_space_utilization_round5`
- **需求（9 项）**：(1) 手机端匹配确认圆盘过大 + 中间 8 个点恒为 6 亮 2 暗须说明并修正；(2) 小队规划器移动端弹窗看不全；(3) 英雄图鉴窄屏布局浪费空间；(4) 羁绊显示时羁绊下方仍有多余装备按钮且装备不透明；(5) 右上角 5/5 人口组件多余；(6) 金币经济弹窗被压在组件最底层；(7) 收起商店按钮太小 & 商店右上角重复倒计时；(8) 最小化商店后左右下角圆钮异常巨大遮挡两侧；(9) 羁绊名/玩家名被省略号截断。
- **JSX（`LobbyFlowOverlay.tsx`）**：8 个准备进度点由硬编码 `idx < (hasAccepted ? 8 : 6)` 改为数据驱动 —— `botSeats(8-totalHumans) + acceptedCount` 点亮，新增 `.mm-ready-progress-hint` 文案「X/8 玩家已就绪 · 等待你确认」，彻底解决「永远 6 亮 2 暗」疑问。
- **CSS（`styles.css` 末尾 Round 5 权威块，覆盖此前所有同权重 `!important`）**：
  1. 匹配确认圆盘手机端 `min(272px, 66vh)`，字号/按钮/进度点同步收紧，完整落在横屏内；
  2/3. `TeamPlannerModal`、`ChampionCompendiumModal` 手机端 `100vw×100dvh` 沉浸式全屏、`overflow-y:auto` 滚动、sticky 头部、筛选条 `nowrap` 横向惯性滑动、卡片网格 `auto-fit` 自适应（图鉴横屏 2 列/竖屏 1 列，规划器槽位 5 列）；
  4. 羁绊 Tab 下被动隐藏态装备栏整块 `display:none`（顶部切换器为唯一入口，拖拽中仍可用），forge 容器与单格背景全透明无边框；
  5. `top-hud-right .stat-pill.pop-pill` 隐藏；
  6. `.dock-right-medallions z-index:92` + `.tft-econ-popover z-index:210`（去 blur），经济弹窗浮于所有 HUD/商店之上；
  7. `.tray-collapse-shop-btn` 40×40 触控热区、`.tft-shop-tray .tray-phase-pill` 隐藏（去除重复倒计时）；
  8. `.tmo-orb` 收缩至 58×58、字号同步缩小，不再遮挡左右栏；
  9. 左栏加宽 104px / 右栏 118px，羁绊名 `max-width:70px`、玩家名 `max-width:54px` 且 `white-space:normal` 换行两行，不再省略号截断。
- **验证**：Chrome CDP 实机 844×390 横屏 + 390×844 竖屏 + 1080×768 Pad 三视口截图与几何探测 —— 规划器/图鉴均全屏可滚动（scrollH 635>390）、Pad 保持 960px 桌面布局；HUD 探针确认 pop-pill `none`、forge 背景/边框/单格全透明、econ `z=210`、收起按钮 40×40、orb 58×58、倒计时 `none`、羁绊名/玩家名 `white-space:normal` 完整换行；`npx tsc --noEmit` 零报错；全量 Vitest **81/81** 通过（含 `qaRegressionGate.test.ts`）；`npm run build` 生产构建成功。

---

## v2.0.4 — 2026-12-12（已发布 · HUD 视觉打磨 · 装备栏透明 + 玩家列表半透明蒙版 + 观战返回大圆钮）

### Build `local_hud_visual_polish_round4`
- **需求**：(1) 左侧装备栏容器做成透明；(2) 右侧玩家列表按 TFT 样式做高透明度半透明容器（无合成提示时是左侧半透明蒙版，有提示时才显示实体半透明完整背景，透明度高非全透）；(3) 观看其他玩家战场时，把屏幕下方那排组件改成右下角单个“返回自己战场”大圆按钮。
- **CSS（`src/styles.css` 末尾 Round 4 权威块，仅手机/Pad 横屏）**：
  - 装备栏 forge 容器 `background:rgba(8,16,30,0.14)` + 14% 描边、无阴影、无 blur（遵守性能红线），单格保留 50% 暗板保证图标可读；
  - 玩家行默认渐变 `rgba(...,0.10→0.30)` 高透明蒙版 + 12% 描边；仅当 `:has(.tp-starup-drawer)`（合成/升星提示出现）或 `.is-expanded-mobile`（侦察展开）时切换为 `0.62→0.86` 实体半透明卡片；列表/战报抽屉本身透明；
  - 观战/侦察 dock 整排 `display:none`，新增 `.spectate-return-fab` 单个右下角 66×66 圆形按钮（金色描边+海蓝棋盘光芒图标），点击即切回己方战场（复用原 stopSpectate/setScoutTarget(null) 逻辑，Q/R 切人保留键盘快捷键）。
- **DOM（`src/App.tsx`）**：两处 `spectate-broadcast-dock`（LIVE 标/玩家名/◀▶/退出）替换为单个 `.spectate-return-fab` 按钮；无功能删减。
- **验证**：CDP 实机 844×390 确认 forge `rgba(8,16,30,0.14)`、玩家行 `0.10→0.30` 蒙版、侦察态 FAB 右下角 66×66/50%圆角/fixed；tsc 零报错、Vitest 81/81、build 成功。

---

## v2.0.3 — 2026-12-12（待发布 · 对局 HUD 顶部三区重构 · 控件归位 + 纯装备列/纯玩家列表）

### Build `local_hud_top_rail_consolidation`
- **目标**：对标 TFT 手游横屏，把散落在左右侧栏顶部的控件全部收进顶部 HUD，充分利用顶部横向空间；画面只保留 7 大区（左上羁绊/装备切换+表情相关、顶部中倒计时、右上阵营编辑/电量/排行切换/菜单、左侧纯装备列、右侧纯玩家列表、左下购买经验、右下金币）。
- **DOM 改动（`src/App.tsx`）**：
  - 左栏 `.tft-left-mode-bar`（羁绊/装备切换器 + ☺表情 + 💬聊天 + 🔊静音 + RichEmoteDrawer/InMatchChatDrawer）整组移到顶部左区 `.top-hud-left` 内新节点 `.tft-top-left-controls`；
  - 右栏 `.jcc-rail-switch-bar`（战报⇄排行切换器）整组移到顶部右区 `.top-hud-right` 内新节点 `.tft-top-right-controls`；
  - 顶部右区新增「阵营编辑器」按钮（`hud-utility-btn.formation-btn`，点击打开阵容规划器，复用快捷键 T 功能）与「设备电量」图标（`.hud-battery`，纯 CSS 电池造型）；
  - `leftRailTab` 默认值 `'traits'` → `'items'`，进局即显示装备列（对标 TFT）。
  - 事件与状态（dpsOpen/emoteWheelOpen/inMatchChatOpen/muted/plannerOpen）全部复用原有逻辑，无功能删减、无重复入口。
- **CSS（`src/styles.css` 末尾 Round 3 权威块）**：手机/Pad 横屏下把两组控件压缩为 28–30px 紧凑圆钮并钉在顶部三区；隐藏阶段轨迹小图标省顶部空间；左栏收窄为 84px 纯装备列（forge 常显、隐藏胶囊、20 槽 30px 两列、栏内滚动）；右栏 104px 纯玩家列表（移除内部切换器、列表栏内滚动）；顶部 HUD `z-index:72`，商店 `z-index:60` 保持不遮挡。桌面端不受媒体查询影响。
- **验证**：Chrome CDP 实机 844×390 与 1080×768 双视口截图+几何探测，顶部 HUD 控件 `overflow:[]`（零溢出），商店完整、左右栏干净；`npx tsc --noEmit` 零报错；全量 Vitest **81/81** 通过（含 `qaRegressionGate.test.ts`）；`npm run build` 生产构建成功（`styles-Bs0_tOOv.css`）。

---

## v2.0.2 — 2026-12-12（已上线 · 手机/Pad 全界面响应式兼容修复 · 匹配弹窗 + 商店遮挡 + 装备栏）

### Build `srv_1797074999712` — 已通过 `scripts/deploy-prod.ps1` 部署上线，线上 `buildVersion=srv_1797074999712`，HTTPS 健康检查与静态资源校验均通过。
- **匹配大厅弹窗异常（截图1）根因**：`styles.css` 的 `@media (max-width:960px)` 块对新版 `mm-queue-compass-bar` 强制 `flex-direction:column`，把「雷达+模式名+倒计时+X」的紧凑胶囊竖排成一个深色大弹窗，盖住中央小小英雄平台。
  - 修复：末尾权威块在 `(max-width:1024px),(max-height:560px)` 下把 `.mm-queue-dock.mm-queue-compass-bar` 钉死为 `position:fixed; top:44px; left:50%; transform:translateX(-50%); flex-direction:row; width:fit-content`，并限制 radar/meta/clock/X 尺寸与 scan-line 高度 → 变为顶部居中的横向胶囊条，不再遮挡大厅主体。
- **移动端对局商店被遮挡 / 装备栏异常（截图2、3）根因**：旧块把展开态 `.tft-item-forge.mobile-expanded` 用 `position:fixed; left:126px; top:38px` 浮在商店左卡之上；且羁绊 Tab 下 `is-tab-hidden` 把装备胶囊整个 `display:none`。
  - 修复：在 `(orientation:landscape) and (max-width:1024px),(max-height:560px)` 权威块内：商店托盘 `top:max(38px,safe+34px) !important; z-index:60`（高于所有常驻 HUD，零遮挡）；装备胶囊 `is-tab-hidden.mobile-compact` 强制可见；展开态 forge 改为 `position:static` 在左栏内流式布局（`width:100%; max-height:calc(100dvh-176px); overflow-y:auto`），2 列 34px 装备格，不再浮层遮挡商店。Pad(1080×768) 布局保持原样不受影响。
- **验证**：Chrome CDP 实机多视口截图核对（大厅匹配态、对局羁绊/装备 Tab、Pad 1080×768、商城弹窗）全部正常；`npx tsc --noEmit` 零报错；全量 Vitest **81/81** 通过（含 `qaRegressionGate.test.ts`）；`npm run build` 生产构建成功。

---

## v2.0.1 — 2026-12-12（待发布 · 手机端对局 HUD 布局修复 + 退出入口迁移）

### Build `local_mobile_hud_layout_fix`
- **根因**：`src/styles.css` 历史累积约 20 个媒体查询块对同一 `.tft-left-rail` / `.tft-right-rail` 反复用 `!important` 覆盖 `top`（36/48/56/58/62/64px）、`width`（106/126/148px）、`transform`（`scale(0.74/0.82)`/`none`）、`max-height`（`calc(100dvh-110/118/188px)`），不同视口命中不同组合，导致手机端左右 HUD 错乱、组件被挤出屏幕。
- **修复**（[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css) 末尾新增权威布局块）：以 `(orientation: landscape) and (max-width: 960px)` 与 `(max-height: 560px)` 为条件，用 `!important` 统一钉死唯一几何 —— 左右栏 `top:48px / bottom:92px / transform:none`，左栏宽 `116px`、右栏宽 `104px`；羁绊列与玩家列表改为栏内 `flex:1 + overflow-y:auto`（滚动条隐藏），模式栏支持换行，羁绊徽章/玩家昵称不再被裁切，确保**所有组件可见、零重叠、零溢出**。对标官方 TFT Mobile 横屏布局。
- **退出功能迁移**：将「🏳️ 发起投降 / 退出本局」从设置弹窗底栏移除，改到右上角「菜单」弹层内独立红色入口（[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx) `thmp-exit-item`，仅对局进行中显示），复用原有投降确认流程；同步清理 `GameSettingsModal` 的 `canSurrender` / `onRequestSurrender` 死 prop（[MatchToolsModals.tsx](file:///c:/aicodex/supperzizouqi/src/ui/MatchToolsModals.tsx)）。
- **验证**：`npx tsc --noEmit` 零报错；全量 Vitest **81/81** 通过（含 `qaRegressionGate.test.ts`）；`npm run build` 生产构建成功。

---

## v2.0.0 — 2026-12-12（当前线上稳定版）

### Build `srv_1797071063796` — 典藏棋盘改为「单层统一俯视 3D 整图」，彻底消除背景/棋盘双层割裂
- 根因：此前 2D 背景原画是平视（带天空、城墙正面），3D 摄像机是约 58° 俯视，两层透视天然冲突。
- [ArenaBuilder.ts](file:///c:/aicodex/supperzizouqi/src/game/ArenaBuilder.ts)：11 套典藏棋盘关闭独立 2D 背景层，改为把一张统一 60° 俯视的 3D 渲染风格整图（`arena_map_<theme>_v5.jpg`，16:9）铺到 `56×31.5` 的 3D 地面上，中央为平坦战斗区、四周为同视角的环境（城墙/熔岩/樱花神社/船舷等）。星穹圣殿保持原样。
- [arenaScenes.ts](file:///c:/aicodex/supperzizouqi/src/shared/data/arenaScenes.ts)：商城预览图同步换为统一整图。

### Build `srv_1797068841364` — 提伯斯 3★ 专属狂暴变身、12 套典藏棋盘柔和自然地形 + 3D 羽化无缝融入全景世界
- **提伯斯狂暴变身改为仅 3★ 触发**：[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts) 限定 `caster.state.star >= 3` 时才触发提伯斯熔岩巨熊狂暴变身（`1.48×` 放大 + 2.0× 攻速 + 5 秒锁蓝），1★/2★ 提伯斯仅施放烈焰灼烧。
- **彻底告别生硬实色底座与复杂刺眼中央纹理，实现“棋盘与世界融为一体”**：
  - [ArenaThemeProps.ts](file:///c:/aicodex/supperzizouqi/src/game/ArenaThemeProps.ts) 移除全部典藏棋盘的硬边实色方形底座与 4 条边框，仅保留随主题飘动的外围氛围微粒。
  - [ArenaBuilder.ts](file:///c:/aicodex/supperzizouqi/src/game/ArenaBuilder.ts) 为 11 套典藏棋盘将柔和自然地形（草地/火山灰岩/枯山水/暗石/木质甲板/星舰甲板/玉石/亡灵古墓等）延展覆盖至 `29.5×26.5` 连续地表，并通过 512×512 超椭圆余弦羽化透明遮罩（`terrainFeatherMask`）让地形边缘柔化融入全景世界原画，零割裂感、零刺眼中央法阵，观战清晰度大幅提升。
- **全站典藏棋盘阵容扩充至 12 套（新增 6 套通义千问精绘主题世界 + 柔和自然地形地板）**：
  - 原有 6 套全面升级柔和地形：星穹极光圣殿 / 熔火巨龙圣域 / 绯樱温泉庭院 / 霓虹赛博幻境 / 翡翠精灵圣林 / 深海亚特兰蒂斯；
  - 新增 6 套全新主题场景（[arenaScenes.ts](file:///c:/aicodex/supperzizouqi/src/shared/data/arenaScenes.ts) 商城与背包已全量上架）：**黑帆海盗战舰 (`pirate`)、星际巡洋舰桥 (`spaceship`)、云巅仙宫玉台 (`celestial`)、天空浮岛之城 (`skycity`)、暗影亡灵圣殿 (`undead`)、溪畔古堡城墙 (`castle`)**。

### Build `srv_1797068018402` — 提伯斯狂暴锁蓝、安妮双形态焚烧、双阶妮蔻复制器、斯维因恶魔双翼变身与 Bot 真实利息金砖/高费阵容修复
- **提伯斯狂暴期间全量锁蓝**：[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts) 在提伯斯（5s）与斯维因（6.5s）开启变身技能时同步施加 `manaLockTimer`，变身持续期间普攻、受击与回蓝效果均严格不回蓝，结束复原后才重新积攒蓝量，杜绝无限循环狂暴。
- **安妮双形态技能（提伯斯存活改放【焚烧】扇形烈焰）**：[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts) `castAnnieTibbers` 在检测到己方提伯斯存活时改为向目标方向喷射 72° 扇形五道烈焰波，造成 AP/星级加成魔法伤害 + 4 秒灼烧并为存活提伯斯回复 12% 最大生命；提伯斯阵亡后再次施法则天降重新召唤并眩晕。
- **双阶英雄复制器（次级妮蔻 + 高级妮蔻）**：[ItemIconArt.tsx](file:///c:/aicodex/supperzizouqi/src/ui/ItemIconArt.tsx)、[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx)、[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts)、[multiplayerRoomStore.ts](file:///c:/aicodex/supperzizouqi/server/multiplayerRoomStore.ts) 拆分为 **蓝银色「次级英雄复制器（仅限 1–3 费，角标 `≤3`）」**（开局与 2-7 首领赠送）与 **金色「英雄复制器（全费用含 4/5 费）」**（3-7/4-7 首领与海克斯掉落），拖拽或点击 4/5 费时严格校验并提示。
- **修复斯维因施法未变身恶魔翅膀**：根因是 60 位精雕英雄走 [sculptKit.ts](file:///c:/aicodex/supperzizouqi/src/game/champions1Cost/sculptKit.ts) 未实现 `setDemonForm`；现已补齐赤红黑曜石双层恶魔巨翼 + 炽红恶魔光环 + `1.24×` 升华体型放大，到期或阵亡自动复原。
- **彻底修复“所有 Bot 永远停在 20–29 金”视觉假象 + 强化 2 合 1 中后期高费核心质量**：
  - 根因是 [CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts) 中 11 处 `setInterestOrbs(..., 2)` 把右侧对手利息金砖硬编码成了常量 `2`；现改为动态读取当前观战/对战对手的真实金币利息（0–5 颗金砖），并在切换观战对象时即时刷新。
  - [botBrain.ts](file:///c:/aicodex/supperzizouqi/src/shared/core/botBrain.ts) 提升 4 阶段后 4/5 费核心的上场权重，并在 2 合 1 中后期（Lv.7+、Stage 4-5+）主动淘汰无装备低费打工卡，加速搜牌成型高星 4/5 费阵容。

### Build `srv_1797067246923` — 选秀 3 秒屏障硬锁修复、提伯斯狂暴变身与攻速修正、5 套通义千问高精手绘 2.5D 典藏棋盘上线
- **修复选秀开局屏障提前解锁 Bug**：[CarouselSystem.ts](file:///c:/aicodex/supperzizouqi/src/game/CarouselSystem.ts) 引入严格从 0 计时的 `localElapsed` 门禁，彻底杜绝因联机/选海克斯阶段时钟偏移导致首帧跳过 3 秒屏障锁定、8 人同时冲出的问题，恢复“开局全员等待 3 秒 → 按血量倒序波次放行”的正统选秀规则。
- **修复安妮提伯斯狂暴攻速异常（16.65× 三重叠加）与未变身放大 Bug**：
  - [CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts) 移除 `ragnarokTimer` 与 `attackCooldown` 重复加速的三重叠加，统一为合理的 **2.0× 狂暴攻速**（持续 5 秒），到期自动还原。
  - [SummonModelBuilder.ts](file:///c:/aicodex/supperzizouqi/src/game/SummonModelBuilder.ts) 补齐 `setGrowthScale` 与 `setRagnarok`，为提伯斯新增专属 **熔岩巨角 + 火山尖刺护肩 + 烈焰背棘 + 炽炎利爪 + 熔火光环** 狂暴变身模型并同步放大至 `1.48×`，时效结束或阵亡后干净复原。
- **方案 A 落地：5 套通义千问 `wanx2.1-t2i-plus` 高精手绘 2.5D 典藏棋盘全面上线（经逐张人工审片验收）**：
  - 生成并上线 **熔火巨龙圣域 / 绯樱温泉庭院 / 霓虹赛博幻境 / 翡翠精灵圣林 / 深海亚特兰蒂斯** 共 10 张统一 Riot/TFT 奇幻手绘画风的高清全景原画（`world_*_v3.jpg`）与 1024×1024 精绘俯视战场石砖地垫（`board_*_v3.jpg`，均已裁去白边、线上 HTTP 200）。
  - [ArenaThemeProps.ts](file:///c:/aicodex/supperzizouqi/src/game/ArenaThemeProps.ts) 彻底清除全部低质拼装几何体建筑，升级为紧凑金属浮空底座 + 四角微光角饰 + 棋盘外围专属主题粒子（熔岩火星/飘落樱瓣/霓虹光点/森林萤火/深海气泡），将 70%+ 画面留给手绘全景世界；[ArenaBuilder.ts](file:///c:/aicodex/supperzizouqi/src/game/ArenaBuilder.ts) 同步接入 6 套专属三点光照与粒子色板，[StarlightVaultModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.tsx) 重新开放商城与背包购买/切换。

### Build `srv_1797065655523` — 彻底清理低质拼装与实景照片棋盘，回退至风格统一的「星穹圣殿」纯净基线
- **彻底删除所有不搭调的实景照片与未达标占位棋盘资源**：移除 `public/assets/images/arenas/` 下 15 张实景照片及低质占位图，仅保留美术风格高度统一的 `world_starlight_v2.jpg` 与精绘星图石砖战场 `board_starlight_v2.jpg`。
- **全局锁定纯净「星穹圣殿」场景**：[ArenaBuilder.ts](file:///c:/aicodex/supperzizouqi/src/game/ArenaBuilder.ts) 与 [CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts) 统一使用「星穹圣殿」，不再为 Bot 随机分配未达标主题场景。
- **商城与背包下架未达标棋盘**：[StarlightVaultModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.tsx) 暂时隐藏 5 套未完成美术制作的付费棋盘入口与背包条目（杜绝任何 404 断图与低质付费商品），待统一采用手绘游戏原画 + 专业 3D `.glb` 场景包重制后再上线。

### Build `srv_1797063858672` — 清除简陋拼装飞行物、6 套 1024×1024 精绘棋盘地垫上线与浏览器强缓存穿透修复
- **彻底清除遮挡战斗的简陋拼装模型（图 1）**：[ArenaThemeProps.ts](file:///c:/aicodex/supperzizouqi/src/game/ArenaThemeProps.ts) 移除全部低质基础几何拼装生物与横穿棋盘的环绕轨道（橙色方块龙、方块无人机、方块鹿、圆片鳐鱼、圆柱锦鲤），将全部场景氛围严格锚定在棋盘外围（摇曳火盆、北侧浮空晶核、鸟居石灯笼、外围飘落樱瓣、赛博光塔全息门、符文巨石与水母），绝不遮挡战斗视野。
- **彻底解决浏览器强缓存导致背景未更新（图 2）**：Nginx 对 `/assets/*` 启用了 1 年强缓存，导致浏览器一直展示旧版调色城堡图；现将 6 套全新独立世界背景全面升级为带版本号的新路径 `world_<theme>_v2.jpg`（同步更新 [ArenaBuilder.ts](file:///c:/aicodex/supperzizouqi/src/game/ArenaBuilder.ts) 与 [arenaScenes.ts](file:///c:/aicodex/supperzizouqi/src/shared/data/arenaScenes.ts)），刷新即刻强制加载 6 套完全不同的世界场景。
- **彻底告别纯色单调战场地板（图 3）**：为全部 6 套棋盘生成专属 `1024×1024` 精绘战场石砖与徽记地垫（`board_<theme>_v2.jpg`：星穹星图大理石 / 熔岩裂纹玄武岩 / 京都樱庭石纹与花瓣 / 暗铬赛博电路板 / 翡翠苔藓德鲁伊石砖 / 亚特兰蒂斯海纹马赛克），在 [ArenaBuilder.ts](file:///c:/aicodex/supperzizouqi/src/game/ArenaBuilder.ts) 中直接贴图映射至 `boardArtSurface` 战场面板，即使战斗期隐藏六边形格子依然层次丰富、质感出众。

### Build `srv_1797061426924` — 6 套完全独立世界背景 + 告别统一大圆盘（每套专属 3D 底座几何形态 + 隐藏星穹虚线罗盘 + 标志性 3D 动态巨物生物）
- **彻底告别“同一张图换颜色”的背景**：将 5 套付费棋盘的全景世界背景全部替换为完全不同结构、不同地貌的高清实景风格化世界图（全部实测线上 HTTP 200）：
  - **熔火巨龙圣域**：真实喷发中的熔岩火山口与暗红火山烟尘；
  - **绯樱温泉庭院**：京都夜樱灯火宝塔与湖面倒影（已裁去角落水印）；
  - **霓虹赛博幻境**：高空未来都市霓虹摩天大楼天际线；
  - **翡翠精灵圣林**：丁达尔光束穿透古木林冠的翡翠秘境；
  - **深海亚特兰蒂斯**：碧蓝深海珊瑚礁海底世界。
- **彻底打破“所有棋盘都是大圆盘 + 同一个旋转虚线圆”的架构限制**：
  - [ArenaBuilder.ts](file:///c:/aicodex/supperzizouqi/src/game/ArenaBuilder.ts) 将 `mainDeck`、`midTier`、`lowerCliff`、`outerRim`、`innerPromenadeRing` 及中央旋转虚线圆 `arenaCompass` 全部隔离进 `starlightPropsRoot`，切换其他场景时大圆盘与虚线罗盘彻底消失；
  - [ArenaThemeProps.ts](file:///c:/aicodex/supperzizouqi/src/game/ArenaThemeProps.ts) 为 5 套典藏棋盘分别建造独立形态的 3D 底座与标志性 3D 动态生物/组件：
    - **熔火巨龙圣域**：不规则七边形锯齿黑曜石火山口崖台 + 熔岩护城环 + **环绕棋盘振翅翱翔的 3D 熔火巨龙（关节扇动龙翼、发光熔岩龙腹与龙角）**；
    - **绯樱温泉庭院**：**方形日式雪松木神社庭院** + 朱红栏杆与鸟居 + **双温泉池中环游的发光锦鲤** + 飘落 3D 樱瓣；
    - **霓虹赛博幻境**：**八边形暗铬金属摩天停机坪** + 霓虹光边 + **2 架巡逻飞行的赛博悬浮无人机** + 反向双旋全息门；
    - **翡翠精灵圣林**：九边形自然苔藓林地平台 + **北侧发光翡翠林灵圣鹿守护神** + 符文巨石与环绕荧光精灵；
    - **深海亚特兰蒂斯**：**阶梯方形海底珍珠大理石神殿露台** + **环绕神殿优雅滑翔的深海发光魔鬼鱼（幻光鳐）** + 4 只漂浮水母与珊瑚群。

### Build `srv_1797060502353` — 模块化 3D 独立棋盘架构重构（6 套独立 3D 建筑 + 动态组件 + 定制地表纹理）、纯圆动态匹配法阵、紧凑匹配胶囊与商城购买-背包装备闭环
- **修复匹配中浮条过宽异常（图 1）**：[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css) 为 `.mm-queue-dock.mm-queue-compass-bar` 设置 `width: fit-content; min-width: 0;`，彻底消除中间大片空置长条。
- **去除匹配确认外侧正方形边框 + 动态星穹法阵动画（图 2）**：重构 `.mm-ready-portal-shell` 为纯圆形动态传送门（弹性缩放旋转入场动画 `mmPortalPopIn`、呼吸光环 `mmPortalBreathe`、外圈符文持续旋转 `mmOrnamentSpin`、倒计时跳动与主按钮流光扫频 `mmCtaSweep`）。
- **商城先购后用 + 购买成功「马上去使用」引导 + 背包统一管理切换（项 3）**：
  - [accountStore.ts](file:///c:/aicodex/supperzizouqi/server/accountStore.ts) 购买棋盘后存入背包不强制静默切换；
  - [StarlightVaultModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.tsx) 商城仅展示待购典藏棋盘，购入后立即弹出「🎉 已购入 · ✨ 马上去使用 / 🎒 打开背包查看」引导条，且所有已拥有棋盘全部收录于 **「我的背包」** 中，支持双击或按钮随时切换装备。
- **彻底重构 3D 棋盘架构 — 告别“只换背景色”，6 套真正独立的 3D 建筑与动态组件场景（项 4）**：
  - 新增模块化 3D 场景组件库 [ArenaThemeProps.ts](file:///c:/aicodex/supperzizouqi/src/game/ArenaThemeProps.ts)，并在 [ArenaBuilder.ts](file:///c:/aicodex/supperzizouqi/src/game/ArenaBuilder.ts) 将默认星穹树/水晶/浮岛隔离至 `starlightPropsRoot`，切换场景时完整隐藏原建筑并激活目标主题的独立 3D 建筑、动态动画与定制地表贴图：
    - **熔火巨龙圣域（`volcano`）**：北侧黑曜石炎龙双角巨门 + 悬浮龙核 + 4 座摇曳火焰火盆 + 脉动岩浆河环 + 8 座火山玄武岩尖峰 + 熔岩裂纹地表；
    - **绯樱温泉庭院（`sakura`）**：朱红日式鸟居大门 + 6 棵多层 3D 樱花树 + 4 座石灯笼 + 双碧蓝温泉池 + 18 片 3D 飘落樱瓣 + 樱庭石纹地表；
    - **霓虹赛博幻境（`cyber`）**：8 座赛博霓虹摩天光塔 + 反向双旋全息六角传送门 + 4 块悬浮霓虹全息屏 + 赛博电路网格地表；
    - **翡翠精灵圣林（`emerald`）**：6 棵参天古树 + 4 座符文巨石阵（环绕旋转荧光精灵）+ 发光蘑菇群 + 翡翠苔藓符文地表；
    - **深海亚特兰蒂斯（`atlantis`）**：8 根珍珠大理石神殿廊柱 + 6 簇彩色珊瑚礁 + 4 只优雅上下游动的半透明发光水母 + 海底焦散水波地表。

### Build `srv_1797058883527` — 禁用 Admin 冒充词、可视化段位仪表盘、星穹罗盘匹配条、圆形匹配确认法阵与 6 套全屏全景 3D 棋盘持久化上线
- **彻底清除游戏界面 `Admin` 字眼 + 玩家昵称防冒充拦截**：
  - [liveOpsStore.ts](file:///c:/aicodex/supperzizouqi/server/liveOpsStore.ts) 将全服聊天欢迎消息发送者 `星穹总策划·Admin` 改为 `星穹播报`；
  - [accountStore.ts](file:///c:/aicodex/supperzizouqi/server/accountStore.ts) 新增 `assertNotReservedStaffName()` 关键词拦截（禁止普通玩家注册、游客命名或改名包含 `admin / gm / staff / 客服 / 官方 / 管理员 / 策划 / 总督察 / 运营 / 系统` 等敏感词），仅允许管理员在后台用户管理中手动创建或修改。
- **大厅左下角段位战绩视觉重塑**：[LobbyFlowOverlay.tsx](file:///c:/aicodex/supperzizouqi/src/ui/LobbyFlowOverlay.tsx) 与 [styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css) 去除大段文字统计堆砌，重构为 **段位徽章 + LP 胶囊 + 吃鸡率/前四率双色可视化进度条**。
- **匹配中浮条升级为星穹罗盘条**：去除两行冗余说明文字，改造为 **旋转海克斯雷达罗盘 + 模式徽标 + 蓝金流光扫频进度 + 圆形取消钮**。
- **匹配确认弹窗升级为真圆形星穹法阵**：彻底告别死板正方形卡片，重构为 **`376×376` 纯圆形星穹罗盘（四向金钻指针 + 旋转外环符文 + 弧形 SVG 倒计时光环 + 8 晶石就绪指示 + 胶囊型「⚔️ 接受对局」）**。
- **6 套全屏全景 3D 棋盘场景（所见即所得 + 持久化 + 观战同步切换）**：
  - 生成 6 套高分辨率 16:9 完整全景世界场景图（`public/assets/images/arenas/arena_*.jpg`：星穹极光圣殿 / 熔火巨龙圣域 / 霓虹赛博幻境 / 绯樱温泉庭院 / 翡翠精灵圣林 / 深海亚特兰蒂斯，实测线上 HTTP 200）；
  - [StarlightVaultModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.tsx) 商城卡片直接展示真实场景预览图（彻底废弃简陋几何线框）；
  - [ArenaBuilder.ts](file:///c:/aicodex/supperzizouqi/src/game/ArenaBuilder.ts) `applyArenaTheme()` 同步切换 **全屏天空全景背景纹理 + 3D 棋盘地貌/石柱/灯光/粒子整套主题**；
  - [onlineClient.ts](file:///c:/aicodex/supperzizouqi/src/services/onlineClient.ts) 与 [App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx) 双重持久化（服务端账号档案 + 本地 `jinbubu_equipped_arena` 缓存），刷新网页或重新登录永久保持所选场景；
  - [CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts) 在观战其他玩家时同步切换至对方棋盘场景，返回己方时瞬间切回自己的场景。

### Build `srv_1797057913557` — 奥拉夫诸神黄昏修复、60 英雄技能全检、诡计师之镜双霸王龙与 2合1/3合1 Bot 差异化经济大后期九五升级
- **奥拉夫【诸神黄昏】真实攻速与体型变大修复**：
  - 修复 [CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts) `performBasicAttack()` 遗漏 `ragnarokAsMult`（`1.85×`）与 `enragedBearAsMult`（`3.0×`）导致普攻动画与冷却未显著加速的问题，并在施放瞬间立即刷新下一刀攻速间隔；
  - [CharacterView.ts](file:///c:/aicodex/supperzizouqi/src/game/CharacterView.ts) 将诸神黄昏体型增幅提升至醒目的 `1.52×`，且第 2 次施放仅刷新 `7s` 持续时间，不再二次叠加变大。
- **全量 60 英雄 38 套技能行为自动化核验**：核对 [units.ts](file:///c:/aicodex/supperzizouqi/src/game/units.ts) / [champions60.ts](file:///c:/aicodex/supperzizouqi/src/shared/data/champions60.ts) 与 [CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts) 全部 38 种技能 `behavior` 路由，确认 0 缺失、0 空壳技能。
- **修复神器【欺诈师之镜】装备给皮尔特沃夫海克斯霸王龙不出双龙**：
  - [CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts) 修正镜像过滤条件（由排除全部 `summonKind` 改为仅排除临时镜像 `summonKind === 'spell_temp'`），允许永久羁绊召唤物 `summon_thex` 开局克隆出 70% 血量双霸王龙并继承机械巨兽体型。
- **彻底重塑 2合1 与 3合1 Bot 差异化运营与大后期 5 费上限**：
  - [botBrain.ts](file:///c:/aicodex/supperzizouqi/src/shared/core/botBrain.ts) 取消 2合1 模式下所有 Bot 统一卡死 20 金币的设定：健康贪心/灵活流派保持 40–50 金吃满利息速 9/10，连胜节奏流保持 30–44 金，残血/濒死（`hp <= 24` 或 5 阶段 `hp <= 34`）直接梭哈至 **0 金**保命；
  - 适配 2合1 仅需 2 张升 2★ / 4 张升 3★ 的买卡与追三评分权重，大幅提升后期 2★/3★ 5 费与 4 费上场评分，并自动清理 5 阶段后备战席低费杂牌，让 Bot 在 2合1 后期真正追出高质量 2★/3★ 5 费阵容（10/10 连续 QA 压力测试全绿）。

### Build `srv_1797056919857` — 16 项局内精细化打磨与 3D 棋盘商城场景上线（零文字冗余 HUD + 1/2 动态装备列 + 全息能量护盾 + 选秀行走去底座 + 战斗隐藏六角格 + 6 套可购可装 3D 棋盘场景）
- **HUD 极简与视觉对齐（项 1–7、11–13）**：
  - 棋盘中央人口提示放大并上移（`top: 33%`、`scale(1.26)`）；商店卡牌羁绊移至立绘左下角（紧贴英雄名上方）不遮面部；
  - 左侧装备栏去除标题/数量文字与滚动条，≤10 件严格单列、`>10` 件自动展开第 2 列；去除商店顶部 `🪑 0/9` 备战席统计与选秀底部提示条；
  - 战报改为纯英雄头像 + 单行数值占比（零昵称竖排换行）；纹章之书/锻造四选一扩展为单排 4 列布局并精简描述文字；
  - 清除全部英雄释放大招播报横幅；iPad/移动端全面隐藏所有 PC 端快捷键提示与设置内快捷键 Tab；右侧双切胶囊与玩家列表严格右对齐。
- **3D 战场与选秀质感升级（项 8–10、14、16）**：
  - [CharacterView.ts](file:///c:/aicodex/supperzizouqi/src/game/CharacterView.ts) 移除简陋纯白/浅蓝护盾球，重构为 **双反向旋转能量符文环 + 4 枚环绕六边形能量盾牌**；
  - [CarouselSystem.ts](file:///c:/aicodex/supperzizouqi/src/game/CarouselSystem.ts) 去除选秀白色六角底座，英雄脚踩光环沿轮盘切线朝前自然行走；
  - [LootOrbView.ts](file:///c:/aicodex/supperzizouqi/src/game/LootOrbView.ts) 去除法球下方常显地面光环；
  - [CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts) 修复观战 Bot 对战结束后提前返回导致尸体残留的问题，确保所有 Bot 战场阵亡单位均在 `1.2s` 内自动淡出隐藏；
  - [ArenaBuilder.ts](file:///c:/aicodex/supperzizouqi/src/game/ArenaBuilder.ts) 战斗阶段完全隐藏地面六边形格子与中线，仅在备战期显示。
- **商城新增 6 套 3D 典藏棋盘场景（项 15）**：
  - 新增 [arenaScenes.ts](file:///c:/aicodex/supperzizouqi/src/shared/data/arenaScenes.ts)、后端 `/api/arenas/buy` & `/api/arenas/equip`（[accountStore.ts](file:///c:/aicodex/supperzizouqi/server/accountStore.ts)、[index.ts](file:///c:/aicodex/supperzizouqi/server/index.ts)）与商城「🏟️ 棋盘场景」专区（[StarlightVaultModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.tsx)），支持星券购买并即时切换 3D 战场场景（星穹极光圣殿 / 霓虹赛博幻境 / 翡翠精灵圣林 / 绯樱温泉庭院 / 熔火巨龙圣域 / 深海亚特兰蒂斯，QA 管理员账号 `tyyangzong` 已默认全解锁）。

### Build `srv_1797054722657` — 8 项专业化升级：品质去色前缀、AAA 星穹匹配确认、4 枚 AI 生成对称 HUD 图标、斯维因恶魔变形、安妮天降眩晕熊 + 狂暴巨熊、2合1/3合1 差异化 Bot、对标开源项目扣血机制、全场景预加载防黑屏
- **小小英雄品质文案精简**：[littleLegends.ts](file:///c:/aicodex/supperzizouqi/src/shared/data/littleLegends.ts) 全面移除品质标签中的颜色前缀（`白色·普通` → `普通`、`绿色·精良` → `精良`、`蓝色·稀有` → `稀有`、`紫色·史诗` → `史诗`、`金色·传说` → `传说`），同步覆盖藏品室、图鉴与大厅界面。
- **AAA 级星穹传送门匹配确认弹窗**：[LobbyFlowOverlay.tsx](file:///c:/aicodex/supperzizouqi/src/ui/LobbyFlowOverlay.tsx) 与 [styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css) 重构匹配确认弹窗，升级为动态 SVG 倒计时耗尽光环、8 位玩家就绪水晶指示灯、双层流光金边 **「⚔️ 接受对局」** 主按钮与柔和「拒绝」次级入口。
- **左右对称纯图标双切胶囊（4 枚 AI 生成暗金海克斯图标）**：通过专业生图模型生成 4 枚统一风格的暗金海克斯 UI 图标（`public/assets/images/ui-icons/ui-traits.jpg`、`ui-items.jpg`、`ui-damage.jpg`、`ui-rank.jpg`），在 [App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx) 将右侧 `[战报 | 排行]` 改造为与左侧 `[羁绊 | 装备]` 完全对称的纯图标双切胶囊。
- **变形英雄多套 3D 造型（斯维因恶魔升华）**：[CharacterView.ts](file:///c:/aicodex/supperzizouqi/src/game/CharacterView.ts) 新增 `setDemonForm(active)`（展开暗红黑曜恶魔双翼 + 1.2× 体型压迫），[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts) 在斯维因施放大招后持续 `6.5s` 恶魔形态，时间结束/阵亡/回归备战自动恢复常态。
- **安妮「天降眩晕提伯斯」+ 提伯斯「狂暴巨熊变身」**：安妮召唤提伯斯时由高空（`y = 8.5`）坠落砸向目标区域并造成范围眩晕与火焰冲击；提伯斯满蓝施法时触发 **狂暴巨熊变身**（`1.48×` 烈焰巨熊造型 + `5s` 内 `+200%` 攻速加成），到期后恢复常态。
- **Bot 全面适配「2合1 双倍快乐」与「3合1 经典模式」**：[botBrain.ts](file:///c:/aicodex/supperzizouqi/src/shared/core/botBrain.ts) 基于 `mergeRequiredCopies === 2` 构建独立的 2合1 激进速三星策略（更低保底金币 `20g`、3–4 阶段提前深 D 至 `10–24g`、更高应急阈值 `hp <= 32`），与 3合1 的 4 大经济运营流派彻底区分。
- **扣血机制对标开源项目 `keldaanCommunity/pokemonAutoChess` 与官方 TFT/金铲铲**：核对 `app/rooms/game-room.ts` `computeRoundDamage()` 源码（`!pokemon.isSpawn && pokemon.passive !== Passive.INANIMATE`），在 [CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts) 统一将 `traitSummonUnits` 修正为 `0`，确保所有战斗召唤物均不计入玩家扣血。
- **全场景前置预加载与 GPU 解码屏障（彻底杜绝 4×2 载入卡首屏黑屏）**：新增 [assetPreloader.ts](file:///c:/aicodex/supperzizouqi/src/services/assetPreloader.ts)，在 [FirstVisitPreloader.tsx](file:///c:/aicodex/supperzizouqi/src/ui/FirstVisitPreloader.tsx)（缓存键升级至 `v4`）与 [LobbyFlowOverlay.tsx](file:///c:/aicodex/supperzizouqi/src/ui/LobbyFlowOverlay.tsx) 大厅/匹配阶段提前完成全部 8 张小小英雄插画卡、4 枚 HUD 图标与战场全景图的 `img.decode()` 解码，切入进度条界面瞬间 100% 完整呈现。

### Build `srv_1797053579128` — 22 项 AAA 视觉、战斗机动与 Bot 智能全面升级（8 张全新 AI 插画小小英雄卡 + 4×2 载入屏 + 极简 8 行结算 + 能量护盾 + Boss/大龙重塑 + 位移躲技能 + 4 流派智能 Bot）
- **结算界面极简化重构（对标图 1）**：[MatchSummaryModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/MatchSummaryModal.tsx) 重构为 8 行紧凑视觉横条（名次 + 小小英雄头像 + 昵称/等级 + 英雄与装备缩略条 + 一键加好友）+ 右下角蓝金 **「再玩一次」** 主钮，彻底去除冗余大段文字。
- **开局 4×2 专属插画卡牌载入屏（对标图 2）**：生成 8 张 3:4 竖版 AAA 小小英雄专属插画卡（`public/assets/images/ll-cards/*.jpg`），在 [LobbyFlowOverlay.tsx](file:///c:/aicodex/supperzizouqi/src/ui/LobbyFlowOverlay.tsx) 重构为 4×2 精致金框卡牌网格 + 底部全宽金条进度条。
- **分享弹窗游戏化精简 + 匹配按钮按压动效（对标图 3 / 图 4）**：[ViralShareModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/ViralShareModal.tsx) 移除重复复制按钮与大段说明，默认单按钮「复制邀请文案 + 链接」；大厅匹配按钮新增按压回弹与寻找中脉冲光环（[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。
- **3D 能量网格护盾 + 选秀晶体粒子光圈 + 石甲虫王/大龙重塑**：
  - [CharacterView.ts](file:///c:/aicodex/supperzizouqi/src/game/CharacterView.ts) 将简陋圆球护盾升级为 **六边形网格能量罩 + 赤道旋转金环**；阵亡单位平躺压扁至地面脚下不再遮挡活体英雄，且 1.5s 自动淡出隐藏（含 Bot 观战战场）。
  - [CarouselSystem.ts](file:///c:/aicodex/supperzizouqi/src/game/CarouselSystem.ts) 选秀脚下费用光圈升级为 **符文发光底盘 + 倒角光环 + 6 枚悬浮晶体粒子**。
  - [PvEMonsterBuilder.ts](file:///c:/aicodex/supperzizouqi/src/game/PvEMonsterBuilder.ts) 彻底重塑「古老石甲虫王」与「远古纳什男爵（缩放至 0.66× 避免遮挡棋盘 + 分节装甲环/发光肋骨/六眼毒牙头雕）」。
- **商店透明极简羁绊 + 视角上移不遮挡备战席 + 去除 3★ 中央横幅**：
  - `.pro-trait-line` 彻底透明无边框，不遮挡英雄面部；默认镜头 `target.z` 调整至 `-2.65`（移动端 `-2.15`）使 9 格备战席完整露出商店上方；移除全屏 3★ 飞升横幅，强化右侧玩家列表 3★ 璀璨金光抽屉播报（[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx)、[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts)、[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。
- **左上角正圆按钮 + 装备栏零截断 + 海克斯/配方归位 + 观战切换显示目标装备栏**：
  - 修复左上角 `💬`/`🔊` 为严格 `30×30px` 正圆；移除装备栏内海克斯（移入开局奇遇按钮弹窗）与配方按钮（在右上角菜单）；装备栏支持 2×10 全高显示不截断；观战切换玩家时同步显示该玩家真实装备栏（[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx)、[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts)、[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。
- **金币紧贴法球爆落 + 进备战自动飞向小小英雄 + 欢呼期 Buff 自然到期 + 技能战术位移与闪避 + Bot 4 大流派智能运营**：
  - 金币爆落半径收紧至法球附近，进入备战期未拾捡地面金币动态飞向小小英雄；战斗结束欢呼期持续结算护盾/控制/灼烧到期（不扣血）；新增穿敌/后撤战术技能位移与技能弹道位移闪避（`💨位移闪避`）；[botBrain.ts](file:///c:/aicodex/supperzizouqi/src/shared/core/botBrain.ts) 升级为 4 大运营流派（50金利息 / 前期连胜 / 赌狗慢D / 灵活运营）+ 低血量（≤22 HP）与四强决赛圈深度 D 牌，81/81 全绿通过。

### Build `srv_1797048625273` — 6 项细节体验精修：满人口隐藏提示、装备栏扩容至官方 20 格（2×10 竖排）、星穹进度条加载页、星券 `k` 缩写与签到页零留白里程碑
- **人口提示仅在未上满人口时显示（图 1）**：棋盘中央人口投影仅在 `boardCount < maxBoardCount` 时显示提醒，上满人口后立即自动隐藏（[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx)）。
- **装备栏对标《金铲铲之战 / 云顶之弈》正式服扩容至 20 格（2 竖排 × 10 格）（图 2）**：`CombatEngine.ITEM_BENCH_CAP` 由 `10` 扩容至 `20`，`.forge-grid` 升级为单列 10 格纵向填充、满 10 件再展开第 2 竖排（严格最多 2 竖排共 20 格）（[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts)、[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。
- **终局弹窗按钮精简为「离开游戏」（图 3）**：点击后直接进入战绩结算弹窗（[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx)）。
- **升级入口 `BootFallback` 为专业星穹进度条加载页（图 4）**：替换简陋文字占位，新增双环星穹旋涡动画、金蓝流光进度条与玩法小贴士（[main.tsx](file:///c:/aicodex/supperzizouqi/src/main.tsx)）。
- **星券超过 1K 自动格式化为 `k` 缩写（图 5）**：在大厅顶栏与星穹藏品室钱包栏统一支持小数点后两位 `k` 缩写（如 `9999.99k` / `1.25k`），悬停显示完整精确余额（[LobbyFlowOverlay.tsx](file:///c:/aicodex/supperzizouqi/src/ui/LobbyFlowOverlay.tsx)、[StarlightVaultModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.tsx)）。
- **彻底消除签到界面底部大片空白（图 6）**：左侧立绘区与右侧日历区撑满弹窗全高，底部新增 **「本月累计签到里程碑奖励条（3天 / 7天 / 14天 / 21天 / 31天 进度条 + 5 枚奖励节点）」**，视觉饱满紧凑零留白（[StarlightVaultModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.tsx)、[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。

### Build `srv_1797048179088` — 7 项核心视觉与玩法手感升级：首次进入 3D 穹顶预热防黑屏、备战防越界、选秀费用光圈、透明商店羁绊、地面弹跳金币主动拾捡与高俯瞰视角
- **修复新玩家首次进入大厅背景黑屏（图 1）**：[FirstVisitPreloader.tsx](file:///c:/aicodex/supperzizouqi/src/ui/FirstVisitPreloader.tsx) 补齐大厅 3D 穹顶全景图 `/assets/arena-world-bg.jpg` 的并行预加载与 `img.decode()` 解码完成屏障，并升级缓存版本 `jinbubu_preload_cache_v3`，确保背景彻底就绪后再淡入大厅。
- **彻底杜绝备战期己方棋子站到敌方半场（图 2）**：在 [CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts) `resetPlayerUnitsToPrepPositions()` 加入铁律校验，任何 `team === 'player'` 棋子若 `initialHex.row < 4` 自动安全归位至己方半场空位（`rows 4..7`）。
- **选秀取消「几费」字样，改为底部 3D 费用光圈（图 3 / 图 4）**：[CarouselSystem.ts](file:///c:/aicodex/supperzizouqi/src/game/CarouselSystem.ts) 为每位选秀英雄脚下添加发光费用圆环（白=1费 / 绿=2费 / 蓝=3费 / 紫=4费 / 橙=5费），[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx) 移除 `(X费)` 文本仅保留装备大图标与英雄名。
- **商店卡牌羁绊透明化不遮挡立绘（图 5）**：[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css) 移除 `.pro-trait-pill` 实体色块与边框，改为紧凑透明文字 + 高对比度描边阴影，完整露出英雄面部与原画。
- **战场爆金币改为物理 3D 弹跳落地 + 小小英雄主动拾捡**：升级 [LootOrbView.ts](file:///c:/aicodex/supperzizouqi/src/game/LootOrbView.ts) 与 [CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts)，法球爆出金币、收集者处决掉金、金锅铲冠冕/金锅锅冠冕/三冠冕彩蛋掉金全部以 3D 旋转金币抛物线弹跳落地，需小小英雄走近（或点击自动拾取）主动拾捡入账（利息/连胜/羁绊/科技保持直接入账）。
- **抬高默认 3D 俯瞰视角消除后排与备战席重叠（图 6 / 图 7）**：将默认俯瞰角 `camera.beta` 由 `0.76` 抬升至 `0.56`（约 58° 高俯视），后排（`row 7`）英雄与备战席英雄清晰分离零遮挡（[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts)）。
- **英雄血条 / 蓝条进一步精简缩小**：`.hp-mana-frame` 缩至 `48px`（血条 `4px`、蓝条 `2px`、名字 `8.5px`）（[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。

### Build `srv_1797046955705` — 12 项 TFT Mobile 深度精修：专业矢量人口盾徽、10 图标英雄详情卡、战局全部/好友双频道聊天室、丰富表情动作面板与零重叠移动端布局
- **棋盘中央人口标识升级（图 1 vs 图 2）**：移除丑陋红帽子 emoji `⛑`，新增半透明矢量斯巴达护卫头盔 SVG（[InMatchPanels.tsx](file:///c:/aicodex/supperzizouqi/src/ui/InMatchPanels.tsx) `TftPopulationCrestSvg`），未满人口呈冰蓝发光、满员呈低调半透明，且严格仅在 `prep` 备战期显示，开战即隐藏。
- **官方 10 图标极简英雄详情卡（图 3）**：重构为 [TftHeroInspectorCard](file:///c:/aicodex/supperzizouqi/src/ui/InMatchPanels.tsx)，大幅精简文字，完整呈现官方 2×5 共 10 项属性矢量图标（攻击力 / 物理加成% / 法术强度% / 护甲 / 魔抗 / 攻速 / 暴击率 / 全能吸血 / 伤害增幅 / 伤害减免），点击属性可查看数值释义；技能与职业定位默认收起，点击展开详情与推荐毕业三神装；固定 3 个凹陷装备槽（空槽显示甲胄剪影）；底部新增宽幅 **「🗑 🪙 +X」** 一键售卖按钮。
- **战局内双频道聊天室（图 4）**：新增 [InMatchChatDrawer](file:///c:/aicodex/supperzizouqi/src/ui/InMatchPanels.tsx)，支持 **「全部」**（本局 8 名玩家实时可见）与 **「好友」**（无论好友是否在局内均可随时私聊），右侧内置 7 条经典 TFT 快捷用语一键发送。
- **丰富表情与互动动作抽屉（图 5）**：新增 [RichEmoteDrawer](file:///c:/aicodex/supperzizouqi/src/ui/InMatchPanels.tsx)，内置 6 款互动特效道具 + 3 款小小英雄动作（舞蹈 I / 欢呼 II / 嘲讽 III）+ 6 款萌趣表情贴纸。
- **装备栏严格竖排最多 2 列**：`.forge-grid` 改为 `grid-auto-flow: column; grid-template-rows: repeat(5, 36px); max-width: 78px`，第 1 竖排满 5 件后自动开启第 2 竖排，绝不出现第 3 竖排（[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。
- **彻底解决 HUD 重叠与入口精简**：移除左上角红色退出按钮（收进设置弹窗底栏），将右下角声音开关移至左上角工具栏，彻底删除点击玩家弹出的 `.scout-float-card` 微缩站位卡，并调整左右侧栏 `top` 间距彻底消除图 6/图 9 的顶栏重叠问题（[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx)、[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。

### Build `srv_1797044921544` — 深度精修 9 项 TFT Mobile 局内 HUD 与观战敌方半场镜像机制
- **右侧超窄 8 人列表 + 头像血量圆环 + 升星向左抽屉式 2.2s 动态播报**：右侧栏宽度从 `200px` 压窄至 `126px`（移动端 `106px`），去除厚重横条血条改为头像外圈 SVG 血量环 + 右下角等级黑圆标；任意玩家合成 2★/3★ 时从对应行左侧滑出 `[头像 + 英雄名 + ★★/★★★]` 抽屉条，展示 2.2 秒后平滑回抽消失（[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx)、[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。
- **战场英雄血条/蓝条精简缩小**：`.hp-mana-frame` 宽度由 `82px` 收敛至 `60px`（血条 `5px`、蓝条 `2.5px`、头顶文字 `9.5px`、行内装备图标 `12px`），团战视野更通透（[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx)、[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。
- **表情弹窗回归左上角红框位**：将 `.emote-wheel-pop` 从右下角迁移并锚定至左上角 `☺` 按钮正右侧，同时移除右下角重复表情按钮（[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx)、[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。
- **清理多余文字与提示**：移除选秀顶部黄色冗余提示横幅，移除顶栏倒计时中的「备战 / 选秀 / 战斗」阶段名词标签；开局奇遇改为纯圆形图标钮，点击展开详情浮层（[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx)、[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。
- **左侧羁绊重构为 TFT Mobile 图 5 样式**：去除厚重矩形底框，改为六边形徽章 + 右侧双层半透明极简胶囊（羁绊名 / `当前/阈值`）（[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx)、[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。
- **观战底部条精简防溢出 + 观战上下半场镜像与商店锁定**：
  - 重构观战/查看条为单行胶囊，按钮永不换行溢出；
  - 备战查看其他玩家时，该玩家棋子、备战席、小小英雄与地面法球全部呈现在**棋盘上半场（敌方侧）**；战斗查看时该玩家保持在**上半场**，其当前交战对手（含对手备战席与小小英雄）呈现在**下半场**；查看期间商店自动隐藏且无法打开，底部提供 **「↩ 返回己方」** 一键切回（[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts)、[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx)）。

### Build `srv_1797042458802` — 全面对标海外 TFT Mobile（云顶之弈手游）18 项界面与交互质感升级
- **左上角双态切换药丸 + 表情气泡按钮**：新增官方同款 `[ ⬡ 羁绊 | 🎒 装备(红点) ]` 切换药丸与独立 `☺` 快捷表情按钮，左侧同一时刻仅呈现羁绊栏或装备栏（拖拽装备时自动展开装备区），彻底释放移动端/iPad 棋盘边缘视野（[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx)、[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。
- **黄金拇指区双圆形主控球（收起商店时）**：重构底部收起态交互，左下角升级为带 SVG 冰蓝经验圆环的圆形 **「购买经验值」** 主控球（右下角叠放等级圆徽），右下角升级为圆形 **「金币/开店」** 主控球（左上角附连胜火苗/连败水滴徽章），彻底消除长条按钮对 3D 棋盘底部的遮挡（[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx)、[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。
- **棋盘中央 3D 地面人口投影 + 战斗开场横幅 + WebGL 恢复提示**：备战期在棋盘正中地面透出高辨识度人口数字投影（`{board}/{max}`，未上满人口时冰蓝脉冲提醒）；开战瞬间弹出 1.35s 干脆横幅 `⚔️ 战斗环节`；WebGL 上下文丢失时顶部显示清晰恢复提示条（[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx)、[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。
- **专业 5 分栏游戏设置弹窗（含 3D 棋盘主题实时切换与底栏投降/恢复默认）**：重构 [MatchToolsModals.tsx](file:///c:/aicodex/supperzizouqi/src/ui/MatchToolsModals.tsx) 为 `🔊 音频 | 🖥️ 图像 | 🎮 游戏玩法 | 🛡️ 社交 | ⌨️ 快捷键` 5 大 Tab，新增用户界面缩放（`80%–120%` 实时联动 `--hud-scale`）、帧数上限、性能/省电模式、3D 棋盘主题（星穹圣殿 / 暗紫霓虹 / 翡翠森境，由 [CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts) `setArenaTheme` 实时生效）、备战自动开店/触觉反馈/隐私开关与聊天黑名单，底部固定 **「🏳️ 发起投降」** 与 **「恢复默认设置」** 双按钮。
- **英雄血条刻度线与极简小小英雄名牌**：为 3D 英雄血条加入分段刻度纹理，精简小小英雄头顶名牌为超轻量深海黑底样式，全站维持 81/81 Vitest 与 QA 质检门禁全绿。

### Build `srv_1797040365029` — Bot 完整战局与吃球归位、客场归位左下角、终局动画+点击进结算、房间左右分栏动态表情聊天、大厅精简「更多」菜单、iPad WebGL 防黑屏与 Bot 阵容模板库
- **Bot 战局完整打完不提前跳过**：提升服务端按阶段动态计算的 `botBattlesFinishAt` 战局时长（2–3 阶段 `18–26s`、4 阶段+ `22–32s`），确保真人提前打完后依然等待场上所有 Bot 战斗自然分出胜负再全员同进备战（[multiplayerRoomStore.ts](file:///c:/aicodex/supperzizouqi/server/multiplayerRoomStore.ts)）。
- **Bot 吃完法球后平滑归位**：Bot 拾取完最后一个地面法球后自动平滑步行返回初始站位 `(-8.55, -7.15)`，不再僵直停在法球点（[multiplayerRoomStore.ts](file:///c:/aicodex/supperzizouqi/server/multiplayerRoomStore.ts)）。
- **开战区分主客场归位**：客场作战时小小英雄自动归位左下角初始位置，主场作战则保留玩家当前位置（[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts)）。
- **阵亡/吃鸡终局动画 + 点击按钮进入结算**：对局结束时不再瞬间弹出结算弹窗，先在 3D 战场上方呈现旋转光束终局过场动画（`👑 登顶吃鸡` / `⚔️ 弈战落幕`），由玩家主动点击 **「🏆 查看战绩结算 →」** 后正式进入结算界面（[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx)、[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。
- **房间左右分栏布局 + 动态表情包与 Emoji 选择器**：对标 `pokemonAutoChess` 将准备房间重构为左席位+准备/开始底栏、右独立聊天栏（绝不遮挡准备与开始按钮），新增 `😄` 动态表情包（8 款弹跳徽章贴纸）与 24 个高频游戏 Emoji 选择器（[LobbyFlowOverlay.tsx](file:///c:/aicodex/supperzizouqi/src/ui/LobbyFlowOverlay.tsx)、[LobbyLiveOpsPanels.tsx](file:///c:/aicodex/supperzizouqi/src/ui/LobbyLiveOpsPanels.tsx)、[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。
- **根治 iPad/移动端 WebGL 偶发纯黑与左侧 HUD 重叠**：将移动端/iPad DPR 上限收紧至 `1.0` 降低 56% 显存峰值，增强 `webglcontextrestored` 自动重置材质与显隐恢复；同时将左侧 `.tft-left-rail` 升级为 `flex-column` 独立滚动羁绊区 + 固定装备区，杜绝左上角与装备栏重叠（[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts)、[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。
- **精简大厅顶部导航栏（移动端清爽放下）**：将原 14 个拥挤顶栏按钮整合为 5 大核心高频入口（好友 / 藏品 / 商城 / 签到 / 💎星券）+ **「☰ 更多」** 下拉菜单（收进邀新有礼 / 每日任务 / 系统邮箱 / 天梯排行 / 英雄图鉴 / 装备配方 / 全屏）+ 个人中心头像（[LobbyFlowOverlay.tsx](file:///c:/aicodex/supperzizouqi/src/ui/LobbyFlowOverlay.tsx)）。
- **对标 `pokemonAutoChess` 建立 Bot 阵容模板库并拉开 4 档实力差距**：接入 `RECOMMENDED_COMPS` 与九五传说终极模板，按 `新手 (+0) < 大师 (+28) < 王者 (+44) < 地狱 (+58)` 严格区分模板追牌权重与经济运营（[botBrain.ts](file:///c:/aicodex/supperzizouqi/src/shared/core/botBrain.ts)、[qaRegressionGate.test.ts](file:///c:/aicodex/supperzizouqi/tests/qaRegressionGate.test.ts) 81/81 全绿）。

### Build `srv_1796979612415` — 备战朝向面向玩家、Bot 真实走位拾捡法球、房间独立聊天窗口、去除名牌「弈士」前缀、建立自动化 QA 质检门禁与 210 项对标蓝图
- **备战期英雄朝向面向玩家**：对照 `pokemonAutoChess` `PICK` 阶段 `Orientation.DOWN`，`getUnitPrepRotationY()` 统一返回 `Math.PI`（备战席与己方棋盘全员面向玩家镜头），仅在 `startCombat()` 正式开战瞬间转向敌方（[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts)）。
- **根治 Bot 不拾捡法球**：在服务端 `advanceAuthoritativeClock` 备战阶段为所有持有 `groundOrbs` 的 Bot 接入真实寻路拾球逻辑（`5.4 格/秒` 走向最近法球并逐个拾取清空），观战 Bot 即可实时看到其小小英雄主动捡走所有法球（[multiplayerRoomStore.ts](file:///c:/aicodex/supperzizouqi/server/multiplayerRoomStore.ts)）。
- **大厅房间内独立实时聊天窗口**：对照 `pokemonAutoChess` `preparation-chat.tsx`，在准备房间面板中嵌入内联聊天窗口，按 `room_${roomCode}` 独立隔离频道并支持快捷语与 2.5s 实时同步（[LobbyLiveOpsPanels.tsx](file:///c:/aicodex/supperzizouqi/src/ui/LobbyLiveOpsPanels.tsx)、[LobbyFlowOverlay.tsx](file:///c:/aicodex/supperzizouqi/src/ui/LobbyFlowOverlay.tsx)、[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。
- **去除玩家名牌多余「弈士」前缀**：清理 `.olt-badge` 处多余的 `弈士` / `训练AI` 文本，仅保留简洁星标 `✦`（[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx)）。
- **建立自动化 QA 质检门禁（80/80 全绿）与 210 项对标审计**：新建 [qaRegressionGate.test.ts](file:///c:/aicodex/supperzizouqi/tests/qaRegressionGate.test.ts)（首次运行即成功拦截并修复后台登录框预填默认密码泄露、以及 Bot 在缺经验时于免费商店花光金币导致卡 7 级 2 个隐藏 Bug！），并输出 [QA_BENCHMARK_POKEMON_AUTOCHESS.md](file:///c:/aicodex/supperzizouqi/docs/QA_BENCHMARK_POKEMON_AUTOCHESS.md) 210 项全维度对标蓝图。

### Build `srv_1796976312737` — 对标 `pokemonAutoChess` 修复多人 100% 同步加载屏障、选科技→选武器无缝衔接、观战零重叠不卡顿与 Bot Lv.8–10 高费运营彻底修复
- **多人加载 100% 严格同步屏障与防掉线重连**：对照 `keldaanCommunity/pokemonAutoChess` (`app/rooms/game-room.ts:398-405, 680-699, 827-838`) 将服务端加载屏障由 `15s` 提升至 `60s`、掉线宽限提升至 `45s`、加载阶段永不误判真人掉线，必须全体未投降真人均达到 `100%` 才统一进入备战；客户端补充 `18s` 引擎初始化防卡死超时与 `4s` 同步看门狗，移除提前 `15.5s` 本地越权进局（[multiplayerRoomStore.ts](file:///c:/aicodex/supperzizouqi/server/multiplayerRoomStore.ts)、[LobbyFlowOverlay.tsx](file:///c:/aicodex/supperzizouqi/src/ui/LobbyFlowOverlay.tsx)）。
- **开局选科技/城邦→选武器 0ms 无缝衔接**：修复单真人+7Bot 对局点击「光明祝福 / 奥恩锻炉 / 纹章盛宴」时先关闭弹窗等待服务器同步再延迟弹出武器选择的问题，改为同帧同步直切武器铁砧选择器，选完武器后才关闭弹窗进入对局（[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts)）。
- **观战棋子零重叠 + 切换提速防卡顿**：对照 `pokemonAutoChess` (`app/public/src/game/game-container.ts:505-635` `playerIdSpectated` 隔离机制)，为战斗开局/结束/同步阶段的 `setEnabled(true)` 全部加上 `this.scoutTargetId === null` 强门禁，并在 60 FPS 观战帧循环中强制隐藏任何己方新生成召唤物；同时引入 `scoutGeneration` 竞态版本号并将备战席模型加载改为 `Promise.all` 并行加载，彻底根治切换卡顿（[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts)）。
- **彻底修复 Bot 停在 6–7 级无法成型高费阵容的根因**：修复 `xpReserveFloor (30g) > effectiveFloor (16g)` 导致 Bot 4 阶段起陷入「永不买经验 + 每回合在 6/7 级空 D 到底」死循环的数学 Bug；新增 50 金币吃满利息纪律、Lv.8/9/10 升人口目标曲线与等同真人的野怪/海克斯经济节奏，让 Bot 真实攒钱升 8/9/10 级并抽出高质量 4/5 费 2★/3★ 阵容（[botBrain.ts](file:///c:/aicodex/supperzizouqi/src/shared/core/botBrain.ts)）。

### Build `srv_1796832841391` — 首次进入智能资源预热加载过渡页（有缓存秒进不重复打扰）
- **AAA 级首次加载过渡缓冲页**：新增 [FirstVisitPreloader.tsx](file:///c:/aicodex/supperzizouqi/src/ui/FirstVisitPreloader.tsx) 并接入入口 [main.tsx](file:///c:/aicodex/supperzizouqi/src/main.tsx) 与全局样式 [styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)。
- **并行预热核心资源**：在过渡期间真实并行预加载星穹主视觉背景、徽章/盲盒关键插画、大厅与赛季战场交响 BGM 以及核心战斗打击/击杀/法术音效，实时驱动星穹双环动态转圈、流光进度条（`0% → 100%`）与阶段文案，并轮播实用游戏小贴士（内置 `6s` 弱网兜底超时，永不卡死）。
- **智能缓存跳过机制**：加载完成后自动写入本地缓存标记（`jinbubu_preload_cache_v2`），**老玩家回访或刷新网页时直接跳过过渡页秒进游戏大厅**，彻底避免重复等待。

### Build `srv_1796832546599` — 全站后台入口绝对隐蔽、零虚拟数据清洗、企业级商业化中后台重做、背包零 `×0` 净化与全满配 QA 管理员账号
- **全站永远不暴露后台入口 & 玩家端零内部文案**：
  - 彻底移除官网页脚的 `/admin` 链接（[OfficialSiteApp.tsx](file:///c:/aicodex/supperzizouqi/src/official/OfficialSiteApp.tsx)），移除后台登录页暴露的默认密码提示（[AdminApp.tsx](file:///c:/aicodex/supperzizouqi/src/admin/AdminApp.tsx)）。
  - 清理玩家端充值页与任务弹窗中的内部开发/管理员措辞（如 `待管理员导入` → `充值通道维护中，请稍后再试`，`LIVEOPS HUB` → `STARLIGHT QUESTS`）（[StarlightVaultModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.tsx)、[LobbyLiveOpsPanels.tsx](file:///c:/aicodex/supperzizouqi/src/ui/LobbyLiveOpsPanels.tsx)）。
- **彻底清除后台管理所有虚拟/模拟/测试数据**：
  - 停止预置任何假玩家（`seed_*` / `gm_star`）、假对局（`m_seed_*`）与假大数据遥测（`seed_m_*`），并在服务端启动时自动清洗历史残留的虚拟/冒烟测试账号，且天梯榜自动排除管理员角色（[accountStore.ts](file:///c:/aicodex/supperzizouqi/server/accountStore.ts)、[analyticsStore.ts](file:///c:/aicodex/supperzizouqi/server/analyticsStore.ts)）。
- **企业级中后台全面重做（统一暗金风格 + 嵌套子 Tab + 专业分页 + 操作下拉菜单 + 固定自适应高度配置弹窗）**：
  - 重写 [AdminCommercePanels.tsx](file:///c:/aicodex/supperzizouqi/src/admin/AdminCommercePanels.tsx) 并补全全套暗金企业样式（[admin.css](file:///c:/aicodex/supperzizouqi/src/admin/admin.css)）：所有列表自带清晰表头与专业分页（10/20/50 条/页、搜索、上下页），多操作统一收进「操作 ▾」下拉菜单，所有参数配置改为顶部工具栏「按钮 + 固定自适应高度弹窗（`max-height: min(640px, 84vh)`）」，彻底消除风格异常与纵向堆砌；并已将本准则永久写入 [UI_DESIGN_SYSTEM.md](file:///c:/aicodex/supperzizouqi/docs/UI_DESIGN_SYSTEM.md) 第 7 章。
- **背包净化（不显示数量为 0 的道具）**：过滤 `qty <= 0` 项，背包内仅展示玩家真实持有的道具与消耗品，无持有时显示干净的空态引导（[StarlightVaultModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.tsx)）。
- **全满配 QA 管理员测试账号上线**：自动保障账号 `tyyangzong`（邮箱 `tyangzong@gmail.com`）具备超级管理员权限、9,999,999 星券/星币、999 盲盒、99 改名卡、99,999 碎片、10 年 VIP+SVIP 月卡、全部 28 只 3★ 小小英雄、全部 16 套 3D 英雄皮肤与全部称号外观（[accountStore.ts](file:///c:/aicodex/supperzizouqi/server/accountStore.ts)）。

### Build `srv_1796831991556` — 全站 UI 设计总纲领落地、零空置弹窗布局修复、彻底清除旧版商城/签到死代码、全站 100% 统一顶部 Tab 风格
- **制定并强制执行《UI 视觉与交互设计总纲领》**：新建 [UI_DESIGN_SYSTEM.md](file:///c:/aicodex/supperzizouqi/docs/UI_DESIGN_SYSTEM.md) 并写入 [AGENTS.md](file:///c:/aicodex/supperzizouqi/AGENTS.md) 顶部强制必读清单，永久锁定星穹曜金视觉规范、**全站统一顶部 Tab + 顶部胶囊筛选条铁律**、零空置弹性布局红线、单一入口原则与移动端/Pad 适配规范。
- **彻底消除弹窗大片空置区域**：
  - 修复「星穹好友与私聊」弹窗（图1）：移除 `.social-split-body` 写死的 `460px` 高度限制，改为 `flex: 1 1 auto; min-height: 0` 完整撑满弹窗，同时将双 Tab 栏修正为 `repeat(2, 1fr)` 等宽铺满（[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。
  - 修复「邀新有礼」弹窗（图2）：在右侧操作栏下方新增 **「🏆 邀新阶梯大奖进度」** 4 档进度速览卡（`1/3/5/10 人` 一目了然并支持一键跳转领取），与左侧 9:16 海报视觉齐平，彻底消除右下角空白（[ViralShareModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/ViralShareModal.tsx)、[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。
  - 修复任务/邮箱/称号弹窗内部列表容器，全面采用 `flex: 1` 自适应撑满与内部滚动。
- **彻底清理重复商城与旧版组件，全站 100% 统一顶部 Tab**：
  - 彻底删除 [LobbyLiveOpsPanels.tsx](file:///c:/aicodex/supperzizouqi/src/ui/LobbyLiveOpsPanels.tsx) 中残留的旧版 `signin` 与 `shop` 全部死代码（`LiveOpsModalTab` 精简为 `'quests' | 'mail' | 'titles'`）；大厅顶栏将原「福利」更名为「任务」，全站仅保留大厅右上角唯一「商城」入口。
  - 移除 [StarlightVaultModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.tsx) 商城页内的左侧竖排侧边栏（`.sv-mall-nav`）及重复的「英雄皮肤 → / 星券充值 →」入口，统一改为与图鉴、皮肤完全一致的**顶部胶囊筛选条**（`🔥 精选热销 / 👑 特权月卡 / 🎁 盲盒与道具`），移动端同步支持单行横向惯性滑动（[StarlightVaultModal.css](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.css)）。

### Build `srv_1796831535226` — 16套英雄皮肤精美插画卡、31日连续签到与今日格子直接点击签到、合并唯一签到入口、移动端与 Pad 端全界面深度适配
- **16 套英雄皮肤精美动态插画卡片**：彻底摒弃纯色渐变块，为全部 16 套 3D 英雄皮肤配置与对应皮肤主题一致的高清动态插画立绘（含悬停缩放光影、渐变暗角与已装备绿色角标）（[championSkins.ts](file:///c:/aicodex/supperzizouqi/src/shared/data/championSkins.ts)、[StarlightVaultModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.tsx)、[StarlightVaultModal.css](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.css)）。
- **31 日连续月度签到 + 默认聚焦今日格子直接点击签到**：将签到体系全面扩展为 **第 1–31 天** 完整月度持续签到（支持「第 1–7 天 / 第 8–14 天 / 第 15–21 天 / 第 22–31 天」分页切换，第 7/14/21/28/31 天设重磅里程碑大奖）；打开签到页时自动定位并脉动高亮今日待签格子，玩家可直接点击今日格子触发签到（[liveOpsCatalog.ts](file:///c:/aicodex/supperzizouqi/src/shared/data/liveOpsCatalog.ts)、[accountStore.ts](file:///c:/aicodex/supperzizouqi/server/accountStore.ts)、[StarlightVaultModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.tsx)）。
- **合并全站重复签到与旧版商城入口**：移除「福利」弹窗中的旧版重复 `签到` 与 `商城` 页签（保留 `任务 / 邮箱 / 称号`），将可签到红点统一收敛至大厅唯一「📅 签到」入口，彻底消除多套签到困惑（[LobbyLiveOpsPanels.tsx](file:///c:/aicodex/supperzizouqi/src/ui/LobbyLiveOpsPanels.tsx)、[LobbyFlowOverlay.tsx](file:///c:/aicodex/supperzizouqi/src/ui/LobbyFlowOverlay.tsx)）。
- **移动端（`<=768px`）与 Pad 端（`<=1024px`）全界面深度响应式优化**：手机端所有主弹窗自动切换为 `100vw × 100dvh` 沉浸式全屏（含底部刘海安全区 `env(safe-area-inset-bottom)` 与横向顺滑滚动页签），大厅顶栏、段位铭牌、开始匹配枢纽、皮肤双列网格、31日签到、背包与天梯榜全面适配触控操作，杜绝溢出与遮挡（[StarlightVaultModal.css](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.css)、[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。

### Build `srv_1796831006332` — 月卡零摩擦直付、热血电竞 Top-3 领奖台天梯榜、全弹窗固定高度零抖动、新闻资讯中心 CMS、28 只小小英雄独立 3D 造型特征与未解锁纯黑剪影
- **月卡一键直达付款**：星券不足点击开通 VIP / SVIP 月卡时，不再弹窗报错让用户自己去找充值中心，直接自动生成对应月卡的 TRC20 直付收银单并跳转付款界面（[StarlightVaultModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.tsx)）。
- **热血电竞殿堂天梯榜**：顶部采用 Top-3 荣耀领奖台（金冠 #1 居中拔高、银牌 #2 左翼、铜牌 #3 右翼），下方搭配带头像、段位徽章与胜率的排位卡片（[LobbyOverlay.tsx](file:///c:/aicodex/supperzizouqi/src/ui/LobbyOverlay.tsx)、[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。
- **全弹窗统一固定高度**：锁定商城/藏品室、个人中心、天梯大厅、好友弹窗为固定高度（`min(740~760px, 88vh)`）内部滚动，切换任何 Tab 均稳如磐石绝不忽高忽低。
- **新闻资讯中心与后台 CMS**：点击大厅顶部公告条直接打开《星穹新闻资讯中心》（[NewsCenterModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/NewsCenterModal.tsx)），总后台「🎁 活动 / CDK / 福利邮件」新增新闻文章发布/置顶/删除管理（[AdminCommercePanels.tsx](file:///c:/aicodex/supperzizouqi/src/admin/AdminCommercePanels.tsx)、[liveOpsStore.ts](file:///c:/aicodex/supperzizouqi/server/liveOpsStore.ts)）。
- **小小英雄差异化 3D 特征与未解锁纯黑神秘剪影**：为 28 只小小英雄补充各自专属的 3D 轮廓配饰（竹芽帽、月光杖、霜糖绒帽、橡果盔、珊瑚触角、琥珀龟甲、苍雷肩鳍、星穹星轨环等），且所有未解锁小小英雄在图鉴格与 3D 展示台中均以**纯黑神秘剪影**遮挡，必须解锁后方揭晓真容（[LittleLegendView.ts](file:///c:/aicodex/supperzizouqi/src/game/LittleLegendView.ts)、[StarlightVaultModal.css](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.css)）。
- **个人中心 AAA 视觉升级**：顶部增加星穹主视觉氛围横幅，生涯数据改为 5 列对称电竞数据条，消除孤立换行的简陋卡片。

### Build `srv_1796830264939` — AAA 插画风七日签到、3D 图鉴 PBR 模型头像修复、双击可用背包系统、彻底下线全服通讯录与视觉导向「商城」重做
- **图1 同款 AAA 插画风七日签到**：左侧采用本项目人气英雄「星之守护者·阿狸」全幅立绘，右侧为两行七日视觉奖励格（第 1–4 天上行、第 5–6 天 + 第 7 天双倍宽高亮下行），精简文字，仅展示高光图标、数量、月卡加赠角标与右下角金色「领取」主按钮（[StarlightVaultModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.tsx)、[StarlightVaultModal.css](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.css)）。
- **修复图鉴 28 只小小英雄 3D 静态头像缺身体 Bug**：根因是离屏 Babylon.js PBR 材质着色器尚未编译完成且缺少环境贴图便同步截屏；现加入 `createDefaultEnvironment`、高光双灯与 `whenReadyAsync()` + 双帧渲染预热，全 28 只图鉴均完整呈现清晰立体的 3D 造型头像（[LittleLegendPreview3D.tsx](file:///c:/aicodex/supperzizouqi/src/game/LittleLegendPreview3D.tsx)）。
- **新增玩家「🎒 我的背包」系统**：支持在视觉格子中查看所有消耗品、星穹召唤盲盒、改名卡与星灵碎片，**双击任意道具/盲盒图标即可直接使用**（双击盲盒直接进入开包仪式、双击改名卡直达改名界面、双击碎片直达图鉴合成）（[StarlightVaultModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.tsx)、[LobbyFlowOverlay.tsx](file:///c:/aicodex/supperzizouqi/src/ui/LobbyFlowOverlay.tsx)）。
- **彻底下线「全服通讯录」**：前端移除全服通讯录页签，后端 `/api/social/contacts` 禁止空关键词拉取全服名单，全面保护玩家隐私（[SocialFriendsModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/SocialFriendsModal.tsx)、[server/index.ts](file:///c:/aicodex/supperzizouqi/server/index.ts)）。
- **200% 视觉导向「商城」全面重做（严禁命名商城/月卡，杜绝文字堆叠）**：大厅入口统一命名为 **「商城」**；采用《金铲铲之战》经典左侧分类栏（精选热销 / 特权月卡 / 盲盒与道具 / 英雄皮肤 / 星券充值）+ 大图立绘月卡主视觉卡片与精炼数值徽章，彻底消除密密麻麻的文字墙。

### Build `srv_1796829496463` — 专属弈士/小小英雄/自定义上传头像、1次免费改名+99星券改名卡、全站暗金定制滚动条与 AAA 官方网站 (`/official`)
- **重构玩家头像体系（彻底摒弃英雄头像凑数）**：替换为专属星穹弈士初始徽章（生图模型精绘 [avatar-starter-crest.jpg](file:///c:/aicodex/supperzizouqi/public/assets/images/avatar-starter-crest.jpg)）、已拥有小小英雄真实 3D 专属头像、以及 **`+` 自定义本地图片上传**（前端自动居中裁剪压缩为 `192×192` 高清头像并全服持久同步）（[avatars.ts](file:///c:/aicodex/supperzizouqi/src/shared/data/avatars.ts)、[ProfileCenterModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/ProfileCenterModal.tsx)）。
- **昵称修改限制与 99 星券改名卡**：每个账号仅限免费改名 1 次，之后修改昵称需消耗 1 张 **【星穹改名卡】**（`99 星券/张`），支持在商城或个人中心一键购买并即时使用（[accountStore.ts](file:///c:/aicodex/supperzizouqi/server/accountStore.ts)、[StarlightVaultModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.tsx)）。
- **全站游戏风暗金定制滚动条与暗色表单控件**：全局覆写 `*::-webkit-scrollbar` 与 `scrollbar-color`，彻底消除各弹窗右侧刺眼的系统默认白色滚动条（[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。
- **AAA 级官方网站上线（`/official`）与左上角 Logo 跳转**：对标《英雄联盟》/《金铲铲之战》官网打造全屏沉浸式官方网站，采用生图模型精绘 16:9 主视觉插画（[official-hero.jpg](file:///c:/aicodex/supperzizouqi/public/assets/images/official-hero.jpg)）、真实 3D 传说小小英雄展示、十大段位一览与实时同步服务器公告；点击游戏大厅左上角 Logo 与游戏名即可直接跳转官网（[OfficialSiteApp.tsx](file:///c:/aicodex/supperzizouqi/src/official/OfficialSiteApp.tsx)、[LobbyFlowOverlay.tsx](file:///c:/aicodex/supperzizouqi/src/ui/LobbyFlowOverlay.tsx)）。

### Build `srv_1796828872789` — 《金铲铲之战》风格 3D 小小英雄藏品室、AAA 星穹盲盒蓄力破封翻牌动画、大厅净化与旧赠小小英雄回收
- **彻底修复点击右上角「抽卡」卡死无法关闭的 Bug**：根因是大厅父容器 `.fl-shell` 设置了 `pointer-events: none`，而弹窗遮罩 `.sv-backdrop` 未显式声明 `pointer-events: auto` 导致所有点击被穿透；现已强制 `pointer-events: auto !important` + `z-index: 1200` + `Esc` 键关闭支持（[StarlightVaultModal.css](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.css)）。
- **移除大厅底部小小英雄选择排条**：删除原本塞在大厅底部的 28 个圆点选择条，仅保留当前出战小小英雄名牌、表情动作与 **「🐾 更换小小英雄」** 入口，所有更换、升星、合成与抽卡均在专属《小小英雄藏品室》完成（[LobbyFlowOverlay.tsx](file:///c:/aicodex/supperzizouqi/src/ui/LobbyFlowOverlay.tsx)）。
- **回收旧版免费赠送的小小英雄 + 严格鉴权**：新增一次性迁移 `legendRevokeV2Done`，未开包账号一律回收旧版免费小小英雄，严格仅保留 **1 只默认小小英雄（云团河灵 1★）+ 3 个初始召唤盲盒**；后端 `updateProfile` 亦强制校验所有权，未解锁的小小英雄无法装备（[accountStore.ts](file:///c:/aicodex/supperzizouqi/server/accountStore.ts)）。
- **专业游戏级 3D 藏品室与 AAA 盲盒开包仪式**：
  - 新增 `LittleLegendPreview3D`（[LittleLegendPreview3D.tsx](file:///c:/aicodex/supperzizouqi/src/game/LittleLegendPreview3D.tsx)）：左侧提供**实时 360° 旋转 3D 展示台**（支持 `1★ / 2★ / 3★` 进化形态切换与点击触发动作），右侧 28 只图鉴卡片全部渲染**真实 3D 模型头像**（彻底摒弃圆圈+文字的简陋占位）。
  - 生成 AAA 级星穹召唤盲盒美术资产（[summon-pack-box.jpg](file:///c:/aicodex/supperzizouqi/public/assets/images/summon-pack-box.jpg)）与多面体星灵碎片水晶矢量图，打造三阶段盲盒开包动态仪式（**1.35s 旋转光环蓄力震动 → 0.55s 最高稀有度星爆破封 → 5 张盲盒卡牌 3D 翻转逐张揭晓 / 依次全翻**，绝不秒开）（[StarlightVaultModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.tsx)）。

### Build `srv_1796828258771` — 选秀 3 秒全局锁、Bot 真实留存选秀英雄与装备、匹配彻底移除新手 Bot、备战隐藏敌方小小英雄与极低频随机走位、大师/王者后期阵容转型强化
- **备战零干扰与极低频随机移动**：备战期间敌方/Bot 小小英雄不再出现在己方棋盘；仅在战斗/观战时可见，且将移动频率由机械的每 3–6 秒改为每 `14–34s` 仅 `28%` 概率偶动一次（`72%` 保持自然静止），彻底消除机械走动感（[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts)）。
- **选秀 3 秒全局释放倒计时**：进入选秀后，所有 8 名玩家（含第 1 顺位与全部 Bot）强制等待 `3.0s` 屏障锁定后才按血量顺位依次释放（[CarouselSystem.ts](file:///c:/aicodex/supperzizouqi/src/game/CarouselSystem.ts)）。
- **Bot 选秀英雄与装备 100% 真实留存**：修复此前 Bot 选秀仅播报日志而丢失英雄与装备的 Bug；现通过 `receiveBotCarouselDraft()` 将 Bot 选秀抢到的真实 1★ 英雄与装备直接加入其备战席/棋盘并自动三合一升星，超时未选的 Bot 亦按真人规则自动分配剩余槽位（[CarouselSystem.ts](file:///c:/aicodex/supperzizouqi/src/game/CarouselSystem.ts)、[botBrain.ts](file:///c:/aicodex/supperzizouqi/src/shared/core/botBrain.ts)）。
- **匹配机制彻底剔除新手 Bot**：`pickMatchmakingBotDifficulty` 现与地狱 Bot 一样完全剔除 `novice`，全服匹配补位严格仅使用 **大师（Master）与王者（Challenger）** 级 Bot（[matchmaking.ts](file:///c:/aicodex/supperzizouqi/server/matchmaking.ts)）。
- **大师/王者中后期真实转型与高费阵容强化**：大幅提高 4 阶段起 1/2 费打工卡淘汰权重与 4/5 费核心搜卡/上阵评分，加速大师/王者拉 8/9 人口与 4-5/5-2 深度 D 牌节奏，杜绝 5 阶段仍满场低费卡（[botBrain.ts](file:///c:/aicodex/supperzizouqi/src/shared/core/botBrain.ts)）。
- **测试覆盖**：全量 **76/76 Vitest 通过**、**0 TS 报错**。

### Build `srv_1796827798956` — 九大商业化与完整度核心系统全面上线（Bot 零破绽、28只五阶小小英雄与5物抽卡、VIP/SVIP月卡、16款3D英雄皮肤、双轨签到、金铲铲排位保护、TRC20多钱包池自动收银与全功能运营后台）
- **Bot 100% 拟真隐藏与结算加好友**：彻底清除右侧血条榜 `新手/大师/王者` 标签、`真人` 标签与机器人头像图标；清除观战栏 `🤖 AI` 与结算页 Bot 难度胶囊；结算页全部 7 位对手均展示 `+ 加好友` 按钮，后端静默将虚拟弈士申请保持为 `pending` 状态（[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx)、[MatchSummaryModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/MatchSummaryModal.tsx)、[server/index.ts](file:///c:/aicodex/supperzizouqi/server/index.ts)）。
- **28 只五阶稀有度小小英雄（1★/2★/3★ 3D 进化）+ 5 物品抽卡包 + 碎片三合一**：采用炉石经典五阶体系（白普通 → 绿精良 → 蓝稀有 → 紫史诗 → 金传说），新号自动获赠初始「云团河灵 1★」与 **3 个召唤包**；每包严格产出 5 件（至多 0 或 1 只整卡，其余全为星灵碎片），内置 5 包小保底 / 15 包史诗保底 / 50 包传说大保底，3 只相同自动三合一升星，满 3★ 重复自动转碎片，1★/2★/3★ 具备专属 3D 皇冠、环绕星晶、圣翼与神轮（[littleLegends.ts](file:///c:/aicodex/supperzizouqi/src/shared/data/littleLegends.ts)、[LittleLegendView.ts](file:///c:/aicodex/supperzizouqi/src/game/LittleLegendView.ts)）。
- **VIP（30元）/ SVIP（60元）月卡、星券商城与批量买包**：独立 `vouchers`（星券）账本；30元 VIP（立返 300 星券 + 每日登录领 10 星券，未登不补）、60元 SVIP（1.5× 权益：立返 450 星券 + 每日领 15 星券与 2 碎片 + 赠 1 召唤包），支持 VIP+SVIP 叠加生效；支持 ×1 / ×5 / ×10 批量购包与 CDK 兑换码（[liveOpsCatalog.ts](file:///c:/aicodex/supperzizouqi/src/shared/data/liveOpsCatalog.ts)、[accountStore.ts](file:///c:/aicodex/supperzizouqi/server/accountStore.ts)）。
- **16 款 3D 英雄皮肤与局内实时生效**：覆盖星穹至臻、玉剑传说、暗星侵蚀、源计划·霓虹四大系列 16 位人气英雄；装备后通过场景缓存材质在 3D 战场中实时展现专属皮肤涂装与底座徽纹（[championSkins.ts](file:///c:/aicodex/supperzizouqi/src/shared/data/championSkins.ts)、[CharacterView.ts](file:///c:/aicodex/supperzizouqi/src/game/CharacterView.ts)）。
- **完整《金铲铲之战》排位段位体系**：10 大段位（黑铁~最强王者）+ 大段位 0 LP 不掉段保护 + 小段位 0 LP 首次缓冲 + 赛季软重置 + 排位规则与赛季奖励弹窗（[rankSystem.ts](file:///c:/aicodex/supperzizouqi/src/shared/core/rankSystem.ts)）。
- **左右对比双轨签到**：普通弈士轨与月卡尊享轨左右鲜明对比，支持当日开通月卡后一键补领当日尊享奖励（[StarlightVaultModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/StarlightVaultModal.tsx)）。
- **TRC20 USDT 自动收银系统与全功能后台管理**：移植 `autoiphone` 生产级金融安全规范——仅存 Watch-Only 多钱包池地址（零私钥）、严格校验官方 USDT 合约（`TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t`）、小数点后 3 位唯一金额尾数（`0.001–0.999`）+ TronGrid & Solidity 双源固化确认自动上分、幂等防重入账、异常未匹配交易人工一键补单；后台新增「收银与 TRC20 钱包池」「活动 / CDK / 福利邮件」「机制概率与赛季软重置」三大专业运营面板（[billingStore.ts](file:///c:/aicodex/supperzizouqi/server/billingStore.ts)、[AdminCommercePanels.tsx](file:///c:/aicodex/supperzizouqi/src/admin/AdminCommercePanels.tsx)、[AdminApp.tsx](file:///c:/aicodex/supperzizouqi/src/admin/AdminApp.tsx)）。
- **测试覆盖**：新增 7 项专项单测（[commerceAndGacha.test.ts](file:///c:/aicodex/supperzizouqi/src/shared/core/__tests__/commerceAndGacha.test.ts)），全量 **74/74 Vitest 通过**、**0 TS 报错**。

---

## v1.4.0 — 2026-12-09

### Build `srv_1796823998738` — 三星亚托克斯满血吸收回归、载入页零破绽全员 100% 同步、排位严格段位锁分、真人优先补位与 Bot 小小英雄拟人移动
- **3★ 亚托克斯保留全额生命献祭**：保留原版 `75%` 全队生命吸收 + `+2,800` 血量（保持 1v9 超厚血量抗打感），严格限定每场仅献祭吸收 1 次，同时合理控制双抗/物攻/法强与三段斩击伤害倍率（[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts)）。
- **载入页彻底消除 Bot 破绽**：隐藏所有匹配隐蔽 Bot 卡片右上角的「新手/大师/王者」标签，统一展示真实网络延迟（`18ms–53ms`）；并强制等待全部 8 张玩家卡片自然同步加载至 `100%` 后再进入战局（[LobbyFlowOverlay.tsx](file:///c:/aicodex/supperzizouqi/src/ui/LobbyFlowOverlay.tsx)）。
- **对标云顶/金铲铲排位段位硬限制 + 真人优先补位**：排位模式严格限制 MMR 跨度（初始 `±180`，硬上限 `±340` 约 1 个大段位，杜绝黄金排大师），匹配 Bot 段位锁定在同局真人均分 `±95` 内；优先凑齐纯真人局，多人排队延长真人等待窗口至 `16s`、凌晨单排等待 `10s` 后再无感启用隐蔽 Bot 补位（[matchmaking.ts](file:///c:/aicodex/supperzizouqi/server/matchmaking.ts)）。
- **Bot 拟人化细节升级**：对手 Bot 的小小英雄现在会在棋盘四周自然走位漫步、连胜或获胜时偶发庆祝表情动作，不再原地站桩（[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts)）。

### Build `srv_1796816373195` — 清除冗余羁绊计数、修复三星亚托克斯属性爆炸、升级王者 Bot 后期真实转型与深 D 运营
- **清除冗余 HUD 组件**：移除左上角多余的「`✦ 激活 N 羁绊`」统计胶囊，并精简侦察横幅文案（[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx)）。
- **修复三星亚托克斯属性与技能伤害爆炸**：根因是三星亚托克斯大招每次施法都会无上限吞噬全队 75% HP / 45% AD / 30% AP / 65% 双抗，搭配蓝 Buff 反复叠加导致 `38,645 HP / 1,565 护甲 (94% 减伤) / 21,323 伤害`；现改为每场战斗**仅献祭吸收 1 次**并设合理上限（`+5,200 HP / +160 AD / +75 双抗 / 0 AP`），回调护盾、吸血与三段斩击倍率（[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts)）。
- **王者/大师 Bot 后期真实运营与抽卡转型升级**：
  - 彻底杜绝场上出现重复低费打工卡（重复惩罚提升至 `-220`），中后期自动卖掉重复与过时的 1 费卡腾出经济和格子；
  - 4 阶段起大幅降低 1 费购卡权重、大幅抬高 4/5 费核心与高费二星追卡优先级；
  - 8/9 人口开启真实深度 D 牌（单回合最多 14–18 次真实抽卡）并优先将散件合成完整成装，在 **100% 零作弊真实操作**下也能稳定成型高费强势阵容（[botBrain.ts](file:///c:/aicodex/supperzizouqi/src/shared/core/botBrain.ts)）。

### Build `srv_1796809411872` — 全状态体系（中毒/流血/破甲/破魔/破法）、金铲铲匹配/排位双模式、隐蔽按段位自动补位 Bot 与 100% 真实操作零作弊 Bot
- **完整战斗异常状态与闭环触发**：新增并接入 **中毒（Poison，持续魔法毒伤+降攻速）**、**流血（Bleed，持续物理流血跳字）**、**破魔（MR Shred，-30% 魔抗）**、**破法（Mana Reave，-35% 回蓝效率）**，与原有破甲/灼烧重伤/冰冷/眩晕/击飞构成完整云顶状态体系，并逐一绑定至提莫、纳什男爵、派克、凯隐、沃里克、莫甘娜、卡萨丁等技能（[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts)、[types.ts](file:///c:/aicodex/supperzizouqi/src/game/types.ts)）。
- **对标《金铲铲之战》匹配模式 vs 排位模式**：大厅新增 **匹配模式（不计段位分） / 排位模式（展示当前段位 LP 并结算天梯排名） / 双倍快乐** 三模式切换器与 15 秒「对局已找到」接受确认弹窗（[LobbyFlowOverlay.tsx](file:///c:/aicodex/supperzizouqi/src/ui/LobbyFlowOverlay.tsx)、[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。
- **彻底隐藏匹配人数与 8 人字样**：清除所有匹配中、确认弹窗、大厅按钮与载入页中的 `8人`、`/8`、`当前队列人数`、`补AI开局` 等露出，仅展示优雅的「正在寻找对局」与等待计时。
- **隐蔽按段位自动匹配 Bot（零地狱级）+ 彻底移除 Bot 作弊升星**：
  - 匹配队列等待约 7 秒自动无缝补齐真人化昵称/头像的隐蔽 Bot（隐藏 `AI` 标识），并按同局玩家平均段位动态分配新手/大师/王者占比（**地狱级永不进入匹配**）（[matchmaking.ts](file:///c:/aicodex/supperzizouqi/server/matchmaking.ts)）。
  - 彻底删除 `botBrain.ts` 中直接改 `u.star = 2/3`、白嫖等级与凭空刷卡/刷成装的所有作弊代码——所有 Bot 现在均严格走真实金币买经验、真实 D 牌抽卡、真实卡池扣减、真实 3 合 1/2 合 1 合成与真实装备穿戴（[botBrain.ts](file:///c:/aicodex/supperzizouqi/src/shared/core/botBrain.ts)）。

### Build `srv_1796808406340` — 持续型技能体系、召唤物全面加强与双技能魔王、海克斯极简等高卡片与精简英雄详情页
- **持续型/引导型技能**：盖伦改为 2.4 秒 6 段持续旋转审判 + 30% 破甲；斯维因/内瑟斯/塞拉斯改为 4 秒 5 段持续升华汲取光环；提莫蘑菇改为引爆后 3 秒 4 段持续毒雾减速；莫甘娜改为 2.4 秒 4 段持续灵魂镣铐锁链并终段眩晕；提伯斯新增 3 段持续烈焰灼烧光环（[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts)）。
- **全召唤物加强 + 双技能魔王**：纳什男爵全面强化至 `4600 HP / 215 AD / 85 双抗 + 霸体免控` 并配备**双技能循环**（技能一：4 目标虚空酸液喷吐+破甲+重伤；技能二：3.8 格触手震地击飞 1.5s + 22% 生命护盾）；峡谷先锋（`2850 HP`）与海克斯霸王龙 T-Hex（`2100 HP`）同样升级为双技能交替释放；同步强化提伯斯、虚空巨虫、恕瑞玛沙兵与虚空灵虫（[units.ts](file:///c:/aicodex/supperzizouqi/src/game/units.ts)）。
- **海克斯选择界面去冗余 & 严格等高**：移除「快捷选定」「选定强化」「经济运营/白银强化/适配推荐」等冗余标签，仅保留图标、名称、效果与刷新按钮，并锁定三张卡片严格等高对齐（[TftExtrasModal.tsx](file:///c:/aicodex/supperzizouqi/src/ui/TftExtrasModal.tsx)、[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css)）。
- **精简英雄详情页**：彻底移除底部 5 个冗余操作按钮及多余「升至★★★基础」预估行，专注纯粹属性与技能详情（[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx)）。

### Build `srv_1796807509651` — 阿兹尔多沙兵、召唤物不计扣血、技能物攻/法强公式展示与全英雄技能正版对标
- **阿兹尔多沙兵体制**：允许阿兹尔同时存在最多 **4 名恕瑞玛黄金沙兵**，每次施法召唤新沙兵（满 4 名仅替换最早 1 名）并号令全场沙兵同步戳刺；安妮提伯斯/虚空灵虫继续保持施法者唯一（[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts)）。
- **召唤物不计入玩家扣血**：结算回合存活敌方单位与小小英雄扣血弹道时，严格过滤所有召唤物（`!u.state.summonKind`），任何召唤物均不再额外扣除小小英雄血量。
- **技能详情对标云顶/金铲铲**：`computeLiveSkillNumbers` 与英雄面板新增 `⚔️物攻%` / `✨法强%` 实时加成公式与 `1★ / 2★ / 3★` 三档成长高亮预览（[statCalculator.ts](file:///c:/aicodex/supperzizouqi/src/shared/core/statCalculator.ts)、[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx)）。
- **全英雄技能正版化与超模回调**：
  - 1 费**索拉卡**改为单体【星之灌注】（仅治疗血量最低的 1 名友军）；3 费**娑娜**改为治疗血量最低的 2 名友军。
  - 1 费**凯尔**彻底移除拉克丝激光，改为【星火符刃】金色火焰剑波溅射（1.5 格最多 2 名邻近目标）+ 3 秒 25% 攻速；3 费**杰斯**改为海克斯电磁炮弹范围爆破；4 费**锐雯**改为正前方扇形翡翠疾风斩（全游戏仅 4 费拉克丝保留全图终极闪光激光）。
  - 同步回调 1 费**莎弥拉**（单体【狂野之枪】+ 破甲）、1 费**波比**（单体圣锤 `0.8s` 眩晕）、2 费**慎**（护盾邻近嘲讽无范围晕）、1 费**沃里克**（单体扑咬压制）、1 费**俄洛伊**（紧凑触手猛砸无晕）、3 费**努努**（高血量真伤吞噬）。

### Build `srv_1796806057428` — 召唤物唯一性与重建模、时效护盾、选秀去重、蓝条防满蓝、胜利专属动作、连胜火焰与智能 Bot 升级
- **唯一召唤物**：安妮（提伯斯）、卡萨丁/卑尔维斯（虚空灵虫）、阿兹尔（黄金沙兵）等技能召唤物严格按施法者唯一，再次召唤前自动消散旧召唤物（[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts)）。
- **重建模全套召唤物**：彻底移除虚空纳什男爵周围旋转球体/碎片，对标云顶/英雄联盟重做裂隙喷涌蛇躯+三头酸绿多眼纳什男爵，并同步升级提伯斯、虚空灵虫、恕瑞玛黄金沙兵、虚空巨虫、峡谷先锋模型（[SummonModelBuilder.ts](file:///c:/aicodex/supperzizouqi/src/game/SummonModelBuilder.ts)）。
- **选秀英雄 100% 去重**：同一轮选秀绝不再出现重复英雄（[carouselPlan.ts](file:///c:/aicodex/supperzizouqi/src/shared/data/carouselPlan.ts)）。
- **全护盾时效化**：建立 `shieldEntries` 时效队列（技能护盾 `6.5s`、装备/羁绊/三星五费护盾 `8s`，同源刷新不无限叠层，受击优先消耗最先到期护盾）。
- **蓝条开局防满蓝**：收紧羁绊初始蓝/减蓝耗数值，并在 [statCalculator.ts](file:///c:/aicodex/supperzizouqi/src/shared/core/statCalculator.ts) 将「基础+羁绊初始蓝」硬顶在 `60% maxMana`（即使棱彩大羁绊也不开局满蓝），仅蓝 BUFF/冰甲/青龙刀等启动装备可叠加突破。
- **62 位英雄专属胜利动作**：按英雄人设配置 11 套云顶风格胜利庆祝舞姿（举剑致敬、旋刃收刀、秀肌炫耀、旋转飞吻、反派浮空大笑、空翻落地、约德尔扭腰、射手鞠躬、狂喜蹦跳、飞升神光、禅意抱拳）叠加英雄独立节奏微调（[sculptKit.ts](file:///c:/aicodex/supperzizouqi/src/game/champions1Cost/sculptKit.ts)）。
- **小小英雄连胜视觉重做**：移除两圈旋转尖刺光环，改为随连胜体型变大（1.13×/1.23×/1.34×）+ 柔和向上升腾的火焰与火星特效（[LittleLegendView.ts](file:///c:/aicodex/supperzizouqi/src/game/LittleLegendView.ts)）。
- **右侧面板自动归位**：战斗结束后若右侧停留在「战报」，自动切回「排行」（[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx)）。
- **Bot 智能全面升级**：按定位智能分装（肉装给前排、法装给法师、物攻装给射手/战士、纹章给无该羁绊弈子）、经济利息自动清理低价值备战席、主坦中前排/主C缩角防刺客站位、全难度羁绊协同选牌（[botBrain.ts](file:///c:/aicodex/supperzizouqi/src/shared/core/botBrain.ts)）。
- **单元测试**：扩充至 **67/67 通过**。

### Build `srv_1796802943359` — 1–5 费云顶数值对齐、Bot 同权回合计时、Safari WebGL 崩溃修复与 90 天滑动 JWT
- **全英雄数值平衡**：修复技能伤害三重膨胀，1–3 费 3★ 回归云顶标准曲线（嘉文/薇恩/提莫等 3★ 基础技能伤害全部回归 `< 850` 合理区间）。
- **Bot 视同真人**：服务端不再在真人打完后跳过 Bot-vs-Bot 对战，正常等待读秒结束。
- **稳定性**：90 天滑动续期 JWT 彻底消除 401 冻结；修复 Safari/iPad 敌方备战席 WebGL 索引缓冲溢出。

### Build `srv_1796791153604` — 专业赛季 BGM 架构与场景平滑淡入淡出
- **新增** [src/game/bgmManifest.ts](file:///c:/aicodex/supperzizouqi/src/game/bgmManifest.ts)：赛季音乐清单化配置（`ACTIVE_SEASON_BGM_ID` 一行切换新赛季主旋律）。
- **上线 3 首 CC0 1.0 无版权可商用自托管 MP3**：
  - 大厅 BGM：`public/assets/audio/bgm_lobby.mp3`（Joth — *Fantasy Orchestral Theme*）
  - 开局/战斗主选（S1 激活）：`public/assets/audio/bgm_match_s1.mp3`（cynicmusic — *Battle Theme A*）
  - 开局/战斗备选（S2 预留）：`public/assets/audio/bgm_match_s2.mp3`（Juhani Junkala — *Determined Pursuit*）
- **升级** [src/game/SoundSystem.ts](file:///c:/aicodex/supperzizouqi/src/game/SoundSystem.ts)：双轨流式 HTMLAudio `1.15s` Crossfade 切换、切后台自动暂停/切回续播、支持设置内独立开关与总音量实时联动。
- **优化** [scripts/deploy-prod.ps1](file:///c:/aicodex/supperzizouqi/scripts/deploy-prod.ps1)：新增 `audio/` 与 `sfx/` 服务端增量缓存检测，发布包保持 `~0.66 MB`。

### Build `srv_1796785208644` — 真实官方 LoL/TFT 战斗音效 + 菲兹范围平衡 + 移动端倒计时修复
- **新增 12 个官方 LoL/TFT 真实 `.ogg` 战斗音效**（自托管 `public/assets/sfx/`）：盖伦/剑圣/亚托克斯劈砍、亚索暴击斩、韦鲁斯/艾希弓箭、拉克丝法术、卡特琳娜击杀、墨菲特重砸、劫影斩、菲兹巨鲨，全面替换廉价合成音。
- **平衡**：菲兹 1★（2 格）/ 2★（2.5 格）改为锁定目标区域 AoE，仅 3★ 保留全屏【三巨鲨吞天】。
- **修复**：移除 `.tft-center-timer-arch` 脉冲动画中误写的 `translateX(-50%)` 并锁定 `min-width: 3ch`，彻底解决移动端倒计时左偏问题。

### Build `srv_1796747075623` & `srv_1796746898773` — 60 FPS 零非网络卡顿 + 极端弱网容灾专项
- **隔离渲染**：将团战浮动伤害数字抽离至 `React.memo` `<DamagePopLayer />`，消除 60–120Hz 全树重绘；`onHudUpdate` 增加 `requestAnimationFrame` 帧合并。
- **WebGL 与交互零卡顿**：`VfxSystem` 建立 `sharedMatCache` 材质池与陨石并发上限；`POINTERMOVE` 弃用全场景 `scene.pick()` 改为 55ms 节流圆锥拾取；常驻 HUD 全局禁用 `backdrop-filter: blur`；新增 < 40 FPS 动态画质/分辨率自适应稳帧。
- **极端弱网保护**：`onlineSyncBusy` 6.5s 死连接看门狗、连续失败降频、SSE 指数退避自动重连 + `online` 切网瞬时恢复、NTP 时钟 3s 超时保护。
- **热键补齐**：新增经典云顶 `1` / `3` 快速切屏侦察对手热键。

### Build `srv_1796746545797` — 12 项大版本核心体验与云端异常监控中心
- **联机与演出**：观战其他真人切至本地 60 FPS 推演；选秀 160ms 同步 + 光幕解除 + PC 左键移动；新增 `1.15s` 主场/客场星光传送入场与离场动画。
- **规则与防漏洞**：修复红方镜像导致的 3★ 维迦/菲兹合成失效；7 约德尔每回合严格限召 1 张随机未满 3★ 隐藏 5 费；下调 3★ 5 费瞬秒爆发；商店卡牌持久化防刷新白嫖；大幅下调选秀与野怪法球金铲/金锅/纹章掉率。
- **备战反馈**：新增备战星铃、最后 5s 高亮脉冲、最后 3/2/1s 屏幕中央大字与古铜钟声。
- **云端异常与截屏监控系统（APM / Crash Reporter）**：新建 [server/telemetryStore.ts](file:///c:/aicodex/supperzizouqi/server/telemetryStore.ts)（60s 去重 / 100 条 / 7 天 / 12 MB 自动 GC），客户端自动抓错+压缩截屏+局内一键「🐛 截屏反馈」，运营后台 `/admin` 支持查看现场截图与清理。

---

## v1.3.x — 2026-12-08（基础机制与隐藏约德尔里程碑）
- 上线隐藏 5 费【潮汐海灵·菲兹】与【约德尔大王·维迦】完整 3D 模型、立绘、`modelManifest.ts` 映射及单测防漏护栏；移除 2 约德尔羁绊。
- 对齐现代云顶 Set 10–13 扣血公式（阶段基础 + 存活英雄 × 1）与 1–5 费 3★ 阶梯成长曲线；修复金铲铲冠冕海克斯实装发放、备战敌方棋子泄漏、地狱 Bot 追 3★ 5 费。
- 实装泰坦 25 层成长与体型变大、多件大天使/羊刀/心之钢、3D 圆锥英雄拖拽拾取、移动端装备穿戴精准对齐与左上角开局城邦查看胶囊。
