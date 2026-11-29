#!/usr/bin/env python3
"""
Скрипт генерации GEDCOM 5.5.1 для загрузки на GEDmatch.
Экспортирует ТОЛЬКО подтверждённые (confirmed / resolved) и гарантированно умершие (deceased) персоны,
плюс анонимный корень "Living" (для привязки к киту на GEDmatch).
Ни одного живого человека и ни одной гипотезы / кандидата!
"""
import csv
import os
import sys
from datetime import datetime

WORKSPACE_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))

def parse_name(preferred_label):
    cleaned = preferred_label.split("(")[0].strip()
    parts = cleaned.split()
    if not parts:
        return "", ""
    if len(parts) == 1:
        return parts[0], ""
    if len(parts) == 2:
        if parts[0] in ["Бовда", "Кобыляцкая", "Волкова", "Сильченко"]:
            return parts[1], parts[0]
        else:
            return parts[0], parts[1]
    if len(parts) == 3:
        if parts[0] in ["Гроза", "Михайличенко", "Павленко", "Яновский", "Яновская", "Мазий", "Волков", "Волкова", "Сильченко"]:
            return f"{parts[1]} {parts[2]}", parts[0]
        else:
            return f"{parts[0]} {parts[1]}", parts[2]
    return " ".join(parts[:-1]), parts[-1]

def format_date(d_str):
    if not d_str:
        return ""
    d_str = d_str.strip().replace("__.", "")
    parts = d_str.split("-")
    if len(parts) == 3:
        try:
            dt = datetime.strptime(d_str, "%Y-%m-%d")
            return dt.strftime("%d %b %Y").upper()
        except:
            pass
    parts_dot = d_str.split(".")
    if len(parts_dot) == 3:
        try:
            dt = datetime.strptime(d_str, "%d.%m.%Y")
            return dt.strftime("%d %b %Y").upper()
        except:
            pass
    if len(d_str) == 4 and d_str.isdigit():
        return d_str
    return d_str

