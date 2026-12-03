import { useRef, useState } from 'react';
import { attemptStore } from '../core/attempts/store';
import { backupFileName, isBackupKey, makeBackup, parseBackup, type Backup } from '../core/backup';
import { CasesPrefsForm } from '../modules/cases/ui/PrefsForm';
import { ChunkPrefsForm } from '../modules/chunks/ui/PrefsForm';
import { AUTO_ADVANCE_CHOICES, applyFontSize, FONT_SIZES, uiPrefs } from '../ui/prefs';
import { Choice, PrefRow, PrefsSection, Toggle, usePrefs } from '../ui/prefsControls';
import { getLang, t, tp } from '../core/i18n';

/** Настройки (SPEC §10, этап 13): разделы модулей, интерфейс, резервная копия. */
export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t({ ru: 'Настройки', pl: 'Ustawienia' })}</h1>
        <p className="text-sm text-slate-500">
          {t({
            ru: 'Сохраняются сразу и только в этом браузере. Действуют со следующего подхода.',
            pl: 'Zapisują się od razu i tylko w tej przeglądarce. Działają od następnej serii.',
          })}
        </p>
      </div>
      <CasesPrefsForm />
      <ChunkPrefsForm />
      <UiPrefsForm />
      <BackupSection />
    </div>
  );
}

function UiPrefsForm() {
  const { value, set, reset } = usePrefs(uiPrefs);
  return (
    <PrefsSection
      title={t({ ru: '🖥️ Интерфейс', pl: '🖥️ Interfejs' })}
      onReset={() => {
        reset();
        applyFontSize('normal');
      }}
    >
      <PrefRow
        label={t({ ru: 'Автопереход', pl: 'Automatyczne przejście' })}
        hint={t({
          ru: 'После верного ответа — сразу к следующему заданию',
          pl: 'Po poprawnej odpowiedzi — od razu do następnego zadania',
        })}
      >
        <Choice
          value={value.autoAdvance}
          options={AUTO_ADVANCE_CHOICES.map((n) => ({
            id: n,
            title: n ? t({ ru: `через ${n} с`, pl: `po ${n} s` }) : t({ ru: 'Выкл', pl: 'Wył.' }),
          }))}
          onChange={(autoAdvance) => set({ autoAdvance })}
        />
      </PrefRow>
      <PrefRow
        label={t({ ru: 'Кнопки ą ć ę ł…', pl: 'Przyciski ą ć ę ł…' })}
        hint={t({
          ru: 'Польские буквы под полем ввода — если их нет на клавиатуре',
          pl: 'Polskie litery pod polem wpisywania — jeśli nie masz ich na klawiaturze',
        })}
      >
        <Toggle
          label={t({ ru: 'Кнопки польских букв', pl: 'Przyciski polskich liter' })}
          value={value.polishKeys}
          onChange={(polishKeys) => set({ polishKeys })}
        />
      </PrefRow>
      <PrefRow label={t({ ru: 'Размер текста', pl: 'Rozmiar tekstu' })}>
        <Choice
          value={value.fontSize}
          options={FONT_SIZES}
          onChange={(fontSize) => {
            set({ fontSize });
            applyFontSize(fontSize);
          }}
        />
      </PrefRow>
    </PrefsSection>
  );
}

function readStorage(): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && isBackupKey(k)) out[k] = localStorage.getItem(k) ?? '';
    }
  } catch {
    /* хранилище недоступно — только попытки */
  }
  return out;
}

type Status = { kind: 'ok' | 'error'; text: string } | null;

