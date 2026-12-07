# R-146: Апгрейд портала tree.kuld.uk (Фаза 2 в стиле SoFA: Split-view, SVG-подсветки, режим разметки) и синхронизация M-074

**Дата:** 2026-12-07
**Задача:** TASK-H-099

## 1. Синхронизация `M-074` (`567 → 574` медиа)
- Подтянуты с `origin/main` отчёт `shared/M-074-daho-f14-noble-books-and-volkov-viktor-full.md` и `7` JPG-сканов в `shared/M-074-commons/`.
- Новые медиа зарегистрированы в `project/ops/media_manifest.json` (`574` записей).
- Обновлены рабочие CSV-реестры без изменения `project/exports/myheritage-confirmed-core.ged` (`27` персон) и `person-register.csv`:
  - `project/cases/tetiana-maternal-grandfather/artifact-register.csv` и `search-log.csv`: добавлены `A-0084` / `S-0102` (`ДАХО Ф. 14 оп. 11` Ч. 2/Ч. 3 — `0` Яновских/Ширковых, негативное доказательство; `Перерва А.С. 1909`).
  - `project/cases/mikhailichenko-volkova-ww2/artifact-register.csv` и `search-log.csv`: добавлены `A-0094` / `S-0106` (`Волков Виктор Петрович 08.04.1922`, УПК `5740059`).
- В `project/ops/build_portal_data.py` добавлена классификация `M-074-commons`, загрузка `project/ops/media_annotations.json`, карточки `FAT:VOLKOV_PYOTR`, `FAT:YANOVSKY_STEPAN` и `negativeProofs`; пересобран `project/web-portal/src/data/familyData.json` (`52 persons`, `574 media`, `24 mapPoints`, `15 requests`).
- `M-074-commons/` развёрнут на `amsterdam:/var/www/family-portal/media/M-074-commons/`.

## 2. Реализация Фазы 2 в стиле SoFA (`project/web-portal/src/`)
1. **Эталонные аннотации (`project/ops/media_annotations.json`):**
   - `16` сканов и отреставрированных портретов, `18` подсветок с координатами в процентах и дословной транскрипцией.
   - Координаты вычислены программно на `amsterdam`: OpenCV `matchTemplate` (`0.866–0.999` на кропах `M064`/`M066`) и `tesseract --tsv` (`PERERVA` `(4.0, 38.8, 94.5, 4.8)`, `R125_598` `(38.8, 17.1, 46.0, 6.5)`, `BOVDA_NAG96` `(29.26, 58.28, 57.82, 4.5)`).
2. **Split-view просмотрщик (`src/components/MediaViewerModal.tsx`, `src/types.ts`, `src/App.tsx`):**
   - Двухпанельный просмотрщик на базе нативного `<dialog>` (`overscroll-behavior: contain`, `min-w-0`): слева — зум, панорамирование и листание галереи; справа — вкладки метаданных, список предков на странице/фото (`Предки на странице (N)`), дословная транскрипция и контекст.
   - SVG-оверлей жёлтых рамок (`Подсветки (N)`) с нумерацией (`#1`, `#2`) и двусторонней синхронизацией hover/focus между рамкой на скане и карточкой предка/транскрипции.
   - Интерактивный режим разметки (`Разметить`): выделение новой области на скане с предпросмотром в `localStorage` и экспортом (`Скопировать JSON`).

## 3. Проверка, деплой и изоляция
- `python3 -m py_compile project/ops/build_portal_data.py` → exit `0`.
- `npx tsc --noEmit` (в `project/web-portal`) → exit `0`.
- `bash ./deploy.sh` (`vite build` → `✓ 1585 modules transformed`, `✓ built in 11.79s`):
  - `dist/index.html` SHA-256 (1:1 локально и на `amsterdam`): `ec35537395825eb0bdc5e4232a97c7849b74549cd6c4e83c0b51048ebb81ce98`.
  - `dist/assets/index-CKZJs68m.js` SHA-256 (1:1 локально и на `amsterdam`): `58e39551cbfe2a11057c2770ef5df81bd3fb4141d14588796e2c56facab0ad84`.
  - `curl -sI https://tree.kuld.uk` → `HTTP/2 401`.
- Playwright Chromium smoke-тест на живом `/var/www/family-portal/dist` + `/media`: `SVG_RECTS: 2`, `HAS_TRANSCRIPTION: True`, `HAS_PREDS: True`, `ZOOM_TEXT: True`, `RECTS_OFF: 1`, `ANNOTATE_MODE: True`, `ERRORS_COUNT: 0 []`.
- Визуальная проверка скриншота `PN_Bovda_1922_nagradnoy_list_p96.jpg`: жёлтая рамка SVG с бейджем `1` точно накрывает строку `В боях за Советскую Родину тов. БОВДА был...`, справа отображаются `Предки на странице (1)` и `Транскрипция`; временный `/tmp/phase2_split_preview.png` удалён на `amsterdam` и локально (`TMP_CLEAN=True`).
- `python3 project/ops/validate_registers.py` → `ИТОГ ВАЛИДАЦИИ: OK (все проверки пройдены успешно)`.
- `git diff --stat project/exports/myheritage-confirmed-core.ged project/cases/*/person-register.csv` → пусто (`0` изменений в защищённом ядре).
- Изоляция `amsterdam`: `10` штатных контейнеров, `0` контейнеров `genealogy`, `0 SECRETS`, `0 PII`.
