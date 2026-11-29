# R-018: Правка C-0001, ввод 5 кандидатов GWAR, синхронизация cases/README и аудит MyHeritage / Дрездена

- **Дата отчёта:** 2026-11-29
- **Исполнитель:** Data Engineer (в связке с Архитектором)
- **Целевая задача:** TASK-018 — понижение `C-0001` (`unresolved`), добавление 5 кандидатов GWAR `live2/` в CSV, синхронизация `project/cases/README.md` с `MASTER-DOSSIER.md`, read-only аудит `myheritage-profiles` / `myheritage-life-paths`, верификация черновика `07d` (Дрезден) и локальный коммит без `git push`.

---

## 1. Контроль коммита, валидатора и сверки ID

### 1.1. `git show --stat HEAD` (локальный коммит, без `git push`)

```text
commit 79d98477f072450a752fe37ecb1327eb240d0d82 (HEAD -> main)
Author: AI Bot <bot@example.com>
Date:   Sun Nov 29 23:52:50 2026 +0200

    research: downgrade A-0001 claim C-0001, add 5 GWAR candidates, sync cases/README & verify Dresden draft

 project/cases/README.md                            | 124 ++++++++--------
 .../mikhailichenko-volkova-ww2/claims-register.csv |   3 +-
 .../mikhailichenko-volkova-ww2/person-register.csv |   1 +
 .../relationship-register.csv                      |   1 +
 .../claims-register.csv                            |   4 +
 .../person-register.csv                            |   4 +
 .../relationship-register.csv                      |   4 +
 project/ops/MASTER-DOSSIER.md                      |   4 +-
 project/ops/STATE.md                               |   6 +-
 .../R-017-tribunal-audit-and-gwar-mining.md        | 160 +++++++++++++++++++++
 10 files changed, 245 insertions(+), 66 deletions(-)
```

### 1.2. Вывод `python3 project/ops/validate_registers.py` и сверки ID (`/tmp/check_docs.py`)

```text
DOC project/cases/README.md: 43 IDs checked, 0 errors
DOC project/ops/MASTER-DOSSIER.md: 27 IDs checked, 0 errors
=== ВАЛИДАЦИЯ ГЕНЕАЛОГИЧЕСКИХ CSV-РЕЕСТРОВ ===
Проверка кейса: mikhailichenko-volkova-ww2...   [OK]
Проверка кейса: tetiana-maternal-grandfather... [OK]
ИТОГ ВАЛИДАЦИИ: OK (все проверки пройдены успешно)
```

---

## 2. Изменения в CSV (`C-0001` + 5 новых кандидатов GWAR)

1. **`mikhailichenko-volkova-ww2/claims-register.csv` (`C-0001`):** статус понижен с `single-source` на **`unresolved`** с фиксацией хронологической несовместимости `A-0001` (Красноярск 08.12.1941, без года/места рождения) и плена `M:P-0001` (12.09.1941 под Ярцевом, `Stalag 126`, освобождён в 1945 г.).
2. **Добавлены 5 отобранных кандидатов GWAR `live2/` (`candidate`, `deceased`):**
   - `mikhailichenko-volkova-ww2`:
     - **`M:P-0040`** Михайличенко Тихон Иванович (`R-0047`, `C-0073`, `A-0040`; с. Волнович, Уразовская вол., 27-й пех. Витебский п., ранен 04.08.1915).
   - `tetiana-maternal-grandfather`:
     - **`T:P-0027`** Павленко Митрофан Игнатьевич (`R-0027`, `C-0042`, `A-0019`; 1879, с. Хатни, 123-й пех. Козловский п., плен 29.06–01.07.1915).
     - **`T:P-0028`** Мазий (Мазин) Фома Михаилович (`R-0028`, `C-0043`, `A-0019`; с. Хатняя, 302-й пех. Суражский п., болен 14.01/28.11/12.12.1916 — 3 док.).
     - **`T:P-0029`** Мазий Сергей Миронович (`R-0029`, `C-0044`, `A-0019`; н.п. Хажено [Хатнее], 265-й пех. зап. п., болен 20.01.1917).
     - **`T:P-0030`** Мазей Павел Феодорович (`R-0030`, `C-0045`, `A-0019`; х. Григорьевка, 224-й пех. Юхновский п., ранен 07.07.1917).

