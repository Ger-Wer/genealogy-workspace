# R-069: Аудит каталога `rodometrika.com`, подготовка 3 черновиков офлайн-запросов и read-only предполётная проверка харденинга `tree.kuld.uk`

**Дата:** `2026-12-02`  
**Задача:** `TASK-H-022`  
**Режим:** STRICT READ-ONLY для CSV-реестров, Git и продакшн-конфигов `amsterdam` (`0 PII`, `TMP_CLEAN=True`).

---

## Раздел 1. Аудит каталога `https://rodometrika.com/` по 4 губерниям и 9 населённым пунктам

**Метод проверки:** поиск `?s=` и AJAX на `rodometrika.com` возвращают HTTP 500 («На сайте возникла критическая ошибка»), REST API (`wp-json/wp/v2/product` и `documents`) по целевым пунктам даёт `0`; каталог проверен полным живым обходом всех уездов в 4 разделах `/geography/` (`Харківська 1051`, `Чернігівська 1165`, `Катеринославська 735`, `Воронезька 15`).

**Общий формат доступа:** прямых открытых ссылок на сканы дел на `rodometrika.com` нет — размещены текстовые архивные описи (фонд, опис, дело, годы) и форма платной/сервисной заявки (`https://rodometrika.com/zayavka-na-genealogichnij-poshuk/`).

