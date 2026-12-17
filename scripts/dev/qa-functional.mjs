/**
 * Functional / interaction QA over raw CDP (trusted mouse, wheel & touch input).
 *
 * Drives the running dev site (http://127.0.0.1:5173/) in a headless Chrome
 * started with --remote-debugging-port=9334 and checks the live three.js
 * scene, the DOM overlays, and real pointer input for both breakpoints.
 *
 * Usage:
 *   node scripts/dev/qa-functional.mjs desktop   // 1440x900, 44 checks
 *   node scripts/dev/qa-functional.mjs mobile    // 390x844, 25 checks
 *
 * Env: CDP_PORT (default 9334), QA_SHOTS (default scripts/dev/.qa-shots/).
 * Screenshots (qa_d_*.png / qa_m_*.png) and qa_result_<mode>.json are written
 * there; exit code is 0 only when every check passed with zero console errors.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.CDP_PORT || 9334);
const MODE = process.argv[2] || 'desktop';
const mobile = MODE === 'mobile';
const W = mobile ? 390 : 1440;
const H = mobile ? 844 : 900;
const SHOTS = process.env.QA_SHOTS || join(dirname(fileURLToPath(import.meta.url)), '.qa-shots') + '/';
mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const tab = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((res) => ws.addEventListener('open', res));
let id = 0;
const pend = new Map();
const errors = []; const badNet = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pend.has(m.id)) {
    pend.get(m.id)(m);
    pend.delete(m.id);
    return;
  }
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    errors.push('console.error: ' + m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300));
  }
  if (m.method === 'Runtime.exceptionThrown') {
    errors.push('exception: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 300));
  }
  if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) badNet.push(m.params.response.status + ' ' + m.params.response.url);
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
    errors.push('log: ' + m.params.entry.text.slice(0, 300));
  }
});
const send = (method, params = {}) =>
  new Promise((res) => {
    const mid = ++id;
    pend.set(mid, res);
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
const ev = async (expression, awaitPromise = false) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise });
  if (r.result?.exceptionDetails) throw new Error('eval failed: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 400));
  return r.result?.result?.value;
};
const J = async (expr) => JSON.parse(await ev(expr));

const results = [];
const check = (name, cond, details) => {
  results.push({ name, pass: !!cond, details });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${details !== undefined ? '  :: ' + (typeof details === 'string' ? details : JSON.stringify(details)) : ''}`);
};

async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  if (r.result?.data) writeFileSync(SHOTS + name, Buffer.from(r.result.data, 'base64'));
  return r.result?.data ? 'ok' : 'fail';
}

async function box(sel, idx = 0, filter = null) {
  const expr = `(() => {
    const els = [...document.querySelectorAll(${JSON.stringify(sel)})];
    const list = ${filter ? `els.filter(${filter})` : 'els'};
    const el = list[${idx}];
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return JSON.stringify({ x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), text: (el.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 80), disabled: el.disabled === true });
  })()`;
  const s = await ev(expr);
  return s ? JSON.parse(s) : null;
}

const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, ...extra });
async function clickAt(x, y) {
  await mouse('mouseMoved', x, y);
  await mouse('mousePressed', x, y, { button: 'left', buttons: 1, clickCount: 1 });
  await sleep(40);
  await mouse('mouseReleased', x, y, { button: 'left', buttons: 0, clickCount: 1 });
}
async function clickSel(sel, idx = 0, filter = null) {
  const b = await box(sel, idx, filter);
  if (!b) throw new Error('no element for ' + sel);
  await clickAt(b.x, b.y);
  return b;
}
async function tapAt(x, y) {
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1, radiusX: 2, radiusY: 2, force: 1 }] });
  await sleep(50);
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
async function tapSel(sel, idx = 0, filter = null) {
  const b = await box(sel, idx, filter);
  if (!b) throw new Error('no element for ' + sel);
  await tapAt(b.x, b.y);
  return b;
}
const tapOrClickSel = mobile ? tapSel : clickSel;

const SCENE = `(() => {
  const scene = window.__app.scene;
  const out = { floors: {}, roof: null };
  for (let i = 0; i < 5; i++) {
    const r = scene.getObjectByName('floor-' + i);
    if (!r) { out.floors[i] = null; continue; }
    const lights = r.getObjectByName('lights');
    const util = r.getObjectByName('utilities');
    const ceil = r.getObjectByName('ceiling-plate');
    const slab = r.getObjectByName('slab');
    const walls = r.getObjectByName('walls');
    const furn = r.getObjectByName('furniture');
    let clip = 0, meshes = 0, clipConst = null;
    r.traverse((o) => {
      if (!o.isMesh) return;
      meshes++;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) {
        if (m && m.clippingPlanes && m.clippingPlanes.length) {
          clip++;
          clipConst = m.clippingPlanes[0].constant;
        }
      }
    });
    out.floors[i] = {
      visible: r.visible, y: +r.position.y.toFixed(3), meshes, clipMats: clip, clipConst,
      lights: lights ? lights.visible : null, utilities: util ? util.visible : null,
      walls: walls ? walls.visible : null, furniture: furn ? furn.visible : null,
      ceilingMatVisible: ceil ? ceil.material.visible : null, ceilingOpacity: ceil ? +ceil.material.opacity.toFixed(2) : null,
      slabY: slab ? +slab.position.y.toFixed(2) : null, wallsY: walls ? +walls.position.y.toFixed(2) : null,
      furnitureY: furn ? +furn.position.y.toFixed(2) : null, lightsY: lights ? +lights.position.y.toFixed(2) : null, utilitiesY: util ? +util.position.y.toFixed(2) : null,
    };
  }
  const roof = scene.getObjectByName('roof');
  out.roof = roof ? { visible: roof.visible, op: +(roof.children[0]?.material?.opacity ?? -1).toFixed(2) } : null;
  const cam = window.__app.camera;
  out.cam = [+cam.position.x.toFixed(2), +cam.position.y.toFixed(2), +cam.position.z.toFixed(2)];
  const info = window.__app.renderer.info;
  out.render = { calls: info.render.calls, triangles: info.render.triangles, geometries: info.memory.geometries, textures: info.memory.textures };
  const sec = document.querySelector('.scroll-section.is-active');
  out.section = sec ? sec.id : null;
  out.caption = sec ? (sec.querySelector('.caption')?.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 70) : '';
  const modeEl = document.querySelector('.view-modes__mode.is-active');
  out.mode = modeEl ? modeEl.innerText.replace(/\\s+/g, ' ').trim() : null;
  return JSON.stringify(out);
})()`;
const scene = () => J(SCENE);

const fpsExpr = `new Promise((res) => { let n = 0; const t0 = performance.now(); const tick = () => { n++; const dt = performance.now() - t0; if (dt > 2200) res(+(n / (dt / 1000)).toFixed(1)); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); })`;

// ---------------------------------------------------------------- setup
await send('Page.enable');
await send('Runtime.enable');
await send('Log.enable');
await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile });
if (mobile) {
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });
}
await send('Page.navigate', { url: 'http://127.0.0.1:5173/' });
let ready = false;
for (let i = 0; i < 100; i++) {
  await sleep(250);
  ready = await ev('!!window.__ready && !!window.__app');
  if (ready) break;
}
check('app boots (ready + WebGL app)', ready === true);
await sleep(3500);

const glInfo = await J(`(() => { const gl = window.__app.renderer.getContext(); const ext = gl.getExtension('WEBGL_debug_renderer_info'); return JSON.stringify({ renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : '', dpr: devicePixelRatio, iw: innerWidth, ih: innerHeight, sw: document.documentElement.scrollWidth }); })()`);
console.log('ENV', MODE, JSON.stringify(glInfo));

const near = (a, b, tol = 0.12) => Math.abs(a - b) <= tol;
const truthyFloor = (arr, f) => arr.every((v, i) => (i === f ? v === true : v === false));

if (!mobile) {
  // ============================================================ DESKTOP
  let s = await scene();
  check('intro: section-intro active, mode Full Building', s.section === 'section-intro' && /full building/i.test(s.mode || ''), { section: s.section, mode: s.mode });
  check('intro: all 5 floors + roof visible', [0, 1, 2, 3, 4].every((i) => s.floors[i].visible) && s.roof.visible === true, s.roof);
  await shot('qa_d_intro.png');
  const fpsIntro = await ev(fpsExpr, true);
  console.log('FPS intro', fpsIntro, 'render', JSON.stringify(s.render));
  console.log('RENDERER', glInfo.renderer);

  // ---- Mode C: exploded
  await clickSel('.view-modes__mode', 2);
  await sleep(3200);
  s = await scene();
  const labels = await ev(`document.querySelectorAll('.explode-label button').length`);
  check('mode C: Exploded View active via toolbar', /exploded view/i.test(s.mode || '') && s.section === 'section-explode', { mode: s.mode, section: s.section });
  check('mode C: 5 clickable level labels', labels === 5, labels);
  check('mode C: floors lifted 0/6.8/13.6/20.4/27.2, all visible, roof hidden',
    [0, 1, 2, 3, 4].every((i) => s.floors[i].visible && near(s.floors[i].y, i * 3.6 + i * 3.2, 0.15)) && s.roof.visible === false,
    { ys: [0, 1, 2, 3, 4].map((i) => s.floors[i].y), roof: s.roof });
  check('mode C: caption "The Whole, Decomposed" visible', /The Whole, Decomposed/.test(s.caption), s.caption);
  await shot('qa_d_explode.png');
  const fpsExplode = await ev(fpsExpr, true);
  console.log('FPS explode', fpsExplode, 'render', JSON.stringify(s.render));

  // ---- optional layer stack
  const stackBtn = await box('.view-modes__stack');
  check('mode C: "Stack 04 layers" toggle present (off by default)', !!stackBtn && /stack 04 layers/i.test(stackBtn.text), stackBtn?.text);
  let f3 = s.floors[3];
  check('mode C default: fourth storey NOT fanned out', f3.slabY === 0 && f3.wallsY === 0 && f3.furnitureY === 0 && (f3.ceilingMatVisible === false || f3.ceilingOpacity === 0), { slabY: f3.slabY, wallsY: f3.wallsY, furnitureY: f3.furnitureY, ceilingMatVisible: f3.ceilingMatVisible });
  if (stackBtn) await clickAt(stackBtn.x, stackBtn.y);
  await sleep(3500);
  s = await scene();
  f3 = s.floors[3];
  const stackLabels = await J(`JSON.stringify([...document.querySelectorAll('.layer-panel__row')].map((b) => ({ text: b.innerText.replace(/\\s+/g, ' ').trim(), rect: (() => { const r = b.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; })() })))`);
  const stackState = await box('.view-modes__stack');
  check('stack ON: button reads "Close 04 layers"', !!stackState && /close 04 layers/i.test(stackState.text), stackState?.text);
  check('stack ON: layer panel lists all 6 construction layers', stackLabels.length === 6 && stackLabels.every((l) => l.rect[0] >= 0 && l.rect[2] <= 1440 && l.rect[1] >= 0 && l.rect[3] <= 900), stackLabels.map((l) => l.text.slice(0, 22)));
  check('stack ON: fourth storey layers lifted (walls 1.55, furniture 3.1, lights 5.05, utilities 5.75)',
    near(f3.wallsY, 1.55, 0.12) && near(f3.furnitureY, 3.1, 0.12) && near(f3.lightsY, 5.05, 0.12) && near(f3.utilitiesY, 5.75, 0.12) && f3.slabY === 0,
    { slabY: f3.slabY, wallsY: f3.wallsY, furnitureY: f3.furnitureY, lightsY: f3.lightsY, utilitiesY: f3.utilitiesY });
  check('stack ON: ceiling plate becomes opaque', f3.ceilingMatVisible === true && f3.ceilingOpacity === 1, { v: f3.ceilingMatVisible, o: f3.ceilingOpacity });
  await shot('qa_d_stack.png');
  // isolate a layer
  await clickSel('.layer-panel__row', 0, `(b) => b.innerText.trim().toLowerCase().startsWith('walls')`);
  await sleep(900);
  s = await scene();
  f3 = s.floors[3];
  check('stack ON: layer row click isolates layer (walls + slab only)',
    f3.walls === true && f3.furniture === false && f3.lights === false && f3.utilities === false && (await ev(`document.querySelectorAll('.layer-panel__row.is-on').length`)) === 1,
    { walls: f3.walls, furniture: f3.furniture, lights: f3.lights, utilities: f3.utilities, on: await ev(`document.querySelectorAll('.layer-panel__row.is-on').length`) });
  await shot('qa_d_stack_layer.png');
  // reset via "Show all layers"
  await clickSel('.layer-panel__reset');
  await sleep(900);
  s = await scene();
  f3 = s.floors[3];
  check('stack ON: "Show all layers" restores all layers', f3.walls && f3.furniture && f3.lights && f3.utilities, { walls: f3.walls, furniture: f3.furniture, lights: f3.lights, utilities: f3.utilities });
  // close stack
  await clickSel('.view-modes__stack');
  await sleep(3200);
  s = await scene();
  f3 = s.floors[3];
  const labelsAfter = await ev(`document.querySelectorAll('.layer-panel__row').length`);
  check('stack OFF: layers collapse, layer panel removed, ceiling hidden again',
    labelsAfter === 0 && f3.slabY === 0 && f3.wallsY === 0 && f3.furnitureY === 0 && f3.lightsY === 0 && f3.utilitiesY === 0 && (f3.ceilingMatVisible === false || f3.ceilingOpacity === 0) && f3.lights === false && f3.utilities === false,
    { labelsAfter, ys: [f3.slabY, f3.wallsY, f3.furnitureY, f3.lightsY, f3.utilitiesY], lights: f3.lights, utilities: f3.utilities, ceil: f3.ceilingOpacity });

  // ---- explode label click isolates that level
  await clickSel('.explode-label button', 0, `(b) => b.innerText.replace(/\\s+/g, ' ').toLowerCase().includes('01 first floor')`);
  await sleep(4200);
  s = await scene();
  const chip1 = await box('.view-modes__floors button', 0, `(b) => b.innerText.trim() === '01'`);
  const infoH3 = await ev(`document.querySelector('.floor-info h3')?.innerText || ''`);
  check('explode label click: isolates First Floor (hard visibility, true elevation 3.6)',
    /isolated floor/i.test(s.mode || '') && truthyFloor([0, 1, 2, 3, 4].map((i) => s.floors[i].visible), 1) && near(s.floors[1].y, 3.6, 0.05) && s.roof.visible === false && infoH3 === 'First Floor',
    { mode: s.mode, vis: [0, 1, 2, 3, 4].map((i) => s.floors[i].visible), y1: s.floors[1].y, roof: s.roof.visible, infoH3 });
  check('explode label click: chip 01 active, layer stack button gone', !!chip1 && chip1.text === '01' && (await ev(`!!document.querySelector('.view-modes__stack')`)) === false, chip1);

  // ---- floor chips 0..4
  const floorNames = ['Ground Floor', 'First Floor', 'Second Floor', 'Third Floor', 'Fourth Floor'];
  for (let f = 0; f < 5; f++) {
    const before = s.floors[f];
    await tapOrClickSel('.view-modes__floors button', f);
    await sleep(4000);
    s = await scene();
    const fl = s.floors[f];
    const info = await ev(`document.querySelector('.floor-info h3')?.innerText || ''`);
    const activeChip = await ev(`document.querySelector('.view-modes__floors button.is-active')?.innerText.trim() || ''`);
    const okVis = truthyFloor([0, 1, 2, 3, 4].map((i) => s.floors[i].visible), f);
    check(`floor ${f} isolated: only floor-${f} visible at y=${(f * 3.6).toFixed(1)}, roof hidden`,
      okVis && near(fl.y, f * 3.6, 0.05) && s.roof.visible === false && activeChip === '0' + f && info === floorNames[f],
      { vis: [0, 1, 2, 3, 4].map((i) => s.floors[i].visible), y: fl.y, roof: s.roof.visible, activeChip, info });
    check(`floor ${f} isolated: overhead layers hidden & ceiling plate off`,
      fl.lights === false && fl.utilities === false && (fl.ceilingMatVisible === false || fl.ceilingOpacity === 0 || fl.ceilingMatVisible === null),
      { lights: fl.lights, utilities: fl.utilities, ceilingMatVisible: fl.ceilingMatVisible, ceilingOpacity: fl.ceilingOpacity });
    if (f === 0) {
      const fpsFloor = await ev(fpsExpr, true);
      console.log('FPS floor0', fpsFloor, 'render', JSON.stringify(s.render));
      await shot('qa_d_floor0.png');
    }
    if (f === 4) {
      const fpsFloor4 = await ev(fpsExpr, true);
      console.log('FPS floor4', fpsFloor4, 'render', JSON.stringify(s.render));
    }
  }
  console.log('STATS isolated', JSON.stringify(s.render));

  // ---- plan cut on floor 1
  await clickSel('.view-modes__floors button', 1);
  await sleep(4200);
  await clickSel('.view-modes__cut', 0);
  await sleep(1600);
  s = await scene();
  let f1 = s.floors[1];
  const cutBtn = await box('.view-modes__cut', 0);
  check('plan cut ON: clipping plane applied to isolated floor materials only',
    f1.clipMats > 20 && s.floors[0].clipMats === 0 && s.floors[2].clipMats === 0 && cutBtn && /is-active/.test(await ev(`document.querySelector('.view-modes__cut').className`)),
    { clipMatsFloor1: f1.clipMats, clipConst: f1.clipConst, clipMatsOthers: [s.floors[0].clipMats, s.floors[2].clipMats, s.floors[3].clipMats, s.floors[4].clipMats], btn: cutBtn?.text });
  await shot('qa_d_plancut.png');
  await clickSel('.view-modes__cut', 0);
  await sleep(1400);
  s = await scene();
  f1 = s.floors[1];
  check('plan cut OFF: clipping planes removed', f1.clipMats === 0, { clipMats: f1.clipMats });

  // ---- orbit + zoom on isolated floor 1
  const orbitBtn = await box('.floor-info__actions button');
  check('floor info: "Orbit this floor" button present', !!orbitBtn && /orbit this floor/i.test(orbitBtn.text), orbitBtn?.text);
  if (orbitBtn) await clickAt(orbitBtn.x, orbitBtn.y);
  await sleep(900);
  const camA = (await scene()).cam;
  const tg = [0, 3.6 + 1.55, 0.2];
  const dist = (c) => Math.hypot(c[0] - tg[0], c[1] - tg[1], c[2] - tg[2]);
  await mouse('mouseMoved', 700, 430);
  await mouse('mousePressed', 700, 430, { button: 'left', buttons: 1, clickCount: 1 });
  for (let i = 1; i <= 12; i++) {
    await mouse('mouseMoved', 700 + i * 14, 430 + i * 2, { buttons: 1, button: 'left' });
    await sleep(25);
  }
  await mouse('mouseReleased', 868, 454, { button: 'left', buttons: 0, clickCount: 1 });
  await sleep(900);
  const camB = (await scene()).cam;
  const moved = Math.hypot(camB[0] - camA[0], camB[1] - camA[1], camB[2] - camA[2]);
  check('orbit: drag rotates isolated floor camera', moved > 1.5 && Math.abs(dist(camB) - dist(camA)) < 0.6, { camA, camB, moved: +moved.toFixed(2), distA: +dist(camA).toFixed(2), distB: +dist(camB).toFixed(2) });
  const selAfterDrag = await ev(`document.querySelectorAll('.room-info--selected').length`);
  check('orbit: drag does not select a room', selAfterDrag === 0 && moved > 1.5, { selectedRooms: selAfterDrag });
  await shot('qa_d_orbited.png');
  await mouse('mouseWheel', 700, 430, { deltaX: 0, deltaY: -600 });
  await sleep(1100);
  const camC = (await scene()).cam;
  check('zoom: wheel deltaY<0 dollies camera in', dist(camC) < dist(camB) - 0.8, { distB: +dist(camB).toFixed(2), distC: +dist(camC).toFixed(2), camC });
  await shot('qa_d_zoomed.png');
  await clickSel('.floor-info__actions button');
  await sleep(3200);
  const camD = (await scene()).cam;
  const orbitBtn2 = await box('.floor-info__actions button');
  check('orbit exit: reframes isolated floor', /orbit this floor/i.test(orbitBtn2?.text || '') && Math.hypot(camD[0] - camA[0], camD[1] - camA[1], camD[2] - camA[2]) < 2.5, { camD, camA, btn: orbitBtn2?.text });

  // ---- room hover / click inspection on isolated ground floor
  await clickSel('.view-modes__floors button', 0);
  await sleep(4200);
  const pts = await J(`(() => {
    const cam = window.__app.camera;
    const V = cam.position.constructor;
    const root = window.__app.scene.getObjectByName('floor-0');
    const slab = root.getObjectByName('slab');
    const kids = slab.children.slice(1);
    const pts = [];
    for (let i = 0; i < kids.length; i++) {
      const g = kids[i];
      for (const [ox, oz] of [[0, 0], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4], [1.8, 1.2], [-1.8, -1.2]]) {
        const v = new V(g.position.x + ox, root.position.y + g.position.y, g.position.z + oz);
        v.project(cam);
        if (v.z > 1) continue;
        const x = Math.round((v.x * 0.5 + 0.5) * innerWidth);
        const y = Math.round((-v.y * 0.5 + 0.5) * innerHeight);
        if (x < 260 || x > 1030 || y < 170 || y > 640) continue;
        pts.push({ room: i, x, y });
      }
    }
    return JSON.stringify(pts);
  })()`);
  let hover = null;
  for (const p of pts) {
    await mouse('mouseMoved', p.x, p.y);
    await sleep(150);
    const info = await J(`(() => { const el = document.querySelector('.room-info'); return JSON.stringify(el ? { cls: el.className, text: el.innerText.replace(/\\s+/g, ' ').trim().slice(0, 90), name: el.querySelector('h4')?.innerText || '' } : null); })()`);
    if (info && /room-info/.test(info.cls) && !/selected/.test(info.cls)) {
      hover = { ...p, ...info };
      break;
    }
  }
  check('room hover: hovering a room floor shows the inspection card', !!hover, hover);
  if (hover) {
    const camE = (await scene()).cam;
    await clickAt(hover.x, hover.y);
    await sleep(2400);
    const selInfo = await J(`(() => { const el = document.querySelector('.room-info'); return JSON.stringify(el ? { cls: el.className, name: el.querySelector('h4')?.innerText || '', btn: el.querySelector('button')?.innerText || '', text: el.innerText.replace(/\\s+/g, ' ').trim().slice(0, 140) } : null); })()`);
    const camF = (await scene()).cam;
    check('room click: selects room, inspection panel opens, camera flies to room',
      !!selInfo && /room-info--selected/.test(selInfo.cls) && selInfo.name === hover.name && Math.hypot(camF[0] - camE[0], camF[1] - camE[1], camF[2] - camE[2]) > 2,
      { selInfo, camE, camF });
    await shot('qa_d_room.png');
    // orbit the inspected room with a drag
    await mouse('mousePressed', 720, 420, { button: 'left', buttons: 1, clickCount: 1 });
    for (let i = 1; i <= 10; i++) { await mouse('mouseMoved', 720 - i * 12, 420 + i * 2, { buttons: 1, button: 'left' }); await sleep(25); }
    await mouse('mouseReleased', 600, 440, { button: 'left', buttons: 0, clickCount: 1 });
    await sleep(800);
    const camG = (await scene()).cam;
    check('room inspection: orbit drag moves camera around the room', Math.hypot(camG[0] - camF[0], camG[1] - camF[1], camG[2] - camF[2]) > 0.4, { camF, camG });
    // exit inspection
    await clickSel('.room-info button');
    await mouse('mouseMoved', 1380, 130);
    await sleep(1500);
    const after = await ev(`document.querySelector('.room-info')?.className || null`);
    check('room inspection: "Exit room inspection" closes the panel', after === null, after);
  }

  // ---- final section + floor buttons
  await ev(`window.scrollTo(0, document.documentElement.scrollHeight)`);
  await sleep(3600);
  s = await scene();
  const finalInfo = await J(`(() => { const c = document.querySelector('.scroll-section.is-active .caption'); if (!c) return 'null'; const r = c.getBoundingClientRect(); return JSON.stringify({ id: document.querySelector('.scroll-section.is-active').id, h2: c.querySelector('h2')?.innerText, top: Math.round(r.top), bottom: Math.round(r.bottom), btns: [...c.querySelectorAll('.final-floors button')].map((b) => b.innerText.replace(/\\s+/g, ' ').trim()) }); })()`);
  check('final: Full Building rebuilt (all floors + roof visible at true elevation)',
    s.section === 'section-final' && [0, 1, 2, 3, 4].every((i) => s.floors[i].visible && near(s.floors[i].y, i * 3.6, 0.05)) && s.roof.visible === true,
    { section: s.section, ys: [0, 1, 2, 3, 4].map((i) => s.floors[i].y), roof: s.roof });
  check('final: caption visible with heading + 5 floor buttons',
    finalInfo && finalInfo.h2 === 'One Coherent Whole' && finalInfo.btns.length === 5 && finalInfo.top >= 0 && finalInfo.bottom <= H,
    finalInfo);
  await shot('qa_d_final.png');
  if (finalInfo && finalInfo.btns.length === 5) {
    const fb = await box('.final-floors button', 3);
    await clickAt(fb.x, fb.y);
    await sleep(3200);
    s = await scene();
    check('final: floor button "03 THIRD" isolates the third floor',
      /isolated floor/i.test(s.mode || '') && truthyFloor([0, 1, 2, 3, 4].map((i) => s.floors[i].visible), 3) && near(s.floors[3].y, 10.8, 0.05) && s.roof.visible === false,
      { mode: s.mode, vis: [0, 1, 2, 3, 4].map((i) => s.floors[i].visible), y3: s.floors[3].y, roof: s.roof.visible });
  }

  // ---- back to full building mode button
  await clickSel('.view-modes__mode', 0);
  await sleep(3400);
  s = await scene();
  const fpsFinal = await ev(fpsExpr, true);
  check('mode A: Full Building button restores complete model', /full building/i.test(s.mode || '') && [0, 1, 2, 3, 4].every((i) => s.floors[i].visible) && s.roof.visible === true, { mode: s.mode, section: s.section, roof: s.roof.visible });
  console.log('FPS final', fpsFinal, 'render', JSON.stringify(s.render));
} else {
  // ============================================================ MOBILE
  let s = await scene();
  check('mobile: layout viewport stays 390 (no horizontal overflow)', glInfo.iw === 390 && glInfo.sw <= 390, { iw: glInfo.iw, sw: glInfo.sw, vv: await ev('visualViewport.width') });
  const tb = await J(`JSON.stringify([...document.querySelectorAll('.view-modes__mode')].map((b) => { const r = b.getBoundingClientRect(); return { t: b.innerText.replace(/\\s+/g, ' ').trim(), l: Math.round(r.left), r: Math.round(r.right), top: Math.round(r.top), bot: Math.round(r.bottom) }; }))`);
  check('mobile: mode toolbar fits inside 390px', tb.length === 3 && tb.every((b) => b.l >= 0 && b.r <= 390 && b.top >= 0), tb);
  check('mobile: intro hero inside viewport', (await J(`JSON.stringify((() => { const h = document.querySelector('.hero'); const r = h.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), b: Math.round(r.bottom) }; })())`)).r <= 390, null);
  await shot('qa_m_intro.png');

  // exploded via touch tap
  await tapSel('.view-modes__mode', 2);
  await sleep(3300);
  s = await scene();
  check('mobile: tap Exploded View -> exploded stack with 5 labels',
    /exploded view/i.test(s.mode || '') && (await ev(`document.querySelectorAll('.explode-label button').length`)) === 5 && [0, 1, 2, 3, 4].every((i) => near(s.floors[i].y, i * 3.6 + i * 3.2, 0.2)) && s.roof.visible === false,
    { mode: s.mode, ys: [0, 1, 2, 3, 4].map((i) => s.floors[i].y), roof: s.roof.visible });
  const sb = await box('.view-modes__stack');
  check('mobile: "Stack 04 layers" button visible in exploded mode', !!sb && sb.l >= 0 && sb.l + sb.w <= 390 && sb.t >= 0, sb);
  await shot('qa_m_explode.png');
  if (sb) await tapAt(sb.x, sb.y);
  await sleep(3600);
  s = await scene();
  const f3m = s.floors[3];
  const labM = await J(`JSON.stringify([...document.querySelectorAll('.layer-panel__row')].map((b) => { const r = b.getBoundingClientRect(); return { t: b.innerText.replace(/\\s+/g, ' ').trim().slice(0, 26), l: Math.round(r.left), r: Math.round(r.right), top: Math.round(r.top), bot: Math.round(r.bottom) }; }))`);
  check('mobile: stack ON -> layer panel with 6 rows, layers fanned out, ceiling opaque',
    labM.length === 6 && near(f3m.wallsY, 1.55, 0.15) && near(f3m.furnitureY, 3.1, 0.15) && f3m.ceilingMatVisible === true && f3m.ceilingOpacity === 1,
    { labels: labM.length, wallsY: f3m.wallsY, furnitureY: f3m.furnitureY, lightsY: f3m.lightsY, utilitiesY: f3m.utilitiesY, ceil: f3m.ceilingOpacity });
  check('mobile: layer panel rows inside 390px, stacked without overlap, clear of caption',
    labM.every((b, i) => b.l >= 0 && b.r <= 390 && b.top >= 0 && b.bot <= 844 && (i === 0 || b.top >= labM[i - 1].bot - 1)), labM);
  const resetM = await box('.layer-panel__reset');
  check('mobile: "Show all layers" reset inside viewport', !!resetM && resetM.l >= 0 && resetM.l + resetM.w <= 390 && resetM.t + resetM.h <= 844, resetM);
  console.log('MOBILE layer rows', JSON.stringify(labM));
  await shot('qa_m_stack.png');
  // close stack
  await tapSel('.view-modes__stack');
  await sleep(3600);
  s = await scene();
  check('mobile: stack OFF collapses layers + removes layer panel', (await ev(`document.querySelectorAll('.layer-panel__row').length`)) === 0 && s.floors[3].wallsY === 0 && s.floors[3].ceilingOpacity === 0, { ys: [s.floors[3].wallsY, s.floors[3].furnitureY], ceil: s.floors[3].ceilingOpacity });

  // exploded label tap -> isolate ground floor
  await tapSel('.explode-label button', 0, `(b) => b.innerText.replace(/\\s+/g, ' ').toLowerCase().includes('00 ground floor')`);
  await sleep(4300);
  s = await scene();
  const sheet = await J(`JSON.stringify((() => { const c = document.querySelector('.scroll-section.is-active .caption'); if (!c) return null; const r = c.getBoundingClientRect(); const cs = getComputedStyle(c); return { pos: cs.position, l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), h2: c.querySelector('h2')?.innerText, vis: cs.visibility, op: cs.opacity }; })())`);
  const ctxBtns = await J(`JSON.stringify([...document.querySelectorAll('.view-modes__context button')].map((b) => { const r = b.getBoundingClientRect(); return { t: b.innerText.replace(/\\s+/g, ' ').trim(), l: Math.round(r.left), r: Math.round(r.right), vis: getComputedStyle(b).display !== 'none' }; }))`);
  check('mobile: level label tap isolates floor 00 at y=0 (others + roof hidden)',
    truthyFloor([0, 1, 2, 3, 4].map((i) => s.floors[i].visible), 0) && near(s.floors[0].y, 0, 0.05) && s.roof.visible === false && /isolated floor/i.test(s.mode || ''),
    { vis: [0, 1, 2, 3, 4].map((i) => s.floors[i].visible), y: s.floors[0].y, roof: s.roof.visible, mode: s.mode });
  check('mobile: caption docks as bottom sheet inside viewport', sheet && sheet.pos === 'fixed' && sheet.l >= 0 && sheet.r <= 390 && sheet.b <= 844 && sheet.t > 560 && /Arrival/.test(sheet.h2 || ''), sheet);
  check('mobile: context toolbar (chips + Plan cut + Orbit) visible & inside 390px', ctxBtns.length >= 2 && ctxBtns.every((b) => b.l >= 0 && b.r <= 390), ctxBtns);
  const fiol = await J(`JSON.stringify([0, 1, 2, 3, 4].map((i) => { const r = document.querySelectorAll('.floor-nav li button')[i].getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right)]; }))`);
  check('mobile: floor-nav chips inside viewport', fiol.every(([l, r]) => r <= 390 && l >= 0), fiol);
  await shot('qa_m_floor0.png');

  // plan cut via touch
  await tapSel('.view-modes__cut', 0);
  await sleep(1600);
  s = await scene();
  check('mobile: Plan cut toggle applies clipping planes to isolated floor', s.floors[0].clipMats > 20 && (await ev(`document.querySelectorAll('.view-modes__cut')[0].classList.contains('is-active')`)) === true, { clipMats: s.floors[0].clipMats, const: s.floors[0].clipConst });
  await shot('qa_m_plancut.png');
  await tapSel('.view-modes__cut', 0);
  await sleep(1300);
  check('mobile: Plan cut off removes clipping planes', (await scene()).floors[0].clipMats === 0);

  // orbit + pinch zoom via touch
  const ob = await box('.view-modes__orbit');
  check('mobile: compact Orbit button visible in isolated mode', !!ob && /orbit/i.test(ob.text), ob);
  if (ob) await tapAt(ob.x, ob.y);
  await sleep(800);
  const camM0 = (await scene()).cam;
  // one-finger drag rotate
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 180, y: 350, id: 1 }] });
  for (let i = 1; i <= 12; i++) {
    await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 180 + i * 8, y: 350 + i * 1.5, id: 1 }] });
    await sleep(30);
  }
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(900);
  const camM1 = (await scene()).cam;
  check('mobile: touch drag orbits isolated floor', Math.hypot(camM1[0] - camM0[0], camM1[1] - camM0[1], camM1[2] - camM0[2]) > 1.2, { camM0, camM1 });
  const selAfterDragM = await ev(`document.querySelectorAll('.room-info--selected').length`);
  check('mobile: touch orbit drag does not select a room', selAfterDragM === 0, { selectedRooms: selAfterDragM });
  const tg0 = [0, 1.55, 0.2];
  const dm = (c) => Math.hypot(c[0] - tg0[0], c[1] - tg0[1], c[2] - tg0[2]);
  // pinch out (two fingers move apart -> dolly in)
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 160, y: 360, id: 1 }, { x: 230, y: 360, id: 2 }] });
  for (let i = 1; i <= 10; i++) {
    await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 160 - i * 5, y: 360, id: 1 }, { x: 230 + i * 5, y: 360, id: 2 }] });
    await sleep(35);
  }
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(1000);
  const camM2 = (await scene()).cam;
  check('mobile: pinch zoom changes camera distance', Math.abs(dm(camM2) - dm(camM1)) > 0.8, { d0: +dm(camM0).toFixed(2), d1: +dm(camM1).toFixed(2), d2: +dm(camM2).toFixed(2) });
  await shot('qa_m_orbited.png');
  await tapSel('.view-modes__orbit');
  await sleep(3000);

  // floor chip 03 tap
  await tapSel('.view-modes__floors button', 3);
  await sleep(4800);
  s = await scene();
  check('mobile: floor chip 03 isolates third floor at y=10.8',
    truthyFloor([0, 1, 2, 3, 4].map((i) => s.floors[i].visible), 3) && near(s.floors[3].y, 10.8, 0.05) && s.roof.visible === false && s.floors[3].lights === false && s.floors[3].utilities === false,
    { vis: [0, 1, 2, 3, 4].map((i) => s.floors[i].visible), y: s.floors[3].y, roof: s.roof.visible });
  await shot('qa_m_floor3.png');

  // room tap on ground floor
  await tapSel('.view-modes__floors button', 0);
  await sleep(4800);
  const pts = await J(`(() => {
    const cam = window.__app.camera;
    const V = cam.position.constructor;
    const root = window.__app.scene.getObjectByName('floor-0');
    const slab = root.getObjectByName('slab');
    const kids = slab.children.slice(1);
    const pts = [];
    for (let i = 0; i < kids.length; i++) {
      const g = kids[i];
      for (const [ox, oz] of [[0, 0], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4], [1.8, 1.2], [-1.8, -1.2]]) {
        const v = new V(g.position.x + ox, root.position.y + g.position.y, g.position.z + oz);
        v.project(cam);
        if (v.z > 1) continue;
        const x = Math.round((v.x * 0.5 + 0.5) * innerWidth);
        const y = Math.round((-v.y * 0.5 + 0.5) * innerHeight);
        if (x < 30 || x > 330 || y < 165 || y > 650) continue;
        pts.push({ room: i, x, y });
      }
    }
    return JSON.stringify(pts);
  })()`);
  let selM = null;
  for (const p of pts) {
    await tapAt(p.x, p.y);
    await sleep(2200);
    const info = await J(`(() => { const el = document.querySelector('.room-info'); return JSON.stringify(el ? { cls: el.className, name: el.querySelector('h4')?.innerText || '', btn: el.querySelector('button')?.innerText || '', rect: (() => { const r = el.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; })() } : null); })()`);
    if (info && /room-info--selected/.test(info.cls)) { selM = { ...p, ...info }; break; }
    if (info) { await sleep(200); }
  }
  check('mobile: tapping a room selects it and opens inspection panel', !!selM, selM);
  if (selM) {
    check('mobile: room panel inside viewport', selM.rect[0] >= 0 && selM.rect[2] <= 390 && selM.rect[3] <= 844 && selM.rect[1] >= 0, selM.rect);
    await shot('qa_m_room.png');
    await tapSel('.room-info button');
    await sleep(1200);
    const after = await ev(`document.querySelector('.room-info')?.className || null`);
    check('mobile: "Exit room inspection" closes the panel', after === null || !/selected/.test(after), after);
  }
  const fpsM = await ev(fpsExpr, true);
  console.log('FPS mobile', fpsM);
}

check('no console errors / exceptions', errors.length === 0, errors.slice(0, 6));

const pass = results.filter((r) => r.pass).length;
const out = { mode: MODE, env: glInfo, pass, total: results.length, results, errors, badNet };
console.log('NETBAD', JSON.stringify(badNet));
writeFileSync(SHOTS + `qa_result_${MODE}.json`, JSON.stringify(out, null, 2));
console.log(`SUMMARY ${MODE}: ${pass}/${results.length} checks passed; console errors: ${errors.length}`);
for (const r of results.filter((x) => !x.pass)) console.log('  FAILED:', r.name, '::', JSON.stringify(r.details));
ws.close();
await fetch(`http://127.0.0.1:${PORT}/json/close/${tab.id}`).catch(() => {});
process.exit(pass === results.length ? 0 : 1);

console.log("NETBAD", JSON.stringify(badNet));
