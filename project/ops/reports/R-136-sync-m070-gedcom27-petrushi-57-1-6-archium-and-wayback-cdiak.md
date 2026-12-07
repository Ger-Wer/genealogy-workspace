# R-136: Синхронизация M-070, GEDCOM 27 персон, Archium viewer URLs и Wayback ЦДІАК

**Дата:** 2026-12-07
**Задача:** TASK-H-089

## 1. Синхронизация `M-070`, обновление `GEDCOM` (`26 → 27`) и деплой `tree.kuld.uk`
- В `project/exports/myheritage-confirmed-core.ged` добавлен `@I0027@ INDI` (`Алексей Федотович /Бовда/`, `1922`, `с. Малый Злеев`, `FAMS @F0005@`) без изменения прежних `26` персон (итого `27` `INDI`).
- Обновлены CSV-реестры без новых `P-...`:
  - `tetiana-maternal-grandfather`: `A-0078` / `S-0096` (`M-070`: `0` Яновских/Хатнего в `ДАХО 40-109-203` 1865 и `40-141-57` 1877 браки/смерти) и `A-0079` / `S-0097` (`R-135`: `archium.cdiak` `1991-1-48`, `1991-1-76`, `ф. 1865`, `ф. 2200`; списание `hryc.by`).
  - `mikhailichenko-volkova-ww2`: `A-0091` / `S-0103` (`M-070`: `0` Волковых-мужчин в `ДАЛуО 62-1-1` 1811; сохранён `M070-bovda-aleksey-fedotovich-vpp-l197-veselenkaya.pdf`, `vpp2003512352` стр. `5864`).
- В `project/ops/media_manifest.json` добавлен `M070-bovda-aleksey-fedotovich-vpp-l197-veselenkaya.pdf` (`556` медиа).
- Обновлён `project/ops/build_portal_data.py` (`M-070-commons` и `negativeProofs` для `ДАЛуО 62-1-1` и `ДАХО 40-109-203 / 40-141-57`).
- `python3 project/ops/validate_registers.py` → `ИТОГ ВАЛИДАЦИИ: OK`.
- Пересобран `familyData.json` (`52 persons, 556 media, 24 mapPoints, 15 requests`) и `dist/` (`npm run build`, `1584` модуля), задеплоено на `amsterdam:/var/www/family-portal/` (вкл. `/media/M-070-commons/`). `curl -sI https://tree.kuld.uk` → `HTTP/2 401`.

## 2. `archium.cdiak.archives.gov.ua` и обход `403` `cdiak.archives.gov.ua` через `web.archive.org`
- **Viewer URLs в `Archium`:** подтверждено наличие онлайн-сканов для обоих дел `ф. 1991`:
  - `ЦДІАК 1991-1-48` (`1791`, с. Великий Бурлук + с. Рогозянка, `33` арк.) → `https://archium.cdiak.archives.gov.ua/files/108069/`
  - `ЦДІАК 1991-1-76` (`1799`, с. Великий Бурлук, `15` арк.) → `https://archium.cdiak.archives.gov.ua/files/108098/`
- **Wayback Machine CDX API:** для `cdiak.archives.gov.ua/baza_geog_pok/*` найдено `20` снимков главной формы поиска (`2016`), для `spysok_fondiv/1989*` и `1991*` — `0` снимков.
- **Супряга `ЦДІАК 57-1-6`:** дело найдено (`1430` стр., `2 575 388` байт), при текстовом поиске по сырому ответу `row["url"]` совпадений `Петруш*`/`Новик*`/`Бовд*`/`Злѣев*` не извлечено.

## 3. Изоляция `amsterdam`
- `10` штатных контейнеров, `0` контейнеров `genealogy`, `0 SECRETS` и `0 PII`.
