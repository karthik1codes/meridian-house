# Meridian House

An interactive five-storey architectural visualisation built with React, Vite, Three.js, React Three Fiber and GSAP ScrollTrigger.

The whole building is generated procedurally from one configuration-driven data model. Five floors, one structural grid, one design language, five different ways of exploring them.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build
npm run preview
```

## The experience

One long page, one fixed WebGL canvas. Scrolling drives the camera and the building through eight beats:

1. **Intro** - the complete building, slowly orbiting.
2. **Exploded assembly** - all five storeys lift apart on one vertical axis, ground floor in focus.
3. **Ground floor** - architectural cutaway (facade glass fades), room hover/select.
4. **First floor** - fully furnished isometric office floor.
5. **Second floor** - technical blueprint that resolves into the same 3D geometry as you scroll.
6. **Third floor** - six construction layers separated vertically, each with a leader-line label and isolation.
7. **Fourth floor** - premium dollhouse with open roof, warm light and terrace.
8. **Finale** - the building reassembles; every floor can be selected.

### Controls

- **Scroll** - moves through the building.
- **Floor rail (right)** - jump to any floor.
- **Hover a room** - shows its name, area and programme.
- **Click a room** - flies the camera in, opens orbit/zoom inspection; exit with the button in the card.
- **Orbit this floor** - lets you rotate the isolated floor.
- **Click a floor in the final view** - selects it.
- `?floor=0..4` deep-links straight to a floor, `?quality=high|balanced|fast` overrides rendering quality.

## Architecture

```
src/
  config/
    buildingConfig.js      floors, rooms, dimensions, enclosures, finishes
    experienceConfig.js    scroll sections, camera keyframes, explode keys
  lib/
    geometry.js            slabs with core holes, deduplicated walls with door
                           gaps, facade, stair/lift geometry, merging helpers
    furniture.js           procedural furniture kit + per-room layouts
    textures.js            seeded canvas textures (oak, carpet, concrete, ...)
    materials / math / scroll helpers
  components/
    Building/              Building, BuildingFloor, FloorSlab, Walls, Facade,
                           Core, Furniture, RoomFloor
    Floors/                GroundFloor, FirstFloor, SecondFloor, ThirdFloor,
                           FourthFloor
    Interactions/          CameraRig, FloorNavigation
    Scene/                 Experience (lighting, environment, ground)
    UI/                    Header, Sections, FloorInformation, RoomInformation,
                           ScrollIndicator, Loader, Fallback
  store/useExperience.js   zustand store + mutable per-frame scroll state
  hooks/useScrollTimeline.js
```

### Design notes

- **One coordinate system** for every floor. The assembled building and every isolated floor are the same meshes; floors are only translated on Y.
- **Configuration-driven.** Moving or resizing a room is a one-line edit in `buildingConfig.js`; walls, doors, finishes and furniture follow.
- **Instanced furniture.** Every chair, desk, monitor, plant and light is a primitive grouped into one `InstancedMesh` per material/geometry pair.
- **Scroll drives a mutable store**, not React state, so 60 fps camera work never re-renders the tree. Discrete state (active floor, hovered room) lives in zustand.
- **Blueprint mode lerps the real materials** rather than swapping the scene.
- **Reduced motion** is respected: no automatic orbit, near-instant camera settling, instant programmatic scrolling.
- **Quality tiers** adjust DPR, shadow map size and contact shadows based on the device.

## Validation

- `npm run build`
- Headless Chromium at 1440 / 768 / 390 px with the Open 3D Skills `site-check` harness: no page errors, failed requests, blank canvases or horizontal overflow; reduced-motion pass included.
- Draw calls ~250 in the main pass (plus the shadow pass), well under 2M triangles.
