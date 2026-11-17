# Промпт для генерации чанков

Скопируй в отдельный чат, подставь значения в `{…}`. Результат сохрани как `src/modules/chunks/data/chunks/<topic>.json`
(если темы ещё нет — добавь её в `topics.json`), затем `npm run validate`.

---

Сгенерируй {N} польских чанков для темы «{название темы}» (id темы: `{topic}`).

Чанк — готовая связка слов, которую носитель использует целиком. Типы:
- `polyword` — неизменяемое сочетание: na pewno, w ogóle, na wynos;
- `collocation` — слова, которые обычно ходят вместе: zrobić zakupy, płacić kartą;
- `phrase` — готовая реплика: Nie ma sprawy. Smacznego!;
- `frame` — рамка, которую продолжают: Chodzi o to, że… Wydaje mi się, że…

Требования:
- уровень {A1–B1}, живая разговорная польская речь, то, что реально говорят в этой ситуации;
- смесь типов, примерно поровну collocation и phrase, немного polyword и frame;
- чем больше чанков, где падеж/предлог отличается от русского, тем лучше — для них заполни `l1Trap` (по-русски, одно предложение);
- для каждого чанка 2–3 примера: короткое естественное предложение, место чанка — `{0}`; `answer` — форма чанка именно в этом предложении (глагол может быть в нужном лице/времени, существительное — в нужном падеже); если есть равноправные варианты (мужской/женский род, синонимичная форма) — в `accept`;
- ровно 3 дистрактора — **типичные ошибки** русскоговорящего, а не случайные слова; у каждого `kind`: `case` (не тот падеж), `prep` (не тот предлог), `order` (порядок слов), `word` (не то слово), `aspect` (не тот вид глагола), `other`; дистрактор не должен быть верным вариантом;
- `rules` — id правил падежей, если чанк их иллюстрирует (из `src/modules/cases/data/rules.json`: tool_instr, verb_gen, location_loc, motion_acc, prep_gen, quantity_gen, direct_object_acc, verb_dat, prep_z_instr, verb_instr, prep_acc, nie_ma_gen, …);
- `pattern` — управление, если есть (`szukać czegoś`);
- `note` — короткое пояснение по-русски, если нужно;
- `id` — `{topic}-001`, `{topic}-002`, … (продолжай нумерацию, если в теме уже есть чанки; существующие id не меняй);
- `pl` — в нижнем регистре, без точки в конце (кроме имён собственных);
- **не больше 4 слов** в `pl`, в `pl` каждого варианта и в `answer` каждого примера — длиннее уже тяжело набирать; если фраза длиннее, оставь ядро (nie mogę się dodzwonić, а «do niego» — в тексте примера); на `accept` лимит не распространяется;
- `variants` — если у чанка есть модель с подставляемой частью (złożyć wniosek o kartę pobytu / o wizę / o zasiłek; wymienić na większy rozmiar / na inny kolor), добавь 1–3 варианта: каждый — целая польская фраза и **свой** целый перевод (`{ "pl": "...", "ru": "...", "accept"?: [...] }`); ядро чанка в вариантах не меняется, меняется только наполнение; не добавляй варианты ради количества;
- `verified: false`.

Ответ — строго JSON-массив объектов по схеме:

```ts
interface Chunk {
  id: string;
  topic: string;
  pl: string;
  ru: string;
  type: 'polyword' | 'collocation' | 'phrase' | 'frame';
  level: 'A1' | 'A2' | 'B1' | 'B2';
  accept?: string[];
  variants?: { pl: string; ru: string; accept?: string[] }[];
  examples: { text: string; answer: string; accept?: string[]; ru: string }[];
  distractors: { text: string; kind: 'case' | 'prep' | 'order' | 'word' | 'aspect' | 'other' }[];
  pattern?: string;
  rules?: string[];
  l1Trap?: string;
  note?: string;
  verified: boolean;
}
```

Пример одного объекта:

```json
{
  "id": "shop-005",
  "topic": "shop",
  "pl": "szukam prezentu",
  "ru": "я ищу подарок",
  "type": "collocation",
  "level": "A2",
  "examples": [
    { "text": "Dzień dobry, {0} dla mamy.", "answer": "szukam prezentu", "ru": "Здравствуйте, я ищу подарок для мамы." },
    { "text": "{0} na urodziny kolegi.", "answer": "Szukamy prezentu", "ru": "Мы ищем подарок на день рождения друга." }
  ],
  "distractors": [
    { "text": "szukam prezent", "kind": "case" },
    { "text": "szukam prezentem", "kind": "case" },
    { "text": "szukam za prezentem", "kind": "prep" }
  ],
  "pattern": "szukać czegoś",
  "rules": ["verb_gen"],
  "l1Trap": "По-русски «ищу подарок» — винительный, а szukać требует Dopełniacz: szukam prezentu.",
  "verified": false
}
```

Проверь польскую грамматику каждой формы. Если не уверен в форме — лучше не включай чанк.
