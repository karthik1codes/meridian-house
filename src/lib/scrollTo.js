import { SECTIONS, SECTION_RANGES } from '../config/experienceConfig';
import { scrollState } from '../store/useExperience';
import { clamp } from './math';

const maxScroll = () => Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

function scrollToFraction(fraction, smooth = true) {
  const max = maxScroll();
  window.scrollTo({
    top: clamp(fraction) * max,
    behavior: smooth && !scrollState.reducedMotion ? 'smooth' : 'auto',
  });
}

/** Scrolls so the chosen floor's section is comfortably in view (Mode B). */
export function scrollToFloor(floorId) {
  const index = SECTIONS.findIndex((s) => s.kind === 'floor' && s.floor === floorId);
  if (index < 0) return;
  const range = SECTION_RANGES[index];
  scrollToFraction(range.start + (range.end - range.start) * 0.42);
}

/** Scrolls to the exploded-assembly section (Mode C). */
export function scrollToExploded() {
  const index = SECTIONS.findIndex((s) => s.kind === 'explode');
  if (index < 0) return;
  const range = SECTION_RANGES[index];
  scrollToFraction(range.start + (range.end - range.start) * 0.5);
}

/** Scrolls back to the top: the complete-building establishing view (Mode A). */
export function scrollToOverview() {
  scrollToFraction(0);
}

/** Scrolls to the closing full-building section (Mode A, opposite corner). */
export function scrollToFinale() {
  scrollToFraction(0.995);
}

export { scrollToFraction };