| Населённый пункт | Найдено записей на `rodometrika.com` | Архивные шифры и годы дел | Закрывает ли наш офлайн-пробел? | Формат доступа | Проверенный URL |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Хатнє / Хатнее** | **1** (`Хатне`, Духо-Сошествіївська ц., Вовчанський пов.; вкл. приход х. Рогозянка) | `ДАХО ф. 40`: `оп. 110` (`1803–1841`: спр. 180–213, 316, 317, 320, 331), `оп. 105` (`1851–1875`: спр. 519–600), `оп. 113` (`1877–1888`: спр. 15–229) | **Частично только как опись** (`1850–1888`); сканов онлайн нет, **`1889–1919` и ревизий `1858` (`434–435`) нет** | Текстовая опись / платная заявка | [hatne](https://rodometrika.com/geography/harkivska-guberniya/vovchanskij-povit/velikoburluczka-volost/hatne/) |
| **Рогозянка** | **3** (`Рогозянка (?)` Вовчанського пов. + `Рогозянка Велика/Мала` Харківського пов.) | Вовчанський пов. (Миколаївська ц.): `ДАХО ф. 40, оп. 110` (`1803–1810`: спр. 178, 192а, 193, 316, 317, 320). Харківський пов.: `1779–1918` (`оп. 105, 109, 110, 113, 127`) | **Нет** (наша Рогозянка — приход с. Хатнє; за `1850–1919` по Вовчанскому уезду новых дел нет) | Текстовая опись / платная заявка | [rogozyanka](https://rodometrika.com/geography/harkivska-guberniya/vovchanskij-povit/nevidoma-volost-vovchanskij-povit/rogozyanka/) |
| **Великий Бурлук** | **1** (`Бурлук Великий`, 3 церкви) | `ЦДІАК 1989-1-543, 544, 547` (`1742–1745`); `ДАХО ф. 40, оп. 109, 110, 105, 113` (`1749, 1800–1890`) | **Нет** (дублирует известные описи до `1890`; без `1891–1919` и неправославных метрик) | Текстовая опись / платная заявка | [burluk-velikij](https://rodometrika.com/geography/harkivska-guberniya/vovchanskij-povit/velikoburluczka-volost/burluk-velikij/) |
| **Вовчанськ** | **1** (`Вовчанськ`, 4 вкладки) | `ЦДІАК 1982/1` (`1782–1793`), `2007/1` (`1743–1758`); `ДАХО ф. 40` (`1803–1888`), `ф. 958 оп. 1 спр. 20, 25, 27` (`1872–1873`, евр.) | **Нет** (сканов нет; `ф. 958` 1872–1873 офлайн) | Текстовая опись / платная заявка | [vovchansk](https://rodometrika.com/geography/harkivska-guberniya/vovchanskij-povit/povitove-misto-vovchanskij-povit/vovchansk/) |
| **Зліїв** (Новий / Великий / Малий) | **1** (`Зліїв Великий`, Воскресенська ц.) | `ДАЧО ф. 679`: `оп. 1 спр. 34` (`1806`), `спр. 459` (`1804`, списки), `оп. 10 спр. 1976, 1994, 2002, 2029, 2049, 2075` (`1875–1919`) | **НЕТ** — пробел **Злеев `1807–1874`** (вкл. 6 книг о смерти `1830–1843`) **не закрыт** | Текстовая опись / платная заявка | [zliiv-velikij](https://rodometrika.com/geography/chernigivska-guberniya/gorodnyanskij-povit/petrushinska-volost/zli%d1%97v-velikij/) |
| **Лопатина** (`Лопатні`) | **2** (Городнянський пов. + Суразький пов.) | `ДАЧО ф. 679 оп. 10 спр. 20401, 20402, 2042, 2072` (`1897–1918`); `ГАБО 251/1/...` (`1863–1922`) | **Нет** (метрики XVIII в. не представлены) | Текстовая опись / платная заявка | [lopatni](https://rodometrika.com/geography/chernigivska-guberniya/gorodnyanskij-povit/lyubeczka-volost/lopatni-lyubeczka-volost/) |
| **Вергунка** | **0** (есть категория волости без с. Вергунка) | — | **НЕТ** (`ДАЛуО ф. 126` отсутствует) | — | [ekaterinoslavskaya](https://rodometrika.com/geography/ekaterinoslavskaya-guberniya/) |
| **Веселеньке** | **0** | — | **НЕТ** | — | [ekaterinoslavskaya](https://rodometrika.com/geography/ekaterinoslavskaya-guberniya/) |
| **Уразово** | **0** (в разделе `Воронезька (15)` только 11 сёл Валуйского уезда в `ДАЛО ф. 126 оп. 31`: Бабичеве, Багачка, Двулучне, Казарик, Лантратове, Ново Олександрівка, Новопавлівка, Новотроїцька, Розспасіївка, Сиротине, Циганівка) | — | **НЕТ** | — | [voronezka](https://rodometrika.com/geography/voronezka-guberniya/) |

---

## Раздел 2. Готовые черновики офлайн-запросов (`project/ops/drafts/`, `0 PII`)

Подготовлены и сохранены 3 готовых текста с точными проверенными шифрами из `R-065`, `R-066`, `R-067`, `M-029` и плейсхолдерами вместо личных данных:

1. [`project/ops/drafts/DRAFT-01-DAHO-R6531-Khatnie-RATS.md`](file:///Users/gerwer/Desktop/genealogy-workspace/project/ops/drafts/DRAFT-01-DAHO-R6531-Khatnie-RATS.md) — официальное обращение в ДАХО (укр.) по **Хатнянській с/р** (`ДАХО ф. Р-6531`): брак Грозы Г. Ф. и Яновской Е. Т. (`1934–1937`, `оп. 74 спр. 7`, `оп. 75 спр. 10`, алфавиты `оп. 74–77`), смерти Яновского Стефана и Тихона Степановича (`1929–1937`, `оп. 73 спр. 95, 105, 114`, `оп. 74 спр. 6`, `оп. 75 спр. 9`, `оп. 76 спр. 12`, `оп. 77 спр. 13` и алфавиты).
2. [`project/ops/drafts/DRAFT-02-TSAMO-Yanovskiy-UPK.md`](file:///Users/gerwer/Desktop/genealogy-workspace/project/ops/drafts/DRAFT-02-TSAMO-Yanovskiy-UPK.md) — заявление в ЦАМО РФ (рус.) по двум офицерским/наградным карточкам ВОВ для установления национальности, соцпроисхождения и родственников: **Яновский Иван Тимофеевич** (`26.06.1918`, УПК `kld-card_uchet_officer10602970`) и **Яновский Михаил Тихонович** (`1911`, картотека награждений `шкаф 101, ящик 22`, `podvig-chelovek_kartoteka1009243721`).
3. [`project/ops/drafts/DRAFT-03-UAGenealogy-FB-Post.md`](file:///Users/gerwer/Desktop/genealogy-workspace/project/ops/drafts/DRAFT-03-UAGenealogy-FB-Post.md) — краткий пост в Facebook-сообщество `UAGenealogy` (укр.) по офлайн-пробелам: с. Хатнє (`ДАХО ф. 40 оп. 105/113`, `31-141-434, 435`, `Р-6531`), с. Новий Зліїв (`ДАЧгО ф. 679`, вкл. `679-1-129, 131, 132, 133, 109, 135`), с. Вергунка (`ДАЛуО ф. 126`).

---

## Раздел 3. Read-only предполётная проверка харденинга `tree.kuld.uk` (Cloudflare Tunnel + Zero Trust)

Основано на плане миграции из [`R-053-hardening-audit-and-matrona-crops.md`](file:///Users/gerwer/Desktop/genealogy-workspace/project/ops/reports/R-053-hardening-audit-and-matrona-crops.md) и живой read-only проверке сервера `amsterdam` по SSH (`02.12.2026`):

* **Текущее состояние на `amsterdam` (подтверждено read-only):**
  * Архитектура ОС: **`aarch64` (`arm64`)** — потребуется `.deb` пакет `cloudflared` для `arm64`.
  * `cloudflared`: **не установлен** (`which cloudflared` пусто, `Unit cloudflared.service could not be found`).
  * Порт `127.0.0.1:8880`: **свободен** (`ss -tlnp` показывает только `:80` и `:443` у Caddy).
  * `/etc/caddy/Caddyfile`: блок `http://tree.kuld.uk` (строки `16–37`) отдаёт `/var/www/family-portal/dist` и `/media/*` из `/var/www/family-portal/media` под `basicauth`; соседний блок `http://m0t.duckdns.org` (строки `9–14`) активен и неприкосновенен.
* **Чек-лист переключения (выполнять только после команды пользователя):**
  1. **[Cloudflare Dashboard — от пользователя]:** в *Zero Trust → Networks → Tunnels* создать туннель (например, `amsterdam-tree`), получить одноразовый **токен установки `cloudflared`** (в Git не сохранять).
  2. **[Cloudflare Dashboard — от пользователя]:** в *Zero Trust → Access → Applications* создать Self-hosted приложение для `tree.kuld.uk` с политикой **One-time PIN (OTP по email)** и белым списком email семьи; привязать Public Hostname `tree.kuld.uk` → `http://127.0.0.1:8880`.
  3. **[Cloudflare DNS — гарантия сохранности]:** убедиться, что меняется/проксируется **только CNAME/A-запись поддомена `tree.kuld.uk`**, а корневые **MX / SPF / DKIM / DMARC записи Apple iCloud для `kuld.uk` не затрагиваются**.
  4. **[Сервер `amsterdam`]:** установить `cloudflared` (`arm64`) и выполнить `sudo cloudflared service install <TOKEN>`.
  5. **[Сервер `amsterdam`]:** сделать бэкап `/etc/caddy/Caddyfile` (`Caddyfile.bak-$(date +%F)`), перевести блок `http://tree.kuld.uk` на `http://127.0.0.1:8880`, убрать `basicauth` (оставив `/media/*`, `/dist`, `robots.txt` и security headers), не трогая `m0t.duckdns.org`.
  6. **[Сервер `amsterdam`]:** выполнить `caddy validate` + `sudo systemctl reload caddy` и проверить вход по OTP на `https://tree.kuld.uk`.

---

## Раздел 4. Валидация

* `TMP_CLEAN=True`: временные файлы в `/tmp/` отсутствуют.
* `0 PII`: во всех 3 черновиках и отчёте `R-069` личных данных нет (использованы плейсхолдеры).
* `python3 project/ops/validate_registers.py` и `git status --short`: проверяются после сохранения отчёта (`STRICT READ-ONLY` для CSV и Git).
