import { lazy, Suspense, useState, type ReactNode } from 'react';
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

/** Floating glass bar with a lens that slides to the open tab. Look from https://21st.dev/@pedro21062014/components/liquid-glass-tab-bar */
function TabBar({ open, away }: { open: number; away: boolean }) {
  return (
    // On Dobby's page the bar stays mounted but hidden, so it can slide out and back in.
    <nav aria-label="Main" inert={away} className={cn('nav pb-safe pointer-events-none fixed inset-x-0 bottom-0 z-30 px-[18px]', away && 'nav-away')}>
      <div className="glass pointer-events-auto relative mx-auto grid max-w-sm grid-cols-4 rounded-full p-1">
        <span aria-hidden="true" className="lens-slide absolute bottom-1 left-1 top-1 w-[calc((100%-0.5rem)/4)]" style={{ transform: `translateX(${open * 100}%)` }}>
          {/* A new key restarts the stretch each time the lens moves. */}
          <span key={open} className="lens block h-full rounded-full" />
        </span>
        {TABS.map(({ to, label, icon, solid }, i) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={cn('relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-full text-[13px] leading-4 font-semibold transition-colors duration-300 focus-visible:-outline-offset-2', i === open ? 'text-lime' : 'text-muted hover:text-ink')}
          >
            {i === open ? solid : icon}
            {label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

/** Dobby floats in a glass bubble at the right side of every page, above the tabs where there are any. */
function DobbyPocket({ tabs, away }: { tabs: boolean; away: boolean }) {
  return (
    <Link
      to="/dobby"
      aria-label="Ask Dobby"
      inert={away}
      className={cn('pocket glass fixed right-3 z-[5] flex h-14 w-14 items-center justify-center rounded-full active:scale-95', tabs && 'pocket-up', away && 'pocket-away')}
    >
      <Dobby className="h-10 w-10" />
    </Link>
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
      {/* The space at the end lets the last button scroll clear of the tabs and Dobby. */}
      <main className={cn('mx-auto flex min-h-dvh max-w-lg flex-col px-[18px]', away ? 'pb-5' : tab >= 0 ? 'pb-[calc(10rem+env(safe-area-inset-bottom))]' : 'pb-[calc(5.25rem+env(safe-area-inset-bottom))]')}>{children}</main>
      <DobbyPocket tabs={tab >= 0} away={away} />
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
