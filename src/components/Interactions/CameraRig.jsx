import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { BUILDING } from '../../config/buildingConfig';
import { CAMERA_KEYS, EXPLODE_SPREAD, SECTIONS } from '../../config/experienceConfig';
import { scrollState, useExperience } from '../../store/useExperience';
import { clamp, damp, lerp, smoothstep, smootherstep } from '../../lib/math';

function keyTarget(k) {
  if (k.floor != null) {
    // Isolated floors sit at their true elevation (no exploded lift).
    return [k.target[0] ?? 0, k.floor * BUILDING.floorHeight + 1.55, k.target[2] ?? 0];
  }
  return k.target;
}

function sampleCamera(p) {
  const keys = CAMERA_KEYS;
  let i = 0;
  while (i < keys.length - 1 && p > keys[i + 1].p) i++;
  const a = keys[i];
  const b = keys[Math.min(i + 1, keys.length - 1)];
  const t = a === b ? 0 : smootherstep(a.p, b.p, p);
  const ta = keyTarget(a);
  const tb = keyTarget(b);
  return {
    azimuth: lerp(a.azimuth, b.azimuth, t),
    polar: lerp(a.polar, b.polar, t),
    distance: lerp(a.distance, b.distance, t),
    target: [lerp(ta[0], tb[0], t), lerp(ta[1], tb[1], t), lerp(ta[2], tb[2], t)],
  };
}

