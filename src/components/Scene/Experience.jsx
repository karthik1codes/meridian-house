import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment } from '@react-three/drei';
import * as THREE from 'three';
import Building from '../Building/Building';
import CameraRig from '../Interactions/CameraRig';
import Site from './Site';
import { useExperience } from '../../store/useExperience';
import { groundTexture } from '../../lib/textures';

/**
 * Large gradient dome behind the scene: warm haze at the horizon fading to a
 * soft cool zenith, so the building reads against a believable sky instead of
 * the flat page background. One draw call, no texture, fog disabled.
 */
function Sky() {
  const geo = useMemo(() => {
    const g = new THREE.SphereGeometry(190, 32, 16);
    const pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const zenith = new THREE.Color('#b7c9d6');
    const horizon = new THREE.Color('#efe9dd');
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 190;
      const t = THREE.MathUtils.smoothstep(Math.max(0, y), 0, 0.55);
      c.copy(horizon).lerp(zenith, t);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} renderOrder={-1}>
      <meshBasicMaterial vertexColors side={THREE.BackSide} fog={false} depthWrite={false} />
    </mesh>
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

function EnvironmentIntensity() {
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    scene.environmentIntensity = 0.5;
    return () => {
      scene.environmentIntensity = 1;
    };
  }, [scene]);
  return null;
}

export default function Experience() {
  const quality = useExperience((s) => s.quality);
  const high = quality === 'high';
  const groundMap = useMemo(() => {
    const t = groundTexture();
    t.repeat.set(10, 10);
    return t;
  }, []);

  return (
    <>
      <fog attach="fog" args={['#eae4d8', 110, 260]} />
      <Sky />

      <hemisphereLight args={['#fdfaf3', '#a9a294', 0.12]} />
      <ambientLight intensity={0.03} />
      <directionalLight
        position={[-38, 34, 26]}
        intensity={2.4}
        color="#fff1dc"
        castShadow
        shadow-mapSize={[high ? 2048 : 1024, high ? 2048 : 1024]}
        shadow-camera-left={-48}
        shadow-camera-right={48}
        shadow-camera-top={52}
        shadow-camera-bottom={-34}
        shadow-camera-near={1}
        shadow-camera-far={180}
        shadow-bias={-0.0004}
        shadow-normalBias={0.035}
      />
      <directionalLight position={[30, 22, -24]} intensity={0.28} color="#dbe8ef" />

      {/* Poly Haven studio_small_08 (CC0) HDR environment: soft studio reflections
          and image-based fill for the PBR furniture materials. */}
      <Environment files="/hdri/studio_small_08_1k.hdr" background={false} resolution={256} frames={1} />
      <EnvironmentIntensity />

      <group position={[0, 0, 0]}>
        <Building />
      </group>

      <mesh rotation-x={-Math.PI / 2} position={[0, -0.03, 0]} receiveShadow>
        <circleGeometry args={[90, 72]} />
        <meshStandardMaterial map={groundMap} color="#6f695f" roughness={1} />
      </mesh>

      <Site />

      <mesh rotation-x={-Math.PI / 2} position={[0, -0.005, 0]} receiveShadow>
        <planeGeometry args={[120, 120]} />
        <shadowMaterial transparent opacity={0.22} color="#4b4438" />
      </mesh>

      {high && (
        <ContactShadows
          position={[0, 0.01, 0]}
          scale={52}
          resolution={512}
          blur={2.6}
          far={28}
          opacity={0.38}
          color="#3f3930"
          frames={1}
        />
      )}

      <CameraRig />
      <Ready />
    </>
  );
}
