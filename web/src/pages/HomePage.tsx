import { Link } from 'react-router-dom';
import { ArrowRight, Flame, Gauge, Lightbulb, ScanLine, Trophy } from 'lucide-react';
import { useCatalog, useProfile, useSessions, useStats } from '@/lib/api';
import { formatDate, streak, todayDayOfWeek } from '@/lib/dates';
import { Badge, Button, Card, CardTitle, Spinner } from '@/components/ui';
import { Logo } from '@/components/Logo';

const SPLIT_TEXT = {
  PUSH: { title: 'Push day', body: 'Chest, shoulders and triceps. Your bench press gets live coaching today.' },
  PULL: { title: 'Pull day', body: 'Back and biceps. Live Coach covers pressing only, so log by feel today.' },
  LEG: { title: 'Leg day', body: 'Quads, glutes and hamstrings. Live Coach covers pressing only.' },
  REST: { title: 'Rest day', body: 'Recovery is training too. Light stretching or a walk is enough.' },
} as const;

export default function HomePage() {
  const { data: profile } = useProfile();
  const { data: catalog } = useCatalog();
  const { data: stats, isLoading } = useStats();
  const { data: sessions } = useSessions();

  const today = catalog?.schedule.find((d) => d.dayOfWeek === todayDayOfWeek())?.splitDay ?? 'PUSH';
  const plan = SPLIT_TEXT[today];
  const days = streak(stats?.activity.map((a) => new Date(a).getTime()) ?? []);
  const firstName = profile?.displayName?.split(' ')[0] ?? 'Athlete';
  const tip = stats?.topMistakes[0];
  const last = sessions?.[0];

  return (
    <div className="space-y-4">
      <header className="pt-safe flex items-center justify-between">
        <div>
          <p className="text-sm text-muted">{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1 className="text-[28px] font-extrabold tracking-tight">Hi, {firstName}</h1>
        </div>
        <Logo className="h-10 w-10" />
      </header>

      <Card className="bg-hero relative overflow-hidden p-5">
        <Badge tone="lime">Today</Badge>
        <h2 className="mt-3 text-3xl font-extrabold tracking-tight">{plan.title}</h2>
        <p className="mt-1 max-w-[85%] text-sm text-muted">{plan.body}</p>
        <Link to="/coach">
          <Button size="lg" className="mt-5">
            <ScanLine className="h-5 w-5" /> Start Live Coach
          </Button>
        </Link>
      </Card>

      {isLoading ? (
        <div className="flex justify-center py-6">
          <Spinner />
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          <Stat icon={<Gauge className="h-4 w-4" />} label="Form, 7 days" value={stats?.avgScore7d == null ? '--' : Math.round(stats.avgScore7d)} />
          <Stat icon={<Flame className="h-4 w-4" />} label="Day streak" value={days} />
          <Stat icon={<Trophy className="h-4 w-4" />} label="Sets, 7 days" value={stats?.week.sets ?? 0} />
        </div>
      )}

      <Card>
        <CardTitle icon={<Lightbulb className="h-4 w-4 text-lime" />}>Coach's tip</CardTitle>
        {tip ? (
          <>
            <p className="font-semibold">Your most common mistake: {tip.label.toLowerCase()}</p>
            <p className="mt-1 text-sm text-muted">{tip.tip}</p>
          </>
        ) : (
          <p className="text-sm text-muted">Finish your first coached set and your personal tip will show here.</p>
        )}
      </Card>

      {last && (
        <Link to="/progress" className="block">
          <Card className="flex items-center justify-between transition hover:border-lime/40">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">Last workout</p>
              <p className="mt-1 font-semibold">{last.exercises ?? 'Workout'}</p>
              <p className="text-sm text-muted">
                {formatDate(last.startedAt)} · {last.sets} sets · {last.reps} reps
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-2xl font-extrabold tabular-nums text-lime">{last.avgScore == null ? '--' : Math.round(last.avgScore)}</span>
              <ArrowRight className="h-5 w-5 text-muted" />
            </div>
          </Card>
        </Link>
      )}
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <Card className="p-3">
      <div className="flex items-center gap-1.5 text-muted">{icon}</div>
      <p className="mt-2 text-2xl font-extrabold tabular-nums">{value}</p>
      <p className="text-[11px] font-medium text-muted">{label}</p>
    </Card>
  );
}
