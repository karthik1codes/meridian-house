/**
 * Procedural furniture kit.
 *
 * Every item is emitted as a primitive (unit box / unit cylinder /
 * icosahedron) tagged with a material. React then builds one
 * InstancedMesh per material+geometry pair, so a fully furnished floor
 * costs a dozen draw calls instead of a thousand.
 */
import { rng } from './textures';

export const MATERIAL_LIB = {
  oak: { color: '#c49a6c', roughness: 0.6 },
  walnut: { color: '#6f4a30', roughness: 0.55 },
  white: { color: '#f1efe9', roughness: 0.7 },
  cream: { color: '#e4ddcf', roughness: 0.85 },
  charcoal: { color: '#2b2b2d', roughness: 0.6 },
  black: { color: '#141416', roughness: 0.45 },
  metal: { color: '#9a9da1', roughness: 0.32, metalness: 0.85 },
  fabricBlue: { color: '#7c9ab2', roughness: 0.95 },
  fabricGray: { color: '#9b9a94', roughness: 0.95 },
  fabricRust: { color: '#b46b4c', roughness: 0.95 },
  fabricGreen: { color: '#6d7f6d', roughness: 0.95 },
  leather: { color: '#6d4a34', roughness: 0.7 },
  screen: { color: '#0b151b', roughness: 0.2, emissive: '#2f7f9e', emissiveIntensity: 0.55 },
  green: { color: '#4e7548', roughness: 0.9 },
  greenLight: { color: '#6f9464', roughness: 0.9 },
  pot: { color: '#d7d1c4', roughness: 0.75 },
  rug: { color: '#cfc7b7', roughness: 1 },
  rugBlue: { color: '#a9b4b8', roughness: 1 },
  marble: { color: '#e9e7e1', roughness: 0.25 },
  porcelain: { color: '#f7f6f2', roughness: 0.3 },
  mirror: { color: '#b8c8cc', roughness: 0.05, metalness: 0.6 },
  lightWarm: { color: '#fff2d8', roughness: 0.5, emissive: '#ffd9a0', emissiveIntensity: 2.4 },
  lightCool: { color: '#f2f8ff', roughness: 0.5, emissive: '#d8ecff', emissiveIntensity: 2.0 },
  lightBlue: { color: '#d7f0ff', roughness: 0.5, emissive: '#7cc8ff', emissiveIntensity: 2.2 },
  darkScreen: { color: '#0c1116', roughness: 0.3, emissive: '#16354a', emissiveIntensity: 0.4 },
  carBlue: { color: '#6c8496', roughness: 0.35, metalness: 0.4 },
  carSilver: { color: '#b9bcc0', roughness: 0.3, metalness: 0.6 },
  carDark: { color: '#3a3d42', roughness: 0.35, metalness: 0.4 },
  terracotta: { color: '#b0603f', roughness: 0.8 },
  stone: { color: '#bdb8ad', roughness: 0.8 },
};

/* ------------------------------------------------------------------ */
/* Transforms                                                          */
/* ------------------------------------------------------------------ */

export function tf(parent, x, z, rot = 0) {
  if (!parent) return { x, z, rot };
  const c = Math.cos(parent.rot);
  const s = Math.sin(parent.rot);
  return {
    x: parent.x + x * c + z * s,
    z: parent.z - x * s + z * c,
    rot: parent.rot + rot,
  };
}

function emitter(list, t) {
  const c = Math.cos(t.rot);
  const s = Math.sin(t.rot);
  return (mat, geo, lp, ls, le = [0, 0, 0], layer = 'furniture') => {
    list.push({
      mat,
      geo,
      p: [t.x + lp[0] * c + lp[2] * s, lp[1], t.z - lp[0] * s + lp[2] * c],
      s: ls,
      e: [le[0], t.rot + le[1], le[2]],
      layer,
    });
  };
}

/* ------------------------------------------------------------------ */
/* Kit                                                                 */
/* ------------------------------------------------------------------ */

export function chair(list, T, { fabric = 'fabricGray', rot = 0 } = {}) {
  const e = emitter(list, tf(T, 0, 0, rot));
  e('metal', 'cyl', [0, 0.16, 0], [0.1, 0.32, 0.1]);
  e('metal', 'box', [0, 0.02, 0], [0.46, 0.04, 0.46]);
  e(fabric, 'box', [0, 0.46, 0.02], [0.46, 0.09, 0.44]);
  e(fabric, 'box', [0, 0.73, -0.19], [0.44, 0.5, 0.06]);
  e('metal', 'box', [0, 0.36, -0.21], [0.05, 0.28, 0.04]);
}

export function desk(list, T, { w = 1.6, d = 0.8, monitor = true, dual = false, drawer = true, h = 0.73 } = {}) {
  const e = emitter(list, T);
  e('oak', 'box', [0, h, 0], [w, 0.05, d]);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      e('metal', 'box', [sx * (w / 2 - 0.07), h / 2, sz * (d / 2 - 0.07)], [0.05, h, 0.05]);
  e('cream', 'box', [0, 0.42, -d / 2 + 0.06], [w - 0.25, 0.38, 0.03]);
  if (monitor) {
    const count = dual ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const ox = dual ? (i === 0 ? -0.32 : 0.32) : 0;
      e('black', 'box', [ox, h + 0.34, -0.16], [0.54, 0.33, 0.03]);
      e('screen', 'box', [ox, h + 0.34, -0.14], [0.48, 0.27, 0.01]);
      e('metal', 'box', [ox, h + 0.12, -0.18], [0.05, 0.24, 0.05]);
      e('metal', 'box', [ox, h + 0.02, -0.14], [0.2, 0.02, 0.12]);
    }
  }
  e('cream', 'box', [0, h + 0.03, 0.18], [0.4, 0.015, 0.13]);
  e('charcoal', 'box', [0.52, h + 0.04, 0.16], [0.07, 0.035, 0.09]);
  if (drawer) e('cream', 'box', [w / 2 - 0.3, 0.48, 0.02], [0.5, 0.42, d - 0.14]);
  e('porcelain', 'cyl', [-0.5, h + 0.06, 0.16], [0.08, 0.09, 0.08]);
}

