# PeşəSim — платформа интерактивных симуляций профессий

**Ideaton 2026 · Peşə hazırlığında innovativ həllər / Инновационные решения в профподготовке**

Выпускник без опыта проходит реалистичный рабочий сценарий в браузере без риска. Он получает оценку по трём шкалам (Точность / Стандарты, Безопасность / Качество, Скорость / Стресс), разбор ошибок и микро-сертификат с ID попытки, который можно показать работодателю.

Работает на обычном ноутбуке и смартфоне без установки: HTML5 + CSS3 + Vanilla JS, Three.js / A-Frame / WebXR.

| Трек | Режим | Акцент | Папка | Владелец |
|---|---|---|---|---|
| AR Клиника (Хирург) | WebAR + 3D-fallback | `#06B6D4` | `member-1-ar-clinic/` | Участник 1 |
| PraktiQ (анализ данных: SQL, Python; оператор станка с ЧПУ) | sql.js + Pyodide + Three.js | `#F59E0B` | `member-2-praktiq/` | Участник 2 |
| AR Electronics / ElektroLab (электроника, робототехника) | 3D-лаборатория (Three.js) | `#8B5CF6` | `member-3-ar-electronics/` | Участник 3 |
| VR Автосервис | WebXR / A-Frame + 360°/AR | `#10B981` | `member-4-vr-car-service/` | Участник 4 |
| Хаб, дизайн-система, движок | — | `#60A5FA` | `index.html`, `shared/` | Shared-owner (тимлид) |

---

## Статус репозитория

> **Сейчас здесь каркас и инструкции, а не код.** Все `.html`, `.css` и `.js` — заглушки с комментарием-владельцем.
> Код генерирует ИИ каждого участника по своему промпту из `docs/`.

```
/peche-sim-hub
├── index.html                    # Хаб + анкета-диагностика        → PROMPT-00
├── shared/
│   ├── design-system.css         # Единые токены и компоненты ps-* → PROMPT-00
│   ├── core.js                   # Движок window.PSim              → PROMPT-00
│   └── hub.js                    # Логика хаба и анкеты            → PROMPT-00
├── member-1-ar-clinic/           # index.html, style.css, app.js   → PROMPT-01
├── member-2-praktiq/             # index.html, styles.css, app.js, cnc.*  (PraktiQ)
├── member-3-ar-electronics/      # index.html, style.css, app.js   (ElektroLab)
├── member-4-vr-car-service/      # index.html, style.css, app.js   → PROMPT-04
└── docs/
    ├── 00-CONTRACT.md            # ЕДИНЫЙ контракт: дизайн, API, данные, правила
    ├── PROMPT-00-shared-and-hub.md
    ├── PROMPT-01-ar-clinic.md
    ├── PROMPT-02-ar-robotics.md
    ├── PROMPT-03-it-lab.md
    ├── PROMPT-04-vr-car-service.md
    └── 05-INTEGRATION-CHECKLIST.md
```

---

## Как работать с промптами (для каждого участника)

1. Откройте свой промпт в `docs/PROMPT-0N-*.md`.
2. Скопируйте всё, что ниже горизонтальной линии, в ИИ (Claude, ChatGPT, Cursor, Copilot…).
3. **Обязательно приложите `docs/00-CONTRACT.md`.** Если `shared/` уже готов, приложите ещё `shared/core.js` и `shared/design-system.css`.
4. ИИ выдаёт 3 файла целиком. Вставьте их **только в свою папку**, заменив заглушки.
5. Проверьте модуль по чек-листу из ответа ИИ и по `docs/05-INTEGRATION-CHECKLIST.md`.
6. Если ИИ отклонился от контракта (переименовал классы, добавил свой topbar, использовал `#hex`), попросите исправить со ссылкой на номер раздела контракта.

### Порядок работы

| Когда | Кто | Что |
|---|---|---|
| Шаг 0 (первые 1–2 часа) | Shared-owner | `PROMPT-00` → `shared/*` + `index.html` → PR в `main` |
| Параллельно с шагом 0 | Участники 1–4 | Читают контракт, генерируют модуль. Модуль запускается, как только shared попадёт в `main` (`git merge main` в свою ветку) |
| Финал | Вся команда | Интеграция по `05-INTEGRATION-CHECKLIST.md`, деплой на GitHub Pages |

**Правило:** участник N меняет только `member-N-*/`. Изменения в `shared/` и `docs/00-CONTRACT.md` проходят через PR и согласуются со всей командой.

---

## Запуск локально

Нужен локальный сервер: на `file://` не работают камера, ES-модули и WASM.

```bash
# вариант 1 — Node.js
npx serve .

# вариант 2 — Python
python -m http.server 8000
```

Откройте `http://localhost:3000` (serve) или `http://localhost:8000` (Python).
В VS Code можно использовать расширение **Live Server**.

### Проверка AR/VR на смартфоне

Камера и WebXR требуют **HTTPS**. Проще всего включить GitHub Pages:
Settings → Pages → Branch: `main` / `(root)` → Save.
Адрес будет таким: `https://lamakaka2007.github.io/peche-sim-hub/`.

---

## Git: ветки участников

```bash
git clone https://github.com/Lamakaka2007/peche-sim-hub.git
cd peche-sim-hub
git checkout member-1          # свой номер: member-1 … member-4
# ... работа только в своей папке ...
git add member-1-ar-clinic/
git commit -m "feat(clinic): AR clinic simulation"
git push
# на GitHub: Pull Request member-1 → main
```

Обновить свою ветку после того, как shared попал в `main`:

```bash
git checkout member-1
git pull origin main
```

---

## Команда

| Роль | Имя | Трек |
|---|---|---|
| Участник 1 | _указать_ | AR Клиника |
| Участник 2 | _указать_ | AR Электроника и робототехника |
| Участник 3 | _указать_ | IT-лаборатория |
| Участник 4 | _указать_ | VR Автосервис |
| Shared-owner | _указать (один из четырёх)_ | Хаб, дизайн-система, движок |

---

_Учебная платформа. Симуляции не являются медицинским, электротехническим или автомеханическим руководством. Сертификат PeşəSim не является государственным документом._
