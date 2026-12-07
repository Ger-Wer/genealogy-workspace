# R-148: Единая дизайн-система SoFA на всём портале, переделка досье и карты, синхронизация M-075

**Дата:** 2026-12-07
**Задача:** TASK-H-101

## 1. Синхронизация `M-075` (`574 → 578` медиа)
- Подтянуты с `origin/main` (`54d1da4`) отчёт `shared/M-075-volkov-ryazan-lugansk-and-volchansk-1877-births.md` и `4` JPG из `shared/M-075-commons/` (`M075-volkov-vasily-petrovich-loss-report-p5.jpg`, `upk-p1.jpg`, `M075-volkov-fyodor-egorovich-loss-report-p4.jpg`, `M075-volkov-aleksey-fyodorovich-death-list-p23.jpg`).
- Новые сканы зарегистрированы в `project/ops/media_manifest.json` (`578` медиа), добавлен классификатор `M-075-commons` в `project/ops/build_portal_data.py` и обновлены биографии/отрицательные тупики; пересобран `project/web-portal/src/data/familyData.json` (`52 persons, 578 media, 24 mapPoints, 15 requests`).
- Обновлены рабочие CSV-реестры без изменения ядра `confirmed` (`27` персон) и `person-register.csv`:
  - `tetiana-maternal-grandfather`: `A-0085` / `S-0103` (`ДАХО 40-141-57`, `p.1–60` рождения Волчанска 1877 г. = `0`, книга 1877 г. закрыта полностью).
  - `mikhailichenko-volkova-ww2`: `A-0095` / `S-0107` (отсев `Волкова В.П. 1922` — отец `Пётр Николаевич`, с. Суходол; `0` Петра Георгиевича по Ротманово в ВОВ и `1914.svrt.ru`; ряжский кластер отсеян).
- Развёрнуты `M-075-commons/` (4 JPG) и недостававшие `M-052-commons/` на `amsterdam:/var/www/family-portal/media/` (`MISSING_ON_AMSTERDAM: 0`).

## 2. Единая дизайн-система SoFA на всём портале
- **Типографика и палитра (`index.html`, `src/index.css`, `src/App.tsx`):**
  - Удалены шрифты с засечками (`Cormorant Garamond`, `font-serif-display`) и бежево-зелёно-кирпично-фиолетовые акценты.
  - Введён единый системный sans-serif (`-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Inter", system-ui, sans-serif`) + `tabular-nums`, светлый фон `#fafafa`/`#ffffff`, панели `#f5f5f7`, границы `#e5e7eb` и единственный системный акцент Apple Blue `#2563eb`.
- **`TreeTab.tsx`:** заменён жёлто-оранжевый пунктир ветки Бовды на спокойный серо-голубой пунктир (`#94a3b8` линия, `#cbd5e1` рамка, `#f8fafc` фон).
- **`OverviewTab.tsx`:** чистые белые карточки `1px solid #e5e7eb` без цветных верхних полосок и цветных плашек, единая синяя кнопка и синие ссылки `Перейти к ветке`.
- **`DnaTab.tsx`:** спокойная полоса 4-й хромосомы `#2563eb`, нейтрально-синие пилюли и чистый светлый блок разбора `H-005` (`bg-[#f8fafc] border-[#e2e8f0]`) со структурированными метриками.
- **`ArchiveTab.tsx`:** сортировка по умолчанию выводит первыми аннотированные сканы и JPG с превью, добавлены быстрые пилюли-фильтры: `С расшифровкой (16)` | `Сканы и фото (347)` | `PDF-документы (231)` | `Все (578)`.
- **`MediaViewerModal.tsx`:** унифицированы все элементы управления и бейджи правой панели под `#2563eb` / `#f5f5f7` с сохранением жёлтых текстовых подсветок и физических серых линий-выносок.

## 3. Переделка Жизнеописания (`PersonDrawer.tsx`) и Карты (`MapTab.tsx`)
- **`PersonDrawer.tsx`:** просторная белая панель (`max-w-[960px]`) с квадратным аватаром `56×56`, крупным ФИО (`26–28px`), одной строкой дат и места, тихой ссылкой `Показать связь`, 1–2 строками вводного резюме и двумя воздушными колонками (`68%` / `28%`):
  - слева — семантическая таблица `Год | Событие` (без рамок и длинных файловых тегов, аккуратные синие ссылки `Скан ↗`), сворачиваемый блок архивных заметок и галерея миниатюр;
  - справа — чистая мета-колонка (`Рождение`, `Смерть`, `Сословие и статус`, кликабельная `Семья`, `Архивных материалов`).
- **`MapTab.tsx`:** full-bleed карта (`calc(100vh - 3.5rem)`) на светлой минималистичной подложке `Esri World_Light_Gray_Base` + полупрозрачный слой границ `World_Light_Gray_Reference` (заменены CARTO-тайлы, отдававшие `API KEY REQUIRED`), голубые маркеры `#2563eb` с белым ореолом и умным разведением подписей по уровню зума (`11` непересекающихся меток на `zoom < 8`, все `24` при приближении), плавающая стеклянная карточка в левом верхнем углу (`w-[290px]`, `24 места в архиве`, переключение к карточке места с `flyTo`).

## 4. Проверки и живой деплой на `amsterdam`
- `python3 project/ops/validate_registers.py` → `ИТОГ ВАЛИДАЦИИ: OK`.
- `python3 project/ops/build_portal_data.py` → `52 persons, 578 media, 24 mapPoints, 15 requests`.
- Unit/инвариантные тесты (`esbuild` + `node`, `persons=52, media=578, annotated=16`), `npx tsc --noEmit` & `npm run build` (`✓ 1586 modules transformed`) — без ошибок.
- Playwright Chromium (`1440×900`): проверены все вкладки, `ERRORS_COUNT: 0 []` (после дозаливки `M-052-commons`), визуально проверены `4` скриншота `/tmp/sofa_v2_*.png` и удалены (`TMP_CLEAN=True`).
- Деплой через `bash ./deploy.sh` на `amsterdam:/var/www/family-portal/dist/`:
  - `dist/index.html` SHA-256 1:1 (`LOCAL_SHA == REMOTE_SHA`): `7329c319e08f4c971106d9f33c191c9ec2ab21df09de38844ce283179c7979a2`.
  - `dist/assets/index-BNE0MkGx.js` SHA-256 1:1 (локально и на `amsterdam`): `87ebc1a77b1d68ca182ce4cd5a9c0ffa22e6a0ffacb7dc42e6d648554103e84b`.
  - `curl -sI https://tree.kuld.uk` → `HTTP/2 401`.
- Изоляция `amsterdam`: `10` штатных контейнеров, `0` контейнеров `genealogy`, `0 SECRETS`, `0 PII`; защищённое ядро (`27` персон) и `person-register.csv` не затронуты (`PROTECTED_FILES_CLEAN=True`).
