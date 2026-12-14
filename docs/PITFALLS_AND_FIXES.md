# 《金卜卜 · 星穹弈境》历史踩坑记录与防回归指南 (PITFALLS_AND_FIXES)

> **用途**：记录本项目近期真实踩过的每一个重大坑、根因与已验证的正确解法。新线程 / 新 AI 开发或修 Bug 前请务必核对，**避免重复踩坑或把已修好的逻辑改回去**！

---

## A. 联机同步、选秀与观战类

### 1. 观战其他真人战斗时极其卡顿（约 1.8 FPS）
- **错误做法**：`CombatEngine.refreshScouted3DArena()` 观战真人时走了 `liveStream` 分支，依赖每 `550ms` 一次的 HTTP 同步帧刷新位置，导致画面一顿一顿。
- **正确解法**：战斗期间（`isScoutCombatPhase`）对真人和 AI 一律走本地 **60 FPS 确定性战斗推演（`scoutSimActive`）**，用同种子按 `(serverNow - authoritativePhaseStartedAt)` 快进对齐当前战况；仅在非战斗阶段展示服务端静态棋盘快照。
- **相关代码**：[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts#L1196-L1208)

### 2. 3 合 1 正常模式下，维迦/菲兹有 3 个 2★ 或 3 个 1★ 却无法自动升星
- **根因**：红方同场镜像 PvP（`pvpCanonicalFlip === true`）或结算过渡期，`this.units` 中混入了带 `isCanonicalClone` 的镜像克隆体，而 `resolveStarMerges()` 仅过滤 `team === 'player'` 且 `benchOnly` 仅判断 `phase === 'combat'`，导致合成被干扰或跳过。
- **正确解法**：`benchOnly = this.phase !== 'prep' || this.pvpCanonicalFlip`，并严格过滤 `u.state.team === 'player' && !u.isCanonicalClone`；在回到备战阶段复位棋子后立即补跑一次 `resolveStarMerges()`。
- **相关代码**：[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts#L4078-L4086)

### 3. 选秀时看不到其他真人移动和选人，且 PC 左键点不动
- **根因**：选秀阶段仍沿用 `550ms` 慢同步；进入选秀传送到门位后未立刻上报位置；`CarouselSystem.syncRemoteParticipants()` 在远程真人离开门位后未隐藏其光幕屏障；PC 端 `onPointerDown` 仅允许右键移动。
- **正确解法**：选秀期间启用 `160ms` 高频位置同步 + 入场立即 `scheduleRealtimeSync()`；远程真人距门位 `> 0.65` 时自动关闭其 `barrier`；选秀期间允许 PC 左/右键均可流畅移动。
- **相关代码**：[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts#L8543-L8554)、[CarouselSystem.ts](file:///c:/aicodex/supperzizouqi/src/game/CarouselSystem.ts#L528-L541)

### 4. 刷新浏览器白嫖免费刷新商店漏洞
- **根因**：`restoreFromOnlineMatch()` 重连后无条件调用 `this.pool.rollShop()` 重新摇 5 张新卡。
- **正确解法**：每次摇店、买卡、锁店、进新回合都将 `{ matchKey, roundIndex, locked, offers }` 写入 `localStorage`（`jinbubu_shop_state_v1_*`），重连同局同回合优先 `tryRestoreShopState()` 精确还原。
- **相关代码**：[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts#L4013-L4078)

### 5. 极端弱网 / 切网（Wi-Fi ↔ 5G）导致同步锁死或 SSE 静默断开
- **根因**：底层 TCP 半开假死会永久占住 `onlineSyncBusy = true`；`EventSource` 断线后无重连退避；`syncServerClock` 无 `AbortController` 超时。
- **正确解法**：增加 `6.5s` `onlineSyncBusy` 看门狗超时强释放；连续 3 次失败自动降频防拥塞；`subscribeMatchPush` 增加 `1.5s→12s` 指数退避重连 + 监听 `window.online` 瞬时恢复重建并重校 NTP 时钟。
- **相关代码**：[onlineClient.ts](file:///c:/aicodex/supperzizouqi/src/services/onlineClient.ts#L601-L690)、[CombatEngine.ts](file:///c:/aicodex/supperzizouqi/src/game/CombatEngine.ts#L2255-L2335)

### 5b. 开局加载页卡死 100% 且刷新回大厅被「正在进行对局中」锁死无重连按钮
- **根因**：
  1. `LobbyFlowOverlay.tsx` 加载页缺少客户端硬超时保底、`prepareMatchEngine` 无 `.catch()`，且服务端返回 `matchEnded` 时未退出加载页，导致 `serverAllLoaded` 永不为 `true` 卡死 100%。
  2. `App.tsx` 启动时 `syncSession()` 无重试、与 `engine.initUnits()` 存在竞态，`fetchActiveSessionState()` 失败后直接滞留大厅；`reconnectToLiveMatch()` 漏设 `localReadyForOnlineMatch = true`。
  3. 大厅收到 `409`「正在进行对局中」时仅显示红字提示，没有任何重连或放弃按钮。
- **正确解法**：
  1. 加载页达 100% 后增加硬超时兜底（单人 3.5s / 多人 15.5s 自动进入），4.5s 后显示「⚡ 立即进入战局 / 🏠 返回大厅」应急按钮，`matchEnded` 立即回大厅。
  2. `syncSession` / `fetchActiveSessionState` 增加重试与 `ensureAuthToken()`，`reconnectToLiveMatch()` 立即置 `localReadyForOnlineMatch = true`。
  3. 新增 `POST /api/matches/:matchId/abandon`，大厅检测到进行中对局或触发 `409` 时在匹配按钮上方高亮展示 **「🔄 立即重连回到战局」+「🏳️ 放弃该局」** 恢复卡片。

### 5c. 7 天 JWT 令牌过期导致 `/sync` 全程 401、100% 卡死、15s 倒计时冻结与光明武器不弹窗
- **根因**：`server/accountStore.ts` 原 `TOKEN_TTL_MS = 7 天` 且无滑动续期；玩家 7 天前登录的令牌过期后，`/api/matchmaking/enqueue` 仍允许进局建房，但随后 `/api/matches/:id/sync` 与 `/api/session/active-state` 全部返回 `401 Unauthorized`，导致加载卡 100%、进场 15s 倒计时卡死、开局城邦（光明武器）投票永不回包、刷新回大厅无法重连。
- **正确解法**：
  1. `server/accountStore.ts` 令牌有效期延长至 **90 天**，并为 `verifyToken(token, allowRefreshGrace)` 增加 **30 天宽限滑动续期**（HMAC 签名仍严格校验）。
  2. `GET /api/auth/me` 自动签发全新 90 天滑动 `token` 返回给客户端，旧 7 天过期令牌刷新即可无缝静默续期，无需重新输入密码。
  3. `onlineClient.ts` 的 `syncSession()` 自动落盘新 `token`（真失效时清理死令牌，游客自动重签）；`syncLiveMatch()` 遇 `401` 自动调用 `syncSession()` 续期并立即重试一次。

---

## B. 渲染性能与 60 FPS 防卡顿类

### 6. 团战飘字导致 4,300 行 `App.tsx` 每秒重绘 60–120 次
- **根因**：`damagePops` 状态直接放在 `App.tsx` 顶层，且每条伤害都开独立 `setTimeout`，团战一开打全界面疯狂重绘。
- **正确解法**：抽离为独立 `React.memo` 组件 `<DamagePopLayer />`（通过 `damagePopSinkRef` 推送、单定时器 `140ms` 批清理、GPU `translate3d` 定位），并给 `onHudUpdate` 加 `requestAnimationFrame` 帧合并。
- **相关代码**：[App.tsx](file:///c:/aicodex/supperzizouqi/src/App.tsx#L166-L216)

### 7. 3★ 维迦/大后期团战 WebGL 同步着色器编译卡顿
- **根因**：`VfxSystem.spawnGiantFallingMeteor()` 每颗陨石都 `new StandardMaterial()` 3 次并在落地时 `dispose()`，99 颗陨石触发上百次 WebGL Shader 编译与显存反复分配。
- **正确解法**：在 `VfxSystem` 建立 `sharedMatCache` 共享材质池（落地不销毁共享材质），并限制并发 3D 陨石网格 ≤ 12 颗。
- **相关代码**：[VfxSystem.ts](file:///c:/aicodex/supperzizouqi/src/game/VfxSystem.ts#L138-L150)

### 8. 鼠标晃动掉帧 & 常驻 HUD 模糊掉帧
- **根因**：`POINTERMOVE` 每像素调用 `this.scene.pick()` 做全场景三角面射线检测；30 处 `backdrop-filter: blur(8px-16px)` 叠在 60 FPS WebGL 画布上方。
- **正确解法**：悬停拾取改为 `55ms` 节流 + 纯数学 `pickUnitByCone`；全局禁用常驻局内 HUD 的 `backdrop-filter`；`syncOverlayDomPositions()` 复用 `Set` 并做 0.5px 量化跳过无效 DOM 写入；低帧（< 40 FPS 持续 2.5s）自动降画质并微调 `hardwareScalingLevel`。

---

## C. 英雄、羁绊、3D 模型与移动端 UI 类

### 9. 新增隐藏英雄（菲兹/维迦）后 5/7 约德尔静默无法召唤
- **根因**：`CharacterView.loadCharacterView()` 在判断手绘模型前直接访问 `MODEL_MANIFEST[modelKey].customPath`，漏配 `fizz`/`veigar` 导致 `TypeError` 静默中断召唤循环。
- **正确解法**：`CharacterView.ts` 增加 `spec` 判空保护，`modelManifest.ts` 补齐 `fizz`/`veigar`，并在 `src/shared/__tests__/tftCore.test.ts` 增加强断言校验所有隐藏英雄映射完整性。

### 10. 移动端最后 5 秒倒计时组件向左偏移（破坏居中）
- **根因**：`.tft-center-timer-arch` 使用 CSS Grid `justify-self: center; position: relative` 居中，不是 `position: absolute; left: 50%`；在 `@keyframes urgentArchPulse` 里误写了 `transform: translateX(-50%) scale(...)`，触发时整块左偏 50%。
- **正确解法**：动画仅做 `scale(1) → scale(1.05)` + `transform-origin: center center`，并为 `.cta-clock-digits` 锁定 `display: inline-block; min-width: 3ch; text-align: center`。
- **相关代码**：[styles.css](file:///c:/aicodex/supperzizouqi/src/styles.css#L16359-L16380)

### 11. 移动端拖装备错位 & 英雄底部圆环太难拖
- **正确解法**：移动端坐标统一转换为 canvas 本地 `localX/localY`，并将英雄拖拽判定升级为以模型头顶为顶点的 **3D 圆锥区域（`pickUnitByCone`）**，保留地面抓点偏移防止拖拽瞬间跳位。

### 12. 菲兹 1★/2★ 全屏过强 & 7 约德尔一次给 2 张 5 费
- **正确解法**：菲兹 1★（2 格）/ 2★（2.5 格）仅锁定目标区域 AoE，仅 3★ 升级为全屏三巨鲨；7 约德尔全员 3★ 后每回合严格只召 1 张（未满 3★ 的菲兹或维迦随机 1 张）。

---

## D. 音频资源与线上部署类

### 13. 下载外部音频时误把防爬 HTML 当成 `.ogg` 文件
- **踩坑**：并发拉取 `wiki.leagueoflegends.com` 时触发限流返回了 41 KB 的 `<html lang="en"><title>Please wait</title>`，肉眼看文件大小像真音频。
- **铁律**：**任何下载的 `.ogg`/`.mp3`/`.jpg` 必须校验文件头魔数**（`OggS`、`ID3` / `FF FB`、`FF D8`）！官方 LoL/TFT `.ogg` 音效优先从 `raw.communitydragon.org` CDN 拉取，可商用 CC0 音乐优先从 `opengameart.org` 拉取。

### 14. 超过 10 MB 的静态音视频经本地 Windows SCP 传海外 VPS 易断连
- **正确解法**：大体积不可变静态资源（如 12 MB BGM MP3）直接由 VPS 从官方源 `curl` 落盘到 `/opt/jinbubu-autochess/dist/assets/audio/`，同时在 `scripts/deploy-prod.ps1` 中为 `audio`、`sfx`、`voices`、`champions`、`models` 增加数量比对缓存跳过，之后每次代码发布包仅 **~0.66 MB**，几秒完成。