```diff
--- mikhailichenko-volkova-ww2/claims-register.csv
-C-0001,"Михайличенко Николай Григорьевич назван в документе военного трибунала гарнизона Красноярска от 08.12.1941...",P-0001,event,A-0001,pamyat-naroda-tribunal-1941,,single-source,,...
+C-0001,"Михайличенко Николай Григорьевич назван в документе военного трибунала гарнизона Красноярска от 08.12.1941...",P-0001,event,A-0001,pamyat-naroda-tribunal-1941,,unresolved,,"...Хронологически несовместимо с пленением M:P-0001 12.09.1941 под Ярцево..."
+C-0073,"Михайличенко Тихон Иванович (с. Волнович, Уразовская вол., Валуйский уезд) — возможно, родственник...",P-0040;P-0001,relationship,A-0040,warsearch-gwar,,hypothesis,,...
--- mikhailichenko-volkova-ww2/person-register.csv
+P-0040,Михайличенко Тихон Иванович,deceased,...,A-0040,candidate,...
--- tetiana-maternal-grandfather/person-register.csv
+P-0027,Павленко Митрофан Игнатьевич,deceased,...,1879,,...,A-0019,candidate,...
+P-0028,Мазий (Мазин) Фома Михаилович,deceased,...,A-0019,candidate,...
+P-0029,Мазий Сергей Миронович,deceased,...,A-0019,candidate,...
+P-0030,Мазей Павел Феодорович,deceased,...,A-0019,candidate,...
```

---

## 3. Аудит `myheritage-profiles-2026-11-13.md` и `myheritage-life-paths-2026-11-13.md` (read-only)

### 3.1. Чек-лист расхождений (Errata перед будущим редактированием на MyHeritage)

1. **Трибунал Красноярска `08.12.1941` у `M:P-0001` (`profiles` стр. 101–102, `life-paths` стр. 39–42):** включён в биографию деда без оговорки; по `R-017`/`R-018` (`C-0001` `unresolved`) хронологически несовместим с пленом `Stalag 126` (12.09.1941 – 1945).
2. **`H-005` («материнская линия снята» в `profiles` стр. 514–516):** в тексте от 13.11 материнская линия Татьяны исключена категорично; актуальный баланс — умеренный аргумент X-ДНК в пользу отцовской (`T:P-0003`), но материнская (`T:P-0002`) не исключена полностью (хронология 24.06.1941 vs 01.05.1942).
3. **Место жительства Тихона и Евдокии Яновских (`profiles` разд. 24–25 стр. 438, 448; `life-paths` стр. 343, 351):** указано *«с. Ольховатка»*, тогда как на 29.11 установлено, что приход Ольховатки (`ДАХО 40-128-88`, `40-128-56`) не охватывал Хатнее (там была лишь регистрация восстановления свидетельства 1938 г.).
4. **Алексей Бовда (`profiles` разд. 15, `life-paths` разд. 15):** указано *«даты, место, отчество неизвестны»* — на 29.11 выявлен ведущий кандидат №1 `M:P-0037` (Алексей Федотович Бовда, 1922/1921, с. Малый Злеев → с. Веселовское).
5. **Татьяна Захаровна Сильченко (`profiles` стр. 473–474):** пометка *«в реестрах дел отдельного лица нет»* устарела — внесена как `M:P-0039` (`confirmed`).
6. **Хронология и приходы:** дата рождения Марии Павленко (`01.05.1942`) и её смерть (`08.11.2019`) в обоих файлах указаны **верно**; «Успенской церкви» или ложной триангуляции Chr 16 в этих двух файлах от 13.11 нет; «Михаил Яновский» не упоминается.

