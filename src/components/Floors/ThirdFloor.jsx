import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import BuildingFloor from '../Building/BuildingFloor';
import { FLOORS, FOURTH_FLOOR_LAYERS } from '../../config/buildingConfig';
import { scrollState, useExperience } from '../../store/useExperience';
import { damp, smoothstep } from '../../lib/math';

/**
 * Fourth storey of the building (index 3). In the isolated-floor mode it
 * behaves exactly like every other storey (open plate, ceiling hidden), so
 * Mode B never shows the layer assembly. Only when the visitor explicitly
 * switches on `Stack 04 layers` in the exploded view (`activeSection === 1`)
 * does it fan out into a vertical assembly of slab / walls / furniture /
 * ceiling / lighting / services. The layer names, isolation state and reset
 * live in the toolbar's layer panel (ViewModes).
 */
export default function ThirdFloor() {
  const floor = FLOORS[3];
  const layerRefs = {
    slab: useRef(),
    walls: useRef(),
    furniture: useRef(),
    lights: useRef(),
    ceiling: useRef(),
    utilities: useRef(),
  };
  const amount = useRef(0);
  const activeSection = useExperience((s) => s.activeSection);
  // The layer assembly belongs to the exploded view only, and only when the
  // visitor asks for it from the toolbar — otherwise the fourth storey stays
  // a normal open plate in both Mode B and the default exploded stack.
  const stackLayers = useExperience((s) => s.layerStack) && activeSection === 1;
  const isolated = useExperience((s) => s.layerIsolate);
  const setLayerIsolate = useExperience((s) => s.setLayerIsolate);

  useFrame((_, dt) => {
    // The exploded section sits at scroll local = 0.5, so the fan has to be
    // fully open by then (it was tuned for a ramp centred on 0.5 and only
    // reached ~50%, which left the storeys bunched together).
    const target = stackLayers ? smoothstep(0.14, 0.5, scrollState.local) : 0;
    amount.current = damp(amount.current, target, 4.5, Math.min(dt, 0.1));
    for (const layer of FOURTH_FLOOR_LAYERS) {
      const ref = layerRefs[layer.key];
      if (ref.current) ref.current.position.y = amount.current * layer.offset;
    }
  });

  useEffect(() => {
    if (!stackLayers) setLayerIsolate(null);
  }, [stackLayers, setLayerIsolate]);

  useEffect(() => {
    for (const layer of FOURTH_FLOOR_LAYERS) {
      const ref = layerRefs[layer.key];
      if (!ref.current) continue;
      if (!stackLayers) ref.current.visible = true;
      else ref.current.visible = isolated === null || isolated === layer.key || layer.key === 'slab';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isolated, stackLayers]);

  return <BuildingFloor floor={floor} layerRefs={layerRefs} stackLayers={stackLayers} />;
}
