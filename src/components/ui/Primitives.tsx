import { useAppStore } from '@/store/useAppStore';

interface PixelSliderProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  displayValue?: string;
  onChange: (value: number) => void;
  onGestureStart?: () => void;
}

export function PixelSlider({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  displayValue,
  onChange,
  onGestureStart,
}: PixelSliderProps) {
  return (
    <div className="px-slider-wrap">
      <div className="ctrl-label">
        <label htmlFor={id}>{label}</label>
        <span className="ctrl-label__val">{displayValue ?? value}</span>
      </div>
      <input
        id={id}
        className="px-slider"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onPointerDown={onGestureStart}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

interface PixelToggleProps {
  id?: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function PixelToggle({ id, label, checked, onChange }: PixelToggleProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      className={`px-toggle ${checked ? 'px-toggle--on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="px-toggle__label">{label}</span>
      <span className="px-toggle__state">
        <span>{checked ? 'ON' : 'OFF'}</span>
        <span className="px-toggle__led" aria-hidden="true" />
      </span>
    </button>
  );
}

export function ToastBar() {
  const toast = useAppStore((s) => s.toast);
  if (!toast) return null;
  const cls =
    toast.tone === 'warn'
      ? 'toast-bar toast-bar--warn'
      : toast.tone === 'err'
        ? 'toast-bar toast-bar--err'
        : 'toast-bar';

  return (
    <div className={cls} role="status" aria-live="polite" key={toast.id}>
      [ {toast.message} ]
    </div>
  );
}
