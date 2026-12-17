# 00 — Единый контракт платформы PeşəSim

> **Этот документ — единственный источник правды.** Его обязан прочитать каждый ИИ и каждый участник до начала работы.
> Если промпт модуля противоречит контракту, прав контракт.
> Менять контракт можно только всей командой, через Pull Request в `main` с пометкой `contract:`.

Платформа: **PeşəSim** — браузерные симуляции профессий для выпускников без опыта.
Пользователь проходит реалистичный сценарий без риска, получает оценку навыков и микро-сертификат с ID попытки.

---

## 1. Технологии и ограничения

| Что | Решение |
|---|---|
| Стек | HTML5 + CSS3 + Vanilla JS (ES2020). Без фреймворков, без сборщиков, без `npm install`. |
| 3D (модули 1, 2) | **Three.js `0.160.0`** через `importmap` с jsDelivr. Только в своём модуле. |
| VR (модуль 4) | **A-Frame `1.6.0`** (`https://aframe.io/releases/1.6.0/aframe.min.js`). Three.js отдельно **не подключать**: он уже внутри A-Frame. |
| SQL (модуль 3) | **sql.js `1.10.3`** (SQLite в WebAssembly) с cdnjs. Если не загрузился, нужен fallback на режим выбора ответа. |
| Камера (AR) | `navigator.mediaDevices.getUserMedia`. Работает только на **HTTPS или `localhost`**. На `file://` камеры нет, поэтому fallback обязателен. |
| Шрифты | Google Fonts: **Space Grotesk** (заголовки, 500/600/700), **Inter** (текст, 400/500/600), **JetBrains Mono** (код, цифры, ID; 400/600). |
| Иконки | Inline SVG (стиль Lucide: stroke 1.75–2, `currentColor`). **Эмодзи как иконки запрещены.** |
| Браузеры | Последние Chrome, Edge, Safari iOS 16+, Chrome Android. Ширина экрана от 360px. |
| Вес | Модуль без CDN-библиотек весит до 150 КБ. Тяжёлые 3D-модели не используются, сцены собираются из примитивов. |

Запуск локально только через сервер (см. README): `npx serve .` или `python -m http.server 8000`.

---

## 2. Структура и права на файлы

```
/peche-sim-hub
├── index.html                 # Хаб           — Shared-owner
├── shared/design-system.css   # Дизайн-система — Shared-owner
├── shared/core.js             # Движок         — Shared-owner
├── shared/hub.js              # Логика хаба    — Shared-owner
├── member-1-ar-clinic/        # Участник 1
├── member-2-ar-robotics/      # Участник 2
├── member-3-it-lab/           # Участник 3
├── member-4-vr-car-service/   # Участник 4
└── docs/                      # Контракт и промпты
```

**Правила:**
1. Участник N меняет только файлы в своей папке `member-N-*/`.
2. `shared/` меняет только Shared-owner. Если модулю нужно что-то в shared, участник открывает Issue или пишет в чат. Сам он не правит.
3. Модуль подключает shared только по относительным путям: `../shared/design-system.css`, `../shared/core.js`.
4. Модуль **не переопределяет** классы `ps-*` и токены `--ps-*`. Локальные классы модуля имеют префикс трека: `cln-`, `rob-`, `itl-`, `car-`.
5. Глобальные переменные модуля запрещены. Весь код модуля находится внутри IIFE или ES-модуля.

---

## 3. Дизайн-токены (`shared/design-system.css`, блок `:root`)

Цвета и шрифты задаются **только** через эти переменные. Литералы `#hex` в `style.css` модулей запрещены.
Исключение: внутри 3D-сцен (Three.js, A-Frame) цвет читается в JS через `PSim.theme.get('--ps-accent')`.

### 3.1 Палитра (dark / clean tech)

