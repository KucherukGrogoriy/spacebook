# Отчёт. Практическая работа № 8
ФИО: Кучерук Г.Д. Группа: 2024-ФГиИБ-ИС-2б Дата: 17.12.2026 Репозиторий / commit: https://github.com/KucherukGrogoriy/spacebook / 2a5fa50

## 1. Архитектура
spacebook/
├── index.html
├── package.json
├── vite.config.js
├── playwright.config.js
├── server/
│   └── index.js          
├── data/
│   ├── spaces.json       
│   ├── services.json     
│   ├── tariffs.json      
│   └── bookings.json    
├── src/
│   ├── main.js           
│   ├── router.js         
│   ├── domain/
│   │   ├── pricing.js    
│   │   └── validation.js 
│   ├── services/
│   │   └── api.js        
│   ├── state/
│   │   └── draft.js      
│   ├── views/
│   │   └── templates.js  
│   └── styles/
│       ├── tokens.css
│       └── main.css
├── tests/
│   ├── booking-conflict.spec.js
│   └── booking-success.spec.js 
├── REPORT.md
├── API.md
└── TEST-CASES.md

### Таблица маршрутов
| URL | Экран | Модуль/шаблон |
|---|---|---|
| `/` | Главная | `templates.home` |
| `/spaces` | Каталог 20 помещений | `templates.catalog` + `card()` |
| `/spaces/:id` | Карточка помещения | `templates.detail` |
| `/booking/:id/:step` | Мастер, шаги 1–4 | `templates.booking` + `step1..step4` |
| `/confirmation/:id` | Подтверждение | `templates.confirmation` |
| `/my-bookings` | Брони текущего стенда (`seed:false`) | `templates.history` |
| прочие | 404 приложения | `templates.notFound` |

### Ответственность модулей
- `router.js` — матчинг статических и динамических URL, `pushState`, `popstate`, перехват `data-route`, guard через `replaceState`.
- `main.js` — точка входа: связывает роутер, вьюхи, API, состояние и домен.
- `views/templates.js` — только разметка, без логики.
- `state/draft.js` — черновик в `localStorage` (`spacebook:draft:v1`, JSON с `version`), load/save/reset/update, обработка битого JSON и запрета storage.
- `domain/pricing.js` — чистая функция расчёта стоимости, без DOM и storage.
- `domain/validation.js` — проверка шагов и всего черновика, ошибки по полям.
- `services/api.js` — HTTP-адаптер (готовый), ошибки с `e.status` (409/422/404).

### Где хранятся данные
- Черновик: `localStorage`, ключ `spacebook:draft:v1`, JSON с `version`. Храним параметры, не готовую стоимость.
- Стоимость: вычисляется в `pricing.js`, выводится в `#summary` и `#total`.
- Ошибки: `{valid, errors: {field: message}}` из `validation.js` → `#form-error` и к полям; серверные 409/422 — в `#form-error`.
- Состояние запроса: флаг `isSubmitting` в `main.js`, блокирует повторную отправку, сбрасывается при 409/422/сетевой ошибке.

## 2. Пользовательский сценарий

Схема: `/` → `/spaces` → `/spaces/:id` → `/booking/:id/1` → шаг 2 (дата/время/участники) → шаг 3 (услуги) → шаг 4 (проверка) → POST `/api/bookings` → 201 → `/confirmation/:id` → `/my-bookings`.

Условия переходов:
- «Продолжить» на шаге N → `validateStep(N, draft, room, meta)`; если `valid` — переход на N+1, иначе ошибки у полей.
- «Назад» не уничтожает черновик.
- Прямой вход на `/booking/:id/4` без валидных шагов 1–3 → guard через `replaceState` на первый неполный шаг.

Восстановление черновика: при старте/отрисовке шага `loadDraft()` читает `spacebook:draft:v1`, проверяет `version` и валидность. Если `spaceId` в URL не совпадает с черновиком, старые параметры другой комнаты не используются без перепроверки. Битый JSON → черновик сбрасывается, приложение продолжает работу.

Смена помещения: обновляет `spaceId` в URL (`/booking/:newId/:step`), сбрасывает несовместимые услуги (`serviceIds` фильтруются по `room.services`), пересчитывает цену; число участников больше вместимости требует исправления.

## 3. Бизнес-логика

Алгоритм цены (`calculatePrice(room, draft, services, tariffs)`):
- `weekend` — дата приходится на сб/вс;
- `rent = room.hourlyRate * draft.hours * (weekend ? tariffs.weekendFactor : 1)`;
- `discount = draft.hours >= tariffs.discountFromHours ? rent * tariffs.discountRate : 0`;
- `extras` — сумма `price` услуг, чьи id в `draft.serviceIds`;
- `total = Math.round(rent - discount + extras)`.

Сервер возвращает окончательный `total`; клиентская цена предварительная и не передаётся как авторитетная.

Два ручных расчёта (комната 2, 1200 ₽/ч):
- Будни, 4 ч, без услуг: rent = 1200·4 = 4800; discount = 10% = 480; total = **4320 ₽**.
- Выходные, 4 ч, проектор 500 ₽: rent = 1200·4·1.2 = 5760; discount = 576; extras = 500; total = 5760 − 576 + 500 = **5684 ₽**.
- (Будни, 3 ч: 1200·3 = **3600 ₽**.)

Граничные значения: дата — сегодня или позже (локальная дата сервера), валидный календарный день; `startHour` целое 9–19; `hours` целое 1–8; конец ≤ 20:00; `people` целое 1..capacity; услуги только из `room.services`, без дублей.

Конфликт: перед POST — валидация; пересечение на сервере для одной даты и комнаты по полуоткрытым интервалам (`a.start < b.start+b.hours && b.start < a.start+a.hours`). При 409 — показать причину, вернуть на шаг 2, запросить занятые интервалы `/api/bookings?spaceId=..&date=..`, предложить свободное время. При 422 — сообщение и переход на неверный шаг. При сетевой ошибке черновик не удалять, повторно автоматически не отправлять.

## 4. Тестирование

- `TEST-CASES.md` заполнен, все обязательные кейсы отмечены (T01–T16).
- Скриншоты: 320 px и 1440 px — каталог, мастер, подтверждение; Network с `POST /api/bookings` 201 и 409; `/my-bookings` с записью.
- Восстановление черновика: F5 на шаге 3 сохраняет дату, часы, участников и услуги; при битом JSON черновик сбрасывается, приложение продолжает работу.
- E2E-тесты: `tests/booking-conflict.spec.js` (409 → шаг 2 → занятые интервалы → 09:00–11:00 → 201) и `tests/booking-success.spec.js` (201 → подтверждение). Оба берут `fixtureDates.weekday` из `/api/meta`, чтобы не зависеть от текущей даты.
- Вывод `npm run test:e2e`: `2 passed (5.9s)`.
- Сборка: `npm run build` — успешно; `npm start` — dist-режим на `127.0.0.1:4173`, корень `/` работает, 201/409 проверены.

## 5. Индивидуальное задание (если выдано)
Номер, реализация, критерий проверки, ограничения.

## 6. Вывод
Переиспользую разделение domain/state/services, чистую функцию цены и guard через `replaceState`. Поменял бы: вынес обработку 409 в отдельный модуль и добавил типизацию черновика — при ручной проверке полей легко пропустить несовпадение `spaceId` из URL и черновика.