### 3.2. Ценные бытовые/биографические детали от 13.11 (проверить перенос)
- В `myheritage-profiles` / `life-paths` зафиксированы точный адрес проживания Марии Павленко (`г. Луганск, ул. Годуванцева, д. 1б, кв. 10`), паспорт `ЕН696270` (декабрь 1997, Жовтневый РВ УМВС Луганска), школа (`Хатнянская СШ № 8`), адрес Татьяны в деле 2020 г. (`с. Хатнее, ул. Кооперативная, 13`), адрес Екатерины Медведевой (`г. Харьков, ул. Костомаровская, 17`), а также загадка персоны **`Анастасия Михайличенко`** (есть в дереве MyHeritage, в делах отсутствует). Эти детали сохранены в `cases/shared/` и частично в `cases/README.md` (`Годуванцева 1б`).

---

## 4. Верификация черновика Дрездена (`07d-dresden-clarification-draft.txt`)

Сравнение с `msg-dresden.json`, `send_dresden_signed.py` и извлечённым текстом PDF `dokst_auskunft_12170_20239_signed.pdf` (`pypdf`):
- **В отправленной анкете 13.11 (`dokst_auskunft_12170_20239_signed.pdf`, стр. 1):**
  - Заявитель (`Antragsteller`): **`Robbins Leon G.`** (`[REDACTED]`, `txt@agentmail.to`).
  - Степень родства (`Verwandtschaftsverhältnis`): **`vnuk`** (внук).
  - В `send_dresden_signed.py`: *«zu meinem Grossvater Mixajlichenko Nikolaj Grigor'evich, geboren 22.11.1915 in Urazovo»*, подпись **`Leon G. Robbins`**.
- **Вердикт:** черновик `07d-dresden-clarification-draft.txt` **на 100% совпадает** с отправленной анкетой 13.11 (заявитель `Leon G. Robbins`, степень родства `meinem Großvater` / `my grandfather`, референс `12170 / sid 20239`). Правка `07d` не требуется.

### Извлечённые поля из `dokst_auskunft_12170_20239_signed.pdf` (`pypdf`, стр. 1):
```text
als Angehöriger (Verwandtschaftsverhältnis: vnuk) [X]
Name / Vorname: Robbins Leon G.
Straße/Hausnummer: [REDACTED], Postleitzahl/Ort: [REDACTED]
E-Mail-Adresse: txt@agentmail.to, Telefonnummer: [REDACTED]
Person: Mixajlichenko Nikolaj Grigor'evich, Geburtsdatum: 22.11.1915, Geburtsort: sl. Urazovo
Status ist unklar [X]
```

### Итоговый текст `project/cases/archive-requests/07d-dresden-clarification-draft.txt` (одобрен для отправки после слова пользователя):
```text
To: Dokumentationsstelle Dresden <auskunft.dokstelle@stsg.de>
Subject: Ergänzung zum Antrag Nr. 12170 / sid 20239 — Michajlitschenko Nikolaj Grigorjewitsch (geb. 22.11.1915)

Sehr geehrte Damen und Herren,
bezugnehmend auf meinen am 13.11.2026 eingereichten Antrag (Nr. 12170 / sid 20239) zu meinem Großvater Nikolaj Grigorjewitsch Michajlitschenko (geb. 22.11.1915 in Urasowo, Stalag 126, Nr. 23437) möchte ich kurz ergänzen, dass sein Status nicht „unklar“ ist: er hat den Krieg überlebt und ist 1980 verstorben (die 110-jährige Schutzfrist ab Geburt ist zudem abgelaufen). / Regarding my application (Ref. 12170 / sid 20239, sent 13.11.2026) for my grandfather Nikolaj Grigorjewitsch Michajlitschenko (born 22.11.1915, Stalag 126, No. 23437), please note that instead of "unklar", he survived the war and passed away in 1980 (110 years since birth have also elapsed).
Mit freundlichen Grüßen / Best regards,
Leon G. Robbins (txt@agentmail.to)
```

---

## 5. CONFLICTS, GAPS & ANOMALIES

