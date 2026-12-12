# Отчёт R-159: Чистка статусов `archive-requests.csv` и апгрейд трекера запросов на `tree.kuld.uk` (TASK-H-112)

**Дата:** `2026-12-09`
**Исполнитель:** Hydrogen (локально на Mac + деплой через `project/web-portal/deploy.sh`, без запуска Docker-воркера и Супряги; `shared/M-081*` не затрагивались)

---

## 1. Чистка статусов в `project/ops/archive-requests.csv` (Блок 1)

Обновлены статусы и действия в [archive-requests.csv](file:///Users/gerwer/Desktop/genealogy-workspace/project/ops/archive-requests.csv) (`18` записей, строго `0 PII`, `DRAFT-04` и `DRAFT-05` не изменялись):

| Группа / Статус | Кол-во | ID запросов | Основание и состояние |
|---|---:|---|---|
| **Готов к отправке** (`draft_ready`) | `3` | `REQ-0016`, `REQ-0017`, `REQ-0018` | `DRAFT-06` (ДАЛуО), `DRAFT-07` (ЦДІАК), `DRAFT-08` (ДАХО `31-141`) |
| **Приоритет · пауза оплаты** (`paused_payment_sanctions`) | `1` | `REQ-0002` | ГАВО (Воронеж, ф. И-18 по сл. Уразово) |
| **Отправлено · в работе / в очереди** (`sent_unblocked`, `sent_waiting`, `confirmed_in_queue`, `sent`) | `7` | `REQ-0004`, `REQ-0005`, `REQ-0012` (ДАХО), `REQ-0008` (Arolsen), `REQ-0009` (Bundesarchiv PA), `REQ-0015` (РГВА), `REQ-0013` (Дрезден StSG) | Живые обращения в обработке (`activeRequests = 7`, всего в активном пуле `11`) |
| **Заморожен (только бумага)** (`frozen_paper_only`) | `3` | `REQ-0006`, `REQ-0007`, `REQ-0014` | ЦАМО (`zapros@...` даёт `DSN 550`), требуют бумажной/личной подачи; `Бовда А.Ф.` уже в `confirmed` (`M:P-0037`) |
| **Закрыт (нет сведений)** (`closed_negative`) | `3` | `REQ-0001` (ГАРФ), `REQ-0003` (ГАБО), `REQ-0011` (Дрезден) | ГАРФ № `11425-Т` (переадресация в РГВА исполнена в `REQ-0015`); ГАБО `16.11.2026` (метрики Уразово погибли в `1942` г.) |
| **Закрыт (архив приостановлен)** (`closed_suspended`) | `1` | `REQ-0010` | МККК / ICRC (Женева) |

После пересборки `python3 project/ops/build_portal_data.py` все `18` записей, включая новый статус `frozen_paper_only`, корректно попали в [familyData.json](file:///Users/gerwer/Desktop/genealogy-workspace/project/web-portal/src/data/familyData.json), а [validate_registers.py](file:///Users/gerwer/Desktop/genealogy-workspace/project/ops/validate_registers.py) прошёл со статусом **`ИТОГ ВАЛИДАЦИИ: OK`**.

---

## 2. Апгрейд трекера архивных запросов в `ArchiveTab.tsx` (Блок 2)

Изменения в [ArchiveTab.tsx](file:///Users/gerwer/Desktop/genealogy-workspace/project/web-portal/src/components/ArchiveTab.tsx):
1. **Фильтрация по умолчанию (`11` из `18`):** блок «Активные запросы (`11`)» по умолчанию выводит только активные и готовые обращения, а `7` замороженных/закрытых вынесены под компактную кнопку **`Показать закрытые и замороженные (7)`** (и в обычном режиме, и в «Режиме архивариуса», не загромождая экран по умолчанию). При включении кнопки заголовок меняется на `Архивные запросы (18)`.
2. **Человеческие русские бейджи и чистота обычного режима:** обновлена карта `STATUS_BADGE` с цветовой дифференциацией в светлой дизайн-системе SoFA (`draft_ready` → `Готов к отправке`, `paused_payment_sanctions` → `Приоритет · пауза оплаты`, `sent_unblocked` → `Отправлено · в работе`, `sent_waiting` → `Ожидает ответа`, `confirmed_in_queue` → `В очереди архива`, `sent` → `Отправлено`, `frozen_paper_only` → `Заморожен (только бумага)`, `closed_negative` → `Закрыт (нет сведений)`, `closed_suspended` → `Закрыт (архив приостановлен)`). В обычном режиме скрыта служебная колонка `ID` (`REQ-XXXX`), устранено отображение `none` в колонке «Контроль» (`—`) и в качестве описания выводится чистая цель запроса без служебных шифров; `0` сырых английских статус-кодов на странице.
3. **Смысловая сортировка активного списка:** `REQ-0016` → `REQ-0017` → `REQ-0018` (`Готов к отправке`) → `REQ-0002` (`Приоритет · пауза оплаты` ГАВО) → `REQ-0004`, `REQ-0005`, `REQ-0012` (ДАХО) → `REQ-0008` (Arolsen) → `REQ-0009` (Bundesarchiv PA) → `REQ-0015` (РГВА) → `REQ-0013` (Дрезден StSG).

---

## 3. Верификация, Playwright QA и деплой `tree.kuld.uk`

- **Playwright QA (`1440×900`) + визуальная проверка (`read_file`):**
  - В свёрнутом состоянии: заголовок `Активные запросы (11)`, ровно `11` строк в подтверждённом порядке, `rawCodes = []`, `0` ошибок страницы (`PAGE_ERRORS: 0`).
  - После клика на `Показать закрытые и замороженные (7)`: заголовок `Архивные запросы (18)`, `18` строк с видимыми бейджами `Заморожен (только бумага)` и `Закрыт (нет сведений)`.
  - В «Режиме архивариуса»: переключатель также свёрнут по умолчанию (`11` строк) и выводит колонку `ID` + блок `Negative Proofs`.
  - Временные файлы в `/tmp/` удалены (`TMP_CLEAN=True`).
- **Сборка и деплой (`bash ./deploy.sh`):**
  - `npx tsc --noEmit && npm run build` — exit `0`.
  - Локальный `dist/` и `/var/www/family-portal/dist/` на `amsterdam` совпали `1:1` по `SHA-256`:
    - `index.html`: `a8f3bda8ae8e7497172b5a64e6509d08d4d10e384f715ce07bde0bb3b5bcc5d2`
    - `assets/index-ByFK2KUM.js`: `4e58059b066b9c09be38e41779128a49ea7b7e006c3ce33050e535f5f6b24c6d`
    - `assets/index-Y9iNkKfy.css`: `c040a3692f3e99ac48d614577b9bbce1aa31c1e22dc053365b7bcb9e6c554fa0`
  - `curl -sI https://tree.kuld.uk` → **`HTTP/2 401`**; контейнеров на `amsterdam`: **`TOTAL:10 GENEALOGY:0`**.
  - Защищённые `myheritage-confirmed-core.ged`, `person-register.csv`, `DRAFT-04`, `DRAFT-05` и `shared/M-081*` не затронуты.
