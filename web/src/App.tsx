import { lazy, Suspense, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ChartLine, Dumbbell, House, MapPin } from 'lucide-react';
import { useAuth } from './lib/auth';
import { cn } from './components/ui';
import { Dobby } from './components/Dobby';
import logoSymbol from './assets/logo-symbol.svg';
import HomePage from './pages/HomePage';
import WorkoutsPage from './pages/WorkoutsPage';
import ExercisePage from './pages/ExercisePage';
import ProgressPage from './pages/ProgressPage';
import ProfilePage from './pages/ProfilePage';
import LoginPage from './pages/LoginPage';
import DobbyPage from './pages/DobbyPage';
import GymsPage from './pages/GymsPage';

// The coach screen pulls in MediaPipe, so load it only when opened.
const CoachPage = lazy(() => import('./pages/CoachPage'));

// Solid icons for the open tab. The door, the chart line and the pin's hole are cut out in the colour of the bar.
const SolidHouse = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6" strokeWidth={2} strokeLinejoin="round">
    <path fill="currentColor" stroke="currentColor" d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <path fill="var(--color-surface)" d="M9.5 22v-7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v7z" />
  </svg>
);
const SolidChart = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6" fill="none" strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="2" width="20" height="20" rx="5" fill="currentColor" />
    <path stroke="var(--color-surface)" d="m6.5 15 3.5-4 3.5 3 4-5.5" />
  </svg>
);

const SolidPin = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6" strokeWidth={2} strokeLinejoin="round">
    <path fill="currentColor" stroke="currentColor" d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
    <circle cx="12" cy="10" r="3" fill="var(--color-surface)" />
  </svg>
);

const TABS = [
  { to: '/', label: 'Today', icon: <House className="h-6 w-6" />, solid: <SolidHouse /> },
  { to: '/workouts', label: 'Exercises', icon: <Dumbbell className="h-6 w-6" />, solid: <Dumbbell fill="currentColor" className="h-6 w-6" /> },
  { to: '/progress', label: 'Progress', icon: <ChartLine className="h-6 w-6" />, solid: <SolidChart /> },
  { to: '/gyms', label: 'Explore', icon: <MapPin className="h-6 w-6" />, solid: <SolidPin /> },
];

function FullScreenSpinner() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      {/* The ring turns around the logo, so both share the exact middle of the screen. */}
      <div role="status" aria-label="Loading" className="relative flex h-40 w-40 items-center justify-center">
        <span className="absolute inset-0 animate-spin rounded-full border-4 border-surface-2 border-t-lime" />
        <img src={logoSymbol} alt="" className="h-[88px] w-[88px]" />
      </div>
    </div>
  );
}

const FLOW_MS = 700;
const flow = (at: number, x: number, w: number, h: number, easing = 'ease-in-out'): Keyframe => ({ offset: at, transform: `translate(${x - w / 2}px, ${32 - h / 2}px)`, width: `${w}px`, height: `${h}px`, easing });

/** The lens shrinks to a drop, runs along the bar (x: its middle, w: its width) and fills Dobby's circle. A smaller drop trails behind it; the "goo" filter joins the two. */
const headFrames = (x: number, w: number, dobby: number) => [
  flow(0, x, w, 56),
  flow(0.24, x, 24, 30),
  flow(0.34, x - 3, 28, 24, 'ease-in'),
  flow(0.6, x + (dobby - x) * 0.6, 44, 18, 'linear'),
  flow(0.76, dobby - 8, 34, 24, 'ease-out'),
  flow(0.88, dobby, 60, 52),
  flow(1, dobby, 56, 56),
];
const tailFrames = (x: number, dobby: number) => [
  flow(0, x, 16, 16),
  flow(0.34, x - 3, 16, 16, 'ease-in'),
  flow(0.6, Math.max(x, x + (dobby - x) * 0.6 - 30), 26, 12, 'linear'),
  flow(0.76, dobby - 36, 24, 12, 'ease-in'),
  flow(0.9, dobby, 14, 14),
  flow(1, dobby, 14, 14),
];

