#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
project/ops/validate_registers.py

Валидатор целостности генеалогических CSV-реестров проекта:
1. Корректность CSV-парсинга, одинаковое число колонок во всех строках.
2. Отсутствие пустых и дублирующихся первичных ключей.
3. Ссылочная целостность (FK):
   - person_a_id и person_b_id в relationship-register.csv -> person-register.csv
   - subject_person_ids в claims-register.csv -> person-register.csv
   - artifact_ids в claims-register.csv -> artifact-register.csv
   - target_person_ids в search-log.csv -> person-register.csv
   - artifact_ids в search-log.csv -> artifact-register.csv
4. Проверка белого списка допустимых пропусков ID:
   - tetiana-maternal-grandfather / claims: C-0003
"""

import os
import sys
import csv
import re

CASES = [
    "mikhailichenko-volkova-ww2",
    "tetiana-maternal-grandfather",
]

ALLOWED_GAPS = {
    ("tetiana-maternal-grandfather", "claims-register.csv"): {"C-0003"},
}

REGISTER_FILES = [
    "person-register.csv",
    "relationship-register.csv",
    "artifact-register.csv",
    "claims-register.csv",
    "search-log.csv",
]


def validate_case(case_dir, case_name):
    errors = []
    data = {}

    # 1. Загрузка и базовый синтаксический анализ CSV
    for reg_file in REGISTER_FILES:
        path = os.path.join(case_dir, reg_file)
        if not os.path.exists(path):
            errors.append(f"[{case_name}] Файл отсутствует: {reg_file}")
            continue

        try:
            with open(path, "r", encoding="utf-8") as f:
                reader = list(csv.reader(f))
        except Exception as e:
            errors.append(f"[{case_name}] Ошибка чтения {reg_file}: {e}")
            continue

        if not reader:
            errors.append(f"[{case_name}] Файл пуст: {reg_file}")
            continue

        header = reader[0]
        col_count = len(header)
        rows = reader[1:]
        data[reg_file] = {"header": header, "rows": rows, "col_count": col_count}

        # Проверка одинакового числа колонок в строках
        for idx, row in enumerate(rows, start=2):
            if len(row) != col_count:
                errors.append(
                    f"[{case_name}:{reg_file}] Строка {idx}: не совпадает число колонок "
                    f"({len(row)} вместо {col_count})"
                )

        # Проверка первичного ключа (колонка 0)
        seen_ids = set()
        parsed_ids = []
        for idx, row in enumerate(rows, start=2):
            if not row:
                errors.append(f"[{case_name}:{reg_file}] Пустая строка {idx}")
                continue
            pk = row[0].strip()
            if not pk:
                errors.append(f"[{case_name}:{reg_file}] Строка {idx}: пустой первичный ключ")
                continue
            if pk in seen_ids:
                errors.append(f"[{case_name}:{reg_file}] Дубликат ID '{pk}' в строке {idx}")
            seen_ids.add(pk)
            parsed_ids.append(pk)

        # Проверка непрерывности ID с учетом белого списка
        prefix_match = re.match(r"^([A-Z]+)-(\d+)$", parsed_ids[0]) if parsed_ids else None
        if prefix_match:
            prefix = prefix_match.group(1)
            expected_num = 1
            allowed_for_reg = ALLOWED_GAPS.get((case_name, reg_file), set())
            for pk in parsed_ids:
                m = re.match(r"^([A-Z]+)-(\d+)$", pk)
                if not m or m.group(1) != prefix:
                    errors.append(f"[{case_name}:{reg_file}] Нестандартный формат ID: '{pk}'")
                    continue
                num = int(m.group(2))
                while expected_num < num:
                    missing_id = f"{prefix}-{expected_num:04d}"
                    if missing_id not in allowed_for_reg:
                        errors.append(
                            f"[{case_name}:{reg_file}] Недопустимый пропуск ID: '{missing_id}' "
                            f"(перед '{pk}')"
                        )
                    expected_num += 1
                expected_num = num + 1

    # Если базовые файлы не загружены, выходим
    if len(data) != len(REGISTER_FILES):
        return errors

    person_ids = {r[0].strip() for r in data["person-register.csv"]["rows"] if r}
    artifact_ids = {r[0].strip() for r in data["artifact-register.csv"]["rows"] if r}

    # 2. Ссылочная целостность relationship-register.csv
    # ['relationship_id', 'person_a_id', 'relationship_type', 'person_b_id', ...]
    for idx, row in enumerate(data["relationship-register.csv"]["rows"], start=2):
        if len(row) < 4:
            continue
        rel_id = row[0].strip()
        pa = row[1].strip()
        pb = row[3].strip()
        if pa and pa not in person_ids:
            errors.append(
                f"[{case_name}:relationship] {rel_id} (стр. {idx}): person_a_id '{pa}' "
                "не найден в person-register"
            )
        if pb and pb not in person_ids:
            errors.append(
                f"[{case_name}:relationship] {rel_id} (стр. {idx}): person_b_id '{pb}' "
                "не найден в person-register"
            )

    # 3. Ссылочная целостность claims-register.csv
    # ['claim_id', 'claim_text', 'subject_person_ids', 'claim_type', 'artifact_ids', ...]
    for idx, row in enumerate(data["claims-register.csv"]["rows"], start=2):
        if len(row) < 5:
            continue
        claim_id = row[0].strip()
        sub_persons = [p.strip() for p in row[2].split(";") if p.strip()]
        arts = [a.strip() for a in row[4].split(";") if a.strip()]
        for p in sub_persons:
            if p not in person_ids:
                errors.append(
                    f"[{case_name}:claims] {claim_id} (стр. {idx}): subject person '{p}' "
                    "не найден в person-register"
                )
        for a in arts:
            if a not in artifact_ids:
                errors.append(
                    f"[{case_name}:claims] {claim_id} (стр. {idx}): artifact '{a}' "
                    "не найден в artifact-register"
                )

    # 4. Ссылочная целостность search-log.csv
    # ['search_id', 'timestamp', 'target_person_ids', 'research_goal', 'query', ..., 'artifact_ids', ...]
    for idx, row in enumerate(data["search-log.csv"]["rows"], start=2):
        if len(row) < 10:
            continue
        s_id = row[0].strip()
        targets = [p.strip() for p in row[2].split(";") if p.strip()]
        arts = [a.strip() for a in row[9].split(";") if a.strip()]
        for p in targets:
            if p not in person_ids:
                errors.append(
                    f"[{case_name}:search-log] {s_id} (стр. {idx}): target person '{p}' "
                    "не найден в person-register"
                )
        for a in arts:
            if a not in artifact_ids:
                errors.append(
                    f"[{case_name}:search-log] {s_id} (стр. {idx}): artifact '{a}' "
                    "не найден в artifact-register"
                )

    return errors


def main():
    workspace_root = os.path.abspath(
        os.path.join(os.path.dirname(__file__), "..", "..")
    )
    cases_dir = os.path.join(workspace_root, "project", "cases")

    all_errors = []
    print("=== ВАЛИДАЦИЯ ГЕНЕАЛОГИЧЕСКИХ CSV-РЕЕСТРОВ ===")
    print(f"Корень репозитория: {workspace_root}")

    for case in CASES:
        case_path = os.path.join(cases_dir, case)
        print(f"\nПроверка кейса: {case}...")
        errors = validate_case(case_path, case)
        if errors:
            print(f"  ОБНАРУЖЕНЫ ОШИБКИ ({len(errors)}):")
            for err in errors:
                print(f"    - {err}")
            all_errors.extend(errors)
        else:
            print("  [OK] Все реестры валидны (структура, уникальность, FK, white-listed gaps).")

    print("\n" + "=" * 50)
    if all_errors:
        print(f"ИТОГ ВАЛИДАЦИИ: FAIL (всего ошибок: {len(all_errors)})")
        sys.exit(1)
    else:
        print("ИТОГ ВАЛИДАЦИИ: OK (все проверки пройдены успешно)")
        sys.exit(0)


if __name__ == "__main__":
    main()
