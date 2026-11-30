# R-025: Диагностика Obscura CLI, SSR-добор Familio по 5 сёлам и оглавления PDF Викитеки

**Дата:** 2026-11-30  
**Базовый коммит (`TASK-024`):** `fd0b69e`  
**Источники:** `/Users/gerwer/.gemini/config/plugins/obscura-plugin`, `familio.org` (`__NEXT_DATA__`), MediaWiki API `uk.wikisource.org` & `commons.wikimedia.org`, `person-register.csv`.  
**JSON-дамп Familio SSR:** `project/cases/shared/familio-ssr-5villages-2026-11-30.json`.

---

## 1. Контроль коммита, валидатора и PII-скана

Перед локальной фиксацией изменений в `/Users/gerwer/Desktop/genealogy-workspace` выполнены обязательные проверки:

1. **Валидатор (`python3 project/ops/validate_registers.py`):**
   - Кейс `mikhailichenko-volkova-ww2`: `[OK]`.
   - Кейс `tetiana-maternal-grandfather`: `[OK]`.
   - Ссылки ID в `MASTER-DOSSIER.md` и `cases/README.md`: `[OK]`.
   - Итог: **`OK (все проверки пройдены успешно)`**.
2. **PII-скан (`project/ops/`, `archive-requests.csv`, `STATE.md`, `R-025`):**
   - Реальных домашних адресов, телефонов и паспортных данных в репозитории нет (**`CLEAN`**, `0` реальных PII-совпадений).
3. **Обновление статусов в `archive-requests.csv` и `STATE.md`:**
   - `REQ-0015` (РГВА): `action_needed` → `Одобрено пользователем 30.11; e-mail rgva_rf@mail.ru подтверждён; передано в очередь Muse (MUSE-TASK-015).`
   - `REQ-0002` (ГАВО): `action_needed` → `Пользователь заполняет и подписывает локальный черновик 02b-gavo-form-DRAFT.docx -> 02b-gavo-form-SIGNED.pdf; передача Muse на отправку (MUSE-TASK-015).`
4. **Локальный коммит:** выполняется без `git push`.

---

## 2. Диагностика Obscura CLI

### 2.1. Результаты проверки системы и каталога плагина
- `which obscura`: **`NOT FOUND`**.
- Проверены пути:
  - `~/.cargo/bin/obscura` — отсутствует;
  - `/opt/homebrew/bin/obscura` — отсутствует;
  - `/usr/local/bin/obscura` — отсутствует;
  - `~/.local/bin/obscura` — отсутствует;
  - `~/.gemini/config/plugins/obscura-plugin/target/release/obscura` — отсутствует;
  - `~/.gemini/antigravity/bin` и остальные директории `$PATH` — отсутствует.
- В каталоге `/Users/gerwer/.gemini/config/plugins/obscura-plugin` находятся только исходники плагина (`skills/`, `agents/obscura-browser.md`, `hooks.json`, `scripts/`, `README.md`, `Cargo.toml`).
- В `hooks.json` прописан только `PreInvocation` хук (`node "${PLUGIN_ROOT}/scripts/install.js"`), который не запускался автоматически при установке через `agy plugin install`.

### 2.2. Почему субагенты не видят `obscura` и как исправить
1. **Причина:** команда `agy plugin install https://github.com/epicsagas/obscura-plugin` устанавливает в Antigravity только манифест плагина, навыки (`obscura-fetch`, `obscura-scrape`, `obscura-crawl`, `obscura-pipeline`) и описание агента `obscura-browser`. Хук в `hooks.json` привязан к `PreInvocation` (`node "${PLUGIN_ROOT}/scripts/install.js"`), а сам бинарник `obscura` (`obscura-worker`) на машине не установлен (в отличие от Claude Code, где `SessionStart` скачивает его при старте). Из-за этого субагенты `obscura-browser` автоматически переключились на встроенный `stealth-browser` MCP.
2. **Точная команда установки CLI из `README.md` плагина (строки 65–66, macOS / Linux, pre-built binary без Rust):**
   ```bash
   curl --proto '=https' --tlsv1.2 -LsSf \
     https://github.com/epicsagas/obscura-plugin/releases/latest/download/obscura-plugin-installer.sh | sh
   ```
   *(Альтернатива из `README.md` строка 79 через Homebrew: `brew install epicsagas/tap/obscura-plugin`, затем при необходимости `obscura-plugin --version`.)*
