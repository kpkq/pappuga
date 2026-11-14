import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { attemptStore } from '../core/attempts/store';
import { rules, sentences } from '../modules/cases/data';

export default function HomePage() {
  const [attemptCount, setAttemptCount] = useState<number | null>(null);
  useEffect(() => {
    attemptStore
      .count()
      .then(setAttemptCount)
      .catch(() => setAttemptCount(null));
  }, []);

  const exceptions = sentences.filter((s) => s.slots.some((sl) => sl.exception)).length;
  const rulesWithData = new Set(sentences.flatMap((s) => s.slots.map((sl) => sl.rule))).size;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Польские падежи</h1>
      <p className="text-slate-600">
        В банке {sentences.length} предложений по {rulesWithData} правилам (из {rules.length}), из них
        с исключениями — {exceptions}.
        {attemptCount !== null && <> Всего ответов: {attemptCount}.</>}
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