```css
--ps-bg:            #0A0E14;   /* фон страницы */
--ps-bg-grid:       rgba(148,163,184,0.06); /* тонкая техно-сетка фона */
--ps-surface:       #111722;   /* карточки, панели */
--ps-surface-2:     #172030;   /* вложенные элементы, инпуты */
--ps-surface-3:     #1F2A3D;   /* hover */
--ps-border:        rgba(148,163,184,0.14);
--ps-border-strong: rgba(148,163,184,0.28);
--ps-text:          #E6EBF3;
--ps-text-2:        #AEB8C8;
--ps-text-muted:    #7C889B;

--ps-success:       #22C55E;
--ps-warning:       #EAB308;
--ps-danger:        #EF4444;
--ps-info:          #60A5FA;

/* Акценты треков */
--ps-track-clinic:   #06B6D4;  /* циан       — модуль 1 */
--ps-track-robotics: #F59E0B;  /* янтарь     — модуль 2 */
--ps-track-it:       #8B5CF6;  /* фиолетовый — модуль 3 */
--ps-track-car:      #10B981;  /* изумруд    — модуль 4 */
--ps-track-hub:      #60A5FA;  /* хаб        */
```

### 3.2 Автоматический акцент трека

Модуль ставит `data-track` на `<body>`, после чего дизайн-система сама выставляет `--ps-accent`:

```css
body[data-track="clinic"]   { --ps-accent: var(--ps-track-clinic); }
body[data-track="robotics"] { --ps-accent: var(--ps-track-robotics); }
body[data-track="it"]       { --ps-accent: var(--ps-track-it); }
body[data-track="car"]      { --ps-accent: var(--ps-track-car); }
body[data-track="hub"]      { --ps-accent: var(--ps-track-hub); }
/* текст на заливке акцентом (контраст ≥ 4.5:1) */
--ps-on-accent: #06090F;                                  /* по умолчанию тёмный */
body[data-track="it"] { --ps-on-accent: #FFFFFF; }        /* на фиолетовом — белый */
/* производные */
--ps-accent-soft: color-mix(in srgb, var(--ps-accent) 14%, transparent);
--ps-accent-line: color-mix(in srgb, var(--ps-accent) 45%, transparent);
--ps-glow:        0 0 0 1px var(--ps-accent-line), 0 0 24px color-mix(in srgb, var(--ps-accent) 22%, transparent);
```

**Мягкий неон** — это `--ps-glow` только на активных и выбранных элементах: активный шаг, выбранный вариант, hotspot под курсором.
Свечение на всех карточках подряд запрещено. Градиенты «фиолетовый → синий» запрещены.

### 3.3 Типографика, размеры, движение

```css
--ps-font-display: "Space Grotesk", "Inter", system-ui, sans-serif;
--ps-font-body:    "Inter", system-ui, -apple-system, "Segoe UI", sans-serif;
--ps-font-mono:    "JetBrains Mono", ui-monospace, Consolas, monospace;

--ps-fs-xs: 0.8125rem; --ps-fs-sm: 0.875rem; --ps-fs-md: 1rem;
--ps-fs-lg: 1.125rem;  --ps-fs-xl: 1.375rem;
--ps-fs-2xl: clamp(1.5rem, 1.2rem + 1.2vw, 2rem);
--ps-fs-3xl: clamp(2rem, 1.4rem + 2.6vw, 3.25rem);

--ps-space-1: 4px;  --ps-space-2: 8px;  --ps-space-3: 12px; --ps-space-4: 16px;
--ps-space-5: 24px; --ps-space-6: 32px; --ps-space-7: 48px; --ps-space-8: 64px;

--ps-radius:      16px;   /* карточки, панели (уровень 1) */
--ps-radius-sm:   10px;   /* элементы внутри карточек (уровень 2) */
--ps-radius-xs:   6px;    /* чипы, мелкие метки (уровень 3) */
--ps-radius-pill: 999px;

--ps-topbar-h: 60px;
--ps-metrics-w: 288px;
--ps-container: 1200px;

--ps-ease: cubic-bezier(.2,.7,.2,1);
--ps-dur-fast: 150ms; --ps-dur: 280ms; --ps-dur-slow: 600ms;
```

Правила:
- Текст не меньше 16px, мелкие подписи не меньше 13px.
- Заголовки набираются Space Grotesk, текст — Inter, код, цифры метрик и ID попытки — JetBrains Mono с `tabular-nums`.
- Подписи пишутся обычным регистром. Капслок с разрядкой не используется.
- Анимируются только `transform` и `opacity`. `transition: all` запрещён. Обязателен `@media (prefers-reduced-motion: reduce)`.
- Каждый интерактивный элемент получает видимый `:focus-visible`: `outline: 2px solid var(--ps-accent); outline-offset: 2px`.
- Азербайджанские буквы `Ə ə Ğ ğ İ ı Ş ş Ç ç Ö ö Ü ü` должны отображаться корректно. Если в Space Grotesk нет глифа, браузер берёт его из Inter: для этого Inter стоит вторым в стеке.