export function workstation(list, T, opts = {}) {
  const e = emitter(list, T);
  desk(list, T, opts);
  chair(list, tf(T, 0, 1.05, Math.PI), { fabric: opts.fabric ?? 'fabricBlue' });
  // acoustic divider
  e('fabricGreen', 'box', [0, 0.98, -0.42], [1.4, 0.32, 0.04]);
}

export function sofa(list, T, { w = 2.2, fabric = 'fabricGray' } = {}) {
  const e = emitter(list, T);
  e(fabric, 'box', [0, 0.24, 0], [w, 0.36, 0.85]);
  e(fabric, 'box', [0, 0.58, -0.36], [w, 0.6, 0.18]);
  for (const sx of [-1, 1]) e(fabric, 'box', [sx * (w / 2 - 0.09), 0.5, 0], [0.18, 0.5, 0.85]);
  for (let i = 0; i < 2; i++)
    e(fabric, 'box', [(i - 0.5) * (w / 2 - 0.1), 0.46, 0.03], [w / 2 - 0.16, 0.12, 0.65]);
  e('walnut', 'box', [-w / 2 + 0.15, 0.05, 0], [0.06, 0.1, 0.7]);
  e('walnut', 'box', [w / 2 - 0.15, 0.05, 0], [0.06, 0.1, 0.7]);
}

export function armchair(list, T, { fabric = 'fabricGray' } = {}) {
  const e = emitter(list, T);
  e(fabric, 'box', [0, 0.24, 0], [0.8, 0.36, 0.78]);
  e(fabric, 'box', [0, 0.56, -0.32], [0.8, 0.55, 0.16]);
  for (const sx of [-1, 1]) e(fabric, 'box', [sx * 0.34, 0.48, 0], [0.12, 0.44, 0.78]);
  e(fabric, 'box', [0, 0.45, 0.04], [0.6, 0.1, 0.6]);
  e('walnut', 'box', [0, 0.04, 0], [0.7, 0.08, 0.66]);
}

export function coffeeTable(list, T, { w = 1.2, d = 0.6, h = 0.38 } = {}) {
  const e = emitter(list, T);
  e('walnut', 'box', [0, h, 0], [w, 0.05, d]);
  e('walnut', 'box', [0, h - 0.16, 0], [w - 0.2, 0.03, d - 0.15]);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      e('metal', 'box', [sx * (w / 2 - 0.08), h / 2, sz * (d / 2 - 0.06)], [0.04, h, 0.04]);
  e('terracotta', 'cyl', [w / 2 - 0.35, h + 0.09, 0], [0.18, 0.16, 0.18]);
}

export function diningTable(list, T, { w = 2.2, d = 1.0, h = 0.74 } = {}) {
  const e = emitter(list, T);
  e('oak', 'box', [0, h, 0], [w, 0.06, d]);
  for (const sx of [-1, 1]) {
    e('metal', 'box', [sx * (w / 2 - 0.3), h / 2, 0], [0.06, h, d - 0.25]);
    e('metal', 'box', [sx * (w / 2 - 0.3), 0.02, 0], [0.5, 0.04, d - 0.3]);
  }
  const n = Math.max(2, Math.floor(w / 0.75));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n);
    chair(list, tf(T, x, d / 2 + 0.35, Math.PI), { fabric: 'fabricGray' });
    chair(list, tf(T, x, -d / 2 - 0.35, 0), { fabric: 'fabricGray' });
  }
}

export function roundTable(list, T, { r = 0.6, chairs = 4 } = {}) {
  const e = emitter(list, T);
  e('oak', 'cyl', [0, 0.74, 0], [r * 2, 0.05, r * 2]);
  e('metal', 'cyl', [0, 0.37, 0], [0.09, 0.7, 0.09]);
  e('metal', 'cyl', [0, 0.02, 0], [0.5, 0.04, 0.5]);
  for (let i = 0; i < chairs; i++) {
    const a = (i / chairs) * Math.PI * 2 + 0.4;
    chair(list, tf(T, Math.sin(a) * (r + 0.42), Math.cos(a) * (r + 0.42), Math.PI - a), {
      fabric: i % 2 ? 'fabricRust' : 'fabricBlue',
    });
  }
}

export function plant(list, T, { scale = 1, tall = false } = {}) {
  const e = emitter(list, T);
  const h = tall ? 1.5 : 0.8;
  e('pot', 'cyl', [0, 0.16 * scale, 0], [0.42 * scale, 0.32 * scale, 0.42 * scale]);
  e('walnut', 'cyl', [0, (0.32 + h / 2) * scale, 0], [0.06, h * scale, 0.06]);
  const blobs = tall ? 5 : 3;
  for (let i = 0; i < blobs; i++) {
    const a = i * 2.1;
    e(
      i % 2 ? 'greenLight' : 'green',
      'ico',
      [Math.sin(a) * 0.18 * scale, (0.36 + h * 0.55 + i * 0.16) * scale, Math.cos(a) * 0.18 * scale],
      [0.5 * scale, 0.4 * scale, 0.5 * scale],
    );
  }
}

export function planterBox(list, T, { w = 1.6, d = 0.5 } = {}) {
  const e = emitter(list, T);
  e('cream', 'box', [0, 0.28, 0], [w, 0.56, d]);
  const n = Math.max(2, Math.round(w / 0.35));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n);
    e(i % 2 ? 'green' : 'greenLight', 'ico', [x, 0.7, 0], [0.34, 0.34, 0.28]);
  }
}

export function shelf(list, T, { w = 1.8, h = 1.9, d = 0.35 } = {}) {
  const e = emitter(list, T);
  e('walnut', 'box', [0, h / 2, -d / 2 + 0.02], [w, h, 0.04]);
  for (const sx of [-1, 1]) e('walnut', 'box', [sx * (w / 2 - 0.02), h / 2, 0], [0.04, h, d]);
  const levels = 4;
  for (let i = 1; i <= levels; i++) {
    e('walnut', 'box', [0, (i / (levels + 1)) * h, 0], [w - 0.1, 0.03, d]);
    const books = 4 + ((i * 3) % 4);
    for (let b = 0; b < books; b++) {
      const bw = 0.06 + ((b * 7 + i) % 3) * 0.03;
      e(
        ['fabricRust', 'fabricBlue', 'cream', 'fabricGreen'][(b + i) % 4],
        'box',
        [-w / 2 + 0.15 + b * 0.16, (i / (levels + 1)) * h + 0.12, 0],
        [bw, 0.22, d - 0.1],
      );
    }
  }
}

