/**
 * MERIDIAN HOUSE - five storey commercial building
 * ------------------------------------------------------------------
 * Everything the 3D building is made of is described here. Room
 * positions use one shared coordinate system, in metres:
 *
 *   x: -15 .. 15   (east / west)
 *   z: -10 .. 10   (north / south)   z = +10 is the entrance side
 *   y: 0 is the ground, each storey is 3.6 m
 *
 * Adding, moving or resizing a room never requires touching the
 * Three.js implementation.
 */

export const BUILDING = {
  width: 30,
  depth: 20,
  floors: 5,
  floorHeight: 3.6,
  slab: 0.3,
  wallHeight: 2.9,
  wallThickness: 0.12,
  glassThickness: 0.05,
  parapet: 1.1,
  bounds: { minX: -15, maxX: 15, minZ: -10, maxZ: 10 },
  grid: { x: 6, z: 5 }, // structural bays in metres
  core: {
    elevator: { x: -1.7, z: -0.8, w: 3.4, d: 2.6 },
    stair: { x: 2.2, z: -1.2, w: 3.4, d: 3.6 },
  },
};

const DEFAULT_ENCLOSURE = {
  lobby: 'open',
  lounge: 'open',
  waiting: 'open',
  openOffice: 'open',
  devWorkspace: 'open',
  cafeteria: 'open',
  recreation: 'open',
  seating: 'open',
  parking: 'open',
  terrace: 'open',
  discussion: 'open',
  corridor: 'open',
  elevator: 'solid',
  stair: 'solid',
  restroom: 'solid',
  security: 'solid',
  server: 'solid',
  utility: 'solid',
  plant: 'solid',
  kitchen: 'solid',
  meeting: 'glass',
  conference: 'glass',
  manager: 'glass',
  executive: 'glass',
  training: 'glass',
  focus: 'glass',
  pantry: 'glass',
  boardroom: 'glass',
};

const FLOOR_FINISH = {
  lobby: 'marble',
  waiting: 'oak',
  lounge: 'oak',
  security: 'carpet',
  restroom: 'tile',
  parking: 'concrete',
  utility: 'concrete',
  plant: 'concrete',
  openOffice: 'carpet',
  devWorkspace: 'carpet',
  meeting: 'carpet',
  conference: 'carpet',
  manager: 'oak',
  executive: 'walnut',
  training: 'carpet',
  focus: 'carpet',
  pantry: 'tile',
  cafeteria: 'oak',
  kitchen: 'tile',
  recreation: 'oak',
  seating: 'oak',
  terrace: 'deck',
  boardroom: 'carpet',
  corridor: 'stone',
};

function room(id, name, kind, x0, z0, x1, z1, extra = {}) {
  const x = Math.min(x0, x1);
  const z = Math.min(z0, z1);
  const w = Math.abs(x1 - x0);
  const d = Math.abs(z1 - z0);
  return {
    id,
    name,
    kind,
    x: +x.toFixed(2),
    z: +z.toFixed(2),
    w: +w.toFixed(2),
    d: +d.toFixed(2),
    area: +(w * d).toFixed(1),
    purpose: extra.purpose ?? '',
    enclosure: extra.enclosure ?? DEFAULT_ENCLOSURE[kind] ?? 'solid',
    finish: extra.finish ?? FLOOR_FINISH[kind] ?? 'oak',
    doors: extra.doors ?? null,
    wallHeight: extra.wallHeight ?? null,
    furniture: extra.furniture ?? null,
    label: extra.label ?? null,
    tone: extra.tone ?? null,
  };
}

