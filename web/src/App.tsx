import { lazy, Suspense, type ReactNode } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ChartLine, Dumbbell, House } from 'lucide-react';
import { useAuth } from './lib/auth';
import { cn } from './components/ui';
import logoSymbol from './assets/logo-symbol.svg';
import HomePage from './pages/HomePage';
import WorkoutsPage from './pages/WorkoutsPage';
import ExercisePage from './pages/ExercisePage';
import ProgressPage from './pages/ProgressPage';
import ProfilePage from './pages/ProfilePage';
import LoginPage from './pages/LoginPage';

// The coach screen pulls in MediaPipe, so load it only when opened.
const CoachPage = lazy(() => import('./pages/CoachPage'));

// Solid icons for the open tab. The door and the chart line are cut out in the colour of the bar.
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

const TABS = [
  { to: '/', label: 'Today', icon: <House className="h-6 w-6" />, solid: <SolidHouse /> },
  { to: '/workouts', label: 'Exercises', icon: <Dumbbell className="h-6 w-6" />, solid: <Dumbbell fill="currentColor" className="h-6 w-6" /> },
  { to: '/progress', label: 'Progress', icon: <ChartLine className="h-6 w-6" />, solid: <SolidChart /> },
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

function TabBar() {
  return (
    <nav aria-label="Main" className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface">
      <div className="mx-auto grid max-w-lg grid-cols-3 px-4 pt-2">
        {TABS.map(({ to, label, icon, solid }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn('flex min-h-[52px] flex-col items-center justify-center gap-1 text-[13px] font-semibold', isActive ? 'text-lime' : 'text-muted hover:text-ink')
            }
          >
            {({ isActive }) => (
              <>
                {isActive ? solid : icon}
                {label}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

function Shell({ children }: { children: ReactNode }) {
  // Coaching, the exercise guide and the profile are focused screens with a back button instead of tabs.
  const tabs = TABS.some((t) => t.to === useLocation().pathname);
  return (
    <>
      <main className={cn('mx-auto flex min-h-dvh max-w-lg flex-col px-[18px]', tabs ? 'pb-28' : 'pb-5')}>{children}</main>
      {tabs && <TabBar />}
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
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Shell>
  );
}
