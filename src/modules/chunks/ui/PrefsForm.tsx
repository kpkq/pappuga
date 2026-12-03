import { Choice, PrefRow, PrefsSection, SelectionRows, Toggle, usePrefs } from '../../../ui/prefsControls';
import { CHUNK_INTERVAL_PRESETS, chunkPrefs } from '../prefs';
import { t } from '../../../core/i18n';

/** Раздел «Чанки» на странице настроек. */
export function ChunkPrefsForm() {
  const { value, set, reset } = usePrefs(chunkPrefs);
  return (
    <PrefsSection title={t({ ru: '💬 Чанки', pl: '💬 Zwroty' })} onReset={reset}>
      <SelectionRows value={value} set={set} presets={CHUNK_INTERVAL_PRESETS} itemWord={t({ ru: 'фраз', pl: 'zwrotów' })} />
      <PrefRow
        label={t({ ru: 'Карточка знакомства', pl: 'Karta zapoznawcza' })}
        hint={t({
          ru: 'Показывать фразу с переводом перед первым упражнением с ней',
          pl: 'Pokazuj zwrot z tłumaczeniem przed pierwszym ćwiczeniem z nim',
        })}
      >
        <Toggle
          label={t({ ru: 'Карточка знакомства', pl: 'Karta zapoznawcza' })}
          value={value.autoIntro}
          onChange={(autoIntro) => set({ autoIntro })}
        />
      </PrefRow>
      <PrefRow
        label={t({ ru: 'Ошибка опускает ступень', pl: 'Błąd obniża poziom' })}
        hint={t({
          ru: 'Если выключить — после ошибки фраза остаётся на той же ступени',
          pl: 'Po wyłączeniu zwrot po błędzie zostaje na tym samym poziomie',
        })}
      >
        <Toggle
          label={t({ ru: 'Ошибка опускает ступень', pl: 'Błąd obniża poziom' })}
          value={value.errorDropsStage}
          onChange={(errorDropsStage) => set({ errorDropsStage })}
        />
      </PrefRow>
      <PrefRow
        label={t({ ru: 'Первые буквы в «Пропуске»', pl: 'Pierwsze litery w „Luce”' })}
        hint={t({
          ru: 'Сразу видны первые буквы слов; иначе — только по лампочке',
          pl: 'Pierwsze litery słów widać od razu; inaczej — tylko po kliknięciu żarówki',
        })}
      >
        <Toggle
          label={t({ ru: 'Первые буквы в «Пропуске»', pl: 'Pierwsze litery w „Luce”' })}
          value={value.freeFirstLetters}
          onChange={(freeFirstLetters) => set({ freeFirstLetters })}
        />
      </PrefRow>
      <PrefRow
        label={t({ ru: 'Диакритика', pl: 'Znaki diakrytyczne' })}
        hint={t({
          ru: 'Нестрого: ответ, где ошибка только в ą, ę, ł, ó…, засчитывается, но показывается правильное написание',
          pl: 'Łagodnie: odpowiedź z błędem tylko w ą, ę, ł, ó… jest zaliczana, ale pokazujemy poprawną pisownię',
        })}
      >
        <Choice
          value={value.lenientDiacritics ? 'lenient' : 'strict'}
          options={[
            { id: 'strict', title: t({ ru: 'Строго', pl: 'Ściśle' }) },
            { id: 'lenient', title: t({ ru: 'Нестрого', pl: 'Łagodnie' }) },
          ]}
          onChange={(v) => set({ lenientDiacritics: v === 'lenient' })}
        />
      </PrefRow>
    </PrefsSection>
  );
}
