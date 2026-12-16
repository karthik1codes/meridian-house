import { SECTIONS, SECTION_RANGES } from '../config/experienceConfig';
import { scrollState } from '../store/useExperience';
import { clamp } from './math';

/** Scrolls so the chosen floor's section is comfortably in view. */
export function scrollToFloor(floorId) {
  const index = SECTIONS.findIndex((s) => s.kind === 'floor' && s.floor === floorId);
  if (index < 0) return;
  const el = document.getElementById(`section-${SECTIONS[index].id}`);
  if (!el) return;
  const range = SECTION_RANGES[index];
  const doc = document.documentElement;
  const max = doc.scrollHeight - window.innerHeight;
  const target = clamp((range.start + (range.end - range.start) * 0.42) * max, 0, max);
  const reduce = scrollState.reducedMotion;
  window.scrollTo({ top: target, behavior: reduce ? 'auto' : 'smooth' });
}

export function scrollToOverview() {
  const reduce = scrollState.reducedMotion;
  window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
}
