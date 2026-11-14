import { Link } from 'react-router-dom';

/** Заглушка до этапа 11 (SPEC §12.8). */
export default function ChunksTrain() {
  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-6">
      <h1 className="text-xl font-semibold">Чанки — в разработке</h1>
      <p className="max-w-xl text-slate-600">
        Здесь будут готовые польские фразы, сгруппированные по темам (работа, магазин, кафе…), с лестницей упражнений:
        знакомство → выбор → пропуск в предложении → перевод с русского. Статистика покажет, какие фразы не даются.
      </p>
      <Link to="/train/cases" className="inline-block text-brand-700 hover:underline">
        Пока — к падежам →
      </Link>
    </div>
  );
}