export function counterRun(list, T, { len = 4, depth = 0.62, upper = true } = {}) {
  const e = emitter(list, T);
  e('cream', 'box', [0, 0.44, 0], [len, 0.86, depth]);
  e('marble', 'box', [0, 0.9, 0], [len + 0.04, 0.06, depth + 0.06]);
  for (let i = 1; i < Math.round(len / 0.7); i++) {
    e('charcoal', 'box', [-len / 2 + i * 0.7, 0.44, depth / 2 - 0.01], [0.02, 0.8, 0.01]);
  }
  if (upper) {
    e('cream', 'box', [0, 2.2, -depth / 2 + 0.18], [len, 0.75, 0.35]);
    e('charcoal', 'box', [0, 2.2, -depth / 2 + 0.36], [len - 0.1, 0.02, 0.01]);
  }
  e('porcelain', 'box', [-len / 2 + 0.6, 0.95, 0], [0.5, 0.04, 0.36]);
  e('metal', 'cyl', [-len / 2 + 0.6, 1.05, -0.14], [0.04, 0.22, 0.04]);
}

export function fridge(list, T) {
  const e = emitter(list, T);
  e('metal', 'box', [0, 0.95, 0], [0.72, 1.85, 0.68]);
  e('charcoal', 'box', [0, 0.95, 0.35], [0.02, 1.7, 0.02]);
  e('charcoal', 'box', [0.25, 1.4, 0.36], [0.03, 0.4, 0.03]);
}

export function stove(list, T) {
  const e = emitter(list, T);
  e('metal', 'box', [0, 0.45, 0], [0.75, 0.86, 0.62]);
  e('black', 'box', [0, 0.9, 0], [0.72, 0.04, 0.6]);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      e('charcoal', 'cyl', [sx * 0.18, 0.93, sz * 0.15], [0.16, 0.02, 0.16]);
  e('metal', 'box', [0, 1.85, -0.12], [0.8, 0.5, 0.4]);
}

export function sinkUnit(list, T) {
  const e = emitter(list, T);
  e('porcelain', 'box', [0, 0.72, 0], [0.62, 0.2, 0.46]);
  e('porcelain', 'box', [0, 0.84, 0], [0.58, 0.04, 0.42]);
  e('metal', 'cyl', [0, 0.86, -0.16], [0.03, 0.18, 0.03]);
  e('metal', 'box', [0, 0.94, -0.1], [0.03, 0.03, 0.14]);
}

export function toilet(list, T) {
  const e = emitter(list, T);
  e('porcelain', 'box', [0, 0.2, 0], [0.4, 0.4, 0.55]);
  e('porcelain', 'cyl', [0, 0.42, 0.05], [0.4, 0.08, 0.5]);
  e('porcelain', 'box', [0, 0.62, -0.22], [0.44, 0.42, 0.18]);
}

export function stall(list, T, { w = 1.0, d = 1.5, h = 2.0 } = {}) {
  const e = emitter(list, T);
  e('cream', 'box', [-w / 2, h / 2, 0], [0.04, h, d]);
  e('cream', 'box', [w / 2, h / 2, 0], [0.04, h, d]);
  e('cream', 'box', [0, h / 2, -d / 2], [w, h, 0.04]);
  e('cream', 'box', [0, 0.9, d / 2 - 0.02], [w - 0.02, 1.8, 0.03]);
  toilet(list, tf(T, 0, 0.2));
}

export function serverRack(list, T) {
  const e = emitter(list, T);
  e('charcoal', 'box', [0, 1, 0], [0.64, 2.0, 0.85]);
  e('black', 'box', [0, 0.7, 0.44], [0.5, 0.5, 0.02]);
  for (let i = 0; i < 6; i++) {
    e(i % 2 ? 'lightBlue' : 'lightWarm', 'box', [-0.18 + (i % 3) * 0.14, 0.5 + Math.floor(i / 3) * 0.12, 0.46], [0.04, 0.02, 0.01], [0, 0, 0], 'light');
  }
  e('metal', 'box', [0, 2.05, 0], [0.6, 0.04, 0.8]);
}

export function whiteboard(list, T, { w = 1.8 } = {}) {
  const e = emitter(list, T);
  e('cream', 'box', [0, 1.5, 0], [w, 1.1, 0.05]);
  e('metal', 'box', [0, 1.5, -0.02], [w + 0.06, 1.16, 0.03]);
  e('terracotta', 'box', [-w * 0.2, 1.35, 0.03], [0.3, 0.02, 0.01]);
  e('fabricBlue', 'box', [w * 0.15, 1.55, 0.03], [0.4, 0.02, 0.01]);
}

export function tvWall(list, T, { w = 1.8 } = {}) {
  const e = emitter(list, T);
  e('black', 'box', [0, 1.45, 0], [w, w * 0.56, 0.06]);
  e('darkScreen', 'box', [0, 1.45, 0.04], [w - 0.08, w * 0.56 - 0.08, 0.01]);
  e('walnut', 'box', [0, 0.35, 0.02], [w + 0.4, 0.5, 0.35]);
}

export function rug(list, T, { w = 2.6, d = 1.8, mat = 'rug' } = {}) {
  const e = emitter(list, T);
  e(mat, 'box', [0, 0.008, 0], [w, 0.012, d]);
}

export function pendant(list, T, { y = 2.5, warm = false, drop = 0.4 } = {}) {
  const e = emitter(list, T);
  e('charcoal', 'cyl', [0, y + drop / 2, 0], [0.02, drop, 0.02], [0, 0, 0], 'light');
  e(warm ? 'lightWarm' : 'lightCool', 'cyl', [0, y, 0], [0.42, 0.1, 0.42], [0, 0, 0], 'light');
}

