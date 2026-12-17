import * as THREE from 'three';

/** Deterministic RNG so every load looks identical. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ANISO = 8;

function canvasTex(size, draw, { srgb = true, repeat = true, aniso = ANISO } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  draw(ctx, size);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}

/** Draws a shape at (x, y) with wrap-around copies so tiled textures stay seamless. */
function wrapped(ctx, size, x, y, r, fn) {
  for (const dx of [0, x < r ? size : x > size - r ? -size : 0]) {
    for (const dy of [0, y < r ? size : y > size - r ? -size : 0]) {
      if (dx || dy) {
        ctx.save();
        ctx.translate(dx, dy);
        fn();
        ctx.restore();
      } else fn();
    }
  }
}

function speckle(ctx, size, n, rand, colors, maxR = 1.6, alpha = 0.5) {
  for (let i = 0; i < n; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.3 + rand() * maxR;
    const color = colors[(rand() * colors.length) | 0];
    const a = alpha * (0.4 + rand() * 0.6);
    wrapped(ctx, size, x, y, r, () => {
      ctx.globalAlpha = a;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, r, r);
    });
  }
  ctx.globalAlpha = 1;
}

/** Soft, large-scale luminance mottling (plaster / stone / marble clouds). */
function clouds(ctx, size, rand, colors, n = 26, maxR = 0.34) {
  for (let i = 0; i < n; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = size * (0.1 + rand() * maxR);
    const color = colors[(rand() * colors.length) | 0];
    const a = 0.05 + rand() * 0.08;
    wrapped(ctx, size, x, y, r, () => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = a;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.globalAlpha = 1;
}

function planks(ctx, size, rand, { rows, base, shades, grain, gap, gapAlpha = 0.5, knots = 0 }) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  const ph = size / rows;
  for (let row = 0; row < rows; row++) {
    const y = row * ph;
    const [r, g, b] = (shades[row % shades.length] || base).match(/\d+/g).map(Number);
    // stagger joints so it reads as a laid floor rather than a grid
    const joint = ((row * 0.37 + rand() * 0.2) % 1) * size;
    for (const off of [0, joint]) {
      if (off > 0) {
        ctx.fillStyle = `rgb(${Math.min(255, r + 6)},${Math.min(255, g + 5)},${Math.min(255, b + 4)})`;
        ctx.fillRect(0, y, size, ph);
      }
    }
    // grain: long fibres with gentle wobble
    for (let i = 0; i < gap; i++) {
      const yy = y + 1 + rand() * (ph - 2);
      const dark = rand() > 0.35;
      ctx.strokeStyle = dark
        ? `rgba(${grain[0]},${grain[1]},${grain[2]},${0.035 + rand() * 0.1})`
        : `rgba(${grain[3]},${grain[4]},${grain[5]},${0.05 + rand() * 0.1})`;
      ctx.lineWidth = 0.5 + rand() * 1.3;
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.bezierCurveTo(
        size * 0.3, yy + rand() * 5 - 2.5,
        size * 0.65, yy + rand() * 5 - 2.5,
        size, yy + rand() * 3 - 1.5,
      );
      ctx.stroke();
    }
    // board joints
    ctx.fillStyle = `rgba(${grain[0]},${grain[1]},${grain[2]},${gapAlpha})`;
    ctx.fillRect(0, y, size, 1.4);
    ctx.fillRect(joint, y, 1.3, ph);
    if (knots) {
      for (let k = 0; k < knots; k++) {
        if (rand() > 0.32) continue;
        const kx = rand() * size;
        const ky = y + ph * (0.2 + rand() * 0.6);
        const kr = 2 + rand() * 3.5;
        const kg = ctx.createRadialGradient(kx, ky, 0, kx, ky, kr);
        kg.addColorStop(0, `rgba(${grain[0]},${grain[1]},${grain[2]},0.55)`);
        kg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = kg;
        ctx.beginPath();
        ctx.ellipse(kx, ky, kr * 1.6, kr, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

const DRAW = {
  oak: (ctx, size, rand) => {
    planks(ctx, size, rand, {
      rows: 6,
      base: '#c3ac89',
      shades: ['rgb(198,176,142)', 'rgb(187,163,128)', 'rgb(203,183,150)', 'rgb(180,157,122)'],
      grain: [116, 92, 64, 224, 208, 178],
      gap: 24,
      knots: 2,
    });
    speckle(ctx, size, 420, rand, ['#a48a64', '#dcc9a6', '#b79c76'], 1.1, 0.22);
  },
  walnut: (ctx, size, rand) => {
    planks(ctx, size, rand, {
      rows: 5,
      base: '#64452f',
      shades: ['rgb(104,72,48)', 'rgb(94,64,42)', 'rgb(112,80,55)', 'rgb(88,60,40)'],
      grain: [38, 24, 14, 154, 112, 78],
      gap: 26,
      gapAlpha: 0.6,
      knots: 1,
    });
    speckle(ctx, size, 300, rand, ['#4b3121', '#8a6142'], 1, 0.2);
  },
  carpet: (ctx, size, rand) => {
    // carpet tiles (4 x 4 per repeat) with directional pile noise
    ctx.fillStyle = '#a5a198';
    ctx.fillRect(0, 0, size, size);
    const n = 4;
    const cell = size / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const d = (rand() - 0.5) * 16;
        const vary = (i + j) % 2 === 0 ? 1 : 0;
        ctx.fillStyle = `rgb(${166 + d + vary * 3},${162 + d + vary * 3},${153 + d + vary * 2})`;
        ctx.fillRect(i * cell, j * cell, cell, cell);
        // pile direction streak
        ctx.fillStyle = (i + j) % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)';
        ctx.fillRect(i * cell, j * cell, cell, cell / 2);
      }
    }
    speckle(ctx, size, 14000, rand, ['#8d897f', '#b9b5ab', '#7c786f', '#c5c1b7', '#98948a'], 1.5, 0.32);
    // subtle tile seams
    ctx.strokeStyle = 'rgba(104,100,92,0.28)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= n; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cell, 0);
      ctx.lineTo(i * cell, size);
      ctx.moveTo(0, i * cell);
      ctx.lineTo(size, i * cell);
      ctx.stroke();
    }
  },
  concrete: (ctx, size, rand) => {
    ctx.fillStyle = '#bdb9b0';
    ctx.fillRect(0, 0, size, size);
    clouds(ctx, size, rand, ['#a6a299', '#d0ccc3', '#b2aea5', '#c6c2b9'], 30, 0.36);
    // faint trowel sweeps
    for (let i = 0; i < 14; i++) {
      ctx.strokeStyle = `rgba(255,255,255,${0.02 + rand() * 0.04})`;
      ctx.lineWidth = 6 + rand() * 14;
      ctx.beginPath();
      const y = rand() * size;
      ctx.arc(size * (0.2 + rand() * 0.6), size * (1.1 + rand() * 0.4), size * (0.5 + rand() * 0.5), Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      void y;
    }
    speckle(ctx, size, 6500, rand, ['#a09c93', '#d2cec5', '#918d85', '#c8c4bb'], 1.6, 0.3);
    for (let i = 0; i < 9; i++) {
      ctx.strokeStyle = `rgba(96,93,86,${0.08 + rand() * 0.1})`;
      ctx.lineWidth = 0.6 + rand() * 0.8;
      ctx.beginPath();
      let x = rand() * size;
      let y = rand() * size;
      ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += rand() * 46 - 23;
        y += rand() * 46 - 23;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  },
  tile: (ctx, size, rand) => {
    // large-format warm porcelain (2 x 2 per repeat -> 0.8 m tiles)
    ctx.fillStyle = '#c4bfb4';
    ctx.fillRect(0, 0, size, size);
    const n = 2;
    const cell = size / n;
    const grout = size * 0.007;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const d = Math.round((rand() - 0.5) * 12);
        ctx.fillStyle = `rgb(${227 + d},${222 + d},${211 + d})`;
        ctx.fillRect(i * cell + grout, j * cell + grout, cell - grout * 2, cell - grout * 2);
        // soft diagonal sheen
        const g = ctx.createLinearGradient(i * cell, j * cell, (i + 1) * cell, (j + 1) * cell);
        g.addColorStop(0, 'rgba(255,255,255,0.10)');
        g.addColorStop(0.55, 'rgba(255,255,255,0)');
        g.addColorStop(1, 'rgba(120,112,98,0.06)');
        ctx.fillStyle = g;
        ctx.fillRect(i * cell + grout, j * cell + grout, cell - grout * 2, cell - grout * 2);
      }
    }
    speckle(ctx, size, 2600, rand, ['#cfc9bd', '#f0ece3', '#c2bcb0'], 1.3, 0.22);
  },
  marble: (ctx, size, rand) => {
    ctx.fillStyle = '#e9e6df';
    ctx.fillRect(0, 0, size, size);
    clouds(ctx, size, rand, ['#d8d6d0', '#f7f5f1', '#cfcdc8', '#e2e0da'], 24, 0.4);
    // primary grey veins
    for (let i = 0; i < 9; i++) {
      let x = rand() * size;
      let y = -10;
      ctx.strokeStyle = `rgba(122,126,130,${0.14 + rand() * 0.2})`;
      ctx.lineWidth = 0.7 + rand() * 2.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      while (y < size + 10) {
        x += rand() * 90 - 45;
        y += 14 + rand() * 36;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // fine secondary hairline veins
    for (let i = 0; i < 22; i++) {
      let x = rand() * size;
      let y = rand() * size;
      ctx.strokeStyle = `rgba(150,150,148,${0.05 + rand() * 0.09})`;
      ctx.lineWidth = 0.5 + rand() * 0.7;
      ctx.beginPath();
      ctx.moveTo(x, y);
      const len = 4 + ((rand() * 6) | 0);
      for (let k = 0; k < len; k++) {
        x += rand() * 34 - 14;
        y += rand() * 30 - 9;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    speckle(ctx, size, 900, rand, ['#c9c6bf', '#f8f6f2'], 1, 0.2);
  },
  deck: (ctx, size, rand) => {
    planks(ctx, size, rand, {
      rows: 6,
      base: '#96754f',
      shades: ['rgb(152,120,84)', 'rgb(140,109,76)', 'rgb(160,128,91)', 'rgb(132,103,72)'],
      grain: [74, 52, 32, 196, 164, 122],
      gap: 20,
      gapAlpha: 0.7,
    });
    speckle(ctx, size, 900, rand, ['#6f5336', '#c2a074'], 1.2, 0.25);
  },
  stone: (ctx, size, rand) => {
    // honed warm limestone slabs (2 x 2 per repeat -> 1.2 m)
    ctx.fillStyle = '#b8b1a3';
    ctx.fillRect(0, 0, size, size);
    const n = 2;
    const cell = size / n;
    const joint = size * 0.006;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const d = Math.round((rand() - 0.5) * 14);
        ctx.fillStyle = `rgb(${203 + d},${196 + d},${182 + d})`;
        ctx.fillRect(i * cell + joint, j * cell + joint, cell - joint * 2, cell - joint * 2);
      }
    }
    clouds(ctx, size, rand, ['#e0d9cb', '#b3ab9c', '#cfc7b8', '#d8d1c3'], 30, 0.22);
    speckle(ctx, size, 2400, rand, ['#b1a998', '#ded7c9', '#c2baa9'], 1.4, 0.25);
  },
  facadeStone: (ctx, size, rand) => {
    // warm architectural limestone cladding
    ctx.fillStyle = '#d6ccbc';
    ctx.fillRect(0, 0, size, size);
    // subtle horizontal bedding strata
    for (let i = 0; i < 22; i++) {
      const y = rand() * size;
      const h = 3 + rand() * 22;
      ctx.fillStyle = rand() > 0.5 ? `rgba(255,252,244,${0.04 + rand() * 0.06})` : `rgba(150,138,120,${0.03 + rand() * 0.05})`;
      wrapped(ctx, size, 0, y, 0, () => {
        ctx.fillRect(0, y, size, h);
      });
    }
    clouds(ctx, size, rand, ['#e6dfd2', '#c6bca9', '#d9d0c1', '#cdc3b2'], 26, 0.3);
    speckle(ctx, size, 3600, rand, ['#bdb29f', '#e9e3d7', '#c8beac'], 1.3, 0.22);
    // faint horizontal joints (ashlar courses)
    ctx.fillStyle = 'rgba(120,110,94,0.22)';
    ctx.fillRect(0, 0, size, 1.5);
    ctx.fillRect(0, size / 2, size, 1.5);
  },
  slats: (ctx, size, rand) => {
    // ceiling / soffit timber slats running along U
    const n = 10;
    const cell = size / n;
    ctx.fillStyle = '#3a2c1f';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < n; i++) {
      const x = i * cell;
      const d = Math.round((rand() - 0.5) * 18);
      const g = ctx.createLinearGradient(x, 0, x + cell, 0);
      g.addColorStop(0, `rgb(${158 + d},${120 + d},${80 + d})`);
      g.addColorStop(0.5, `rgb(${180 + d},${142 + d},${98 + d})`);
      g.addColorStop(1, `rgb(${148 + d},${112 + d},${74 + d})`);
      ctx.fillStyle = g;
      ctx.fillRect(x + 2, 0, cell - 4, size);
      for (let k = 0; k < 5; k++) {
        ctx.strokeStyle = `rgba(80,56,34,${0.08 + rand() * 0.1})`;
        ctx.lineWidth = 0.8;
        const gx = x + 4 + rand() * (cell - 8);
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx + rand() * 6 - 3, size);
        ctx.stroke();
      }
    }
  },
  paving: (ctx, size, rand) => {
    // entrance plaza: large-format warm grey stone pavers (4 x 4 per 2.4 m repeat)
    ctx.fillStyle = '#a59f93';
    ctx.fillRect(0, 0, size, size);
    const n = 4;
    const cell = size / n;
    const joint = size * 0.0045;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const d = Math.round((rand() - 0.5) * 18);
        const warm = Math.round(rand() * 6);
        ctx.fillStyle = `rgb(${196 + d + warm},${188 + d},${172 + d - warm})`;
        ctx.fillRect(i * cell + joint, j * cell + joint, cell - joint * 2, cell - joint * 2);
      }
    }
    clouds(ctx, size, rand, ['#d8d0c0', '#aba393', '#c8c0b0', '#b8af9e'], 24, 0.2);
    speckle(ctx, size, 3200, rand, ['#a9a192', '#ded6c7', '#bcb3a3'], 1.4, 0.26);
  },
  granite: (ctx, size, rand) => {
    ctx.fillStyle = '#81807c';
    ctx.fillRect(0, 0, size, size);
    speckle(ctx, size, 16000, rand, ['#9c9b96', '#5f5e5b', '#b4b3ad', '#4d4c49', '#8b8a84'], 1.6, 0.55);
    speckle(ctx, size, 2800, rand, ['#c9c8c2'], 1.1, 0.4);
  },
  asphalt: (ctx, size, rand) => {
    ctx.fillStyle = '#45484c';
    ctx.fillRect(0, 0, size, size);
    clouds(ctx, size, rand, ['#52565a', '#3c3f43', '#4b4e52'], 22, 0.32);
    speckle(ctx, size, 22000, rand, ['#6a6d70', '#33363a', '#7b7e80', '#565a5e'], 1.5, 0.4);
    // faint aggregate polish streaks
    for (let i = 0; i < 8; i++) {
      ctx.strokeStyle = `rgba(140,146,150,${0.025 + rand() * 0.04})`;
      ctx.lineWidth = 8 + rand() * 20;
      ctx.beginPath();
      const y = rand() * size;
      ctx.moveTo(0, y);
      ctx.lineTo(size, y + rand() * 20 - 10);
      ctx.stroke();
    }
  },
  grass: (ctx, size, rand) => {
    // Muted natural lawn: fine blade texture over very gentle tonal drift.
    ctx.fillStyle = '#6f8058';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 14; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = size * (0.2 + rand() * 0.3);
      const color = ['#788a5f', '#66784f', '#7f9065', '#6b7d54'][(rand() * 4) | 0];
      const a = 0.1 + rand() * 0.1;
      wrapped(ctx, size, x, y, r, () => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = a;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 9000; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const l = 3 + rand() * 7;
      ctx.strokeStyle = rand() > 0.5
        ? `rgba(${128 + rand() * 26},${146 + rand() * 24},${100 + rand() * 20},${0.22 + rand() * 0.28})`
        : `rgba(${64 + rand() * 20},${80 + rand() * 22},${52 + rand() * 16},${0.22 + rand() * 0.28})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + rand() * 3 - 1.5, y - l);
      ctx.stroke();
    }
    // fine mowing stripes, barely-there
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.018)';
      ctx.fillRect(i * (size / 6), 0, size / 6, size);
    }
  },
  foliage: (ctx, size, rand) => {
    // Leafy canopy surface: layered dapples of natural greens with sun-lit tips
    ctx.fillStyle = '#5d7049';
    ctx.fillRect(0, 0, size, size);
    const greens = ['#4b5e3b', '#55683f', '#677b50', '#70855a', '#435637', '#7b8d60', '#5e7348'];
    for (let i = 0; i < 2600; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rx = 4 + rand() * 12;
      const ry = 2 + rand() * 5;
      ctx.fillStyle = greens[(rand() * greens.length) | 0];
      ctx.globalAlpha = 0.16 + rand() * 0.26;
      wrapped(ctx, size, x, y, rx + 2, () => {
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    // soft dark pockets between leaf clusters
    for (let i = 0; i < 160; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 14 + rand() * 30;
      wrapped(ctx, size, x, y, r, () => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(30,42,26,0.3)');
        g.addColorStop(1, 'rgba(30,42,26,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    // sunlit leaf glints
    ctx.globalAlpha = 1;
    for (let i = 0; i < 1500; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.fillStyle = rand() > 0.4 ? 'rgba(158,174,120,0.3)' : 'rgba(120,140,92,0.32)';
      ctx.beginPath();
      ctx.ellipse(x, y, 1.2 + rand() * 3, 0.8 + rand() * 1.6, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  hedge: (ctx, size, rand) => {
    // Clipped evergreen hedge: dense small leaves with soft top highlights
    ctx.fillStyle = '#4c603f';
    ctx.fillRect(0, 0, size, size);
    const greens = ['#3f5335', '#566b47', '#4a5f3d', '#61774f', '#39492f', '#6c8257'];
    for (let i = 0; i < 4200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rx = 2 + rand() * 5;
      ctx.fillStyle = greens[(rand() * greens.length) | 0];
      ctx.globalAlpha = 0.3 + rand() * 0.35;
      wrapped(ctx, size, x, y, rx + 2, () => {
        ctx.beginPath();
        ctx.ellipse(x, y, rx, rx * (0.55 + rand() * 0.3), rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = 'rgba(150,168,116,0.32)';
      ctx.fillRect(rand() * size, rand() * size, 1.5 + rand() * 2.5, 1 + rand() * 2);
    }
  },
  soil: (ctx, size, rand) => {
    ctx.fillStyle = '#55463a';
    ctx.fillRect(0, 0, size, size);
    clouds(ctx, size, rand, ['#665445', '#463a30', '#5e4d3f'], 24, 0.3);
    speckle(ctx, size, 9000, rand, ['#3b3028', '#75614f', '#8a7562', '#4a3d33'], 1.8, 0.45);
  },
  terrain: (ctx, size, rand) => {
    // Quiet sage-grey landscape around the block: only broad soft drifts so
    // the city fabric never competes with the architecture.
    ctx.fillStyle = '#b1b69f';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 40; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = size * (0.16 + rand() * 0.26);
      const color = ['#abb098', '#b8bca6', '#aeb39c', '#bbbea9', '#afb49d'][(rand() * 5) | 0];
      const a = 0.08 + rand() * 0.08;
      wrapped(ctx, size, x, y, r, () => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = a;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.globalAlpha = 1;
    speckle(ctx, size, 7000, rand, ['#a6ab95', '#bcbfaa', '#adb19c', '#b3b7a2'], 1.4, 0.1);
  },
};

export const METERS_PER_REPEAT = {
  oak: 2.4,
  walnut: 2.6,
  carpet: 2.0,
  concrete: 4,
  tile: 1.6,
  marble: 3,
  deck: 2,
  stone: 2.4,
};

const baseCache = new Map();

function baseTexture(kind) {
  if (!baseCache.has(kind)) {
    const draw = DRAW[kind] ?? DRAW.oak;
    baseCache.set(
      kind,
      canvasTex(512, (ctx, size) => draw(ctx, size, rng(kind.length * 977 + 13))),
    );
  }
  return baseCache.get(kind);
}

/** One shared texture per finish; rooms scale their UVs instead of cloning. */
export function floorTexture(kind) {
  return baseTexture(kind);
}

const siteCache = new Map();
function siteTexture(kind, seed) {
  if (!siteCache.has(kind)) {
    const draw = DRAW[kind] ?? DRAW.paving;
    siteCache.set(kind, canvasTex(1024, (ctx, size) => draw(ctx, size, rng(seed))));
  }
  return siteCache.get(kind);
}

/** Tiled exterior textures (used with per-face scaled UVs on site geometry). */
export const pavingTexture = () => siteTexture('paving', 101);
export const graniteTexture = () => siteTexture('granite', 202);
export const asphaltTexture = () => siteTexture('asphalt', 303);
export const grassTexture = () => siteTexture('grass', 404);
export const soilTexture = () => siteTexture('soil', 505);
export const terrainTexture = () => siteTexture('terrain', 606);
export const facadeStoneTexture = () => siteTexture('facadeStone', 707);
export const slatTexture = () => siteTexture('slats', 808);
export const foliageTexture = () => siteTexture('foliage', 909);
export const hedgeTexture = () => siteTexture('hedge', 1010);

/** Tile size (metres) for the exterior tiling textures. */
export const SITE_TILE = {
  paving: 2.4,
  granite: 1.2,
  asphalt: 5,
  grass: 3,
  soil: 1.6,
  terrain: 72,
  facadeStone: 2.4,
  slats: 1.2,
  foliage: 1.6,
  hedge: 1.1,
};

/**
 * Lettering decal for signage. Transparent PNG-like canvas: champagne letters
 * on a transparent background, meant to sit just in front of a dark plate.
 */
export function signTexture(
  text = 'MERIDIAN HOUSE',
  {
    sub = 'BENGALURU',
    color = '#ecd9b4',
    width = 1024,
    height = 128,
    weight = 600,
    size = 66,
    spacing = 17,
    subColor = '#c2ab84',
  } = {},
) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Manrope Variable", Manrope, "Segoe UI", sans-serif`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(text, width / 2, sub ? height * 0.42 : height / 2);
  if (sub) {
    ctx.fillStyle = subColor;
    ctx.font = `500 ${Math.round(size * 0.24)}px "IBM Plex Mono", Consolas, monospace`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(spacing * 0.8)}px`;
    ctx.fillText(sub, width / 2, height * 0.8);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = ANISO;
  return t;
}

export function groundTexture() {
  return canvasTex(1024, (ctx, size) => {
    const rand = rng(42);
    ctx.fillStyle = '#ece9e2';
    ctx.fillRect(0, 0, size, size);
    speckle(ctx, size, 12000, rand, ['#e2dfd8', '#f3f1ec', '#d9d6ce'], 1.6, 0.35);
    ctx.strokeStyle = 'rgba(180,176,166,0.16)';
    ctx.lineWidth = 1;
    const step = size / 16;
    for (let i = 0; i <= 16; i++) {
      ctx.beginPath();
      ctx.moveTo(i * step, 0);
      ctx.lineTo(i * step, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * step);
      ctx.lineTo(size, i * step);
      ctx.stroke();
    }
  });
}
