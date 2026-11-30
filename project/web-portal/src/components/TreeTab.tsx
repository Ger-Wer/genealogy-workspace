import { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, Maximize2, Minus, Plus } from 'lucide-react';
import type { FamilyData, Person } from '../types';
import type { TreeFilter } from './OverviewTab';

interface TreeTabProps {
  data: FamilyData;
  filter: TreeFilter;
  onChangeFilter: (f: TreeFilter) => void;
  selectedPersonId: string | null;
  onSelectPerson: (person: Person) => void;
}

interface PositionedNode {
  person: Person;
  x: number;
  y: number;
}

interface MarriageLine {
  id: string;
  x1: number;
  x2: number;
  y: number;
  isCandidate: boolean;
}

interface OrthoEdge {
  id: string;
  d: string;
  isCandidate: boolean;
  label?: string;
  labelX?: number;
  labelY?: number;
}

const CARD_W = 204;
const CARD_H = 96;
const SPOUSE_GAP = 16;
const UNIT_GAP = 26;
const GROUP_GAP = 56;
const ROW_GAP = 168;

/**
 * Строгий этаж поколения (Gen 0 внизу -> Gen 5 наверху).
 */
const GEN_OF: Record<string, number> = {
  // Gen 0 (корень)
  'M:P-0016': 0,
  'T:P-0001': 0,

  // Gen 1 (родители + боковая Холод слева)
  'M:P-0011': 1,
  'M:P-0013': 1,
  'M:P-0010': 1,
  'M:P-0009': 1,
  'T:P-0003': 1,
  'T:P-0002': 1,

  // Gen 2 (бабушки и дедушки)
  'M:P-0012': 2,
  'M:P-0003': 2,
  'M:P-0008': 2,
  'M:P-0018': 2,
  'M:P-0001': 2,
  'M:P-0039': 2,
  'M:P-0002': 2,
  'M:P-0037': 2,
  'M:P-0042': 2,
  'T:P-0004': 2,
  'T:P-0005': 2,
  'T:P-0006': 2,
  'T:P-0007': 2,
  'T:P-0012': 2,

  // Gen 3 (прадеды и прабабки)
  'M:P-0004': 3,
  'M:P-0017': 3,
  'FAT:SILCHENKO_ZAKHAR': 3,
  'FAT:VOLKOV_PYOTR': 3,
  'M:P-0005': 3,
  'M:P-0038': 3,
  'M:P-0041': 3,
  'M:P-0055': 3,
  'M:P-0052': 3,
  'M:P-0056': 3,
  'M:P-0043': 3,
  'M:P-0050': 3,
  'M:P-0048': 3,
  'M:P-0051': 3,
  'M:P-0044': 3,
  'FAT:GROZA_FYODOR': 3,
  'T:P-0008': 3,
  'T:P-0009': 3,
  'FAT:PAVLENKO_YAKOV': 3,
  'FAT:MAZIY_KALINA': 3,

  // Gen 4 (прапрадеды)
  'M:P-0045': 4,
  'M:P-0046': 4,
  'M:P-0047': 4,
  'M:P-0049': 4,
  'M:P-0054': 4,
  'FAT:YANOVSKY_STEPAN': 4,

  // Gen 5 (верхний ряд)
  'FAT:BOVDA_NIKIFOR': 5,
};

/**
 * Строгий порядок слева направо внутри каждого поколения:
 * левая половина = Вадим (Холод -> Михайличенко -> Волкова -> Бовда),
 * правая половина = Татьяна (Гроза -> Яновские -> Павленко -> Мазий).
 */
