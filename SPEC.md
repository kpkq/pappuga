# ТЗ: тренажёр польской грамматики (PLapp)

Версия 0.1 · 2026-11-14

## 1. Цель

Веб-приложение для тренировки польской грамматики. Первый модуль — **падежи**.
Ключевая ценность — не просто проверка ответов, а **детальная аналитика ошибок**: какой падеж, какое правило, что требовало падежа (предлог / глагол / отрицание / числительное), было ли это местоимение, было ли это исключение, с каким падежом пользователь перепутал.

- Пользователь: один (автор), без аккаунтов и сервера.
- Язык интерфейса и объяснений: русский.
- Платформа: браузер (десктоп). Мобильная версия — вне рамок.
- Архитектура должна позволять позже добавить модули «Слова», «Чанки» и т.п.

## 2. Стек

- Vite + React + TypeScript (strict)
- Tailwind CSS
- React Router
- Хранилище: IndexedDB через Dexie (за интерфейсом `Storage`, чтобы можно было заменить)
- Vitest — тесты для логики (генерация заданий, проверка ответов, статистика, валидатор данных)
- Контент — статические JSON-файлы в репозитории

## 3. Архитектура: ядро + модули

```
src/
  core/                 # ничего не знает про падежи
    session/            # движок сессии: очередь заданий, ответ, результат
    attempts/           # запись попыток (Attempt), Storage-слой
    stats/              # агрегаты по тегам, матрица путаницы
    picker/             # подбор заданий (случайный → адаптивный)
    types.ts            # Exercise, Attempt, Tag и т.п.
  modules/
    cases/              # модуль «Падежи»
      data/             # rules.json, sentences/*.json, lexemes.json, pronouns.json
      modes/            # реализации режимов (см. §6)
      tags.ts           # построение тегов из Slot
      types.ts          # Sentence, Slot, Lexeme, Rule
  ui/                   # общие компоненты (кнопки, польская клавиатура, фидбек)
  pages/                # Главная, Тренировка, Статистика, Справочник правил
scripts/
  validate-data.ts      # проверка JSON-контента
```

**Теги** — строки с пространством имён. Ядро считает статистику по любым тегам, не зная их смысла:

```
case:D  number:pl  gender:m-pers  pos:pron  trigger:negation
trigger-word:nie mam  rule:neg_genitive  exception  mode:choose-form  module:cases
```

Будущий модуль слов просто будет писать свои теги (`topic:food`), и статистика заработает без изменений ядра.

## 4. Модель данных

### 4.1 Падежный модуль

```ts
type Case = 'M' | 'D' | 'C' | 'B' | 'N' | 'Ms' | 'W';
// M — mianownik, D — dopełniacz, C — celownik, B — biernik,
// N — narzędnik, Ms — miejscownik, W — wołacz

type Gender = 'm-pers' | 'm-anim' | 'm-inan' | 'f' | 'n';
type GNumber = 'sg' | 'pl';
type Pos = 'noun' | 'adj' | 'pron' | 'num';
type TriggerType = 'prep' | 'verb' | 'negation' | 'numeral' | 'quantity' | 'construction' | 'none';

interface Sentence {
  id: string;              // "neg_genitive-001"
  text: string;            // "Nie mam {0} w domu."  — {n} = слот n
  translation: string;     // "У меня дома нет кота."
  slots: Slot[];
  verified: boolean;       // проверено человеком
  source: 'llm' | 'manual';
}

interface Slot {
  answer: string;          // "kota"
  lemma: string;           // "kot"
  case: Case;
  number: GNumber;
  gender: Gender;
  pos: Pos;
  trigger: { type: TriggerType; word: string };   // { type: 'negation', word: 'nie mam' }
  rule: string;            // id правила из rules.json
  exception: boolean;      // форма нерегулярная / исключение
  exceptionNote?: string;  // "ksiądz → księdza, мн. księża"
  distractors: Distractor[];  // 3 неправильных варианта
  tags?: string[];         // доп. теги: "alternation" (ręka→ręce, miasto→mieście) и т.п.
}

interface Distractor {
  form: string;            // "kotem"
  case: Case;              // какому падежу соответствует эта форма
  number: GNumber;
}

interface Rule {
  id: string;              // "neg_genitive"
  cases: Case[];           // обычно один; у правил про местоимения — несколько
  title: string;           // "Отрицание → Dopełniacz"
  explanation: string;     // 1–3 предложения по-русски
  examples: string[];      // ["Nie mam czasu.", "Nie widzę kota."]
}

// Для режимов «Просклоняй» и «Местоимения»
interface Lexeme {
  lemma: string;           // "ksiądz"
  translation: string;     // "священник"
  pos: Pos;
  gender: Gender;
  exception: boolean;
  exceptionNote?: string;
  forms: Record<GNumber, Record<Case, string | string[]>>;
  // массив — если допустимо несколько форм (pron: jego/go/niego)
}
```

### 4.2 Ядро

