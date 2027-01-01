import { cn } from './ui';
import { ExerciseIcon } from './ExerciseIcon';

const FILES = import.meta.glob<string>('../assets/pictures/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' });
const PICTURES = new Map(Object.entries(FILES).map(([path, url]) => [path.split('/').pop()!.replace(/\.\w+$/, ''), url]));

/** Address of a picture in assets/pictures, by file name without the ending. */
export const pictureOf = (name: string) => PICTURES.get(name);

/** Picture for lists, or a drawing until there is one. */
export function ExercisePicture({ exerciseId, className }: { exerciseId: string; className?: string }) {
  const url = pictureOf(exerciseId);
  return (
    <span aria-hidden="true" className={cn('relative flex h-[78px] w-[104px] shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-lime/60 bg-surface-2 text-muted', className)}>
      {url ? (
        <>
          <img src={url} alt="" className="h-full w-full object-cover saturate-50" />
          <span className="absolute inset-0 bg-lime/25 mix-blend-multiply" />
        </>
      ) : (
        <ExerciseIcon exerciseId={exerciseId} className="h-14 w-14" />
      )}
    </span>
  );
}
