/**
 * Scroll choreography. Every section is one screenful (or more) of
 * scroll. Heights are in viewport heights; the camera and building
 * state are keyframed at the middle of each section and interpolated
 * with a smootherstep, so transitions never jump.
 */
export const SECTIONS = [
  {
    id: 'intro',
    kind: 'intro',
    floor: null,
    height: 110,
    eyebrow: 'Meridian House · 2026',
    title: 'Explore the Architecture',
    body: 'Five floors. One connected space. Explore every detail.',
    note: 'Scroll to enter the building',
    camera: { azimuth: 0.72, polar: 1.06, distance: 42, target: [0, 8.5, 0] },
  },
  {
    id: 'explode',
    kind: 'explode',
    floor: 0,
    height: 130,
    eyebrow: '01 / Assembly',
    title: 'The Whole, Decomposed',
    body: 'Five storeys lift apart along a single vertical axis while the ground floor stays in focus. Every floor keeps its exact position in plan.',
    note: 'Exploded axonometric',
    camera: { azimuth: 0.86, polar: 0.98, distance: 60, target: [0, 14, 0] },
  },
  {
    id: 'floor-0',
    kind: 'floor',
    floor: 0,
    height: 170,
    eyebrow: '00 / Ground Floor',
    title: 'Arrival & Operations',
    body: 'A cutaway of the public floor: lobby, waiting lounge, security, parking and the service spine around the lift and stair core.',
    note: 'Hover a room for its programme',
    camera: { azimuth: 0.92, polar: 0.94, distance: 31, target: [0, 0, 0] },
  },
  {
    id: 'floor-1',
    kind: 'floor',
    floor: 1,
    height: 160,
    eyebrow: '01 / First Floor',
    title: 'Work & Collaboration',
    body: 'Forty-two workstations, glass meeting rooms, manager cabins, a conference suite and a pantry, all furnished in isometric.',
    note: 'Select a room to move closer',
    camera: { azimuth: 0.72, polar: 0.96, distance: 31, target: [0, 0, 0] },
  },
  {
    id: 'floor-2',
    kind: 'floor',
    floor: 2,
    height: 185,
    eyebrow: '02 / Second Floor',
    title: 'Blueprint to Built',
    body: 'The development floor begins as a technical drawing: cyan lines, dimensions and grid references. Keep scrolling and the same geometry resolves into a furnished 3D floor.',
    note: 'Geometry, not images',
    camera: { azimuth: 0.86, polar: 0.93, distance: 31, target: [0, 0, 0] },
  },
  {
    id: 'floor-3',
    kind: 'floor',
    floor: 3,
    height: 170,
    eyebrow: '03 / Third Floor',
    title: 'Assembled in Layers',
    body: 'The social floor separated into six construction layers: structural slab, partitions, furniture, ceiling, lighting and electrical services.',
    note: 'Select a component',
    camera: { azimuth: 0.78, polar: 0.9, distance: 34, target: [0, 0, 0] },
  },
  {
    id: 'floor-4',
    kind: 'floor',
    floor: 4,
    height: 160,
    eyebrow: '04 / Fourth Floor',
    title: 'The Executive Level',
    body: 'The dollhouse: walnut floors, warm light, glass partitions and a planted terrace. Rotate the floor to look inside.',
    note: 'Drag to orbit the floor',
    camera: { azimuth: 0.95, polar: 0.92, distance: 32, target: [0, 0, 0] },
  },
  {
    id: 'final',
    kind: 'final',
    floor: null,
    height: 135,
    eyebrow: 'Complete Building',
    title: 'One Coherent Whole',
    body: 'Five floors, one structural grid, one design language. Select any floor to explore it again.',
    note: 'Select a floor',
    camera: { azimuth: 0.68, polar: 1.0, distance: 50, target: [0, 8.5, 0] },
  },
];

export const TOTAL_HEIGHT = SECTIONS.reduce((sum, s) => sum + s.height, 0);

/**
 * ScrollTrigger reports progress over (document height - viewport), so the
 * section fractions must be taken over the scrollable range, not the full
 * document height. Heights are in viewport heights, so one viewport (100)
 * is subtracted; the result is independent of the actual viewport size.
 */
export const SCROLLABLE_HEIGHT = TOTAL_HEIGHT - 100;

/** Cumulative [start, end] fractions of the scroll range for each section. */
export const SECTION_RANGES = (() => {
  let acc = 0;
  return SECTIONS.map((s) => {
    const start = acc / SCROLLABLE_HEIGHT;
    acc += s.height;
    const end = acc / SCROLLABLE_HEIGHT;
    const mid = Math.min(1, (start + end) / 2);
    return { start, end, mid };
  });
})();

/** Keyframes at each section midpoint, used by the camera rig. */
export const CAMERA_KEYS = SECTIONS.map((s, i) => ({
  p: SECTION_RANGES[i].mid,
  floor: s.floor,
  ...s.camera,
}));

/** How far each storey lifts when fully exploded, in metres. */
export const EXPLODE_SPREAD = 3.2;

/** explode amount at each keyframe */
export const EXPLODE_KEYS = SECTIONS.map((s) => {
  if (s.kind === 'intro') return 0;
  if (s.kind === 'final') return 0;
  return 1;
});
