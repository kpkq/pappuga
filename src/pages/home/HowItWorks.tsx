import { Link } from 'react-router-dom';
import { t } from '../../core/i18n';

/** «Как это работает» — три шага (SPEC §17). */
export function HowItWorks() {
  const steps = [
    {
      title: t({ ru: 'Выбери модуль', pl: 'Wybierz moduł' }),
      text: t({
        ru: 'В «Тренировке» вкладки сверху: Падежи, Чанки, Глаголы, Диалоги. Прогресс у каждого свой.',
        pl: 'W «Treningu» na górze są zakładki: Przypadki, Zwroty, Czasowniki, Dialogi. Każdy moduł ma własne postępy.',
      }),
    },
    {
      title: t({ ru: 'Настрой подход', pl: 'Ustaw serię' }),
      text: t({
        ru: 'Режимы, количество вопросов и какие задания брать (по умолчанию «Умная»). Падежи и правила: ничего не выбрано — тренируешь всё, выбери нужные — чтобы подтянуть конкретное.',
        pl: 'Tryby, liczba pytań i jakie zadania brać (domyślnie «Inteligentna»). Przypadki i reguły: nic nie wybrano — ćwiczysz wszystko, wybierz potrzebne — żeby podciągnąć coś konkretnego.',
      }),
    },
    {
      title: t({ ru: 'Отвечай и разбирай', pl: 'Odpowiadaj i analizuj' }),
      text: t({
        ru: 'После каждого ответа — правильная форма и правило. Ошибки вернутся на повторение.',
        pl: 'Po każdej odpowiedzi — poprawna forma i reguła. Błędy wrócą do powtórki.',
      }),
    },
    {
      title: t({ ru: 'Тренируй слабые места', pl: 'Ćwicz słabe punkty' }),
      text: t({
        ru: '«Статистика» покажет, в каких правилах и падежах ты ошибаешься чаще всего, — и кнопкой «Тренировать» откроет форму подхода, где они уже выбраны.',
        pl: '«Statystyki» pokażą, w których regułach i przypadkach mylisz się najczęściej — a przycisk «Ćwicz» otworzy formularz serii z nimi już wybranymi.',
      }),
    },
  ];
  return (
    <ol className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
      {steps.map((s, i) => (
        <li key={i} className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
              {i + 1}
            </span>
            <span className="font-medium">{s.title}</span>
          </div>
          <p className="mt-2 text-sm text-slate-600">{s.text}</p>
        </li>
      ))}
    </ol>
  );
}

