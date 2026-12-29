import { Link, Navigate, useParams } from 'react-router-dom';
import { Check, ChevronDown, Video } from 'lucide-react';
import { useCatalog } from '@/lib/api';
import { buttonVariants, Card, cn, PageHeader, RowCard, Section, Spinner } from '@/components/ui';
import { pictureOf } from '@/components/ExercisePicture';
import { ExerciseIcon } from '@/components/ExerciseIcon';
import { Lifter } from '@/components/Lifter';
import { shortName } from '@/coach/shared';

const CAMERA_NOTE = { BOTH: '', A_SIDE: 'Needs the phone beside the bench.', B_FOOT_END: 'Needs the phone at the foot end.' } as const;

export default function ExercisePage() {
  const { exerciseId } = useParams();
  const { data: catalog, isLoading, error } = useCatalog();
  if (isLoading) return <Spinner className="mx-auto mt-24" />;
  if (error) return <Card className="mt-24 text-center text-danger">{(error as Error).message}</Card>;
  const e = catalog!.exercises.find((x) => x.exerciseId === exerciseId);
  if (!e) return <Navigate to="/workouts" replace />;

  const positions = [
    { key: 'top', url: pictureOf(`${e.exerciseId}-top`), text: 'Top' },
    { key: 'bottom', url: pictureOf(`${e.exerciseId}-bottom`), text: 'Bottom' },
  ].filter((p) => p.url);
  const sources = [...new Set(e.rules.map((r) => r.source))];

  return (
    <div className="flex flex-1 flex-col gap-5">
      <PageHeader title={shortName(e.name)} subtitle={e.muscles} back={{ to: `/workouts?day=${e.splitDay}`, label: 'Back to the exercise list' }} />

      {positions.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 text-center text-sm font-medium text-muted">
          {positions.map((p) => (
            <figure key={p.key}>
              <img src={p.url} alt={`${shortName(e.name)}, ${p.text.toLowerCase()} position`} className="h-[132px] w-full rounded-2xl object-cover" />
              <figcaption className="mt-2">{p.text}</figcaption>
            </figure>
          ))}
        </div>
      ) : e.exerciseId === 'flat_db_press' ? (
          <div className="grid grid-cols-2 gap-3 text-center text-sm font-medium text-muted">
            <figure>
              <Card>
                <Lifter up label="Dumbbell above the chest, arm almost straight" />
              </Card>
              <figcaption className="mt-2">Arms almost straight</figcaption>
            </figure>
            <figure>
              <Card>
                <Lifter label="Dumbbell beside the chest, elbow bent" />
              </Card>
              <figcaption className="mt-2">At chest level</figcaption>
            </figure>
          </div>
      ) : (
        <Card className="flex justify-center">
          <ExerciseIcon exerciseId={e.exerciseId} className="h-32 w-32" />
        </Card>
      )}

      {e.steps.length > 0 && (
        <Section title="How to do it">
          <Card>
            <ol className="space-y-3.5">
              {e.steps.map((s, i) => (
                <li key={i} className="flex gap-3 text-[15px]">
                  <span className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[9px] bg-surface-2 text-sm font-bold">{i + 1}</span>
                  <span className="pt-0.5">{s}</span>
                </li>
              ))}
            </ol>
          </Card>
        </Section>
      )}

      {(e.commonMistakes.length > 0 || e.rules.length > 0) && (
        <RowCard>
          {e.commonMistakes.length > 0 && (
            <More title="Common mistakes" count={e.commonMistakes.length}>
              <ul className="list-disc space-y-2.5 pb-4 pl-5 text-[15px]">
                {e.commonMistakes.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </More>
          )}
          {e.rules.length > 0 && (
            <More title="What the coach checks" count={e.rules.length}>
              <ul className="space-y-2.5 text-[15px]">
                {e.rules.map((r) => (
                  <li key={r.ruleId} className="flex gap-2.5">
                    <Check aria-hidden="true" className="mt-0.5 h-[18px] w-[18px] shrink-0 text-lime" />
                    <span>
                      {r.message}
                      {CAMERA_NOTE[r.cameraPosition] && <span className="block text-sm text-muted">{CAMERA_NOTE[r.cameraPosition]}</span>}
                    </span>
                  </li>
                ))}
              </ul>
              <details className="pb-2 text-sm text-muted">
                <summary className="flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4">Sources</summary>
                <ul className="space-y-2 pb-2">
                  {sources.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </details>
            </More>
          )}
        </RowCard>
      )}

      {e.liveCoach && (
        <Link to={`/coach?exercise=${e.exerciseId}`} className={cn(buttonVariants({ size: 'lg' }), 'mt-auto')}>
          <Video aria-hidden="true" className="h-6 w-6" />
          Start coaching
        </Link>
      )}
    </div>
  );
}

function More({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <details className="group/more">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2.5 font-semibold [&::-webkit-details-marker]:hidden">
        <span className="flex-1">{title}</span>
        <span className="rounded-[10px] bg-surface-2 px-2.5 py-1 text-sm font-bold">{count}</span>
        <ChevronDown aria-hidden="true" className="h-5 w-5 text-muted transition group-open/more:rotate-180" />
      </summary>
      {children}
    </details>
  );
}
