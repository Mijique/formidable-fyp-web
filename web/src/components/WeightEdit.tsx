import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { Minus, Pencil, Plus } from 'lucide-react';
import { useProfile } from '@/lib/api';
import { Button, ConfirmDialog } from '@/components/ui';
import { RollingNumber } from '@/components/RollingNumber';
import { unitLabel, weightStep } from '@/coach/shared';

/** Weight with less and more buttons. Holding a button keeps going. The number can also be typed. */
export function WeightStepper({ value, onChange, label }: { value: number; onChange: (weight: number) => void; label: string }) {
  const { data: profile } = useProfile();
  const unit = unitLabel(profile);
  const latest = useRef(value);
  latest.current = value;
  const hold = useRef({ timer: 0, held: false });
  const release = () => clearInterval(hold.current.timer);
  useEffect(() => release, []);

  function change(delta: number) {
    const next = Math.max(0, Math.round((latest.current + delta) * 10) / 10);
    if (next === latest.current) return release(); // at zero the button is off and never hears the finger lift
    onChange(next);
  }
  const button = (delta: number) => ({
    variant: 'secondary' as const,
    size: 'icon' as const,
    className: 'h-14 w-14 shrink-0 touch-manipulation select-none rounded-full transition active:scale-[.92] motion-reduce:transition-none [-webkit-touch-callout:none]',
    // A tap steps on click, not on touch, so scrolling past the button does not change the weight.
    onClick: (e: MouseEvent) => {
      if (e.detail === 0 || !hold.current.held) change(delta);
    },
    onPointerDown: (e: PointerEvent) => {
      release();
      hold.current.held = false;
      if (e.button !== 0) return;
      hold.current.timer = window.setTimeout(() => {
        hold.current.held = true;
        change(delta);
        hold.current.timer = window.setInterval(() => change(delta), 120);
      }, 400);
    },
    onPointerUp: release,
    onPointerLeave: release,
    onPointerCancel: release,
  });

  const step = weightStep(profile);
  return (
    <div className="flex items-center justify-center gap-3">
      <Button {...button(-step)} disabled={value <= 0} aria-label="Less weight">
        <Minus className="h-6 w-6" />
      </Button>
      <label className="grid w-24 justify-items-center text-[32px] font-bold leading-[1.2] tracking-tight text-ink">
        {/* The typed text only shows while typing; otherwise the rolling digits lie on top. */}
        <input
          type="number"
          inputMode="decimal"
          min={0}
          step="0.5"
          aria-label={`${label} in ${unit}`}
          className="peer w-full rounded-lg bg-transparent text-center text-transparent [grid-area:1/1] focus:text-ink"
          value={value}
          onFocus={(e) => e.target.select()} // so typing replaces the old number
          onChange={(e) => onChange(e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)))}
        />
        <span className="pointer-events-none [grid-area:1/1] peer-focus:invisible">
          <RollingNumber value={value} />
        </span>
        <span className="text-sm font-medium tracking-normal text-muted">{unit}</span>
      </label>
      <Button {...button(step)} aria-label="More weight">
        <Plus className="h-6 w-6" />
      </Button>
      <output className="sr-only">{value} {unit}</output>
    </div>
  );
}

/** The weight of a set with a pencil. Tapping it opens a sheet to correct it. */
export function WeightEdit({ weight, onSave, disabled, iconOnly }: { weight: number; onSave: (weight: number) => unknown; disabled?: boolean; iconOnly?: boolean }) {
  const { data: profile } = useProfile();
  const [draft, setDraft] = useState<number | null>(null); // null = closed
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const unit = unitLabel(profile);

  async function save() {
    setSaving(true);
    setError('');
    try {
      if (draft !== weight) await onSave(draft!);
      setDraft(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        aria-label={`Edit weight, ${weight} ${unit}`}
        className={iconOnly ? 'grid h-11 w-11 shrink-0 place-items-center' : '-my-2.5 inline-flex items-center gap-2 whitespace-nowrap py-2.5'}
        onClick={() => {
          setError('');
          setDraft(weight);
        }}
      >
        {!iconOnly && `${weight} ${unit}`}
        <Pencil aria-hidden="true" className="h-4 w-4 text-lime" />
      </button>
      <ConfirmDialog
        open={draft != null}
        title="Edit weight"
        body={
          <>
            <WeightStepper label="Weight" value={draft ?? 0} onChange={setDraft} />
            {error && <p role="alert" className="mt-3 rounded-xl bg-danger-soft px-4 py-3 text-danger">{error}</p>}
          </>
        }
        confirmLabel="Save"
        confirmVariant="primary"
        loading={saving}
        onCancel={() => !saving && setDraft(null)}
        onConfirm={save}
      />
    </>
  );
}
