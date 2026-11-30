import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, Maximize2, Minus, Plus, Users } from 'lucide-react';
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

interface SiblingBadge {
  id: string;
  count: number;
  x: number;
  y: number;
}

const CARD_W = 176;
const CARD_H = 88;
const SPOUSE_GAP = 12;
const SIBLING_GAP = 16;
const SUBTREE_GAP = 20;
const ROW_GAP = 148;

// 30 прямых предков корня (Вадим + Татьяна)
const DIRECT_ANCESTORS = new Set<string>([
  'M:P-0016', 'T:P-0001',
  'M:P-0010', 'M:P-0009', 'T:P-0003', 'T:P-0002',
  'M:P-0001', 'M:P-0039', 'M:P-0002', 'M:P-0037',
  'T:P-0004', 'T:P-0005', 'T:P-0006', 'T:P-0007',
  'M:P-0004', 'M:P-0017', 'FAT:SILCHENKO_ZAKHAR',
  'FAT:VOLKOV_PYOTR', 'M:P-0005', 'M:P-0038', 'M:P-0041',
  'FAT:GROZA_FYODOR', 'T:P-0008', 'T:P-0009',
  'FAT:PAVLENKO_YAKOV', 'FAT:MAZIY_KALINA',
  'M:P-0045', 'M:P-0046', 'FAT:YANOVSKY_STEPAN',
  'FAT:BOVDA_NIKIFOR',
]);

// Боковые острова (не связаны прямой цепочкой предков с корнем)
const SIDE_BRANCH_IDS = new Set<string>([
  'M:P-0011', 'M:P-0013', 'M:P-0012',
  'T:P-0012',
  'M:P-0051', 'M:P-0044',
]);

// Скрытые сиблинги по родительским группам (для бейджей +N)
const HIDDEN_SIBLINGS_SPEC: Array<{
  id: string;
  parentIds: string[];
  hiddenIds: string[];
}> = [
  { id: 'sib-grigory', parentIds: ['M:P-0004', 'M:P-0017'], hiddenIds: ['M:P-0003', 'M:P-0008', 'M:P-0018'] },
  { id: 'sib-fedot', parentIds: ['M:P-0038', 'M:P-0041'], hiddenIds: ['M:P-0042'] },
  {
    id: 'sib-anton',
    parentIds: ['M:P-0045', 'M:P-0046'],
    hiddenIds: ['M:P-0055', 'M:P-0052', 'M:P-0056', 'M:P-0043', 'M:P-0050', 'M:P-0048'],
  },
  { id: 'sib-nikifor', parentIds: ['FAT:BOVDA_NIKIFOR'], hiddenIds: ['M:P-0049', 'M:P-0054'] },
];

const GEN_OF: Record<string, number> = {
  'M:P-0016': 0, 'T:P-0001': 0,
  'M:P-0011': 0, 'M:P-0013': 0,
  'M:P-0010': 1, 'M:P-0009': 1, 'T:P-0003': 1, 'T:P-0002': 1,
  'M:P-0012': 1,
  'M:P-0003': 2, 'M:P-0008': 2, 'M:P-0018': 2,
  'M:P-0001': 2, 'M:P-0039': 2, 'M:P-0002': 2, 'M:P-0037': 2, 'M:P-0042': 2,
  'T:P-0004': 2, 'T:P-0005': 2, 'T:P-0006': 2, 'T:P-0007': 2, 'T:P-0012': 2,
  'M:P-0004': 3, 'M:P-0017': 3, 'FAT:SILCHENKO_ZAKHAR': 3,
  'FAT:VOLKOV_PYOTR': 3, 'M:P-0005': 3,
  'M:P-0038': 3, 'M:P-0041': 3,
  'M:P-0055': 3, 'M:P-0052': 3, 'M:P-0056': 3, 'M:P-0043': 3, 'M:P-0050': 3, 'M:P-0048': 3,
  'M:P-0051': 2, 'M:P-0044': 2,
  'FAT:GROZA_FYODOR': 3, 'T:P-0008': 3, 'T:P-0009': 3,
  'FAT:PAVLENKO_YAKOV': 3, 'FAT:MAZIY_KALINA': 3,
  'M:P-0045': 4, 'M:P-0046': 4, 'M:P-0047': 4,
  'M:P-0049': 4, 'M:P-0054': 4, 'FAT:YANOVSKY_STEPAN': 4,
  'FAT:BOVDA_NIKIFOR': 5,
};

