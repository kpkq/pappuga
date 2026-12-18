import { attemptOk, type Attempt } from '../../../core/types';
import { t } from '../../../core/i18n';
import { TYPO_TITLE, TYPO_TONE, TypoButton, TypoDiff, typoState } from '../../../ui/TypoAccept';
import { cellForms, copulaOf, kindOf, pairOf, type AnyCell, type Kind, type VerbExercise } from '../exercises';
import { cellLabel, cellWho, COPULA_RULE_INFO, KIND_LABELS, whoText } from '../labels';
import type { Verb } from '../types';
import { VerbTable } from './VerbTable';

const note = 'text-sm text-slate-600';

/** Как образуется форма — на примере этого же глагола (формы из таблицы, не правилами). */
function FormationNote({ verb, kind }: { verb: Verb; kind: Kind }) {
  if (kind === 'pol') {
    const pan = cellForms(verb, 'pol:pan')[0];
    return (
      <p className={note}>
        {t({
          ru: 'К незнакомому человеку на «вы» по-польски обращаются в 3 лице: niech pan / pani / państwo + форма «on» / «oni». Не форма «wy» — она для нескольких знакомых. Так же вежливо: proszę + инфинитив: ',
          pl: 'Do nieznajomego zwracamy się w 3. osobie: niech pan / pani / państwo + forma „on” / „oni”. Nie forma „wy” — ta jest dla kilku znajomych. Równie grzecznie: proszę + bezokolicznik: ',
        })}
        <b lang="pl">{pan}</b>, <b lang="pl">proszę {verb.lemma}</b>.
      </p>
    );
  }
  if (kind === 'neg') {
    const pair = pairOf(verb);
    return (
      <p className={note}>
        {t({
          ru: 'Запрет — обычно nie + повелительное несовершенного вида: ',
          pl: 'Zakaz — zwykle nie + tryb rozkazujący aspektu niedokonanego: ',
        })}
        <b lang="pl">{cellForms(verb, 'neg:2sg')[0]}</b> ({pair?.lemma}).{' '}
        {t({
          ru: 'С совершенным видом — предостережение «смотри не…»: ',
          pl: 'Z dokonanym — przestroga: ',
        })}
        <b lang="pl">{cellForms(verb, 'negpf:2sg')[0]}</b>
        {t({
          ru: ' (как Nie zapomnij! — Не забудь!).',
          pl: ' (jak Nie zapomnij!).',
        })}
      </p>
    );
  }
  if (kind === 'gdyby') {
    const m = cellForms(verb, 'gdyby:1sg:m')[0];
    const f = cellForms(verb, 'gdyby:1sg:f')[0];
    return (
      <p className={note}>
        {t({
          ru: '«Если бы» — gdy + окончание лица (-bym, -byś, -by, -byśmy, -byście, -by) + форма прошедшего 3 лица того же рода: ',
          pl: '„Gdyby” — gdy + końcówka osobowa (-bym, -byś, -by, -byśmy, -byście, -by) + forma czasu przeszłego 3. osoby tego samego rodzaju: ',
        })}
        <b lang="pl">{m}</b>, <b lang="pl">{f}</b>.{' '}
        {t({
          ru: '«by» второй раз к глаголу не добавляется.',
          pl: '„by” nie dodaje się drugi raz do czasownika.',
        })}
      </p>
    );
  }
  if (kind === 'imp') {
    const base = cellForms(verb, 'pres:3pl')[0];
    const ty = cellForms(verb, 'imp:2sg')[0];
    if (!base || !ty) return null;
    return (
      <p className={note}>
        {t({
          ru: `Обычно повелительное — это форма «oni» ${verb.aspect === 'pf' ? 'простого будущего' : 'настоящего'} времени без окончания (бывают чередования и исключения): `,
          pl: `Zwykle tryb rozkazujący to forma „oni” ${verb.aspect === 'pf' ? 'czasu przyszłego prostego' : 'czasu teraźniejszego'} bez końcówki (bywają oboczności i wyjątki): `,
        })}
        <b lang="pl">{base}</b> → <b lang="pl">{ty}</b>
        {t({
          ru: '. Для my и wy добавляется -my / -cie, для 3 лица — niech + форма.',
          pl: '. Dla my i wy dochodzi -my / -cie, w 3. osobie — niech + forma.',
        })}
      </p>
    );
  }
  const by = cellForms(verb, 'cond:3sg:m')[0];
  if (!by?.endsWith('by')) return null;
  const past = by.slice(0, -2);
  return (
    <p className={note}>
      {t({
        ru: 'Условное — форма прошедшего времени 3 лица + окончания -bym, -byś, -by, -byśmy, -byście, -by: ',
        pl: 'Tryb przypuszczający — forma czasu przeszłego 3. osoby + końcówki -bym, -byś, -by, -byśmy, -byście, -by: ',
      })}
      <b lang="pl">{past}</b> + bym → <b lang="pl">{past}bym</b>
      {t({
        ru: '. Род и лично-мужская форма — как в прошедшем.',
        pl: '. Rodzaj i forma męskoosobowa — jak w czasie przeszłym.',
      })}
    </p>
  );
}

