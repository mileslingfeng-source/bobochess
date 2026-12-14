import fs from 'node:fs';

const HOST = 'http://localhost:9334';
const OUT = 'C:/aicodex/supperzizouqi/.workbuddy/verify_r6';
fs.mkdirSync(OUT, { recursive: true });

async function httpJson(path) { return (await fetch(HOST + path)).json(); }

async function connect() {
  const list = await httpJson('/json/list');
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
  return { send, ws };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function evalJs(cdp, expr) {
  const r = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + JSON.stringify(r.result?.description || ''));
  return r.result.value;
}

async function shot(cdp, name) {
  const r = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`${OUT}/${name}.png`, Buffer.from(r.data, 'base64'));
  console.log('shot', name);
}

async function setViewport(cdp, width, height, mobile = true) {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile, screenWidth: width, screenHeight: height });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: 5 });
}

const PROBE = fs.readFileSync('C:/aicodex/supperzizouqi/scripts/probe_r6.js', 'utf8');

async function enterMatch(cdp) {
  for (let attempt = 0; attempt < 24; attempt++) {
    const st = await evalJs(cdp, `(() => {
      const hud = !!document.querySelector('.tft-top-hud-shell');
      const accept = document.querySelector('.mm-accept-cta');
      const b = document.querySelector('.fl-hero-play-btn');
      const txt = b ? b.textContent.trim().slice(0,20) : 'no-btn';
      return { hud, accept: !!accept, txt };
    })()`);
    console.log('state', JSON.stringify(st));
    if (st.hud) return true;
    if (st.accept) {
      await evalJs(cdp, `document.querySelector('.mm-accept-cta').click()`);
      console.log('accepted ready-check');
    } else if (attempt < 3) {
      const clicked = await evalJs(cdp, `(() => { const b = document.querySelector('.fl-hero-play-btn'); if (!b) return 'none'; b.click(); return b.textContent.trim().slice(0,20); })()`);
      console.log('clicked', clicked);
    }
    await sleep(2500);
  }
  return false;
}

const cdp = await connect();
await cdp.send('Page.enable');
await cdp.send('Runtime.enable');
await setViewport(cdp, 1080, 768, true);
await cdp.send('Page.navigate', { url: 'http://localhost:5173/' });
await sleep(5000);
console.log('api health:', await evalJs(cdp, `fetch('/api/health').then(r=>r.json()).then(j=>j.buildVersion).catch(e=>'ERR:'+e.message)`));

const ok = await enterMatch(cdp);
console.log('IN MATCH:', ok);

if (ok) {
  await sleep(4000);
  console.log('PAD 1080x768:', JSON.stringify(await evalJs(cdp, PROBE), null, 1));
  await shot(cdp, '01_pad_1080x768');
  await setViewport(cdp, 844, 390, true);
  await sleep(1400);
  console.log('PHONE 844x390:', JSON.stringify(await evalJs(cdp, PROBE), null, 1));
  await shot(cdp, '02_phone_844x390');
  await setViewport(cdp, 1180, 820, true);
  await sleep(1200);
  console.log('IPAD 1180x820:', JSON.stringify(await evalJs(cdp, PROBE), null, 1));
  await shot(cdp, '03_ipad_1180x820');
}
cdp.ws.close();
