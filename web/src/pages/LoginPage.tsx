import { useEffect, useState, type FormEvent } from 'react';
import { wakeServer } from '@/lib/api';
import { authErrorMessage, useAuth } from '@/lib/auth';
import { Button, Card, Input, Label } from '@/components/ui';
import { pictureOf } from '@/components/ExercisePicture';
import { Lifter } from '@/components/Lifter';

export default function LoginPage() {
  const { signInEmail, signUpEmail, signInGoogle } = useAuth();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(wakeServer, []);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    void run(() => (mode === 'in' ? signInEmail(email.trim(), password) : signUpEmail(name.trim(), email.trim(), password)));
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-[18px] py-6">
      {pictureOf('login') ? (
        <img src={pictureOf('login')} alt="" className="h-[200px] w-full rounded-[22px] object-cover" />
      ) : (
        <Lifter label="A lifter pressing a dumbbell, with the arm highlighted" className="mx-auto max-w-[210px]" />
      )}
      <h1 className="mt-5"><img src="/logo.svg" alt="Formidable" className="mx-auto h-auto w-[270px] max-w-full" /></h1>
      <p className="mb-5 mt-1.5 text-center text-balance text-muted">A coach that watches your form and tells you what to fix.</p>

      <Card className="p-[18px]">
        <form onSubmit={submit} className="space-y-4">
          {mode === 'up' && (
            <label className="block">
              <Label>Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required maxLength={60} />
            </label>
          )}
          <label className="block">
            <Label>Email</Label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </label>
          <label className="block">
            <Label>Password</Label>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
              minLength={6}
              required
            />
          </label>
          {error && <p className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{error}</p>}
          <Button type="submit" size="lg" className="w-full" loading={busy}>
            {mode === 'in' ? 'Sign in' : 'Create account'}
          </Button>
        </form>
      </Card>

      <Button variant="secondary" size="lg" className="mt-5 w-full" disabled={busy} onClick={() => run(signInGoogle)}>
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
          <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.3 14.6 2.3 12 2.3 6.6 2.3 2.3 6.6 2.3 12s4.3 9.7 9.7 9.7c5.6 0 9.3-3.9 9.3-9.5 0-.6-.1-1.1-.2-1.6H12z" />
        </svg>
        Continue with Google
      </Button>

      <Button variant="link" className="mt-1 w-full" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
        {mode === 'in' ? 'Create an account' : 'Sign in instead'}
      </Button>
    </div>
  );
}
