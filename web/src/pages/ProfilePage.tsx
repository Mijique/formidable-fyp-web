import { useEffect, useState } from 'react';
import { authEnabled, useAuth } from '@/lib/auth';
import { useDeleteAllData, useProfile, useUpdateProfile, type Profile } from '@/lib/api';
import { speak, speechSupported } from '@/ai/speech';
import { Button, ConfirmDialog, PageHeader, Spinner, Switch } from '@/components/ui';

type Draft = Omit<Profile, 'userId' | 'photoUrl'>;

const REST_OPTIONS = Array.from({ length: 19 }, (_, i) => 30 + i * 15); // 0:30 to 5:00
const field = 'h-14 w-full min-w-0 rounded-lg bg-bg text-right text-[17px] text-muted placeholder:text-muted focus:text-ink';

export default function ProfilePage() {
  const { data: profile, isLoading } = useProfile();
  const { user, signOut } = useAuth();
  const update = useUpdateProfile();
  const wipe = useDeleteAllData();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saved, setSaved] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);

  useEffect(() => {
    if (profile) {
      const { userId: _u, photoUrl: _p, ...rest } = profile;
      void _u;
      void _p;
      setDraft(rest);
    }
  }, [profile]);

  if (isLoading || !draft) return <Spinner className="mx-auto mt-24" />;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setSaved(false);
    setDraft({ ...draft, [k]: v });
  };
  const num = (v: string) => (v === '' ? null : Number(v));

  async function save() {
    if (!draft) return;
    await update.mutateAsync({ ...draft, displayName: draft.displayName?.trim() || 'Athlete' });
    setSaved(true);
  }

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader title="Profile" subtitle={user?.email ?? (authEnabled ? undefined : 'Local development mode (no sign-in)')} back={{ to: '/', label: 'Back to Today' }} />

      <div className="divide-y divide-line border-y border-line">
        <Row label="Name">
          <input className={field} value={draft.displayName ?? ''} maxLength={60} autoComplete="name" onChange={(e) => set('displayName', e.target.value)} />
        </Row>
        <Row label="Height (cm)">
          <input className={field} type="number" inputMode="decimal" min={50} max={260} placeholder="Add" value={draft.heightCm ?? ''} onChange={(e) => set('heightCm', num(e.target.value))} />
        </Row>
        <Row label="Body weight (kg)">
          <input className={field} type="number" inputMode="decimal" min={20} max={400} placeholder="Add" value={draft.weightKg ?? ''} onChange={(e) => set('weightKg', num(e.target.value))} />
        </Row>
        <Row label="Experience" hint="Beginners get more tolerance">
          <select className={field} value={draft.level} onChange={(e) => set('level', e.target.value as Draft['level'])}>
            <option value="BEGINNER">Beginner</option>
            <option value="INTERMEDIATE">Intermediate</option>
          </select>
        </Row>
        <Row label="Rest between sets">
          <select className={field} value={draft.restSec} onChange={(e) => set('restSec', Number(e.target.value))}>
            {[...new Set([...REST_OPTIONS, draft.restSec])].sort((a, b) => a - b).map((s) => (
              <option key={s} value={s}>
                {Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}
              </option>
            ))}
          </select>
        </Row>
        <Row label="Weight unit">
          <select className={field} value={draft.unit} onChange={(e) => set('unit', e.target.value as Draft['unit'])}>
            <option value="KG">kg</option>
            <option value="LB">lb</option>
          </select>
        </Row>
        <div className="flex min-h-[76px] items-center justify-between gap-4">
          <div>
            <p className="text-[17px] font-semibold">Voice coaching</p>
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
      </div>

      {update.isError && <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{(update.error as Error).message}</p>}
      <Button size="lg" className="w-full" onClick={save} loading={update.isPending}>
        {saved ? 'Changes saved' : 'Save changes'}
      </Button>

      <p className="text-sm text-muted">
        Your video stays on your phone and is never uploaded. Formidable gives form tips, not medical advice. Stop if you feel pain.
      </p>

      <div className="mt-auto flex flex-col gap-1">
        {authEnabled && (
          <Button variant="secondary" size="lg" className="w-full" onClick={() => signOut()}>
            Sign out
          </Button>
        )}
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

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="grid min-h-14 grid-cols-2 items-center gap-3">
      <span className="text-[17px] font-semibold">
        {label}
        {hint && <span className="block text-sm font-normal text-muted">{hint}</span>}
      </span>
      {children}
    </label>
  );
}
