import { ExerciseIcon } from './ExerciseIcon';

const FILES = import.meta.glob<string>('../assets/pictures/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' });
const PICTURES = new Map(Object.entries(FILES).map(([path, url]) => [path.split('/').pop()!.replace(/\.\w+$/, ''), url]));

/** Address of a picture in assets/pictures, by file name without the ending. */
export const pictureOf = (name: string) => PICTURES.get(name);

/** Small square picture for lists, or a drawing until there is one. */
export function ExercisePicture({ exerciseId }: { exerciseId: string }) {
  const url = pictureOf(exerciseId);
  if (url) return <img src={url} alt="" className="h-[52px] w-[52px] shrink-0 rounded-xl object-cover" />;
  return (
    <span aria-hidden="true" className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl bg-surface-2 text-muted">
      <ExerciseIcon exerciseId={exerciseId} />
    </span>
  );
}