export const FLOORS = [
  {
    id: 0,
    name: 'Ground Floor',
    short: 'Ground',
    code: '00',
    style: 'cutaway',
    styleLabel: 'Architectural cutaway',
    title: 'Arrival & Operations',
    description:
      'A double-height lobby anchors the building. Reception, waiting, security, parking and the service spine all meet here, with the stair and lift core pushing daylight deep into the plan.',
    accent: '#b4593a',
    rooms: [
      room('g-lobby', 'Reception & Lobby', 'lobby', -5, 3, 5, 9.7, {
        purpose: 'Arrival, reception and information point',
      }),
      room('g-waiting', 'Waiting Lounge', 'waiting', -13, 4.2, -5.3, 9.7, {
        purpose: 'Client seating and informal meetings',
      }),
      room('g-security', 'Security Office', 'security', 5.3, 5.6, 10.4, 9.7, {
        purpose: 'Access control, CCTV and visitor management',
      }),
      room('g-wc', 'Restrooms', 'restroom', 10.6, 5.6, 14.7, 9.7, {
        purpose: 'Public restrooms and accessible WC',
      }),
      room('g-lift', 'Lift Core', 'elevator', -1.7, -0.8, 1.7, 1.8, {
        purpose: 'Two passenger lifts serving all five floors',
      }),
      room('g-stair', 'Main Staircase', 'stair', 2.2, -1.2, 5.6, 2.4, {
        purpose: 'Feature stair and primary escape route',
      }),
      room('g-parking', 'Parking', 'parking', -14.7, -9.7, -0.6, -2.4, {
        purpose: 'Six staff bays, two accessible bays',
      }),
      room('g-loading', 'Loading Bay', 'utility', 0.2, -9.7, 5.8, -3.2, {
        purpose: 'Deliveries, storage and goods lift',
      }),
      room('g-plant', 'Plant Room', 'utility', 6.2, -9.7, 14.7, -3.4, {
        purpose: 'Mechanical, electrical and water services',
      }),
    ],
  },
  {
    id: 1,
    name: 'First Floor',
    short: 'First',
    code: '01',
    style: 'isometric',
    styleLabel: 'Furnished isometric',
    title: 'Work & Collaboration',
    description:
      'An open floorplate of workstations ringed by glass meeting rooms, two manager cabins, a conference suite and a pantry. Every desk is placed from the same structural grid as the floors above.',
    accent: '#3f6f6a',
    rooms: [
      room('1-open', 'Open Office', 'openOffice', -7, -4, 7, 4, {
        purpose: '42 workstations in four neighbourhoods',
      }),
      room('1-meeting', 'Meeting Room A', 'meeting', -14.7, -9.7, -7.4, -4.4, {
        purpose: 'Eight-person project room',
      }),
      room('1-conference', 'Conference Room', 'conference', 7.4, -9.7, 14.7, -4.4, {
        purpose: 'Twelve-seat client presentation suite',
      }),
      room('1-manager-w', 'Manager Cabin W', 'manager', -14.7, 3.8, -7.4, 9.7, {
        purpose: 'Senior manager office, 18 m²',
      }),
      room('1-manager-e', 'Manager Cabin E', 'manager', 7.4, 3.8, 14.7, 9.7, {
        purpose: 'Senior manager office, 18 m²',
      }),
      room('1-pantry', 'Pantry', 'pantry', 7.4, -0.6, 14.7, 3.4, {
        purpose: 'Coffee, refreshments and informal standing tables',
      }),
      room('1-wc', 'Restrooms', 'restroom', -14.7, -3.4, -7.4, 3.4, {
        purpose: 'Restrooms and showers',
      }),
      room('1-discussion', 'Discussion Area', 'discussion', -7, 4.4, -2, 9.7, {
        purpose: 'Soft seating for quick reviews',
      }),
    ],
  },
  {
    id: 2,
    name: 'Second Floor',
    short: 'Second',
    code: '02',
    style: 'blueprint',
    styleLabel: 'Blueprint hybrid',
    title: 'Blueprint to Built',
    description:
      'The development floor. As the section unfolds, the technical blueprint resolves into the same geometry fully built: furniture, glazing and light arrive without a single mesh being swapped.',
    accent: '#2f5f8a',
    rooms: [
      room('2-dev', 'Development Workspace', 'devWorkspace', -7, -3, 7, 5, {
        purpose: 'Engineering pods and pairing screens',
      }),
      room('2-collab', 'Collaboration Room', 'meeting', -14.7, 2, -7.4, 8.6, {
        purpose: 'Workshop room with writable walls',
      }),
      room('2-server', 'Server Room', 'server', -14.7, -8, -9.6, 0.6, {
        purpose: 'Racked compute, cooling and power',
      }),
      room('2-training', 'Training Room', 'training', 7.4, 2, 14.7, 9.7, {
        purpose: 'Twenty-seat training and onboarding',
      }),
      room('2-conference', 'Conference Room', 'conference', 7.4, -8, 14.7, 0.6, {
        purpose: 'Hybrid conference with full AV',
      }),
      room('2-wc', 'Restrooms', 'restroom', -6.2, -9.7, 0, -4.2, {
        purpose: 'Restrooms',
      }),
      room('2-focus', 'Focus Pods', 'focus', 1, -9.7, 6.5, -4.2, {
        purpose: 'Four acoustic booths for deep work',
      }),
    ],
  },
  {
    id: 3,
    name: 'Third Floor',
    short: 'Third',
    code: '03',
    style: 'exploded',
    styleLabel: 'Open plate · stackable layers',
    title: 'The Social Floor',
    description:
      'The social floor: cafeteria, kitchen, recreation and indoor seating. In the Exploded view, switch on Stack 04 layers to fan it out into six construction layers, from structural slab to electrical services.',
    accent: '#8a6a2f',
    rooms: [
      room('3-cafeteria', 'Cafeteria', 'cafeteria', -8, -2, 6, 7, {
        purpose: 'Staff dining, 60 covers',
      }),
      room('3-kitchen', 'Kitchen', 'kitchen', 6.3, -2, 14.7, 5.6, {
        purpose: 'Preparation, cooking and servery',
      }),
      room('3-rec', 'Recreation Area', 'recreation', -14.7, -2, -8.3, 7, {
        purpose: 'Games, reading and downtime',
      }),
      room('3-utility', 'Utility Room', 'utility', 6.3, 6, 14.7, 9.7, {
        purpose: 'Waste, cleaning and storage',
      }),
      room('3-wc', 'Restrooms', 'restroom', -14.7, 7.4, -8.3, 9.7, {
        purpose: 'Restrooms',
      }),
      room('3-seating', 'Indoor Seating', 'seating', -8, -9.7, 6, -2.4, {
        purpose: 'Lounge seating and coffee bar',
      }),
    ],
  },
  {
    id: 4,
    name: 'Fourth Floor',
    short: 'Fourth',
    code: '04',
    style: 'dollhouse',
    styleLabel: 'Premium dollhouse',
    title: 'The Executive Level',
    description:
      'The top floor is quieter: two executive offices, a boardroom, a private meeting room, an executive lounge and a planted terrace open to the sky.',
    accent: '#7a4a32',
    rooms: [
      room('4-exec-w', 'Executive Office W', 'executive', -14.7, 2, -7.6, 9.7, {
        purpose: 'Chief executive office with meeting table',
      }),
      room('4-exec-e', 'Executive Office E', 'executive', 7.6, 2, 14.7, 5.6, {
        purpose: 'Finance director office',
      }),
      room('4-meeting', 'Private Meeting', 'meeting', -14.7, -9.7, -7.6, -4.2, {
        purpose: 'Six-seat private meeting room',
      }),
      room('4-conference', 'Conference Space', 'conference', 7.6, -9.7, 14.7, -5, {
        purpose: 'Board-level presentation space',
      }),
      room('4-lounge', 'Executive Lounge', 'lounge', -6.9, -3, 4, 5, {
        purpose: 'Informal lounge and waiting',
      }),
      room('4-terrace', 'Terrace', 'terrace', 4.4, 6, 14.7, 9.7, {
        purpose: 'Planted roof terrace with seating',
      }),
      room('4-wc', 'Restrooms', 'restroom', -6.9, -9.7, 0, -4.6, {
        purpose: 'Executive restrooms',
      }),
      room('4-board', 'Boardroom', 'boardroom', 0.5, -9.7, 6.9, -4.6, {
        purpose: 'Ten-seat boardroom',
      }),
    ],
  },
];

