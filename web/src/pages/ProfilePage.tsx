import { useEffect, useState } from 'react';
import { CheckCircle2, LogOut, Trash2 } from 'lucide-react';
import { authEnabled, useAuth } from '@/lib/auth';
import { useDeleteAllData, useProfile, useUpdateProfile, type Profile } from '@/lib/api';
import { speak, speechSupported } from '@/ai/speech';
import { Button, Card, CardTitle, ConfirmDialog, Input, Label, PageHeader, Segmented, Spinner, Switch } from '@/components/ui';

type Draft = Omit<Profile, 'userId' | 'photoUrl'>;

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
    <div className="space-y-4">
      <PageHeader title="Profile" subtitle={user?.email ?? (authEnabled ? undefined : 'Local development mode (no sign-in)')} />

      <Card className="space-y-4">
        <CardTitle>About you</CardTitle>
        <div>
          <Label>Name</Label>
          <Input value={draft.displayName ?? ''} maxLength={60} onChange={(e) => set('displayName', e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Height (cm)</Label>
            <Input type="number" inputMode="decimal" min={50} max={260} value={draft.heightCm ?? ''} onChange={(e) => set('heightCm', num(e.target.value))} />
          </div>
          <div>
            <Label>Body weight (kg)</Label>
            <Input type="number" inputMode="decimal" min={20} max={400} value={draft.weightKg ?? ''} onChange={(e) => set('weightKg', num(e.target.value))} />
          </div>
        </div>
        <div>
          <Label hint="Beginners get more tolerance">Experience</Label>
          <Segmented
            value={draft.level}
            onChange={(v) => set('level', v)}
            options={[
              { value: 'BEGINNER', label: 'Beginner' },
              { value: 'INTERMEDIATE', label: 'Intermediate' },
            ]}
          />
        </div>
      </Card>

      <Card className="space-y-4">
        <CardTitle>Coaching</CardTitle>
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">Voice feedback</p>
            <p className="text-xs text-muted">{speechSupported() ? 'Spoken corrections during a set' : 'Not supported in this browser'}</p>
          </div>
          <Switch
            checked={draft.voiceOn}
            label="Voice feedback"
            onChange={(v) => {
              set('voiceOn', v);
              if (v) speak('Voice feedback on');
            }}
          />
        </div>
        <div>
          <Label hint={`${draft.restSec} s`}>Rest between sets</Label>
          <input
            type="range"
            min={30}
            max={300}
            step={15}
            value={draft.restSec}
            onChange={(e) => set('restSec', Number(e.target.value))}
            className="w-full accent-[#C6FF3D]"
          />
        </div>
        <div>
          <Label>Weight unit</Label>
          <Segmented
            value={draft.unit}
            onChange={(v) => set('unit', v)}
            options={[
              { value: 'KG', label: 'kg' },
              { value: 'LB', label: 'lb' },
            ]}
          />
        </div>
      </Card>

      {update.isError && <p className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{(update.error as Error).message}</p>}
      <Button size="lg" className="w-full" onClick={save} loading={update.isPending}>
        {saved ? (
          <>
            <CheckCircle2 className="h-5 w-5" /> Saved
          </>
        ) : (
          'Save changes'
        )}
      </Button>

      <Card className="space-y-2">
        <CardTitle>Account</CardTitle>
        <Button variant="ghost" className="w-full justify-start text-danger hover:text-danger" onClick={() => setConfirmWipe(true)}>
          <Trash2 className="h-4 w-4" /> Delete all workout data
        </Button>
        {authEnabled && (
          <Button variant="ghost" className="w-full justify-start" onClick={() => signOut()}>
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        )}
      </Card>

      <p className="pb-2 text-center text-xs text-muted">
        Formidable gives form feedback only, not medical advice. Stop if you feel pain. Video is processed on your phone and never uploaded.
      </p>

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