export function ceilingLights(list, room, { warm = false } = {}) {
  if (room.kind === 'terrace') return;
  const step = 3.2;
  const nx = Math.max(1, Math.floor((room.w - 1) / step));
  const nz = Math.max(1, Math.floor((room.d - 1) / step));
  const mat = warm ? 'lightWarm' : 'lightCool';
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      const x = room.x + ((i + 0.5) * room.w) / nx;
      const z = room.z + ((j + 0.5) * room.d) / nz;
      list.push({
        mat,
        geo: 'box',
        p: [x, 3.22, z],
        s: [1.1, 0.03, 0.14],
        e: [0, (i + j) % 2 ? 0 : Math.PI / 2, 0],
        layer: 'light',
      });
    }
  }
}

export function car(list, T, color = 'carSilver') {
  const e = emitter(list, T);
  e(color, 'box', [0, 0.42, 0], [4.1, 0.5, 1.75]);
  e(color, 'box', [0.1, 0.82, 0], [2.1, 0.42, 1.55]);
  e('darkScreen', 'box', [0.1, 0.84, 0.8], [1.8, 0.32, 0.03]);
  e('darkScreen', 'box', [-1.1, 0.84, 0.78], [0.7, 0.3, 0.03]);
  e('lightWarm', 'box', [2.02, 0.5, 0.55], [0.04, 0.12, 0.25], [0, 0, 0], 'light');
  e('lightWarm', 'box', [2.02, 0.5, -0.55], [0.04, 0.12, 0.25], [0, 0, 0], 'light');
  for (const sx of [-1.3, 1.3])
    for (const sz of [-0.85, 0.85])
      e('black', 'cyl', [sx, 0.32, sz], [0.62, 0.22, 0.62], [Math.PI / 2, 0, 0]);
}

export function loungeChair(list, T, { fabric = 'fabricRust', rot = 0 } = {}) {
  const e = emitter(list, tf(T, 0, 0, rot));
  e('walnut', 'box', [0, 0.1, 0], [0.7, 0.12, 0.72]);
  e(fabric, 'box', [0, 0.4, 0], [0.68, 0.18, 0.66]);
  e(fabric, 'box', [0, 0.72, -0.28], [0.68, 0.6, 0.12], [0.18, 0, 0]);
  e('walnut', 'box', [0.25, 0.25, 0], [0.04, 0.3, 0.6]);
  e('walnut', 'box', [-0.25, 0.25, 0], [0.04, 0.3, 0.6]);
}

export function stool(list, T) {
  const e = emitter(list, T);
  e('metal', 'cyl', [0, 0.35, 0], [0.05, 0.7, 0.05]);
  e('metal', 'cyl', [0, 0.02, 0], [0.36, 0.03, 0.36]);
  e('fabricRust', 'cyl', [0, 0.72, 0], [0.36, 0.09, 0.36]);
}

export function beanbag(list, T, { mat = 'fabricRust' } = {}) {
  const e = emitter(list, T);
  e(mat, 'ico', [0, 0.22, 0], [1.0, 0.55, 1.0]);
}

export function foosball(list, T) {
  const e = emitter(list, T);
  e('walnut', 'box', [0, 0.5, 0], [1.4, 0.25, 0.75]);
  e('cream', 'box', [0, 0.75, 0], [1.4, 0.05, 0.75]);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      e('metal', 'box', [sx * 0.6, 0.35, sz * 0.28], [0.05, 0.7, 0.05]);
  for (let i = 0; i < 5; i++) e('metal', 'cyl', [0, 0.9, -0.3 + i * 0.15], [0.02, 1.6, 0.02], [0, 0, Math.PI / 2]);
}

export function receptionDesk(list, T, { w = 3.4 } = {}) {
  const e = emitter(list, T);
  e('walnut', 'box', [0, 0.52, 0], [w, 1.04, 0.72]);
  e('marble', 'box', [0, 1.06, 0], [w + 0.1, 0.05, 0.78]);
  e('cream', 'box', [0, 0.52, 0.37], [w - 0.2, 0.9, 0.03]);
  e('walnut', 'box', [0, 0.18, 0.4], [w - 0.4, 0.04, 0.04]);
  for (const sx of [-1, 1]) chair(list, tf(T, sx * 0.8, -0.8, 0), { fabric: 'fabricBlue' });
  e('screen', 'box', [0, 1.2, -0.2], [0.5, 0.3, 0.02]);
}

export function lockers(list, T, { w = 2.4 } = {}) {
  const e = emitter(list, T);
  const n = Math.max(2, Math.round(w / 0.45));
  for (let i = 0; i < n; i++) {
    e('metal', 'box', [-w / 2 + (i + 0.5) * (w / n), 0.95, 0], [w / n - 0.02, 1.9, 0.45]);
    e('charcoal', 'box', [-w / 2 + (i + 0.5) * (w / n), 1.0, 0.23], [0.03, 0.12, 0.02]);
  }
}

export function acUnit(list, T) {
  const e = emitter(list, T);
  e('metal', 'box', [0, 0.8, 0], [1.6, 1.6, 1.0]);
  e('charcoal', 'cyl', [0, 0.9, 0.52], [0.9, 0.1, 0.9], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 4; i++) e('metal', 'box', [-0.5 + i * 0.33, 1.65, 0], [0.05, 0.1, 0.8]);
}

export function pipeRun(list, T, { len = 8, y = 3.1 } = {}) {
  const e = emitter(list, T);
  e('metal', 'cyl', [0, y, 0], [0.18, len, 0.18], [0, 0, Math.PI / 2], 'utility');
  e('metal', 'cyl', [0, y - 0.25, 0.2], [0.12, len, 0.12], [0, 0, Math.PI / 2], 'utility');
  e('terracotta', 'cyl', [0, y - 0.5, -0.2], [0.1, len, 0.1], [0, 0, Math.PI / 2], 'utility');
}

/* ------------------------------------------------------------------ */
/* Room layouts                                                        */
/* ------------------------------------------------------------------ */

