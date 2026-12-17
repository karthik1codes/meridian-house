import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SECTIONS, SECTION_RANGES, EXPLODE_KEYS as EXPLODE_KEYFRAMES } from '../config/experienceConfig';
import { scrollState, useExperience } from '../store/useExperience';
import { clamp, keyframe, smoothstep } from '../lib/math';

gsap.registerPlugin(ScrollTrigger);

/** Explode amount keyed at section midpoints: only the explode section lifts. */
const EXPLODE_KEYS = EXPLODE_KEYFRAMES.map((k) => [k.p, k.value]);

function sectionIndexAt(p) {
  for (let i = 0; i < SECTION_RANGES.length; i++) {
    if (p <= SECTION_RANGES[i].end) return i;
  }
  return SECTION_RANGES.length - 1;
}

function focusAmountAt(p, section) {
  const s = SECTIONS[section];
  if (s.kind !== 'floor') return 0;
  const r = SECTION_RANGES[section];
  const local = clamp((p - r.start) / (r.end - r.start));
  // ramps in as the section arrives and out as it leaves, so the camera and
  // the isolation state settle in the middle of every floor section
  const rampIn = smoothstep(-0.08, 0.1, local);
  const rampOut = 1 - smoothstep(0.9, 1.06, local);
  return clamp(rampIn * rampOut);
}

function recompute() {
  const p = clamp(scrollState.p);
  const section = sectionIndexAt(p);
  const range = SECTION_RANGES[section];
  const s = SECTIONS[section];
  scrollState.section = section;
  scrollState.local = clamp((p - range.start) / (range.end - range.start));
  scrollState.explode = keyframe(EXPLODE_KEYS, p);
  const focus = focusAmountAt(p, section);
  scrollState.focusAmount = focus;
  scrollState.focusFloor = s.floor ?? null;

  // Hard floor isolation with hysteresis: a floor section isolates its level
  // as soon as the scroll enters it and keeps that level until another floor
  // section (or a non-floor section) takes over. Nothing is ever ghosted by
  // opacity — BuildingFloor hides whole floor subtrees with `visible = false`.
  if (s.kind === 'floor' && focus > 0.3) scrollState.isolatedFloor = s.floor;
  else if (s.kind !== 'floor' || focus < 0.1) scrollState.isolatedFloor = null;

  const store = useExperience.getState();
  store.setActiveSection(section, scrollState.focusFloor);
}

export function useScrollTimeline(enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined;

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: '#scroll-root',
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: (self) => {
          const next = self.progress;
          const moved = Math.abs(next - scrollState.p) > 0.0001;
          scrollState.p = next;
          recompute();
          if (moved) {
            const store = useExperience.getState();
            if (store.selectedRoom || store.orbitMode || store.pickedFloor) {
              store.clearInspection();
            }
          }
        },
      });

      // Caption reveals: each section's text drifts in and out with scroll.
      gsap.utils.toArray('[data-section-caption]').forEach((el) => {
        const section = el.closest('[data-scroll-section]');
        if (!section) return;
        gsap
          .timeline({
            scrollTrigger: {
              trigger: section,
              start: 'top 85%',
              end: 'bottom 15%',
              scrub: true,
            },
          })
          .fromTo(
            el,
            { autoAlpha: 0, y: 48 },
            { autoAlpha: 1, y: 0, duration: 0.22, ease: 'none' },
          )
          .to(el, { autoAlpha: 1, y: 0, duration: 0.5 })
          .to(el, { autoAlpha: 0, y: -32, duration: 0.28, ease: 'none' });
      });
    });

    ScrollTrigger.refresh();
    return () => ctx.revert();
  }, [enabled]);
}
