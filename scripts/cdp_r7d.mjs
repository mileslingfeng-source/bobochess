import fs from 'node:fs';
const HOST = 'http://localhost:9334';
const OUT = 'C:/aicodex/supperzizouqi/.workbuddy/verify_r7';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const list = await (await fetch(HOST + '/json/list')).json();
const page = list.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); } };
const send = (method, params = {}) => new Promise((resolve, reject) => { const mid = ++id; pending.set(mid, { resolve, reject }); ws.send(JSON.stringify({ id: mid, method, params })); });
const evalJs = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text); return r.result.value; };
const shot = async (name, clip) => { const r = await send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip } : {}) }); fs.writeFileSync(`${OUT}/${name}.png`, Buffer.from(r.data, 'base64')); console.log('shot', name); };

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true, screenWidth: 844, screenHeight: 390 });
await sleep(900);

const GEO = `(() => {
  const r = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return {x:Math.round(b.x),y:Math.round(b.y),w:Math.round(b.width),h:Math.round(b.height),mid:Math.round(b.y+b.height/2)}; };
  const cs = (sel) => { const el = document.querySelector(sel); if (!el) return null; const s = getComputedStyle(el); return { bg: s.backgroundColor, border: s.borderTopWidth + ' ' + s.borderTopColor, z: s.zIndex, display: s.display }; };
  return {
    shell: r('.tft-top-hud-shell'),
    left: r('.top-hud-left'), right: r('.top-hud-right'),
    timer: r('.tft-center-timer-arch'),
    planner: r('.hud-utility-btn.formation-btn'),
    ping: r('.net-ping-pill.hud-top-ping'),
    battery: r('.hud-battery'),
    menu: r('.top-hud-menu-wrap'),
    switchPill: r('.tft-dual-toggle-pill.right-dual-pill'),
    popPill: cs('.pop-pill'),
    playerPillBg: cs('.tft-right-rail .tft-player-pill'),
    xpCaption: (document.querySelector('.orb-xp-caption') || {}).textContent || null,
    lessDup: (document.querySelector('.remover-count-pip') || {}).textContent || null,
    orbPill: r('.orb-pickup-pill'),
    skillBanner: r('.skill-banner'),
    leftRail: r('.tft-left-rail'),
    rightRail: r('.tft-right-rail')
  };
})()`;
console.log('GEO', JSON.stringify(await evalJs(GEO), null, 1));
await shot('11_topbar_crop', { x: 0, y: 0, width: 844, height: 46, scale: 2 });
await shot('11b_topright_crop', { x: 560, y: 0, width: 284, height: 46, scale: 3 });
await shot('11c_topleft_crop', { x: 0, y: 0, width: 300, height: 46, scale: 3 });
await shot('12_bottom_crop', { x: 0, y: 300, width: 844, height: 90, scale: 2 });
await shot('13_rightrail_crop', { x: 700, y: 40, width: 144, height: 300, scale: 2 });
ws.close();
