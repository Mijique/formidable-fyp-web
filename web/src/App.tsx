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

const TABS = [
  { to: '/', label: 'Today', icon: House },
  { to: '/workouts', label: 'Exercises', icon: Dumbbell },
  { to: '/progress', label: 'Progress', icon: ChartLine },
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
        {TABS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn('flex min-h-[52px] flex-col items-center justify-center gap-1 text-[13px] font-semibold', isActive ? 'text-lime' : 'text-muted hover:text-ink')
            }
          >
            <Icon className="h-6 w-6" />
            {label}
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
