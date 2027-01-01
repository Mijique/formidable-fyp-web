import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Check, ChevronDown, Lock, Pencil } from 'lucide-react';
import { authEnabled, useAuth } from '@/lib/auth';
import { useDeleteAllData, useProfile, useUpdateProfile, type PlanDay, type Profile } from '@/lib/api';
import { bmiOf } from '@/lib/bmi';
import { SPLITS, splitOf } from '@/lib/split';
import { downloadReps, lastVideoOutcome } from '@/coach/shared';
import { speak, speechSupported } from '@/ai/speech';
import { Button, Card, ConfirmDialog, PageHeader, RowCard, Section, Switch, cn } from '@/components/ui';
import { BmiRow } from '@/components/BmiRow';
import { DAY } from '@/components/DayCard';
import { Loading } from '@/components/Loading';
import { ProfilePhoto } from '@/components/ProfilePhoto';
import { TimeWheel, Wheel } from '@/components/TimeWheel';
import { SPLIT_NAME } from '@/components/WeekCard';

type Draft = Omit<Profile, 'userId' | 'photoUrl'>;

/** Same limits as the server. -1 is "not set". */
const AGES = [-1, ...Array.from({ length: 88 }, (_, i) => i + 13)];

const SPLIT_OPTIONS = { ...Object.fromEntries(Object.entries(SPLITS).map(([key, { name }]) => [key, name])), CUSTOM: 'Custom' };
const DAY_OPTIONS = { ...Object.fromEntries(Object.entries(DAY).map(([key, { title }]) => [key, title])), REST: 'Rest' } as Record<PlanDay, string>;
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const field = 'h-14 w-full min-w-0 rounded-lg bg-surface text-right text-muted placeholder:text-muted focus:text-ink';