function BackupSection() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  const download = async () => {
    try {
      const backup = makeBackup(await attemptStore.all(), readStorage());
      const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = backupFileName();
      a.click();
      URL.revokeObjectURL(url);
      const n = backup.attempts.length;
      setStatus({
        kind: 'ok',
        text: `${t({ ru: 'Копия сохранена', pl: 'Kopia zapisana' })}: ${n} ${tp(n, {
          ru: ['ответ', 'ответа', 'ответов'],
          pl: ['odpowiedź', 'odpowiedzi', 'odpowiedzi'],
        })}.`,
      });
    } catch {
      setStatus({
        kind: 'error',
        text: t({ ru: 'Не удалось прочитать статистику для копии.', pl: 'Nie udało się odczytać statystyk do kopii.' }),
      });
    }
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setConfirmReplace(false);
    const parsed = parseBackup(await file.text());
    if (fileRef.current) fileRef.current.value = '';
    if (!parsed.ok) {
      setPending(null);
      setStatus({ kind: 'error', text: parsed.error });
      return;
    }
    setPending(parsed.backup);
    setStatus(null);
  };

  const apply = async (mode: 'merge' | 'replace') => {
    if (!pending) return;
    setBusy(true);
    try {
      if (mode === 'replace') {
        await attemptStore.clear();
        for (const k of Object.keys(readStorage())) localStorage.removeItem(k);
        for (const [k, v] of Object.entries(pending.storage)) localStorage.setItem(k, v);
      } else {
        // настройки и отметки из копии — только те, которых здесь ещё нет
        const here = readStorage();
        for (const [k, v] of Object.entries(pending.storage)) if (!(k in here)) localStorage.setItem(k, v);
      }
      await attemptStore.bulkPut(pending.attempts);
      // перезагрузка: статусы, настройки и размер текста подхватятся заново
      window.location.reload();
    } catch {
      setBusy(false);
      setStatus({
        kind: 'error',
        text: t({
          ru: 'Не удалось записать копию. Данные могли загрузиться частично — попробуй ещё раз.',
          pl: 'Nie udało się zapisać kopii. Dane mogły wczytać się częściowo — spróbuj jeszcze raz.',
        }),
      });
    }
  };

  const date = pending?.exportedAt
    ? new Date(pending.exportedAt).toLocaleString(getLang() === 'pl' ? 'pl-PL' : 'ru-RU')
    : t({ ru: 'неизвестно', pl: 'nieznana' });

  return (
    <PrefsSection title={t({ ru: '💾 Резервная копия', pl: '💾 Kopia zapasowa' })}>
      <PrefRow
        label={t({ ru: 'Скачать копию', pl: 'Pobierz kopię' })}
        hint={t({
          ru: 'Все ответы, настройки и «Уже знаю» — одним файлом. Чтобы не потерять статистику или перенести на другое устройство',
          pl: 'Wszystkie odpowiedzi, ustawienia i „Już znam” w jednym pliku. Żeby nie stracić statystyk albo przenieść je na inne urządzenie',
        })}
      >
        <button
          onClick={download}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
        >
          {t({ ru: 'Скачать копию', pl: 'Pobierz kopię' })}
        </button>
      </PrefRow>
      <PrefRow
        label={t({ ru: 'Загрузить копию', pl: 'Wczytaj kopię' })}
        hint={t({
          ru: 'Файл pappuga-….json, скачанный здесь или на другом устройстве',
          pl: 'Plik pappuga-….json pobrany tutaj albo na innym urządzeniu',
        })}
      >
        <div className="w-full space-y-3">
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => pick(e.target.files?.[0])}
            className="block text-sm file:mr-3 file:rounded-lg file:border file:border-slate-300 file:bg-white file:px-3 file:py-1.5 file:text-sm hover:file:border-slate-400"
          />
          {pending && (
            <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
              <p>
                {t({ ru: 'В копии', pl: 'W kopii' })}: <b>{pending.attempts.length}</b>{' '}
                {t({ ru: 'ответов, сделана', pl: 'odpowiedzi, utworzona' })} {date}.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  disabled={busy}
                  onClick={() => apply('merge')}
                  className="rounded-lg bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700 disabled:bg-slate-300"
                  title={t({
                    ru: 'Ответы из копии добавятся к здешним; здешние настройки останутся',
                    pl: 'Odpowiedzi z kopii dołączą do tutejszych; tutejsze ustawienia zostaną',
                  })}
                >
                  {t({ ru: 'Объединить', pl: 'Połącz' })}
                </button>
                {!confirmReplace ? (
                  <button
                    disabled={busy}
                    onClick={() => setConfirmReplace(true)}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 hover:border-slate-500"
                  >
                    {t({ ru: 'Заменить всё…', pl: 'Zastąp wszystko…' })}
                  </button>
                ) : (
                  <button
                    disabled={busy}
                    onClick={() => apply('replace')}
                    className="rounded-lg bg-rose-600 px-4 py-2 font-medium text-white hover:bg-rose-700 disabled:bg-slate-300"
                  >
                    {t({ ru: 'Да, стереть здешнее и заменить', pl: 'Tak, usuń tutejsze i zastąp' })}
                  </button>
                )}
                <button
                  disabled={busy}
                  onClick={() => {
                    setPending(null);
                    setConfirmReplace(false);
                  }}
                  className="px-2 text-slate-500 hover:text-slate-900"
                >
                  {t({ ru: 'Отмена', pl: 'Anuluj' })}
                </button>
              </div>
              <p className="text-xs text-slate-500">
                {t({
                  ru: '«Объединить» — ответы из копии добавятся к здешним, здешние настройки останутся. «Заменить» — здешняя статистика и настройки будут стёрты и заменены копией.',
                  pl: '„Połącz” — odpowiedzi z kopii dołączą do tutejszych, tutejsze ustawienia zostaną. „Zastąp” — tutejsze statystyki i ustawienia zostaną usunięte i zastąpione kopią.',
                })}
              </p>
            </div>
          )}
        </div>
      </PrefRow>
      {status && (
        <p className={`pt-3 text-sm ${status.kind === 'ok' ? 'text-emerald-700' : 'text-rose-700'}`}>{status.text}</p>
      )}
    </PrefsSection>
  );
}
