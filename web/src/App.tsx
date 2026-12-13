import { lazy, Suspense, type ReactNode } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { BarChart3, Dumbbell, House, ScanLine, UserRound } from 'lucide-react';
import { useAuth } from './lib/auth';
import { cn, Spinner } from './components/ui';
import HomePage from './pages/HomePage';
import WorkoutsPage from './pages/WorkoutsPage';
import ProgressPage from './pages/ProgressPage';
import ProfilePage from './pages/ProfilePage';
import LoginPage from './pages/LoginPage';

// The coach screen pulls in MediaPipe, so load it only when opened.
const CoachPage = lazy(() => import('./pages/CoachPage'));

const TABS = [
  { to: '/', label: 'Home', icon: House },
  { to: '/workouts', label: 'Workouts', icon: Dumbbell },
  { to: '/coach', label: 'Coach', icon: ScanLine, primary: true },
  { to: '/progress', label: 'Progress', icon: BarChart3 },
  { to: '/profile', label: 'Profile', icon: UserRound },
];

function FullScreenSpinner() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <Spinner className="h-8 w-8" />
    </div>
  );
}

function TabBar() {
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-bg/90 backdrop-blur-xl">
      <div className="mx-auto grid max-w-lg grid-cols-5 px-2 pt-2">
        {TABS.map(({ to, label, icon: Icon, primary }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn('flex flex-col items-center gap-1 py-1 text-[11px] font-semibold transition', isActive ? 'text-lime' : 'text-muted hover:text-ink')
            }
          >
            {({ isActive }) =>
              primary ? (
                <>
                  <span className={cn('-mt-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-lime text-bg glow-lime transition', isActive && 'scale-105')}>
                    <Icon className="h-6 w-6" strokeWidth={2.4} />
                  </span>
                  {label}
                </>
              ) : (
                <>
                  <Icon className="h-6 w-6" strokeWidth={isActive ? 2.4 : 2} />
                  {label}
                </>
              )
            }
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <>
      <main className="mx-auto min-h-dvh max-w-lg px-4 pb-32">{children}</main>
      <TabBar />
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
          <Route path="/coach" element={<CoachPage />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Shell>
  );
}
