import { t } from '../../../core/i18n';
/** Заглушка статистики, пока нет вкладки «Диалоги» (SPEC §13.7, этап 17). */
export default function DialogsSoon() {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-slate-600">
      <p className="font-medium">{t({ ru: 'Статистика по диалогам скоро будет', pl: 'Statystyki dialogów będą wkrótce' })}</p>
      <p className="mt-1 text-sm text-slate-500">
        {t({
          ru: 'Ответы уже записываются — она появится сразу с историей.',
          pl: 'Odpowiedzi już się zapisują — statystyki pojawią się od razu z historią.',
        })}
      </p>
    </div>
  );
}