export function VerbFeedback({
  ex,
  verb,
  attempt,
  onNext,
  onAcceptTypo,
  onUndoTypo,
  readOnly = false,
}: {
  ex: VerbExercise;
  verb: Verb;
  attempt: Attempt;
  onNext: () => void;
  onAcceptTypo: () => void;
  onUndoTypo: () => void;
  readOnly?: boolean;
}) {
  const kind = kindOf(ex.cell) as Kind;
  const copula = copulaOf(ex.copula);
  const typo = readOnly || copula ? null : typoState(attempt);
  const ok = attemptOk(attempt);
  const results = [attempt, ...(attempt.parts ?? [])];
  const tone = typo ? TYPO_TONE[typo] : ok ? 'border-emerald-300 bg-emerald-50' : 'border-rose-300 bg-rose-50';
  const title = typo ? TYPO_TITLE[typo]() : ok ? t({ ru: '✓ Верно', pl: '✓ Dobrze' }) : t({ ru: '✗ Неверно', pl: '✗ Źle' });

  return (
    <div className={`space-y-4 rounded-xl border p-4 sm:p-5 ${tone}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        <span className="flex gap-2">
          <TypoButton attempt={attempt} onAccept={onAcceptTypo} onUndo={onUndoTypo} readOnly={readOnly} />
          <button
            onClick={onNext}
            className="hidden rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 sm:block"
          >
            {readOnly ? t({ ru: 'Вперёд →', pl: 'Dalej →' }) : t({ ru: 'Дальше →', pl: 'Dalej →' })}{' '}
            <kbd className="ml-1 text-xs text-slate-400">Enter</kbd>
          </button>
        </span>
      </div>

      {copula && (
        <div className="space-y-2">
          {!ok && (
            <p>
              {t({ ru: 'Правильно', pl: 'Poprawnie' })}: <b lang="pl">{copula.answer}</b>
              <span className="text-slate-500">
                {' '}
                · {t({ ru: 'твой ответ', pl: 'twoja odpowiedź' })}: <s lang="pl">{attempt.given}</s>
              </span>
            </p>
          )}
          <p className="font-medium">{COPULA_RULE_INFO[copula.rule].title}</p>
          <p className={note}>{COPULA_RULE_INFO[copula.rule].explanation}</p>
        </div>
      )}
      {ex.mode === 'sentence' && (
        <p className="text-sm text-slate-600">
          {t({ ru: 'Здесь нужна форма', pl: 'Tu potrzebna jest forma' })}: <b>{KIND_LABELS[kind]}</b> · <span lang="pl">{whoText(cellWho(ex.cell))}</span>{' '}
          {t({ ru: '— подсказки в предложении подсвечены.', pl: '— wskazówki w zdaniu są podświetlone.' })}
        </p>
      )}
      {ex.mode === 'table' ? (
        <p className="text-sm text-slate-600">
          {t({ ru: 'Верно клеток', pl: 'Dobrze komórek' })}: {results.filter((r) => r.correct).length} / {results.length}
          {results.some((r) => r.diacriticOnly && !r.correct) &&
            ` · ${t({ ru: 'есть ошибки только в диакритике — это тоже ошибка', pl: 'są błędy tylko w diakrytykach — to też błąd' })}`}
        </p>
      ) : copula ? null : !ok || typo ? (
        <div className="space-y-1">
          <p>
            {t({ ru: 'Правильно', pl: 'Poprawnie' })}: <b lang="pl">{cellForms(verb, ex.cell).join(' / ')}</b>
          </p>
          {attempt.givenCategory && !typo && (
            <p className="text-sm text-slate-600">
              <s lang="pl">{attempt.given}</s> — {t({ ru: 'это форма', pl: 'to forma' })}{' '}
              <b>{cellLabel(attempt.givenCategory, verb.aspect)}</b>
            </p>
          )}
          {attempt.diacriticOnly && (
            <p className="text-sm text-slate-600">
              {t({
                ru: 'Отличается только диакритикой — это тоже ошибка.',
                pl: 'Różni się tylko znakami diakrytycznymi — to też błąd.',
              })}
            </p>
          )}
          <TypoDiff attempt={attempt} />
        </div>
      ) : null}

      {!copula && !(ex.mode === 'table' && kind === 'imp') && (
        <VerbTable
          verb={verb}
          kind={kind}
          right={ex.mode === 'table' ? undefined : ex.cell}
          wrong={ex.mode === 'table' || ok ? undefined : (attempt.givenCategory as AnyCell | undefined)}
        />
      )}
      {!copula && <FormationNote verb={verb} kind={kind} />}
    </div>
  );
}