function officeDesks(list, room, rand) {
  const margin = 1.3;
  const usableW = room.w - margin * 2;
  const usableD = room.d - margin * 2;
  const pitchX = 2.7;
  const pitchZ = 2.35;
  const cols = Math.max(1, Math.floor(usableW / pitchX));
  const rows = Math.max(1, Math.floor(usableD / pitchZ));
  const startX = room.x + margin + (usableW - (cols - 1) * pitchX) / 2;
  const startZ = room.z + margin + (usableD - (rows - 1) * pitchZ) / 2;
  const core = { x0: -2.6, x1: 6.5, z0: -2.0, z1: 3.2 };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = startX + c * pitchX;
      const z = startZ + r * pitchZ;
      if (x > core.x0 && x < core.x1 && z > core.z0 && z < core.z1) continue;
      const flip = r % 2 === 1;
      const T = { x, z, rot: flip ? Math.PI : 0 };
      workstation(list, T, {
        w: 1.5,
        d: 0.75,
        dual: rand() > 0.75,
        fabric: rand() > 0.5 ? 'fabricBlue' : 'fabricGray',
      });
    }
  }
  // lounge corner
  const lx = room.x + 2.2;
  const lz = room.z + room.d - 1.8;
  rug(list, { x: lx, z: lz, rot: 0 }, { w: 3.4, d: 2.2, mat: 'rugBlue' });
  sofa(list, { x: lx, z: lz - 0.8, rot: 0 }, { w: 2.0, fabric: 'fabricBlue' });
  coffeeTable(list, { x: lx, z: lz + 0.5, rot: 0 });
  plant(list, { x: room.x + 0.9, z: room.z + 0.9, rot: 0 });
  plant(list, { x: room.x + room.w - 0.9, z: room.z + room.d - 0.9, rot: 0 });
}

function meetingLayout(list, room, rand, { boardroom = false } = {}) {
  const cx = room.x + room.w / 2;
  const cz = room.z + room.d / 2;
  const tw = Math.min(room.w - 3, boardroom ? 5.4 : 4.2);
  const td = Math.min(room.d - 3, 1.4);
  diningTable(list, { x: cx, z: cz, rot: 0 }, { w: tw, d: td });
  tvWall(list, { x: cx, z: room.z + 0.35, rot: 0 }, { w: Math.min(2.2, room.w - 3) });
  plant(list, { x: room.x + 0.8, z: room.z + 0.8, rot: 0 });
  plant(list, { x: room.x + room.w - 0.8, z: room.z + room.d - 0.8, rot: 0 });
  // credenza on the back wall
  const e = emitter(list, { x: cx, z: room.z + room.d - 0.35, rot: Math.PI });
  e('walnut', 'box', [0, 0.4, 0], [Math.min(3, room.w - 3), 0.8, 0.4]);
  pendant(list, { x: cx, z: cz, rot: 0 }, { y: 2.5 });
  rug(list, { x: cx, z: cz, rot: 0 }, { w: tw + 1.4, d: td + 2.2, mat: 'rug' });
}

function managerLayout(list, room) {
  const cx = room.x + room.w / 2;
  const cz = room.z + room.d / 2;
  rug(list, { x: cx, z: cz, rot: 0 }, { w: Math.min(4, room.w - 1.6), d: Math.min(3.4, room.d - 1.6), mat: 'rug' });
  desk(list, { x: cx, z: cz - 0.4, rot: Math.PI }, { w: 1.9, d: 0.85, dual: true });
  chair(list, { x: cx, z: cz - 1.5, rot: 0 }, { fabric: 'leather' });
  chair(list, { x: cx - 0.6, z: cz + 0.7, rot: Math.PI }, { fabric: 'fabricGray' });
  chair(list, { x: cx + 0.6, z: cz + 0.7, rot: Math.PI }, { fabric: 'fabricGray' });
  shelf(list, { x: room.x + 1.0, z: room.z + room.d - 0.4, rot: 0 }, { w: Math.min(2.2, room.w - 2) });
  plant(list, { x: room.x + room.w - 0.8, z: room.z + 0.8, rot: 0 });
  pendant(list, { x: cx, z: cz, rot: 0 }, { y: 2.4, warm: true });
}

function restroomLayout(list, room) {
  const e = emitter(list, { x: room.x + 0.4, z: room.z + 0.4, rot: 0 });
  const count = Math.max(2, Math.floor((room.w - 1.2) / 0.9));
  for (let i = 0; i < count; i++) {
    sinkUnit(list, { x: room.x + 0.7 + i * 0.9, z: room.z + 0.55, rot: 0 });
  }
  e('mirror', 'box', [Math.min(room.w - 1, count * 0.9) / 2, 1.7, 0.15], [Math.min(room.w - 1, count * 0.9), 0.9, 0.03]);
  const stalls = Math.max(2, Math.floor((room.w - 1) / 1.3));
  for (let i = 0; i < stalls; i++) {
    stall(list, { x: room.x + 1.0 + i * 1.3, z: room.z + room.d - 1.0, rot: 0 });
  }
  toilet(list, { x: room.x + room.w - 1.0, z: room.z + 1.6, rot: 0 });
}

function pantryLayout(list, room) {
  const w = room.w - 1.2;
  counterRun(list, { x: room.x + room.w / 2, z: room.z + 0.7, rot: 0 }, { len: w });
  fridge(list, { x: room.x + room.w - 0.7, z: room.z + 1.5, rot: 0 });
  const islandW = Math.min(3.2, room.w - 2);
  const e = emitter(list, { x: room.x + room.w / 2, z: room.z + room.d - 2.2, rot: 0 });
  e('walnut', 'box', [0, 0.48, 0], [islandW, 0.9, 0.9]);
  e('marble', 'box', [0, 0.95, 0], [islandW + 0.1, 0.05, 1.0]);
  const stools = Math.floor(islandW / 0.8);
  for (let i = 0; i < stools; i++) {
    stool(list, { x: room.x + room.w / 2 - islandW / 2 + (i + 0.5) * (islandW / stools), z: room.z + room.d - 1.4, rot: 0 });
  }
  plant(list, { x: room.x + 0.7, z: room.z + room.d - 0.7, rot: 0 });
}