/** Floating glass bar with a lens that slides to the open tab. Look from https://21st.dev/@pedro21062014/components/liquid-glass-tab-bar */
function TabBar({ open, away }: { open: number; away: boolean }) {
  const bar = useRef<HTMLDivElement>(null);
  const lens = useRef<HTMLSpanElement>(null);
  const dobby = useRef<HTMLAnchorElement>(null);
  const head = useRef<HTMLSpanElement>(null);
  const tail = useRef<HTMLSpanElement>(null);
  const wasAway = useRef(away);
  useLayoutEffect(() => {
    const el = bar.current!;
    const moved = away !== wasAway.current;
    wasAway.current = away;
    // Puts the open tab in the middle; the browser stops at both ends.
    if (!away) el.scrollTo({ left: ((open + 0.5) * el.scrollWidth) / TABS.length - el.clientWidth / 2, behavior: moved ? 'instant' : 'auto' });
    if (!moved || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const w = (el.scrollWidth - 8) / TABS.length;
    // If the tab was swiped out of view, the drop starts from the nearest end of the bar.
    const x = Math.min(Math.max(4 + (open + 0.5) * w - el.scrollLeft, w / 2), el.clientWidth - w / 2);
    const circle = dobby.current!.offsetLeft + 32;
    const timing: KeyframeAnimationOptions = { duration: FLOW_MS, direction: away ? 'normal' : 'reverse', fill: away ? 'forwards' : 'none' };
    const running = [
      head.current!.animate(headFrames(x, w, circle), timing),
      tail.current!.animate(tailFrames(x, circle), timing),
      // Dobby's circle bulges as the drop passes its edge.
      dobby.current!.animate([{ transform: 'none', offset: 0.66 }, { transform: 'scale(1.1, 0.93)', offset: 0.8 }, { transform: 'scale(0.97, 1.04)', offset: 0.92 }, { transform: 'none' }], { ...timing, fill: 'none' }),
    ];
    if (!away) running.push(lens.current!.animate({ opacity: [0, 0] }, FLOW_MS));
    return () => running.forEach((a) => a.cancel());
  }, [open, away]);
  return (
    // On Dobby's page the bar stays mounted but hidden, so the lens can flow into Dobby's circle and back out.
    <nav aria-label="Main" inert={away} className={cn('nav pb-safe pointer-events-none fixed inset-x-0 bottom-0 z-30 px-[18px]', away && 'nav-away')}>
      <div className="pointer-events-auto relative mx-auto flex max-w-sm gap-2">
        {/* Three tabs fit in the bar; swipe for the rest. */}
        <div className="relative min-w-0 flex-1">
          <div
            ref={bar}
            className="glass no-scrollbar snap-x snap-mandatory scroll-px-1 overflow-x-auto overscroll-x-contain scroll-smooth rounded-full motion-reduce:scroll-auto"
          >
            <div className="relative grid w-[133.33%] grid-cols-4 p-1">
              <span ref={lens} aria-hidden="true" className={cn('lens-slide absolute bottom-1 left-1 top-1 w-[calc((100%-0.5rem)/4)]', away && 'opacity-0')} style={{ transform: `translateX(${open * 100}%)` }}>
                {/* A new key restarts the stretch each time the lens moves. */}
                <span key={open} className="lens block h-full rounded-full" />
              </span>
              {TABS.map(({ to, label, icon, solid }, i) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  className={cn('relative flex min-h-14 snap-start flex-col items-center justify-center gap-0.5 rounded-full text-[13px] leading-4 font-semibold transition-colors duration-300 focus-visible:-outline-offset-2', i === open && !away ? 'text-lime' : 'text-muted hover:text-ink')}
                >
                  {i === open && !away ? solid : icon}
                  {label}
                </NavLink>
              ))}
            </div>
          </div>
          {/* Shows which of the four pages is open. */}
          <div aria-hidden="true" className="page-track pointer-events-none absolute -top-[13px] left-1/2 h-[5px] w-20 -translate-x-1/2 overflow-hidden rounded-full">
            <span className="page-thumb lens-slide block h-full w-1/4 rounded-full" style={{ transform: `translateX(${open * 100}%)` }} />
          </div>
        </div>
        <Link ref={dobby} to="/dobby" aria-label="Ask Dobby" className="glass flex h-16 w-16 shrink-0 items-center justify-center rounded-full transition active:scale-95">
          <Dobby className="h-11 w-11" />
        </Link>
        <div aria-hidden="true" className="goo pointer-events-none absolute inset-0">
          <span ref={head} className="absolute left-0 top-0 rounded-full bg-white" />
          <span ref={tail} className="absolute left-0 top-0 rounded-full bg-white" />
        </div>
        <svg aria-hidden="true" className="absolute h-0 w-0">
          {/* Blur then sharpen melts close drops together; the drop gets a faint fill and a bright edge like the lens. */}
          <filter id="goo" x="-5%" y="-30%" width="110%" height="160%" colorInterpolationFilters="sRGB">
            <feGaussianBlur stdDeviation="4" />
            <feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 18 -8" result="drop" />
            <feMorphology radius="1" result="inside" />
            <feComposite in="drop" in2="inside" operator="out" result="edge" />
            <feComponentTransfer in="inside" result="fill"><feFuncA type="linear" slope="0.09" /></feComponentTransfer>
            <feComponentTransfer in="edge" result="rim"><feFuncA type="linear" slope="0.32" /></feComponentTransfer>
            <feMerge><feMergeNode in="fill" /><feMergeNode in="rim" /></feMerge>
          </filter>
        </svg>
      </div>
    </nav>
  );
}

function Shell({ children }: { children: ReactNode }) {
  // Coaching, the exercise guide and the profile are focused screens with a back button instead of tabs.
  const { pathname } = useLocation();
  const tab = TABS.findIndex((t) => t.to === pathname);
  const away = pathname === '/dobby';
  const [open, setOpen] = useState(0);
  if (tab >= 0 && tab !== open) setOpen(tab);
  return (
    <>
      <main className={cn('mx-auto flex min-h-dvh max-w-lg flex-col px-[18px]', tab >= 0 ? 'pb-28' : 'pb-5')}>{children}</main>
      {(tab >= 0 || away) && <TabBar open={open} away={away} />}
    </>
  );
}

export default function App() {
  const { ready, signedIn } = useAuth();
  if (!ready) return <FullScreenSpinner />;
  if (!signedIn) return <LoginPage />;
  return (
    <Shell>
      <Suspense fallback={<FullScreenSpinner />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/workouts" element={<WorkoutsPage />} />
          <Route path="/workouts/:exerciseId" element={<ExercisePage />} />
          <Route path="/coach" element={<CoachPage />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/dobby" element={<DobbyPage />} />
          <Route path="/gyms" element={<GymsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Shell>
  );
}
