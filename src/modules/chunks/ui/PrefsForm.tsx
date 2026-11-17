import { Choice, PrefRow, PrefsSection, SelectionRows, Toggle, usePrefs } from '../../../ui/prefsControls';
import { CHUNK_INTERVAL_PRESETS, chunkPrefs } from '../prefs';

/** Раздел «Чанки» на странице настроек. */
export function ChunkPrefsForm() {
  const { value, set, reset } = usePrefs(chunkPrefs);
  return (
    <PrefsSection title="💬 Чанки" onReset={reset}>
      <SelectionRows value={value} set={set} presets={CHUNK_INTERVAL_PRESETS} itemWord="фраз" />
      <PrefRow label="Карточка знакомства" hint="Показывать фразу с переводом перед первым упражнением с ней">
        <Toggle label="Карточка знакомства" value={value.autoIntro} onChange={(autoIntro) => set({ autoIntro })} />
      </PrefRow>
      <PrefRow label="Ошибка опускает ступень" hint="Если выключить — после ошибки фраза остаётся на той же ступени">
        <Toggle
          label="Ошибка опускает ступень"
          value={value.errorDropsStage}
          onChange={(errorDropsStage) => set({ errorDropsStage })}
        />
      </PrefRow>
      <PrefRow label="Первые буквы в «Пропуске»" hint="Сразу видны первые буквы слов; иначе — только по лампочке">
        <Toggle
          label="Первые буквы в «Пропуске»"
          value={value.freeFirstLetters}
          onChange={(freeFirstLetters) => set({ freeFirstLetters })}
        />
      </PrefRow>
      <PrefRow
        label="Диакритика"
        hint="Нестрого: ответ, где ошибка только в ą, ę, ł, ó…, засчитывается, но показывается правильное написание"
      >
        <Choice
          value={value.lenientDiacritics ? 'lenient' : 'strict'}
          options={[
            { id: 'strict', title: 'Строго' },
            { id: 'lenient', title: 'Нестрого' },
          ]}
          onChange={(v) => set({ lenientDiacritics: v === 'lenient' })}
        />
      </PrefRow>
    </PrefsSection>
  );
}