def build_vadim_gedcom():
    case = "mikhailichenko-volkova-ww2"
    p_path = os.path.join(WORKSPACE_ROOT, "project", "cases", case, "person-register.csv")
    
    with open(p_path, encoding="utf-8") as f:
        p_rows = {r["person_id"]: r for r in csv.DictReader(f)}

    # Для Вадима (RZ8618873):
    # Корень: Living /Mikhailichenko/ (I0000)
    # Родители:
    # Отец: P-0010 Леонид Николаевич Михайличенко (1948–2009, deceased, confirmed)
    # Мать: P-0009 Наталья Алексеевна Бовда (1949–2002, deceased, confirmed)
    # Линия отца (дедушка и бабушка):
    # Дедушка: P-0001 Николай Григорьевич Михайличенко (1915–1980, deceased, confirmed)
    # Бабушка: P-0039 Татьяна Захаровна Сильченко (1915 г.р., deceased, confirmed)
    # Прадедушка: P-0004 Григорий Михайличенко (deceased, confirmed, род. до 1885)
    # Прабабушка: P-0017 Меланья Кобыляцкая (deceased, confirmed, род. конец XIX в.)
    # Братья дедушки:
    # Брат: P-0003 Тимофей Григорьевич Михайличенко (1905–1957, deceased, confirmed)
    # Брат: P-0008 Пётр Григорьевич Михайличенко (1912–1943, deceased, confirmed)
    # Брат: P-0018 Фёдор Григорьевич Михайличенко (род. 1910, deceased, confirmed)
    # Линия матери (бабушка и прабабушка):
    # Бабушка: P-0002 Елена Петровна Волкова (род. 1926, deceased [похоронена на кладбище с. Весёленькое], confirmed)
    # Прабабушка: P-0005 Ульяна Алексеевна Волкова (род. ок. 1890-1906, deceased, confirmed)
    # Итого подтвержденных умерших: 11 персон (+ 1 живой корень = 12)
    
    included_ids = [
        "P-0010", "P-0009", 
        "P-0001", "P-0039", "P-0004", "P-0017", "P-0003", "P-0008", "P-0018",
        "P-0002", "P-0005"
    ]
    
    lines = []
    lines.append("0 HEAD")
    lines.append("1 SOUR MEMPALACE")
    lines.append("2 VERS 1.0")
    lines.append("1 GEDC")
    lines.append("2 VERS 5.5.1")
    lines.append("2 FORM LINEAGE-LINKED")
    lines.append("1 CHAR UTF-8")
    
    # Individual: Root Living
    lines.append("0 @I0000@ INDI")
    lines.append("1 NAME Living /Mikhailichenko/")
    lines.append("1 SEX M")
    lines.append("1 FAMC @F0001@")
    lines.append("1 NOTE GEDmatch kit RZ8618873 root person (private)")

    for pid in included_ids:
        p = p_rows[pid]
        givn, surn = parse_name(p["preferred_label"])
        lines.append(f"0 @{pid.replace('-', '')}@ INDI")
        lines.append(f"1 NAME {givn} /{surn}/")
        if givn:
            lines.append(f"2 GIVN {givn}")
        if surn:
            lines.append(f"2 SURN {surn}")
        
        sex = "M"
        if pid in ["P-0009", "P-0017", "P-0002", "P-0005", "P-0039"]:
            sex = "F"
        lines.append(f"1 SEX {sex}")
        
        b_date = format_date(p["birth_estimate"])
        if b_date or p["places"]:
            lines.append("1 BIRT")
            if b_date:
                lines.append(f"2 DATE {b_date}")
            if p["places"]:
                lines.append(f"2 PLAC {p['places'].split(';')[0].strip()}")
                
        d_date = format_date(p["death_estimate"])
        lines.append("1 DEAT")
        if d_date:
            lines.append(f"2 DATE {d_date}")
            
        if pid == "P-0010":
            lines.append("1 FAMC @F0002@")
            lines.append("1 FAMS @F0001@")
        elif pid == "P-0009":
            lines.append("1 FAMC @F0004@")
            lines.append("1 FAMS @F0001@")
        elif pid == "P-0001":
            lines.append("1 FAMC @F0003@")
            lines.append("1 FAMS @F0002@")
        elif pid == "P-0039":
            lines.append("1 FAMS @F0002@")
        elif pid in ["P-0003", "P-0008", "P-0018"]:
            lines.append("1 FAMC @F0003@")
        elif pid == "P-0004":
            lines.append("1 FAMS @F0003@")
        elif pid == "P-0017":
            lines.append("1 FAMS @F0003@")
        elif pid == "P-0002":
            lines.append("1 FAMC @F0005@")
            lines.append("1 FAMS @F0004@")
        elif pid == "P-0005":
            lines.append("1 FAMS @F0005@")
            
        lines.append(f"1 NOTE Register ID: {pid}; Status: {p['candidate_status']}")

    # Families
    # F0001: Parents of Root (Leonid P-0010 + Natalia P-0009)
    lines.append("0 @F0001@ FAM")
    lines.append("1 HUSB @P0010@")
    lines.append("1 WIFE @P0009@")
    lines.append("1 CHIL @I0000@")

    # F0002: Parents of Leonid (Nikolay P-0001 + Tatiana Silchenko P-0039)
    lines.append("0 @F0002@ FAM")
    lines.append("1 HUSB @P0001@")
    lines.append("1 WIFE @P0039@")
    lines.append("1 CHIL @P0010@")

    # F0003: Parents of Nikolay (Grigory P-0004 + Melanya Kobylyatskaya P-0017)
    lines.append("0 @F0003@ FAM")
    lines.append("1 HUSB @P0004@")
    lines.append("1 WIFE @P0017@")
    lines.append("1 CHIL @P0001@")
    lines.append("1 CHIL @P0003@")
    lines.append("1 CHIL @P0008@")
    lines.append("1 CHIL @P0018@")

    # F0004: Mother of Natalia (Elena Volkova P-0002 + Father not confirmed)
    lines.append("0 @F0004@ FAM")
    lines.append("1 WIFE @P0002@")
    lines.append("1 CHIL @P0009@")

    # F0005: Mother of Elena (Ulyana Volkova P-0005)
    lines.append("0 @F0005@ FAM")
    lines.append("1 WIFE @P0005@")
    lines.append("1 CHIL @P0002@")

    lines.append("0 TRLR")
    return "\n".join(lines), included_ids

