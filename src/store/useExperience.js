import { create } from 'zustand';

/**
 * Mutable per-frame scroll state. Kept outside React so that 60 fps
 * updates never re-render the tree; only the discrete values below
 * (active section, floor, selection) live in the zustand store.
 */
export const scrollState = {
  p: 0,
  section: 0,
  local: 0,
  explode: 0,
  focusAmount: 0,
  focusFloor: null,
  reducedMotion: false,
  clock: 0,
};

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

scrollState.reducedMotion = !!prefersReducedMotion();

export const useExperience = create((set, get) => ({
  activeSection: 0,
  activeFloor: null,
  hoveredRoom: null,
  selectedRoom: null,
  orbitMode: false,
  pickedFloor: null,
  ready: false,
  quality: 'high',

  setActiveSection: (index, floor = null) =>
    set((s) =>
      s.activeSection === index && s.activeFloor === floor
        ? s
        : { activeSection: index, activeFloor: floor },
    ),
  setHoveredRoom: (room) => {
    if (get().hoveredRoom?.id === room?.id) return;
    set({ hoveredRoom: room });
  },
  setSelectedRoom: (room) =>
    set({ selectedRoom: room, orbitMode: room ? true : get().orbitMode }),
  clearSelectedRoom: () => set({ selectedRoom: null, orbitMode: false }),
  setOrbitMode: (on) => set({ orbitMode: on }),
  setPickedFloor: (id) => set({ pickedFloor: id }),
  setReady: (ready) => set({ ready }),
  setQuality: (quality) => set({ quality }),
  clearInspection: () =>
    set((s) =>
      s.selectedRoom || s.orbitMode || s.pickedFloor
        ? { selectedRoom: null, orbitMode: false, pickedFloor: null }
        : s,
    ),
}));