const ORDER_INDEX: Record<string, number> = {
  'M:P-0016': 10, 'T:P-0001': 20,
  'M:P-0010': 20, 'M:P-0009': 21, 'T:P-0003': 30, 'T:P-0002': 31,
  'M:P-0003': 10, 'M:P-0008': 11, 'M:P-0018': 12,
  'M:P-0001': 20, 'M:P-0039': 21, 'M:P-0002': 30, 'M:P-0037': 31, 'M:P-0042': 32,
  'T:P-0004': 40, 'T:P-0005': 41, 'T:P-0006': 50, 'T:P-0007': 51,
  'M:P-0004': 10, 'M:P-0017': 11, 'FAT:SILCHENKO_ZAKHAR': 20,
  'FAT:VOLKOV_PYOTR': 30, 'M:P-0005': 31,
  'M:P-0038': 40, 'M:P-0041': 41,
  'M:P-0055': 42, 'M:P-0052': 43, 'M:P-0056': 44, 'M:P-0043': 45, 'M:P-0050': 46, 'M:P-0048': 47,
  'FAT:GROZA_FYODOR': 60, 'T:P-0008': 70, 'T:P-0009': 71,
  'FAT:PAVLENKO_YAKOV': 80, 'FAT:MAZIY_KALINA': 90,
  'M:P-0045': 10, 'M:P-0046': 11, 'M:P-0047': 12,
  'M:P-0049': 20, 'M:P-0054': 21, 'FAT:YANOVSKY_STEPAN': 70,
  'FAT:BOVDA_NIKIFOR': 15,
};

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

