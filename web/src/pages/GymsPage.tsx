import { useState, type FormEvent } from 'react';
import { LocateFixed, Search } from 'lucide-react';
import { Button, PageHeader } from '@/components/ui';

/** Gyms on Google's own embedded map: no API key, and tapping a pin shows the gym. */
export default function GymsPage() {
  // Starts on Kuala Lumpur: without a place, Google may guess wrong and show open sea.
  const [search, setSearch] = useState('q=gym&ll=3.139,101.687&z=13');
  const [place, setPlace] = useState('');
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');

  const searchPlace = (e: FormEvent) => {
    e.preventDefault();
    if (!place.trim()) return;
    setError('');
    setSearch(`q=${encodeURIComponent(`gym near ${place.trim()}`)}`);
  };

  const locate = () => {
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        setPlace('');
        // Three decimals is about 100 m: enough to find a gym without sending the exact address.
        setSearch(`q=gym&ll=${coords.latitude.toFixed(3)},${coords.longitude.toFixed(3)}&z=14`);
      },
      ({ code, PERMISSION_DENIED }) => {
        setLocating(false);
        setError(code === PERMISSION_DENIED ? 'Location is blocked. Allow it for this site in your browser settings, or search for a place.' : 'Your location was not found. Try again, or search for a place.');
      },
      { timeout: 15_000, maximumAge: 60_000 },
    );
  };

  return (
    <div className="flex flex-1 flex-col gap-4">
      <PageHeader title="Find a gym" />
      {/* Design from https://21st.dev/@larsen66/components/border-beam-search */}
      <form role="search" className="relative flex h-[52px] items-center rounded-full border border-line bg-surface transition focus-within:border-lime" onSubmit={searchPlace}>
        <span aria-hidden="true" className="pointer-events-none absolute -inset-px overflow-hidden rounded-full">
          <span className="beam" />
        </span>
        <button type="submit" aria-label="Search" className="relative grid h-full w-[52px] shrink-0 place-items-center rounded-full text-lime transition active:scale-[.92]">
          <Search aria-hidden="true" className="h-[22px] w-[22px]" />
        </button>
        <input
          value={place}
          onChange={(e) => setPlace(e.target.value)}
          aria-label="Town or area"
          placeholder="Town or area"
          maxLength={100}
          enterKeyHint="search"
          autoComplete="off"
          className="relative h-full min-w-0 flex-1 rounded-r-full bg-transparent pr-5 text-[17px] text-ink outline-none placeholder:text-muted"
        />
      </form>
      <Button variant="secondary" loading={locating} onClick={locate}>
        {!locating && <LocateFixed aria-hidden="true" className="h-5 w-5" />}
        Use my location
      </Button>
      {error && (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-[15px] text-danger">
          {error}
        </p>
      )}
      <iframe key={search} title="Map of gyms" src={`https://www.google.com/maps?${search}&hl=en&output=embed`} className="min-h-[400px] w-full flex-1 rounded-[18px] bg-surface" />
      <p className="text-sm text-muted">Your search or approximate location is sent to Google Maps. Formidable does not save it.</p>
    </div>
  );
}