```ts
interface Attempt {
  id: string;
  ts: number;
  module: string;          // "cases"
  mode: string;            // "choose-form" | "choose-case" | ...
  itemId: string;          // id предложения или лексемы
  slot?: number;
  correct: boolean;
  expected: string;
  given: string;
  givenCategory?: string;  // что фактически выбрано; для падежей — падеж (матрица путаницы).
                           // В ядре — строка, чтобы ядро не зависело от модуля падежей.
  diacriticOnly?: boolean; // ответ отличается только диакритикой (kota vs kóta)
  tags: string[];          // снимок тегов на момент ответа
  ms: number;              // время ответа
}
```

`givenCategory` (для падежей) определяется так:
- режим «Выбери форму» — падеж выбранного дистрактора;
- режим «Выбери падеж» — нажатая кнопка;
- режим «Просклоняй» — если введённая форма совпала с другой клеткой парадигмы, берём её падеж.

Тег `exception` добавляется автоматически, если `slot.exception === true`.

## 5. Каталог правил (стартовый)

Файл `modules/cases/data/rules.json`. Стартовый список (id → суть):

**Mianownik**
- `subject_nom` — подлежащее
- `to_jest_nom` — «to jest / to są» + M

**Dopełniacz**
- `neg_genitive` — отрицание при переходном глаголе (nie mam kota)
- `prep_gen` — do, bez, dla, od, z (откуда), u, obok, koło, podczas, według, wśród, zamiast
- `verb_gen` — szukać, potrzebować, słuchać, uczyć się, bać się, unikać, używać, pilnować, życzyć
- `quantity_gen` — dużo, mało, trochę, ile, kilka + D; szklanka wody
- `numeral_gen` — числительные 5+ → D мн. (pięć kotów); męskoosobowe (dwóch studentów)
- `possession_gen` — принадлежность (dom brata)

**Celownik**
- `verb_dat` — pomagać, dziękować, dawać, wierzyć, ufać, podobać się
- `prep_dat` — dzięki, przeciw(ko), wbrew, ku
- `state_dat` — состояния (zimno mi, smutno jej)

**Biernik**
- `direct_object_acc` — прямое дополнение (widzę kota)
- `motion_acc` — w/na + B — направление (idę na pocztę)
- `prep_acc` — przez, za (за что: dziękuję za), o (prosić o), na (срок: na tydzień)
- `time_acc` — длительность/повтор (cały dzień, każdą sobotę)

**Narzędnik**
- `byc_instr` — być / zostać + N (jestem studentem)
- `tool_instr` — орудие, транспорт (piszę długopisem, jadę autobusem)
- `prep_z_instr` — z = «с кем/чем» (z bratem)
- `prep_place_instr` — nad, pod, przed, za, między — место (статично)
- `verb_instr` — interesować się, zajmować się, opiekować się, kierować

**Miejscownik**
- `location_loc` — w/na + Ms — место (w domu, na stole)
- `prep_o_loc` — o = «о чём» (mówić o filmie)
- `prep_po_loc` — po (po lekcji, po mieście)
- `prep_przy_loc` — przy

**Wołacz**
- `vocative` — обращение (Panie Janie! Mamo!)

**Местоимения** (доп. правила)
- `pron_short_long` — краткие/полные формы (mi/mnie, cię/ciebie, go/jego) — полная под ударением и в начале
- `pron_after_prep` — после предлога n-формы (do niego, z nią, o nim)

Пары-«ловушки» для отдельной статистики: `motion_acc` ↔ `location_loc`, `direct_object_acc` ↔ `neg_genitive`, `byc_instr` ↔ `to_jest_nom`.

### Исключения (обязательно покрыть)

przyjaciel (przyjaciele, przyjaciół), ksiądz (księdza, księża, księży), człowiek (ludzie, ludzi), dziecko (dzieci), brat (bracia), rok (lata, lat), tydzień (tygodnia), ręka (ręce, rękami/rękoma), oko (oczy, oczu), ucho (uszy), pieniądz (pieniądze), pan (panowie), dzień (dni/dnie). Для них `exception: true` и `exceptionNote` с ключевыми формами.

## 6. Режимы

Один банк размеченных предложений питает режимы 1, 2, 4, 5. Режим 3 и 6 — из `lexemes.json` / `pronouns.json`.

| # | id | Название | Источник | Проверка | Этап |
|---|----|----------|----------|----------|------|
| 1 | `choose-form` | Выбери форму | Sentence | выбор из 4 (ответ + 3 дистрактора, перемешаны) | MVP |
| 2 | `choose-case` | Определи падеж | Sentence | 7 кнопок падежей; слот показан уже заполненным и подсвечен | MVP |
| 3 | `decline` | Просклоняй | Lexeme | ввод: «kot → N, мн.ч.»; позже — вся таблица | 4 |
| 4 | `find-error` | Найди ошибку | Sentence | в предложении один слот заменён дистрактором; клик по слову, затем исправление | 5 |
| 5 | `translate` | Перевод с ограничением | Sentence + LLM | перевод с RU с обязательным словом; проверка через Claude API | 7 |
| 6 | `pronouns` | Местоимения | pronouns.json + Sentence с `pos:pron` | выбор/ввод формы | 4 |

