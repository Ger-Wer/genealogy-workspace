# R-145: Фикс пути деплоя портала tree.kuld.uk и верификация боевого бандла

**Дата:** 2026-12-07
**Задача:** TASK-H-098

## 1. Корневая причина сбоя
- Проверка `/etc/caddy/Caddyfile` на `amsterdam` (`caddy` запущен системным сервисом) показала реальную маршрутизацию для `http://tree.kuld.uk`:
  - `handle_path /media/*` → `root * /var/www/family-portal/media`
  - `handle` → **`root * /var/www/family-portal/dist`** (`try_files {path} /index.html`).
- Все деплои начиная с `Dec 6–7` копировали `dist/*` на уровень выше (`/var/www/family-portal/`), из-за чего в `/var/www/family-portal/dist/` оставалась старая сборка от `Dec 3 15:00` (`index.html` SHA256 `023d88cec37c1bae4468faa769a5fa5acbadd01fa78e5cb34e1772551cea8814`), а старые бандлы в `/var/www/family-portal/assets/` копились без очистки.

## 2. Исправление и жёсткая верификация
- Очищены лишние `index.html`, `robots.txt` и устаревшие `assets/` в `/var/www/family-portal/` (каталог `/var/www/family-portal/media/` не тронут); папка `/var/www/family-portal/dist/` полностью пересоздана из локального `project/web-portal/dist/` с правами `caddy:caddy`.
- **Совпадение `sha256sum` 1:1 (локальный `dist/` == боевой `/var/www/family-portal/dist/`):**
  - `index.html`: `a10df9ae34945e5a76e18e5d73054cd83da3fe1cb3946746b23b93186b04c258`
  - `assets/index-DVwmWbaY.js`: `4669aad326e4740463188eae4a9bd201e5d9b717924cbdf97d560a3e4d7788a6`
- **Проверка содержимого боевого бандла `/var/www/family-portal/dist/assets/index-DVwmWbaY.js`:**
  - Присутствуют маркеры Фазы 1: `Рост дерева`, `Связь от центра`, `Как связаны персоны`, `map-activity-badge`, `totalScans:567`.
  - У `M:P-0037` (`Бовда Алексей Федотович`) подтверждено `"layer":1` (без плашки «Кандидат №1»).
- **Проверка медиа в `/var/www/family-portal/media/`:** все `10` папок (`M-065-commons`: `22`, `M-066-commons`: `46`, `M-068-pn`: `5`, `M-069-pn`: `19`, `M-070-commons`: `1`, `M-071-commons`: `2`, `M-073-commons`: `9`, `R-120-commons`: `6`, `R-122-commons`: `3`, `R-125-commons`: `7`) на месте.
- Добавлен каноничный скрипт деплоя [deploy.sh](file:///Users/gerwer/Desktop/genealogy-workspace/project/web-portal/deploy.sh) и `"deploy"` в `package.json`, которые деплоят строго в `/var/www/family-portal/dist/` и сверяют `sha256sum`.

## 3. Проверки и изоляция
- `curl -sI https://tree.kuld.uk` → `HTTP/2 401` (`Basic realm="restricted"`).
- `amsterdam`: `10` штатных контейнеров, `0` контейнеров `genealogy`, `Caddyfile` и `confirmed` не изменялись.
- Локально: `python3 project/ops/validate_registers.py` → `ИТОГ ВАЛИДАЦИИ: OK`.
