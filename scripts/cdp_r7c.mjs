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
await send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: true, screenWidth: 844, screenHeight: 390 });
await sleep(800);

console.log('collapse btn:', await evalJs(`(() => { const b = document.querySelector('.tray-collapse-shop-btn'); if (!b) return 'none'; b.click(); return 'clicked'; })()`));
await sleep(1200);
await shot('09_shop_collapsed_844x390');

const injected = await evalJs(`(() => {
  const host = document.createElement('div');
  host.className = 'tft-center-pop-projection is-under';
  host.id = 'probe-pop';
  host.innerHTML = '<svg class="tcpp-crest-svg is-under" viewBox="0 0 64 64" fill="none"><path d="M32 6C17.5 6 10 16.2 10 30.5V43.5L19.5 55H25.5V42L21 37V28.5L28 31.5V52L32 56L36 52V31.5L43 28.5V37L38.5 42V55H44.5L54 43.5V30.5C54 16.2 46.5 6 32 6Z" fill="#38bdf8" fill-opacity="0.88" stroke="#bae6fd" stroke-width="2"/></svg><strong>3/4</strong>';
  document.body.appendChild(host);
  const b = host.getBoundingClientRect();
  return { w: Math.round(b.width), h: Math.round(b.height), x: Math.round(b.x), y: Math.round(b.y) };
})()`);
console.log('POP', JSON.stringify(injected));
await sleep(400);
await shot('10_pop_on_board_844x390');
await shot('10b_pop_board_crop', { x: 240, y: 70, width: 380, height: 200, scale: 2.2 });
await evalJs(`document.getElementById('probe-pop')?.remove()`);
ws.close();