export function TreeTab({
  data,
  filter,
  onChangeFilter,
  selectedPersonId,
  onSelectPerson,
}: TreeTabProps) {
  const [showCandidates, setShowCandidates] = useState(true);
  const [showSiblings, setShowSiblings] = useState(false);
  const [scale, setScale] = useState(0.68);
  const [pan, setPan] = useState({ x: 30, y: 20 });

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

  // Автоматически включаем братьев/сестёр в режиме «Казаки Бовда» и выключаем при возврате
  const handleFilterChange = (next: TreeFilter) => {
    onChangeFilter(next);
    if (next === 'bovda') {
      setShowSiblings(true);
    } else if (next !== 'side') {
      setShowSiblings(false);
    }
  };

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
      if (filter === 'side') {
        if (!SIDE_BRANCH_IDS.has(p.id)) return false;
        if (!showCandidates && p.layer === 2) return false;
        return true;
      }
      // На главном холсте убираем плавающие острова
      if (SIDE_BRANCH_IDS.has(p.id)) return false;
      if (!showCandidates && p.layer === 2 && !p.isCandidateBridge) return false;

      if (!showSiblings && !DIRECT_ANCESTORS.has(p.id)) return false;

      if (filter === 'vadym') return p.line === 'vadym' || p.line === 'both';
      if (filter === 'tetiana') return p.line === 'tetiana' || p.line === 'both';
      if (filter === 'bovda') return p.branch === 'volkova_bovda' || p.id === 'M:P-0009' || p.id === 'M:P-0016';
      return true;
    });
  }, [data.persons, filter, showCandidates, showSiblings]);

  const { nodes, marriages, edges, siblingBadges, canvasW, canvasH, genLabels } = useMemo(() => {
    const visibleById: Record<string, Person> = {};
    visiblePersons.forEach((p) => {
      visibleById[p.id] = p;
    });

    const activeGens = Array.from(new Set(visiblePersons.map((p) => GEN_OF[p.id] ?? 0))).sort((a, b) => b - a);
    const rowIndexByGen: Record<number, number> = {};
    activeGens.forEach((g, idx) => {
      rowIndexByGen[g] = idx;
    });

    const personX: Record<string, number> = {};

    if (filter === 'side') {
      // Компактная раскладка боковых островов
      const cols = visiblePersons.filter((p) => p.id !== 'M:P-0012');
      let cx = 60;
      cols.forEach((p) => {
        personX[p.id] = cx;
        if (p.id === 'M:P-0011') personX['M:P-0012'] = cx;
        cx += CARD_W + (p.id === 'M:P-0011' ? SPOUSE_GAP : SUBTREE_GAP);
      });
    } else if (!showSiblings) {
      // КЛАССИЧЕСКИЙ РЕКУРСИВНЫЙ BOTTOM-UP SUBTREE WIDTH (идеальная симметричная пирамида прямых предков)
      const widthCache: Record<string, number> = {};
      const getSubtreeWidth = (pid: string): number => {
        if (widthCache[pid] !== undefined) return widthCache[pid];
        const p = visibleById[pid];
        if (!p) return 0;
        const hasF = Boolean(p.fatherId && visibleById[p.fatherId]);
        const hasM = Boolean(p.motherId && visibleById[p.motherId]);
        let w = CARD_W;
        if (hasF && hasM) {
          w = Math.max(2 * CARD_W + SPOUSE_GAP, getSubtreeWidth(p.fatherId!) + SUBTREE_GAP + getSubtreeWidth(p.motherId!));
        } else if (hasF) {
          w = Math.max(CARD_W, getSubtreeWidth(p.fatherId!));
        } else if (hasM) {
          w = Math.max(CARD_W, getSubtreeWidth(p.motherId!));
        }
        widthCache[pid] = w;
        return w;
      };

      const placeAncestors = (pid: string, leftX: number, centerSelf: boolean) => {
        const p = visibleById[pid];
        if (!p) return;
        const totalW = getSubtreeWidth(pid);
        if (centerSelf) {
          personX[pid] = leftX + totalW / 2 - CARD_W / 2;
        }
        const hasF = Boolean(p.fatherId && visibleById[p.fatherId]);
        const hasM = Boolean(p.motherId && visibleById[p.motherId]);

        if (hasF && hasM) {
          const fId = p.fatherId!;
          const mId = p.motherId!;
          const fW = getSubtreeWidth(fId);
          const mW = getSubtreeWidth(mId);
          const pairBlockW = fW + SUBTREE_GAP + mW;
          const blockStart = leftX + (totalW - pairBlockW) / 2;
          const pairCenter = blockStart + pairBlockW / 2;
          // Сама пара родителей строго по центру своего объединения и ровно с зазором SPOUSE_GAP
          personX[fId] = pairCenter - SPOUSE_GAP / 2 - CARD_W;
          personX[mId] = pairCenter + SPOUSE_GAP / 2;
          placeAncestors(fId, blockStart, false);
          placeAncestors(mId, blockStart + fW + SUBTREE_GAP, false);
        } else if (hasF) {
          const fId = p.fatherId!;
          personX[fId] = leftX + totalW / 2 - CARD_W / 2;
          placeAncestors(fId, leftX, false);
        } else if (hasM) {
          const mId = p.motherId!;
          personX[mId] = leftX + totalW / 2 - CARD_W / 2;
          placeAncestors(mId, leftX, false);
        }
      };

      const hasVadym = Boolean(visibleById['M:P-0016']);
      const hasTetiana = Boolean(visibleById['T:P-0001']);

      if (hasVadym && hasTetiana) {
        const wV = getSubtreeWidth('M:P-0016');
        const wT = getSubtreeWidth('T:P-0001');
        const rootCenter = 60 + wV + SUBTREE_GAP / 2;
        // Вадим + Татьяна строго по центру между веткой Вадима (слева) и веткой Татьяны (справа)
        personX['M:P-0016'] = rootCenter - SPOUSE_GAP / 2 - CARD_W;
        personX['T:P-0001'] = rootCenter + SPOUSE_GAP / 2;
        placeAncestors('M:P-0016', 60, false);
        placeAncestors('T:P-0001', 60 + wV + SUBTREE_GAP, false);
        // Корректируем Gen 0: если одна ветка шире, держим корень ровно между Леонидом+Натальей и Виктором+Марией
        const lCenter =
          personX['M:P-0010'] !== undefined && personX['M:P-0009'] !== undefined
            ? (personX['M:P-0010'] + personX['M:P-0009'] + CARD_W) / 2
            : 60 + wV / 2;
        const rCenter =
          personX['T:P-0003'] !== undefined && personX['T:P-0002'] !== undefined
            ? (personX['T:P-0003'] + personX['T:P-0002'] + CARD_W) / 2
            : 60 + wV + SUBTREE_GAP + wT / 2;
        const midParents = (lCenter + rCenter) / 2;
        personX['M:P-0016'] = midParents - SPOUSE_GAP / 2 - CARD_W;
        personX['T:P-0001'] = midParents + SPOUSE_GAP / 2;
      } else if (hasVadym) {
        placeAncestors('M:P-0016', 60, true);
      } else if (hasTetiana) {
        placeAncestors('T:P-0001', 60, true);
      }
    } else {
      // РЕЖИМ С БРАТЬЯМИ И СЁСТРАМИ (иерархические ряды с разрешением коллизий)
      const byGen: Record<number, Person[]> = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [] };
      visiblePersons.forEach((p) => {
        byGen[GEN_OF[p.id] ?? 2].push(p);
      });
      Object.values(byGen).forEach((arr) =>
        arr.sort((a, b) => (ORDER_INDEX[a.id] ?? 99) - (ORDER_INDEX[b.id] ?? 99))
      );

      [5, 4, 3, 2, 1, 0].forEach((g) => {
        let cx = 60;
        const list = byGen[g];
        list.forEach((p, idx) => {
          if (idx > 0) {
            const prev = list[idx - 1];
            const isPair = SPOUSE_GROUPS.some((grp) => grp.includes(prev.id) && grp.includes(p.id));
            cx += isPair ? SPOUSE_GAP : SIBLING_GAP;
          }
          personX[p.id] = cx;
          cx += CARD_W;
        });
      });

      // Центрируем нижние ряды относительно верхних, а верхние — относительно детей
      for (let g = 1; g <= 5; g++) {
        const list = byGen[g];
        if (list.length === 0) continue;
        const span = list[list.length - 1].id;
        const wRow = personX[span] + CARD_W - personX[list[0].id];
        const maxRowW = Math.max(
          ...Object.values(byGen)
            .filter((a) => a.length > 0)
            .map((a) => personX[a[a.length - 1].id] + CARD_W - personX[a[0].id])
        );
        const offset = (maxRowW - wRow) / 2;
        list.forEach((p) => {
          personX[p.id] += offset;
        });
      }
      if (byGen[0].length > 0) {
        const maxRowW = Math.max(
          ...Object.values(byGen)
            .filter((a) => a.length > 0)
            .map((a) => personX[a[a.length - 1].id] + CARD_W - personX[a[0].id])
        );
        const w0 = personX[byGen[0][byGen[0].length - 1].id] + CARD_W - personX[byGen[0][0].id];
        const off0 = (maxRowW - w0) / 2;
        byGen[0].forEach((p) => {
          personX[p.id] += off0;
        });
      }
    }

    // Нормализация в положительные X
    const xs = Object.values(personX);
    const minX = xs.length ? Math.min(...xs) : 0;
    const maxX = xs.length ? Math.max(...xs) + CARD_W : 800;
    const shift = 70 - minX;
    Object.keys(personX).forEach((k) => {
      personX[k] += shift;
    });

    const totalW = Math.max(900, maxX - minX + 140);
    const totalH = Math.max(520, activeGens.length * ROW_GAP + 80);

    const positioned: PositionedNode[] = [];
    const posById: Record<string, PositionedNode> = {};
    visiblePersons.forEach((p) => {
      const g = GEN_OF[p.id] ?? 0;
      const y = 44 + (rowIndexByGen[g] ?? 0) * ROW_GAP;
      const node = { person: p, x: personX[p.id] ?? 70, y };
      positioned.push(node);
      posById[p.id] = node;
    });

    // Линии браков
    const marriageLines: MarriageLine[] = [];
    SPOUSE_GROUPS.forEach((grp) => {
      const present = grp.filter((id) => Boolean(posById[id]));
      for (let i = 0; i < present.length - 1; i++) {
        const a = posById[present[i]];
        const b = posById[present[i + 1]];
        const left = a.x < b.x ? a : b;
        const right = a.x < b.x ? b : a;
        marriageLines.push({
          id: `mar-${left.person.id}-${right.person.id}`,
          x1: left.x + CARD_W,
          x2: right.x,
          y: left.y + CARD_H / 2,
          isCandidate: left.person.layer === 2 || right.person.layer === 2,
        });
      }
    });

    // Ортогональные связи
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

    // Бейджи +N для скрытых сиблингов
    const badges: SiblingBadge[] = [];
    if (!showSiblings && filter !== 'side') {
      HIDDEN_SIBLINGS_SPEC.forEach((spec) => {
        const parents = spec.parentIds.map((id) => posById[id]).filter(Boolean);
        if (parents.length === 0) return;
        const hiddenVisibleCount = spec.hiddenIds.filter((hid) => {
          const hp = data.persons.find((x) => x.id === hid);
          if (!hp) return false;
          if (!showCandidates && hp.layer === 2) return false;
          if (filter === 'vadym' && hp.line === 'tetiana') return false;
          if (filter === 'tetiana' && hp.line === 'vadym') return false;
          return true;
        }).length;
        if (hiddenVisibleCount === 0) return;

        let bx = 0;
        let by = 0;
        if (parents.length === 2) {
          const l = parents[0].x < parents[1].x ? parents[0] : parents[1];
          const r = parents[0].x < parents[1].x ? parents[1] : parents[0];
          bx = (l.x + CARD_W + r.x) / 2;
          by = l.y + CARD_H + 14;
        } else {
          bx = parents[0].x + CARD_W / 2;
          by = parents[0].y + CARD_H + 14;
        }
        badges.push({ id: spec.id, count: hiddenVisibleCount, x: bx, y: by });
      });
    }

    const labels = activeGens.map((g) => ({
      gen: g,
      y: 44 + rowIndexByGen[g] * ROW_GAP + CARD_H / 2,
      text: filter === 'side' ? '' : `Gen ${g}`,
    }));

    return {
      nodes: positioned,
      marriages: marriageLines,
      edges: orthoEdges,
      siblingBadges: badges,
      canvasW: totalW,
      canvasH: totalH,
      genLabels: labels,
    };
  }, [visiblePersons, data.persons, filter, showCandidates, showSiblings]);

  // Умное центрирование и fit-to-screen под размер контейнера
  const fitToScreen = useCallback(() => {
    const el = canvasRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const scaleX = (rect.width - 40) / canvasW;
    const scaleY = (rect.height - 40) / canvasH;
    const fitted = Math.min(0.92, Math.max(0.56, +Math.min(scaleX, scaleY).toFixed(2)));
    setScale(fitted);
    setPan({
      x: Math.max(12, (rect.width - canvasW * fitted) / 2),
      y: Math.max(12, (rect.height - canvasH * fitted) / 2),
    });
  }, [canvasW, canvasH]);

  useEffect(() => {
    fitToScreen();
  }, [fitToScreen]);

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] select-none">
      {/* Панель фильтров и управления */}
      <div className="border-b border-[var(--border)] bg-[var(--surface)] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 z-10">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['all', 'Все ветки'],
              ['vadym', 'Линия Вадима'],
              ['tetiana', 'Линия Татьяны'],
              ['bovda', 'Казаки Бовда (6 пок.)'],
              ['side', 'Боковые ветки'],
            ] as Array<[TreeFilter, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => handleFilterChange(id)}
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

        <div className="flex flex-wrap items-center gap-2">
          {filter !== 'side' && (
            <button
              type="button"
              onClick={() => setShowSiblings((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                showSiblings
                  ? 'border-[#1B6B4A] bg-[#1B6B4A]/10 text-[#1B6B4A]'
                  : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--muted)]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>{showSiblings ? 'Скрыть братьев и сестёр' : 'Показать братьев и сестёр'}</span>
            </button>
          )}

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
            onClick={fitToScreen}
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
          {/* Подписи поколений */}
          {genLabels.map(
            (gl) =>
              gl.text && (
                <div
                  key={gl.gen}
                  style={{ top: gl.y - 10, left: 10 }}
                  className="absolute text-[11px] font-mono font-semibold text-[var(--muted)]/70 pointer-events-none"
                >
                  {gl.text}
                </div>
              )
          )}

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

          {/* Бейджи +N скрытых братьев и сестёр */}
          {siblingBadges.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setShowSiblings(true)}
              style={{ left: b.x - 16, top: b.y }}
              title="Показать братьев и сестёр"
              className="absolute z-10 w-8 h-5 rounded-full bg-[var(--surface)] border border-[#1B6B4A]/60 text-[10px] font-mono font-bold text-[#1B6B4A] hover:bg-[#1B6B4A] hover:text-white transition shadow-sm cursor-pointer flex items-center justify-center"
            >
              +{b.count}
            </button>
          ))}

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
