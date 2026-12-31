import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Check, ChevronDown, Lock, X } from 'lucide-react';
import { authEnabled, useAuth } from '@/lib/auth';
import { useDeleteAllData, useForget, useMemories, useProfile, useUpdateProfile, type Profile } from '@/lib/api';
import { downloadReps, lastVideoOutcome } from '@/coach/shared';
import { speak, speechSupported } from '@/ai/speech';
import { Button, Card, ConfirmDialog, PageHeader, RowCard, Section, Switch, cn } from '@/components/ui';
import { Loading } from '@/components/Loading';
import { ProfilePhoto } from '@/components/ProfilePhoto';
import { TimeWheel } from '@/components/TimeWheel';

type Draft = Omit<Profile, 'userId' | 'photoUrl'>;

const field = 'h-14 w-full min-w-0 rounded-lg bg-surface text-right text-muted placeholder:text-muted focus:text-ink';

export default function ProfilePage() {
  const query = useProfile();
  const profile = query.data;
  const { signOut } = useAuth();
  const update = useUpdateProfile();
  const wipe = useDeleteAllData();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saved, setSaved] = useState(false);
  const [nameMissing, setNameMissing] = useState(false);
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
    setNameMissing(false);
    setDraft({ ...draft, [k]: v });
  };
  const num = (v: string) => (v === '' ? null : Number(v));

  async function save() {
    if (!draft) return;
    const displayName = draft.displayName?.trim();
    if (!displayName) return setNameMissing(true);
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
          <Row label="Height (cm)">
            <input className={field} type="number" inputMode="decimal" min={50} max={260} placeholder="Add" value={draft.heightCm ?? ''} onChange={(e) => set('heightCm', num(e.target.value))} />
          </Row>
          <Row label="Body weight (kg)">
            <input className={field} type="number" inputMode="decimal" min={20} max={400} placeholder="Add" value={draft.weightKg ?? ''} onChange={(e) => set('weightKg', num(e.target.value))} />
          </Row>
        </RowCard>
      </Section>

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

      {nameMissing && <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">Enter your name before you save.</p>}
      {update.isError && <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{(update.error as Error).message}</p>}
      <Button size="lg" className="w-full" onClick={save} loading={update.isPending}>
        {saved ? 'Changes saved' : 'Save changes'}
      </Button>

      <Memories />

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

/** Facts Dobby keeps between chats. Deleting one works at once, without Save changes. */
function Memories() {
  const { data: memories } = useMemories();
  const forget = useForget();
  if (!memories) return null;
  return (
    <Section title="What Dobby remembers">
      <RowCard>
        {memories.length === 0 && <p className="py-3.5 text-[15px] text-muted">Nothing yet. Tell Dobby your goal and he will remember it.</p>}
        {memories.map(({ id, fact }) => (
          <div key={id} className="flex min-h-14 items-center justify-between gap-2 py-1.5">
            <p className="min-w-0 [overflow-wrap:anywhere]">{fact}</p>
            <button
              type="button"
              aria-label={`Forget: ${fact}`}
              disabled={forget.isPending}
              onClick={() => forget.mutate(id)}
              className="-mr-2.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted hover:text-ink"
            >
              <X aria-hidden="true" className="h-5 w-5" />
            </button>
          </div>
        ))}
      </RowCard>
      {forget.error && <p role="alert" className="mt-2 text-sm text-danger">{forget.error.message}</p>}
    </Section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid min-h-14 grid-cols-[5fr_3fr] items-center gap-2">
      <span className="font-semibold">{label}</span>
      {children}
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
        <span className={cn('flex items-center gap-1 transition-colors', open ? 'text-lime' : 'text-muted')}>
          {value}
          <ChevronDown aria-hidden="true" className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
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
          className={cn('absolute right-0 top-full z-20 -mt-1 origin-top-right rounded-2xl border border-line bg-surface-2 p-1.5 shadow-2xl shadow-black/60', menu && 'min-w-44', open ? 'pop-in' : 'pop-out pointer-events-none')}
        >
          {children(close)}
        </div>
      )}
    </div>
  );
}

/** A setting with a few choices. */
function MenuRow<T extends string>({ label, hint, value, options, onChange }: { label: string; hint?: string; value: T; options: Record<T, string>; onChange: (v: T) => void }) {
  return (
    <PopRow menu label={label} hint={hint} value={options[value]}>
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
