import { NavLink, Route, Routes } from 'react-router-dom';
import HomePage from './pages/HomePage';
import TrainPage from './pages/TrainPage';
import StatsPage from './pages/StatsPage';
import RulesPage from './pages/RulesPage';

const links = [
  { to: '/', label: 'Главная' },
  { to: '/train', label: 'Тренировка' },
  { to: '/stats', label: 'Статистика' },
  { to: '/rules', label: 'Правила' },
];

export default function App() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <nav className="mx-auto flex max-w-4xl items-center gap-x-6 gap-y-1 flex-wrap px-4 py-3">
          <span className="font-bold text-red-600">PLapp</span>
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.to === '/'}
              className={({ isActive }) =>
                isActive ? 'font-medium text-slate-900' : 'text-slate-500 hover:text-slate-800'
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/train" element={<TrainPage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/rules" element={<RulesPage />} />
        </Routes>
      </main>
    </div>
  );
}
