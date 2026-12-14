# Contributing to BoboChess (参与共创指南)

Welcome to **BoboChess** — a 60 FPS Web 3D Auto-Battler Engine built with **Babylon.js + React + TypeScript + Node.js/Colyseus**.

## Quick Start (Docker — Recommended)
```bash
git clone https://github.com/mileslingfeng-source/bobochess.git
cd bobochess
cp .env.example .env
docker compose up -d --build
```

## Local Development (Node.js 22+)
```bash
npm ci
npm run test          # Must pass all unit & QA regression gate tests
npx tsc --noEmit      # Zero TypeScript errors required
npm run server        # Starts authoritative game server on :2567
npm run dev           # Starts Vite 3D client on :5173
```

## Mandatory Engineering Guardrails (PR Merge Requirements)
Every Pull Request is automatically checked by GitHub Actions CI and must satisfy:
1. **CLA Signed**: All contributors must sign [CLA.md](CLA.md).
2. **Zero Copyrighted Assets**: Only original, AI-authored (with commercial rights), or verified CC0 assets are allowed. **Never** commit third-party copyrighted audio, portraits, voices, or trademarks.
3. **60 FPS Performance Redlines**:
   - Never call `new StandardMaterial()` inside combat loops (reuse `VfxSystem.sharedMatCache`).
   - Never add `backdrop-filter: blur` to persistent in-combat HUD elements.
   - Never run full-scene `scene.pick()` on raw `POINTERMOVE`.
4. **Server Authority**: Multiplayer clocks, rounds, carousel drafts, rankings, and damage must remain server-authoritative.
5. **All Automated Tests Green**: `npx tsc --noEmit`, `npm test` (including `tests/qaRegressionGate.test.ts`), and `npm run build` must pass with 0 errors.
