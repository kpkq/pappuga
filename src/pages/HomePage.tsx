import { Link } from 'react-router-dom';
import { rules, sentences } from '../modules/cases/data';

export default function HomePage() {
  const exceptions = sentences.filter((s) => s.slots.some((sl) => sl.exception)).length;
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Польские падежи</h1>
      <p className="text-slate-600">
        В банке {sentences.length} предложений по {new Set(sentences.flatMap((s) => s.slots.map((sl) => sl.rule))).size}{' '}
        правилам (из {rules.length}), из них с исключениями — {exceptions}.
      </p>
      <Link
        to="/train"
        className="inline-block rounded-lg bg-red-600 px-5 py-3 font-medium text-white hover:bg-red-700"
      >
        Начать тренировку
      </Link>
    </div>
  );
}
