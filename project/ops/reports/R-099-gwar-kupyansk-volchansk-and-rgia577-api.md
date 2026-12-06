# R-099: Прямая проверка XHR/JSON API gwar.mil.ru и fgurgia.ru (РГИА ф. 577, оп. 44)

**Задача:** `TASK-H-052`  
**Дата:** 2026-12-05  
**Режим:** `STRICT READ-ONLY` для CSV-реестров, `project/ops/drafts/`, `confirmed` (26 персон) и Git (`0 PII`, `TMP_CLEAN=True`).

---

## БЛОК 1. Прямая проверка Elasticsearch/XHR API `gwar.mil.ru`

1. Из бандла `https://gwar.mil.ru/local/frontend/js/build/js_main.js` (`191 969` байт) извлечён точный API-хост и структура запросов:
   - Хост: `https://request.gwar.mil.ru`
   - Эндпоинты: `/ind/pamyat/.../_search`, `/ind/memorial/_search`, `/ind/podvig/.../_search` (POST/GET к Elasticsearch).
2. **Результат прямого запроса (`python3 urllib` + `ssl._create_unverified_context()`):**
   - `https://request.gwar.mil.ru/ind/pamyat/_search?size=1` → **`<urlopen error [Errno 8] nodename nor servname provided, or not known>`** (домен `request.gwar.mil.ru` не резолвится в DNS).
   - Вывод: прямой программный доступ к поисковому API `gwar.mil.ru` из текущего окружения невозможен без пользовательского браузера/сети.

---

## БЛОК 2. Проверка `fgurgia.ru` (РГИА ф. 577, оп. 44)

- `https://fgurgia.ru/search` отдаёт HTML-оболочку (`<form action="/search">`, Liferay-портал) без открытого REST/JSON API в статическом ответе; интерактивная выдача требует полноценной браузерной сессии.

---

## БЛОК 3. Валидация

- Временные файлы в `/tmp/` удалены (`TMP_CLEAN=True`).
- `python3 project/ops/validate_registers.py` → `OK`.
