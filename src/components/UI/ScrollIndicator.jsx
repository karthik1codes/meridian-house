import { useExperience } from '../../store/useExperience';

export default function ScrollIndicator() {
  const activeSection = useExperience((s) => s.activeSection);
  if (activeSection !== 0) return null;
  return (
    <div className="scroll-indicator">
      <span>Scroll</span>
      <i />
    </div>
  );
}
