import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { adjectives, lexemes } from '../data';
import { ADJ_COLUMN_LABELS, CASE_LABELS } from '../labels';
import {
  ADJ_COLUMNS,
  adjColumnForms,
  adjForms,
  lexemeForms,
  type AdjColumn,
  type Adjective,
  type Case,
  type GNumber,
} from '../types';
import { AdjectiveTable } from './ParadigmTable';
import { t } from '../../../core/i18n';

const adjBy = new Map(adjectives.map((a) => [a.lemma, a]));
const nounBy = new Map(lexemes.map((l) => [l.lemma, l]));

/** Форма прилагательного из данных (Викисловарь); '?' — слова нет, ловится тестом. */
export const adjForm = (lemma: string, col: AdjColumn, c: Case) => {
  const a = adjBy.get(lemma);
  return (a && adjColumnForms(a, col, c)[0]) ?? '?';
};

/** «nowym domu»: прилагательное + существительное в нужной форме — обе формы из данных. */
export const phrase = (adj: string, noun: string, n: GNumber, c: Case) => {
  const a = adjBy.get(adj);
  const l = nounBy.get(noun);
  if (!a || !l) return '?';
  return `${adjForms(a, l.gender, n, c)[0] ?? '?'} ${lexemeForms(l, n, c)[0] ?? '?'}`;
};

/** Слова, на которые ссылается справочник: прилагательные и существительные (проверяются тестом). */
export const REFERENCE_WORDS = {
  adjectives: ['dobry', 'wysoki', 'ostatni', 'nowy', 'duży', 'młody', 'drogi', 'cichy', 'zły', 'polski', 'długi', 'tani'],
  nouns: ['pies', 'dom', 'szkoła', 'kolega', 'kobieta', 'samochód', 'miasto'],
};

/** Образцы склонения: твёрдая основа, основа на -k/-g, мягкая основа. */
const MODELS: { lemma: string; title: string }[] = [
  { lemma: 'dobry', get title() { return t({ ru: 'Твёрдая основа', pl: 'Temat twardy' }); } },
  { lemma: 'wysoki', get title() { return t({ ru: 'Основа на -k / -g', pl: 'Temat na -k / -g' }); } },
  { lemma: 'ostatni', get title() { return t({ ru: 'Мягкая основа', pl: 'Temat miękki' }); } },
];

const ALTERNATIONS = ['dobry', 'młody', 'drogi', 'wysoki', 'cichy', 'zły', 'duży', 'polski', 'tani'];

export function AdjectivesReference() {
  const navigate = useNavigate();
  const notes: { text: string; ex: string[] }[] = [
    {
      text: 'Винительный м. р. ед. ч.: у одушевлённых (люди, животные) — как родительный, у неодушевлённых — как именительный.',
      ex: [`widzę ${phrase('dobry', 'pies', 'sg', 'B')}`, `widzę ${phrase('nowy', 'dom', 'sg', 'B')}`],
    },
    {
      text: 'Ж. р. ед. ч.: в родительном, дательном и предложном — одна форма на -ej (в русском здесь «-ой»). Винительный и творительный — на -ą.',
      ex: [
        `do ${phrase('nowy', 'szkoła', 'sg', 'D')}`,
        `w ${phrase('nowy', 'szkoła', 'sg', 'Ms')}`,
        `przed ${phrase('nowy', 'szkoła', 'sg', 'N')}`,
      ],
    },
    {
      text: 'Творительный и предложный ед. ч. м. и ср. р. совпадают (-ym / -im); дательный мн. ч. — такой же.',
      ex: [
        `z ${phrase('duży', 'miasto', 'sg', 'N')}`,
        `w ${phrase('duży', 'miasto', 'sg', 'Ms')}`,
        `${phrase('młody', 'kobieta', 'pl', 'C')}`,
      ],
    },
    {
      text: 'Мн. ч. делится на лично-мужской род (мужчины и смешанные группы) и все остальные (женщины, животные, вещи). Различаются только именительный и винительный.',
      ex: [
        phrase('nowy', 'kolega', 'pl', 'M'),
        phrase('nowy', 'kobieta', 'pl', 'M'),
        phrase('nowy', 'samochód', 'pl', 'M'),
        `widzę ${phrase('nowy', 'kolega', 'pl', 'B')}`,
        `widzę ${phrase('nowy', 'kobieta', 'pl', 'B')}`,
      ],
    },
    {
      text: 'После k и g вместо y пишется i, а перед e добавляется i.',
      ex: [adjForm('wysoki', 'sg:n', 'M'), adjForm('wysoki', 'sg:m-anim', 'D'), adjForm('długi', 'pl:other', 'D')],
    },
  ];

  return (
    <article className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-2xl font-bold">{t({ ru: 'Прилагательные', pl: 'Przymiotniki' })}</h2>
        <button
          onClick={() => navigate('/train/cases', { state: { preset: { modes: ['choose-form', 'decline'], pos: ['adj'] } } })}
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          {t({ ru: 'Тренировать прилагательные', pl: 'Ćwicz przymiotniki' })}
        </button>
      </div>
      <p className="text-sm text-slate-600">
        Прилагательное согласуется с существительным в роде, числе и падеже. Столбцы таблицы — как в словаре: в ед. ч.
        четыре рода (м. р. одушевлённый и лично-мужской склоняются одинаково), во мн. ч. — лично-мужской и все
        остальные. Wołacz у прилагательных всегда совпадает с Mianownikiem. Формы — из Викисловаря.
      </p>

      <div className="space-y-5">
        {MODELS.map((m) => {
          const a = adjBy.get(m.lemma);
          if (!a) return null;
          return (
            <section key={m.lemma} className="space-y-2">
              <h3 className="font-semibold">
                {m.title}: {a.lemma} <span className="font-normal text-slate-500">— {a.translation}</span>
              </h3>
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-2">
                <AdjectiveTable adjective={a} />
              </div>
            </section>
          );
        })}
      </div>

      <section className="space-y-2 rounded-xl border border-beak-300 bg-beak-300/20 p-4">
        <h3 className="font-semibold">{t({ ru: 'Запомни', pl: 'Zapamiętaj' })}</h3>
        <ul className="list-disc space-y-2 pl-5 text-sm text-slate-700">
          {notes.map((n) => (
            <li key={n.text}>
              {n.text}
              <div className="mt-0.5 italic text-slate-600">{n.ex.join(' · ')}</div>
            </li>
          ))}
          <li>
            Лично-мужская форма мн. ч. меняет последний согласный основы:
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
              {ALTERNATIONS.map((l) => (
                <span key={l}>
                  {l} → <b>{adjForm(l, 'pl:m-pers', 'M')}</b>
                </span>
              ))}
            </div>
          </li>
        </ul>
      </section>

      <AdjectiveSearch />
    </article>
  );
}

