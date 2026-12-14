import fs from 'node:fs';

const HOST = 'http://localhost:9334';
const OUT = 'C:/aicodex/supperzizouqi/.workbuddy/verify_r7';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const list = await (await fetch(HOST + '/json/list')).json();
const page = list.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    const p = pending.get(m.id); pending.delete(m.id);
    m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result);
  }
};
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const mid = ++id; pending.set(mid, { resolve, reject });
  ws.send(JSON.stringify({ id: mid, method, params }));
});
const evalJs = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
  return r.result.value;
};
const shot = async (name, clip) => {
  const r = await send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip } : {}) });
  fs.writeFileSync(`${OUT}/${name}.png`, Buffer.from(r.data, 'base64'));
  console.log('shot', name);
};

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: true, screenWidth: 844, screenHeight: 390 });
await sleep(600);

// dismiss portal / augment pickers until the board is playable
for (let i = 0; i < 10; i++) {
  const st = await evalJs(`(() => {
    const pick = Array.from(document.querySelectorAll('button')).find(b => /开启传送门/.test(b.textContent));
    const aug = Array.from(document.querySelectorAll('button')).find(b => /选择|确认|领取/.test(b.textContent) && b.closest('.aug-card, .augment-card'));
    return { pick: !!pick, aug: !!aug, phase: document.body.textContent.includes('备战') ? 'prep' : '' };
  })()`);
  if (st.pick) { await evalJs(`Array.from(document.querySelectorAll('button')).find(b => /开启传送门/.test(b.textContent)).click()`); console.log('picked portal'); await sleep(1500); continue; }
  if (st.aug) { await evalJs(`Array.from(document.querySelectorAll('button')).find(b => /选择|确认|领取/.test(b.textContent) && b.closest('.aug-card, .augment-card')).click()`); console.log('picked augment'); await sleep(1500); continue; }
  break;
}

await sleep(1500);
await shot('06_board_844x390');

// inject the population crest exactly like the component, to measure its footprint
const injected = await evalJs(`(() => {
  const host = document.createElement('div');
  host.className = 'tft-center-pop-projection is-under';
  host.id = 'probe-pop';
  host.innerHTML = '<svg class="tcpp-crest-svg is-under" viewBox="0 0 64 64" fill="none"><path d="M32 6C17.5 6 10 16.2 10 30.5V43.5L19.5 55H25.5V42L21 37V28.5L28 31.5V52L32 56L36 52V31.5L43 28.5V37L38.5 42V55H44.5L54 43.5V30.5C54 16.2 46.5 6 32 6Z" fill="#38bdf8" fill-opacity="0.88" stroke="#bae6fd" stroke-width="2"/></svg><strong>3/4</strong>';
  document.body.appendChild(host);
  const b = host.getBoundingClientRect();
  const strong = host.querySelector('strong');
  return { w: Math.round(b.width), h: Math.round(b.height), x: Math.round(b.x), y: Math.round(b.y), font: getComputedStyle(strong).fontSize, transform: getComputedStyle(host).transform, z: getComputedStyle(host).zIndex, centerPct: Math.round((b.y + b.height/2) / window.innerHeight * 100) };
})()`);
console.log('INJECTED POP', JSON.stringify(injected));
await sleep(500);
await shot('07_pop_844x390');
await shot('07b_pop_crop', { x: 200, y: 60, width: 440, height: 200, scale: 2 });
await evalJs(`document.getElementById('probe-pop')?.remove()`);

// pad
await send('Emulation.setDeviceMetricsOverride', { width: 1080, height: 768, deviceScaleFactor: 1, mobile: true, screenWidth: 1080, screenHeight: 768 });
await sleep(1000);
const pad = await evalJs(`(() => {
  const host = document.createElement('div');
  host.className = 'tft-center-pop-projection is-under';
  host.id = 'probe-pop';
  host.innerHTML = '<svg class="tcpp-crest-svg is-under" viewBox="0 0 64 64" fill="none"><path d="M32 6C17.5 6 10 16.2 10 30.5V43.5L19.5 55H25.5V42L21 37V28.5L28 31.5V52L32 56L36 52V31.5L43 28.5V37L38.5 42V55H44.5L54 43.5V30.5C54 16.2 46.5 6 32 6Z" fill="#38bdf8" fill-opacity="0.88" stroke="#bae6fd" stroke-width="2"/></svg><strong>3/4</strong>';
  document.body.appendChild(host);
  const b = host.getBoundingClientRect();
  return { w: Math.round(b.width), h: Math.round(b.height), x: Math.round(b.x), y: Math.round(b.y), font: getComputedStyle(host.querySelector('strong')).fontSize, centerPct: Math.round((b.y + b.height/2) / window.innerHeight * 100) };
})()`);
console.log('INJECTED POP PAD', JSON.stringify(pad));
await sleep(400);
await shot('08_pop_pad');
await shot('08b_pop_pad_crop', { x: 340, y: 150, width: 400, height: 200, scale: 2 });
await evalJs(`document.getElementById('probe-pop')?.remove()`);

ws.close();