---

## 4. Компоненты дизайн-системы (классы `ps-*`)

Shared-owner реализует их в `design-system.css`. Модули используют их **как есть**.

| Класс | Назначение |
|---|---|
| `ps-app` | Корневой grid-каркас страницы модуля (topbar, metrics, stage) |
| `ps-topbar` | Единая верхняя панель (рендерит `core.js`) |
| `ps-metrics`, `ps-meter` | Панель трёх метрик и одна шкала |
| `ps-stage` | Рабочая область модуля: сюда модуль рисует свой интерактив |
| `ps-stage--fullbleed` | Модификатор для AR и VR: сцена на всю площадь без внутренних отступов |
| `ps-card` | Карточка: radius 16, `--ps-surface`, border `--ps-border` |
| `ps-btn`, `ps-btn--primary`, `ps-btn--ghost`, `ps-btn--danger`, `ps-btn--sm`, `ps-btn--block` | Кнопки. Высота не меньше 44px. Primary — заливка `--ps-accent`, тёмный текст |
| `ps-chip`, `ps-chip--success/--warning/--danger/--accent` | Метки |
| `ps-progress` + `ps-progress__bar` | Прогресс-бар через `transform: scaleX(var(--value))` |
| `ps-choice-list`, `ps-choice` (`aria-pressed`, `.is-correct`, `.is-wrong`) | Варианты ответа, клавиши 1–9 |
| `ps-context` | Блок «Контекст задачи»: роль, ситуация, цель шага |
| `ps-feedback` (`--success/--warning/--danger`) | Панель мгновенной обратной связи: что случилось и почему |
| `ps-timer` (`.is-low` при остатке ≤ 10 с) | Таймер шага |
| `ps-hotspot` (`.is-active`, `.is-found`) | Кликабельная точка поверх AR, 2D или 3D (кольцо + пульс) |
| `ps-overlay` | Слой поверх видео камеры или canvas для hotspot-ов |
| `ps-modal` | Модальное окно |
| `ps-toast` | Короткое уведомление |
| `ps-code` | Блок кода и редактор (моноширинный, номера строк, подсветка строки `.is-flagged`) |
| `ps-table` | Таблица данных |
| `ps-report` | Итоговый отчёт |
| `ps-cert` | Карточка-сертификат |
| `ps-badge-mode` | Бейдж режима: `AR`, `VR`, `3D`, `IDE`, `360°` |

Раскладка `ps-app`:
- **Десктоп (≥ 1024px):** topbar фиксирован сверху, `ps-stage` слева, `ps-metrics` справа шириной `--ps-metrics-w`.
- **Мобильный (< 1024px):** topbar сверху, под ним компактная горизонтальная полоса из 3 мини-шкал высотой около 48px, ниже stage на всю ширину. Feedback выезжает снизу как bottom sheet.

---

## 5. Обязательный HTML-каркас страницы модуля

```html
<!DOCTYPE html>
<html lang="az">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>…</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;600&family=Space+Grotesk:wght@500;600;700&display=swap">
  <link rel="stylesheet" href="../shared/design-system.css">
  <link rel="stylesheet" href="style.css">
  <script src="../shared/core.js"></script>          <!-- классический скрипт, создаёт window.PSim -->
  <!-- библиотеки трека (Three.js importmap / A-Frame / sql.js) — здесь -->
</head>
<body data-track="clinic" class="ps-app">
  <header id="ps-topbar"></header>      <!-- заполняет core.js -->
  <aside  id="ps-metrics"></aside>      <!-- заполняет core.js -->
  <main   id="ps-stage" class="ps-stage"><!-- интерактив модуля --></main>
  <div    id="ps-feedback"></div>       <!-- заполняет core.js -->
  <section id="ps-report" hidden></section> <!-- заполняет core.js -->
  <noscript>…</noscript>
  <script src="app.js" defer></script>  <!-- или type="module" для Three.js -->
</body>
</html>
```

---