function AdjectiveSearch() {
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const query = q.trim().toLowerCase();
  const matches = useMemo(
    () =>
      query
        ? adjectives.filter((a) => a.lemma.startsWith(query) || a.translation.toLowerCase().includes(query)).slice(0, 24)
        : [],
    [query],
  );
  const shown: Adjective | undefined =
    (picked && adjBy.get(picked)) || adjBy.get(query) || (matches.length === 1 ? matches[0] : undefined);

  return (
    <section className="space-y-3">
      <h3 className="font-semibold">{t({ ru: 'Найти прилагательное', pl: 'Znajdź przymiotnik' })}</h3>
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setPicked(null);
        }}
        placeholder={t({ ru: 'duży или большой', pl: 'duży albo большой' })}
        className="w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2"
        aria-label={t({ ru: 'Поиск прилагательного', pl: 'Wyszukiwanie przymiotnika' })}
      />
      {matches.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {matches.map((a) => (
            <button
              key={a.lemma}
              onClick={() => setPicked(a.lemma)}
              className={`rounded-md px-2 py-0.5 text-sm ${
                shown?.lemma === a.lemma ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {a.lemma}
            </button>
          ))}
        </div>
      )}
      {query && matches.length === 0 && !shown && (
        <p className="text-sm text-slate-500">
          {t({
            ru: `Такого слова нет среди ${adjectives.length} прилагательных тренажёра.`,
            pl: `Nie ma takiego słowa wśród ${adjectives.length} przymiotników trenera.`,
          })}
        </p>
      )}
      {shown && (
        <div className="space-y-2">
          <p>
            <b>{shown.lemma}</b> <span className="text-slate-500">— {shown.translation}</span>
            {shown.rank && <span className="ml-2 text-xs text-slate-400">{t({ ru: `№ ${shown.rank} по частоте`, pl: `nr ${shown.rank} pod względem częstości` })}</span>}
          </p>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-2">
            <AdjectiveTable adjective={shown} />
          </div>
        </div>
      )}
    </section>
  );
}

/** Строка для вкладки падежа: формы образца dobry в этом падеже по столбцам (одинаковые соседние склеены). */
export function AdjectiveCaseLine({ c }: { c: Case }) {
  const parts: { cols: AdjColumn[]; form: string }[] = [];
  for (const col of ADJ_COLUMNS) {
    const form = adjForm('dobry', col, c);
    const last = parts[parts.length - 1];
    if (last && last.form === form && last.cols[0].slice(0, 2) === col.slice(0, 2)) last.cols.push(col);
    else parts.push({ cols: [col], form });
  }
  return (
    <p className="text-sm text-slate-700">
      <span className="text-slate-500">
        {t({
          ru: `Прилагательные (${CASE_LABELS[c].pl.toLowerCase()}, образец dobry): `,
          pl: `Przymiotniki (${CASE_LABELS[c].pl.toLowerCase()}, wzór dobry): `,
        })}
      </span>
      {parts.map((p, i) => (
        <span key={i}>
          {i > 0 && ' · '}
          <b className="text-brand-700">{p.form}</b>{' '}
          <span className="text-slate-500">
            ({p.cols.map((col) => (col.startsWith('pl') ? t({ ru: 'мн. ', pl: '' }) : '') + ADJ_COLUMN_LABELS[col].short).join(', ')})
          </span>
        </span>
      ))}{' '}
      <Link to="/rules?tab=adj" className="text-brand-700 hover:underline">
        {t({ ru: 'все прилагательные →', pl: 'wszystkie przymiotniki →' })}
      </Link>
    </p>
  );
}
