import * as THREE from 'three';

/**
 * PBR material presets for the Modly-generated, geometry-only GLBs.
 *
 * Modly runs in geometry-only mode (the texture/paint pipeline needs
 * uncompiled C++ rasteriser extensions), so every mesh arrives without
 * materials.  Each catalog entry maps to one of these presets so the
 * silhouette reads as fabric, leather, brushed steel, walnut or foliage
 * instead of default grey plastic.
 *
 * Two lightweight shader extensions keep the surfaces from looking like flat
 * plastic without any texture downloads:
 *   tone  - height-based two-colour gradient (plants in pots, planter troughs)
 *   grain - object-space value-noise mottling that modulates albedo and
 *           roughness (fabric weave, wood fibre, leather, concrete pores)
 *
 * Geometry is normalised to ~1 unit by lib/assets.js, so object-space
 * coordinates are consistent across assets regardless of their real size.
 */
export const ASSET_MATERIALS = {
  fabricCharcoal: {
    color: '#2e3238', roughness: 0.94, metalness: 0, sheen: 0.7, sheenRoughness: 0.75, sheenColor: '#77808c',
    grain: { scale: [80, 80, 80], amount: 0.16, rough: 0.1 },
  },
  fabricGraphite: {
    color: '#3b3f45', roughness: 0.92, metalness: 0, sheen: 0.6, sheenRoughness: 0.8, sheenColor: '#7d858f',
    grain: { scale: [80, 80, 80], amount: 0.16, rough: 0.1 },
  },
  fabricGrey: {
    color: '#8b8c86', roughness: 0.95, metalness: 0, sheen: 0.65, sheenRoughness: 0.85, sheenColor: '#c9c8c1',
    grain: { scale: [85, 85, 85], amount: 0.15, rough: 0.1 },
  },
  fabricSand: {
    color: '#c9b99c', roughness: 0.94, metalness: 0, sheen: 0.7, sheenRoughness: 0.8, sheenColor: '#efe6d2',
    grain: { scale: [85, 85, 85], amount: 0.15, rough: 0.1 },
  },
  fabricOrange: {
    color: '#c2632b', roughness: 0.9, metalness: 0, sheen: 0.6, sheenRoughness: 0.7, sheenColor: '#f0a26b',
    grain: { scale: [80, 80, 80], amount: 0.15, rough: 0.1 },
  },
  fabricGreen: {
    color: '#6e8a4a', roughness: 0.88, metalness: 0, sheen: 0.5, sheenRoughness: 0.75, sheenColor: '#b9d192',
    grain: { scale: [80, 80, 80], amount: 0.15, rough: 0.1 },
  },
  fabricBlue: {
    color: '#5c7d99', roughness: 0.94, metalness: 0, sheen: 0.65, sheenRoughness: 0.8, sheenColor: '#aec8dc',
    grain: { scale: [80, 80, 80], amount: 0.15, rough: 0.1 },
  },
  fabricRust: {
    color: '#b4663f', roughness: 0.93, metalness: 0, sheen: 0.6, sheenRoughness: 0.78, sheenColor: '#e8ad86',
    grain: { scale: [80, 80, 80], amount: 0.15, rough: 0.1 },
  },
  metalBrass: { color: '#b08d57', roughness: 0.3, metalness: 0.92, envMapIntensity: 1.5 },
  fabricTeal: {
    color: '#4f7274', roughness: 0.93, metalness: 0, sheen: 0.6, sheenRoughness: 0.8, sheenColor: '#9fc4c2',
    grain: { scale: [80, 80, 80], amount: 0.15, rough: 0.1 },
  },
  leatherCognac: {
    color: '#8a4b25', roughness: 0.42, metalness: 0.02, clearcoat: 0.55, clearcoatRoughness: 0.32, sheen: 0.2, sheenColor: '#d79a63',
    grain: { scale: [26, 26, 26], amount: 0.12, rough: 0.12 },
  },
  leatherEspresso: {
    color: '#4d3325', roughness: 0.46, metalness: 0.02, clearcoat: 0.5, clearcoatRoughness: 0.35,
    grain: { scale: [26, 26, 26], amount: 0.12, rough: 0.12 },
  },
  metalBrushed: { color: '#b6bac0', roughness: 0.26, metalness: 0.96, envMapIntensity: 1.5, grain: { scale: [140, 14, 140], amount: 0.05, rough: 0.12 } },
  metalDark: { color: '#43464b', roughness: 0.36, metalness: 0.88, envMapIntensity: 1.3 },
  metalBlack: { color: '#1b1c1f', roughness: 0.42, metalness: 0.75, envMapIntensity: 1.1 },
  chrome: { color: '#d9dde1', roughness: 0.08, metalness: 1.0, envMapIntensity: 1.8 },
  stoneConcrete: {
    color: '#a9a59b', roughness: 0.92, metalness: 0, sheen: 0.15, sheenRoughness: 0.9, sheenColor: '#d8d4ca',
    grain: { scale: [7, 7, 7], amount: 0.2, rough: 0.12 },
  },
  woodWalnut: {
    color: '#6a452c', roughness: 0.52, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.5,
    grain: { scale: [16, 2.6, 16], amount: 0.26, rough: 0.14 },
  },
  woodOak: {
    color: '#b08556', roughness: 0.58, metalness: 0, clearcoat: 0.18, clearcoatRoughness: 0.55,
    grain: { scale: [16, 2.4, 16], amount: 0.24, rough: 0.14 },
  },
  plasticWhite: { color: '#eceae4', roughness: 0.55, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.4 },
  ceramicWhite: { color: '#f1efe9', roughness: 0.32, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.2 },
  screenDark: { color: '#14181d', roughness: 0.22, metalness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.12, emissive: '#1d3d55', emissiveIntensity: 0.35 },
  aluminium: { color: '#c3c6ca', roughness: 0.3, metalness: 0.88, envMapIntensity: 1.4 },
  wallArtCanvas: {
    color: '#d9c9ab', roughness: 0.82, metalness: 0, sheen: 0.2, sheenColor: '#f3e8d4',
    tone: { split: [0.42, 0.58], bottom: '#3c4c57', top: '#d9b48a' },
    grain: { scale: [22, 22, 22], amount: 0.18, rough: 0.1 },
  },
  wallClock: { color: '#e9e4d8', roughness: 0.4, metalness: 0.1, clearcoat: 0.4, clearcoatRoughness: 0.3 },
  blackRubber: { color: '#17181a', roughness: 0.7, metalness: 0.05 },
  glassClear: {
    color: '#cfe3e6', roughness: 0.05, metalness: 0.12, envMapIntensity: 1.6,
    transparent: true, opacity: 0.3, depthWrite: false,
    clearcoat: 1, clearcoatRoughness: 0.05, ior: 1.52, specularIntensity: 1,
  },
  plantFoliage: {
    color: '#4f7f3e', roughness: 0.78, metalness: 0, sheen: 0.35, sheenRoughness: 0.6, sheenColor: '#a6d08a',
    tone: { split: [0.2, 0.3], bottom: '#d8d3c8', top: '#4f7f3e' },
    grain: { scale: [24, 24, 24], amount: 0.22, rough: 0.12 },
  },
  plantSmall: {
    color: '#5a8a45', roughness: 0.8, metalness: 0, sheen: 0.3, sheenRoughness: 0.65, sheenColor: '#b4d99a',
    tone: { split: [0.3, 0.42], bottom: '#cfc8ba', top: '#5a8a45' },
  },
  planterGrey: {
    color: '#6f8757', roughness: 0.86, metalness: 0, sheen: 0.25, sheenRoughness: 0.8, sheenColor: '#a9c68f',
    tone: { split: [0.46, 0.58], bottom: '#9b978e', top: '#5f8a44' },
    grain: { scale: [20, 20, 20], amount: 0.2, rough: 0.1 },
  },
  ceilingLightCool: {
    color: '#f4f9ff', roughness: 0.42, metalness: 0.05, emissive: '#dcecff', emissiveIntensity: 1.3,
  },
  ceilingLightWarm: {
    color: '#fff6e6', roughness: 0.42, metalness: 0.05, emissive: '#ffe3b8', emissiveIntensity: 1.3,
  },
};

