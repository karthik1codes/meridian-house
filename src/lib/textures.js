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

function canvasTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  draw(ctx, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function speckle(ctx, size, n, rand, colors, maxR = 1.6, alpha = 0.5) {
  for (let i = 0; i < n; i++) {
    ctx.globalAlpha = alpha * (0.4 + rand() * 0.6);
    ctx.fillStyle = colors[(rand() * colors.length) | 0];
    const r = 0.3 + rand() * maxR;
    ctx.fillRect(rand() * size, rand() * size, r, r);
  }
  ctx.globalAlpha = 1;
}

const DRAW = {
  oak: (ctx, size, rand) => {
    ctx.fillStyle = '#c9a878';
    ctx.fillRect(0, 0, size, size);
    const plank = size / 4;
    for (let row = 0; row < 4; row++) {
      const y = row * plank;
      ctx.fillStyle = `rgba(${150 + rand() * 30},${110 + rand() * 25},${70 + rand() * 20},0.35)`;
      ctx.fillRect(0, y, size, plank);
      for (let i = 0; i < 26; i++) {
        ctx.strokeStyle = `rgba(90,60,35,${0.04 + rand() * 0.09})`;
        ctx.lineWidth = 0.6 + rand() * 1.6;
        ctx.beginPath();
        const yy = y + rand() * plank;
        ctx.moveTo(0, yy);
        ctx.bezierCurveTo(size * 0.3, yy + rand() * 6 - 3, size * 0.6, yy + rand() * 6 - 3, size, yy);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(55,35,20,0.5)';
      ctx.fillRect(0, y, size, 1.2);
      const joint = rand() * size;
      ctx.fillRect(joint, y, 1.2, plank);
    }
    speckle(ctx, size, 300, rand, ['#7a5233', '#e0c7a1', '#a87c4e'], 1.2, 0.25);
  },
  walnut: (ctx, size, rand) => {
    ctx.fillStyle = '#6f4a30';
    ctx.fillRect(0, 0, size, size);
    const plank = size / 5;
    for (let row = 0; row < 5; row++) {
      const y = row * plank;
      ctx.fillStyle = `rgba(${70 + rand() * 30},${45 + rand() * 20},${28 + rand() * 14},0.5)`;
      ctx.fillRect(0, y, size, plank);
      for (let i = 0; i < 18; i++) {
        ctx.strokeStyle = `rgba(35,22,12,${0.08 + rand() * 0.12})`;
        ctx.lineWidth = 0.8 + rand() * 1.5;
        const yy = y + rand() * plank;
        ctx.beginPath();
        ctx.moveTo(0, yy);
        ctx.bezierCurveTo(size * 0.35, yy + rand() * 8 - 4, size * 0.65, yy + rand() * 8 - 4, size, yy);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(30,18,10,0.55)';
      ctx.fillRect(0, y, size, 1.4);
    }
  },
  carpet: (ctx, size, rand) => {
    ctx.fillStyle = '#a9a49a';
    ctx.fillRect(0, 0, size, size);
    speckle(ctx, size, 9000, rand, ['#8f8a80', '#c2bdb3', '#7d786f', '#b6b1a6'], 1.4, 0.35);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(120,115,105,${0.04 + rand() * 0.05})`;
      ctx.fillRect(rand() * size, rand() * size, 30 + rand() * 90, 20 + rand() * 60);
    }
  },
  concrete: (ctx, size, rand) => {
    ctx.fillStyle = '#b9b5ac';
    ctx.fillRect(0, 0, size, size);
    speckle(ctx, size, 6000, rand, ['#a29e95', '#cfcbc2', '#8f8b83', '#c4c0b7'], 2, 0.3);
    for (let i = 0; i < 22; i++) {
      ctx.strokeStyle = `rgba(100,96,88,${0.05 + rand() * 0.08})`;
      ctx.lineWidth = 0.6 + rand();
      ctx.beginPath();
      let x = rand() * size;
      let y = rand() * size;
      ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += rand() * 40 - 20;
        y += rand() * 40 - 20;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  },
  tile: (ctx, size, rand) => {
    ctx.fillStyle = '#dedbd3';
    ctx.fillRect(0, 0, size, size);
    const n = 4;
    const cell = size / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const shade = 215 + ((rand() * 16) | 0);
        ctx.fillStyle = `rgb(${shade},${shade - 2},${shade - 8})`;
        ctx.fillRect(i * cell + 2, j * cell + 2, cell - 4, cell - 4);
      }
    }
    ctx.strokeStyle = 'rgba(150,146,138,0.8)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= n; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cell, 0);
      ctx.lineTo(i * cell, size);
      ctx.moveTo(0, i * cell);
      ctx.lineTo(size, i * cell);
      ctx.stroke();
    }
  },
  marble: (ctx, size, rand) => {
    ctx.fillStyle = '#e9e7e1';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 9; i++) {
      ctx.strokeStyle = `rgba(150,148,142,${0.12 + rand() * 0.18})`;
      ctx.lineWidth = 0.6 + rand() * 1.6;
      ctx.beginPath();
      let x = rand() * size;
      let y = 0;
      ctx.moveTo(x, y);
      while (y < size) {
        x += rand() * 60 - 30;
        y += 20 + rand() * 40;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    speckle(ctx, size, 800, rand, ['#c9c6bf', '#f6f4ef'], 1, 0.2);
  },
  deck: (ctx, size, rand) => {
    ctx.fillStyle = '#9d7a54';
    ctx.fillRect(0, 0, size, size);
    const plank = size / 6;
    for (let row = 0; row < 6; row++) {
      const y = row * plank;
      ctx.fillStyle = `rgba(${120 + rand() * 35},${88 + rand() * 25},${55 + rand() * 20},0.5)`;
      ctx.fillRect(0, y, size, plank);
      ctx.fillStyle = 'rgba(40,26,14,0.7)';
      ctx.fillRect(0, y, size, 2);
    }
    speckle(ctx, size, 1200, rand, ['#6f5336', '#c2a074'], 1.4, 0.3);
  },
  stone: (ctx, size, rand) => {
    ctx.fillStyle = '#c6c2b8';
    ctx.fillRect(0, 0, size, size);
    const n = 2;
    const cell = size / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        ctx.fillStyle = `rgba(${190 + rand() * 20},${187 + rand() * 18},${178 + rand() * 16},1)`;
        ctx.fillRect(i * cell + 2, j * cell + 2, cell - 4, cell - 4);
      }
    }
    ctx.strokeStyle = 'rgba(130,126,118,0.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= n; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cell, 0);
      ctx.lineTo(i * cell, size);
      ctx.moveTo(0, i * cell);
      ctx.lineTo(size, i * cell);
      ctx.stroke();
    }
    speckle(ctx, size, 1600, rand, ['#a9a59b', '#dcd8ce'], 1.2, 0.25);
  },
};

export const METERS_PER_REPEAT = {
  oak: 2.4,
  walnut: 2.6,
  carpet: 2.2,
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
    baseCache.set(kind, canvasTex(512, (ctx, size) => draw(ctx, size, rng(kind.length * 977 + 13))));
  }
  return baseCache.get(kind);
}

/** One shared texture per finish; rooms scale their UVs instead of cloning. */
export function floorTexture(kind) {
  return baseTexture(kind);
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
