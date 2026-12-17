import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ContactShadows, Environment } from '@react-three/drei';
import * as THREE from 'three';
import Building from '../Building/Building';
import CameraRig from '../Interactions/CameraRig';
import Site from './Site';
import { scrollState, useExperience } from '../../store/useExperience';
import { clamp, damp } from '../../lib/math';
import { rng, terrainTexture, SITE_TILE } from '../../lib/textures';
import { merge } from '../../lib/geometry';

/**
 * Distant Bengaluru-style skyline + tree belt ringing the site. Low-poly
 * silhouettes with baked vertex colours; fog turns them into layered
 * atmospheric perspective behind the building.
 */
function horizonGeometries() {
  const rand = rng(90210);
  const color = new THREE.Color();

  const blocks = [];
  const palette = ['#aeb9c0', '#b8b5ad', '#9fa9b0', '#c1b9ac', '#a8b1b6', '#b5c0c5'];
  const N = 56;
  for (let i = 0; i < N; i++) {
    const ang = (i / N) * Math.PI * 2 + (rand() - 0.5) * 0.1;
    // keep the road corridor (+z) lower and further back
    const corridor = Math.abs(Math.sin(ang) - 1) < 0.12;
    const r = (corridor ? 320 : 250) + rand() * 110;
    const w = 9 + rand() * 13;
    const d = 9 + rand() * 12;
    const tower = !corridor && rand() > 0.66;
    const h = tower ? 16 + rand() * 20 : 4 + rand() * 7;
    const g = new THREE.BoxGeometry(w, h, d, 1, 1, 1);
    g.rotateY(-ang + (rand() - 0.5) * 0.6);
    g.translate(Math.sin(ang) * r, h / 2 - 0.5, Math.cos(ang) * r);
    color.set(palette[(rand() * palette.length) | 0]);
    const pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let k = 0; k < pos.count; k++) {
      const f = 0.88 + 0.16 * clamp(pos.getY(k) / 40);
      colors[k * 3] = color.r * f;
      colors[k * 3 + 1] = color.g * f;
      colors[k * 3 + 2] = color.b * f;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    blocks.push(g);
  }

  const trees = [];
  const tcol = new THREE.Color();
  for (let i = 0; i < 150; i++) {
    const ang = (i / 150) * Math.PI * 2 + (rand() - 0.5) * 0.06;
    const r = 86 + rand() * 56;
    const s = 3.1 + rand() * 3.4;
    const g = new THREE.SphereGeometry(s, 10, 7);
    g.scale(1.25 + rand() * 0.5, 0.78 + rand() * 0.35, 1.25 + rand() * 0.5);
    g.translate(
      Math.sin(ang) * r + (rand() - 0.5) * 9,
      s * 0.62,
      Math.cos(ang) * r + (rand() - 0.5) * 9,
    );
    tcol.set(['#4f6449', '#586d51', '#485c43', '#5f7355', '#52684b'][(rand() * 5) | 0]);
    const pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let k = 0; k < pos.count; k++) {
      const f = 0.76 + 0.36 * clamp(pos.getY(k) / (s * 1.7));
      colors[k * 3] = tcol.r * f;
      colors[k * 3 + 1] = tcol.g * f;
      colors[k * 3 + 2] = tcol.b * f;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    trees.push(g);
  }

  return { city: merge(blocks), treeline: merge(trees) };
}

function Horizon() {
  const geo = useMemo(() => horizonGeometries(), []);
  useEffect(
    () => () => {
      geo.city?.dispose();
      geo.treeline?.dispose();
    },
    [geo],
  );
  return (
    <group>
      {geo.city && (
        <mesh geometry={geo.city}>
          <meshLambertMaterial vertexColors fog />
        </mesh>
      )}
      {geo.treeline && (
        <mesh geometry={geo.treeline}>
          <meshLambertMaterial vertexColors fog />
        </mesh>
      )}
    </group>
  );
}

/**
 * Ground-contact shading belongs to the complete-building views. It fades out
 * for an isolated storey (the plate is at its true elevation, so the ground
 * shadow and contact occlusion beneath other floors would be misleading).
 */
function GroundContact({ high }) {
  const groupRef = useRef();
  const matRef = useRef();
  const presence = useRef(1);
  useFrame((_, dt) => {
    const show = scrollState.isolatedFloor === null && scrollState.explode < 0.05;
    presence.current = damp(presence.current, show ? 1 : 0, 8, Math.min(dt, 0.1));
    if (matRef.current) matRef.current.opacity = 0.26 * presence.current;
    if (groupRef.current) groupRef.current.visible = presence.current > 0.03;
  });
  return (
    <group ref={groupRef}>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.004, 0]} receiveShadow>
        <planeGeometry args={[130, 130]} />
        <shadowMaterial ref={matRef} transparent opacity={0.26} color="#423c32" />
      </mesh>
      {high && (
        <ContactShadows
          position={[0, 0.02, 0]}
          scale={56}
          resolution={512}
          blur={2.6}
          far={26}
          opacity={0.34}
          color="#3a342b"
          frames={1}
        />
      )}
    </group>
  );
}

function Ready() {
  const count = useRef(0);
  const setReady = useExperience((s) => s.setReady);
  useFrame(() => {
    count.current += 1;
    if (count.current === 3) setReady(true);
  });
  return null;
}

export default function Experience() {
  const quality = useExperience((s) => s.quality);
  const high = quality === 'high';

  const terrainMap = useMemo(() => {
    const t = terrainTexture();
    const size = 760;
    t.repeat.set(size / SITE_TILE.terrain, size / SITE_TILE.terrain);
    return t;
  }, []);

  return (
    <>
      <fog attach="fog" args={['#d8e1e7', 95, 345]} />

      {/* Natural daylight rig: warm sun from the south-west, cool sky fill
          and a dynamic Image-Based Lighting environment from the sky HDRI. */}
      <hemisphereLight args={['#e9f1f7', '#8c8574', 0.36]} />
      <directionalLight
        position={[-34, 31, 28]}
        intensity={2.15}
        color="#ffeed8"
        castShadow
        shadow-mapSize={[high ? 2048 : 1024, high ? 2048 : 1024]}
        shadow-camera-left={-46}
        shadow-camera-right={46}
        shadow-camera-top={46}
        shadow-camera-bottom={-42}
        shadow-camera-near={1}
        shadow-camera-far={170}
        shadow-bias={-0.00035}
        shadow-normalBias={0.04}
      />
      <directionalLight position={[34, 20, -24]} intensity={0.3} color="#d6e5f1" />

      {/* Poly Haven "Kloofendal 48d Partly Cloudy" pure sky (CC0): renders as
          the visible sky dome and lights every PBR material. */}
      <Environment
        files="/hdri/kloofendal_48d_partly_cloudy_puresky_1k.hdr"
        background
        backgroundIntensity={0.8}
        environmentIntensity={0.56}
        resolution={256}
        frames={1}
      />

      <group position={[0, 0, 0]}>
        <Building />
      </group>

      {/* Landscape terrain disc extending to the horizon */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.05, 0]} receiveShadow>
        <circleGeometry args={[380, 64]} />
        <meshStandardMaterial map={terrainMap} color="#f2f3ec" roughness={1} metalness={0} />
      </mesh>

      <Horizon />
      <Site />
      <GroundContact high={high} />

      <CameraRig />
      <Ready />
    </>
  );
}