3. **Статус в текущей сессии:** по правилу безопасности система не модифицировалась — выполнена только диагностика.
4. **Примечание по подключению инструментов (`README.md`, строки 94–104):**
   - После установки бинарника для подключения к сторонним инструментам используется команда:
     ```bash
     obscura-plugin install
     ```
   - Проверка версии установленного CLI:
     ```bash
     obscura-plugin --version
     ```
   - Для Antigravity (`agy`) ручная регистрация навыков не требуется — манифест `plugin.json` уже подключён в `/Users/gerwer/.gemini/config/plugins/obscura-plugin`, не хватает только самого бинарника в `$PATH`.

---

## 3. Извлечённые SSR-данные Familio по 5 сёлам

Программный парсер `/tmp/familio_ssr3.py` извлёк `<script id="__NEXT_DATA__">` для 5 целевых населённых пунктов (данные сохранены в `project/cases/shared/familio-ssr-5villages-2026-11-30.json`):

| Населённый пункт | URL (`familio.org/settlements/...`) | Тип / Статус (SSR) | Что реально отдаётся в SSR `__NEXT_DATA__` | Приход / источники / фамилии в SSR |
|---|---|---|---|---|
| **Уразово** (Валуйский у.) | `819ed16e-79cd-4703-84fe-997acc1ef69d` | `посёлок`, `жилой` | `primaryName`, `additionalNames`, `mainGeorequisite`, `nearestSettlements` | `historicalInfo=0`, `records=0`, `surnames=None`, `researchers=None` (подгружаются клиентским API!) |
| **Хатнее** (Волчанский у.) | `26a0586a-12e9-4bc3-9fcd-720b8306b79a` | `село`, `жилой` | `primaryName`, `additionalNames`, `mainGeorequisite`, `nearestSettlements` | `historicalInfo=0`, `records=0`, `surnames=None`, `researchers=None` |
| **Малый Злеев** (Городнянский у.) | `39e64d24-77df-48f1-81ab-5f854e36733f` | `село`, `жилой` | `primaryName`, `additionalNames`, `mainGeorequisite`, `nearestSettlements` | `historicalInfo=0`, `records=0`, `surnames=None`, `researchers=None` |
| **Луганск / Кондрашов (Вергунка, Веселинькая)** | `e2dc055b-dce0-4dfe-9234-37fbd80c85f7`, `c18207c3-004f-4484-8618-119ae7fb1e88` | `город` / `хутор` | В `nearestSettlements` Луганска 1 совпадение `яновск` (не целевая фамилия персоны) | `historicalInfo=0`, `records=0`, `surnames=None`, `researchers=None`; отдельной страницы с. Весёленькое Луганской обл. нет |
| **Андреевка** (Змиевский / Балаклейский у.) | `5fd0cd58-ff2e-4cc1-a0f3-821538913ef9` | `посёлок городского типа` | `primaryName`, `additionalNames`, `mainGeorequisite`, `nearestSettlements` | `historicalInfo=0`, `records=0`, `surnames=None`, `researchers=None` |

### Важное техническое уточнение по Familio SSR vs клиентским данным
- В актуальной версии `familio.org` (Next.js) в серверном `__NEXT_DATA__` (`pageProps.settlement`) отдаются только базовые географические метаданные:
  - `uuid`
  - `primaryName`
  - `additionalNames`
  - `type`
  - `status`
  - `mainGeorequisite`
  - `coordinate`
  - `nearestSettlements`
