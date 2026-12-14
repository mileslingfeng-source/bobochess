import fs from 'node:fs';

const HOST = 'http://localhost:9334';
const OUT = 'C:/aicodex/supperzizouqi/.workbuddy/verify_r7';
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function connect() {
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
  return { send, ws };
}

async function evalJs(cdp, expr) {
  const r = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.result?.description || ''));
  return r.result.value;
}

async function shot(cdp, name) {
  const r = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`${OUT}/${name}.png`, Buffer.from(r.data, 'base64'));
  console.log('shot', name);
}

async function setViewport(cdp, width, height) {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true, screenWidth: width, screenHeight: height });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
}

const LOADING_PROBE = `(() => {
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), bottom: Math.round(b.bottom) }; };
  const grid = document.querySelector('.loading-portrait-grid');
  const cards = Array.from(document.querySelectorAll('.lp-tft-card'));
  const bar = document.querySelector('.loading-tft-bottom-bar');
  const footer = document.querySelector('.lp-tft-footer');
  const cx = window.innerWidth / 2;
  return {
    vw: window.innerWidth, vh: window.innerHeight,
    grid: r(grid),
    cardCount: cards.length,
    card0: r(cards[0]),
    cardLast: r(cards[cards.length - 1]),
    footer: r(footer),
    bar: r(bar),
    gridCentered: grid ? Math.abs((grid.getBoundingClientRect().left + grid.getBoundingClientRect().right) / 2 - cx) < 3 : null,
    overflowX: document.documentElement.scrollWidth - window.innerWidth,
    overlapBarVsCards: (bar && cards.length) ? (bar.getBoundingClientRect().top < cards[cards.length - 1].getBoundingClientRect().bottom - 1) : null,
    cols: grid ? getComputedStyle(grid).gridTemplateColumns : null
  };
})()`;

const POP_PROBE = `(() => {
  const el = document.querySelector('.tft-center-pop-projection');
  if (!el) return { none: true };
  const b = el.getBoundingClientRect();
  const strong = el.querySelector('strong');
  const sb = strong.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const ub = document.querySelector('.unit-overlay-layer');
  return {
    rect: { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) },
    strongFont: getComputedStyle(strong).fontSize,
    strongH: Math.round(sb.height),
    top: cs.top, transform: cs.transform, zIndex: cs.zIndex, opacity: cs.opacity,
    unitLayerZ: ub ? getComputedStyle(ub).zIndex : null,
    text: el.textContent.trim(),
    centerPct: Math.round((b.y + b.height / 2) / window.innerHeight * 100)
  };
})()`;

const cdp = await connect();
await cdp.send('Page.enable');
await cdp.send('Runtime.enable');
await setViewport(cdp, 844, 390);
await cdp.send('Page.navigate', { url: 'http://localhost:5173/' });
await sleep(5000);

// enter match, capturing the splash loading screen the instant it exists
let loadingShot = false;
for (let i = 0; i < 30; i++) {
  const st = await evalJs(cdp, `(() => {
    const loading = !!document.querySelector('.fantasy-loading-screen');
    const hud = !!document.querySelector('.tft-top-hud-shell');
    const accept = document.querySelector('.mm-accept-cta');
    const play = document.querySelector('.fl-hero-play-btn');
    return { loading, hud, accept: !!accept, play: play ? play.textContent.trim().slice(0, 12) : 'no-btn' };
  })()`);
  console.log('t' + i, JSON.stringify(st));

  if (st.loading && !loadingShot) {
    await sleep(500);
    await shot(cdp, '01_loading_844x390');
    console.log('LOADING PROBE', JSON.stringify(await evalJs(cdp, LOADING_PROBE), null, 1));
    loadingShot = true;
  }
  if (st.hud) break;
  if (st.accept) {
    await evalJs(cdp, `document.querySelector('.mm-accept-cta').click()`);
    console.log('  accepted');
  } else if (!st.loading && i < 4) {
    await evalJs(cdp, `(() => { const b = document.querySelector('.fl-hero-play-btn'); if (b) b.click(); })()`);
  }
  await sleep(1200);
}

// also re-open the loading screen for a clean measurement if it was missed
if (!loadingShot) {
  const injected = await evalJs(cdp, `(() => {
    const seats = [];
    const host = document.createElement('div');
    host.className = 'fantasy-loading-screen is-tft-4x2';
    host.id = 'probe-loading';
    host.innerHTML = '<div class="loading-portrait-grid is-tft-4x2-grid">' + Array.from({length: 8}, (_, i) =>
      '<div class="lp-tft-card' + (i === 1 ? ' is-human' : '') + '"><img class="lp-tft-art" src="/assets/images/ll-cards/ll-fox.jpg" /><div class="lp-tft-vignette"></div><span class="lp-tft-tag">限定</span><div class="lp-tft-footer"><div class="lp-tft-ll-name">海月神灵 · 小小佛耶戈</div><div class="lp-tft-star">★</div><div class="lp-tft-avatar-row"><span class="lp-tft-rank-crest"></span><div class="lp-tft-avatar-ring"><img src="/assets/images/ll-cards/ll-fox.jpg" /></div></div><div class="lp-tft-player-name">九尾小财迷</div></div><div class="lp-tft-card-prog"><div class="lp-tft-card-prog-fill" style="width:60%"></div></div></div>'
    ).join('') + '</div><div class="loading-tft-bottom-bar"><div class="ltbb-track"><div class="ltbb-fill" style="width:66%"></div></div><span class="ltbb-pct">66%</span></div>';
    host.style.position = 'fixed'; host.style.inset = '0'; host.style.zIndex = '9999';
    document.body.appendChild(host);
    return 'injected';
  })()`);
  console.log('inject', injected);
  await sleep(700);
  await shot(cdp, '01b_loading_injected_844x390');
  console.log('LOADING PROBE(inj)', JSON.stringify(await evalJs(cdp, LOADING_PROBE), null, 1));
  await evalJs(cdp, `document.getElementById('probe-loading')?.remove()`);
}

