import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { groupPrimitives, MATERIAL_LIB } from '../../lib/furniture';
import { GEOS } from '../../lib/sharedGeometries';

function InstancedGroup({ group, material }) {
  const ref = useRef();
  const count = group.items.length;
  const geo = GEOS[group.geo];

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const v = new THREE.Vector3();
    const s = new THREE.Vector3();
    group.items.forEach((it, i) => {
      q.setFromEuler(e.set(it.e[0], it.e[1], it.e[2]));
      m.compose(v.set(it.p[0], it.p[1], it.p[2]), q, s.set(it.s[0], it.s[1], it.s[2]));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [group]);

  return (
    <instancedMesh
      ref={ref}
      args={[geo, material, count]}
      castShadow={group.layer === 'furniture'}
      receiveShadow={group.layer === 'furniture'}
    />
  );
}

/**
 * Renders furniture + light primitives as instanced meshes, split into
 * layer groups so the exploded view can lift each layer independently.
 */
export default function Furniture({ prims, layerRefs, furnitureChildren, lightsChildren }) {
  const groups = useMemo(() => groupPrimitives(prims), [prims]);
  const materials = useMemo(() => {
    const out = {};
    for (const [key, props] of Object.entries(MATERIAL_LIB)) {
      out[key] = new THREE.MeshStandardMaterial({ ...props });
      out[key].name = `furniture-${key}`;
    }
    return out;
  }, []);

  useEffect(
    () => () => {
      Object.values(materials).forEach((m) => m.dispose());
    },
    [materials],
  );

  const byLayer = useMemo(() => {
    const out = { furniture: [], light: [] };
    for (const g of groups) (g.layer === 'furniture' ? out.furniture : out.light).push(g);
    return out;
  }, [groups]);

  const render = (list) =>
    list.map((g) => (
      <InstancedGroup key={`${g.mat}|${g.geo}`} group={g} material={materials[g.mat]} />
    ));

  return (
    <>
      <group ref={layerRefs?.furniture} name="furniture">
        {render(byLayer.furniture)}
        {furnitureChildren}
      </group>
      <group ref={layerRefs?.lights} name="lights">
        {render(byLayer.light)}
        {lightsChildren}
      </group>
    </>
  );
}