## 6. Единая механика шагов

Каждый шаг каждой симуляции проходит одни и те же 4 фазы:

```
 ┌─────────────┐   ┌───────────────────────┐   ┌──────────────────────┐   ┌──────────────┐
 │ 1. CONTEXT  │ → │ 2. ACTION             │ → │ 3. FEEDBACK          │ → │ следующий    │
 │ роль, задача│   │ выбор / клик по 3D-AR │   │ что случилось и      │   │ шаг ...      │
 │ цель, лимит │   │ / ввод кода (модуль)  │   │ почему, Δ метрик     │   │              │
 └─────────────┘   └───────────────────────┘   └──────────────────────┘   └──────┬───────┘
                                                                                  ↓ после последнего
                                                     ┌────────────────────────────────────────┐
                                                     │ 4. REPORT: итог, разбор ошибок,        │
                                                     │ сертификат с ID попытки                │
                                                     └────────────────────────────────────────┘
```

- **Context** рендерит core (`ps-context`): название шага, ситуация, цель, лимит времени. Кнопка «Начать шаг» запускает таймер.
- **Action** рендерит модуль в `#ps-stage`. В конце модуль вызывает `api.submit(...)` **ровно один раз за шаг**.
  Если внутри шага несколько под-действий (попытки, «сначала зона, потом инструмент»), модуль сам суммирует `deltas`, а в `mistake` перечисляет все ошибки.
- **Feedback** рендерит core (`ps-feedback`): вердикт, объяснение «почему», изменения метрик, кнопка «Дальше».
- **Report** рендерит core после последнего шага.

Модуль **не пишет свою навигацию** между шагами. Всё управление идёт через core.

---

## 7. API `shared/core.js` (глобальный объект `window.PSim`)

Shared-owner реализует ровно эти сигнатуры. Модули вызывают только их.

### 7.1 Запуск симуляции

```js
PSim.init({
  track: 'clinic' | 'robotics' | 'it' | 'car',
  title: { az: 'AR Klinika', ru: 'AR Клиника' },
  mode:  ['AR', '3D'],                 // бейджи режима в topbar
  i18n:  { az: {...}, ru: {...} },     // строки модуля (см. §9)
  steps: [ Step, Step, ... ],          // 4–5 шагов
  onReady?: () => void,                // core отрисовал каркас
  onComplete?: (attempt) => void       // после отчёта
});
```

### 7.2 Описание шага (`Step`)

```js
{
  id: 'preop-check',                         // латиница, kebab-case, уникален в модуле
  title:   { az: '...', ru: '...' },
  context: { az: '...', ru: '...' },         // ситуация (1–3 предложения)
  goal:    { az: '...', ru: '...' },         // что нужно сделать
  timeLimitSec: 60,                          // 0 = без лимита
  critical: false,                           // true = ошибка на шаге делает попытку непройденной
  mount(stage, api) { ... },                 // отрисовать интерактив в stage (HTMLElement)
  unmount?(stage) { ... }                    // убрать слушатели, остановить камеру и анимации
}
```

### 7.3 Объект `api`, который получает `mount`

```js
api.submit({
  correct: true | false | 'partial',
  deltas: { accuracy: -10, safety: -25, speed: 0 },   // целые, обычно в диапазоне -40..+5
  verdict: { az: '...', ru: '...' },                  // «что случилось», 1 предложение
  explain: { az: '...', ru: '...' },                  // «почему», 1–3 предложения
  mistake?: { az: '...', ru: '...' },                 // формулировка ошибки для отчёта (если была)
  answer?: 'string'                                   // что выбрал пользователь (для разбора)
});
api.lang          // 'az' | 'ru' (текущий язык)
api.t(key)        // перевод из i18n модуля или общего словаря
api.timeLeft()    // секунд осталось (Infinity, если лимита нет)
api.onTimeout(fn) // fn вызывается при истечении таймера; если модуль не вызвал submit, core сам делает submit({correct:false, deltas:{speed:-20, safety:-10}})
api.ui.choices(container, options, onPick)   // стандартный список ps-choice (см. 7.4)
api.ui.hotspot(container, {x, y, label, id}) // ps-hotspot в процентах от контейнера, возвращает элемент
api.toast(textObj, type)                     // короткое уведомление
```