1. **CONFLICT-01 (`C-0001` `unresolved`):** статус `C-0001` понижен до `unresolved`, но сама персона `M:P-0001` в строке оставлена до проверки дела ВТ Красноярска в ЦАМО.
2. **GAP-01 (Запрос в Дрезден `07d`):** черновик верифицирован, ожидает одобрения пользователя на отправку.
3. **GAP-02 (Неперенесённые бытовые детали и `Анастасия Михайличенко`):** адрес `Костомаровская, 17` (Е. Медведева) и `Анастасия Михайличенко` в дереве MyHeritage требуют ответа семьи / проверки в будущем.
4. **ANOMALY-01 (Отложенный `git push`):** локальный коммит `79d9847` выполнен без `git push` до заливки результатов Muse (`M-010`).

---

## 6. Сводка синхронизации `project/cases/README.md`

| Раздел `cases/README.md` | Что обновлено |
|---|---|
| Шапка и раздел «Что где лежит» | Ссылки на `MASTER-DOSSIER.md`, `STATE.md`, `archive-requests.csv`; счётчики CSV (`40/44/73/47/33` и `30/20/45/30/22`) |
| Ветка 1 (Михайличенко) | `P-0031`/`P-0032` помечены `✗` (опровергнуты), добавлены `M:P-0040`, коллизия `A-0001` (`C-0001` `unresolved`), ДНК-кластер Фомин–Островская `FT6685720` и дерево Кобыляцких `4557896` |
| Ветка 2 (Волкова, Бовда) | Добавлены `M:P-0037`, `M:P-0038` в таблицу и Mermaid; приходы Вергунки (`ДАЛуО ф. 126`) и Нового Злеева (`FS 2331783`) |
| Ветка 3 (Павленко, Мазий) | Убрана ошибка `р. 1905` у `T:P-0006`; добавлены `T:P-0027..P-0030`; обновлён баланс `H-005` и приход с. Хатнее |
| Ветка 4 (Гроза, Яновские) | Фиксация опровержения прихода сл. Ольховатка (`ДАХО 40-128-88` и `40-128-56`) |

---

## 7. Детальный список добавленных связей и утверждений в CSV (`TASK-018`)

| Кейс | Персона (`person_id`) | Связь (`relationship_id`) | Утверждение (`claim_id`) | Артефакт |
|---|---|---|---|---|
| `mikhailichenko-volkova-ww2` | `P-0040` Михайличенко Тихон Иванович | `R-0047` (`relative` → `P-0001`) | `C-0073` (`hypothesis`) | `A-0040` |
| `tetiana-maternal-grandfather` | `P-0027` Павленко Митрофан Игнатьевич | `R-0027` (`relative` → `P-0025`) | `C-0042` (`hypothesis`) | `A-0019` |
| `tetiana-maternal-grandfather` | `P-0028` Мазий (Мазин) Фома Михаилович | `R-0028` (`relative` → `P-0007`) | `C-0043` (`hypothesis`) | `A-0019` |
| `tetiana-maternal-grandfather` | `P-0029` Мазий Сергей Миронович | `R-0029` (`relative` → `P-0007`) | `C-0044` (`hypothesis`) | `A-0019` |
| `tetiana-maternal-grandfather` | `P-0030` Мазей Павел Феодорович | `R-0030` (`relative` → `P-0024`) | `C-0045` (`hypothesis`) | `A-0019` |

### Список 3 отсеянных кандидатов GWAR (остаются только в `R-017`, в CSV не внесены):
1. `Гроза Антон Павлович` (`groza_volch-p1.txt`, Шиповатская вол., 114-й Новоторжский п., 1916–1917).
2. `Мазий Ефим Наумович` (`maziy_volch-p1.txt`, Велико-Бурлуцкая вол., 331-й Орский п., 1916).
3. `Мазей Федор Иванович` (`maziy_volch-p1.txt`, Шиповатская вол., 302-й Суражский п., 1915).

*Отчёт `R-018-csv-readme-myheritage-sync.md` завершён; `git push` отложен до выгрузки результатов Muse (`M-010`).*

---
- **Контроль целостности:** `validate_registers.py` → `OK`, `/tmp/check_docs.py` → `0 errors` (`cases/README.md`: 43 ID, `MASTER-DOSSIER.md`: 27 ID).
- **Рабочее дерево:** после коммита `79d9847` в working tree находится только настоящий отчёт `R-018-csv-readme-myheritage-sync.md`.
