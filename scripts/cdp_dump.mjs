import fs from 'node:fs';
const HOST = 'http://localhost:9334';

async function httpJson(path) { return (await fetch(HOST + path)).json(); }
async function connect() {
  const list = await httpJson('/json/list');
  const page = list.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const pending = new Map();
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => { const mid = ++id; pending.set(mid, { resolve, reject }); ws.send(JSON.stringify({ id: mid, method, params })); });
  return { send, ws };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function evalJs(cdp, expr) {
  const r = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
  return r.result.value;
}
const cdp = await connect();
await cdp.send('Runtime.enable');
console.log(await evalJs(cdp, `(() => {
  const btns = Array.from(document.querySelectorAll('button')).map((b) => ({ cls: b.className.toString().slice(0,60), txt: (b.textContent||'').trim().slice(0,26) })).filter(b => b.txt);
  return JSON.stringify(btns.slice(0, 40), null, 1);
})()`));
cdp.ws.close();
