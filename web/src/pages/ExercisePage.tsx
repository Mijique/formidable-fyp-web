import { Link, Navigate, useParams } from 'react-router-dom';
import { useCatalog } from '@/lib/api';
import { buttonVariants, Card, cn, PageHeader, Spinner } from '@/components/ui';
import { Lifter } from '@/components/Lifter';
import { shortName } from '@/coach/shared';

const CAMERA_NOTE = { BOTH: '', A_SIDE: 'Needs the phone beside the bench. ', B_FOOT_END: 'Needs the phone at the foot end. ' } as const;

export default function ExercisePage() {
  const { exerciseId } = useParams();
  const { data: catalog, isLoading, error } = useCatalog();
  if (isLoading) return <Spinner className="mx-auto mt-24" />;
  if (error) return <Card className="mt-24 text-center text-danger">{(error as Error).message}</Card>;
  const e = catalog!.exercises.find((x) => x.exerciseId === exerciseId);
  if (!e) return <Navigate to="/workouts" replace />;

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader title={shortName(e.name)} subtitle={e.muscles} back={{ to: '/workouts', label: 'Back to Exercises' }} />

      {/* The drawing shows a flat bench, so the other exercises go without until they have photos. */}
      {e.exerciseId === 'flat_db_press' && (
        <div className="grid grid-cols-2 gap-4 text-center text-sm font-semibold">
          <figure>
            <Lifter up label="Dumbbell above the chest, arm almost straight" />
            <figcaption className="mt-1.5">Top: arms almost straight, elbows not locked</figcaption>
          </figure>
          <figure>
            <Lifter label="Dumbbell beside the chest, elbow bent" />
            <figcaption className="mt-1.5">Bottom: chest level</figcaption>
          </figure>
        </div>
      )}

      {e.steps.length > 0 && (
        <ol className="space-y-3">
          {e.steps.map((s, i) => (
            <li key={i} className="flex gap-3.5">
              <span className="w-3.5 shrink-0 font-bold text-lime">{i + 1}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
      )}

      <div className="divide-y divide-line border-y border-line empty:hidden">
        {e.commonMistakes.length > 0 && (
          <More title="Common mistakes">
            {e.commonMistakes.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </More>
        )}
        {e.rules.length > 0 && (
          <More title="What the coach checks">
            {e.benchAngleMin != null && e.benchAngleMax != null && <li>Bench angle between {e.benchAngleMin}° and {e.benchAngleMax}°</li>}
            {e.rules.map((r) => (
              <li key={r.ruleId}>
                {r.message}
                <span className="block text-sm text-muted">
                  {CAMERA_NOTE[r.cameraPosition]}Source: {r.source}
                </span>
              </li>
            ))}
          </More>
        )}
      </div>

      {e.liveCoach && (
        <Link to={`/coach?exercise=${e.exerciseId}`} className={cn(buttonVariants({ size: 'lg' }), 'mt-auto')}>
          Start coaching
        </Link>
      )}
    </div>
  );
}

function More({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details>
      <summary className="flex min-h-14 cursor-pointer items-center font-semibold">{title}</summary>
      <ul className="list-disc space-y-3 pb-4 pl-5">{children}</ul>
    </details>
  );
}