/** Вопросы и ответы (SPEC §17). */
export function Faq() {
  const items: { q: string; a: React.ReactNode }[] = [
    {
      q: t({ ru: 'Что такое «Умная» тренировка?', pl: 'Czym jest «Inteligentny» trening?' }),
      a: t({
        ru: 'Это выбор «Какие задания» в форме подхода, он стоит по умолчанию. Берёт ошибки и то, чему подошёл срок повторения, но часть мест отдаёт новым (сколько — в «Настройках»). Есть и другие: «Новые», «Ошибки», «Повторение», «Трудные слова», «Все».',
        pl: 'To wybór «Jakie zadania» w formularzu serii, ustawiony domyślnie. Bierze błędy i to, czemu minął termin powtórki, ale część miejsc oddaje nowym (ile — w «Ustawieniach»). Są też inne: «Nowe», «Błędy», «Powtórka», «Trudne słowa», «Wszystkie».',
      }),
    },
    {
      q: t({ ru: 'Когда задание считается выученным?', pl: 'Kiedy zadanie jest opanowane?' }),
      a: t({
        ru: 'Когда ответил верно 3 раза подряд в срок повторения, в разные дни. Сроки растут: у падежей — через 1, 3, 7, 14, 30 дней, у чанков — через 1, 2, 3, 5, 7. Верный ответ раньше срока не засчитывается, ошибка начинает серию заново. Порог и интервалы меняются в «Настройках».',
        pl: 'Gdy odpowiesz poprawnie 3 razy z rzędu w terminie powtórki, w różne dni. Odstępy rosną: przy przypadkach — 1, 3, 7, 14, 30 dni, przy zwrotach — 1, 2, 3, 5, 7. Poprawna odpowiedź przed terminem się nie liczy, a błąd zaczyna serię od nowa. Próg i odstępy zmienisz w «Ustawieniach».',
      }),
    },
    {
      q: t({ ru: 'Как подтянуть конкретный падеж или правило?', pl: 'Jak podciągnąć konkretny przypadek albo regułę?' }),
      a: t({
        ru: 'В форме подхода падежей выбери в «Падежах» один или несколько падежей (ничего не выбрано — все), потом раскрой «Правила» и отметь нужные: список сужается под выбранные падежи. Там же — «Только исключения» и ед. / мн. число. А в «Какие задания» можно взять только «Ошибки» или «Трудные слова».',
        pl: 'W formularzu serii przypadków wybierz w «Przypadkach» jeden albo kilka (nic nie wybrano — wszystkie), potem rozwiń «Reguły» i zaznacz potrzebne: lista zawęża się do wybranych przypadków. Tam też — «Tylko wyjątki» oraz l. poj. / l. mn. A w «Jakie zadania» możesz wziąć tylko «Błędy» albo «Trudne słowa».',
      }),
    },
    {
      q: t({ ru: 'Где увидеть свои слабые места?', pl: 'Gdzie zobaczyć swoje słabe punkty?' }),
      a: t({
        ru: 'В «Статистике». У падежей — «Слабые места»: правила, падежи и другие категории с худшей точностью (от 5 ответов); кнопка «Тренировать» открывает форму подхода с уже выбранным правилом или падежом. Ещё там «Трудные слова», «С чем ты путаешь падежи» и точность по каждому правилу. У чанков — «Проблемные фразы» с кнопкой «Тренировать эти», у чанков и глаголов — «Трудные фразы» / «Трудные слова».',
        pl: 'W «Statystykach». Przy przypadkach — «Słabe punkty»: reguły, przypadki i inne kategorie z najniższą trafnością (od 5 odpowiedzi); przycisk «Ćwicz» otwiera formularz serii z już wybraną regułą albo przypadkiem. Są tam też «Trudne słowa», «Z czym mylisz przypadki» i trafność dla każdej reguły. Przy zwrotach — «Problematyczne zwroty» z przyciskiem «Ćwicz te», przy zwrotach i czasownikach — «Trudne zwroty» / «Trudne słowa».',
      }),
    },
    {
      q: t({ ru: 'Что за жёлтое число на карточке модуля?', pl: 'Co oznacza żółta liczba na karcie modułu?' }),
      a: t({
        ru: 'Сколько заданий ждут повторения: ошибки и те, чему подошёл срок. «Умная» тренировка берёт их в первую очередь.',
        pl: 'Ile zadań czeka na powtórkę: błędy i to, czemu minął termin. «Inteligentny» trening bierze je w pierwszej kolejności.',
      }),
    },
    {
      q: t({ ru: 'Опечатка — это ошибка?', pl: 'Czy literówka to błąd?' }),
      a: t({
        ru: 'Ответ сначала пишется неверным. Если он похож на опечатку (одна лишняя, пропущенная или не та буква, но не в окончании), появится кнопка «Засчитать опечатку». Диакритика проверяется строго: «a» вместо «ą» — ошибка. Под полем ввода есть кнопки ą ć ę ł ń ó ś ź ż.',
        pl: 'Odpowiedź najpierw liczy się jako błędna. Jeśli wygląda na literówkę (jedna zbędna, brakująca albo zła litera, ale nie w końcówce), pojawi się przycisk «Zalicz literówkę». Znaki diakrytyczne są sprawdzane ściśle: «a» zamiast «ą» to błąd. Pod polem są przyciski ą ć ę ł ń ó ś ź ż.',
      }),
    },
    {
      q: t({ ru: 'Есть горячие клавиши?', pl: 'Są skróty klawiszowe?' }),
      a: t({
        ru: '1–4 — варианты ответа, 1–7 — падежи, Enter — проверить и дальше. В просмотре прошлых заданий ← → листают, Esc — назад к текущему.',
        pl: '1–4 — warianty odpowiedzi, 1–7 — przypadki, Enter — sprawdź i dalej. W przeglądzie poprzednich zadań ← → przewijają, Esc — powrót do bieżącego.',
      }),
    },
    {
      q: t({ ru: 'Где хранится мой прогресс?', pl: 'Gdzie są zapisane moje postępy?' }),
      a: t({
        ru: 'Только в этом браузере, на этом устройстве: аккаунта и сервера нет, ответы никуда не отправляются. Если очистить данные сайта в браузере, статистика пропадёт.',
        pl: 'Tylko w tej przeglądarce, na tym urządzeniu: nie ma konta ani serwera, odpowiedzi nigdzie nie są wysyłane. Jeśli wyczyścisz dane strony w przeglądarce, statystyki znikną.',
      }),
    },
    {
      q: t({ ru: 'Где почитать правила?', pl: 'Gdzie przeczytać reguły?' }),
      a: (
        <>
          {t({
            ru: 'В «Справочнике»: падежи с правилами и примерами, как выбрать падеж после предлога, местоимения, прилагательные. Из разбора ответа туда ведут ссылки на правило. ',
            pl: 'W «Kompendium»: przypadki z regułami i przykładami, jak wybrać przypadek po przyimku, zaimki, przymiotniki. Z omówienia odpowiedzi prowadzą tam linki do reguły. ',
          })}
          <Link to="/rules" className="text-brand-700 hover:underline">
            {t({ ru: 'Открыть справочник →', pl: 'Otwórz kompendium →' })}
          </Link>
        </>
      ),
    },
  ];
  return (
    <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
      {items.map((it) => (
        <details key={it.q} className="group px-4 py-3">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-medium [&::-webkit-details-marker]:hidden">
            {it.q}
            <span className="text-slate-400 transition group-open:rotate-90" aria-hidden>
              ›
            </span>
          </summary>
          <p className="mt-2 text-sm text-slate-600">{it.a}</p>
        </details>
      ))}
    </div>
  );
}
