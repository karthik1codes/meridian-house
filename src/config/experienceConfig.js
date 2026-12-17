/**
 * Scroll choreography. Every section is one screenful (or more) of
 * scroll. Heights are in viewport heights; the camera and building
 * state are keyframed at the middle of each section and interpolated
 * with a smootherstep, so transitions never jump.
 *
 * Three viewing modes map onto the scroll sections:
 *   A  Full building      intro, final
 *   B  Isolated floor     floor-0 .. floor-4  (hard-visibility isolation)
 *   C  Exploded view      explode             (five storeys lifted apart)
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
    camera: { azimuth: 0.66, polar: 1.2, distance: 50, target: [0, 7.2, 0] },
  },
  {
    id: 'explode',
    kind: 'explode',
    floor: null,
    height: 130,
    eyebrow: '01 / Exploded Assembly',
    title: 'The Whole, Decomposed',
    body: 'Five storeys lift apart along a single vertical axis while every floor keeps its exact position in plan. Select a level to inspect it on its own.',
    note: 'Exploded axonometric · select a level to isolate it',
    camera: { azimuth: 0.82, polar: 0.96, distance: 66, target: [0, 13.5, 0] },
  },
  {
    id: 'floor-0',
    kind: 'floor',
    floor: 0,
    height: 170,
    eyebrow: '00 / Ground Floor',
    title: 'Arrival & Operations',
    body: 'Isolated at its true elevation: the public floor with lobby, waiting lounge, security, parking and the service spine around the lift and stair core. Every other storey is hidden.',
    note: 'Hover a room for its programme · click to inspect',
    camera: { azimuth: 0.86, polar: 0.93, distance: 38, target: [0, 0, 0.2] },
  },
  {
    id: 'floor-1',
    kind: 'floor',
    floor: 1,
    height: 160,
    eyebrow: '01 / First Floor',
    title: 'Work & Collaboration',
    body: 'Forty-two workstations, glass meeting rooms, manager cabins, a conference suite and a pantry — shown alone, with the storeys above and below removed from the render.',
    note: 'Select a room to move closer',
    camera: { azimuth: 0.82, polar: 0.93, distance: 38, target: [0, 0, 0.2] },
  },
  {
    id: 'floor-2',
    kind: 'floor',
    floor: 2,
    height: 185,
    eyebrow: '02 / Second Floor',
    title: 'Blueprint to Built',
    body: 'The development floor begins as a technical drawing — cyan lines, dimensions and grid references — and resolves into the same geometry fully furnished. Only this level is visible.',
    note: 'Geometry, not images',
    camera: { azimuth: 0.88, polar: 0.93, distance: 38, target: [0, 0, 0.2] },
  },
  {
    id: 'floor-3',
    kind: 'floor',
    floor: 3,
    height: 170,
    eyebrow: '03 / Third Floor',
    title: 'The Social Floor',
    body: 'Cafeteria seating, lounges and recreation, shown alone at true elevation. Switch on Stack 04 layers in the Exploded view to fan this storey out into its six construction layers: slab, partitions, furniture, ceiling, lighting and services.',
    note: 'Drag to orbit · Stack 04 layers in Exploded view',
    camera: { azimuth: 0.8, polar: 0.93, distance: 38, target: [0, 0, 0.2] },
  },
  {
    id: 'floor-4',
    kind: 'floor',
    floor: 4,
    height: 160,
    eyebrow: '04 / Fourth Floor',
    title: 'The Executive Level',
    body: 'Walnut floors, warm light, glass partitions and a planted terrace open to the sky. The top storey is shown on its own — drag to orbit, zoom in, or switch on the plan cut.',
    note: 'Drag to orbit the floor',
    camera: { azimuth: 0.86, polar: 0.93, distance: 38, target: [0, 0, 0.2] },
  },
  {
    id: 'final',
    kind: 'final',
    floor: null,
    height: 135,
    eyebrow: 'Complete Building',
    title: 'One Coherent Whole',
    body: 'Five floors, one structural grid, one design language. Select any floor — on the model or in the list — to isolate it again.',
    note: 'Select a floor',
    camera: { azimuth: -0.52, polar: 1.14, distance: 52, target: [0, 7.2, 0] },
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

/**
 * Explode amount keyed at section midpoints:
 *   intro 0 → explode section 1 → floor sections 0 → final 0.
 * Floor sections must stay at 0 so that an isolated floor always sits at its
 * true architectural elevation; only the exploded mode lifts the storeys.
 */
export const EXPLODE_KEYS = SECTIONS.map((s, i) => ({
  p: SECTION_RANGES[i].mid,
  value: s.kind === 'explode' ? 1 : 0,
}));

/** Section index by id (used by the mode switcher and scroll helpers). */
export const sectionIndex = (id) => SECTIONS.findIndex((s) => s.id === id);