export default function ProfilePage() {
  const query = useProfile();
  const profile = query.data;
  const { signOut } = useAuth();
  const update = useUpdateProfile();
  const wipe = useDeleteAllData();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saved, setSaved] = useState(false);
  const [missing, setMissing] = useState<'name' | 'workout' | null>(null);
  const nameMissing = missing === 'name';
  const lastVideo = lastVideoOutcome();
  const [confirmWipe, setConfirmWipe] = useState(false);

  useEffect(() => {
    if (profile) {
      const { userId: _u, photoUrl: _p, ...rest } = profile;
      void _u;
      void _p;
      setDraft((d) => d ?? rest); // a new photo must not undo edits that are not saved yet
    }
  }, [profile]);

  const header = <PageHeader title="Profile" back={{ to: '/', label: 'Back to Today' }} />;
  const signOutButton = authEnabled && (
    <Button variant="secondary" size="lg" className="w-full" onClick={() => signOut()}>
      Sign out
    </Button>
  );

  // Signing out does not need the server, so it stays possible while the rest loads.
  if (!draft || !profile) {
    return (
      <div className="flex flex-1 flex-col">
        {header}
        <Loading queries={[query]} />
        <div className="mt-auto">{signOutButton}</div>
      </div>
    );
  }

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setSaved(false);
    setMissing(null);
    setDraft({ ...draft, [k]: v });
  };
  const num = (v: string) => (v === '' ? null : Number(v));

  async function save() {
    if (!draft) return;
    const displayName = draft.displayName?.trim();
    if (!displayName) return setMissing('name');
    if (draft.weekPlan?.every((d) => d === 'REST')) return setMissing('workout');
    const next = { ...draft, displayName };
    await update.mutateAsync(next);
    setDraft(next);
    setSaved(true);
  }

  return (
    <div className="flex flex-1 flex-col gap-5">
      {header}

      <ProfilePhoto name={profile.displayName ?? 'Athlete'} url={profile.photoUrl} />

      <Section title="About you">
        <RowCard>
          <Row label="Name">
            <input className={field} value={draft.displayName ?? ''} maxLength={60} autoComplete="name" aria-invalid={nameMissing} onChange={(e) => set('displayName', e.target.value)} />
          </Row>
          <PopRow label="Age" value={draft.age == null ? 'Add' : String(draft.age)}>
            {() => <Wheel label="Age" options={AGES} value={draft.age ?? -1} onChange={(v) => set('age', v < 0 ? null : v)} />}
          </PopRow>
          <MenuRow
            label="Gender"
            value={draft.gender ?? 'NONE'}
            options={{ MALE: 'Male', FEMALE: 'Female', NONE: 'Not set' }}
            onChange={(v) => set('gender', v === 'NONE' ? null : v)}
          />
          <Row label="Height (cm)">
            <input className={field} type="number" inputMode="decimal" min={50} max={260} placeholder="Add" value={draft.heightCm ?? ''} onChange={(e) => set('heightCm', num(e.target.value))} />
          </Row>
          <div>
            <Row label="Body weight (kg)">
              <input className={field} type="number" inputMode="decimal" min={20} max={400} placeholder="Add" value={draft.weightKg ?? ''} onChange={(e) => set('weightKg', num(e.target.value))} />
            </Row>
            <BmiRow bmi={bmiOf(draft.heightCm, draft.weightKg)} age={draft.age} gender={draft.gender} />
          </div>
        </RowCard>
      </Section>

      {draft.weekPlan && <WeekPlan week={draft.weekPlan} onChange={(week) => set('weekPlan', week)} />}

      <Section title="Coaching">
        <RowCard>
          <MenuRow
            label="Experience"
            hint="Beginners get more tolerance"
            value={draft.level}
            options={{ BEGINNER: 'Beginner', INTERMEDIATE: 'Intermediate' }}
            onChange={(v) => set('level', v)}
          />
          <PopRow label="Rest between sets" value={`${Math.floor(draft.restSec / 60)}:${String(draft.restSec % 60).padStart(2, '0')}`}>
            {() => (
              <div className="px-1">
                <TimeWheel value={draft.restSec} min={30} max={300} onChange={(v) => set('restSec', v)} />
                <p className="whitespace-nowrap pb-0.5 pt-1 text-center text-xs text-muted">Minutes and seconds</p>
              </div>
            )}
          </PopRow>
          <MenuRow label="Weight unit" value={draft.unit} options={{ KG: 'kg', LB: 'lb' }} onChange={(v) => set('unit', v)} />
          <div className="flex min-h-16 items-center justify-between gap-4">
            <div>
              <p className="font-semibold">Voice coaching</p>
              <p className="text-sm text-muted">{speechSupported() ? 'Says corrections out loud' : 'Not supported in this browser'}</p>
            </div>
            <Switch
              checked={draft.voiceOn}
              label="Voice coaching"
              onChange={(v) => {
                set('voiceOn', v);
                if (v) speak('Voice coaching on');
              }}
            />
          </div>
        </RowCard>
      </Section>

      {missing && <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{nameMissing ? 'Enter your name before you save.' : 'Choose at least one workout day before you save.'}</p>}
      {update.isError && <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{(update.error as Error).message}</p>}
      <Button size="lg" className="w-full" onClick={save} loading={update.isPending}>
        {saved ? 'Changes saved' : 'Save changes'}
      </Button>

      <Card>
        <p className="flex items-center gap-3 text-[15px]">
          <Lock aria-hidden="true" className="h-[22px] w-[22px] shrink-0 text-lime" />
          Your video stays on your phone and is never uploaded.
        </p>
        <p className="mt-2 text-sm text-muted">Formidable gives form tips, not medical advice. Stop if you feel pain.</p>
      </Card>

      {lastVideo && (
        <Section title="AI training data">
          <Card>
            <p className="text-[15px] text-muted">The reps of the last video you checked, as a table for labelling.</p>
            <Button variant="secondary" className="mt-3 w-full" onClick={() => downloadReps(lastVideo)}>
              Export reps CSV
            </Button>
          </Card>
        </Section>
      )}

      <div className="mt-auto flex flex-col gap-1">
        {signOutButton}
        <Button variant="ghost" className="w-full text-danger hover:text-danger" onClick={() => setConfirmWipe(true)}>
          Delete all workout data
        </Button>
      </div>

      <ConfirmDialog
        open={confirmWipe}
        title="Delete all workout data?"
        body="Every workout, set and rep you have saved will be removed. Your profile stays. This cannot be undone."
        confirmLabel="Delete all"
        loading={wipe.isPending}
        onCancel={() => setConfirmWipe(false)}
        onConfirm={async () => {
          await wipe.mutateAsync();
          setConfirmWipe(false);
        }}
      />
    </div>
  );
}

