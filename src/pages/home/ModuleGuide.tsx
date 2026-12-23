import { Link } from 'react-router-dom';
import { MODULES, trainPath, type ModuleId } from '../../modules/registry';
import { CASES_MODES } from '../../modules/cases/exercises';
import { MODE_ORDER } from '../../modules/verbs/exercises';
import { MODE_INFO } from '../../modules/verbs/labels';
import { t } from '../../core/i18n';

/** Тексты гайда по модулю: что это и что в нём делаешь (SPEC §17). */
const GUIDE: Record<ModuleId, { what: () => string; how: () => string; tip?: () => string }> = {
  cases: {
    what: () =>
      t({
        ru: 'Падежи в живых предложениях. Выбираешь или вписываешь форму слова, а после ответа видишь правило: почему здесь родительный и что его потребовало — предлог, глагол, отрицание или числительное.',
        pl: 'Przypadki w prawdziwych zdaniach. Wybierasz albo wpisujesz formę słowa, a po odpowiedzi widzisz regułę: dlaczego tu jest dopełniacz i czego wymaga — przyimka, czasownika, przeczenia czy liczebnika.',
      }),
    how: () => {
      const names = (extra: boolean) =>
        CASES_MODES.filter((m) => !!m.extra === extra).map((m) => `«${m.title}»`).join(', ');
      return t({
        ru: `Режимы: ${names(false)}, «Две фазы». Дополнительные: ${names(true)}.`,
        pl: `Tryby: ${names(false)}, «Dwie fazy». Dodatkowe: ${names(true)}.`,
      });
    },
    tip: () =>
      t({
        ru: 'Для начала — «Две фазы»: сначала выбираешь форму из четырёх вариантов, потом вписываешь её сам в тех же предложениях. Что-то не даётся — выбери в форме подхода конкретные падежи и правила.',
        pl: 'Na początek — «Dwie fazy»: najpierw wybierasz formę z czterech wariantów, potem wpisujesz ją sam w tych samych zdaniach. Coś nie wychodzi — wybierz w formularzu serii konkretne przypadki i reguły.',
      }),
  },
  chunks: {
    what: () =>
      t({
        ru: 'Чанк — готовая связка слов, которую запоминают и достают из памяти целиком: poproszę rachunek, nie ma sprawy, wydaje mi się, że… Носители не собирают такие фразы по правилам, а говорят готовыми кусками — так и быстрее заговорить.',
        pl: 'Zwrot to gotowe połączenie słów, które zapamiętuje się i przywołuje w całości: poproszę rachunek, nie ma sprawy, wydaje mi się, że… Rodzimi użytkownicy nie składają takich fraz według reguł, tylko mówią gotowymi kawałkami.',
      }),
    how: () =>
      t({
        ru: 'Выбираешь тему — работа, врач, ведомства, мнение и спор… Новая фраза сначала показывается карточкой, потом вставляешь её в пример, а потом пишешь по переводу.',
        pl: 'Wybierasz temat — praca, lekarz, urzędy, wyrażanie opinii… Nowy zwrot najpierw pojawia się na karcie, potem wstawiasz go do przykładu, a potem piszesz go na podstawie tłumaczenia.',
      }),
    tip: () =>
      t({
        ru: 'Начни с темы, которая нужна прямо сейчас.',
        pl: 'Zacznij od tematu, który przyda ci się teraz.',
      }),
  },
  verbs: {
    what: () =>
      t({
        ru: 'Повелительное и условное наклонение — формы, которые строят неуверенно: zrób, nie zamykaj, niech pan usiądzie, zrobiłabym, gdybym miała. И jest / są там, где русское чутьё подводит: drzwi są, pięć krzeseł jest, mamy nie ma.',
        pl: 'Tryb rozkazujący i przypuszczający — formy, przy których łatwo się pomylić: zrób, nie zamykaj, niech pan usiądzie, zrobiłabym, gdybym miała. I jest / są tam, gdzie łatwo o błąd: drzwi są, pięć krzeseł jest, mamy nie ma.',
      }),
    how: () =>
      `${t({ ru: 'Режимы', pl: 'Tryby' })}: ${MODE_ORDER.map((m) => `«${MODE_INFO[m].title}»`).join(', ')}. ` +
      t({
        ru: 'После ответа — таблица форм этого глагола и как образуется форма; в «jest / są» — правило.',
        pl: 'Po odpowiedzi — tabela form tego czasownika i sposób tworzenia formy; w „jest / są” — reguła.',
      }),
  },
  dialogs: {
    what: () =>
      t({
        ru: 'Сценки из жизни: в магазине, у врача, в ведомстве. Вместо некоторых реплик — задание по-русски: что нужно сказать. Выбираешь подходящую реплику или вписываешь её.',
        pl: 'Scenki z życia: w sklepie, u lekarza, w urzędzie. Zamiast niektórych kwestii jest zadanie po rosyjsku: co trzeba powiedzieć. Wybierasz pasującą kwestię albo ją wpisujesz.',
      }),
    how: () =>
      t({
        ru: 'Среди вариантов — ловушки: не тот падеж или предлог, калька с русского, ложный друг, «ty» вместо «Pan / Pani», верно, но не к месту.',
        pl: 'Wśród wariantów są pułapki: zły przypadek albo przyimek, kalka z rosyjskiego, fałszywy przyjaciel, «ty» zamiast «Pan / Pani», poprawnie, ale nie na miejscu.',
      }),
  },
};

/** Карточки модулей: что это, что делаешь, «Начать →», значок «N на повторение». */
export function ModuleGuide({ due }: { due: Partial<Record<ModuleId, number>> }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {MODULES.map((m) => {
        const g = GUIDE[m.id];
        const n = due[m.id] ?? 0;
        return (
          <article key={m.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5">
            <header className="flex items-center gap-3">
              <span className="text-3xl" aria-hidden>
                {m.emoji}
              </span>
              <h3 className="text-lg font-semibold">{m.title}</h3>
              {n > 0 && (
                <span
                  className="ml-auto rounded-full bg-beak-400 px-2.5 py-0.5 text-xs font-medium text-slate-900"
                  title={t({
                    ru: 'Ошибки и задания, которым пора на повторение',
                    pl: 'Błędy i zadania, które czas powtórzyć',
                  })}
                >
                  {n} {t({ ru: 'на повторение', pl: 'do powtórki' })}
                </span>
              )}
            </header>
            <p className="text-sm text-slate-700">{g.what()}</p>
            <p className="text-sm text-slate-500">{g.how()}</p>
            {g.tip && <p className="text-sm text-slate-500">💡 {g.tip()}</p>}
            <Link
              to={trainPath(m.id)}
              className="mt-auto self-start rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              {t({ ru: 'Начать →', pl: 'Zacznij →' })}
            </Link>
          </article>
        );
      })}
    </div>
  );
}
