# R-112: STRICT READ-ONLY аудит сервера `amsterdam` и туннеля Tele2 для изолированного Docker-воркера

**Задача:** `TASK-H-065`  
**Дата:** 2026-12-06  
**Режим:** `STRICT READ-ONLY` на сервере `amsterdam`, в `mempalace`, CSV-реестрах, `project/ops/drafts/`, `confirmed` (`26` персон) и Git (`0 PII`, `0 SECRETS`, `TMP_CLEAN=True`).

---

## Раздел 1. Железо, ОС, архитектура и свободные ресурсы `amsterdam`

| Параметр | Фактическое значение |
| :--- | :--- |
| **ОС и ядро** | `Ubuntu 26.04 LTS (Resolute Raccoon)`, ядро `7.0.0-1016-oracle` |
| **Архитектура CPU** | **`aarch64` (`ARM64`)**, `nproc = 4` |
| **Оперативная память (RAM)** | `23 GiB` всего / `3.0 GiB` занято / **`20 GiB` доступно** |
| **Swap / Load Average** | `Swap: 0B`; `uptime`: `16 days`, `load average: 0.20, 0.29, 0.28` |
| **Диск (`/` и `/var/lib/docker`)** | `96 GiB` всего / `41 GiB` занято / **`56 GiB` свободно** (`43%`) |
| **Размер `/var/www/family-portal/`** | `263 MiB` |

---

## Раздел 2. Статус Docker и готовность к изоляции

| Параметр | Фактическое значение |
| :--- | :--- |
| **Версия Docker / Compose** | Docker `29.1.3`, Docker Compose `v2.40.3+ds1-0ubuntu1` |
| **Статус сервиса и права** | `active`; текущий SSH-пользователь состоит в группе `docker` (`docker ps` работает без `sudo`) |
| **Нагрузка существующих контейнеров** | `10` запущено из `10` (`0` остановлено); суммарно **`1.39%` CPU** и **`923.6 MiB` RAM** |
| **Занятое место (`docker system df`)** | Images: `33.07 GB` (`21.81 GB` reclaimable); Containers: `7.25 MB`; Volumes: `71.04 MB`; Build Cache: `14.08 GB` |
| **Рабочая директория для воркера** | `/opt/genealogy-worker` и `~/genealogy-worker` свободны (не существуют) |

---

## Раздел 3. Аудит туннеля на домашний Wi-Fi Tele2 (`mempalace`, обезличено)

- **Тип туннеля:** `<SOCKS5_PROXY>` (`Residential SOCKS gateway`, TCP-транспорт — по заметкам `mempalace` UDP у оператора режется, поэтому QUIC/Hysteria2 не используются).
- **Текущий статус на `amsterdam`:** активен (`TUNNEL_PROXY_ACTIVE=YES`), прослушивает локальный `<LOCAL_PROXY_ENDPOINT>` на loopback-интерфейсе.
- **Возможность точечного использования из Docker-контейнера:** да. Изолированный контейнер `genealogy-worker` сможет использовать `<LOCAL_PROXY_ENDPOINT>` точечно через proxy-переменные окружения (`ALL_PROXY` / `HTTPS_PROXY` в локальном `.env`, исключённом из Git), не меняя глобальную таблицу маршрутизации хоста и не затрагивая остальные `10` контейнеров.

---

## Раздел 4. Сравнительная сетевая проверка 5 целевых архивов

| Ресурс | Напрямую с `amsterdam` (DNS / HTTP) | Через туннель Tele2 (`<SOCKS5_PROXY>`) | Вывод (куда маршрутизировать) |
| :--- | :--- | :--- | :--- |
| `https://fgurgia.ru/search` | `DNS=1` / `HTTP 200` | `HTTP 200` | **Напрямую** (резервно — через туннель при rate-limit; нужен headless Chromium для XHR) |
| `https://gwar.mil.ru/heroes/` | `DNS=1` / `HTTP 200` (`request.gwar.mil.ru` — `DNS=0`) | `HTTP 200` (`request.gwar.mil.ru` — `HTTP 000 / ERR`) | **Напрямую или через туннель с headless Chromium** (`ignoreHTTPSErrors=True`; проблема `request.gwar.mil.ru` не связана с гео-IP, т.к. домен не резолвится и через Tele2) |
| `https://commons.wikimedia.org/w/api.php` & `upload.wikimedia.org` | `DNS=1` / `HTTP 200`, `301` | `HTTP 200`, `301` | **Строго напрямую с `amsterdam`** (быстро, без нагрузки на сотовый канал) |
| `https://openheritage.online/mcp` | `DNS=2` / `HTTP 200` (`server-card.json`; `405` на `HEAD /mcp`) | `HTTP 200` | **Строго напрямую с `amsterdam`** |
| `https://ridni.org/karta/` | `DNS=2` / `HTTP 200` | `HTTP 200` | **Напрямую с `amsterdam`** (нужен headless Chromium для JS-карты) |

---

## Раздел 5. Рекомендация по архитектуре изолированного `genealogy-worker`

1. **Базовый образ под `ARM64` (`aarch64`):** `mcr.microsoft.com/playwright/python` (`linux/arm64` / мультиарх-тег под Python 3.12 + Chromium) или `python:3.12-slim-bookworm` (`arm64`) + `playwright` (`chromium`) + `poppler-utils` + `pillow` + `pymupdf`.
2. **Лимиты и изоляция:**
   - Выделенный каталог `/opt/genealogy-worker/` с собственным `docker-compose.yml` и `.env` (добавить `.env` в `.gitignore`).
   - Лимиты: `mem_limit: 2g`, `cpus: 1.5` (при `20 GiB` свободной RAM и `4` CPU нагрузка минимальна).
   - **Порты наружу НЕ открывать** (`ports:` отсутствует — только outbound-воркер или одноразовый `docker compose run --rm`).
   - Никакого монтирования `/var/www/family-portal/`, `Caddyfile` или чужих Docker-сетей (`networks` — собственная изолированная сеть или `bridge` без доступа к внутренним сетям других сервисов).
3. **Подключение `<LOCAL_PROXY_ENDPOINT>`:** передавать proxy-адрес (при необходимости для точечных запросов) через внешний к Git файл `/opt/genealogy-worker/.env` (`PROXY_URL=...`), без записи реальных IP/портов в репозиторий.
