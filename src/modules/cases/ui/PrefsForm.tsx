import { MultiChoice, PrefRow, PrefsSection, SelectionRows, usePrefs } from '../../../ui/prefsControls';
import { CASES_MODES, POS_FILTERS } from '../exercises';
import { casesPrefs, INTERVAL_PRESETS } from '../prefs';

/** Раздел «Падежи» на странице настроек. */
export function CasesPrefsForm() {
  const { value, set, reset } = usePrefs(casesPrefs);
  return (
    <PrefsSection title="🧩 Падежи" onReset={reset}>
      <SelectionRows value={value} set={set} presets={INTERVAL_PRESETS} itemWord="заданий" />
      <PrefRow label="Режимы в настройке подхода" hint="Скрытые режимы не показываются при выборе">
        <MultiChoice
          value={value.visibleModes}
          options={CASES_MODES.map((m) => ({ id: m.id, title: m.title }))}
          onChange={(visibleModes) => set({ visibleModes })}
        />
      </PrefRow>
      <PrefRow label="Части речи по умолчанию" hint="Что отмечено при открытии настройки подхода; все три — без фильтра">
        <MultiChoice
          value={value.defaultPos}
          options={POS_FILTERS}
          onChange={(defaultPos) => set({ defaultPos })}
        />
      </PrefRow>
    </PrefsSection>
  );
}
