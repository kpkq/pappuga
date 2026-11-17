import { Link, NavLink, Route, Routes } from 'react-router-dom';
import HomePage from './pages/HomePage';
import TrainPage from './pages/TrainPage';
import StatsPage from './pages/StatsPage';
import ReferencePage from './pages/ReferencePage';
import SettingsPage from './pages/SettingsPage';
import { ParrotIcon, Wordmark } from './ui/Brand';

const links = [
  { to: '/train', label: 'Тренировка' },
  { to: '/stats', label: 'Статистика' },
  { to: '/rules', label: 'Справочник' },
];

export default function App() {
  return (
    <div className="min-h-screen">
      {/* бело-красная полоска флага сверху */}
      <div className="h-1 bg-white" />
      <div className="h-1 bg-brand-600" />
      <header className="border-b border-slate-200 bg-white">
        <nav className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-sm sm:gap-x-6 sm:text-base">
          <Link to="/" className="flex items-center gap-1.5 sm:mr-2 sm:gap-2" aria-label="Pappuga — на главную">
            <ParrotIcon className="size-7 sm:size-8" />
            <Wordmark className="hidden text-xl min-[400px]:inline" />
          </Link>
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                `border-b-2 py-1 transition ${
                  isActive
                    ? 'border-brand-600 font-medium text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}
          <NavLink
            to="/settings"
            aria-label="Настройки"
            title="Настройки"
            className={({ isActive }) =>
              `ml-auto border-b-2 py-1 transition ${
                isActive
                  ? 'border-brand-600 font-medium text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`
            }
          >
            <span aria-hidden>⚙</span>
            <span className="hidden sm:inline"> Настройки</span>
          </NavLink>
        </nav>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/train" element={<TrainPage />} />
          <Route path="/train/:module" element={<TrainPage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/rules" element={<ReferencePage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      </main>
    </div>
  );
}
