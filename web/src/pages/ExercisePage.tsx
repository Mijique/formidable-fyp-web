import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Check, Plus, TriangleAlert, Video } from 'lucide-react';
import { useCatalog } from '@/lib/api';
import { buttonVariants, Card, cn, PageHeader, RowCard, Section } from '@/components/ui';
import { ExercisePicture, pictureOf } from '@/components/ExercisePicture';
import { ExerciseIcon } from '@/components/ExerciseIcon';
import { Loading } from '@/components/Loading';
import { MuscleMap } from '@/components/MuscleMap';
import { StepCards } from '@/components/StepCards';
import { shortName } from '@/coach/shared';

const CAMERA_NOTE = { BOTH: '', A_SIDE: 'Needs the phone beside the bench.', B_FOOT_END: 'Needs the phone at the foot end.' } as const;

export default function ExercisePage() {
  const { exerciseId } = useParams();
  const { key } = useLocation();
  const navigate = useNavigate();
  const [openTop, setOpenTop] = useState('');
  const [openRow, setOpenRow] = useState('');
  const query = useCatalog();
  const catalog = query.data;
  if (!catalog) return <Loading queries={[query]} />;
  const e = catalog.exercises.find((x) => x.exerciseId === exerciseId);
  if (!e) return <Navigate to="/workouts" replace />;

  const photo = pictureOf(e.exerciseId);

  return (
    <div className="flex flex-1 flex-col gap-5">
      <PageHeader title={shortName(e.name)} back={{ label: 'Back', onClick: () => (key === 'default' ? navigate(`/workouts?day=${e.splitDay}`) : navigate(-1)) }} />

      {photo ? (
        <ExercisePicture exerciseId={e.exerciseId} className="aspect-4/3 h-auto w-full rounded-[18px]" />
      ) : (
        <Card className="flex justify-center">
          <ExerciseIcon exerciseId={e.exerciseId} className="h-32 w-32" />
        </Card>
      )}

      {/* Closed, the row's own height would add to the gaps; the button stays 56px high for tapping. */}
      <div className={cn('@container', SMOOTH, !openTop && '-my-4')}>
        <RowCard className={cn(SMOOTH, '[&>div>button]:text-[17px] [&>div>button]:font-bold', !openTop && 'bg-transparent px-0')}>
          {/* the avatar is centred in the left half of the card (28px is its padding), so the title sits above the head */}
          <More title="Muscle group" titleClassName={cn(SMOOTH, openTop && 'translate-x-[calc((100cqw-28px)/4-50%)]')} openRow={openTop} onOpen={setOpenTop}>
            <MuscleMap key={e.exerciseId} muscles={e.muscles} />
          </More>
        </RowCard>
      </div>
      <div aria-hidden="true" className="h-px shrink-0 bg-muted/50" />

      {e.steps.length > 0 && (
        <Section title="Instructions">
          <StepCards exerciseId={e.exerciseId} steps={e.steps} />
        </Section>
      )}

      {(e.commonMistakes.length > 0 || e.rules.length > 0) && (
        <RowCard>
          {e.commonMistakes.length > 0 && (
            <More title="Common mistakes" icon={<TriangleAlert aria-hidden="true" className="h-4 w-4 text-yellow-400" />} openRow={openRow} onOpen={setOpenRow}>
              <ol className="mb-4 list-decimal space-y-2.5 rounded-xl bg-surface-2 py-3.5 pl-9 pr-3.5 text-[15px] marker:font-semibold marker:text-lime marker:[font-variant-numeric:normal]">
                {e.commonMistakes.map((m) => (
                  <li key={m} className="pl-1">{m}</li>
                ))}
              </ol>
            </More>
          )}
          {e.rules.length > 0 && (
            <More title="Form checks" openRow={openRow} onOpen={setOpenRow}>
              <ul className="mb-4 space-y-2.5 rounded-xl bg-surface-2 p-3.5 text-[15px]">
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

/** Shared by every moving part of a row, so they start and stop together. */
const SMOOTH = 'transition-all duration-500 ease-in-out motion-reduce:transition-none';

/** One row of an accordion where only one row is open at a time. Design from https://21st.dev/@jatin-yadav05/components/interactive-accordion */
function More({ title, titleClassName, icon, openRow, onOpen, children }: { title: string; titleClassName?: string; icon?: React.ReactNode; openRow: string; onOpen: (title: string) => void; children: React.ReactNode }) {
  const open = openRow === title;
  const row = useRef<HTMLDivElement>(null);
  // The page follows the row while it grows (0.5s), then stays where the user scrolls it.
  useEffect(() => {
    if (!open) return;
    const el = row.current!;
    const grows = new ResizeObserver(() => {
      // Up to 96px below keeps the text clear of Dobby. It grows with the row (56px closed), so the page does not jump.
      el.style.scrollMarginBottom = `${Math.min(96, el.offsetHeight - 56)}px`;
      el.scrollIntoView({ block: 'nearest' });
    });
    grows.observe(el);
    const timer = setTimeout(() => grows.disconnect(), 700);
    return () => {
      clearTimeout(timer);
      grows.disconnect();
    };
  }, [open]);
  return (
    <div ref={row} className="scroll-mt-4">
      <button type="button" aria-expanded={open} onClick={() => onOpen(open ? '' : title)} className="flex min-h-14 w-full items-center gap-2.5 text-left font-semibold">
        <span className="flex flex-1 items-center gap-1.5">
          <span className={titleClassName}>{title}</span>
          <span className={cn(SMOOTH, !open && 'scale-50 opacity-0')}>{icon}</span>
        </span>
        <Plus aria-hidden="true" className={cn('h-5 w-5', SMOOTH, open ? 'rotate-45 text-lime' : 'text-muted')} />
      </button>
      <div inert={!open} className={cn('grid', SMOOTH, open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr] opacity-0')}>
        <div className="overflow-hidden">{children}</div>
      </div>
    </div>
  );
}