- Списки приходских церквей, архивных источников/ревизий, фамилий (`surnames`) и исследователей (`researchers`) загружаются на клиенте отдельными API-запросами (поэтому в `R-024` исторические справочники СНМ 1859/1886 и ГАВО Р2694-2-112 были извлечены за счёт `search_web` и клиентского слоя, а не одного лишь SSR `pageProps.settlement`).
- Все 6 проверенных URL (`urazovo`, `khatnee`, `maly_zleev`, `luhansk_city`, `luhanska_stanitsa`, `andreevka`) сохранены в `project/cases/shared/familio-ssr-5villages-2026-11-30.json`.
- Временные скрипты `/tmp/familio_ssr.py`, `/tmp/familio_ssr2.py`, `/tmp/familio_ssr3.py` оставлены в `/tmp/` и не включены в репозиторий.

---

## 4. Оглавления PDF Викитеки/Commons (ДАХО 40-110-200 и ДАЛуО 62-1-1) и сверка OpenList

### 4.1. Проверка описаний и метаданных PDF через MediaWiki API
1. **`ДАХО 40-110-200` (`Архів:ДАХО/40/110/200` и `File:ДАХО 40-110-200. 1818. Метричні книги православних церков Вовчанського повіту.pdf`):**
   - URL Викитеки: `https://uk.wikisource.org/wiki/Архів:ДАХО/40/110/200`
   - URL Commons: `https://commons.wikimedia.org/wiki/File:ДАХО_40-110-200._1818._Метричні_книги_православних_церков_Вовчанського_повіту.pdf`
   - **Оглавление по сёлам:** **НЕТ** ни на Викитеке, ни на странице файла Wikimedia Commons.
   - **Метаданные Commons (`imageinfo`):** **`1510` страниц** в PDF (в таблице описи Викитеки ошибочно указано 1020), размер **`944 714 146` байт (~901 МБ)**, автор — *Харківська духовна консисторія*, 1818 г.
   - **Вывод для Muse:** без оглавления ручной просмотр 1510-страничного файла 1818 г. ради одного с. Хатнее имеет низкий приоритет (целесообразнее дождаться ответа ДАХО `REQ-0004/0012` по XX/концу XIX в.).
2. **`ДАЛуО 62-1-1` (`Архів:ДАЛуО/62/1/1` и `File:ДАЛуО 62-1-1. 1811. Ревізькі казки сіл Олександрівки, Веселого, Юр'єва, Миколаївки та Луганського ливарного заводу.pdf`):**
   - URL Викитеки: `https://uk.wikisource.org/wiki/Архів:ДАЛуО/62/1/1`
   - URL Commons: `https://commons.wikimedia.org/wiki/File:ДАЛуО_62-1-1._1811._Ревізькі_книги...` (точное имя файла: `ДАЛуО 62-1-1. 1811. Ревізькі казки сіл Олександрівки, Веселого, Юр'єва, Миколаївки та Луганського ливарного заводу.pdf`)
   - **Оглавление по сёлам:** **НЕТ** ни на Викитеке, ни на странице файла Wikimedia Commons.
   - **Метаданные Commons (`imageinfo`):** **`87` страниц**, размер **`115 937 003` байт (~110,6 МБ)**, 1811 г.
   - **Вывод:** небольшой объём (87 страниц) позволяет при необходимости быстро просмотреть его на с. Весёлое / Луганск.

### Сравнительная сводка PDF-файлов на Commons
| Параметр | `ДАХО 40-110-200` | `ДАЛуО 62-1-1` |
|---|---|---|
| Год документа | `1818` | `1811` |
| Реальное число страниц (`imageinfo`) | `1510` | `87` |
| Размер файла | `944 714 146` байт (~901 МБ) | `115 937 003` байт (~110,6 МБ) |
| Оглавление по сёлам | Нет | Нет |
| Приоритет просмотра для Muse | Низкий (ждём ДАХО) | Средний (можно проверить с. Весёлое) |