export default function CameraRig() {
  const { camera, size } = useThree();
  const controls = useRef();
  const target = useRef(new THREE.Vector3(0, 8.5, 0));
  const desiredPos = useRef(new THREE.Vector3(40, 35, 40));
  const desiredTarget = useRef(new THREE.Vector3());
  const userMoved = useRef(false);
  const drift = useRef(0);
  const orbitRadius = useRef(34);

  const selectedRoom = useExperience((s) => s.selectedRoom);
  const orbitMode = useExperience((s) => s.orbitMode);
  const activeFloor = useExperience((s) => s.activeFloor);
  const inspection = !!selectedRoom || orbitMode;

  useEffect(() => {
    camera.fov = size.width < size.height ? 52 : 38;
    camera.near = 0.4;
    camera.far = 400;
    camera.updateProjectionMatrix();
  }, [camera, size]);

  useEffect(() => {
    const c = controls.current;
    if (!c) return undefined;
    const start = () => {
      userMoved.current = true;
    };
    c.addEventListener('start', start);
    return () => c.removeEventListener('start', start);
  }, [inspection]);

  useEffect(() => {
    // entering a new inspection: fly there, then hand the camera to the controls
    userMoved.current = false;
    if (controls.current) controls.current.enabled = false;
  }, [selectedRoom?.id, orbitMode]);

  useFrame((state, dt) => {
    const c = controls.current;
    const clampedDt = Math.min(dt, 0.1);
    // Portrait viewports need a longer lens distance to fit a 30 m wide floor
    // plate across the narrow axis; the exploded stack is tall, not wide, so it
    // uses a gentler factor.
    const aspect = size.width / Math.max(1, size.height);
    const kind = SECTIONS[scrollState.section]?.kind;
    const fit =
      aspect >= 1.25
        ? 1
        : kind === 'floor'
          ? clamp(1.4 / aspect, 1, 3.05)
          : kind === 'explode'
            ? clamp(1.25 / aspect, 1, 1.48)
            : clamp(0.92 / aspect, 1, 1.96);
    const reduce = scrollState.reducedMotion;

    if (inspection) {
      if (controls.current && userMoved.current) {
        target.current.copy(controls.current.target);
        return;
      }
      const room = selectedRoom;
      if (room) {
        const isolated = scrollState.isolatedFloor !== null;
        const floorY =
          room.floorId * BUILDING.floorHeight +
          (isolated ? 0 : scrollState.explode * room.floorId * EXPLODE_SPREAD);
        desiredTarget.current.set(room.x + room.w / 2, floorY + 1.05, room.z + room.d / 2);
        const dist = clamp(Math.max(room.w, room.d) * 1.45 + 4.2, 7, 14);
        const az =
          Math.abs(desiredTarget.current.x) + Math.abs(desiredTarget.current.z) > 0.5
            ? Math.atan2(desiredTarget.current.x, desiredTarget.current.z)
            : 0.8;
        const polar = 1.0;
        desiredPos.current.set(
          desiredTarget.current.x + dist * Math.sin(polar) * Math.sin(az),
          desiredTarget.current.y + dist * Math.cos(polar),
          desiredTarget.current.z + dist * Math.sin(polar) * Math.cos(az),
        );
      } else {
        const id = scrollState.isolatedFloor ?? activeFloor ?? 0;
        const isolated = scrollState.isolatedFloor !== null;
        const lift = isolated ? 0 : scrollState.explode * id * EXPLODE_SPREAD;
        desiredTarget.current.set(0, id * BUILDING.floorHeight + lift + 1.55, 0.2);
        desiredPos.current.copy(camera.position);
      }
      camera.position.x = damp(camera.position.x, desiredPos.current.x, 4, clampedDt);
      camera.position.y = damp(camera.position.y, desiredPos.current.y, 4, clampedDt);
      camera.position.z = damp(camera.position.z, desiredPos.current.z, 4, clampedDt);
      target.current.x = damp(target.current.x, desiredTarget.current.x, 5, clampedDt);
      target.current.y = damp(target.current.y, desiredTarget.current.y, 5, clampedDt);
      target.current.z = damp(target.current.z, desiredTarget.current.z, 5, clampedDt);
      camera.lookAt(target.current);
      if (c) {
        c.target.copy(target.current);
        const settled =
          camera.position.distanceTo(desiredPos.current) < 0.4 &&
          target.current.distanceTo(desiredTarget.current) < 0.25;
        if (settled) c.enabled = true;
      }
      return;
    }

    if (c) c.enabled = false;

    const params = sampleCamera(scrollState.p);

    const introWeight =
      1 - smoothstep(0.02, 0.12, scrollState.p);
    if (!reduce && introWeight > 0.01) drift.current += clampedDt * 0.05;
    const azimuth = params.azimuth + drift.current * introWeight;
    const dist = params.distance * fit;

    desiredTarget.current.set(...params.target);
    desiredPos.current.set(
      desiredTarget.current.x + dist * Math.sin(params.polar) * Math.sin(azimuth),
      desiredTarget.current.y + dist * Math.cos(params.polar),
      desiredTarget.current.z + dist * Math.sin(params.polar) * Math.cos(azimuth),
    );

    const lambda = reduce ? 14 : 4.2;
    camera.position.x = damp(camera.position.x, desiredPos.current.x, lambda, clampedDt);
    camera.position.y = damp(camera.position.y, desiredPos.current.y, lambda, clampedDt);
    camera.position.z = damp(camera.position.z, desiredPos.current.z, lambda, clampedDt);
    target.current.x = damp(target.current.x, desiredTarget.current.x, lambda + 1, clampedDt);
    target.current.y = damp(target.current.y, desiredTarget.current.y, lambda + 1, clampedDt);
    target.current.z = damp(target.current.z, desiredTarget.current.z, lambda + 1, clampedDt);
    camera.lookAt(target.current);
    if (c) c.target.copy(target.current);
    orbitRadius.current = camera.position.distanceTo(target.current);
  });

  return inspection ? (
    <OrbitControls
      ref={controls}
      makeDefault
      enablePan={false}
      enableZoom
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.55}
      zoomSpeed={0.7}
      minDistance={selectedRoom ? 3.5 : 12}
      maxDistance={selectedRoom ? 26 : 130}
      minPolarAngle={0.32}
      maxPolarAngle={Math.PI / 2 - 0.05}
    />
  ) : null;
}