**Обратная связь после каждого ответа:**
- верно / неверно;
- правильный ответ;
- падеж, правило (`title` + `explanation`), что требовало падежа (trigger.word выделен);
- если исключение — плашка «Исключение» + `exceptionNote`;
- кнопка «Дальше» (Enter).

**Формат сессии:** подход из N вопросов (10 / 20 / 30), выбор режима и фильтров (падежи, правила, только местоимения, только исключения). В конце — итог: точность, список ошибок с объяснениями, «повторить ошибки».

**Ввод:** под текстовыми полями — кнопки `ą ć ę ł ń ó ś ź ż`. Сравнение: trim + без учёта регистра; диакритика учитывается строго, но ответ, отличающийся только диакритикой, помечается `diacriticOnly` и показывается как «почти верно» (засчитывается как ошибка).

**Горячие клавиши:** 1–4 — варианты, 1–7 — падежи, Enter — дальше.

## 7. Статистика

Страница «Статистика»:
- общая точность, число ответов, серия дней;
- точность по падежам (7 столбцов);
- точность по правилам — таблица, сортировка по худшим;
- точность по типу триггера (предлог / глагол / отрицание / числительное / …);
- исключения vs обычные слова;
- местоимения vs существительные vs прилагательные;
- **матрица путаницы** 7×7: «нужен X → выбран Y»;
- «Слабые места»: топ-5 тегов с худшей точностью (мин. 5 попыток) + кнопка «Тренировать это»;
- динамика точности по дням.

Все цифры считаются из `Attempt[]` на клиенте.

## 8. Подбор заданий

- Этап MVP: случайно из отфильтрованного банка, без повторов внутри подхода.
- Этап 6 (адаптивный): вес предложения = f(точность по его тегам, давность последнего показа, было ли оно ошибкой). Ошибочные предложения возвращаются через 1, 3, 7 дней (упрощённое интервальное повторение). Режим «Умная тренировка» — подход, собранный по слабым местам.

## 9. Контент: генерация и валидация

Файлы: `modules/cases/data/sentences/<rule_id>.json` — массив `Sentence`.

**Процесс:**
1. Генерация партией по одному правилу (10–20 предложений) через LLM по промпту ниже.
2. `npm run validate` — валидатор.
3. Выборочная ручная проверка → `verified: true`.

**Промпт-шаблон:**
```
Сгенерируй {N} польских предложений на правило "{rule.title}" ({rule.id}).
Требования:
- уровень A2–B1, бытовая лексика, естественные предложения 4–10 слов;
- разнообразие: род (m-pers, m-anim, m-inan, f, n), число (sg/pl), части речи;
- {K} предложений с исключениями (из списка исключений), если применимо;
- одно пропущенное слово-слот, отмеченное {0};
- 3 дистрактора — реальные формы той же лексемы в ДРУГИХ падежах/числах,
  предпочтительно типичные ошибки (например, B вместо D после отрицания);
- перевод на русский.
Ответ — строго JSON-массив объектов Sentence по схеме: <схема из §4.1>.
```

**Валидатор проверяет:**
- соответствие схеме, уникальность `id`;
- в `text` есть ровно столько `{n}`, сколько слотов;
- `rule` существует в `rules.json` и `rule.cases` содержит `slot.case`;
- дистракторы: ровно 3, уникальны, не совпадают с ответом, их `case/number` ≠ `(slot.case, slot.number)`;
- если `exception: true` — есть `exceptionNote`;
- отчёт: распределение по падежам/родам/числам/исключениям для каждого правила.

## 10. Этапы и критерии готовности

**Этап 1 — каркас и данные**
- Проект Vite+React+TS+Tailwind, роутинг, страницы-заглушки.
- Типы из §4, `rules.json` (все правила из §5), валидатор.
- Первая партия: ~30 предложений на 6–8 правил, включая 3–5 исключений.
- ✅ `npm run validate` проходит, `npm test` проходит.

**Этап 2 — MVP тренировки**
- Режимы `choose-form` и `choose-case`, экран настройки подхода, обратная связь, итог подхода.
- Запись `Attempt` в IndexedDB со всеми тегами и `givenCase`.
- ✅ Можно пройти подход из 10 вопросов, после перезагрузки попытки сохранены.

**Этап 3 — статистика**
- Страница из §7 (кроме динамики — по желанию).
- ✅ После 30+ ответов видны точность по падежам, правилам, матрица путаницы, слабые места.

**Этап 4 — склонение и местоимения**
- `lexemes.json` (~30 слов, включая все исключения из §5), `pronouns.json`.
- Режимы `decline` и `pronouns`, польская клавиатура.

**Этап 5 — «Найди ошибку».**

**Этап 6 — адаптивный подбор, «Умная тренировка», «Повторить ошибки».**

**Этап 7 — перевод с ограничением** (Claude API, ключ вводится в настройках и хранится локально).

## 11. Вне рамок (пока)

Отложенные идеи по обратной связи и метрикам — в [IDEAS.md](IDEAS.md).

Мобильное приложение, аккаунты, синхронизация, бэкенд, озвучка, модули «Слова»/«Чанки» (но архитектура их допускает: новый модуль = новая папка в `modules/` со своими данными, режимами и тегами).
