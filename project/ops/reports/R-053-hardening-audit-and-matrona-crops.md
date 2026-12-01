# R-053: Арбитражные кропы 1894/1897, опись Хатнего 1818 (`ДАХО 40-110-200`) и READ-ONLY аудит харденинга `tree.kuld.uk`

**Дата:** `2026-12-01`  
**Задача:** `TASK-H-006`  
**Режим:** `STRICT READ-ONLY` для сервера `amsterdam`, DNS, Caddy и CSV-реестров (`git commit`/`push` не выполнялись).

---

## 1. Арбитражные 300 DPI кропы загадки 1894 / 1897 гг. (вне Git)

В папку `/Users/gerwer/Desktop/arb-crops-r052/` сохранены 2 PNG-файла (`300 DPI`, через `PyMuPDF 1.24.14` + `Pillow 13.0.0`):
1. `Frame312_1894_Paraskeva_left_300dpi.png` (`663 KB`) — запись № 68 (`09.10.1894`, Параскева, родители: `Антонъ Никифоровъ Бовда` и `Матрона Емельянова`) из `FS-M-014/FS_7783184_img312_Birth_Paraskeva_Bovda_1894_left.pdf`.
2. `Frame193_1897_Tatiana_left_300dpi.png` (`720 KB`) — запись рождения Татьяны (`1897`, родители: `Тимофей [Антоновъ?] Бовда` и `Матрона Емельянова`) из `FS-M-016/FS_7783184_sub2img193_Birth_Tatiana_Timofey_Bovda_1897_left.pdf`.

---

## 2. Проверка локальных сканов Хатнего 1818 г. (`ДАХО 40-110-200`)

- **Локальное наличие:** в `shared/FS-M-*` сканы `ДАХО 40-110-200` (1818 г.) **отсутствуют** (в `FS-M-003` — ревизия 1858 г. `FS_5684864`, в `FS-M-018` — каталоги `UaRoots`).
- **Источник и точные координаты по `search-log.csv` (`S-0024`, `S-0028`, `S-0029`, `S-0030`):**
  - Дело `ДАХО 40-110-200` (1818 г., Волчанский уезд, 1020 архивных л.) размещено как единый PDF (`901 МБ`) на **Wikimedia Commons** (не FamilySearch DGS) и читается постранично через **MediaWiki Commons API (`imageinfo iiurlparam`)** без скачивания всего файла.
  - Точный диапазон с. Хатнее (Духо-Сошественская церковь, № 36 из 37 в реестре): **стр. PDF `1420–1479`** (`лл. 967–998`, ровно 32 архивных листа, 60 стр. PDF; далее со стр. `1480` идёт сл. Козинка).
  - **Статус частей:**
    - **Часть 1 (рождения):** стр. PDF **`1420–1451`** — **НЕ проверена** (кроме титула и стр. `1450`).
    - **Часть 2 (браки):** стр. PDF **`1452–1461`** — **полностью закрыта** (`27/27` браков, `0` целевых).
    - **Часть 3 (умершие):** стр. PDF **`1462–1479`** — **НЕ проверена**.
- **Вывод:** ставить задачу для Muse на FamilySearch не требуется — Часть 1 (`1420–1451`) и Часть 3 (`1462–1479`) можно дочитать напрямую через Wikimedia Commons API превью.

---

## 3. READ-ONLY аудит инфраструктуры `https://tree.kuld.uk` и план миграции

### 3.1. Текущее состояние сервера `amsterdam` (`158.178.151.20`)
- **Caddy:** версия **`2.6.2`**, сервис `caddy.service` (`loaded active running`).
- **Конфигурация `/etc/caddy/Caddyfile` (`http://tree.kuld.uk`, строки 16–37):**
  - `basicauth` для пользователя `vadym` (хэш `[REDACTED]`).
  - `handle_path /media/*` → `/var/www/family-portal/media` (`CDIAC-57-1-8`, `FS-M-001..007`, `FS-M-012`, `FS-M-014` и др.).
  - `handle` → `/var/www/family-portal/dist` (`try_files {path} /index.html`).
  - Заголовки: `X-Robots-Tag "noindex, nofollow, noarchive"`, `X-Content-Type-Options "nosniff"`, `X-Frame-Options "SAMEORIGIN"`, `Referrer-Policy "no-referrer"`, `-Server`, `encode zstd gzip`.
- **`cloudflared`:** в системе не установлен (`which cloudflared` пусто, активных туннелей нет).
- **Карта безопасности (соседние контейнеры и порты, не трогать):**
  - Контейнеры: `aegis-quant-core-trader-1`, `aegis-quant-nightly-brain-1`, `aegis-quant-worker-orchestrator-1`, `aegis-quant-market-ingestor-1`, `aegis-quant-timescaledb-1` (`5432`), `aegis-quant-redis-1` (`6379`), `clove-gateway`, `sheeridverify-tls` (`127.0.0.1:18443->8443`), `sheeridverify` (`127.0.0.1:18787->8787`), `codex-gateway`.
  - Порты: `80`, `443` (Caddy), `2019` (Caddy admin), `1080`, `8877`, `8317`, `40000`, `35555`, `5201`, `18443`, `18787`, `22`, `111`.

