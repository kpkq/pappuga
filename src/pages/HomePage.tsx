import { useState } from 'react';
import { Link } from 'react-router-dom';
import { loadActiveSession } from '../modules/cases/activeSession';
import { chunkSession } from '../modules/chunks/activeSession';
import { verbSession } from '../modules/verbs/activeSession';
import { ParrotIcon, Wordmark } from '../ui/Brand';
import { t } from '../core/i18n';
import { ModuleGuide } from './home/ModuleGuide';
import { Faq, HowItWorks } from './home/HowItWorks';
import { DemoReel } from './home/DemoReel';
import { useDueCounts } from './home/useDueCounts';

/** Главная — гайд: что есть и как пользоваться. Заданий и полосок прогресса здесь нет (SPEC §17). */
export default function HomePage() {
  const [active] = useState(() => loadActiveSession());
  const [activeChunks] = useState(() => chunkSession.load());
  const [activeVerbs] = useState(() => verbSession.load());
  const due = useDueCounts();
  const unfinished = [
    { s: active, to: '/train/cases', title: t({ ru: 'Падежи', pl: 'Przypadki' }) },
    { s: activeChunks, to: '/train/chunks', title: t({ ru: 'Чанки', pl: 'Zwroty' }) },
    { s: activeVerbs, to: '/train/verbs', title: t({ ru: 'Глаголы', pl: 'Czasowniki' }) },
  ].filter((u) => u.s);

  return (
    <div className="space-y-10">
      {unfinished.length > 0 && (
        <div className="space-y-3">
          {unfinished.map(({ s, to, title }) => (
            <Link
              key={to}
              to={to}
              className="flex items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4 hover:border-brand-500"
            >
              <span>
                <span className="block font-medium">
                  {t({ ru: 'Незаконченный подход', pl: 'Niedokończona seria' })} · {title}
                </span>
                <span className="text-sm text-slate-600">
                  {t({
                    ru: `Отвечено ${s!.attempts.length} из ${s!.exercises.length}`,
                    pl: `Odpowiedzi: ${s!.attempts.length} z ${s!.exercises.length}`,
                  })}
                </span>
              </span>
              <span className="rounded-lg bg-brand-600 px-4 py-2 font-medium text-white">
                {t({ ru: 'Продолжить →', pl: 'Kontynuuj →' })}
              </span>
            </Link>
          ))}
        </div>
      )}

      <section className="relative overflow-hidden rounded-2xl bg-brand-700 px-6 py-8 text-white sm:px-10">
        {/* декоративные «перья» */}
        <div className="pointer-events-none absolute -right-10 -top-10 size-48 rounded-full bg-brand-500/40" />
        <div className="pointer-events-none absolute -bottom-16 right-24 size-40 rounded-full bg-white/10" />

        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
          <div className="relative shrink-0 self-start">
            <div className="rounded-full bg-white p-3 shadow-lg">
              <ParrotIcon className="size-20" />
            </div>
            <div className="absolute -right-24 -top-2 rounded-xl rounded-bl-none bg-white px-3 py-1.5 text-sm font-medium text-brand-800 shadow">
              Dzień dobry!
            </div>
          </div>
          <div className="space-y-3">
            <h1 className="rounded-lg bg-white px-3 py-1 text-4xl shadow-sm sm:inline-block">
              <Wordmark />
            </h1>
            <p className="text-xl font-semibold">Powtarzaj jak papuga — rozumiej jak Polak.</p>
            <p className="max-w-xl text-brand-100">
              {t({
                ru: 'Тренажёр польской грамматики для русскоязычных: падежи, готовые фразы, глаголы и диалоги. После каждого ответа — разбор по правилу, а ошибки возвращаются на повторение.',
                pl: 'Trener gramatyki polskiej dla rosyjskojęzycznych: przypadki, gotowe zwroty, czasowniki i dialogi. Po każdej odpowiedzi — omówienie według reguły, a błędy wracają do powtórki.',
              })}
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/train" className="rounded-lg bg-white px-5 py-3 font-semibold text-brand-700 shadow hover:bg-brand-50">
                {t({ ru: 'Начать тренировку →', pl: 'Zacznij trening →' })}
              </Link>
              <a href="#how" className="rounded-lg px-5 py-3 font-medium text-white ring-1 ring-white/60 hover:bg-white/10">
                {t({ ru: 'Как это работает ↓', pl: 'Jak to działa ↓' })}
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t({ ru: 'С чего начать', pl: 'Od czego zacząć' })}</h2>
        <ModuleGuide due={due} />
      </section>

      <section id="how" className="scroll-mt-4 space-y-4">
        <h2 className="text-lg font-semibold">{t({ ru: 'Как это работает', pl: 'Jak to działa' })}</h2>
        <HowItWorks />
        <DemoReel />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t({ ru: 'Вопросы', pl: 'Pytania' })}</h2>
        <Faq />
      </section>
    </div>
  );
}
