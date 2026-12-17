/**
 * Browser QA driver over the Chrome DevTools Protocol (no dependencies).
 *
 * Reads the real WebGL drawing buffer via `renderer.domElement.toDataURL`
 * (headless `Page.captureScreenshot` is unreliable for WebGL) and drives real
 * trusted mouse input for picking tests.
 *
 * Usage:
 *   node scripts/dev/qa.mjs shot  --url=http://127.0.0.1:5173/ --out=a.png --w=1440 --h=900 --scroll=0.29 --wait=4000
 *   node scripts/dev/qa.mjs eval  --script=path/to/script.js  (module script: default async fn ({ cdp, page, ... }) => ...)
 *
 * Env: CDP_PORT (default 9334), QA_URL.
 */
import { writeFileSync } from 'node:fs';

const PORT = Number(process.env.CDP_PORT || 9334);
const BASE = process.env.QA_URL || 'http://127.0.0.1:5173/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const argv = process.argv.slice(2);
const mode = argv[0];
const opt = (name, def) => {
  const hit = argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : def;
};

const SECTION_MIDS = [0.0491, 0.15625, 0.2902, 0.4375, 0.5915, 0.75, 0.8973, 0.995];

export const PAGE_HELPERS = `
window.__qa = {
  settle() {
    return new Promise((resolve) => {
      let n = 0;
      const tick = () => {
        if (window.__ready) { n++; if (n > 4) return resolve(true); }
        requestAnimationFrame(tick);
      };
      tick();
    });
  },
  scrollTo(p) {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo(0, Math.round(p * max));
  },
  capture() {
    const { renderer, scene, camera } = window.__app;
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png');
  },
  stats() {
    const { renderer, camera } = window.__app;
    const info = renderer.info;
    return {
      calls: info.render.calls,
      triangles: info.render.triangles,
      lines: info.render.lines,
      points: info.render.points,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      programs: info.programs?.length ?? 0,
      pixelRatio: renderer.getPixelRatio(),
      size: [renderer.domElement.width, renderer.domElement.height],
      cam: camera.position.toArray().map((n) => +n.toFixed(2)),
    };
  },
};
true;
`;

async function newTab(url) {
  const res = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' });
  return res.json();
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let id = 0;
    const pending = new Map();
    const logs = [];
    let onEvent = () => {};
    const client = {
      send(method, params = {}) {
        return new Promise((res, rej) => {
          const mid = ++id;
          pending.set(mid, { res, rej });
          ws.send(JSON.stringify({ id: mid, method, params }));
        });
      },
      logs,
      onEvent: (fn) => { onEvent = fn; },
      close: () => ws.close(),
    };
    ws.addEventListener('open', () => resolve(client));
    ws.addEventListener('error', reject);
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) p.rej(new Error(JSON.stringify(msg.error)));
        else p.res(msg.result);
      } else if (msg.method) {
        if (msg.method === 'Runtime.consoleAPICalled') {
          const text = msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 500);
          logs.push({ type: msg.params.type, text });
        } else if (msg.method === 'Runtime.exceptionThrown') {
          const d = msg.params.exceptionDetails;
          logs.push({ type: 'exception', text: (d.exception?.description || d.text || '').slice(0, 800) });
        } else if (msg.method === 'Log.entryAdded') {
          logs.push({ type: `log:${msg.params.entry.level}`, text: String(msg.params.entry.text).slice(0, 400) });
        }
        onEvent(msg);
      }
    });
  });
}