const ORDER_INDEX: Record<string, number> = {
  // Gen 0
  'M:P-0016': 10,
  'T:P-0001': 20,

  // Gen 1
  'M:P-0011': 10,
  'M:P-0013': 11,
  'M:P-0010': 20,
  'M:P-0009': 21,
  'T:P-0003': 30,
  'T:P-0002': 31,

  // Gen 2
  'M:P-0012': 10,
  'M:P-0003': 20,
  'M:P-0008': 21,
  'M:P-0018': 22,
  'M:P-0001': 23,
  'M:P-0039': 24,
  'M:P-0002': 30,
  'M:P-0037': 31,
  'M:P-0042': 32,
  'T:P-0004': 40,
  'T:P-0005': 41,
  'T:P-0006': 50,
  'T:P-0007': 51,
  'T:P-0012': 60,

  // Gen 3
  'M:P-0004': 10,
  'M:P-0017': 11,
  'FAT:SILCHENKO_ZAKHAR': 20,
  'FAT:VOLKOV_PYOTR': 30,
  'M:P-0005': 31,
  'M:P-0038': 40,
  'M:P-0041': 41,
  'M:P-0055': 42,
  'M:P-0052': 43,
  'M:P-0056': 44,
  'M:P-0043': 45,
  'M:P-0050': 46,
  'M:P-0048': 47,
  'M:P-0051': 48,
  'M:P-0044': 49,
  'FAT:GROZA_FYODOR': 60,
  'T:P-0008': 70,
  'T:P-0009': 71,
  'FAT:PAVLENKO_YAKOV': 80,
  'FAT:MAZIY_KALINA': 90,

  // Gen 4
  'M:P-0045': 10,
  'M:P-0046': 11,
  'M:P-0047': 12,
  'M:P-0049': 20,
  'M:P-0054': 21,
  'FAT:YANOVSKY_STEPAN': 70,

  // Gen 5
  'FAT:BOVDA_NIKIFOR': 15,
};

// Супружеские группы (строго рядом с зазором SPOUSE_GAP)
const SPOUSE_GROUPS: string[][] = [
  ['M:P-0016', 'T:P-0001'],
  ['M:P-0011', 'M:P-0013'],
  ['M:P-0010', 'M:P-0009'],
  ['T:P-0003', 'T:P-0002'],
  ['M:P-0001', 'M:P-0039'],
  ['M:P-0002', 'M:P-0037'],
  ['T:P-0004', 'T:P-0005'],
  ['T:P-0006', 'T:P-0007'],
  ['M:P-0004', 'M:P-0017'],
  ['FAT:VOLKOV_PYOTR', 'M:P-0005'],
  ['M:P-0038', 'M:P-0041'],
  ['T:P-0008', 'T:P-0009'],
  ['M:P-0045', 'M:P-0046', 'M:P-0047'],
];

interface Unit {
  ids: string[];
  gen: number;
  order: number;
  width: number;
  x: number; // левый край юнита
  isRightSide: boolean;
}

