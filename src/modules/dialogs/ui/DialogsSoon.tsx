import { dialogs, themesWithDialogs } from '../data';

/** Заглушка, пока нет экрана прохождения (SPEC §13.7, этап 16). */
export default function DialogsSoon() {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-slate-600">
      <p className="font-medium">Модуль «Диалоги» скоро будет</p>
      <p className="mt-1 text-sm text-slate-500">
        Уже готово диалогов: {dialogs.length}
        {themesWithDialogs.length > 0 && <> — {themesWithDialogs.map((t) => t.title).join(', ')}</>}
      </p>
    </div>
  );
}