function cafeteriaLayout(list, room, rand) {
  const margin = 1.6;
  const pitch = 2.4;
  const cols = Math.max(1, Math.floor((room.w - margin * 2) / pitch));
  const rows = Math.max(1, Math.floor((room.d - margin * 2) / pitch));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = room.x + margin + ((room.w - margin * 2 - (cols - 1) * pitch) / 2) + c * pitch;
      const z = room.z + margin + ((room.d - margin * 2 - (rows - 1) * pitch) / 2) + r * pitch;
      roundTable(list, { x, z, rot: 0 }, { chairs: 3 + (rand() > 0.6 ? 1 : 0) });
      if ((r + c) % 3 === 0) pendant(list, { x, z, rot: 0 }, { y: 2.3, warm: true });
    }
  }
  planterBox(list, { x: room.x + room.w / 2, z: room.z + room.d - 0.9, rot: 0 }, { w: Math.min(5, room.w - 2) });
}

function kitchenLayout(list, room) {
  const len = Math.min(room.w - 1.4, 6);
  counterRun(list, { x: room.x + 0.9 + len / 2, z: room.z + 0.8, rot: 0 }, { len });
  stove(list, { x: room.x + 1.5, z: room.z + 1.2, rot: 0 });
  fridge(list, { x: room.x + room.w - 0.8, z: room.z + 1.2, rot: 0 });
  const e = emitter(list, { x: room.x + room.w / 2, z: room.z + room.d / 2, rot: 0 });
  e('cream', 'box', [0, 0.45, 0], [Math.min(3.4, room.w - 2), 0.9, 1.0]);
  e('marble', 'box', [0, 0.93, 0], [Math.min(3.5, room.w - 2), 0.06, 1.1]);
  e('metal', 'box', [0, 1.8, 0], [1.2, 0.5, 0.5]);
  for (let i = 0; i < 3; i++) e('charcoal', 'cyl', [-1 + i, 0.97, 0], [0.22, 0.02, 0.22]);
}

function recreationLayout(list, room, _rand) {
  const cx = room.x + room.w / 2;
  const cz = room.z + room.d / 2;
  rug(list, { x: cx, z: cz + 0.4, rot: 0 }, { w: Math.min(4, room.w - 1.4), d: 3, mat: 'rugBlue' });
  foosball(list, { x: cx - 0.8, z: cz, rot: 0 });
  sofa(list, { x: cx + 1.4, z: cz + 2.2, rot: Math.PI }, { w: 2.0, fabric: 'fabricRust' });
  tvWall(list, { x: cx + 1.4, z: cz + 3.4, rot: Math.PI }, { w: 1.8 });
  beanbag(list, { x: room.x + 1.2, z: room.z + room.d - 1.2, rot: 0.4 });
  beanbag(list, { x: room.x + 2.0, z: room.z + room.d - 0.8, rot: -0.3 });
  shelf(list, { x: room.x + 0.6, z: room.z + 1.0, rot: Math.PI / 2 }, { w: 2 });
  plant(list, { x: room.x + room.w - 0.7, z: room.z + 0.7, rot: 0 });
}

function seatingLayout(list, room) {
  const cx = room.x + room.w / 2;
  for (let i = 0; i < 3; i++) {
    const x = room.x + 2 + i * 2.4;
    sofa(list, { x, z: room.z + 1.6, rot: Math.PI }, { w: 1.8, fabric: i % 2 ? 'fabricGray' : 'fabricBlue' });
    coffeeTable(list, { x, z: room.z + 2.8, rot: 0 }, { w: 1.1, d: 0.6 });
  }
  const e = emitter(list, { x: cx, z: room.z + room.d - 1.5, rot: 0 });
  e('walnut', 'box', [0, 0.52, 0], [Math.min(7, room.w - 2), 1.04, 0.9]);
  e('marble', 'box', [0, 1.06, 0], [Math.min(7.1, room.w - 2), 0.05, 0.95]);
  for (let i = 0; i < 4; i++) stool(list, { x: cx - 2.4 + i * 1.6, z: room.z + room.d - 0.7, rot: 0 });
  plant(list, { x: room.x + 0.8, z: room.z + 0.8, rot: 0 });
  plant(list, { x: room.x + room.w - 0.8, z: room.z + 0.8, rot: 0 });
}

function terraceLayout(list, room) {
  planterBox(list, { x: room.x + room.w / 2, z: room.z + 0.35, rot: 0 }, { w: room.w - 0.8, d: 0.4 });
  planterBox(list, { x: room.x + 0.35, z: room.z + room.d / 2, rot: Math.PI / 2 }, { w: room.d - 0.8, d: 0.4 });
  for (let i = 0; i < 2; i++) {
    const x = room.x + 1.8 + i * 3.2;
    const z = room.z + room.d - 2.4;
    const e = emitter(list, { x, z, rot: 0 });
    e('oak', 'box', [0, 0.3, 0], [0.8, 0.6, 1.9]);
    e('fabricBlue', 'box', [0, 0.42, 0], [0.72, 0.1, 1.8]);
    e('fabricBlue', 'box', [-0.32, 0.62, -0.4], [0.1, 0.5, 0.5], [0, 0, 0.3]);
  }
  diningTable(list, { x: room.x + room.w - 3.2, z: room.z + room.d - 2.2, rot: 0 }, { w: 1.4, d: 0.8 });
  // string lights
  for (let i = 0; i < 10; i++) {
    list.push({
      mat: i % 2 ? 'lightWarm' : 'lightCool',
      geo: 'ico',
      p: [room.x + 0.8 + (i / 9) * (room.w - 1.6), 2.9 + Math.sin((i / 9) * Math.PI) * 0.25, room.z + room.d - 0.6],
      s: [0.12, 0.12, 0.12],
      e: [0, 0, 0],
      layer: 'light',
    });
  }
}

function loungeLayout(list, room) {
  const cx = room.x + room.w / 2;
  const cz = room.z + room.d / 2;
  rug(list, { x: cx, z: cz, rot: 0 }, { w: Math.min(5, room.w - 1.4), d: Math.min(3.6, room.d - 1.4), mat: 'rug' });
  sofa(list, { x: cx, z: cz - 1.0, rot: 0 }, { w: 2.4, fabric: 'fabricGreen' });
  armchair(list, { x: cx - 1.8, z: cz + 0.8, rot: Math.PI / 2 }, { fabric: 'leather' });
  armchair(list, { x: cx + 1.8, z: cz + 0.8, rot: -Math.PI / 2 }, { fabric: 'leather' });
  coffeeTable(list, { x: cx, z: cz + 0.5, rot: 0 }, { w: 1.5, d: 0.8 });
  plant(list, { x: room.x + 0.8, z: room.z + 0.8, rot: 0 });
  plant(list, { x: room.x + room.w - 0.8, z: room.z + room.d - 0.8, rot: 0 });
  pendant(list, { x: cx, z: cz, rot: 0 }, { y: 2.5, warm: true });
}