export function TreeTab({
  data,
  filter,
  onChangeFilter,
  selectedPersonId,
  onSelectPerson,
}: TreeTabProps) {
  const [showCandidates, setShowCandidates] = useState(true);
  const [scale, setScale] = useState(0.78);
  const [pan, setPan] = useState({ x: 40, y: 24 });
  const canvasRef = useRef<HTMLDivElement>(null);
  const scaleRef = useRef(scale);
  const panRef = useRef(pan);
  scaleRef.current = scale;
  panRef.current = pan;

  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const rect = el.getBoundingClientRect();
        const cursorX = e.clientX - rect.left;
        const cursorY = e.clientY - rect.top;
        const oldScale = scaleRef.current;
        const factor = Math.exp(-e.deltaY * 0.006);
        const newScale = Math.min(1.6, Math.max(0.35, +(oldScale * factor).toFixed(3)));
        const ratio = newScale / oldScale;
        setScale(newScale);
        setPan({
          x: cursorX - (cursorX - panRef.current.x) * ratio,
          y: cursorY - (cursorY - panRef.current.y) * ratio,
        });
      } else {
        setPan((prev) => ({
          x: prev.x - e.deltaX,
          y: prev.y - e.deltaY,
        }));
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const visiblePersons = useMemo(() => {
    return data.persons.filter((p) => {
      if (p.layer === 3) return false;
      if (!showCandidates && p.layer === 2 && !p.isCandidateBridge) return false;
      if (filter === 'vadym') return p.line === 'vadym' || p.line === 'both';
      if (filter === 'tetiana') return p.line === 'tetiana' || p.line === 'both';
      if (filter === 'bovda') return p.branch === 'volkova_bovda' || p.id === 'M:P-0009' || p.id === 'M:P-0016';
      return true;
    });
  }, [data.persons, filter, showCandidates]);

  const { nodes, marriages, edges, canvasW, canvasH, genLabels } = useMemo(() => {
    const visibleById: Record<string, Person> = {};
    visiblePersons.forEach((p) => {
      visibleById[p.id] = p;
    });

    // 1. Формируем юниты по поколениям
    const assigned = new Set<string>();
    const unitsByGen: Record<number, Unit[]> = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [] };

    const addUnit = (ids: string[]) => {
      const present = ids.filter((id) => Boolean(visibleById[id]));
      if (present.length === 0) return;
      present.forEach((id) => assigned.add(id));
      const gen = GEN_OF[present[0]] ?? 2;
      const order = Math.min(...present.map((id) => ORDER_INDEX[id] ?? 99));
      const width = present.length * CARD_W + (present.length - 1) * SPOUSE_GAP;
      const firstPerson = visibleById[present[0]];
      const isRightSide = firstPerson.line === 'tetiana' && present[0] !== 'T:P-0001';
      unitsByGen[gen].push({ ids: present, gen, order, width, x: 0, isRightSide });
    };

    SPOUSE_GROUPS.forEach((grp) => addUnit(grp));
    visiblePersons.forEach((p) => {
      if (!assigned.has(p.id)) addUnit([p.id]);
    });

    Object.values(unitsByGen).forEach((list) => list.sort((a, b) => a.order - b.order));

    // 2. Разделяем левую (Вадим) и правую (Татьяна) половины для гарантии 0 пересечений
    const personX: Record<string, number> = {};
    const activeGens = [5, 4, 3, 2, 1, 0].filter((g) => unitsByGen[g].length > 0);
    const maxGen = activeGens.length > 0 ? Math.max(...activeGens) : 5;

    const placeRowUnits = (units: Unit[], getIdealCenter: (u: Unit, idx: number) => number) => {
      if (units.length === 0) return;
      units.forEach((u, idx) => {
        const c = getIdealCenter(u, idx);
        u.x = c - u.width / 2;
      });
      // Слева направо: гарантируем минимальный зазор (больший зазор между веткой Вадима и Татьяны)
      for (let i = 1; i < units.length; i++) {
        const prev = units[i - 1];
        const curr = units[i];
        const gap = prev.isRightSide !== curr.isRightSide ? GROUP_GAP : UNIT_GAP;
        const minX = prev.x + prev.width + gap;
        if (curr.x < minX) curr.x = minX;
      }
      // Сдвигаем, если кто-то уехал слишком далеко вправо — легкое обратное выравнивание
      for (let i = units.length - 2; i >= 0; i--) {
        const curr = units[i];
        const next = units[i + 1];
        const gap = curr.isRightSide !== next.isRightSide ? GROUP_GAP : UNIT_GAP;
        const idealLeft = getIdealCenter(curr, i) - curr.width / 2;
        if (curr.x < idealLeft) {
          curr.x = Math.min(idealLeft, next.x - curr.width - gap);
        }
      }
    };

    // Сверху вниз для начального распределения самых верхних поколений, затем снизу вверх для центрирования предков над детьми
    // Сначала базовая раскладка по рядам с шагом
    [0, 1, 2, 3, 4, 5].forEach((g) => {
      const units = unitsByGen[g];
      let cursor = 0;
      units.forEach((u, idx) => {
        if (idx > 0) {
          cursor += units[idx - 1].isRightSide !== u.isRightSide ? GROUP_GAP : UNIT_GAP;
        }
        u.x = cursor;
        cursor += u.width;
      });
      // Центрируем предварительно вокруг 0
      if (units.length > 0) {
        const total = cursor;
        units.forEach((u) => {
          u.x -= total / 2;
        });
      }
    });

    const syncPersonX = (g: number) => {
      unitsByGen[g].forEach((u) => {
        u.ids.forEach((id, i) => {
          personX[id] = u.x + i * (CARD_W + SPOUSE_GAP);
        });
      });
    };
    [0, 1, 2, 3, 4, 5].forEach(syncPersonX);

    // Итеративное иерархическое центрирование (сначала снизу вверх: родители над детьми; затем сверху вниз: дети под родителями)
    for (let iter = 0; iter < 3; iter++) {
      // Снизу вверх (Gen 1 -> Gen 5)
      for (let g = 1; g <= 5; g++) {
        const units = unitsByGen[g];
        placeRowUnits(units, (u, idx) => {
          const kidsCenters: number[] = [];
          u.ids.forEach((pid) => {
            const p = visibleById[pid];
            p.childrenIds.forEach((cid) => {
              if (personX[cid] !== undefined) kidsCenters.push(personX[cid] + CARD_W / 2);
            });
          });
          if (kidsCenters.length > 0) {
            return kidsCenters.reduce((a, b) => a + b, 0) / kidsCenters.length;
          }
          // Если детей нет (сиблинги), привязываем к родителю или к соседнему юниту
          const p0 = visibleById[u.ids[0]];
          if (p0.fatherId && personX[p0.fatherId] !== undefined) {
            return personX[p0.fatherId] + CARD_W / 2 + idx * 10;
          }
          return u.x + u.width / 2;
        });
        syncPersonX(g);
      }

      // Сверху вниз для Gen 0 (центрируем Вадима+Татьяну под родителями)
      if (unitsByGen[0].length > 0) {
        placeRowUnits(unitsByGen[0], (u) => {
          const parentCenters: number[] = [];
          u.ids.forEach((pid) => {
            const p = visibleById[pid];
            if (p.fatherId && personX[p.fatherId] !== undefined) parentCenters.push(personX[p.fatherId] + CARD_W / 2);
            if (p.motherId && personX[p.motherId] !== undefined) parentCenters.push(personX[p.motherId] + CARD_W / 2);
          });
          if (parentCenters.length > 0) {
            return parentCenters.reduce((a, b) => a + b, 0) / parentCenters.length;
          }
          return u.x + u.width / 2;
        });
        syncPersonX(0);
      }
    }

    // 3. Нормализуем X в положительные координаты (отступ слева 70px)
    let minX = Infinity;
    let maxX = -Infinity;
    Object.values(unitsByGen).forEach((units) =>
      units.forEach((u) => {
        if (u.x < minX) minX = u.x;
        if (u.x + u.width > maxX) maxX = u.x + u.width;
      })
    );
    if (!Number.isFinite(minX)) {
      minX = 0;
      maxX = 800;
    }
    const shiftX = 80 - minX;
    Object.keys(personX).forEach((id) => {
      personX[id] += shiftX;
    });
    Object.values(unitsByGen).forEach((units) => units.forEach((u) => (u.x += shiftX)));

    const totalW = Math.max(1000, maxX - minX + 160);
    const rowIndexByGen: Record<number, number> = {};
    activeGens.forEach((g, idx) => {
      rowIndexByGen[g] = idx;
    });
    const totalH = Math.max(640, activeGens.length * ROW_GAP + 100);

    const positioned: PositionedNode[] = [];
    const posById: Record<string, PositionedNode> = {};
    activeGens.forEach((g) => {
      const y = 52 + rowIndexByGen[g] * ROW_GAP;
      unitsByGen[g].forEach((u) => {
        u.ids.forEach((id) => {
          const node = { person: visibleById[id], x: personX[id], y };
          positioned.push(node);
          posById[id] = node;
        });
      });
    });

    // 4. Линии браков (горизонтальные между супругами)
    const marriageLines: MarriageLine[] = [];
    Object.values(unitsByGen).forEach((units) => {
      units.forEach((u) => {
        if (u.ids.length >= 2) {
          for (let i = 0; i < u.ids.length - 1; i++) {
            const a = posById[u.ids[i]];
            const b = posById[u.ids[i + 1]];
            if (a && b) {
              marriageLines.push({
                id: `mar-${a.person.id}-${b.person.id}`,
                x1: a.x + CARD_W,
                x2: b.x,
                y: a.y + CARD_H / 2,
                isCandidate: a.person.layer === 2 || b.person.layer === 2,
              });
            }
          }
        }
      });
    });

    // 5. Ортогональные родительско-детские связи (от середины брака или от одного родителя)
    const orthoEdges: OrthoEdge[] = [];
    positioned.forEach((childNode) => {
      const p = childNode.person;
      const fNode = p.fatherId ? posById[p.fatherId] : undefined;
      const mNode = p.motherId ? posById[p.motherId] : undefined;
      if (!fNode && !mNode) return;

      let startX = 0;
      let startY = 0;
      let isCand = p.layer === 2;

      if (fNode && mNode && Math.abs(fNode.y - mNode.y) < 5) {
        // Оба родителя в одной паре -> выходим из середины линии брака
        const left = fNode.x < mNode.x ? fNode : mNode;
        const right = fNode.x < mNode.x ? mNode : fNode;
        startX = (left.x + CARD_W + right.x) / 2;
        startY = left.y + CARD_H / 2;
        if (fNode.person.layer === 2 || mNode.person.layer === 2) isCand = true;
      } else {
        const parent = fNode || mNode!;
        startX = parent.x + CARD_W / 2;
        startY = parent.y + CARD_H;
        if (parent.person.layer === 2) isCand = true;
      }

      const targetX = childNode.x + CARD_W / 2;
      const targetY = childNode.y;
      const midY = (Math.max(startY, (fNode || mNode)!.y + CARD_H) + targetY) / 2;
      const d = `M ${startX} ${startY} V ${midY} H ${targetX} V ${targetY}`;

      const isBridge = p.id === 'M:P-0009' && fNode?.person.isCandidateBridge;
      orthoEdges.push({
        id: `edge-${p.id}`,
        d,
        isCandidate: isCand || Boolean(isBridge),
        label: isBridge ? 'Кандидат №1 — ждёт ЗАГС 1949' : undefined,
        labelX: isBridge ? (startX + targetX) / 2 : undefined,
        labelY: isBridge ? midY : undefined,
      });
    });

    const labels = activeGens.map((g) => ({
      gen: g,
      y: 52 + rowIndexByGen[g] * ROW_GAP + CARD_H / 2,
      text: `Gen ${g}`,
    }));

    return {
      nodes: positioned,
      marriages: marriageLines,
      edges: orthoEdges,
      canvasW: totalW,
      canvasH: totalH,
      genLabels: labels,
      maxGen,
    };
  }, [visiblePersons]);

  const handleResetView = () => {
    setScale(0.78);
    setPan({ x: 40, y: 24 });
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] select-none">
      {/* Панель фильтров и управления */}
      <div className="border-b border-[var(--border)] bg-[var(--surface)] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 z-10">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['all', 'Все ветки'],
              ['vadym', 'Линия Вадима'],
              ['tetiana', 'Линия Татьяны'],
              ['bovda', 'Казаки Бовда (6 пок.)'],
            ] as Array<[TreeFilter, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => onChangeFilter(id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                filter === id
                  ? 'bg-[#1B6B4A] text-white shadow-sm'
                  : 'bg-[var(--surface-2)] text-[var(--text)] hover:bg-[var(--border)]/50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCandidates((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              showCandidates
                ? 'border-[#C26D1F] bg-[#C26D1F]/10 text-[#C26D1F]'
                : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--muted)]'
            }`}
          >
            {showCandidates ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{showCandidates ? 'Скрыть кандидатов' : 'Показать кандидатов'}</span>
          </button>

          <div className="flex items-center rounded-xl border border-[var(--border)] bg-[var(--surface-2)] overflow-hidden">
            <button
              type="button"
              onClick={() => setScale((s) => Math.max(0.35, +(s - 0.1).toFixed(2)))}
              aria-label="Уменьшить масштаб"
              className="p-1.5 hover:bg-[var(--surface)] transition cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-xs font-mono">{Math.round(scale * 100)}%</span>
            <button
              type="button"
              onClick={() => setScale((s) => Math.min(1.6, +(s + 0.1).toFixed(2)))}
              aria-label="Увеличить масштаб"
              className="p-1.5 hover:bg-[var(--surface)] transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleResetView}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--surface)] transition cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">По центру</span>
          </button>
        </div>
      </div>

      {/* Интерактивный холст */}
      <div
        ref={canvasRef}
        className="flex-1 relative overflow-hidden overscroll-none bg-[var(--bg)] cursor-grab active:cursor-grabbing"
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          dragRef.current = {
            active: true,
            startX: e.clientX,
            startY: e.clientY,
            origX: pan.x,
            origY: pan.y,
          };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          setPan({
            x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
            y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
          });
        }}
        onPointerUp={() => {
          dragRef.current.active = false;
        }}
        onPointerLeave={() => {
          dragRef.current.active = false;
        }}
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
            transformOrigin: '0 0',
            width: canvasW,
            height: canvasH,
          }}
          className="relative"
        >
          {/* Подписи поколений Gen 0..Gen 5 */}
          {genLabels.map((gl) => (
            <div
              key={gl.gen}
              style={{ top: gl.y - 12, left: 10 }}
              className="absolute text-[11px] font-mono font-semibold text-[var(--muted)]/70 pointer-events-none"
            >
              {gl.text}
            </div>
          ))}

          {/* SVG связи */}
          <svg width={canvasW} height={canvasH} className="absolute inset-0 pointer-events-none">
            {marriages.map((m) => (
              <line
                key={m.id}
                x1={m.x1}
                y1={m.y}
                x2={m.x2}
                y2={m.y}
                stroke={m.isCandidate ? '#C26D1F' : '#1B6B4A'}
                strokeWidth={2}
                strokeDasharray={m.isCandidate ? '4 3' : undefined}
              />
            ))}

            {edges.map((ed) => (
              <g key={ed.id}>
                <path
                  d={ed.d}
                  fill="none"
                  stroke={ed.isCandidate ? '#C26D1F' : '#1B6B4A'}
                  strokeOpacity={ed.isCandidate ? 0.8 : 0.48}
                  strokeWidth={ed.label ? 2.5 : 1.75}
                  strokeDasharray={ed.isCandidate ? '6 5' : undefined}
                />
                {ed.label && ed.labelX !== undefined && ed.labelY !== undefined && (
                  <g transform={`translate(${ed.labelX}, ${ed.labelY})`}>
                    <rect x={-105} y={-11} width={210} height={20} rx={10} fill="#C26D1F" />
                    <text textAnchor="middle" y={3} fill="#ffffff" fontSize={10} fontWeight={600}>
                      {ed.label}
                    </text>
                  </g>
                )}
              </g>
            ))}
          </svg>

          {/* Карточки персон */}
          {nodes.map(({ person: p, x, y }) => {
            const isSelected = p.id === selectedPersonId;
            const stripeColor =
              p.layer === 1 ? '#1B6B4A' : p.layer === 2 ? '#C26D1F' : '#6B3FA0';

            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPerson(p)}
                style={{ left: x, top: y, width: CARD_W, height: CARD_H }}
                className={`absolute text-left rounded-2xl border bg-[var(--surface)] shadow-sm hover:shadow-md transition p-2.5 flex flex-col justify-between overflow-hidden cursor-pointer ${
                  isSelected
                    ? 'ring-2 ring-[#1B6B4A] border-[#1B6B4A]'
                    : 'border-[var(--border)]'
                }`}
              >
                <div
                  className="absolute inset-y-0 left-0 w-1.5"
                  style={{ backgroundColor: stripeColor }}
                />

                <div className="flex items-start gap-2 pl-1.5">
                  {p.portraitUrl ? (
                    <img
                      src={p.portraitUrl}
                      alt={p.fullName}
                      loading="lazy"
                      className="w-8 h-8 rounded-lg object-cover border border-[var(--border)] shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-lg bg-[var(--surface-2)] flex items-center justify-center font-serif-display text-xs font-bold text-[var(--muted)] shrink-0">
                      {p.fullName
                        .split(' ')
                        .slice(0, 2)
                        .map((w) => w[0])
                        .join('')}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold leading-tight line-clamp-2">
                      {p.fullName}
                    </div>
                    <div className="text-[11px] text-[var(--muted)] mt-0.5 truncate">
                      {p.birthDate || '?'} {p.deathDate ? `– ${p.deathDate}` : ''}
                    </div>
                  </div>
                </div>

                <div className="pl-1.5 flex items-center justify-between gap-1">
                  <span className="text-[10px] text-[var(--muted)] truncate">
                    {p.place ? p.place.split(',')[0] : '—'}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {p.badges.slice(0, 2).map((b) => (
                      <span
                        key={b}
                        className="rounded-md bg-[var(--surface-2)] px-1.5 py-0.5 text-[9px] font-medium"
                      >
                        {b}
                      </span>
                    ))}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="pointer-events-none absolute bottom-3 left-3 rounded-xl border border-[var(--border)] bg-[var(--surface)]/85 backdrop-blur px-3 py-1.5 text-[11px] text-[var(--muted)] shadow-sm">
          Перетаскивание или прокрутка — движение • ⌘/Ctrl + прокрутка или +/− — масштаб
        </div>
      </div>
    </div>
  );
}