const VERTEX_NOISE = /* glsl */ `
float aHash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float aNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(aHash(i + vec3(0.0, 0.0, 0.0)), aHash(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(aHash(i + vec3(0.0, 1.0, 0.0)), aHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(aHash(i + vec3(0.0, 0.0, 1.0)), aHash(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(aHash(i + vec3(0.0, 1.0, 1.0)), aHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
    f.z);
}
`;

function applySurface(material, { tone, grain }) {
  if (!tone && !grain) return;
  const uniforms = {
    uToneBottom: { value: new THREE.Color(tone?.bottom ?? '#ffffff') },
    uToneTop: { value: new THREE.Color(tone?.top ?? '#ffffff') },
    uToneRange: { value: new THREE.Vector2(...(tone?.split ?? [0, 1])) },
    uGrainScale: { value: new THREE.Vector3(...(grain?.scale ?? [1, 1, 1])) },
    uGrainAmount: { value: grain?.amount ?? 0 },
    uGrainRough: { value: grain?.rough ?? 0 },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAssetPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAssetPos = position;');
    let frag = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>\nvarying vec3 vAssetPos;\nuniform vec3 uToneBottom;\nuniform vec3 uToneTop;\nuniform vec2 uToneRange;\nuniform vec3 uGrainScale;\nuniform float uGrainAmount;\nuniform float uGrainRough;\nfloat aGrain = 0.5;\n${VERTEX_NOISE}`,
    );
    let colorInject = '#include <color_fragment>';
    if (tone) {
      colorInject +=
        '\ndiffuseColor.rgb *= mix(uToneBottom, uToneTop, smoothstep(uToneRange.x, uToneRange.y, vAssetPos.y));';
    }
    if (grain) {
      colorInject +=
        '\naGrain = aNoise(vAssetPos * uGrainScale) * 0.62 + aNoise(vAssetPos * uGrainScale * 2.9 + 7.3) * 0.38;' +
        '\ndiffuseColor.rgb *= 1.0 + (aGrain - 0.5) * uGrainAmount * 2.0;';
    }
    frag = frag
      .replace('#include <color_fragment>', colorInject)
      .replace(
        '#include <roughnessmap_fragment>',
        grain
          ? '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (aGrain - 0.5) * uGrainRough * 2.0, 0.04, 1.0);'
          : '#include <roughnessmap_fragment>',
      );
    shader.fragmentShader = frag;
  };
  material.customProgramCacheKey = () =>
    `asset-${tone ? `${tone.bottom}|${tone.top}|${tone.split.join(',')}` : 'x'}-${grain ? `${grain.scale.join(',')}|${grain.amount}|${grain.rough}` : 'x'}`;
}

/**
 * Physical-only material features. Presets that use none of these compile the
 * cheaper MeshStandardMaterial shader instead (a real fragment-cost saving on
 * integrated GPUs and low-end devices).
 */
const PHYSICAL_KEYS = [
  'sheen',
  'sheenRoughness',
  'sheenColor',
  'clearcoat',
  'clearcoatRoughness',
  'iridescence',
  'transmission',
  'thickness',
  'specularIntensity',
  'anisotropy',
];

/**
 * Build one fresh material instance for an asset preset.
 * Materials are created per floor (not shared) because each storey fades its
 * own materials independently in BuildingFloor's fade registry.
 */
export function createAssetMaterial(presetKey, overrides = {}) {
  const preset = ASSET_MATERIALS[presetKey] || ASSET_MATERIALS.plasticWhite;
  const { tone, grain, color, ...props } = preset;
  const physical = PHYSICAL_KEYS.some((k) => props[k] !== undefined);
  const Material = physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const material = new Material({
    roughness: 0.7,
    metalness: 0,
    envMapIntensity: 1.0,
    ...props,
    // tone presets multiply the gradient in the shader, so base colour stays white
    color: tone ? '#ffffff' : color || '#ffffff',
    ...overrides,
  });
  material.name = `glb-${presetKey}`;
  applySurface(material, { tone, grain });
  return material;
}