/**
 * Optional layer assembly for the fourth storey (FLOORS[3]). Offsets are in
 * metres above the finished floor plate; the slab stays at 0. Used by
 * ThirdFloor to fan the storey out in the exploded view and by the layer
 * panel in ViewModes to list / isolate each layer.
 */
export const FOURTH_FLOOR_LAYERS = [
  { key: 'slab', label: 'Structural slab', offset: 0, note: 'Concrete · 300 mm' },
  { key: 'walls', label: 'Walls & partitions', offset: 1.55, note: 'Gypsum · glass' },
  { key: 'furniture', label: 'Furniture', offset: 3.1, note: 'Oak · fabric' },
  { key: 'ceiling', label: 'Ceiling', offset: 4.35, note: 'Acoustic raft' },
  { key: 'lights', label: 'Lighting fixtures', offset: 5.05, note: 'Linear LED' },
  { key: 'utilities', label: 'Electrical & services', offset: 5.75, note: 'Duct · conduit' },
];

export const FLOOR_STYLES = {
  cutaway: { label: 'Cutaway', caption: 'Rooms, furniture and clear circulation' },
  isometric: { label: 'Isometric', caption: 'Fully furnished floorplate' },
  blueprint: { label: 'Blueprint', caption: 'Technical drawing resolving into 3D' },
  exploded: { label: 'Exploded', caption: 'Six construction layers, separated' },
  dollhouse: { label: 'Dollhouse', caption: 'Premium materials, open roof' },
};

export const getFloor = (id) => FLOORS.find((f) => f.id === id);

export const floorBaseY = (id) => id * BUILDING.floorHeight;

export const totalRoomArea = (floor) =>
  floor.rooms.reduce((sum, r) => sum + r.area, 0);

export const roomCenter = (r) => ({
  x: r.x + r.w / 2,
  z: r.z + r.d / 2,
});
