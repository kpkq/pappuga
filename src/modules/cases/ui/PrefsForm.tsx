import { MultiChoice, PrefRow, PrefsSection, SelectionRows, usePrefs } from '../../../ui/prefsControls';
import { CASES_MODES, PAIRS_FILTER, POS_FILTERS, type PosFilter } from '../exercises';
import { casesPrefs, INTERVAL_PRESETS } from '../prefs';
import { t } from '../../../core/i18n';

/** Раздел «Падежи» на странице настроек. */
export function CasesPrefsForm() {
  const { value, set, reset } = usePrefs(casesPrefs);
  return (
    <PrefsSection title={t({ ru: '🧩 Падежи', pl: '🧩 Przypadki' })} onReset={reset}>
      <SelectionRows value={value} set={set} presets={INTERVAL_PRESETS} itemWord={t({ ru: 'заданий', pl: 'zadań' })} />
      <PrefRow
        label={t({ ru: 'Режимы в настройке подхода', pl: 'Tryby przy ustawianiu serii' })}
        hint={t({ ru: 'Скрытые режимы не показываются при выборе', pl: 'Ukryte tryby nie są pokazywane przy wyborze' })}
      >
        <MultiChoice
          value={value.visibleModes}
          options={CASES_MODES.map((m) => ({ id: m.id, title: m.title }))}
          onChange={(visibleModes) => set({ visibleModes })}
        />
      </PrefRow>
      <PrefRow
        label={t({ ru: 'Части речи по умолчанию', pl: 'Domyślne części mowy' })}
        hint={t({
          ru: 'Что отмечено при открытии настройки подхода; все три — без фильтра; «Словосочетания» — только пары',
          pl: 'Co jest zaznaczone przy otwarciu ustawień serii; wszystkie trzy — bez filtra; „Związki” — tylko pary',
        })}
      >
        <MultiChoice<PosFilter | 'pairs'>
          value={value.defaultPairsOnly ? [PAIRS_FILTER.id] : value.defaultPos}
          options={[...POS_FILTERS, PAIRS_FILTER]}
          onChange={(v) => {
            const prev = value.defaultPairsOnly ? [PAIRS_FILTER.id] : value.defaultPos;
            const added = v.filter((x) => !(prev as string[]).includes(x));
            // «Словосочетания» снимает остальные чипы, любой другой чип снимает «Словосочетания»
            if (added.includes(PAIRS_FILTER.id)) set({ defaultPairsOnly: true });
            else {
              const pos = v.filter((x): x is PosFilter => x !== PAIRS_FILTER.id);
              set(value.defaultPairsOnly ? { defaultPairsOnly: false, defaultPos: added as PosFilter[] } : { defaultPos: pos });
            }
          }}
        />
      </PrefRow>
    </PrefsSection>
  );
}