### 3.2. Эталонный DNS Baseline (`dig`, состояние «ДО»)
- **`tree.kuld.uk` (`A` / `AAAA`):** `104.21.50.64`, `172.67.157.141` / `2606:4700:3035::6815:3240`, `2606:4700:3032::ac43:9d8d` (поддомен уже проксируется через Cloudflare).
- **`kuld.uk` (`MX`, почта Apple iCloud — НЕПРИКОСНОВЕННА):**
  - `10 mx01.mail.icloud.com.`
  - `10 mx02.mail.icloud.com.`
- **`kuld.uk` (`TXT`):**
  - `"apple-domain=MpKSawTVTCY5pLQ7"`
  - `"apple-domain=pFYNRXR6xrziWToQ"`
  - `"v=spf1 include:icloud.com ~all"`
- **`sig1._domainkey.kuld.uk` (`CNAME` + `TXT`):**
  - `sig1.dkim.kuld.uk.at.icloudmailadmin.com.` (`v=DKIM1; k=rsa; ...`)
- **`_dmarc.kuld.uk`:** отсутствует.

### 3.3. Пошаговый план миграции на `cloudflared` + Cloudflare Zero Trust Access
1. **В панели Cloudflare (строго для поддомена `tree.kuld.uk`):**
   - **НЕ ТРОГАТЬ** записи `MX`, `TXT` (`apple-domain=...`, `v=spf1`) и `sig1._domainkey` корневого домена `kuld.uk`.
   - В **Zero Trust → Networks → Tunnels** создать туннель (например, `amsterdam-tree`), получить токен установки (в репозиторий не сохранять).
   - В **Zero Trust → Access → Applications** создать Self-hosted приложение для `tree.kuld.uk` с политикой **One-time PIN (OTP по email)** и разрешённым списком адресов семьи.
   - В разделе **SSL/TLS** для `tree.kuld.uk` (Page Rule / Configuration Rule или общий режим при наличии Origin/Tunnel) перевести трафик на туннель: Cloudflare завершает TLS на edge и отдаёт запрос по локальному HTTP в туннель (без `SSL: Flexible` к публичному IP:80).
2. **На сервере `amsterdam`:**
   - Установить `cloudflared` (`arm64` `.deb` из официального репозитория Cloudflare) и зарегистрировать сервис `cloudflared service install <TOKEN>`.
   - Настроить Public Hostname в туннеле: `tree.kuld.uk` → `http://127.0.0.1:8880` (свободный локальный порт).
   - Сделать резервную копию `/etc/caddy/Caddyfile` (`cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.bak-$(date +%F)`).
   - Заменить блок `http://tree.kuld.uk` в `/etc/caddy/Caddyfile` на `http://127.0.0.1:8880`, **убрать `basicauth`**, сохранив `/media/*`, `/dist`, `robots.txt` и все security headers (`X-Robots-Tag`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `-Server`, `encode zstd gzip`).
   - Проверить синтаксис `caddy validate --config /etc/caddy/Caddyfile` и применить `sudo systemctl reload caddy` (соседние сайты и контейнеры не затрагиваются).
   - Удалить старую публичную `A`-запись `tree.kuld.uk` только после того, как туннель автоматически создаст `CNAME` `tree.kuld.uk → <tunnel-id>.cfargotunnel.com` (или обновить `A` на `CNAME` туннеля в рамках одного окна).
3. **Проверка (Smoke-test):**
   - Вне сервера: `curl -I https://tree.kuld.uk` должен возвращать `302` на страницу Cloudflare Access (`*.cloudflareaccess.com`), а не отдавать SPA напрямую.
   - После ввода OTP: проверка загрузки SPA, медиа `/media/...` и заголовка `X-Robots-Tag: noindex, nofollow, noarchive`.
   - Повторно выполнить `dig +short kuld.uk MX` и `dig +short kuld.uk TXT` — убедиться в 100% совпадении с эталоном «ДО».
4. **План отката (Rollback за 2 минуты):**
   - Восстановить `A`-запись `tree.kuld.uk → 158.178.151.20` (Proxied) в Cloudflare (удалив `CNAME` туннеля).
   - На `amsterdam` выполнить `sudo cp /etc/caddy/Caddyfile.bak-* /etc/caddy/Caddyfile && sudo systemctl reload caddy`.
   - При необходимости остановить `sudo systemctl stop cloudflared`.

---

## 4. Валидация и чистота

- `TMP_CLEAN=True` (`/tmp/` чист).
- `python3 project/ops/validate_registers.py`: **OK**.
- `git status --short`: только отчёты `R-049`..`R-053`.