await sleep(2500);
console.log('POP PHONE', JSON.stringify(await evalJs(cdp, POP_PROBE), null, 1));
await shot(cdp, '02_hud_844x390');

await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1080, height: 768, deviceScaleFactor: 1, mobile: true, screenWidth: 1080, screenHeight: 768 });
await sleep(1200);
console.log('POP PAD', JSON.stringify(await evalJs(cdp, POP_PROBE), null, 1));
await shot(cdp, '03_hud_1080x768');

// loading screen on pad viewport
await evalJs(cdp, `(() => {
  const host = document.createElement('div');
  host.className = 'fantasy-loading-screen is-tft-4x2';
  host.id = 'probe-loading';
  host.innerHTML = '<div class="loading-portrait-grid is-tft-4x2-grid">' + Array.from({length: 8}, (_, i) =>
    '<div class="lp-tft-card' + (i === 1 ? ' is-human' : '') + '"><img class="lp-tft-art" src="/assets/images/ll-cards/ll-fox.jpg" /><div class="lp-tft-vignette"></div><span class="lp-tft-tag">限定</span><div class="lp-tft-footer"><div class="lp-tft-ll-name">海月神灵 · 小小佛耶戈</div><div class="lp-tft-star">★</div><div class="lp-tft-avatar-row"><span class="lp-tft-rank-crest"></span><div class="lp-tft-avatar-ring"><img src="/assets/images/ll-cards/ll-fox.jpg" /></div></div><div class="lp-tft-player-name">九尾小财迷</div></div><div class="lp-tft-card-prog"><div class="lp-tft-card-prog-fill" style="width:60%"></div></div></div>'
  ).join('') + '</div><div class="loading-tft-bottom-bar"><div class="ltbb-track"><div class="ltbb-fill" style="width:66%"></div></div><span class="ltbb-pct">66%</span></div>';
  host.style.position = 'fixed'; host.style.inset = '0'; host.style.zIndex = '9999';
  document.body.appendChild(host);
  return 'ok';
})()`);
await sleep(700);
await shot(cdp, '04_loading_1080x768');
console.log('LOADING PAD', JSON.stringify(await evalJs(cdp, LOADING_PROBE), null, 1));
await evalJs(cdp, `document.getElementById('probe-loading')?.remove()`);

await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true, screenWidth: 390, screenHeight: 844 });
await sleep(900);
await evalJs(cdp, `(() => {
  const host = document.createElement('div');
  host.className = 'fantasy-loading-screen is-tft-4x2';
  host.id = 'probe-loading';
  host.innerHTML = '<div class="loading-portrait-grid is-tft-4x2-grid">' + Array.from({length: 8}, (_, i) =>
    '<div class="lp-tft-card' + (i === 1 ? ' is-human' : '') + '"><img class="lp-tft-art" src="/assets/images/ll-cards/ll-fox.jpg" /><div class="lp-tft-vignette"></div><span class="lp-tft-tag">限定</span><div class="lp-tft-footer"><div class="lp-tft-ll-name">海月神灵 · 小小佛耶戈</div><div class="lp-tft-star">★</div><div class="lp-tft-avatar-row"><span class="lp-tft-rank-crest"></span><div class="lp-tft-avatar-ring"><img src="/assets/images/ll-cards/ll-fox.jpg" /></div></div><div class="lp-tft-player-name">九尾小财迷</div></div><div class="lp-tft-card-prog"><div class="lp-tft-card-prog-fill" style="width:60%"></div></div></div>'
  ).join('') + '</div><div class="loading-tft-bottom-bar"><div class="ltbb-track"><div class="ltbb-fill" style="width:66%"></div></div><span class="ltbb-pct">66%</span></div>';
  host.style.position = 'fixed'; host.style.inset = '0'; host.style.zIndex = '9999';
  document.body.appendChild(host);
  return 'ok';
})()`);
await sleep(700);
await shot(cdp, '05_loading_390x844');
console.log('LOADING PORTRAIT', JSON.stringify(await evalJs(cdp, LOADING_PROBE), null, 1));
await evalJs(cdp, `document.getElementById('probe-loading')?.remove()`);

cdp.ws.close();