### 7.4 Стандартный выбор `api.ui.choices`

```js
api.ui.choices(el, [
  { id: 'a', label: { az: '…', ru: '…' }, hint?: { az, ru } },
  ...
], (pickedId) => { /* модуль решает, что правильно, и вызывает api.submit */ });
```
Поддерживаются клавиши 1–9, `aria-pressed` и блокировка после выбора.

### 7.5 Утилиты

```js
PSim.i18n.lang                 // текущий язык
PSim.i18n.set('ru')            // смена языка + событие 'psim:lang'
PSim.i18n.t('common.next')     // общий словарь
PSim.i18n.apply(root)          // перевести все [data-i18n="key"] внутри root
PSim.theme.get('--ps-accent')  // значение CSS-переменной (для 3D-сцен)
PSim.store.attempts()          // массив Attempt (см. §8)
PSim.store.best(track)         // лучший Attempt по треку или null
PSim.store.profile() / .setProfile({ name })
PSim.cert.render(attempt, el)  // отрисовать ps-cert
PSim.cert.downloadPNG(attempt) // canvas 1200×675 → PNG
PSim.fmt.time(sec)             // "01:05"
PSim.camera.start(videoEl, { facing: 'environment' }) // Promise<MediaStream>, reject → модуль включает fallback
PSim.camera.stop()
PSim.device                    // { isMobile, hasCamera: Promise<bool>, xrVR: Promise<bool>, xrAR: Promise<bool> }
```

### 7.6 События (на `document`)

| Событие | `detail` |
|---|---|
| `psim:lang` | `{ lang }`: модуль перерисовывает свои тексты |
| `psim:step` | `{ index, step }`: начался шаг |
| `psim:submit` | `{ index, result, metrics }` |
| `psim:complete` | `{ attempt }` |

---

## 8. Метрики, оценка, попытка, сертификат

### 8.1 Три шкалы (одинаковые во всех треках)

| Ключ | AZ | RU | Что значит в треке |
|---|---|---|---|
| `accuracy` | Dəqiqlik / Standartlar | Точность / Стандарты | правильность решения, соблюдение протокола |
| `safety` | Təhlükəsizlik / Keyfiyyət | Безопасность / Качество | риск для человека, оборудования, данных |
| `speed` | Sürət / Stress | Скорость / Стресс | решение в срок и под давлением |

- Старт: **все три = 100**. Значения ограничены диапазоном 0–100.
- Модуль передаёт `deltas`. Ошибки дают отрицательные значения, бонус бывает только за исключительно правильное действие, не больше +5.
- Core сам снимает очки `speed`. Если шаг занял больше 75% лимита, это `-5`. При таймауте `-20`.
- Цвет шкалы по значению: ≥ 70 `--ps-success`, 40–69 `--ps-warning`, < 40 `--ps-danger`. Изменение анимируется, рядом всплывает `-15` или `+5`.

### 8.2 Итоговый балл и уровень

```
score = round(accuracy*0.4 + safety*0.4 + speed*0.2)
passed = score >= 70 && нет проваленных шагов с critical:true
level: score >= 90 → "Expert-ready" | >= 80 → "Proficient" | >= 70 → "Qualified" | иначе "Not yet"
```

### 8.3 ID попытки

```
PSIM-{TRK}-{YYYYMMDD}-{XXXXXX}
TRK: CLN | ROB | ITL | CAR
XXXXXX: 6 символов [A-Z0-9] из crypto.getRandomValues
пример: PSIM-CLN-20261217-7K3Q9A
```

### 8.4 localStorage (префикс `psim.v1.`)

| Ключ | Значение |
|---|---|
| `psim.v1.lang` | `"az"` или `"ru"` (по умолчанию `"az"`) |
| `psim.v1.profile` | `{ name: string }` |
| `psim.v1.diagnostic` | `{ answers: number[], ranking: ['it','car','clinic','robotics'], at: ISO }` |
| `psim.v1.attempts` | `Attempt[]`, новые в начале, не больше 50 |

```js
Attempt = {
  id: 'PSIM-CLN-20261217-7K3Q9A',
  track: 'clinic',
  startedAt: ISO, finishedAt: ISO, durationSec: 312,
  lang: 'az',
  metrics: { accuracy: 85, safety: 60, speed: 90 },
  score: 76, level: 'Qualified', passed: true,
  steps: [ { id, correct, timeSec, answer, mistake: {az,ru}|null } ]
}
```

