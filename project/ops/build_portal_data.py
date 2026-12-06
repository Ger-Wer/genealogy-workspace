#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Генератор данных для кастомного веб-портала рода Mykhailichenko–Pavlenko (https://tree.kuld.uk).
Читает CSV-реестры (mikhailichenko-volkova-ww2, tetiana-maternal-grandfather), archive-requests.csv
и media_manifest.json, применяет sanitize_pii() и формирует:
  project/web-portal/src/data/familyData.json
"""

import csv
import json
import os
import re
from datetime import datetime, timezone

WORKSPACE_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
CASES_DIR = os.path.join(WORKSPACE_ROOT, "project", "cases")
OPS_DIR = os.path.join(WORKSPACE_ROOT, "project", "ops")
OUT_JSON = os.path.join(WORKSPACE_ROOT, "project", "web-portal", "src", "data", "familyData.json")


def std_surname_lat(text):
    if not text:
        return ""
    return text.replace("Mikhailichenko", "Mykhailichenko")


def sanitize_pii(text):
    """Удаляет паспортные номера, конкретные улицы/дома/квартиры, телефоны и email."""
    if not text:
        return ""
    text = std_surname_lat(text)
    text = re.sub(r"Паспорт\s*\([^)]+\)", "Паспорт ([данные скрыты])", text, flags=re.I)
    text = re.sub(r"паспорт\s+[А-ЯЁA-Z]{2}\d{6}[^|]*", "паспорт [данные скрыты]", text, flags=re.I)
    text = re.sub(r"\b[А-ЯЁA-Z]{2}\d{6}\b", "[номер скрыт]", text)
    text = re.sub(
        r"(?:г\.\s*[А-ЯЁа-яё\-]+,\s*)?ул\.\s*[^,;.\)\"]+(?:,\s*д\.\s*[^,;.\)\"]+)*(?:,\s*кв\.\s*\d+)?",
        "[адрес скрыт]",
        text,
        flags=re.I,
    )
    text = re.sub(r"\(Харьков,\s*Костомаровская,\s*17\)", "([архивный адрес 1941 г. скрыт])", text)
    text = re.sub(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", "[email скрыт]", text)
    text = re.sub(r"\+\d[\d\s\-()]{7,}\d", "[телефон скрыт]", text)
    text = text.replace("[WORKING_ADDRESS_SENT]", "[контактный адрес отправлен]")
    return text


def load_csv_map(case_name, filename, pk_col):
    path = os.path.join(CASES_DIR, case_name, filename)
    with open(path, "r", encoding="utf-8") as f:
        return {row[pk_col].strip(): row for row in csv.DictReader(f) if row.get(pk_col)}


def guess_gender(key):
    fem_keys = {
        "M:P-0002", "M:P-0005", "M:P-0009", "M:P-0012", "M:P-0013", "M:P-0017",
        "M:P-0039", "M:P-0041", "M:P-0042", "M:P-0043", "M:P-0046", "M:P-0047",
        "M:P-0048", "M:P-0052", "M:P-0054",
        "T:P-0001", "T:P-0002", "T:P-0005", "T:P-0007", "T:P-0009", "T:P-0012",
        "DNA:OSTROVSKA", "DNA:TABORIDZE", "DNA:MAGLAKELIDZE",
    }
    return "F" if key in fem_keys else "M"


def extract_year(s):
    if not s:
        return None
    m = re.search(r"(\d{4})", s)
    return int(m.group(1)) if m else None


def resolve_coords(pname):
    p = (pname or "").lower()
    rules = [
        ("уразов", (50.0750, 38.0400, "сл. Уразово (Валуйский уезд)")),
        ("новый злеев", (51.7086, 30.8925, "д. Новый Злеев (Городнянский уезд)")),
        ("нового злеева", (51.7086, 30.8925, "д. Новый Злеев (Городнянский уезд)")),
        ("малый злеев", (51.7086, 30.8925, "с. Малый Злеев (Репкинский р-н)")),
        ("великий злеев", (51.7167, 30.9167, "с. Великий Злеев (Черниговская губ.)")),
        ("хатне", (50.1056, 37.5472, "с. Хатнее (Волчанский уезд)")),
        ("хатнє", (50.1056, 37.5472, "с. Хатнее (Волчанский уезд)")),
        ("рогозянк", (50.0400, 37.2500, "х. / сл. Рогозянка (приход с. Хатнее)")),
        ("лопатин", (51.6333, 30.8333, "с. Лопатина (кластер Бовд XVIII в.)")),
        ("ольховат", (50.1852, 37.5181, "с. Ольховатка (Харьковская губ.)")),
        ("андреевк", (49.5333, 36.6333, "с. Андреевка (Харьковская обл.)")),
        ("андріївк", (49.5333, 36.6333, "с. Андреевка (Харьковская обл.)")),
        ("веселеньк", (48.6272, 39.4611, "с. Весёленькое (Луганская обл.)")),
        ("весёленьк", (48.6272, 39.4611, "с. Весёленькое (Луганская обл.)")),
        ("веселовск", (48.6100, 39.1500, "с. Веселовское (Александровский р-н)")),
        ("вергунк", (48.6131, 39.4136, "с. Вергунка (Славяносербский уезд)")),
        ("луганск", (48.5740, 39.3078, "г. Луганск (Ворошиловград)")),
        ("ворошиловград", (48.5740, 39.3078, "г. Луганск (Ворошиловград)")),
        ("ярцев", (55.0667, 32.6964, "г. Ярцево (Смоленская обл.)")),
        ("смоленск", (54.7826, 32.0453, "г. Смоленск (Stalag 126)")),
        ("stalag 126", (54.7826, 32.0453, "г. Смоленск (Stalag 126)")),
        ("харьков", (49.9935, 36.2304, "г. Харьков")),
        ("киев", (50.4501, 30.5234, "г. Киев")),
        ("макеевк", (48.0478, 37.9258, "г. Макеевка / Большая Макеевка")),
        ("сватов", (49.4086, 38.1619, "г. Сватово (Луганская обл.)")),
        ("чернигов", (51.4982, 31.2893, "г. Чернигов")),
    ]
    for substr, data in rules:
        if substr in p:
            return data
    return None


def classify_branch(key):
    if key.startswith("DNA:"):
        return "dna", "vadym" if "OSTROVSKA" in key else "tetiana"
    if key in ("M:P-0016",):
        return "mikhailichenko", "both"
    if key in ("T:P-0001",):
        return "pavlenko_maziy", "both"
    if key in ("M:P-0001", "M:P-0003", "M:P-0004", "M:P-0008", "M:P-0010", "M:P-0017", "M:P-0018", "M:P-0039", "FAT:SILCHENKO_ZAKHAR"):
        return "mikhailichenko", "vadym"
    if key in ("M:P-0011", "M:P-0012", "M:P-0013"):
        return "kholod", "vadym"
    if key.startswith("M:") or key in ("FAT:BOVDA_NIKIFOR", "FAT:VOLKOV_PYOTR"):
        return "volkova_bovda", "vadym"
    if key in ("T:P-0003", "T:P-0006", "T:P-0007", "T:P-0012", "FAT:PAVLENKO_YAKOV", "FAT:MAZIY_KALINA"):
        return "pavlenko_maziy", "tetiana"
    if key in ("T:P-0002", "T:P-0004", "T:P-0005", "T:P-0008", "T:P-0009", "FAT:YANOVSKY_STEPAN", "FAT:GROZA_FYODOR"):
        return "groza_yanovsky", "tetiana"
    return "mikhailichenko", "vadym"


def build_human_bio(key, row, layer, arts_map, prefix):
    """Формирует 4 структурированных блока читаемой биографии на русском."""
    label = sanitize_pii(row.get("preferred_label", ""))
    b = sanitize_pii(row.get("birth_estimate", ""))
    d = sanitize_pii(row.get("death_estimate", ""))
    place = sanitize_pii(row.get("places", ""))
    occ = sanitize_pii(row.get("occupation_or_status", ""))
    rationale = sanitize_pii(row.get("merge_or_split_rationale", ""))
    notes = sanitize_pii(row.get("notes", ""))
    rels = sanitize_pii(row.get("relatives_as_reported", ""))

    # 1. Краткая сводка
    dates_str = ""
    if b and d:
        dates_str = f" ({b} – {d})"
    elif b:
        dates_str = f" (род. {b})"
    elif d:
        dates_str = f" (ум. {d})"

    if key == "M:P-0037":
        summary = (
            f"Алексей Федотович Бовда{dates_str} — главный документальный кандидат №1 на роль отца "
            f"Натальи Алексеевны Бовды (1949 г.р.). Уроженец с. Малый Злеев (Черниговская обл.), "
            f"проживал в с. Веселовское Луганской обл."
        )
    elif key == "M:P-0016":
        summary = "Вадим Леонидович Михайличенко (Vadym Mykhailichenko) — инициатор и руководитель семейно-архивного исследования, носитель ДНК-профиля GEDmatch RZ8618873."
    elif key == "T:P-0001":
        summary = "Татьяна Викторовна Павленко (Tetiana Mykhailichenko) — супруга Вадима, исследователь ветвей Хатнего и Ольховатки, носитель ДНК-профиля GEDmatch KV7695467."
    elif key.startswith("FAT:"):
        summary = f"{label} — предок, известный документально по отчеству детей ({place or 'место уточняется'})."
        if key == "FAT:BOVDA_NIKIFOR":
            summary += (
                " Ранний исторический контекст сотни (прямая связь поколений до Никифора ~1820-х ещё не доказана): "
                "1587/1672/1712/1724 — ранние акты с. Старое Злеево и постройка церкви любецким сотником; "
                "1696 — казак Любецкой сотни Васко Бовда в купчей д. Величковщина/Чернин (ЦДІАК 57-1-6, арк. 900зв.–901, скан /media/CDIAC-57-1-6/CDIAC_57-1-6_ark900v_901_1696_Vasko_Bovda.jpg); "
                "1715 — Бовдуха и Бовды в Величковщине (Полуботковская ревизия); "
                "05.06.1726 — казак с. Злеев Гаврило Бовда (ЦДІАК 57-1-8, арк. 219, скан /media/CDIAC-57-1-8/0247_Gavrilo_Bovda_1726.jpg); "
                "1760/1767 — параллельный кластер Бовд в с. Лопатина (Симон Бовда и Иосиф Романов Бовда 30 л.); "
                "20.12.1784 — казак Любецкой сотни Тимох Бовда (Именная ведомость, л. 32); "
                "1774 — отдельный несвязанный кластер Бовд в с. Бобровица (ДАЧгО 679-1-402, к. 131)."
            )
        elif key in ("FAT:PAVLENKO_YAKOV", "FAT:MAZIY_KALINA", "FAT:GROZA_FYODOR"):
            summary += (
                " Ранний исторический контекст с. Хатнее и х. Рогозянка (без прямой доказанной цепочки поколений): "
                "27.09.1811 (ДАХО 31-141-128, p. 525–567) — в Хатнем Павленко (№ 8, л. 374), Григорій Емельяновъ Мазій с сыном Калиной (№ 263, л. 398) и Леонтій Максимовъ Гроза (№ 295, л. 400, 23 г., из Рогозянки), в Рогозянке — Павленко (№ 8) и 5 семей Гроза; "
                "10.02.1818 (ДАХО 40-110-200, стр. 1465, скан /media/DAHO-40-110-200/DAHO_40-110-200_p1465_Groza_1818_crop.png) — смерть Игнатія Емельянова Грозы (56 л., х. Рогозянка); "
                "1850 (ДАХО 31-141-319, д. Михайловка, к. 196) — Фёдор Степанович Мазиев (32 г.); "
                "1850 (ДАХО 31-141-319, сл. Хатнее, сказка № 39 и сл. Рогозянка, сказка № 38) — полное сплошное закрытие: Хатнее (Ширкова: 45 семей, 134 м.п. / 120 ж.п., семьи № 41–42 Па[в]ленко), Рогозянка (Шидловские: 237 м.п.); Яновских/Мазиев/Гроз в 1850 г. нет; Духо-Сошественский храм с. Хатнее освящён в 1799 г. (с 1819 г. — 2 причта); "
                "1835 (ДАХО 31-141-233, DGS 5683502, к. 51–203, сл. Хатнее, 164 м.п. / 178 ж.п.) — подтверждены 3 брата Онисимовича Гроза (№ 119 Павелъ с внуком Федоромъ, № 120 Григорій, № 359 Трофимъ) + № 197, № 352; Павленко (№ 142, № 217 Иванъ Ивановъ с сыновьями Игнатомъ и Максимомъ и внуком Павломъ, № 218, № 272–274) и Мазіенко (№ 250, Семён 10→29); "
                "1816 (ДАХО 31-141-164, DGS 103762470) — в сл. Рогозянка (к. 303–335, Елизавета Захаржевская, 39 семей) и к. 336–405 целевых семей нет (проверка разнопоместности Хатнего в M-048); "
                "1834 (ДАЧгО 132-1-426, к. 546–548 с. Злеев, к. 552 хут. Злеев) — досмотрены семьи № 1–5 с. Злеев (№ 3 Трофимъ Васильевъ 40 ум. 1829, № 4–5, к. 552 № 6 Софронiй Моисеевъ; Никифора 1807 г.р. в № 3 нет); "
                "1858 (ДАХО 31-141-432, сл. Рогозянка, л. 147, 600 DPI) — подтверждён Гавриил Васильев Гроза (№ 11/10, 46 л., ум. 1857, дочь Марья 29 л.; семья № 8/8 — Бараненко, не Гроза); "
                "1929–1931 (ДАХО Р-6531-73-95, 73-114, Commons PDF, сл. Хатнє) — первые акты ЗАГС: Яновська Тетяна Лаврентіївна (~1869–16.12.1929, акт 56), Мазій Михайло Захарович (~1856–15.02.1931, акт 12, с. Хатнє), Павленко Євгеній Ігнатович (25.11.1929, акт 50); "
                "1929–1930 (ДАХО Р-6531-73-95, 73-96, 73-106, M-053/M-055) — расширение кластера сл. Хатнє: Яновські (Ніна Михайлівна ~1914–02.10.1929, Федір Леонтійович ~1908, Микола Дмитрович ~1904) и Мазій (Іван Михайлович, Ніна Філімонівна, Тимофій Омелянович 30.04.1930, Микола Микитович); "
                "1930–1934 (ДАХО Р-6531-73-105, 73-115, 74-6, 74-7, M-054) — Яновська Катерина Олексіївна (~1850–24.12.1930, с. Хатнє), Гроза Ганна Григорівна (~1869–13.04.1934, с. Хатнє), дети Сидора Павленка (Ольга 1931, Іван 1934); "
                "1935–1937 (ДАХО Р-6531, M-055) — кластер Павленко-Ігнатовичів (Митрофан Ігнатович, Сидір Ігнатович) и Павленко Анна Пилипівна (~1911); с осени 1936 г. Хатнянська с/р в Вільховатському р-не; "
                "1929, 1934 рождения (ДАХО Р-6531-73-94, 74-4, M-057) — 12 актов с. Хатнє/хут. Долина: Павленко (8 актов), Мазій (3 акта), Гроза (Пилип Федорович 1929), 0 Яновських; "
                "1930–1931 рождения (ДАХО Р-6531-73-102, 73-112, M-058) — 13 актов с. Хатнє: Павленко (Митрофан Іванович, Сидір/Василь Тимофійовичі), Мазій (Фрол Михайлович, Тимофій), Гроза (Федір Антонович), подтверждена отдельная фамилия Паненко; "
                "1929–1937 финал ЗАГС (ДАХО Р-6531, M-059/R-109) — закрыт весь оцифрованный корпус Хатнянської с/р: Яновскій Михайло Тихонович (~1912, жена Марченко Уляна) и Микола Дмитрович (~1905), переход Павленко<->Паненко (Борис Трохимович, 37 л.), Павленко Сидір Гнатович (49 л., ~1886) и Юхим Игнатович, Мазій Омелян Антонович (~1880); подготовлен запрос DRAFT-05 в ДАХО (ф. 40, 1870–1888) и обновлён DRAFT-04 в ДАЧгО (Р-9005-1-194/195/216 без Зліївської с/р); "
                "M-060/M-061 (R-110) — ДАЧгО Р-9005-1-194 № 4 уточнено как Дюба + Лоевец (04.02.1949, смт Ріпки); ДАХО Р-6531 Опис 127 закрыта на 100% (0 Хатнє), инвентаризированы 13 дел ДАХО 40-126 (м. Куп'янськ, 1861–1919); "
                "1862–1863 (РГИА ф. 577, оп. 45, д. 341; R-113) — прямое выкупное дело сл. Хатной, д. Григорьевки и д. Бурлучка, установившее помещицу Ширкову А.Г. (вписана в DRAFT-05 для ревизии 1858 г. ДАХО 31-141-434/435), плюс сводные ведомости Волчанского уезда ф. 577, оп. 50, дд. 2527, 2528, 2920; "
                "1914–1917 ПМВ (gwar.mil.ru / РГВИА, R-113/R-114) — боевой кластер с. Хатняя и Велико-Бурлуцкой вол.: Павленко Исидор Игнатович (273-й пех. Богодуховский полк, Георгиевский крест III ст., РГВИА ф. 970 д. 1921 док. 254), Павленко Исидор (н.п. Хатисе, 255-я Самарская дружина), Митрофан и Павел Игнатьевичи, Филипп Андреевич (175-й Батуринский полк); Мазий Евсей Федорович (сл. Хатняя, 11-й Псковский), Мазин/Мазий Фома Михайлович (с. Хатняя, 302-й Суражский), Мазей Павел Феодорович (Григорьевка); Гроза Порфирий и Родион Феодоровичи (х. Григорьевка)."
            )
        elif key == "FAT:YANOVSKY_STEPAN":
            summary += (
                " Исторический контекст клана Яновских с. Хатнее в ПМВ и XIX в. (РГВИА ф. 16196 / gwar.mil.ru и РГИА ф. 577, R-113/R-114): "
                "1862–1863 (РГИА ф. 577, оп. 45, д. 341) — выкупное дело сл. Хатной, д. Григорьевки и д. Бурлучка у помещицы Ширковой А.Г.; "
                "13.08.1914 — мл. унтер-офицер Яновский Леонтий (Велико-Бурлуцкая вол., 123-й пех. Козловский полк, убит, ф. 16196 д. 255, скан 00000005.jpg — кандидат в отцы Федора Леонтьевича); "
                "17.03.1915 — ратник Яновский Макар Никонорович (Велико-Бурлуцкая вол., 175-й пех. Батуринский полк, пропал без вести под д. Лупково, ф. 16196 д. 339, скан 00000080.jpg); "
                "13.07.1915 — рядовой Тимофей Степанович Яновский (175-й пех. Батуринский полк, с. Хатняя, ранен у р. Нарев, ф. 16196 д. 339, скан 00000261.jpg); "
                "1914–1918 — рядовой Моисей Маркович Яновский (Велико-Бурлуцкая вол., 6-й Заамурский полк, карточка ящ. 4071-Я, скан 00000431.jpg); "
                "05.12.1916 — ратник Тихон Степанович Яновский (Велико-Бурлуцкая вол., 4-й пех. запасный полк, болен, ящ. 4071-Я, скан 00000565.jpg); также выявлено 13 карточек Яновских по Купянскому уезду."
            )
    elif key.startswith("DNA:"):
        summary = rationale or label
    else:
        layer_txt = "подтверждённый представитель родового ядра" if layer == 1 else "представитель ветки казаков Бовды (слой кандидатов)"
        summary = f"{label}{dates_str} — {layer_txt}. Место: {place or 'уточняется'}."
        if rels:
            summary += f" Родственные связи: {rels}."

    # 2. Жизненный путь / Военная служба / Сословие
    life_parts = []
    if occ:
        life_parts.append(f"Сословие / статус: {occ}.")
    if rationale and not key.startswith("DNA:"):
        life_parts.append(rationale)
    if notes:
        life_parts.append(notes)
    life_and_status = " ".join(life_parts).strip() or "Сведения о жизненном пути уточняются по архивным фондам."

    # 3. Документальные источники и шифры
    art_ids = [x.strip() for x in row.get("source_artifact_ids", "").split(";") if x.strip()]
    src_lines = []
    for aid in art_ids:
        a = arts_map.get(aid)
        if a:
            ref = sanitize_pii(a.get("archival_reference", ""))
            title = sanitize_pii(a.get("source_title", ""))
            src_lines.append(f"[{prefix}:{aid}] {title}" + (f" ({ref})" if ref else ""))
    if key == "M:P-0037":
        src_lines.append("[M:A-0008] Семейный архив: отчество Натальи Алексеевны Бовды (1949 г.р.) и устная память.")
    elif key == "FAT:YANOVSKY_STEPAN":
        src_lines.extend([
            "[T:A-0056] РГИА ф. 577 оп. 45 д. 341 (08.12.1862–08.03.1863): выкуп сл. Хатной, д. Григорьевки, д. Бурлучка у Ширковой А.Г.",
            "[T:A-0057] РГВИА / gwar.mil.ru (1914–1917): ф. 16196 оп. 1 дд. 255, 339; Картотека потерь ящ. 4071-Я (5 Яновских Велико-Бурлуцкой вол. + 13 Купянского у.).",
        ])
    elif key in ("FAT:PAVLENKO_YAKOV", "FAT:MAZIY_KALINA", "FAT:GROZA_FYODOR"):
        src_lines.extend([
            "[T:A-0056] РГИА ф. 577 оп. 45 д. 341 (выкуп сл. Хатной у Ширковой А.Г.) и оп. 50 дд. 2527, 2528, 2920.",
            "[T:A-0057] РГВИА / gwar.mil.ru (1914–1917): Павленко (22 карт. Волчанского у., в т.ч. Исидор Игнатович ГК III ст. ф. 970 д. 1921), Мазий (9 карт.), Гроза (4 карт.).",
        ])
    sources_text = "\n".join(src_lines) if src_lines else "Прямые архивные шифры пока не привязаны (известен по отчеству / ДНК)."

    # 4. Открытые вопросы
    if key == "M:P-0037":
        open_q = "Ожидается подтверждение связи с Натальей (02.01.1949) через акт ЗАГС Луганска/Александровского р-на или ДНК-тест."
    elif layer == 2:
        open_q = "Уточнить ранние метрики и ревизские сказки д. Нового Злеева до 1875 г. (ДАЧгО ф. 679)."
    elif key in ("M:P-0001", "M:P-0008", "M:P-0018", "T:P-0004"):
        open_q = "Ожидаются ответы из архивов (РГВА, Арользен, Дрезден / Бундесархив) по военной службе и плену."
    elif key.startswith("FAT:"):
        open_q = "Требуется поиск точных дат рождения и брака в дореволюционных фондах."
    elif key.startswith("DNA:"):
        open_q = "Поиск общего предка (MRCA) через сопоставление родословных древ."
    else:
        open_q = "Дальнейшая проработка архивных фондов по региону происхождения."

    return {
        "summary": sanitize_pii(summary),
        "lifeAndStatus": sanitize_pii(life_and_status),
        "sources": sanitize_pii(sources_text),
        "openQuestions": sanitize_pii(open_q),
    }


def classify_media_item(m):
    """Определяет название, архивный шифр, год и привязку к personIds для каждого из 179 файлов."""
    fn = m["filename"]
    fld = m["folder"]
    rel = m["rel"]
    ext = os.path.splitext(fn)[1].lower()
    mtype = "pdf" if ext == ".pdf" else "image"

    person_ids = []
    title = fn
    archive_ref = fld
    year = ""

    # Фото и реставрированные портреты
    portrait_map = {
        "nikolay": (["M:P-0001"], "Портрет Николая Григорьевича Михайличенко", "Семейный фотоархив"),
        "03-officer": (["M:P-0001"], "Николай Михайличенко в офицерской форме", "Семейный фотоархив"),
        "elena": (["M:P-0002"], "Портрет Елены Петровны Волковой", "Семейный фотоархив"),
        "13-elena": (["M:P-0002"], "Елена Петровна Волкова в военной форме", "Семейный фотоархив"),
        "timofey": (["M:P-0003"], "Надгробие Тимофея Григорьевича Михайличенко", "Семейный фотоархив"),
        "grigory": (["M:P-0004"], "Портрет Григория Михайличенко", "Семейный фотоархив"),
        "pyotr": (["M:P-0008"], "Портрет Петра Григорьевича Михайличенко в будёновке", "Семейный фотоархив"),
        "04-budenovka": (["M:P-0008"], "Пётр Михайличенко в будёновке (оригинал)", "Семейный фотоархив"),
        "natalya": (["M:P-0009"], "Портрет Натальи Алексеевны Бовды", "Семейный фотоархив"),
        "leonid": (["M:P-0010"], "Портрет Леонида Николаевича Михайличенко", "Семейный фотоархив"),
        "19-family": (["M:P-0010", "M:P-0009"], "Семейное фото 1970-х гг.", "Семейный фотоархив", "1970-е"),
        "sergey": (["M:P-0011"], "Портрет Сергея Викторовича Холода", "Семейный фотоархив"),
        "nadezhda": (["M:P-0012"], "Портрет Надежды Витальевны Холод", "Семейный фотоархив"),
        "melanya": (["M:P-0017"], "Портрет Меланьи Кобыляцкой", "Семейный фотоархив"),
        "fyodor": (["M:P-0018"], "Портрет Фёдора Григорьевича Михайличенко", "Семейный фотоархив"),
        "redarmy-book": (["M:P-0002"], "Красноармейская книжка Елены Волковой", "Семейный фотоархив"),
        "spravka-volkova": (["M:P-0002"], "Архивная справка Елены Волковой", "Семейный фотоархив"),
        "album-volkova": (["M:P-0002"], "Страница альбома Волковой", "Семейный фотоархив"),
        "album-nikolay": (["M:P-0001"], "Страница альбома Николая Михайличенко", "Семейный фотоархив"),
        "tribunal": (["M:P-0001"], "Материалы по военному трибуналу (A-0001 — опровергнутый тёзка)", "ЦАМО / Семейный архив"),
    }

    if fld in ("photos", "restored-photos"):
        low = fn.lower()
        for k, val in portrait_map.items():
            if k in low:
                person_ids = val[0]
                title = val[1]
                archive_ref = val[2]
                year = val[3] if len(val) > 3 else ""
                break
        if not person_ids:
            title = f"Семейная фотография: {fn}"
            archive_ref = "Семейный фотоархив"
    else:
        # Архивные сканы FS-M-*
        ym = re.search(r"(17\d{2}|18\d{2}|19\d{2})", fn)
        year = ym.group(1) if ym else ""
        if fld == "FS-M-001":
            archive_ref = "ДАХО ф. 40 / ЦАМО / FamilySearch (FS-M-001)"
        elif fld == "FS-M-002":
            archive_ref = "ДАХО ф. 40 / FamilySearch (FS-M-002)"
        elif fld == "FS-M-003":
            archive_ref = "ДАХО ф. 40 / FamilySearch (FS-M-003)"
        elif fld == "FS-M-004":
            archive_ref = "ГАВО / FamilySearch (FS-M-004)"
        elif fld == "FS-M-005":
            archive_ref = "GEDmatch / ДНК-архив (FS-M-005)"
        elif fld == "FS-M-006":
            archive_ref = "ЦАМО / Память народа (FS-M-006)"
        elif fld == "FS-M-007":
            archive_ref = "ДАЧгО ф. 679 / FamilySearch (FS-M-007)"
        elif fld == "FS-M-012":
            archive_ref = "ДАЧгО ф. 679 оп. 10, DGS 007783166/007783171 (FS-M-012)"
        elif fld == "FS-M-014":
            archive_ref = "ДАЧгО ф. 679 оп. 10, DGS 007783178/007783184 (FS-M-014)"
        elif fld == "FS-M-016":
            archive_ref = "ДАЧгО ф. 679 оп. 10, DGS 007783184 (FS-M-016)"
        elif fld == "FS-M-017":
            archive_ref = "ДАЛуО ф. 62 оп. 1 д. 1, с. Весёлое 1811 (FS-M-017)"
        elif fld == "FS-M-018":
            archive_ref = "UaRoots каталог: Хатнее / Злеев / Вергунка (FS-M-018)"
        elif fld == "FS-M-019":
            archive_ref = "ДАЧгО ф. 679 оп. 10, DGS 007783157/007783178 (FS-M-019)"
        elif fld == "FS-M-020":
            archive_ref = "ДАЧгО ф. 679 оп. 10, DGS 007783157/007783178 (FS-M-020)"

        # Привязки по имени файла
        if "Bovda_Alexey" in fn or fld == "FS-M-006":
            person_ids.append("M:P-0037")
        if "Alexandra_Bovda" in fn:
            person_ids.extend(["M:P-0042", "M:P-0038", "M:P-0041"])
        if "Tatiana_Antonova_Bovda" in fn or "Tatiana_Bovda_1886" in fn:
            person_ids.extend(["M:P-0043", "M:P-0045", "M:P-0046"])
        if "Fedot_Bovda_1884" in fn:
            person_ids.extend(["M:P-0038", "M:P-0045", "M:P-0046"])
        if "Paraskeva_Bovda" in fn:
            person_ids.extend(["M:P-0048", "M:P-0045", "M:P-0047"])
        if "Andrey_Antonov_Bovda" in fn:
            person_ids.append("M:P-0050")
        if "Timofey_Bovda" in fn:
            person_ids.append("M:P-0051")
        if "Vasily1876" in fn:
            person_ids.append("M:P-0049")
        if "MelaniaNikiforova1883" in fn:
            person_ids.append("M:P-0054")
        if "Grigory1875" in fn:
            person_ids.extend(["M:P-0055", "M:P-0045", "M:P-0046"])
        if "Elena1876" in fn:
            person_ids.extend(["M:P-0052", "M:P-0045", "M:P-0046"])
        if "Fedot1878" in fn or "FedotDeath1880" in fn:
            person_ids.extend(["M:P-0056", "M:P-0045", "M:P-0046"])
        if "Marriages1875" in fn or "Marriages1883" in fn or "Marriage14" in fn:
            person_ids.append("M:P-0045")
        if "AndreyBovda1884" in fn or "IrinaBovda1884" in fn:
            person_ids.append("M:P-0045")
        if "Groza_1903" in fn or "Groza" in fn:
            person_ids.append("T:P-0004")
        elif "Elena_1916" in fn:
            title = "ДАХО 40-128-88, л. 78 (с. Ольховатка, август 1916 — контрольный кадр: Елены Яновской нет)"
            # Не привязываем к T:P-0005, т.к. это отрицательная проверка по чужому приходу
            return {
                "id": f"MED-{abs(hash(rel)) % 100000:05d}",
                "folder": fld,
                "filename": fn,
                "url": f"/media/{rel}",
                "type": mtype,
                "title": sanitize_pii(title),
                "archiveRef": sanitize_pii(archive_ref),
                "year": "1916",
                "size": m.get("size", 0),
                "personIds": [],
            }
        if "Pavlenko" in fn or "Khatnee" in fn:
            person_ids.extend(["T:P-0006", "T:P-0007"])
        if "Silchenko" in fn or "Urazovo" in fn:
            person_ids.extend(["M:P-0039", "M:P-0001"])
        if "FT6685720" in fn or "RZ8618873" in fn:
            person_ids.extend(["M:P-0016", "DNA:OSTROVSKA"])
        if "KV7695467" in fn:
            person_ids.extend(["T:P-0001", "DNA:TABORIDZE"])
        if "Volkov" in fn or "Vesyoloye" in fn:
            person_ids.extend(["M:P-0002", "M:P-0005"])

        title = fn.replace("_", " ").rsplit(".", 1)[0]

    if fld == "CDIAC-57-1-8" and "0247_Gavrilo_Bovda_1726" in fn:
        person_ids = ["FAT:BOVDA_NIKIFOR"]
        title = "ЦДІАК ф. 57, оп. 1, кн. 8, арк. 219 (05.06.1726) — казак с. Злеев Гаврило Бовда"
        archive_ref = "ЦДІАК ф. 57, оп. 1, кн. 8, арк. 219 (скан 0247)"
        year = "1726"
    elif fld == "FS-M-021":
        archive_ref = "ДАЧгО ф. 679, оп. 10 / оп. 1 (FS-M-021)"
        if "Frame709" in fn:
            person_ids = ["M:P-0056", "M:P-0045", "M:P-0046"]
            title = "M-021: кадр 709 DGS 007783157 (01.03.1878 — рождение Феодота 1-го, пустая графа восприемников)"
            year = "1878"
        elif "Frame1000" in fn:
            person_ids = ["M:P-0045"]
            title = f"M-021: кадр 1000 DGS 007783157 (13.10.1883 — перекроп брака № 14{' контрастный' if 'contrast' in fn else ''})"
            year = "1883"
        elif "Bobrovitsa" in fn:
            person_ids = []
            title = "M-021: кадр 131 DGS 007779691 (1774 — с. Бобровица, несвязанный кластер Бовд)"
            year = "1774"
    elif fld == "CDIAC-57-1-6":
        person_ids = ["FAT:BOVDA_NIKIFOR"]
        title = "ЦДІАК ф. 57, оп. 1, кн. 6, арк. 900зв.–901 (1696) — Васко Бовда в купчей д. Величковщина/Чернин"
        archive_ref = "ЦДІАК ф. 57, оп. 1, кн. 6, арк. 900зв.–901 (R-050)"
        year = "1696"
    elif fld == "DAHO-40-110-200":
        person_ids = ["FAT:GROZA_FYODOR"]
        title = "ДАХО ф. 40, оп. 110, д. 200, стр. 1465 (10.02.1818) — смерть Игнатия Емельянова Грозы (х. Рогозянка, 56 л.)"
        archive_ref = "ДАХО ф. 40, оп. 110, д. 200, стр. 1465 (R-055/R-056)"
        year = "1818"
    elif fld == "FS-M-022":
        archive_ref = "ДАЧгО ф. 679 (FS-M-022)"
        if "851" in fn:
            person_ids = ["M:P-0045"]
            title = "M-022: кадр 851 (браки 1880/1883 д. Бовдова — № 14 Осипенко тупик)"
            year = "1880"
        else:
            person_ids = ["FAT:BOVDA_NIKIFOR"]
            title = "M-022: кадр 716 (1767, с. Лопатина — Іосифъ Романовъ Бовда 30 л.)"
            year = "1767"
    elif fld == "FS-M-023":
        archive_ref = "ДАЧгО ф. 679 (FS-M-023)"
        if "Fedot1884" in fn:
            person_ids = ["M:P-0038", "M:P-0045", "M:P-0046"]
            title = f"M-023: 300 DPI Феодот 2-й (17.10.1884, к. 851 № 62, {'левая' if 'Left' in fn else 'правая'} стр.)"
            year = "1884"
        else:
            person_ids = ["FAT:BOVDA_NIKIFOR"]
            title = f"M-023: {fn.replace('_', ' ').rsplit('.', 1)[0]} («Змѣевъ» ≠ Злеев / Лопатина XVIII в.)"
            year = "1760"
    elif fld == "FS-M-024":
        archive_ref = "ДАЧгО ф. 679, DGS 007779579 (FS-M-024)"
        person_ids = ["FAT:BOVDA_NIKIFOR"]
        title = f"M-024: {fn.replace('_', ' ').rsplit('.', 1)[0]} (Лопатина 1760/1767)"
        year = "1760" if "1760" in fn else "1767"
    elif fld == "FS-M-025":
        archive_ref = "ДАЧгО ф. 679, DGS 007783184 к. 458/1222 № 13 (FS-M-025)"
        person_ids = ["M:P-0050", "M:P-0051"]
        title = f"M-025: брак Андрея Антонова Бовды 21.04.1896 № 13 ({'левая' if 'Left' in fn else 'правая'} стр.)"
        year = "1896"
    elif fld == "DAHO-31-141-128":
        archive_ref = "ДАХО ф. 31, оп. 141, д. 128 (1811 г.)"
        person_ids = ["FAT:PAVLENKO_YAKOV", "FAT:MAZIY_KALINA", "FAT:GROZA_FYODOR"]
        title = f"ДАХО 31-141-128 (1811, Хатнее/Рогозянка): арбитражный скан {fn.replace('.jpg', '')}"
        year = "1811"
    elif fld == "FS-M-026":
        archive_ref = "ДАХО ф. 31, оп. 141, д. 319 / 432 (FS-M-026)"
        if "Maziyev" in fn or "Mikhailovka" in fn:
            person_ids = ["FAT:MAZIY_KALINA"]
            year = "1850"
        else:
            person_ids = ["FAT:GROZA_FYODOR"]
            year = "1850" if "1850" in fn else "1858"
        title = f"M-026: {fn.replace('_', ' ').rsplit('.', 1)[0]}"
    elif fld == "FS-M-029":
        if "GWAR" in fn:
            archive_ref = "РГВИА ф. 16196, gwar.mil.ru (FS-M-029)"
            year = "1915" if "Timofey" in fn else "1916"
            if "Tikhon" in fn:
                person_ids = ["T:P-0008", "FAT:YANOVSKY_STEPAN"]
                title = "M-029 (GWAR): карточка Тихона Степановича Яновского (05.12.1916, с. Хатняя)"
            elif "Timofey" in fn:
                person_ids = ["T:P-0021", "FAT:YANOVSKY_STEPAN"]
                title = "M-029 (GWAR): список потерь Тимофея Степановича Яновского (13.07.1915, с. Хатняя)"
            else:
                person_ids = ["FAT:YANOVSKY_STEPAN"]
                title = "M-029 (GWAR): карточка Моисея Марковича Яновского (05.08.1916, с. Хатніе, православное)"
        else:
            archive_ref = "ДАХО ф. 31, оп. 141, д. 331, DGS 102203179 (FS-M-029)"
            person_ids = []
            year = "1850"
            title = "M-029: титул сл. Новая Александровка 1850 г. (DGS 102203179, тупик для Хатнего)"

    return {
        "id": f"MED-{abs(hash(rel)) % 100000:05d}",
        "folder": fld,
        "filename": fn,
        "url": f"/media/{rel}",
        "type": mtype,
        "title": sanitize_pii(title),
        "archiveRef": sanitize_pii(archive_ref),
        "year": year,
        "size": m.get("size", 0),
        "personIds": sorted(set(person_ids)),
    }


def main():
    m_persons = load_csv_map("mikhailichenko-volkova-ww2", "person-register.csv", "person_id")
    m_arts = load_csv_map("mikhailichenko-volkova-ww2", "artifact-register.csv", "artifact_id")
    t_persons = load_csv_map("tetiana-maternal-grandfather", "person-register.csv", "person_id")
    t_arts = load_csv_map("tetiana-maternal-grandfather", "artifact-register.csv", "artifact_id")

    # Слой 1 (без P-0015, т.к. объединён в M:P-0037 с явным флагом isCandidateBridge=true)
    layer1_m = [
        "P-0016", "P-0010", "P-0009", "P-0001", "P-0039", "P-0004", "P-0017",
        "P-0003", "P-0008", "P-0018", "P-0002", "P-0005",
        "P-0011", "P-0012", "P-0013",
    ]
    layer1_t = [
        "P-0001", "P-0002", "P-0003", "P-0004", "P-0005", "P-0006",
        "P-0007", "P-0008", "P-0009", "P-0012",
    ]
    # Слой 2: 17 чел. ветки казаков Бовды (P-0037..P-0056 без P-0053)
    layer2_bovda = [
        "P-0037", "P-0038", "P-0041", "P-0042", "P-0043", "P-0044",
        "P-0045", "P-0046", "P-0047", "P-0048", "P-0049", "P-0050",
        "P-0051", "P-0052", "P-0054", "P-0055", "P-0056",
    ]

    specs = {}
    for pid in layer1_m:
        specs[f"M:{pid}"] = (m_persons[pid], 1, "M", m_arts)
    for pid in layer1_t:
        specs[f"T:{pid}"] = (t_persons[pid], 1, "T", t_arts)
    for pid in layer2_bovda:
        assert pid != "P-0053"
        specs[f"M:{pid}"] = (m_persons[pid], 2, "M", m_arts)

    # 7 отцов по отчествам
    patronymic_fathers = [
        ("FAT:BOVDA_NIKIFOR", "Бовда Никифор", "д. Новый Злеев, Городнянский уезд, Черниговская губ.", 2),
        ("FAT:SILCHENKO_ZAKHAR", "Сильченко Захар", "сл. Уразово, Валуйский уезд, Воронежская губ.", 1),
        ("FAT:VOLKOV_PYOTR", "Волков Пётр", "с. Весёленькое, Луганская обл.", 1),
        ("FAT:PAVLENKO_YAKOV", "Павленко Яков", "с. Хатнее, Волчанский уезд, Харьковская губ.", 1),
        ("FAT:MAZIY_KALINA", "Мазий Калина", "с. Хатнее, Волчанский уезд, Харьковская губ.", 1),
        ("FAT:YANOVSKY_STEPAN", "Яновский Степан", "с. Хатнее, Волчанский уезд, Харьковская губ.", 1),
        ("FAT:GROZA_FYODOR", "Гроза Фёдор", "с. Хатнее, Волчанский уезд, Харьковская губ.", 1),
    ]
    for fkey, flabel, fplace, flayer in patronymic_fathers:
        specs[fkey] = ({
            "person_id": fkey,
            "preferred_label": flabel,
            "living_status": "deceased",
            "birth_estimate": "",
            "death_estimate": "",
            "places": fplace,
            "occupation_or_status": "Известен документально по отчеству детей",
            "source_artifact_ids": "",
            "merge_or_split_rationale": "Известен документально по отчеству детей; даты жизни требуют архивного поиска.",
            "notes": "",
        }, flayer, "FAT", {})

    # 3 ДНК-матча
    dna_matches_spec = [
        ("DNA:OSTROVSKA", "Островская Анна (ДНК-матч FT6685720)", "с. Андреевка, Харьковская обл.",
         "ДНК-матч Вадима Mykhailichenko (GEDmatch FT6685720, дерево 6713952). Общий сегмент: Chr 4 B37 54,657,093–81,111,837, 23.5 cM, 4052 SNP, MRCA ~4.6 поколений. Ветви: Чаговец (с 1685), Канченко (с 1791), Пожидаев, Островский, Мокрицкий."),
        ("DNA:TABORIDZE", "Таборидзе Наталья (ДНК-матч)", "",
         "Золотой ДНК-матч Татьяны Mykhailichenko / Павленко (275.8 cM, 12 сегментов; гипотеза H-005 — кавказская ветка по деду/прадеду)."),
        ("DNA:MAGLAKELIDZE", "Маглакелидзе Нино (ДНК-матч)", "",
         "ДНК-матч Татьяны Mykhailichenko / Павленко (16.5 cM, грузинский кластер)."),
    ]
    for dkey, dlabel, dplace, dnote in dna_matches_spec:
        specs[dkey] = ({
            "person_id": dkey,
            "preferred_label": dlabel,
            "living_status": "living",
            "birth_estimate": "",
            "death_estimate": "",
            "places": dplace,
            "occupation_or_status": "ДНК-матч",
            "source_artifact_ids": "",
            "merge_or_split_rationale": dnote,
            "notes": "",
        }, 3, "DNA", {})

    # Медиа-манифест
    manifest_path = os.path.join(OPS_DIR, "media_manifest.json")
    with open(manifest_path, "r", encoding="utf-8") as f:
        raw_manifest = json.load(f)

    media_items = []
    for idx, m in enumerate(raw_manifest, start=1):
        item = classify_media_item(m)
        item["id"] = f"MED-{idx:04d}"
        media_items.append(item)

    portrait_by_person = {
        "M:P-0001": "/media/restored-photos/nikolay-officer-portrait.jpg",
        "M:P-0002": "/media/restored-photos/elena-volkova-portrait-cleaned.jpg",
        "M:P-0003": "/media/photos/05-gravestone-timofey.jpg",
        "M:P-0004": "/media/restored-photos/grigory-mikhailichenko-portrait-seated.jpg",
        "M:P-0008": "/media/restored-photos/pyotr-budenovka-portrait-cleaned.jpg",
        "M:P-0009": "/media/restored-photos/natalya-bovda-portrait.jpg",
        "M:P-0010": "/media/restored-photos/leonid-mikhailichenko-portrait.jpg",
        "M:P-0011": "/media/restored-photos/sergey-kholod-portrait.jpg",
        "M:P-0012": "/media/restored-photos/nadezhda-kholod-portrait-cleaned.jpg",
        "M:P-0017": "/media/restored-photos/melanya-kobylyatskaya-portrait-full.jpg",
        "M:P-0018": "/media/restored-photos/fyodor-portrait.jpg",
    }

    # Семейные связи (строим граф fatherId, motherId, spouseIds, childrenIds)
    families_spec = [
        ("F0001", "M:P-0016", "T:P-0001", [], "Брак Вадима Mykhailichenko и Татьяны Павленко"),
        ("F0002", "M:P-0010", "M:P-0009", ["M:P-0016"], "Леонид Николаевич и Наталья Алексеевна"),
        ("F0003", "M:P-0001", "M:P-0039", ["M:P-0010"], "Николай Григорьевич и Татьяна Захаровна"),
        ("F0004", "M:P-0004", "M:P-0017", ["M:P-0001", "M:P-0003", "M:P-0008", "M:P-0018"], "Григорий Михайличенко и Меланья Кобыляцкая"),
        ("F0005", "M:P-0037", "M:P-0002", ["M:P-0009"], "Кандидат №1 Алексей Федотович Бовда и Елена Петровна Волкова"),
        ("F0006", "FAT:VOLKOV_PYOTR", "M:P-0005", ["M:P-0002"], "Пётр Волков и Ульяна Алексеевна Волкова"),
        ("F0007", "T:P-0003", "T:P-0002", ["T:P-0001"], "Виктор Васильевич Павленко и Мария Григорьевна Яновская"),
        ("F0008", "T:P-0006", "T:P-0007", ["T:P-0003"], "Василий Яковлевич Павленко и Мария Калиновна Мазий"),
        ("F0009", "T:P-0004", "T:P-0005", ["T:P-0002"], "Григорий Фёдорович Гроза и Елена Тихоновна Яновская"),
        ("F0010", "T:P-0008", "T:P-0009", ["T:P-0005"], "Тихон Степанович Яновский и Евдокия Михайловна"),
        ("F0011", "M:P-0011", "M:P-0013", [], "Сергей Викторович Холод и Наталья Сергеевна"),
        ("F0012", None, "M:P-0012", ["M:P-0011"], "Надежда Витальевна Холод и сын Сергей"),
        ("F0013", "M:P-0038", "M:P-0041", ["M:P-0037", "M:P-0042"], "Федот Антонович Бовда и Екатерина Никифоровна"),
        ("F0014", "M:P-0045", "M:P-0046", ["M:P-0038", "M:P-0043", "M:P-0050", "M:P-0052", "M:P-0055", "M:P-0056"], "1-й брак Антона Никифоровича Бовды и Василисы Савельевой (до 1875)"),
        ("F0015", "M:P-0045", "M:P-0047", ["M:P-0048"], "2-й брак Антона Никифоровича Бовды и Матроны Емельяновой"),
        ("F0016", "FAT:BOVDA_NIKIFOR", None, ["M:P-0045", "M:P-0049", "M:P-0054"], "Дети Никифора Бовды (д. Новый Злеев)"),
        ("F0017", "FAT:SILCHENKO_ZAKHAR", None, ["M:P-0039"], "Отец Татьяны Захаровны Сильченко"),
        ("F0018", "FAT:PAVLENKO_YAKOV", None, ["T:P-0006"], "Отец Василия Яковлевича Павленко"),
        ("F0019", "FAT:MAZIY_KALINA", None, ["T:P-0007"], "Отец Марии Калиновны Мазий"),
        ("F0020", "FAT:YANOVSKY_STEPAN", None, ["T:P-0008"], "Отец Тихона Степановича Яновского"),
        ("F0021", "FAT:GROZA_FYODOR", None, ["T:P-0004"], "Отец Григория Фёдоровича Грозы"),
    ]

    rel_map = {k: {"fatherId": None, "motherId": None, "spouseIds": [], "childrenIds": []} for k in specs}
    for _, fath, moth, kids, _ in families_spec:
        if fath and moth:
            if moth not in rel_map[fath]["spouseIds"]:
                rel_map[fath]["spouseIds"].append(moth)
            if fath not in rel_map[moth]["spouseIds"]:
                rel_map[moth]["spouseIds"].append(fath)
        for kid in kids:
            if fath:
                rel_map[kid]["fatherId"] = fath
                if kid not in rel_map[fath]["childrenIds"]:
                    rel_map[fath]["childrenIds"].append(kid)
            if moth:
                rel_map[kid]["motherId"] = moth
                if kid not in rel_map[moth]["childrenIds"]:
                    rel_map[moth]["childrenIds"].append(kid)

    # Формирование персон
    persons = []
    for key, (row, layer, prefix, arts_map) in specs.items():
        branch, line = classify_branch(key)
        full_name = sanitize_pii(row.get("preferred_label", ""))
        lat_name = ""
        if key == "M:P-0016":
            full_name = "Михайличенко Вадим Леонидович"
            lat_name = "Vadym Mykhailichenko"
        elif key == "T:P-0001":
            full_name = "Павленко Татьяна Викторовна"
            lat_name = "Tetiana Mykhailichenko"

        b_date = sanitize_pii(row.get("birth_estimate", ""))
        d_date = sanitize_pii(row.get("death_estimate", ""))
        place = sanitize_pii(row.get("places", ""))
        coords_info = resolve_coords(place)

        p_media = [m["id"] for m in media_items if key in m["personIds"]]
        badges = []
        occ = (row.get("occupation_or_status") or "").lower()
        if "казак" in occ or "казач" in occ:
            badges.append("Казак")
        if key in ("M:P-0001", "M:P-0002", "M:P-0008", "M:P-0018", "M:P-0037", "T:P-0004"):
            badges.append("ВОВ")
        if key == "M:P-0037":
            badges.append("2× Слава III")
            badges.append("Кандидат №1")
        if layer == 3 or key in ("M:P-0016", "T:P-0001"):
            badges.append("ДНК-якорь")
        if p_media:
            badges.append(f"Сканов: {len(p_media)}")

        events = []
        if b_date:
            events.append({"type": "Рождение", "date": b_date, "place": place or "—"})
        if d_date:
            events.append({"type": "Смерть", "date": d_date, "place": place or "—"})
        if key == "M:P-0001":
            events.append({"type": "Военная служба / Плен", "date": "1941–1945", "place": "Ярцево → Смоленск (Stalag 126)"})
        elif key == "M:P-0037":
            events.append({"type": "ВОВ / Разведка", "date": "20.09.1941 – 1945", "place": "Ленинградский фронт (2× Слава III)"})
        elif key == "M:P-0052":
            events.append({"type": "Брак", "date": "21.04.1896", "place": "д. Новый Злеев, Воскресенская ц."})
        elif key == "M:P-0049":
            events.append({"type": "Брак", "date": "24.05.1876", "place": "д. Новый Злеев, Воскресенская ц."})
        elif key == "M:P-0054":
            events.append({"type": "Брак", "date": "30.10.1883", "place": "д. Новый Злеев, Воскресенская ц."})

        persons.append({
            "id": key,
            "fullName": full_name,
            "latName": lat_name,
            "gender": guess_gender(key),
            "birthDate": b_date,
            "deathDate": d_date,
            "birthYear": extract_year(b_date),
            "deathYear": extract_year(d_date),
            "place": place,
            "coords": [coords_info[0], coords_info[1]] if coords_info else None,
            "layer": layer,
            "branch": branch,
            "line": line,
            "isCandidateBridge": key == "M:P-0037",
            "mergedIds": ["M:P-0015", "M:P-0037"] if key == "M:P-0037" else [key],
            "isLiving": row.get("living_status") in ("alive", "living"),
            "badges": badges,
            "portraitUrl": portrait_by_person.get(key),
            "events": events,
            "mediaIds": p_media,
            "sourceIds": [x.strip() for x in row.get("source_artifact_ids", "").split(";") if x.strip()],
            "bio": build_human_bio(key, row, layer, arts_map, prefix),
            "fatherId": rel_map[key]["fatherId"],
            "motherId": rel_map[key]["motherId"],
            "spouseIds": rel_map[key]["spouseIds"],
            "childrenIds": rel_map[key]["childrenIds"],
        })

    # 22 географические точки (полный набор из исследования)
    places_catalog = [
        ("Уразово", 50.0750, 38.0400, "Валуйский уезд, Воронежская губ.", "mikhailichenko", "Родовое гнездо Михайличенко, Кобыляцких и Сильченко."),
        ("Новый Злеев", 51.7086, 30.8925, "Городнянский уезд, Черниговская губ.", "volkova_bovda", "Воскресенская церковь; казачий род Бовды (метрики 1875–1919). Ранний исторический контекст сотни (прямая связь до Никифора ~1820-х не доказана): акты 1587/1672/1712/1724, Васко Бовда (1696), Гаврило Бовда (05.06.1726, ЦДІАК 57-1-8, арк. 219), Тимох Бовда (20.12.1784); кластер Бобровицы (1774) не связан."),
        ("Малый Злеев", 51.7105, 30.8880, "Репкинский р-н, Черниговская обл.", "volkova_bovda", "Место рождения Алексея Федотовича Бовды (1922)."),
        ("Великий Злеев", 51.7167, 30.9167, "Городнянский уезд, Черниговская губ.", "volkova_bovda", "Соседнее село прихода Злеева (в 1729–1730 гг. — Велике Злієве)."),
        ("Хатнее", 50.1056, 37.5472, "Волчанский уезд, Харьковская губ.", "pavlenko_maziy", "Справка Филарета (1857): основано ок. 1680 г. (Донцы-Захаржевские → Зарудные), 1-й Успенский храм 1706 г., каменный Духо-Сошественский храм 1790–1799 гг. (2-й причт с 1819 г.; аномалия UaRoots «Покровская/Николаевская» снята), динамика прихода 1730–1857 гг. Голодомор 1932–1933: зафиксирована Гроза Марія Пилипівна (10 л., ум. 17.05.1933); Павленко/Мазий/Яновский — 0."),
        ("Ольховатка", 50.1852, 37.5181, "Волчанский уезд, Харьковская губ.", "groza_yanovsky", "Соседний приход, проверен и отсечён по метрикам 1903 и 1916 гг."),
        ("Рогозянка", 50.0400, 37.2500, "Волчанский уезд, Харьковская губ.", "groza_yanovsky", "Приход Духо-Сошественской церкви с. Хатнее (Филарет, 1857). Зафиксированы Леонтій Максимовъ Гроза (1811, переселён в Хатнее) и Игнатій Емельяновъ Гроза (ум. 10.02.1818, 56 л.)."),
        ("Лопатина", 51.6333, 30.8333, "Черниговская губ.", "volkova_bovda", "Контекстный кластер Бовд XVIII в. (исповедные росписи 1760/1767 гг.: Симонъ Бовда, Іосифъ Романовъ Бовда; с. Змѣевъ ≠ Злеев)."),
        ("Весёленькое", 48.6272, 39.4611, "Славяносербский уезд / Луганская обл.", "volkova_bovda", "Место рождения Елены Петровны Волковой (1926)."),
        ("Веселовское", 48.6100, 39.1500, "Александровский р-н, Луганская обл.", "volkova_bovda", "Место проживания и призыва Алексея Федотовича Бовды (1941)."),
        ("Вергунка", 48.6131, 39.4136, "Славяносербский уезд", "volkova_bovda", "Георгиевская церковь — приход с. Весёленькое (ДАЛуО ф. 126)."),
        ("Луганск", 48.5740, 39.3078, "Луганская обл. (Ворошиловград)", "both", "Точка схождения семейных линий в XX веке."),
        ("Ярцево", 55.0667, 32.6964, "Смоленская обл.", "mikhailichenko", "Район пленения Николая Михайличенко (12.09.1941)."),
        ("Смоленск (Stalag 126)", 54.7826, 32.0453, "Смоленская обл.", "mikhailichenko", "Лагерь военнопленных Stalag 126 (подтверждено по ОБД / ЦАМО)."),
        ("Андреевка", 49.5333, 36.6333, "Балаклейский р-н, Харьковская обл.", "dna", "Род Чаговцов (с 1685) в дереве ДНК-матча Анны Островской."),
        ("Харьков", 49.9935, 36.2304, "Харьковская обл.", "pavlenko_maziy", "ДАХО — хранение метрик Хатнего (ф. 40)."),
        ("Киев", 50.4501, 30.5234, "Киевская обл.", "both", "Столица / ЦГИАК Украины."),
        ("Большая Макеевка", 48.0478, 37.9258, "Донбасс", "mikhailichenko", "Ветка Кобыляцких с 1742 г. (дерево MyHeritage 4557896)."),
        ("Сватово", 49.4086, 38.1619, "Луганская обл.", "mikhailichenko", "Репрессированные Кобыляцкие («Реабілітовані історією»)."),
        ("Чернигов", 51.4982, 31.2893, "Черниговская обл.", "volkova_bovda", "ДАЧгО — хранение метрик Злеева (ф. 679)."),
        ("Красный Луч", 48.1372, 38.9219, "Луганская обл.", "mikhailichenko", "Репрессированные Сильченко («Реабілітовані історією»)."),
        ("Троицкое", 49.9036, 38.3025, "Луганская обл.", "mikhailichenko", "Ветка Сильченко рядом с Уразово."),
        ("Воронеж", 51.6755, 39.2089, "Воронежская обл.", "mikhailichenko", "ГАВО — ревизские сказки сл. Уразово (ф. И-18)."),
        ("Валуйки", 50.2100, 38.1000, "Белгородская обл.", "mikhailichenko", "Уездный центр для сл. Уразово."),
    ]
    map_points = []
    for pname, lat, lon, jur, br, desc in places_catalog:
        linked_persons = [
            {"id": p["id"], "fullName": p["fullName"]}
            for p in persons
            if pname.lower()[:5] in (p["place"] or "").lower()
        ]
        map_points.append({
            "name": pname,
            "lat": lat,
            "lon": lon,
            "jurisdiction": jur,
            "branch": br,
            "description": desc,
            "persons": linked_persons,
        })

    migrations = [
        {"from": [50.0750, 38.0400], "to": [48.5740, 39.3078], "label": "Михайличенко: Уразово → Луганск", "color": "#1B6B4A"},
        {"from": [51.7086, 30.8925], "to": [48.6100, 39.1500], "label": "Казаки Бовда: Новый Злеев → Веселовское → Луганск", "color": "#C26D1F"},
        {"from": [50.1056, 37.5472], "to": [48.5740, 39.3078], "label": "Павленко / Яновские: Хатнее → Луганск", "color": "#6B3FA0"},
        {"from": [55.0667, 32.6964], "to": [54.7826, 32.0453], "label": "ВОВ 1941: Ярцево → Смоленск (Stalag 126)", "color": "#235789"},
    ]

    # Архивные запросы
    req_path = os.path.join(OPS_DIR, "archive-requests.csv")
    archive_requests = []
    with open(req_path, "r", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            archive_requests.append({
                "reqId": r["req_id"],
                "case": r["case"],
                "archive": sanitize_pii(r["archive"]),
                "targetPersons": sanitize_pii(r["target_persons"]),
                "purpose": sanitize_pii(r["purpose"]),
                "sentDate": r["sent_date"],
                "status": r["status"],
                "nextCheckDate": r["next_check_date"],
                "lastReplySummary": sanitize_pii(r["last_reply_summary"]),
                "actionNeeded": sanitize_pii(r["action_needed"]),
            })

    # Проверенные тупики (Negative Proofs)
    negative_proofs = [
        {"code": "A-0001", "title": "ВТ Красноярска 08.12.1941", "result": "Опровергнут хронологически: несовместим с пленом M:P-0001 (12.09.1941 под Ярцевом – 1945, Stalag 126)."},
        {"code": "ДАЛуО 62-1-1", "title": "Ревизия 1811 г. (с. Весёлое, д. Юрьевка, с. Николаевка)", "result": "Стр. 52 (А. К. Юзбаш), стр. 57–59 (Помуту/Скоритовская), стр. 60–72 (Булацель) — не Весёленькое, Волковых 0."},
        {"code": "Sidlinska", "title": "ДНК-матч Elena Sidlinska (29.7 cM, Болгария)", "result": "GAP-01 закрыт: в дереве только Быцюра, Мазурук, Хилько, Шварц — совпадения фамилий нет."},
        {"code": "Феодот 05.06.1884", "title": "Феодот Платонович Бовда (р. 05.06.1884)", "result": "Однофамилец-ловушка: отсечён в M-014, наш предок — Феодот Антонович (17.10.1884)."},
        {"code": "Reabit 14 т.", "title": "«Реабілітовані історією» (Чернигов 8 т. + Харьков 6 т.)", "result": "Бовда — 0; Хатнее — 28 репрессированных без целевых фамилий; найдены 3 Чаговца в Андреевке."},
        {"code": "FS Уразово", "title": "Каталог FamilySearch по сл. Уразово", "result": "Метрики и ревизии Уразово на FamilySearch отсутствуют (0); поиск переведён на РГАДА ф. 1263 и ГАВО И-18."},
        {"code": "M:P-0053", "title": "Никифор Бовда-мл. (якобы 19.10.1886)", "result": "ОТОЗВАН в M-019: ошибка нумерации подгруппы M-017; на кадрах 969–971 венчался И. Т. Лысенко."},
        {"code": "ДАХО 40-110-200", "title": "Сплошная вычитка с. Хатнее 1818 г. (100% закрыто)", "result": "Рождения 0/126, браки 0/27, умершие 1/77 — найден Игнатій Емельяновъ Гроза (х. Рогозянка, ум. 10.02.1818, 56 л.); Павленко/Мазий/Яновский — 0."},
        {"code": "Брак № 14 (1883)", "title": "Брак № 14 от 13.10.1883 (д. Бовдова, FS-M-022)", "result": "Закрыт как тупик по 300 DPI кропу (R-057): фамилия Осипенко, не Бовда."},
        {"code": "«Змѣевъ» ≠ Злеев", "title": "Титулы DGS 007779579 (1740/1760/1771, FS-M-023/024)", "result": "300 DPI проверка подтвердила: речь о с. Змеев/Лопатина, не о Злееве (параллельный кластер XVIII в.)."},
        {"code": "ЦДІАК 127-1012 / 1718 / 1732", "title": "ЦДІАК 127-1012, Присяга 1718 и Ревизия 1732 (онлайн-издания)", "result": "Разведка R-052/R-053: по Злееву онлайн-выдачи отсутствуют (0 совпадений)."},
        {"code": "Уразово репресс.", "title": "Открытые базы раскулаченных/репрессированных сл. Уразово", "result": "Скрининг R-051: целевых совпадений по Михайличенко/Кобыляцким/Павленко/Мазий/Яновским — 0."},
        {"code": "РГАДА 1263 оп. 4/7", "title": "Описи 4 (Сулость) и 7 (Вязёмы) ф. 1263 Голицыных", "result": "Уразово и Валуйского уезда нет; целевыми остаются оп. 2 (Знаменское), оп. 3 и оп. 5."},
        {"code": "РГАДА 1263 (оп. 2, 3, 5)", "title": "РГАДА ф. 1263 (Голицыны, описи 2, 3, 4, 5, 7)", "result": "Уразово нет (0); «Знаменское» в оп. 2 — Звенигородский у. Московской губ., оп. 3 — Кузьминки/Пермь/Москва, оп. 5 — Урал/Устюжна."},
        {"code": "ЦДІАК 57-1 (кн. 6, 7, 8)", "title": "ЦДІАК ф. 57, оп. 1 (Румянцевская опись, кн. 6, 7, 8)", "result": "Казачьего списка дворов с. Злеев нет (в кн. 8 только посполитые и купчие с находкой Гаврила Бовды 1726 г.; в кн. 6–7 другие сёла: Довжик, Борки, хутора)."},
        {"code": "ScanSharing / Libraria", "title": "ScanSharing (covid19ss.co.ua) и пресса Libraria", "result": "0 / 34 офлайн-дел Хатнего, 0 Вергунки, 0 оп. 10 Злеева (в ScanSharing ДАЛуО 126 — только 1 дело Дьяково)."},
        {"code": "ДАЧгО 9030-2-17", "title": "Мартиролог Голодомора 1932–1933 по с. Великий/Малый Злеев", "result": "По с. Великий и Малый Злеев носителей фамилии Бовда — 0 (9 Бовд зафиксированы только в др. сёлах Черниговщины)."},
        {"code": "ЦДІАК ф. 64", "title": "ЦДІАК ф. 64 (Любецкая сотенная канцелярия, 1678–1783)", "result": "1 опись, 1362 дела, включает Любецкую сотню, но полностью офлайн (0 оцифрованных дел на Archium и Wikimedia Commons)."},
        {"code": "ДАЛуО 62-1-12", "title": "Ревизия 1858 г. (с. Вергунка, лл. 151–175, семьи № 210–279)", "result": "Сплошная вычитка R-061: казённые крестьяне — 0 Волковых."},
        {"code": "ДАХО 31-141-331", "title": "Ревизия 1850 г. (Хатнее к. 190–469 и DGS 102203179)", "result": "В 102203178 (к. 190–469) целевых фамилий 0 (часть листов выцвела); 102203179 — сл. Новая Александровка (не Хатнее)."},
        {"code": "ДАХО 958/965 / 432", "title": "ДАХО 958-1, 965-1 и DGS 103611595 (Бурлук 1858)", "result": "958-1 (DGS 5681370) и 965-1 (DGS 5681375) — только описи фондов; в 103611595 Большого Бурлука нет (Волоховский, Шиповатая, Рогозянка)."},
        {"code": "M-026 600 DPI", "title": "Семья № 8/8 в Рогозянке 1858 г. (к. 288)", "result": "600 DPI поправка R-062/R-063: это Памфил Климентов Бараненко (не Кирилл Гроза). Подтверждён только Гавриил Васильев Гроза (№ 11/10, к. 335–336)."},
        {"code": "ГДА УІНП 2-1-2", "title": "Дело ГДА УІНП ф. 2 оп. 1 спр. 2 (Гроза И.В., 1944)", "result": "Уроженец с. Дворянск Актюбинской обл., житель Вознесенска Николаевской обл. — к Харьковской обл. отношения не имеет."},
        {"code": "Реабілітовані Харків", "title": "«Реабілітовані історією. Харківська обл.» (Кн. 1–3, 4 152 с.)", "result": "Полный скан 6 PDF: по с. Хатнє, Великобурлукскому и Волчанскому р-нам 0 совпадений Яновских, Грозы, Павленко, Мазия."},
        {"code": "Госдума / 1863 / FS", "title": "Избиратели Госдумы, ссыльные 1863 и индекс FS Яновских", "result": "По Волчанскому уезду — 0; индекс FS по Яновским (1849/1861/1891) относится к Артюховке/Андрияшевке Роменского уезда."},
        {"code": "ДРАЦС / ridni / GDrive", "title": "Фонды ДРАЦС (ДАХО Р-6531, ДАЧгО Р-9005) и GDrive Злеева", "result": "Матрица дел Хатнянской с/р (1926–1941) собрана, но сканы онлайн не выложены; папка GDrive Злеева 1830–1843 (1M3tp...) закрыта."},
        {"code": "rodometrika.com", "title": "Каталог rodometrika.com (4 губернии, 9 населённых пунктов)", "result": "Только текстовые описи без открытых сканов; Хатнее дано до 1888 г., Злеев 1807–1874 не закрыт, Вергунка/Весёленькое/Уразово — 0."},
        {"code": "Волчанск 1835 / 1850", "title": "Некрестьянские ревизии Волчанска (31-141-235а, 234, 408а, M-031/M-034)", "result": "Мещане/солдаты 1835 (вкл. к. 5–15 в 234) и духовенство 1850 (408а) — 0 Яновских. Поправка M-034 к 319: титул Фогелей (к. 30) — Александра Рынчинская урожд. Фогель (х. Вичинск[?]), НЕ Рогозянка."},
        {"code": "ДАЧгО 1807–1874 / ф. 132", "title": "Пробел Бовд 1807–1874 на FamilySearch и ревизии Городнянского уезда (R-070/M-034)", "result": "6 книг смерти Злеева (679-1-129..135) отсутствуют на FS и в wikisource (оцифрована только оп. 10 с 1875 г.). Зато найдена онлайн-коллекция ревизий Городнянского уезда koha:1353968 (ф. 132, 82 поз., DGS 7782637/7782619/7782646–7782648)."},
        {"code": "ДАЧгО ф. 132 (M-036..040)", "title": "Отработка плёнок Злеева и казаков Городнянского уезда (1834–1858)", "result": "д. 706 (х. Змеев, 0 Бовд) и д. 426 (к. 528–533 = с. Елино № 268) — поправки к M-040. В д. 853 (1835–1847): № 41 д. Быховцы (к. 167), № 43 д. Киселевка (к. 200–201 = Ващенко, 0 Бовд), № 52 д. Маньковъ (к. 342). В DGS 7782641 к. 687 (д. 600) = д. Новая Гребля Глуховского у. Казачьих сказок Городнянского уезда 1850–1858 гг. в ф. 132 нет."},
        {"code": "Реабілітовані / Голодомор ЧН", "title": "Репрессированные (8 тт., 5 042 с.) и Голодомор 1932–1933 гг. Черниговской обл. (R-076/R-078)", "result": "Реабілітовані історією: 0 Бовд по всей области. Голодомор (history.org.ua, 1 059 с.): по с. Великий Зліїв 3 жертвы (0 Бовд), по всей книге 2 записи Бовда в с. Довгуни (1932 г., Р-9005-1-59)."},
        {"code": "otkudarodom / ДАХО 31-141", "title": "Переписи 1732/1785 гг. и матрица ревизий Хатнего (R-073..R-075)", "result": "В 1732 г. (Хатнее 54 двора, Бурлук 755 душ) и 1785 г. (Рогозянка 43 двора) — 0 по 4 фамилиям. Владельцы Хатнего в сер. XIX в. — Ширковы (Лукомский, 1914). Готовые DGS FS переданы для 164 (1816), 230/233 (1835); 434/435 (1858) — офлайн."},
        {"code": "РГИА 577 (оп. 44 vs 45/50)", "title": "РГИА ф. 577 оп. 44 по Харьковской губ. и с. Ольховатка Волчанского у. (R-113)", "result": "В оп. 44 по «Хатн» — 0 дел: Харьковская губ. находится в оп. 45 и оп. 50. Найдено прямое дело сл. Хатной, д. Григорьевки и д. Бурлучка — ф. 577 оп. 45 д. 341 (Ширкова А.Г., 1862–1863); Ольховатка Волчанского у. в оп. 45 отсутствует (20 дел Ольховатки — Воронежская/Курская/Подольская губ.)."},
        {"code": "Супряга (nyshporka.online)", "title": "Разведка пула Супряги по фондам ДАХО, ДАЧО, РДІА (R-114)", "result": "Открытый /v1/stats (200 OK) подтвердил 0 дел в ДАХО Р-6531 и ДАЧО Р-9005 (фонды отсутствуют), при наличии пулов DAHO 40 (131), DAHO 31 (75), DACHO 679 (937), DACHO 132 (10), RGIA 577 (5). Подельный каталог закрыт Cloudflare (/supriaha 403) и токеном API (/v1/search 401)."},
    ]

    # ДНК-блок
    dna_data = {
        "profiles": [
            {
                "owner": "Вадим Mykhailichenko",
                "kit": "RZ8618873",
                "gedcom": "9154019",
                "matches": [
                    {
                        "name": "Анна Островская",
                        "kit": "FT6685720",
                        "treeId": "6713952",
                        "chr": 4,
                        "startMb": 54.657093,
                        "endMb": 81.111837,
                        "chrLenMb": 191.15,
                        "cm": 23.5,
                        "snps": 4052,
                        "mrca": "~4.6 поколений",
                        "branches": ["Чаговец (с 1685, Андреевка)", "Канченко (с 1791)", "Пожидаев / Жухарёва", "Островский / Воловик", "Мокрицкий / Коваленко"],
                    }
                ],
            },
            {
                "owner": "Татьяна Mykhailichenko (Павленко)",
                "kit": "KV7695467",
                "gedcom": "9027546",
                "hypothesis": "H-005 + M-035 (MyHeritage v2.5): Восточноевропейка 47,4%, Прибалтка 25,2%, Балканка 11,3%, Гречанка и албанка 7,6%, Грузинка 5,1%, Южная Италия 2,4%, Немка 1,0%; Ashkenazi Jewish = 0,0% по всем 3 регионам; генетические группы (средн.): Польша, Северо-Восточная Турция/Армения/Азербайджан; Jtest ASHKENAZI = 1,88% (шум); K36 East_Central_Euro 19,92% > Eastern_Euro 18,33%; 342 польских совпадения (Jakub 45,4 cM), Zalewski–Дземич (28,8 cM), Улько–Сидлинская (51,6 cM), мост Билава–Jakub (10,7 cM); 0 Яновских; кластер Таборидзе изолирован.",
                "matches": [
                    {"name": "Наталья Таборидзе", "cm": 275.8, "segments": 12, "note": "Золотой матч — подтверждает близкое родство по кавказской линии."},
                    {"name": "Нино Маглакелидзе", "cm": 16.5, "segments": None, "note": "Грузинский кластер, подтверждает регион происхождения."},
                ],
            },
        ]
    }

    payload = {
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
        "stats": {
            "generations": 6,
            "totalPersons": len(persons),
            "totalScans": len(media_items),
            "activeRequests": sum(1 for r in archive_requests if r["status"] in ("sent", "sent_unblocked", "sent_waiting", "confirmed_in_queue")),
            "mapPoints": len(map_points),
        },
        "persons": persons,
        "media": media_items,
        "mapPoints": map_points,
        "migrations": migrations,
        "dna": dna_data,
        "archiveRequests": archive_requests,
        "negativeProofs": negative_proofs,
    }

    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    print(f"Generated {OUT_JSON}: {len(persons)} persons, {len(media_items)} media, {len(map_points)} mapPoints, {len(archive_requests)} requests.")


if __name__ == "__main__":
    main()
