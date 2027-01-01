import { useRef, useState } from 'react';
import { Camera, LoaderCircle, UserRound } from 'lucide-react';
import { useUpdateProfile } from '@/lib/api';
import { cn } from './ui';

const SIZE = 400; // even the most detailed picture then fits the 200 kB request limit of the server

/** Cuts the middle square out of a picture and makes it small enough to store with the profile. */
async function toSquareJpeg(file: File): Promise<string> {
  const img = new Image();
  img.src = URL.createObjectURL(file);
  try {
    await img.decode();
  } catch {
    throw new Error('This file could not be opened as a picture. Try a JPG or PNG.');
  } finally {
    URL.revokeObjectURL(img.src);
  }
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  canvas.getContext('2d')!.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, SIZE, SIZE);
  return canvas.toDataURL('image/jpeg', 0.8);
}

const move = 'transition-all duration-400 ease-[cubic-bezier(0.2,0.9,0.3,1)] motion-reduce:transition-none';
const pill = 'min-h-11 rounded-full px-4 font-semibold disabled:opacity-50';

/** Round profile picture that grows to full width when tapped. Layout from https://21st.dev/@serafimcloud/components/telegram-profile-header */
export function ProfilePhoto({ name, url }: { name: string; url: string | null }) {
  const update = useUpdateProfile();
  const input = useRef<HTMLInputElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [broken, setBroken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const src = url && url !== broken ? url : null;
  const big = expanded && src !== null;

  async function save(photo: () => Promise<string>) {
    setError(null);
    setBusy(true);
    try {
      await update.mutateAsync({ photoUrl: await photo() });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const pick = () => input.current?.click();

  return (
    <div>
      <div className={cn('relative flex flex-col items-center', move, big ? 'pb-0' : 'pb-10')}>
        <button
          type="button"
          aria-label={src ? 'Profile picture' : 'Add profile picture'}
          aria-expanded={src ? big : undefined}
          disabled={busy}
          onClick={src ? () => setExpanded(!big) : pick}
          className={cn('relative flex aspect-square items-center justify-center overflow-hidden bg-surface-2 text-lime', move, big ? 'w-full rounded-[18px]' : 'w-24 rounded-[48px]')}
        >
          {/* Google sends a 96 px picture unless a larger one is asked for. */}
          {src ? <img src={src.replace(/=s96-c$/, '=s512-c')} alt="" referrerPolicy="no-referrer" onError={() => setBroken(src)} className="h-full w-full object-cover" /> : !busy && <UserRound className="h-10 w-10 text-muted" />}
          <span className={cn('absolute inset-x-0 bottom-0 h-28 bg-linear-to-t from-black/70 to-transparent', move, big ? 'opacity-100' : 'opacity-0')} />
          {busy && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/50">
              <LoaderCircle className="h-7 w-7 animate-spin" />
            </span>
          )}
        </button>

        <p className={cn('pointer-events-none absolute max-w-full truncate text-xl font-bold', move, big ? 'bottom-4 left-4 translate-x-0 pr-8' : 'bottom-0 left-1/2 -translate-x-1/2')}>{name}</p>

        {big ? (
          <div className="absolute right-3 top-3 flex gap-2">
            <button type="button" disabled={busy} onClick={() => save(async () => '')} className={cn(pill, 'bg-black/60 text-ink')}>
              Remove
            </button>
            <button type="button" disabled={busy} onClick={pick} className={cn(pill, 'bg-lime text-bg')}>
              Change photo
            </button>
          </div>
        ) : (
          // Sits on the edge of the photo, so it is clear that it changes the photo and not the whole profile.
          <button type="button" disabled={busy} onClick={pick} aria-label={src ? 'Change photo' : 'Add photo'} className="absolute left-1/2 top-[58px] ml-3 grid h-11 w-11 place-items-center transition active:scale-[.92] disabled:opacity-50">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-lime text-bg ring-[3px] ring-bg">
              <Camera aria-hidden="true" className="h-[18px] w-[18px]" />
            </span>
          </button>
        )}
      </div>

      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ''; // so the same picture can be chosen again
          if (file) save(() => toSquareJpeg(file));
        }}
      />
      {error && <p role="alert" className="mt-3 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{error}</p>}
    </div>
  );
}