def build_tetiana_gedcom():
    case = "tetiana-maternal-grandfather"
    p_path = os.path.join(WORKSPACE_ROOT, "project", "cases", case, "person-register.csv")
    
    with open(p_path, encoding="utf-8") as f:
        p_rows = {r["person_id"]: r for r in csv.DictReader(f)}

    # Для Татьяны (KV7695467):
    # Корень: Living /Pavlenko/
    # Отец: P-0003 Виктор Васильевич Павленко (1939–2014, deceased, resolved)
    # Мать: P-0002 Мария Григорьевна Павленко (Яновская) (1942–2019, deceased, resolved)
    # Дедушка по отцу: P-0006 Василий Яковлевич Павленко (deceased, resolved)
    # Бабушка по отцу: P-0007 Мария Калиновна Мазий (deceased, resolved)
    # Дедушка по матери: P-0004 Григорий Федорович Гроза (1903–1943, deceased, resolved)
    # Бабушка по матери: P-0005 Елена Тихоновна Яновская (1916–1987, deceased, resolved)
    # Прадедушка: P-0008 Тихон Степанович Яновский (deceased, resolved)
    # Прабабушка: P-0009 Евдокия Михайловна Яновская (deceased, resolved)
    
    included_ids = ["P-0003", "P-0002", "P-0006", "P-0007", "P-0004", "P-0005", "P-0008", "P-0009"]
    
    lines = []
    lines.append("0 HEAD")
    lines.append("1 SOUR MEMPALACE")
    lines.append("2 VERS 1.0")
    lines.append("1 GEDC")
    lines.append("2 VERS 5.5.1")
    lines.append("2 FORM LINEAGE-LINKED")
    lines.append("1 CHAR UTF-8")
    
    lines.append("0 @I0000@ INDI")
    lines.append("1 NAME Living /Pavlenko/")
    lines.append("1 SEX F")
    lines.append("1 FAMC @F0001@")
    lines.append("1 NOTE GEDmatch kit KV7695467 root person (private)")

    for pid in included_ids:
        p = p_rows[pid]
        givn, surn = parse_name(p["preferred_label"])
        lines.append(f"0 @{pid.replace('-', '')}@ INDI")
        lines.append(f"1 NAME {givn} /{surn}/")
        if givn:
            lines.append(f"2 GIVN {givn}")
        if surn:
            lines.append(f"2 SURN {surn}")
            
        sex = "M"
        if pid in ["P-0002", "P-0007", "P-0005", "P-0009"]:
            sex = "F"
        lines.append(f"1 SEX {sex}")
        
        b_date = format_date(p["birth_estimate"])
        if b_date or p["places"]:
            lines.append("1 BIRT")
            if b_date:
                lines.append(f"2 DATE {b_date}")
            if p["places"]:
                lines.append(f"2 PLAC {p['places'].split(';')[0].strip()}")
                
        d_date = format_date(p["death_estimate"])
        lines.append("1 DEAT")
        if d_date:
            lines.append(f"2 DATE {d_date}")
            
        if pid == "P-0003":
            lines.append("1 FAMC @F0002@")
            lines.append("1 FAMS @F0001@")
        elif pid == "P-0002":
            lines.append("1 FAMC @F0003@")
            lines.append("1 FAMS @F0001@")
        elif pid == "P-0006":
            lines.append("1 FAMS @F0002@")
        elif pid == "P-0007":
            lines.append("1 FAMS @F0002@")
        elif pid == "P-0004":
            lines.append("1 FAMS @F0003@")
        elif pid == "P-0005":
            lines.append("1 FAMC @F0004@")
            lines.append("1 FAMS @F0003@")
        elif pid == "P-0008":
            lines.append("1 FAMS @F0004@")
        elif pid == "P-0009":
            lines.append("1 FAMS @F0004@")
            
        lines.append(f"1 NOTE Register ID: {pid}; Status: {p['candidate_status']}")

    lines.append("0 @F0001@ FAM")
    lines.append("1 HUSB @P0003@")
    lines.append("1 WIFE @P0002@")
    lines.append("1 CHIL @I0000@")

    lines.append("0 @F0002@ FAM")
    lines.append("1 HUSB @P0006@")
    lines.append("1 WIFE @P0007@")
    lines.append("1 CHIL @P0003@")

    lines.append("0 @F0003@ FAM")
    lines.append("1 HUSB @P0004@")
    lines.append("1 WIFE @P0005@")
    lines.append("1 CHIL @P0002@")

    lines.append("0 @F0004@ FAM")
    lines.append("1 HUSB @P0008@")
    lines.append("1 WIFE @P0009@")
    lines.append("1 CHIL @P0005@")

    lines.append("0 TRLR")
    return "\n".join(lines), included_ids

if __name__ == "__main__":
    out_dir = os.path.join(WORKSPACE_ROOT, "project", "ops", "exports")
    os.makedirs(out_dir, exist_ok=True)
    
    vadim_ged, vadim_ids = build_vadim_gedcom()
    vadim_file = os.path.join(out_dir, "vadim_ancestors_public.ged")
    with open(vadim_file, "w", encoding="utf-8") as f:
        f.write(vadim_ged)
    print(f"Exported {len(vadim_ids)+1} persons to {vadim_file}")

    tetiana_ged, tetiana_ids = build_tetiana_gedcom()
    tetiana_file = os.path.join(out_dir, "tetiana_ancestors_public.ged")
    with open(tetiana_file, "w", encoding="utf-8") as f:
        f.write(tetiana_ged)
    print(f"Exported {len(tetiana_ids)+1} persons to {tetiana_file}")