### 4.2. Сверка 2 карточек OpenList (`R-024`) с `person-register.csv`
| Персона OpenList | Год и место рождения | Наличие в `person-register.csv` | Решение по внесению |
|---|---|---|---|
| Михайличенко Филипп Фёдорович | `1903`, п. Уразово | **Да (`M:P-0022`, строка 23, `A-0031`)** | Дубль не нужен |
| Михайличенко Максим Андреевич | `1905`, с. Ново-Млинск (Харьк. обл.) | Нет | Пока не вносить (не из Уразово, приговор не раскрыт из-за CAPTCHA) |
1. **Михайличенко Филипп Фёдорович (1903, п. Уразово):**
   - **УЖЕ ЕСТЬ в `person-register.csv` как `M:P-0022`** (строка 23, добавлен `13.11.2026` по Книге памяти Белгородской обл. / ВГД, артефакт `A-0031`, статус `candidate`).
   - Карточка OpenList полностью совпадает (единоличник, арест 1931 г., постановление УНКВД от `19.11.1939`, реабилитирован `17.03.2003`). Дублировать в CSV не нужно.
2. **Михайличенко Максим Андреевич (1905, с. Ново-Млинск Харьковской обл., проживал в Уразово):**
   - В `person-register.csv` **отсутствует**.
   - Учитывая место рождения в Харьковской обл. (не Уразово) и отсутствие текста приговора (заблокирован CAPTCHA на OpenList), вносить в CSV как кандидата преждевременно — оставлен в журнале поиска (`M:S-0039`).

---

## 5. CONFLICTS, GAPS & ANOMALIES

1. **Отсутствие CLI `obscura` в системе:** установка плагина через `agy plugin install` не загрузила нативный бинарник `obscura`; требуется ручной запуск официального установщика из `README.md` пользователем.
2. **Расхождение числа страниц `ДАХО 40-110-200`:** в описи Викитеки указано `1020`, тогда как реальный PDF на Commons содержит **`1510`** страниц (~901 МБ) и не имеет оглавления по сёлам.
3. **Архитектурное ограничение `familio.org` SSR:** `__NEXT_DATA__` содержит только базовые географические поля `settlement` без архивных ссылок и списков фамилий/исследователей.
4. **Очередь Muse (`MUSE-TASK-015`):** `REQ-0015` (РГВА) одобрен к отправке на `rgva_rf@mail.ru`; `REQ-0002` (ГАВО) ожидает заполнения и подписи формы пользователем (`02b-gavo-form-SIGNED.pdf`).

### Чеклист и изменённые файлы (`TASK-025`)
- **Изменённые и добавленные файлы в коммите:**
  - `project/cases/shared/familio-ssr-5villages-2026-11-30.json` (SSR-дамп Familio по 5 сёлам)
  - `project/ops/archive-requests.csv` (`REQ-0002` и `REQ-0015` → `MUSE-TASK-015`)
  - `project/ops/STATE.md` (статус `R-025`, одобрение РГВА/ГАВО)
  - `project/ops/reports/R-025-obscura-diag-familio-ssr-and-commons-toc.md` (настоящий отчёт)
- **Следующие действия для пользователя и Muse:**
  1. При желании установить CLI `obscura` командой из раздела 2.2 (`obscura-plugin-installer.sh` или `brew install epicsagas/tap/obscura-plugin`).
  2. Подписать и сохранить `02b-gavo-form-SIGNED.pdf` для передачи Muse (`REQ-0002`).
  3. Отправить одобренный `09-rgva-pow-nikolay-draft.txt` на `rgva_rf@mail.ru` через Muse (`MUSE-TASK-015`).
  4. Продолжить работу Muse над `M-014` (брак и рождение Федота Бовды в Воскресенской ц. с. Новый Злеев).
- **Итог проверок:**
  - `python3 project/ops/validate_registers.py` → **`OK`**;
  - PII-скан → **`CLEAN`**;
  - `git push` не выполнялся.