function executiveLayout(list, room) {
  const cx = room.x + room.w / 2;
  const cz = room.z + room.d / 2;
  rug(list, { x: cx, z: cz, rot: 0 }, { w: Math.min(5, room.w - 1.6), d: Math.min(4, room.d - 1.6), mat: 'rug' });
  desk(list, { x: cx - 0.4, z: cz - 0.7, rot: Math.PI }, { w: 2.2, d: 0.95, dual: true });
  chair(list, { x: cx - 0.4, z: cz - 1.9, rot: 0 }, { fabric: 'leather' });
  chair(list, { x: cx - 1.1, z: cz + 0.5, rot: Math.PI }, { fabric: 'fabricGray' });
  chair(list, { x: cx + 0.3, z: cz + 0.5, rot: Math.PI }, { fabric: 'fabricGray' });
  shelf(list, { x: room.x + 1.2, z: room.z + room.d - 0.4, rot: 0 }, { w: Math.min(2.6, room.w - 2) });
  sofa(list, { x: room.x + room.w - 1.6, z: room.z + room.d - 1.2, rot: -Math.PI / 2 }, { w: 1.8, fabric: 'fabricGreen' });
  plant(list, { x: room.x + 0.8, z: room.z + 0.8, rot: 0 });
  pendant(list, { x: cx, z: cz, rot: 0 }, { y: 2.45, warm: true });
}

