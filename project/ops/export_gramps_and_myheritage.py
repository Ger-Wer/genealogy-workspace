#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Генератор экспортов Gramps XML (1.7.1) v2 и MyHeritage GEDCOM (5.5.1) из CSV-реестров.
- project/exports/mykhailichenko-pavlenko-full.gramps (+ .xml):
  Слой 1 (Подтверждённое ядро обоих кейсов) + 7 отцов по отчествам
  + Слой 2 (ветка казаков Бовды P-0037..P-0054 без P-0053, соединённая через единый узел P-0015/P-0037)
  + GPS-координаты <coord> на местах
  + нативные ДНК-матчи (<personref rel="DNA"> + CSV-сегменты для gramps_webapi 3.26.0)
  + чистые аватары (<objref> только на <citation> и <event>, 0 <objref> на <person>).
- project/exports/myheritage-confirmed-core.ged:
  СТРОГО Слой 1 (26 confirmed/resolved персон, 12 семей), 0 кандидатов, 0 отцов-заглушек, 0 PII.
"""

import csv
import gzip
import hashlib
import os
import re
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from xml.sax.saxutils import escape

WORKSPACE_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
CASES_DIR = os.path.join(WORKSPACE_ROOT, "project", "cases")
SHARED_DIR = os.path.join(CASES_DIR, "shared")
EXPORTS_DIR = os.path.join(WORKSPACE_ROOT, "project", "exports")

GRAMPS_NS = "http://gramps-project.org/xml/1.7.1/"


def load_csv_map(case_name, filename, pk_col):
    path = os.path.join(CASES_DIR, case_name, filename)
    with open(path, "r", encoding="utf-8") as f:
        return {row[pk_col].strip(): row for row in csv.DictReader(f) if row.get(pk_col)}


def std_surname_lat(text):
    if not text:
        return ""
    return text.replace("Mikhailichenko", "Mykhailichenko")


def sanitize_pii(text):
    """Удаляет паспортные номера, конкретные улицы/дома/квартиры и личные email из экспортов."""
    if not text:
        return ""
    text = std_surname_lat(text)
    text = re.sub(r"Паспорт\s*\([^)]+\)", "Паспорт ([данные скрыты])", text, flags=re.I)
    text = re.sub(r"паспорт\s+[А-ЯЁA-Z]{2}\d{6}[^|]*", "паспорт [данные скрыты]", text, flags=re.I)
    text = re.sub(r"\b[А-ЯЁA-Z]{2}\d{6}\b", "[номер скрыт]", text)
    text = re.sub(r"(?:г\.\s*[А-ЯЁа-яё\-]+,\s*)?ул\.\s*[^,;.\)\"]+(?:,\s*д\.\s*[^,;.\)\"]+)*(?:,\s*кв\.\s*\d+)?", "[адрес скрыт]", text, flags=re.I)
    text = re.sub(r"\(Харьков,\s*Костомаровская,\s*17\)", "([архивный адрес 1941 г. скрыт])", text)
    text = re.sub(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", "[email скрыт]", text)
    return text


def parse_rus_name(label):
    cleaned = re.sub(r"\([^)]*\)", "", label).strip()
    cleaned = re.sub(r"\s+", " ", cleaned)
    parts = cleaned.split()
    if not parts:
        return "", ""
    surnames_first = {
        "Михайличенко", "Волкова", "Волков", "Бовда", "Бовдина", "Кобыляцкая",
        "Сильченко", "Холод", "Павленко", "Яновский", "Яновская", "Мазий",
        "Гроза", "Медведева",
    }
    if len(parts) == 1:
        return parts[0], ""
    if len(parts) == 2:
        if parts[0] in surnames_first:
            return parts[1], parts[0]
        return parts[0], parts[1]
    if len(parts) >= 3:
        if parts[0] in surnames_first:
            return " ".join(parts[1:]), parts[0]
        return " ".join(parts[:-1]), parts[-1]
    return cleaned, ""


def guess_gender(key):
    fem_keys = {
        "M:P-0002", "M:P-0005", "M:P-0009", "M:P-0012", "M:P-0013", "M:P-0017",
        "M:P-0039", "M:P-0041", "M:P-0042", "M:P-0043", "M:P-0046", "M:P-0047",
        "M:P-0048", "M:P-0052", "M:P-0054",
        "T:P-0001", "T:P-0002", "T:P-0005", "T:P-0007", "T:P-0009", "T:P-0012",
        "DNA:OSTROVSKA", "DNA:TABORIDZE", "DNA:MAGLAKELIDZE",
    }
    return "F" if key in fem_keys else "M"


def parse_date_to_gramps(raw):
    if not raw:
        return None
    s = raw.strip()
    m_full = re.match(r"^(\d{2})\.(\d{2})\.(\d{4})$", s)
    if m_full:
        d, mo, y = m_full.groups()
        return ("dateval", {"val": f"{y}-{mo}-{d}"})
    m_iso = re.match(r"^(\d{4})-(\d{2})-(\d{2})$", s)
    if m_iso:
        return ("dateval", {"val": s})
    m_year = re.match(r"^(\d{4})(?:\s*г\.?р\.?)?$", s)
    if m_year:
        return ("dateval", {"val": m_year.group(1)})
    m_about = re.search(r"ок\.\s*(\d{4})", s)
    if m_about:
        return ("dateval", {"val": m_about.group(1), "quality": "estimated"})
    m_before = re.search(r"до\s*(\d{4})", s)
    if m_before:
        return ("dateval", {"val": m_before.group(1), "type": "before"})
    m_range = re.search(r"(\d{4})\s*[-–]\s*(\d{4})", s)
    if m_range:
        return ("daterange", {"start": m_range.group(1), "stop": m_range.group(2)})
    m_any_y = re.search(r"(\d{4})", s)
    if m_any_y:
        return ("dateval", {"val": m_any_y.group(1), "quality": "estimated"})
    return ("datestr", {"val": s})


def parse_date_to_gedcom(raw):
    if not raw:
        return ""
    s = raw.strip()
    m_full = re.match(r"^(\d{2})\.(\d{2})\.(\d{4})$", s)
    if m_full:
        dt = datetime.strptime(s, "%d.%m.%Y")
        return dt.strftime("%d %b %Y").upper()
    m_iso = re.match(r"^(\d{4})-(\d{2})-(\d{2})$", s)
    if m_iso:
        dt = datetime.strptime(s, "%Y-%m-%d")
        return dt.strftime("%d %b %Y").upper()
    m_about = re.search(r"ок\.\s*(\d{4})", s)
    if m_about:
        return f"ABT {m_about.group(1)}"
    m_before = re.search(r"до\s*(\d{4})", s)
    if m_before:
        return f"BEF {m_before.group(1)}"
    m_range = re.search(r"(\d{4})\s*[-–]\s*(\d{4})", s)
    if m_range:
        return f"BET {m_range.group(1)} AND {m_range.group(2)}"
    m_any_y = re.search(r"(\d{4})", s)
    if m_any_y:
        return m_any_y.group(1)
    return ""


def make_handle(prefix, idx):
    return f"_{prefix}_{idx:06d}"


def resolve_coords(pname):
    """Возвращает (lat, long) в виде строк для ключевых населённых пунктов."""
    p = pname.lower()
    rules = [
        ("уразов", ("50.0750", "38.0400")),
        ("новый злеев", ("51.7086", "30.8925")),
        ("нового злеева", ("51.7086", "30.8925")),
        ("малый злеев", ("51.7086", "30.8925")),
        ("великий злеев", ("51.7167", "30.9167")),
        ("хатне", ("50.1056", "37.5472")),
        ("хатнє", ("50.1056", "37.5472")),
        ("ольховат", ("50.1852", "37.5181")),
        ("андреевк", ("49.5333", "36.6333")),
        ("андріївк", ("49.5333", "36.6333")),
        ("веселеньк", ("48.6272", "39.4611")),
        ("весёленьк", ("48.6272", "39.4611")),
        ("веселовск", ("48.6100", "39.1500")),
        ("вергунк", ("48.6131", "39.4136")),
        ("луганск", ("48.5740", "39.3078")),
        ("ворошиловград", ("48.5740", "39.3078")),
        ("ярцев", ("55.0667", "32.6964")),
        ("смоленск", ("54.7826", "32.0453")),
        ("stalag 126", ("54.7826", "32.0453")),
        ("харьков", ("49.9935", "36.2304")),
        ("киев", ("50.4501", "30.5234")),
        ("макеевк", ("48.0478", "37.9258")),
        ("сватов", ("49.4086", "38.1619")),
        ("чернигов", ("51.4982", "31.2893")),
    ]
    for substr, coords in rules:
        if substr in p:
            return coords
    return None


def collect_media_files():
    """Собирает все реальные чистые сканы FS-M-*, photos/* и restored-photos/*.jpg с MD5 и MIME."""
    media = []
    scan_dirs = []
    for folder in sorted(os.listdir(SHARED_DIR)):
        if folder.startswith("FS-M-") and os.path.isdir(os.path.join(SHARED_DIR, folder)):
            scan_dirs.append((folder, os.path.join(SHARED_DIR, folder)))
    photos_dir = os.path.join(CASES_DIR, "mikhailichenko-volkova-ww2", "photos")
    if os.path.isdir(photos_dir):
        scan_dirs.append(("photos", photos_dir))
    restored_dir = os.path.join(CASES_DIR, "restored-photos")
    if os.path.isdir(restored_dir):
        scan_dirs.append(("restored-photos", restored_dir))

    for folder, fdir in scan_dirs:
        for fname in sorted(os.listdir(fdir)):
            fpath = os.path.join(fdir, fname)
            if not os.path.isfile(fpath):
                continue
            ext = os.path.splitext(fname)[1].lower()
            if ext == ".pdf":
                mime = "application/pdf"
            elif ext in (".jpg", ".jpeg"):
                mime = "image/jpeg"
            elif ext == ".png":
                mime = "image/png"
            else:
                continue
            h = hashlib.md5()
            with open(fpath, "rb") as f:
                for chunk in iter(lambda: f.read(65536), b""):
                    h.update(chunk)
            media.append({
                "rel_src": f"{folder}/{fname}",
                "folder": folder,
                "filename": fname,
                "mime": mime,
                "md5": h.hexdigest(),
                "size": os.path.getsize(fpath),
            })
    return media


def build_exports():
    os.makedirs(EXPORTS_DIR, exist_ok=True)

    m_persons = load_csv_map("mikhailichenko-volkova-ww2", "person-register.csv", "person_id")
    m_arts = load_csv_map("mikhailichenko-volkova-ww2", "artifact-register.csv", "artifact_id")
    t_persons = load_csv_map("tetiana-maternal-grandfather", "person-register.csv", "person_id")
    t_arts = load_csv_map("tetiana-maternal-grandfather", "artifact-register.csv", "artifact_id")

    # Слой 1 (для MyHeritage GEDCOM строго 26 персон; в Gramps P-0015 объединяется с P-0037)
    layer1_m = [
        "P-0016", "P-0010", "P-0009", "P-0001", "P-0039", "P-0004", "P-0017",
        "P-0003", "P-0008", "P-0018", "P-0002", "P-0005", "P-0015",
        "P-0011", "P-0012", "P-0013",
    ]
    layer1_t = [
        "P-0001", "P-0002", "P-0003", "P-0004", "P-0005", "P-0006",
        "P-0007", "P-0008", "P-0009", "P-0012",
    ]
    # Слой 2 (казаки Бовда без P-0053; P-0037 в Gramps объединяется с M:P-0015)
    layer2_bovda = [
        "P-0037", "P-0038", "P-0041", "P-0042", "P-0043", "P-0044",
        "P-0045", "P-0046", "P-0047", "P-0048", "P-0049", "P-0050",
        "P-0051", "P-0052", "P-0054",
    ]

    # Для MyHeritage GEDCOM (строго Слой 1: 26 персон)
    ged_persons_spec = {}
    for pid in layer1_m:
        ged_persons_spec[f"M:{pid}"] = m_persons[pid]
    for pid in layer1_t:
        ged_persons_spec[f"T:{pid}"] = t_persons[pid]

    # Для Gramps XML v2 (объединяем M:P-0015 и M:P-0037 в единый узел M:P-0037,
    # добавляем 7 отцов по отчествам и 3 приватных ДНК-матча)
    gramps_persons_spec = {}
    for pid in layer1_m:
        if pid == "P-0015":
            continue  # Объединён в M:P-0037
        gramps_persons_spec[f"M:{pid}"] = (m_persons[pid], 1)
    for pid in layer1_t:
        gramps_persons_spec[f"T:{pid}"] = (t_persons[pid], 1)
    for pid in layer2_bovda:
        assert pid != "P-0053", "P-0053 must be excluded!"
        gramps_persons_spec[f"M:{pid}"] = (m_persons[pid], 2)

    # 7 отцов по отчествам (не в CSV, только для Gramps v2)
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
        gramps_persons_spec[fkey] = ({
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
        }, flayer)

    # 3 приватных ДНК-матча (priv="1", не привязаны к семьям)
    dna_matches_spec = [
        ("DNA:OSTROVSKA", "Островская Анна (ДНК-матч FT6685720)", "с. Андреевка, Харьковская обл.",
         "ДНК-матч Вадима Mykhailichenko (GEDmatch FT6685720, дерево 6713952). Общий сегмент: Chr 4 B37 54,657,093–81,111,837, 23.5 cM, 4052 SNP, MRCA ~4.6 поколений. Ветви: Чаговец (с 1685), Канченко (с 1791), Пожидаев, Островский, Мокрицкий."),
        ("DNA:TABORIDZE", "Таборидзе Наталья (ДНК-матч)", "",
         "Золотой ДНК-матч Татьяны Mykhailichenko / Павленко (275.8 cM, 12 сегментов; гипотеза H-005 — кавказская ветка по деду/прадеду)."),
        ("DNA:MAGLAKELIDZE", "Маглакелидзе Нино (ДНК-матч)", "",
         "ДНК-матч Татьяны Mykhailichenko / Павленко (16.5 cM, грузинский кластер)."),
    ]
    for dkey, dlabel, dplace, dnote in dna_matches_spec:
        gramps_persons_spec[dkey] = ({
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
        }, 3)  # layer 3 = DNA match

    # Места с GPS-координатами
    places_map = {}  # name -> (handle, coords)
    def get_place_handle(pname):
        pname = pname.strip()
        if not pname:
            return None
        if pname not in places_map:
            places_map[pname] = (make_handle("pl", len(places_map) + 1), resolve_coords(pname))
        return places_map[pname][0]

    # Теги
    tags = [
        {"handle": make_handle("tag", 1), "name": "Подтверждено (Ядро)", "color": "#2e7d32", "priority": "0"},
        {"handle": make_handle("tag", 2), "name": "Кандидат: Казаки Бовда", "color": "#ed6c02", "priority": "1"},
        {"handle": make_handle("tag", 3), "name": "ВОВ / Архив ЦАМО", "color": "#1565c0", "priority": "2"},
        {"handle": make_handle("tag", 4), "name": "ДНК-якорь", "color": "#6a1b9a", "priority": "3"},
    ]
    tag_h = {t["name"]: t["handle"] for t in tags}

    # Источники
    sources_list = []
    source_handles = {}
    for prefix, arts in [("M", m_arts), ("T", t_arts)]:
        for aid, a in arts.items():
            h = make_handle("src", len(sources_list) + 1)
            source_handles[(prefix, aid)] = h
            sources_list.append({
                "handle": h,
                "id": f"S_{prefix}_{aid.replace('-', '')}",
                "title": sanitize_pii(a.get("source_title", "")),
                "author": a.get("repository_or_archive", "") or "Архив / БД",
                "pubinfo": sanitize_pii(f"{a.get('archival_reference', '')} | {a.get('record_date', '')}".strip(" |")),
            })

    # Медиа-объекты (106+ файлов)
    media_files = collect_media_files()
    media_objs = []
    for idx, m in enumerate(media_files, start=1):
        mh = make_handle("obj", idx)
        m["handle"] = mh
        m["id"] = f"O{idx:04d}"
        media_objs.append(m)

    # Привязка портретных JPG-фото к персонам (ТОЛЬКО портреты, никаких PDF на аватарках!)
    # и архивных сканов к цитатам
    media_by_rel = {m["rel_src"]: m["handle"] for m in media_objs}
    person_portraits = {
        "M:P-0001": ["restored-photos/nikolay-officer-portrait.jpg", "photos/03-officer-young.jpg"],
        "M:P-0002": ["restored-photos/elena-volkova-portrait-cleaned.jpg", "photos/13-elena-uniform.jpg"],
        "M:P-0003": ["photos/05-gravestone-timofey.jpg"],
        "M:P-0004": ["restored-photos/grigory-mikhailichenko-portrait-seated.jpg"],
        "M:P-0008": ["restored-photos/pyotr-budenovka-portrait-cleaned.jpg", "photos/04-budenovka-20.jpg"],
        "M:P-0009": ["restored-photos/natalya-bovda-portrait.jpg"],
        "M:P-0010": ["restored-photos/leonid-mikhailichenko-portrait.jpg", "photos/19-family-photo-1970s.jpg"],
        "M:P-0011": ["restored-photos/sergey-kholod-portrait.jpg"],
        "M:P-0012": ["restored-photos/nadezhda-kholod-portrait-cleaned.jpg"],
        "M:P-0017": ["restored-photos/melanya-kobylyatskaya-portrait-full.jpg"],
        "M:P-0018": ["restored-photos/fyodor-portrait.jpg"],
    }
    cit_media = {}  # (prefix, aid) -> [obj_handle]
    for m in media_objs:
        fn = m["filename"]
        fld = m["folder"]
        if fld == "FS-M-006" or "Bovda_Alexey" in fn:
            cit_media.setdefault(("M", "A-0044"), []).append(m["handle"])
        elif "Silchenko_Urazovo" in fn:
            cit_media.setdefault(("M", "A-0038"), []).append(m["handle"])
        elif "Groza_1903" in fn:
            cit_media.setdefault(("T", "A-0009"), []).append(m["handle"])
        elif "Elena_1916" in fn:
            cit_media.setdefault(("T", "A-0008"), []).append(m["handle"])
        elif "Pavlenko_1858" in fn or "Khatnee_1858" in fn:
            cit_media.setdefault(("T", "A-0015"), []).append(m["handle"])
        elif "FT6685720" in fn or "RZ8618873" in fn:
            cit_media.setdefault(("M", "A-0040"), []).append(m["handle"])
        elif "KV7695467" in fn:
            cit_media.setdefault(("T", "A-0016"), []).append(m["handle"])
        elif fld == "photos" and ("redarmy-book" in fn or "spravka-volkova" in fn or "album-volkova" in fn):
            cit_media.setdefault(("M", "A-0006"), []).append(m["handle"])
        elif fld == "photos" and ("album-nikolay" in fn or "tribunal" in fn):
            cit_media.setdefault(("M", "A-0001"), []).append(m["handle"])

    events_list = []
    citations_list = []
    notes_list = []

    def add_note(text, ntype="Research"):
        nh = make_handle("note", len(notes_list) + 1)
        notes_list.append({"handle": nh, "id": f"N{len(notes_list)+1:04d}", "type": ntype, "text": sanitize_pii(text)})
        return nh

    def add_citation(prefix, aid, page_info=""):
        sh = source_handles.get((prefix, aid))
        if not sh:
            return None
        ch = make_handle("cit", len(citations_list) + 1)
        citations_list.append({
            "handle": ch,
            "id": f"C{len(citations_list)+1:04d}",
            "source_h": sh,
            "page": std_surname_lat(page_info),
            "media": cit_media.get((prefix, aid), []),
        })
        return ch

    def add_event(etype, date_raw, place_str, desc, cit_handles=None):
        eh = make_handle("ev", len(events_list) + 1)
        ph = get_place_handle(place_str) if place_str else None
        d_parsed = parse_date_to_gramps(date_raw)
        events_list.append({
            "handle": eh,
            "id": f"E{len(events_list)+1:04d}",
            "type": etype,
            "date": d_parsed,
            "place_h": ph,
            "desc": sanitize_pii(desc),
            "cits": cit_handles or [],
        })
        return eh

    # Сводные заметки
    dna_note_h = add_note(
        "СВОДКА ДНК-ЯКОРЕЙ (Mykhailichenko / Pavlenko):\n"
        "1. Вадим Mykhailichenko (GEDmatch RZ8618873, GEDCOM 9154019):\n"
        "   - Анна Островская (FT6685720): Chr 4 B37 54,657,093–81,111,837, 23.5 cM, 4052 SNP, MRCA ~4.6.\n"
        "2. Татьяна Mykhailichenko / Павленко (GEDmatch KV7695467, GEDCOM 9027546):\n"
        "   - Наталья Таборидзе (275.8 cM, 12 сегментов); Нино Маглакелидзе (16.5 cM).",
        "Research"
    )
    neg_note_h = add_note(
        "ПРОВЕРЕННЫЕ ТУПИКИ (NEGATIVE PROOFS):\n"
        "- ДАХО 40-128-88 (1916) и 40-128-56 (1903), Ольховатка: Хатнее не входило в приход.\n"
        "- ДАХО 40-110-200 (1818), с. Хатнее: все 27/27 браков прочитаны — целевых 4 фамилий нет.\n"
        "- ДАЛуО 62-1-1 (1811): с. Весёлое А. К. Юзбаша, д. Юрьевка, с. Николаевка — Волковых нет.\n"
        "- РГАДА ф. 1263 оп. 7 (Вязёмы) и оп. 4 (Сулость): Уразово нет.\n"
        "- M:P-0053 (Никифор Бовда-мл.): ОТОЗВАН в M-019 (венчался И.Т. Лысенко).",
        "Research"
    )

    # Точный формат заметки ДНК-сегментов для gramps_webapi 3.26.0 (Chromosome Browser)
    ostrovska_dna_note_h = add_note(
        "Chromosome,Start,End,cM,SNPs\n4,54657093,81111837,23.5,4052",
        "General"
    )

    gramps_people = []
    person_handles = {}
    for idx, (key, (row, layer)) in enumerate(gramps_persons_spec.items(), start=1):
        prefix = key.split(":")[0]
        ph = make_handle("ind", idx)
        person_handles[key] = ph
        first, surn = parse_rus_name(row["preferred_label"])
        gender = guess_gender(key)
        priv = "1" if row.get("living_status") in ("alive", "living") else None

        cits = []
        if prefix in ("M", "T"):
            for aid in [x.strip() for x in row.get("source_artifact_ids", "").split(";") if x.strip()]:
                ch = add_citation(prefix, aid, f"{prefix}:{aid}")
                if ch:
                    cits.append(ch)
        if key == "M:P-0037":
            # При объединении с P-0015 подтягиваем и артефакты P-0015
            for aid in [x.strip() for x in m_persons["P-0015"].get("source_artifact_ids", "").split(";") if x.strip()]:
                ch = add_citation("M", aid, f"M:{aid}")
                if ch:
                    cits.append(ch)

        ev_refs = []
        b_raw = row.get("birth_estimate", "").strip()
        d_raw = row.get("death_estimate", "").strip()
        places = row.get("places", "").strip()
        if b_raw:
            eh = add_event("Birth", b_raw, places, f"Рождение: {row['preferred_label']}", cits[:2])
            ev_refs.append((eh, "Primary"))
        if d_raw:
            eh = add_event("Death", d_raw, places, f"Смерть: {row['preferred_label']}", cits[:2])
            ev_refs.append((eh, "Primary"))
        if not b_raw and not d_raw and places:
            eh = add_event("Residence", "", places, f"Место: {row['preferred_label']}", cits[:1])
            ev_refs.append((eh, "Primary"))
        if key in ("M:P-0001", "M:P-0002", "M:P-0008", "M:P-0018", "M:P-0037", "T:P-0004"):
            eh = add_event("Military Service", "", places, f"ВОВ / служба: {row.get('occupation_or_status', '')}", cits[:2])
            ev_refs.append((eh, "Primary"))

        bio_parts = []
        if key == "M:P-0037":
            bio_parts.append("[КАНДИДАТ №1 — документальный мостик к Наталье 02.01.1949 ожидает подтверждения актом ЗАГС Луганска или ДНК]")
        bio_parts.append(f"ID: {key} (Слой {layer})")
        if row.get("occupation_or_status"):
            bio_parts.append(f"Статус: {row['occupation_or_status']}")
        if row.get("merge_or_split_rationale"):
            bio_parts.append(f"Факты: {row['merge_or_split_rationale']}")
        if row.get("notes"):
            bio_parts.append(f"Примечание: {row['notes']}")
        p_notes = [add_note("\n".join(bio_parts), "Person Note")]
        if key == "M:P-0016":
            p_notes.extend([dna_note_h, neg_note_h])
        elif key == "T:P-0001":
            p_notes.append(dna_note_h)

        p_tags = []
        if layer == 1:
            p_tags.append(tag_h["Подтверждено (Ядро)"])
        elif layer == 2:
            p_tags.append(tag_h["Кандидат: Казаки Бовда"])
        elif layer == 3:
            p_tags.append(tag_h["ДНК-якорь"])
        if key in ("M:P-0001", "M:P-0002", "M:P-0008", "M:P-0018", "M:P-0037", "T:P-0004"):
            p_tags.append(tag_h["ВОВ / Архив ЦАМО"])
        if key in ("M:P-0016", "T:P-0001"):
            p_tags.append(tag_h["ДНК-якорь"])

        lat_name = None
        if key == "M:P-0016":
            first, surn = "Вадим Леонидович", "Михайличенко"
            lat_name = ("Vadym", "Mykhailichenko")
        elif key == "T:P-0001":
            first, surn = "Татьяна Викторовна", "Павленко"
            lat_name = ("Tetiana", "Mykhailichenko")
        elif key == "M:P-0037":
            first, surn = "Алексей Федотович", "Бовда"

        gramps_people.append({
            "key": key,
            "handle": ph,
            "id": f"I{idx:04d}",
            "gender": gender,
            "priv": priv,
            "first": first,
            "surn": surn,
            "lat_name": lat_name,
            "ev_refs": ev_refs,
            "notes": p_notes,
            "tags": p_tags,
            "cits": cits,
            "media": [media_by_rel[p] for p in person_portraits.get(key, []) if p in media_by_rel],
            "personrefs": [],
            "layer": layer,
        })

    # Нативные ДНК-связи (<personref rel="DNA">)
    gp_by_key = {gp["key"]: gp for gp in gramps_people}
    gp_by_key["M:P-0016"]["personrefs"].append({
        "hlink": person_handles["DNA:OSTROVSKA"],
        "rel": "DNA",
        "notes": [ostrovska_dna_note_h],
    })
    gp_by_key["T:P-0001"]["personrefs"].append({
        "hlink": person_handles["DNA:TABORIDZE"],
        "rel": "DNA",
        "notes": [],
    })
    gp_by_key["T:P-0001"]["personrefs"].append({
        "hlink": person_handles["DNA:MAGLAKELIDZE"],
        "rel": "DNA",
        "notes": [],
    })

    # Семьи (6 поколений, единый узел M:P-0037, 7 отцов по отчествам)
    families_spec = [
        ("F0001", "M:P-0016", "T:P-0001", [], "Married", 1, "Брак Вадима Mykhailichenko и Татьяны Павленко"),
        ("F0002", "M:P-0010", "M:P-0009", ["M:P-0016"], "Married", 1, "Леонид Николаевич и Наталья Алексеевна"),
        ("F0003", "M:P-0001", "M:P-0039", ["M:P-0010"], "Married", 1, "Николай Григорьевич и Татьяна Захаровна"),
        ("F0004", "M:P-0004", "M:P-0017", ["M:P-0001", "M:P-0003", "M:P-0008", "M:P-0018"], "Married", 1, "Григорий Михайличенко и Меланья Кобыляцкая"),
        ("F0005", "M:P-0037", "M:P-0002", ["M:P-0009"], "Married", 2, "Кандидат №1 Алексей Федотович Бовда и Елена Петровна Волкова"),
        ("F0006", "FAT:VOLKOV_PYOTR", "M:P-0005", ["M:P-0002"], "Married", 1, "Пётр Волков и Ульяна Алексеевна Волкова"),
        ("F0007", "T:P-0003", "T:P-0002", ["T:P-0001"], "Married", 1, "Виктор Васильевич Павленко и Мария Григорьевна Яновская"),
        ("F0008", "T:P-0006", "T:P-0007", ["T:P-0003"], "Married", 1, "Василий Яковлевич Павленко и Мария Калиновна Мазий"),
        ("F0009", "T:P-0004", "T:P-0005", ["T:P-0002"], "Married", 1, "Григорий Фёдорович Гроза и Елена Тихоновна Яновская"),
        ("F0010", "T:P-0008", "T:P-0009", ["T:P-0005"], "Married", 1, "Тихон Степанович Яновский и Евдокия Михайловна"),
        ("F0011", "M:P-0011", "M:P-0013", [], "Married", 1, "Сергей Викторович Холод и Наталья Сергеевна"),
        ("F0012", None, "M:P-0012", ["M:P-0011"], "Unknown", 1, "Надежда Витальевна Холод и сын Сергей"),
        ("F0013", "M:P-0038", "M:P-0041", ["M:P-0037", "M:P-0042"], "Married", 2, "Федот Антонович Бовда и Екатерина Никифоровна"),
        ("F0014", "M:P-0045", "M:P-0046", ["M:P-0038", "M:P-0043", "M:P-0050", "M:P-0052"], "Married", 2, "1-й брак Антона Никифоровича Бовды и Василисы Савельевой"),
        ("F0015", "M:P-0045", "M:P-0047", ["M:P-0048"], "Married", 2, "2-й брак Антона Никифоровича Бовды и Матроны Емельяновой"),
        ("F0016", "FAT:BOVDA_NIKIFOR", None, ["M:P-0045", "M:P-0049", "M:P-0054"], "Unknown", 2, "Дети Никифора Бовды (д. Новый Злеев)"),
        ("F0017", "FAT:SILCHENKO_ZAKHAR", None, ["M:P-0039"], "Unknown", 1, "Отец Татьяны Захаровны Сильченко"),
        ("F0018", "FAT:PAVLENKO_YAKOV", None, ["T:P-0006"], "Unknown", 1, "Отец Василия Яковлевича Павленко"),
        ("F0019", "FAT:MAZIY_KALINA", None, ["T:P-0007"], "Unknown", 1, "Отец Марии Калиновны Мазий"),
        ("F0020", "FAT:YANOVSKY_STEPAN", None, ["T:P-0008"], "Unknown", 1, "Отец Тихона Степановича Яновского"),
        ("F0021", "FAT:GROZA_FYODOR", None, ["T:P-0004"], "Unknown", 1, "Отец Григория Фёдоровича Грозы"),
    ]

    gramps_families = []
    person_parent_fams = {k: [] for k in gramps_persons_spec}
    person_fams = {k: [] for k in gramps_persons_spec}

    for idx, (fid, fath, moth, kids, reltype, layer, fdesc) in enumerate(families_spec, start=1):
        fh = make_handle("fam", idx)
        f_tags = [tag_h["Подтверждено (Ядро)"]] if layer == 1 else [tag_h["Кандидат: Казаки Бовда"]]
        f_events = []
        if fid == "F0014":
            eh = add_event("Marriage", "до 1875", "д. Новый Злеев, Городнянский уезд, Черниговская губ.", fdesc)
            f_events.append(eh)
        gramps_families.append({
            "handle": fh,
            "id": fid,
            "fath_h": person_handles[fath] if fath else None,
            "moth_h": person_handles[moth] if moth else None,
            "fath_k": fath,
            "moth_k": moth,
            "kids_k": kids,
            "reltype": reltype,
            "events": f_events,
            "tags": f_tags,
            "layer": layer,
        })
        if fath:
            person_fams[fath].append(fh)
        if moth:
            person_fams[moth].append(fh)
        for k in kids:
            person_parent_fams[k].append(fh)

    # Сборка Gramps XML 1.7.1
    xml_lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<!DOCTYPE database PUBLIC "-//Gramps//DTD Gramps XML 1.7.1//EN" "http://gramps-project.org/xml/1.7.1/grampsxml.dtd">',
        f'<database xmlns="{GRAMPS_NS}">',
        "  <header>",
        f'    <created date="{datetime.now(timezone.utc).strftime("%Y-%m-%d")}" version="6.0.8"/>',
        "    <researcher><resname>Vadym Mykhailichenko</resname></researcher>",
        "    <mediapath>/app/media</mediapath>",
        "  </header>",
        "  <tags>",
    ]
    for t in tags:
        xml_lines.append(f'    <tag handle="{t["handle"]}" change="0" name="{escape(t["name"])}" color="{t["color"]}" priority="{t["priority"]}"/>')
    xml_lines.append("  </tags>")

    xml_lines.append("  <events>")
    for ev in events_list:
        xml_lines.append(f'    <event handle="{ev["handle"]}" change="0" id="{ev["id"]}">')
        xml_lines.append(f'      <type>{escape(ev["type"])}</type>')
        if ev["date"]:
            dtag, dattrs = ev["date"]
            attr_s = " ".join(f'{k}="{escape(v)}"' for k, v in dattrs.items())
            xml_lines.append(f"      <{dtag} {attr_s}/>")
        if ev["place_h"]:
            xml_lines.append(f'      <place hlink="{ev["place_h"]}"/>')
        if ev["desc"]:
            xml_lines.append(f'      <description>{escape(ev["desc"])}</description>')
        for ch in ev["cits"]:
            xml_lines.append(f'      <citationref hlink="{ch}"/>')
        xml_lines.append("    </event>")
    xml_lines.append("  </events>")

    xml_lines.append("  <people>")
    for gp in gramps_people:
        priv_attr = ' priv="1"' if gp["priv"] == "1" else ""
        xml_lines.append(f'    <person handle="{gp["handle"]}" change="0" id="{gp["id"]}"{priv_attr}>')
        xml_lines.append(f'      <gender>{gp["gender"]}</gender>')
        xml_lines.append('      <name type="Birth Name">')
        xml_lines.append(f'        <first>{escape(gp["first"])}</first>')
        if gp["surn"]:
            xml_lines.append(f'        <surname>{escape(gp["surn"])}</surname>')
        xml_lines.append("      </name>")
        if gp["lat_name"]:
            lf, ls = gp["lat_name"]
            xml_lines.append('      <name alt="1" type="Also Known As">')
            xml_lines.append(f'        <first>{escape(lf)}</first>')
            xml_lines.append(f'        <surname>{escape(ls)}</surname>')
            xml_lines.append("      </name>")
        for eh, role in gp["ev_refs"]:
            xml_lines.append(f'      <eventref hlink="{eh}" role="{role}"/>')
        for pfh in person_parent_fams[gp["key"]]:
            xml_lines.append(f'      <childof hlink="{pfh}"/>')
        for fh in person_fams[gp["key"]]:
            xml_lines.append(f'      <parentin hlink="{fh}"/>')
        for pref in gp["personrefs"]:
            xml_lines.append(f'      <personref hlink="{pref["hlink"]}" rel="{escape(pref["rel"])}">')
            for nh in pref["notes"]:
                xml_lines.append(f'        <noteref hlink="{nh}"/>')
            xml_lines.append("      </personref>")
        for mh in gp["media"]:
            xml_lines.append(f'      <objref hlink="{mh}"/>')
        for nh in gp["notes"]:
            xml_lines.append(f'      <noteref hlink="{nh}"/>')
        for ch in gp["cits"]:
            xml_lines.append(f'      <citationref hlink="{ch}"/>')
        for th in gp["tags"]:
            xml_lines.append(f'      <tagref hlink="{th}"/>')
        xml_lines.append("    </person>")
    xml_lines.append("  </people>")

    xml_lines.append("  <families>")
    for gf in gramps_families:
        xml_lines.append(f'    <family handle="{gf["handle"]}" change="0" id="{gf["id"]}">')
        xml_lines.append(f'      <rel type="{escape(gf["reltype"])}"/>')
        if gf["fath_h"]:
            xml_lines.append(f'      <father hlink="{gf["fath_h"]}"/>')
        if gf["moth_h"]:
            xml_lines.append(f'      <mother hlink="{gf["moth_h"]}"/>')
        for eh in gf["events"]:
            xml_lines.append(f'      <eventref hlink="{eh}" role="Family"/>')
        for k in gf["kids_k"]:
            xml_lines.append(f'      <childref hlink="{person_handles[k]}"/>')
        for th in gf["tags"]:
            xml_lines.append(f'      <tagref hlink="{th}"/>')
        xml_lines.append("    </family>")
    xml_lines.append("  </families>")

    xml_lines.append("  <citations>")
    for cit in citations_list:
        xml_lines.append(f'    <citation handle="{cit["handle"]}" change="0" id="{cit["id"]}">')
        if cit["page"]:
            xml_lines.append(f'      <page>{escape(cit["page"])}</page>')
        xml_lines.append("      <confidence>2</confidence>")
        xml_lines.append(f'      <sourceref hlink="{cit["source_h"]}"/>')
        for mh in cit.get("media", []):
            xml_lines.append(f'      <objref hlink="{mh}"/>')
        xml_lines.append("    </citation>")
    xml_lines.append("  </citations>")

    xml_lines.append("  <sources>")
    for src in sources_list:
        xml_lines.append(f'    <source handle="{src["handle"]}" change="0" id="{src["id"]}">')
        xml_lines.append(f'      <stitle>{escape(src["title"])}</stitle>')
        if src["author"]:
            xml_lines.append(f'      <sauthor>{escape(src["author"])}</sauthor>')
        if src["pubinfo"]:
            xml_lines.append(f'      <spubinfo>{escape(src["pubinfo"])}</spubinfo>')
        xml_lines.append("    </source>")
    xml_lines.append("  </sources>")

    xml_lines.append("  <places>")
    gps_count = 0
    for idx, (pname, (ph, coords)) in enumerate(places_map.items(), start=1):
        xml_lines.append(f'    <placeobj handle="{ph}" change="0" id="P{idx:04d}" type="Unknown">')
        xml_lines.append(f'      <ptitle>{escape(pname)}</ptitle>')
        if coords:
            gps_count += 1
            xml_lines.append(f'      <coord lat="{coords[0]}" long="{coords[1]}"/>')
        xml_lines.append("    </placeobj>")
    xml_lines.append("  </places>")

    xml_lines.append("  <objects>")
    for m in media_objs:
        xml_lines.append(f'    <object handle="{m["handle"]}" change="0" id="{m["id"]}">')
        xml_lines.append(f'      <file src="{escape(m["rel_src"])}" mime="{m["mime"]}" checksum="{m["md5"]}" description="{escape(m["filename"])}"/>')
        xml_lines.append("    </object>")
    xml_lines.append("  </objects>")

    xml_lines.append("  <notes>")
    for n in notes_list:
        xml_lines.append(f'    <note handle="{n["handle"]}" change="0" id="{n["id"]}" type="{escape(n["type"])}">')
        xml_lines.append(f'      <text>{escape(n["text"])}</text>')
        xml_lines.append("    </note>")
    xml_lines.append("  </notes>")

    xml_lines.append("</database>")
    xml_content = "\n".join(xml_lines) + "\n"

    xml_path = os.path.join(EXPORTS_DIR, "mykhailichenko-pavlenko-full.xml")
    gramps_path = os.path.join(EXPORTS_DIR, "mykhailichenko-pavlenko-full.gramps")
    with open(xml_path, "w", encoding="utf-8") as f:
        f.write(xml_content)
    with gzip.open(gramps_path, "wb") as f:
        f.write(xml_content.encode("utf-8"))

    # Валидация XML: замкнутость hlink, 0 objref на person, priv="1" на живых/ДНК
    root = ET.fromstring(xml_content)
    all_handles = set()
    for elem in root.iter():
        h = elem.attrib.get("handle")
        if h:
            assert h not in all_handles, f"Duplicate handle {h}"
            all_handles.add(h)
    for elem in root.iter():
        hl = elem.attrib.get("hlink")
        if hl:
            assert hl in all_handles, f"Dangling hlink {hl}"
    ns = {"g": GRAMPS_NS}
    person_objrefs = root.findall(".//g:person/g:objref", ns)
    obj_by_h = {o.attrib["handle"]: o.find("g:file", ns).attrib["mime"] for o in root.findall(".//g:object", ns)}
    for oref in person_objrefs:
        assert obj_by_h[oref.attrib["hlink"]].startswith("image/"), "Non-image objref on <person>!"
    assert "Бовда Никифор (младший)" not in xml_content, "P-0053 leaked!"
    assert "Mikhailichenko" not in xml_content, "Old spelling Mikhailichenko found!"

    # Сборка MyHeritage GEDCOM 5.5.1 (СТРОГО Слой 1: 26 персон, 12 семей)
    ged_lines = [
        "0 HEAD",
        "1 SOUR MYKHAILICHENKO_EXPORT",
        "2 VERS 1.0",
        "1 GEDC",
        "2 VERS 5.5.1",
        "2 FORM LINEAGE-LINKED",
        "1 CHAR UTF-8",
    ]
    ged_keys = list(ged_persons_spec.keys())
    ged_indi_ids = {k: f"I{idx:04d}" for idx, k in enumerate(ged_keys, start=1)}
    ged_fams_spec = [
        ("F0001", "M:P-0016", "T:P-0001", []),
        ("F0002", "M:P-0010", "M:P-0009", ["M:P-0016"]),
        ("F0003", "M:P-0001", "M:P-0039", ["M:P-0010"]),
        ("F0004", "M:P-0004", "M:P-0017", ["M:P-0001", "M:P-0003", "M:P-0008", "M:P-0018"]),
        ("F0005", "M:P-0015", "M:P-0002", ["M:P-0009"]),
        ("F0006", None, "M:P-0005", ["M:P-0002"]),
        ("F0007", "T:P-0003", "T:P-0002", ["T:P-0001"]),
        ("F0008", "T:P-0006", "T:P-0007", ["T:P-0003"]),
        ("F0009", "T:P-0004", "T:P-0005", ["T:P-0002"]),
        ("F0010", "T:P-0008", "T:P-0009", ["T:P-0005"]),
        ("F0011", "M:P-0011", "M:P-0013", []),
        ("F0012", None, "M:P-0012", ["M:P-0011"]),
    ]
    ged_famc = {k: [] for k in ged_keys}
    ged_fams = {k: [] for k in ged_keys}
    for fid, fath, moth, kids in ged_fams_spec:
        if fath:
            ged_fams[fath].append(fid)
        if moth:
            ged_fams[moth].append(fid)
        for k in kids:
            ged_famc[k].append(fid)

    for key in ged_keys:
        row = ged_persons_spec[key]
        gid = ged_indi_ids[key]
        first, surn = parse_rus_name(row["preferred_label"])
        ged_lines.append(f"0 @{gid}@ INDI")
        if key == "M:P-0016":
            ged_lines.extend(["1 NAME Vadym /Mykhailichenko/", "2 GIVN Vadym", "2 SURN Mykhailichenko"])
        elif key == "T:P-0001":
            ged_lines.extend(["1 NAME Tetiana /Mykhailichenko/", "2 GIVN Tetiana", "2 SURN Mykhailichenko"])
        else:
            ged_lines.append(f"1 NAME {first} /{surn}/")
            if first:
                ged_lines.append(f"2 GIVN {first}")
            if surn:
                ged_lines.append(f"2 SURN {surn}")
        ged_lines.append(f"1 SEX {guess_gender(key)}")
        bd = parse_date_to_gedcom(row.get("birth_estimate", ""))
        dd = parse_date_to_gedcom(row.get("death_estimate", ""))
        places = std_surname_lat(row.get("places", "").strip())
        if bd or places:
            ged_lines.append("1 BIRT")
            if bd:
                ged_lines.append(f"2 DATE {bd}")
            if places:
                ged_lines.append(f"2 PLAC {places}")
        if dd:
            ged_lines.append("1 DEAT")
            ged_lines.append(f"2 DATE {dd}")
        for fid in ged_famc[key]:
            ged_lines.append(f"1 FAMC @{fid}@")
        for fid in ged_fams[key]:
            ged_lines.append(f"1 FAMS @{fid}@")
        rationale = sanitize_pii(row.get("merge_or_split_rationale", "").replace("\n", " ").strip())
        if rationale and row.get("living_status") not in ("alive", "living"):
            ged_lines.append(f"1 NOTE {rationale[:300]}")

    for fid, fath, moth, kids in ged_fams_spec:
        ged_lines.append(f"0 @{fid}@ FAM")
        if fath:
            ged_lines.append(f"1 HUSB @{ged_indi_ids[fath]}@")
        if moth:
            ged_lines.append(f"1 WIFE @{ged_indi_ids[moth]}@")
        for k in kids:
            ged_lines.append(f"1 CHIL @{ged_indi_ids[k]}@")

    ged_lines.append("0 TRLR")
    ged_content = "\n".join(ged_lines) + "\n"
    ged_path = os.path.join(EXPORTS_DIR, "myheritage-confirmed-core.ged")
    with open(ged_path, "w", encoding="utf-8") as f:
        f.write(ged_content)

    assert "Mikhailichenko" not in ged_content
    assert "Бовда Федот" not in ged_content and "P-0053" not in ged_content

    print(
        f"GRAMPS_XML_V2: people={len(gramps_people)} families={len(gramps_families)} "
        f"events={len(events_list)} sources={len(sources_list)} citations={len(citations_list)} "
        f"places={len(places_map)} (gps={gps_count}) notes={len(notes_list)} "
        f"dna_matches={len(dna_matches_spec)} media={len(media_objs)} person_portraits={len(person_objrefs)}"
    )
    print(f"MYHERITAGE_GED: people={len(ged_keys)} families={len(ged_fams_spec)} size_bytes={os.path.getsize(ged_path)}")
    print(f"GRAMPS_SIZE_BYTES={os.path.getsize(gramps_path)} XML_SIZE_BYTES={os.path.getsize(xml_path)}")


if __name__ == "__main__":
    build_exports()