### 8.5 Сертификат (`ps-cert`)

Содержимое: логотип PeşəSim, имя участника (если пустое, спросить в отчёте), трек и его акцент, балл, уровень, 3 метрики, дата, **ID попытки** моноширинным шрифтом, строка «Учебная симуляция. Не является государственным документом».
Действия: «Скачать PNG» (`PSim.cert.downloadPNG`), «Печать / PDF» (`window.print` со стилями `@media print`), «Пройти ещё раз», «На хаб».
Непройденная попытка получает отчёт и рекомендации, сертификат не выдаётся.

---

## 9. Языки AZ / RU

- Язык по умолчанию — `az`. Переключатель находится в topbar и сохраняется в `psim.v1.lang`.
- Весь видимый текст двуязычный. Литералы текста в HTML модулей допустимы только с `data-i18n="key"`.
- Ключи модуля имеют префикс трека: `clinic.step1.title`, `it.sql.hint`…
- Общий словарь core: `common.start`, `common.next`, `common.finish`, `common.retry`, `common.hub`, `common.timeLeft`, `common.correct`, `common.partial`, `common.wrong`, `common.why`, `metrics.accuracy`, `metrics.safety`, `metrics.speed`, `report.*`, `cert.*`, `camera.*`, `xr.*`.
- После `psim:lang` модуль перерисовывает свои тексты без перезапуска шага.

---

## 10. Единая верхняя панель (`ps-topbar`)

Слева направо:
1. Логотип **PeşəSim**: ссылка на `../index.html`.
2. Название трека с точкой цвета `--ps-accent` и бейджи режима (`AR`, `3D`…).
3. Прогресс-бар шагов: `Шаг 2 / 5` и `ps-progress`.
4. Таймер шага `ps-timer`.
5. Переключатель `AZ | RU` (segmented control, `aria-pressed`).
6. Кнопка «На хаб» (ghost). При незавершённой попытке спрашивает подтверждение через `ps-modal`.

На мобильном пункты 2 и 4 сжимаются: остаются точка трека, прогресс и таймер. Название уходит в `title`.

---

## 11. Fallback-матрица (обязательная)

| Модуль | Основной режим | Если нет | Fallback |
|---|---|---|---|
| 1 Клиника | камера + AR-оверлей | камеры, разрешения, HTTPS | 3D-сцена пациента (Three.js) или 2D-SVG |
| 2 Робототехника | камера + оверлей-сетка платы | то же | кликабельная SVG-схема платы + 3D-робот (Three.js) |
| 3 IT-лаборатория | IDE + sql.js | загрузки sql.js | выбор правильного запроса из 3–4 вариантов |
| 4 Автосервис | WebXR `immersive-vr` (A-Frame) | шлема или WebXR | тот же A-Frame в режиме 360° (мышь, свайп, гироскоп); при поддержке есть кнопка AR |

Fallback включается **автоматически, без ошибок в консоли**, и показывает `ps-toast` с понятной причиной. Например: «Камера недоступна — включён 3D-режим».
Перед запросом камеры нужен экран-объяснение с кнопкой «Включить камеру» и ссылкой «Продолжить без камеры».

---

## 12. Доступность и качество (Definition of Done для каждого файла)

- [ ] Нет ошибок в консоли на Chrome desktop и Chrome Android.
- [ ] Прохождение без мыши: Tab, Enter и 1–9. Для 3D-сцен есть дублирующий список объектов кнопками.
- [ ] Контраст текста не ниже 4.5:1.
- [ ] Каждый `mount` имеет пару `unmount`: камера остановлена, `requestAnimationFrame` отменён, слушатели сняты.
- [ ] Нет `// TODO`, заглушек и `lorem ipsum`. Все тексты есть на AZ и RU.
- [ ] Нет `#hex` в `style.css` модуля, только `var(--ps-*)`.
- [ ] Медицинский, электрический и автомобильный контент сопровождается строкой «Учебная симуляция» и не выдаётся за инструкцию для реальной работы.
- [ ] Работает с `http://localhost` и с GitHub Pages (HTTPS).
