import { Suspense, useEffect, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import Experience from './components/Scene/Experience';
import Sections from './components/UI/Sections';
import Header from './components/UI/Header';
import FloorNavigation from './components/Interactions/FloorNavigation';
import ViewModes from './components/Interactions/ViewModes';
import FloorInformation from './components/UI/FloorInformation';
import RoomInformation from './components/UI/RoomInformation';
import ScrollIndicator from './components/UI/ScrollIndicator';
import Loader from './components/UI/Loader';
import Fallback from './components/UI/Fallback';
import { useScrollTimeline } from './hooks/useScrollTimeline';
import { useExperience } from './store/useExperience';
import { scrollToFloor } from './lib/scrollTo';
import './App.css';

function webglAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export default function App() {
  useScrollTimeline(true);
  const quality = useExperience((s) => s.quality);
  const ready = useExperience((s) => s.ready);
  const setQuality = useExperience((s) => s.setQuality);
  const webgl = useMemo(() => webglAvailable(), []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('quality');
    if (q) setQuality(q);
    else if ((navigator.hardwareConcurrency ?? 8) <= 4) setQuality('fast');

    const floor = params.get('floor');
    if (floor !== null && floor !== undefined) {
      const id = Number(floor);
      const timer = setTimeout(() => scrollToFloor(id, 'auto'), 450);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [setQuality]);

  useEffect(() => {
    window.__ready = ready;
  }, [ready]);

  return (
    <div className="app">
      <div className="canvas-wrap">
        {webgl ? (
          <Canvas
            shadows="percentage"
            dpr={[1, quality === 'high' ? 2 : 1.5]}
            camera={{ position: [42, 34, 42], fov: 38, near: 0.4, far: 600 }}
            gl={{
              antialias: true,
              alpha: true,
              powerPreference: 'high-performance',
              localClippingEnabled: true,
            }}
            onCreated={({ gl, scene, camera }) => {
              gl.setClearColor(0x000000, 0);
              gl.toneMapping = THREE.ACESFilmicToneMapping;
              gl.toneMappingExposure = 0.9;
              gl.shadowMap.type = THREE.PCFShadowMap;
              window.__app = { renderer: gl, scene, camera };
            }}
          >
            <Suspense fallback={null}>
              <Experience />
            </Suspense>
          </Canvas>
        ) : (
          <Fallback />
        )}
      </div>

      <div className="vignette" aria-hidden />

      <Header />
      <ViewModes />
      <Sections />
      <FloorNavigation />
      <FloorInformation />
      <RoomInformation />
      <ScrollIndicator />
      <Loader />
    </div>
  );
}
