import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SECTIONS, SECTION_RANGES } from '../config/experienceConfig';
import { scrollState, useExperience } from '../store/useExperience';
import { clamp, keyframe, smoothstep } from '../lib/math';

gsap.registerPlugin(ScrollTrigger);

const EXPLODE_KEYS = [
  [SECTION_RANGES[0].mid, 0],
  [SECTION_RANGES[1].start + 0.015, 0.05],
  [SECTION_RANGES[1].mid, 1],
  [SECTION_RANGES[7].start + 0.02, 1],
  [Math.min(1, SECTION_RANGES[7].mid + 0.03), 0],
];

function sectionIndexAt(p) {
  for (let i = 0; i < SECTION_RANGES.length; i++) {
    if (p <= SECTION_RANGES[i].end) return i;
  }
  return SECTION_RANGES.length - 1;
}

function focusAmountAt(p, section) {
  const s = SECTIONS[section];
  if (s.kind !== 'floor' && s.kind !== 'explode') {
    // a short tail lets the final section finish reassembling before focus drops
    return 0;
  }
  const r = SECTION_RANGES[section];
  const local = clamp((p - r.start) / (r.end - r.start));
  const rampIn = smoothstep(-0.08, 0.1, local);
  const rampOut = 1 - smoothstep(0.92, 1.08, local);
  const cap = s.kind === 'explode' ? 0.62 : 1;
  return clamp(rampIn * rampOut) * cap;
}

function recompute() {
  const p = clamp(scrollState.p);
  const section = sectionIndexAt(p);
  const range = SECTION_RANGES[section];
  scrollState.section = section;
  scrollState.local = clamp((p - range.start) / (range.end - range.start));
  scrollState.explode = keyframe(EXPLODE_KEYS, p);
  scrollState.focusAmount = focusAmountAt(p, section);
  scrollState.focusFloor = SECTIONS[section].floor ?? null;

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