const LAYOUTS = {
  lobby: (list, room) => {
    const cx = room.x + room.w / 2;
    const cz = room.z + room.d - 2.4;
    receptionDesk(list, { x: cx, z: cz, rot: Math.PI }, { w: Math.min(4.4, room.w - 2) });
    rug(list, { x: cx, z: cz - 2.4, rot: 0 }, { w: 4.6, d: 3, mat: 'rugBlue' });
    armchair(list, { x: cx - 2.2, z: cz - 2.6, rot: Math.PI / 2 }, { fabric: 'fabricBlue' });
    armchair(list, { x: cx + 2.2, z: cz - 2.6, rot: -Math.PI / 2 }, { fabric: 'fabricBlue' });
    coffeeTable(list, { x: cx, z: cz - 2.5, rot: 0 }, { w: 1.4, d: 0.8 });
    planterBox(list, { x: cx - 3.4, z: cz - 4.2, rot: 0 }, { w: 1.6 });
    planterBox(list, { x: cx + 3.4, z: cz - 4.2, rot: 0 }, { w: 1.6 });
    for (const x of [cx - 2, cx, cx + 2]) pendant(list, { x, z: cz, rot: 0 }, { y: 2.9, warm: true, drop: 0.7 });
  },
  waiting: (list, room) => {
    const cx = room.x + room.w / 2;
    const cz = room.z + room.d / 2;
    rug(list, { x: cx, z: cz, rot: 0 }, { w: Math.min(4.4, room.w - 1.4), d: 3, mat: 'rug' });
    sofa(list, { x: cx - 1.5, z: cz - 0.9, rot: 0 }, { w: 2.2, fabric: 'fabricBlue' });
    sofa(list, { x: cx + 1.5, z: cz + 0.9, rot: Math.PI }, { w: 2.2, fabric: 'fabricGray' });
    coffeeTable(list, { x: cx, z: cz, rot: Math.PI / 2 }, { w: 1.3, d: 0.6 });
    tvWall(list, { x: room.x + 0.35, z: cz, rot: Math.PI / 2 }, { w: 1.6 });
    plant(list, { x: room.x + room.w - 0.8, z: room.z + 0.8, rot: 0 });
  },
  security: (list, room) => {
    const cx = room.x + room.w / 2;
    desk(list, { x: cx, z: room.z + 1.2, rot: Math.PI }, { w: 2.2, d: 0.8, dual: true });
    chair(list, { x: cx, z: room.z + 2.2, rot: 0 }, { fabric: 'charcoal' });
    lockers(list, { x: room.x + 0.8, z: room.z + room.d - 0.6, rot: Math.PI / 2 }, { w: 1.8 });
    const e = emitter(list, { x: room.x + room.w - 0.35, z: room.z + 1.4, rot: -Math.PI / 2 });
    for (let i = 0; i < 4; i++) e('darkScreen', 'box', [0, 1.7 - i * 0.42, 0], [0.7, 0.32, 0.03]);
  },
  restroom: restroomLayout,
  parking: (list, room) => {
    const bay = 2.55;
    for (let i = 0; i < 5; i++) {
      const x = room.x + 0.4 + bay * (i + 1);
      list.push({
        mat: 'cream',
        geo: 'box',
        p: [x, 0.012, room.z + room.d / 2],
        s: [0.08, 0.01, room.d - 1.2],
        e: [0, 0, 0],
        layer: 'furniture',
      });
    }
    const colors = ['carSilver', 'carBlue', 'carDark', 'carSilver', 'carBlue'];
    for (let i = 0; i < 4; i++) {
      car(list, { x: room.x + 2.0 + i * bay, z: room.z + room.d - 2.6, rot: 0 }, colors[i]);
    }
    car(list, { x: room.x + 1.4, z: room.z + 2.2, rot: Math.PI / 2 }, colors[4]);
    for (let i = 0; i < 3; i++) {
      plant(list, { x: room.x + 1.0 + i * 5, z: room.z + 1.2, rot: 0 }, { scale: 0.8 });
    }
  },
  utility: (list, room, rand) => {
    const rows = Math.max(1, Math.floor(room.d / 2.2));
    for (let i = 0; i < rows; i++) {
      shelf(list, { x: room.x + 1.2, z: room.z + 1.2 + i * 2.2, rot: Math.PI / 2 }, { w: Math.min(2, room.d - 1), h: 2.1 });
    }
    for (let i = 0; i < 5; i++) {
      const e = emitter(list, { x: room.x + room.w - 2 - rand() * 2, z: room.z + 1 + rand() * (room.d - 2), rot: rand() * 3 });
      e('oak', 'box', [0, 0.3, 0], [0.7, 0.6, 0.7]);
      e('cream', 'box', [0, 0.62, 0], [0.68, 0.04, 0.68]);
    }
    pipeRun(list, { x: room.x + room.w / 2, z: room.z + room.d / 2, rot: 0 }, { len: room.w - 2, y: 3.0 });
  },
  plant: (list, room) => {
    acUnit(list, { x: room.x + 2, z: room.z + 2, rot: 0 });
    acUnit(list, { x: room.x + 4.2, z: room.z + 2, rot: 0 });
    acUnit(list, { x: room.x + 2, z: room.z + 4.4, rot: Math.PI });
    const e = emitter(list, { x: room.x + room.w - 1.5, z: room.z + 2, rot: -Math.PI / 2 });
    for (let i = 0; i < 4; i++) e('charcoal', 'box', [0, 0.8 + i * 0.5, 0], [1.0, 0.4, 0.6]);
    pipeRun(list, { x: room.x + room.w / 2, z: room.z + room.d - 1, rot: 0 }, { len: room.w - 2, y: 3.0 });
  },
  openOffice: officeDesks,
  devWorkspace: (list, room, rand) => officeDesks(list, room, rand, { dev: true }),
  meeting: meetingLayout,
  conference: (list, room, rand) => meetingLayout(list, room, rand, { boardroom: true }),
  boardroom: (list, room, rand) => meetingLayout(list, room, rand, { boardroom: true }),
  manager: managerLayout,
  executive: executiveLayout,
  pantry: pantryLayout,
  discussion: (list, room) => {
    const cx = room.x + room.w / 2;
    const cz = room.z + room.d / 2;
    rug(list, { x: cx, z: cz, rot: 0 }, { w: Math.min(4, room.w - 1.4), d: 2.4, mat: 'rugBlue' });
    loungeChair(list, { x: cx - 1.1, z: cz, rot: Math.PI / 2 }, { fabric: 'fabricRust' });
    loungeChair(list, { x: cx + 1.1, z: cz, rot: -Math.PI / 2 }, { fabric: 'fabricBlue' });
    coffeeTable(list, { x: cx, z: cz, rot: 0 }, { w: 0.9, d: 0.9 });
    whiteboard(list, { x: room.x + room.w / 2, z: room.z + 0.35, rot: 0 }, { w: Math.min(2.4, room.w - 1.5) });
  },
  server: (list, room) => {
    const rows = 2;
    const perRow = Math.max(2, Math.floor((room.w - 1.2) / 1.0));
    for (let r = 0; r < rows; r++) {
      for (let i = 0; i < perRow; i++) {
        serverRack(list, {
          x: room.x + 0.9 + i * 1.0,
          z: room.z + 1.2 + r * 2.4,
          rot: r === 0 ? 0 : Math.PI,
        });
      }
    }
    pipeRun(list, { x: room.x + room.w / 2, z: room.z + room.d / 2, rot: 0 }, { len: room.w - 1, y: 3.0 });
    const e = emitter(list, { x: room.x + room.w - 0.9, z: room.z + 1.4, rot: -Math.PI / 2 });
    e('metal', 'box', [0, 0.9, 0], [1.2, 1.8, 0.7]);
    e('charcoal', 'cyl', [0, 1.0, 0.4], [0.7, 0.1, 0.7], [Math.PI / 2, 0, 0]);
  },
  training: (list, room) => {
    const cols = Math.max(1, Math.floor((room.w - 2.4) / 2.4));
    const rows = Math.max(1, Math.floor((room.d - 2.6) / 1.8));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = room.x + 1.4 + c * 2.4;
        const z = room.z + 2.2 + r * 1.8;
        desk(list, { x, z, rot: Math.PI }, { w: 1.9, d: 0.7, monitor: false });
        chair(list, { x, z: z + 0.9, rot: 0 }, { fabric: 'fabricGray' });
      }
    }
    tvWall(list, { x: room.x + room.w / 2, z: room.z + 0.35, rot: 0 }, { w: Math.min(2.6, room.w - 2) });
    desk(list, { x: room.x + 1.0, z: room.z + 0.9, rot: Math.PI / 2 }, { w: 1.5, d: 0.7, monitor: false });
  },
  focus: (list, room) => {
    const pods = 4;
    for (let i = 0; i < pods; i++) {
      const x = room.x + room.w / 2 + (i % 2 === 0 ? -1 : 1) * Math.min(1.2, room.w / 4);
      const z = room.z + 1.6 + Math.floor(i / 2) * 2.2;
      desk(list, { x, z, rot: i % 2 ? Math.PI : 0 }, { w: 1.1, d: 0.6, monitor: true });
      chair(list, { x, z: z + (i % 2 ? -0.9 : 0.9), rot: i % 2 ? 0 : Math.PI }, { fabric: 'fabricGreen' });
    }
  },
  cafeteria: cafeteriaLayout,
  kitchen: kitchenLayout,
  recreation: recreationLayout,
  seating: seatingLayout,
  terrace: terraceLayout,
  lounge: loungeLayout,
};

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

export function buildFurniture(rooms, floorId = 0) {
  const list = [];
  rooms.forEach((room, index) => {
    const rand = rng(floorId * 131 + index * 17 + 7);
    const layout = LAYOUTS[room.kind];
    if (layout) layout(list, room, rand);
    ceilingLights(list, room, { warm: floorId === 4 || room.kind === 'lounge' || room.kind === 'cafeteria' });
  });
  return list;
}

export function groupPrimitives(prims) {
  const groups = new Map();
  for (const prim of prims) {
    const key = `${prim.mat}|${prim.geo}|${prim.layer}`;
    let group = groups.get(key);
    if (!group) {
      group = { mat: prim.mat, geo: prim.geo, layer: prim.layer, items: [] };
      groups.set(key, group);
    }
    group.items.push(prim);
  }
  return [...groups.values()];
}
