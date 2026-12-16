/**
 * Tiny CDP driver for visual checks of the dev server (no dependencies).
 *
 * Requires Chrome/Edge running headless with --remote-debugging-port=9333.
 *   node scripts/dev/cdp_shot.mjs <url> <out.png> [waitMs] [--width=1440] [--height=900]
 *   node scripts/dev/cdp_shot.mjs --script <file.js>   (evaluate arbitrary JS in a fresh tab)
 */
import { writeFileSync, readFileSync } from 'node:fs';

const PORT = process.env.CDP_PORT || 9333;
const args = process.argv.slice(2);

async function newTab(url) {
  const res = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' });
  return res.json();
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let id = 0;
    const pending = new Map();
    const events = [];
    ws.addEventListener('open', () => resolve({
      send(method, params = {}) {
        return new Promise((res, rej) => {
          const mid = ++id;
          pending.set(mid, { res, rej });
          ws.send(JSON.stringify({ id: mid, method, params }));
        });
      },
      events,
      close: () => ws.close(),
    }));
    ws.addEventListener('error', reject);
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) p.rej(new Error(JSON.stringify(msg.error)));
        else p.res(msg.result);
      } else if (msg.method) events.push(msg);
    });
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const getOpt = (name, def) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.split('=')[1] : def;
};

async function main() {
  if (args[0] === '--script') {
    const code = readFileSync(args[1], 'utf8');
    const tab = await newTab('about:blank');
    const c = await connect(tab.webSocketDebuggerUrl);
    const r = await c.send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true });
    console.log(JSON.stringify(r.result?.value ?? r, null, 1));
    c.close();
    await fetch(`http://127.0.0.1:${PORT}/json/close/${tab.id}`);
    return;
  }
  const [url, out, waitArg] = args.filter((a) => !a.startsWith('--'));
  const waitMs = Number(waitArg ?? 6000);
  const width = Number(getOpt('width', 1440));
  const height = Number(getOpt('height', 900));
  const tab = await newTab('about:blank');
  const c = await connect(tab.webSocketDebuggerUrl);
  await c.send('Page.enable');
  await c.send('Runtime.enable');
  await c.send('Log.enable');
  await c.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await c.send('Page.navigate', { url });
  await sleep(process.env.SCROLL ? Math.min(waitMs, 3500) : waitMs);
  if (process.env.SCROLL) {
    // SCROLL = 0..1 fraction of the document, e.g. section midpoints
    await c.send('Runtime.evaluate', {
      expression: `window.scrollTo(0, ${Number(process.env.SCROLL)} * (document.documentElement.scrollHeight - window.innerHeight))`,
    });
    await sleep(Number(process.env.SCROLL_WAIT || 5000));
  }
  if (process.env.EVAL) {
    const ev = await c.send('Runtime.evaluate', { expression: process.env.EVAL, returnByValue: true, awaitPromise: true });
    console.log('EVAL:', JSON.stringify(ev.result?.value ?? ev));
  }
  const shot = await c.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(out, Buffer.from(shot.data, 'base64'));
  const logs = c.events
    .filter((e) => e.method === 'Runtime.consoleAPICalled' || e.method === 'Runtime.exceptionThrown' || e.method === 'Log.entryAdded')
    .map((e) => {
      if (e.method === 'Runtime.consoleAPICalled') {
        const text = e.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300);
        return `[${e.params.type}] ${text}`;
      }
      if (e.method === 'Runtime.exceptionThrown') {
        return `[exception] ${(e.params.exceptionDetails.exception?.description || e.params.exceptionDetails.text || '').slice(0, 400)}`;
      }
      return `[log:${e.params.entry.level}] ${String(e.params.entry.text).slice(0, 240)}`;
    })
    .filter((l) => !l.startsWith('[log:info]') && !l.includes('[vite]') && !l.includes('useProgram'));
  console.log(`saved ${out}`);
  if (logs.length) console.log(logs.map((l) => l.slice(0, 6000)).slice(-40).join('\n'));
  c.close();
  await fetch(`http://127.0.0.1:${PORT}/json/close/${tab.id}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
