import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import Building from '../Building/Building';
import CameraRig from '../Interactions/CameraRig';
import { useExperience } from '../../store/useExperience';
import { groundTexture } from '../../lib/textures';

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
    scene.environmentIntensity = 0.25;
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
      <fog attach="fog" args={['#f0ede6', 110, 260]} />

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

      <Environment resolution={128} frames={1}>
        <color attach="background" args={['#ece8df']} />
        <Lightformer intensity={1.3} position={[0, 12, -12]} scale={[24, 12, 1]} color="#fff8ec" />
        <Lightformer intensity={0.8} position={[-14, 7, 6]} scale={[10, 8, 1]} color="#e8f2f6" />
        <Lightformer intensity={0.7} position={[16, 6, 8]} scale={[8, 6, 1]} color="#f6ede0" />
        <Lightformer intensity={0.4} position={[0, -8, 0]} rotation-x={Math.PI / 2} scale={[20, 20, 1]} color="#cfc9bd" />
      </Environment>
      <EnvironmentIntensity />

      <group position={[0, 0, 0]}>
        <Building />
      </group>

      <mesh rotation-x={-Math.PI / 2} position={[0, -0.03, 0]} receiveShadow>
        <circleGeometry args={[90, 72]} />
        <meshStandardMaterial map={groundMap} color="#6f695f" roughness={1} />
      </mesh>

      <mesh rotation-x={-Math.PI / 2} position={[0, 0.002, 0]} receiveShadow>
        <planeGeometry args={[36, 26]} />
        <meshStandardMaterial color="#8d8578" roughness={0.95} />
      </mesh>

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