/** A ready-made week, or an own one where every day can be changed. */
function WeekPlan({ week, onChange }: { week: PlanDay[]; onChange: (week: PlanDay[]) => void }) {
  const [custom, setCustom] = useState(false);
  const split = custom ? 'CUSTOM' : splitOf(week);
  return (
    <Section title="Weekly plan">
      <RowCard>
        <MenuRow
          label="Split"
          shown="Change"
          value={split}
          options={SPLIT_OPTIONS}
          onChange={(key) => {
            setCustom(key === 'CUSTOM');
            if (key !== 'CUSTOM') onChange(SPLITS[key].week);
          }}
        />
        {split === 'CUSTOM' ? (
          WEEKDAYS.map((name, i) => <MenuRow key={name} label={name} value={week[i]} options={DAY_OPTIONS} onChange={(d) => { setCustom(true); onChange(week.with(i, d)); }} />)
        ) : (
          <ul className="grid grid-cols-7 py-3.5 text-center text-[13px] max-[359px]:text-[11px]">
            {week.map((d, i) => (
              <li key={i}>
                <span className="block text-muted"><span aria-hidden="true">{WEEKDAYS[i].slice(0, 3)}</span><span className="sr-only">{WEEKDAYS[i]}</span></span>
                <span className={cn('mt-1 block font-semibold', d === 'REST' && 'text-muted')}>{SPLIT_NAME[d]}</span>
              </li>
            ))}
          </ul>
        )}
      </RowCard>
    </Section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid min-h-14 grid-cols-[5fr_3fr] items-center gap-2">
      <span className="font-semibold">{label}</span>
      <span className="flex min-w-0 items-center gap-1 text-muted">
        {children}
        <Pencil aria-hidden="true" className="h-3.5 w-4 shrink-0" />
      </span>
    </label>
  );
}

/** A setting that opens a small floating card under the row. The page itself does not move. */
function PopRow({ label, hint, value, menu, children }: { label: string; hint?: string; value: string; menu?: boolean; children: (close: () => void) => ReactNode }) {
  const [state, setState] = useState<'closed' | 'open' | 'closing'>('closed');
  const button = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const open = state === 'open';

  useEffect(() => {
    if (!open) return;
    card.current?.querySelector<HTMLElement>('[aria-checked=true], [role=spinbutton]')?.focus({ preventScroll: true });
    card.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [open]);

  function close() {
    setState('closing');
    button.current?.focus({ preventScroll: true });
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') return close();
    if (!menu) return;
    if (e.key === 'Tab') return setState('closing');
    const next = { ArrowDown: 'nextElementSibling', ArrowUp: 'previousElementSibling' }[e.key] as 'nextElementSibling' | undefined;
    if (!next) return;
    e.preventDefault();
    (document.activeElement?.[next] as HTMLElement | null)?.focus();
  }

  return (
    <div className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-haspopup={menu ? 'menu' : 'dialog'}
        onClick={() => (open ? close() : setState('open'))}
        className="flex min-h-14 w-full items-center justify-between gap-2 text-left"
      >
        <span className="font-semibold">
          {label}
          {hint && <span className="block text-sm font-normal text-muted">{hint}</span>}
        </span>
        <span className={cn('flex items-center gap-1 text-right transition-colors', open ? 'text-lime' : 'text-muted')}>
          {value}
          <ChevronDown aria-hidden="true" className={cn('h-4 w-4 shrink-0 transition-transform', open && 'rotate-180')} />
        </span>
      </button>
      {open && <div className="fixed inset-0 z-10" onClick={close} />}
      {state !== 'closed' && (
        <div
          ref={card}
          role={menu ? 'menu' : 'dialog'}
          aria-label={label}
          onKeyDown={onKeyDown}
          onAnimationEnd={() => state === 'closing' && setState('closed')}
          className={cn('absolute right-0 top-full z-20 scroll-my-10 -mt-1 origin-top-right rounded-2xl border border-line bg-surface-2 p-1.5 shadow-2xl shadow-black/60', menu && 'min-w-44', open ? 'pop-in' : 'pop-out pointer-events-none')}
        >
          {children(close)}
        </div>
      )}
    </div>
  );
}

/** A setting with a few choices. */
function MenuRow<T extends string>({ label, hint, value, shown, options, onChange }: { label: string; hint?: string; value: T; shown?: string; options: Record<T, string>; onChange: (v: T) => void }) {
  return (
    <PopRow menu label={label} hint={hint} value={shown ?? options[value]}>
      {(close) =>
        (Object.keys(options) as T[]).map((o) => (
          <button
            key={o}
            type="button"
            role="menuitemradio"
            aria-checked={o === value}
            onClick={() => {
              if (o !== value) onChange(o);
              close();
            }}
            className={cn(
              'flex min-h-11 w-full items-center justify-between gap-6 rounded-[10px] px-3 text-left outline-none focus-visible:bg-line',
              o === value ? 'bg-selected font-semibold focus-visible:bg-selected' : 'hover:bg-line',
            )}
          >
            {options[o]}
            {o === value && <Check aria-hidden="true" className="h-[18px] w-[18px] text-lime" />}
          </button>
        ))
      }
    </PopRow>
  );
}
