# -*- coding: utf-8 -*-
"""Patch build_registers.py: TsAMO channel verdict (13.11.2026).
C-0010 next_action: genealogical requests are not fulfilled by
correspondence; only the reading room (Podolsk)."""
p = "build_registers.py"
s = open(p, encoding="utf-8").read()
old = '   "Только оригинал дела в ЦАМО."],\n  ["C-0011",'
new = ('   "Только оригинал дела в ЦАМО (читальный зал, Подольск); '
       'генеалогические запросы по переписке архив не исполняет — '
       'проверено 13.11.2026 (S-0009)."],\n  ["C-0011",')
assert s.count(old) == 1, f"count {s.count(old)}"
open(p, "w", encoding="utf-8").write(s.replace(old, new))
print("patched OK")