async function openPage({ w = 1440, h = 900, dpr = 1, mobile = false, url = BASE, waitReady = 20000 } = {}) {
  const tab = await newTab('about:blank');
  const cdp = await connect(tab.webSocketDebuggerUrl);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile });
  if (mobile) {
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  }
  await cdp.send('Page.navigate', { url });
  const evalJs = async (expression, awaitPromise = true) => {
    const r = await cdp.send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true });
    if (r.exceptionDetails) {
      throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    }
    return r.result?.value;
  };
  // wait for app
  const t0 = Date.now();
  let ready = false;
  while (Date.now() - t0 < waitReady) {
    try {
      ready = await evalJs('!!window.__ready && !!window.__app');
      if (ready) break;
    } catch { /* navigating */ }
    await sleep(200);
  }
  await evalJs(PAGE_HELPERS);
  return {
    cdp, evalJs, ready,
    close: async () => {
      cdp.close();
      await fetch(`http://127.0.0.1:${PORT}/json/close/${tab.id}`).catch(() => {});
    },
  };
}

function cleanLogs(logs) {
  return logs
    .filter((l) => !(l.type === 'log:info' || (l.type === 'info' && /vite|React DevTools/i.test(l.text))))
    .filter((l) => !/useProgram|THREE\.WebGLRenderer: Program Info Log|WebGL: INVALID|Automatic fallback to software/i.test(l.text));
}

async function saveCanvas(page, out) {
  const dataUrl = await page.evalJs('window.__qa.capture()');
  const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  writeFileSync(out, Buffer.from(b64, 'base64'));
}

async function scrollToFraction(page, p, waitMs = 3500) {
  await page.evalJs(`window.__qa.scrollTo(${p}); true`);
  await sleep(waitMs);
}

async function measureFps(page, ms = 2200) {
  return page.evalJs(`new Promise((resolve) => {
    let frames = 0;
    const t0 = performance.now();
    const tick = (t) => {
      frames++;
      if (t - t0 >= ${ms}) resolve(+(frames * 1000 / (t - t0)).toFixed(1));
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  })`);
}

async function click(cdp, x, y) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', buttons: 0 });
  await sleep(120);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
  await sleep(40);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
}

async function hover(cdp, x, y) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', buttons: 0 });
}

async function drag(cdp, x0, y0, x1, y1, steps = 12) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0, y: y0, button: 'none', buttons: 0 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button: 'left', buttons: 1, clickCount: 1 });
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved', x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, button: 'left', buttons: 1,
    });
    await sleep(16);
  }
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x1, y: y1, button: 'left', buttons: 0, clickCount: 1 });
}

async function wheel(cdp, x, y, deltaY) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY });
}

export { openPage, saveCanvas, scrollToFraction, measureFps, click, hover, drag, wheel, sleep, cleanLogs, SECTION_MIDS };

/* ------------------------------------------------------------------ */
/* CLI: shot                                                          */
/* ------------------------------------------------------------------ */
async function cliShot() {
  const w = Number(opt('w', 1440));
  const h = Number(opt('h', 900));
  const scroll = Number(opt('scroll', 0));
  const wait = Number(opt('wait', 4500));
  const out = opt('out', 'reports/screenshots/shot.png');
  const mobile = opt('mobile', '0') === '1';
  const page = await openPage({ w, h, mobile, url: opt('url', BASE) });
  if (!page.ready) throw new Error('app never became ready');
  await scrollToFraction(page, scroll, wait);
  await saveCanvas(page, out);
  const stats = await page.evalJs('window.__qa.stats()');
  const fps = await measureFps(page, 1800);
  console.log(JSON.stringify({ out, w, h, scroll, stats, fps, logs: cleanLogs(page.cdp.logs) }, null, 1));
  await page.close();
}

async function cliEval() {
  const script = opt('script');
  const mod = await import(`file:///${script.replace(/\\/g, '/')}`);
  await mod.default({ openPage, saveCanvas, scrollToFraction, measureFps, click, hover, drag, wheel, sleep, cleanLogs, SECTION_MIDS, opt, BASE });
}

if (mode === 'shot') {
  cliShot().catch((e) => { console.error(e); process.exit(1); });
} else if (mode === 'eval') {
  cliEval().catch((e) => { console.error(e); process.exit(1); });
} else if (mode === 'module') {
  // imported by other QA scripts; do nothing
}
