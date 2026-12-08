import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Crosshair,
  Eye,
  EyeOff,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  Users,
} from 'lucide-react';
import type { FamilyData, Person } from '../types';
import type { TreeFilter } from './OverviewTab';
import { describeRelation, findRelationPath } from '../utils/relationPath';
import {
  formatCompactName,
  formatLifeYears,
  getInitials,
  pluralizeGenerations,
  splitCardName,
} from '../utils/personFormat';

export type TreeViewMode = 'ancestors' | 'descendants' | 'pedigree' | 'relation';

interface TreeTabProps {
  data: FamilyData;
  filter: TreeFilter;
  onChangeFilter: (f: TreeFilter) => void;
  mode: TreeViewMode;
  onChangeMode: (m: TreeViewMode) => void;
  rootId: string;
  onChangeRootId: (id: string) => void;
  relationFromId: string;
  relationToId: string;
  onChangeRelationPair: (fromId: string, toId: string) => void;
  selectedPersonId: string | null;
  onSelectPerson: (person: Person) => void;
}

interface PositionedNode {
  person: Person;
  x: number;
  y: number;
  w: number;
  h: number;
  gen: number;
  roleLabel?: string;
  isRoot?: boolean;
}

interface MarriageLine {
  id: string;
  p1: string;
  p2: string;
  x1: number;
  x2: number;
  y: number;
  isCandidate: boolean;
}

interface OrthoEdge {
  id: string;
  relatedIds: string[];
  d: string;
  isCandidate: boolean;
  pillText?: string;
  pillX?: number;
  pillY?: number;
}

interface SiblingBadge {
  id: string;
  count: number;
  x: number;
  y: number;
}

const SOFA_W = 206;
const SOFA_H = 66;
const LADDER_W = 228;
const LADDER_H = 74;
const SPOUSE_GAP = 12;
const SIBLING_GAP = 18;
const FAMILY_GAP = 38;
const SUBTREE_GAP = 12;
const ROW_GAP = 96;
const LADDER_STEP_X = 128;
const LADDER_STEP_Y = 86;
const MIN_AUTO_FIT_SCALE = 0.72;
const OVERFLOW_AUTO_SCALE = 0.85;
const COUPLE_ROOT_ID = '__COUPLE__';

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

const SIDE_BRANCH_IDS = new Set<string>([
  'M:P-0011', 'M:P-0013', 'M:P-0012',
  'T:P-0012',
  'M:P-0051', 'M:P-0044',
]);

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

const MODE_OPTIONS: Array<{ id: TreeViewMode; label: string }> = [
  { id: 'ancestors', label: 'Дерево' },
  { id: 'descendants', label: 'Потомки' },
  { id: 'pedigree', label: 'Родословная' },
  { id: 'relation', label: 'Связь' },
];

function buildOrthoCurve(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  midY: number,
  r = 7,
): string {
  const dx = x2 - x1;
  if (Math.abs(dx) < 1) return `M ${x1} ${y1} V ${y2}`;
  const dirX = dx > 0 ? 1 : -1;
  const dirY1 = midY >= y1 ? 1 : -1;
  const dirY2 = y2 >= midY ? 1 : -1;
  const cr = Math.min(r, Math.abs(dx) / 2, Math.abs(midY - y1), Math.abs(y2 - midY));
  if (cr < 1) return `M ${x1} ${y1} V ${midY} H ${x2} V ${y2}`;
  return [
    `M ${x1} ${y1}`,
    `V ${midY - dirY1 * cr}`,
    `Q ${x1} ${midY} ${x1 + dirX * cr} ${midY}`,
    `H ${x2 - dirX * cr}`,
    `Q ${x2} ${midY} ${x2} ${midY + dirY2 * cr}`,
    `V ${y2}`,
  ].join(' ');
}

function getMaxAncestorDepth(startId: string, byId: Record<string, Person>): number {
  const visited = new Set<string>();
  const walk = (id: string, depth: number): number => {
    if (visited.has(id)) return depth;
    visited.add(id);
    const p = byId[id];
    if (!p) return depth;
    let best = depth;
    if (p.fatherId && byId[p.fatherId]) best = Math.max(best, walk(p.fatherId, depth + 1));
    if (p.motherId && byId[p.motherId]) best = Math.max(best, walk(p.motherId, depth + 1));
    return best;
  };
  return walk(startId, 1);
}

function findDeepestDescendantRoot(startId: string, byId: Record<string, Person>): string {
  const start = byId[startId];
  if (start && start.childrenIds.some((cid) => Boolean(byId[cid]))) {
    return startId;
  }
  // Поднимаемся вверх к предкам этого корня и выбираем самого глубокого предка с детьми
  const ancestors: Array<{ id: string; depth: number }> = [];
  const seen = new Set<string>();
  const queue: Array<{ id: string; depth: number }> = [{ id: startId, depth: 0 }];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (seen.has(cur.id)) continue;
    seen.add(cur.id);
    const p = byId[cur.id];
    if (!p) continue;
    if (p.childrenIds.some((cid) => Boolean(byId[cid]))) {
      ancestors.push(cur);
    }
    if (p.fatherId && byId[p.fatherId]) queue.push({ id: p.fatherId, depth: cur.depth + 1 });
    if (p.motherId && byId[p.motherId]) queue.push({ id: p.motherId, depth: cur.depth + 1 });
  }
  if (ancestors.length === 0) return 'FAT:BOVDA_NIKIFOR';
  ancestors.sort((a, b) => b.depth - a.depth);
  return ancestors[0].id;
}

interface ContourBlock {
  xByKey: Record<string, number>;
  leftC: Record<number, number>;
  rightC: Record<number, number>;
}

function makeLeafBlock(key: string, depth: number): ContourBlock {
  return {
    xByKey: { [key]: 0 },
    leftC: { [depth]: 0 },
    rightC: { [depth]: SOFA_W },
  };
}

function shiftBlock(block: ContourBlock, dx: number): ContourBlock {
  const xByKey: Record<string, number> = {};
  for (const [k, v] of Object.entries(block.xByKey)) xByKey[k] = v + dx;
  const leftC: Record<number, number> = {};
  for (const [d, v] of Object.entries(block.leftC)) leftC[Number(d)] = v + dx;
  const rightC: Record<number, number> = {};
  for (const [d, v] of Object.entries(block.rightC)) rightC[Number(d)] = v + dx;
  return { xByKey, leftC, rightC };
}

/** Сдвигает right вправо на минимально допустимый по всем общим поколениям зазор >= gap. */
function mergeAdjacentBlocks(left: ContourBlock, right: ContourBlock, gap: number): ContourBlock {
  let minShift = -Infinity;
  for (const dKey of Object.keys(left.rightC)) {
    const d = Number(dKey);
    if (right.leftC[d] !== undefined) {
      minShift = Math.max(minShift, left.rightC[d] + gap - right.leftC[d]);
    }
  }
  if (minShift === -Infinity) {
    const maxR = Math.max(...Object.values(left.rightC));
    const minL = Math.min(...Object.values(right.leftC));
    minShift = maxR + gap - minL;
  }
  const shiftedRight = shiftBlock(right, minShift);
  const leftC: Record<number, number> = { ...left.leftC };
  const rightC: Record<number, number> = { ...left.rightC };
  for (const [dKey, val] of Object.entries(shiftedRight.leftC)) {
    const d = Number(dKey);
    leftC[d] = leftC[d] !== undefined ? Math.min(leftC[d], val) : val;
  }
  for (const [dKey, val] of Object.entries(shiftedRight.rightC)) {
    const d = Number(dKey);
    rightC[d] = rightC[d] !== undefined ? Math.max(rightC[d], val) : val;
  }
  return {
    xByKey: { ...left.xByKey, ...shiftedRight.xByKey },
    leftC,
    rightC,
  };
}

export function TreeTab({
  data,
  filter,
  onChangeFilter,
  mode,
  onChangeMode,
  rootId,
  onChangeRootId,
  relationFromId,
  relationToId,
  onChangeRelationPair,
  selectedPersonId,
  onSelectPerson,
}: TreeTabProps) {
  const [showCandidates, setShowCandidates] = useState(false);
  const [showSiblings, setShowSiblings] = useState(false);
  const [maxGenDepth, setMaxGenDepth] = useState<number>(6);
  const [isGrowing, setIsGrowing] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [scale, setScale] = useState(0.85);
  const [pan, setPan] = useState({ x: 40, y: 40 });
  const [isDragging, setIsDragging] = useState(false);

  const canvasRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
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

  const personsById = useMemo(() => {
    const map: Record<string, Person> = {};
    data.persons.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [data.persons]);

  const rootOptions = useMemo(() => {
    const core = data.persons.filter((p) => p.layer !== 3);
    return [...core].sort((a, b) => a.fullName.localeCompare(b.fullName, 'ru'));
  }, [data.persons]);

  const effectiveDescendantRootId = useMemo(() => {
    if (mode !== 'descendants') return rootId;
    const baseId = rootId === COUPLE_ROOT_ID ? 'M:P-0016' : rootId;
    return findDeepestDescendantRoot(baseId, personsById);
  }, [mode, rootId, personsById]);

  const maxDepthAvailable = useMemo(() => {
    if (mode === 'ancestors') {
      if (rootId === COUPLE_ROOT_ID) {
        return Math.max(
          getMaxAncestorDepth('M:P-0016', personsById),
          getMaxAncestorDepth('T:P-0001', personsById),
        );
      }
      return Math.max(2, getMaxAncestorDepth(rootId, personsById));
    }
    if (mode === 'descendants') {
      const seen = new Set<string>();
      const walk = (id: string, d: number): number => {
        if (seen.has(id)) return d;
        seen.add(id);
        const p = personsById[id];
        if (!p) return d;
        let best = d;
        p.childrenIds.forEach((cid) => {
          if (personsById[cid]) best = Math.max(best, walk(cid, d + 1));
        });
        return best;
      };
      return Math.max(2, walk(effectiveDescendantRootId, 1));
    }
    return 6;
  }, [mode, rootId, effectiveDescendantRootId, personsById]);

  useEffect(() => {
    setIsGrowing(false);
    setMaxGenDepth(maxDepthAvailable);
  }, [mode, rootId, maxDepthAvailable]);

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

  useEffect(() => {
    if (!isGrowing) return;
    const timer = window.setInterval(() => {
      setMaxGenDepth((prev) => {
        if (prev >= maxDepthAvailable) {
          setIsGrowing(false);
          return maxDepthAvailable;
        }
        return prev + 1;
      });
    }, 700);
    return () => window.clearInterval(timer);
  }, [isGrowing, maxDepthAvailable]);

  // Режим "Связь" — кратчайший путь
  const relationPath = useMemo(() => {
    if (mode !== 'relation') return null;
    return findRelationPath(relationFromId, relationToId, personsById);
  }, [mode, relationFromId, relationToId, personsById]);

  const relationSummary = useMemo(() => describeRelation(relationPath), [relationPath]);

  // Вычисление раскладки для всех 4 режимов
  const layout = useMemo(() => {
    // 1. РЕЖИМ "СВЯЗЬ" — ДИАГОНАЛЬНАЯ ЛЕСТНИЦА (снизу-влево вверх-вправо)
    if (mode === 'relation') {
      if (!relationPath || relationPath.length === 0) {
        return {
          nodes: [] as PositionedNode[],
          marriages: [] as MarriageLine[],
          edges: [] as OrthoEdge[],
          siblingBadges: [] as SiblingBadge[],
          canvasW: 600,
          canvasH: 360,
          focusX: 300,
          focusY: 180,
          visibleCount: 0,
          genCount: 0,
          minYear: null as number | null,
        };
      }
      const len = relationPath.length;
      const nodes: PositionedNode[] = [];
      const edges: OrthoEdge[] = [];

      relationPath.forEach((step, idx) => {
        const x = 40 + idx * LADDER_STEP_X;
        const y = 30 + (len - 1 - idx) * LADDER_STEP_Y;
        nodes.push({
          person: step.person,
          x,
          y,
          w: LADDER_W,
          h: LADDER_H,
          gen: idx,
          roleLabel: step.stepRoleLabel,
          isRoot: idx === 0,
        });
      });

      for (let i = 0; i < nodes.length - 1; i++) {
        const cur = nodes[i];
        const nxt = nodes[i + 1];
        const sx = cur.x + 48;
        const sy = cur.y;
        const ex = nxt.x;
        const ey = nxt.y + LADDER_H / 2;
        const r = Math.min(8, Math.abs(ex - sx) / 2, Math.abs(sy - ey) / 2);
        const d = `M ${sx} ${sy} V ${ey + r} Q ${sx} ${ey} ${sx + r} ${ey} H ${ex}`;
        edges.push({
          id: `rel-edge-${cur.person.id}-${nxt.person.id}`,
          relatedIds: [cur.person.id, nxt.person.id],
          d,
          isCandidate: cur.person.layer === 2 || nxt.person.layer === 2,
        });
      }

      const years = nodes.map((n) => n.person.birthYear).filter((y): y is number => y !== null);
      const cw = Math.max(460, 80 + (len - 1) * LADDER_STEP_X + LADDER_W);
      const ch = Math.max(300, 60 + (len - 1) * LADDER_STEP_Y + LADDER_H);
      return {
        nodes,
        marriages: [] as MarriageLine[],
        edges,
        siblingBadges: [] as SiblingBadge[],
        canvasW: cw,
        canvasH: ch,
        focusX: cw / 2,
        focusY: ch / 2,
        visibleCount: nodes.length,
        genCount: nodes.length,
        minYear: years.length > 0 ? Math.min(...years) : null,
      };
    }

    // 2. РЕЖИМ "ДЕРЕВО" — КОНТУРНАЯ ПИРАМИДА ПРЕДКОВ СНИЗУ ВВЕРХ
    if (mode === 'ancestors') {
      const isCoupleRoot = rootId === COUPLE_ROOT_ID;
      const root = isCoupleRoot
        ? personsById['M:P-0016']
        : personsById[rootId] || personsById['M:P-0016'] || data.persons[0];
      if (!root) {
        return {
          nodes: [] as PositionedNode[],
          marriages: [] as MarriageLine[],
          edges: [] as OrthoEdge[],
          siblingBadges: [] as SiblingBadge[],
          canvasW: 600,
          canvasH: 400,
          focusX: 300,
          focusY: 200,
          visibleCount: 0,
          genCount: 0,
          minYear: null as number | null,
        };
      }

      interface AncestorItem {
        nodeKey: string;
        person: Person;
        depth: number;
        fatherKey?: string;
        motherKey?: string;
      }

      const itemsByKey: Record<string, AncestorItem> = {};
      const buildTree = (
        pid: string,
        depth: number,
        keyPrefix: string,
        branchVisited: Set<string>,
      ): string | undefined => {
        if (depth >= maxGenDepth) return undefined;
        if (branchVisited.has(pid)) return undefined;
        const p = personsById[pid];
        if (!p || p.layer === 3) return undefined;
        const nextVisited = new Set(branchVisited);
        nextVisited.add(pid);

        const nodeKey = `${keyPrefix}:${pid}`;
        const fKey = p.fatherId
          ? buildTree(p.fatherId, depth + 1, `${keyPrefix}F`, nextVisited)
          : undefined;
        const mKey = p.motherId
          ? buildTree(p.motherId, depth + 1, `${keyPrefix}M`, nextVisited)
          : undefined;
        itemsByKey[nodeKey] = {
          nodeKey,
          person: p,
          depth,
          fatherKey: fKey,
          motherKey: mKey,
        };
        return nodeKey;
      };

      const layoutBlock = (key: string): ContourBlock => {
        const it = itemsByKey[key];
        if (!it) return { xByKey: {}, leftC: {}, rightC: {} };
        if (it.fatherKey && it.motherKey) {
          const fBlk = layoutBlock(it.fatherKey);
          const mBlk = layoutBlock(it.motherKey);
          const merged = mergeAdjacentBlocks(fBlk, mBlk, SUBTREE_GAP);
          const selfX =
            (merged.xByKey[it.fatherKey] + merged.xByKey[it.motherKey]) / 2;
          return {
            xByKey: { ...merged.xByKey, [key]: selfX },
            leftC: { ...merged.leftC, [it.depth]: selfX },
            rightC: { ...merged.rightC, [it.depth]: selfX + SOFA_W },
          };
        }
        if (it.fatherKey || it.motherKey) {
          const childKey = (it.fatherKey || it.motherKey)!;
          const pBlk = layoutBlock(childKey);
          const selfX = pBlk.xByKey[childKey];
          return {
            xByKey: { ...pBlk.xByKey, [key]: selfX },
            leftC: { ...pBlk.leftC, [it.depth]: selfX },
            rightC: { ...pBlk.rightC, [it.depth]: selfX + SOFA_W },
          };
        }
        return makeLeafBlock(key, it.depth);
      };

      let finalBlock: ContourBlock;
      let rootKeyLeft = '';
      let rootKeyRight = '';
      const marriagePairs: Array<[string, string]> = [];

      if (isCoupleRoot && personsById['M:P-0016'] && personsById['T:P-0001']) {
        rootKeyLeft = buildTree('M:P-0016', 0, 'RV', new Set())!;
        rootKeyRight = buildTree('T:P-0001', 0, 'RT', new Set())!;
        const vBlk = layoutBlock(rootKeyLeft);
        const tBlk = layoutBlock(rootKeyRight);
        const combined = mergeAdjacentBlocks(vBlk, tBlk, SUBTREE_GAP);
        // Выравниваем пару Вадим + Татьяна впритык друг к другу по центру между их поддеревьями
        const pairMid =
          (combined.xByKey[rootKeyLeft] + SOFA_W / 2 + combined.xByKey[rootKeyRight] + SOFA_W / 2) /
          2;
        const leftRootX = pairMid - SPOUSE_GAP / 2 - SOFA_W;
        const rightRootX = pairMid + SPOUSE_GAP / 2;
        finalBlock = {
          xByKey: {
            ...combined.xByKey,
            [rootKeyLeft]: leftRootX,
            [rootKeyRight]: rightRootX,
          },
          leftC: { ...combined.leftC, 0: leftRootX },
          rightC: { ...combined.rightC, 0: rightRootX + SOFA_W },
        };
        marriagePairs.push([rootKeyLeft, rootKeyRight]);
      } else {
        rootKeyLeft = buildTree(root.id, 0, 'R', new Set())!;
        finalBlock = layoutBlock(rootKeyLeft);
      }

      const allItems = Object.values(itemsByKey);
      const maxD = allItems.length > 0 ? Math.max(...allItems.map((it) => it.depth)) : 0;
      const xs = Object.values(finalBlock.xByKey);
      const minX = xs.length ? Math.min(...xs) : 0;
      const maxX = xs.length ? Math.max(...xs) + SOFA_W : SOFA_W;
      const shiftX = 24 - minX;

      const nodesByKey: Record<string, PositionedNode> = {};
      const nodes: PositionedNode[] = [];
      allItems.forEach((it) => {
        const x = (finalBlock.xByKey[it.nodeKey] ?? 0) + shiftX;
        const y = 30 + (maxD - it.depth) * ROW_GAP;
        const node: PositionedNode = {
          person: it.person,
          x,
          y,
          w: SOFA_W,
          h: SOFA_H,
          gen: it.depth,
          isRoot: it.nodeKey === rootKeyLeft || it.nodeKey === rootKeyRight,
        };
        nodesByKey[it.nodeKey] = node;
        nodes.push(node);
      });

      const marriageLines: MarriageLine[] = marriagePairs
        .filter(([k1, k2]) => Boolean(nodesByKey[k1] && nodesByKey[k2]))
        .map(([k1, k2]) => {
          const left = nodesByKey[k1];
          const right = nodesByKey[k2];
          return {
            id: `anc-mar-${k1}-${k2}`,
            p1: left.person.id,
            p2: right.person.id,
            x1: left.x + SOFA_W,
            x2: right.x,
            y: left.y + SOFA_H / 2,
            isCandidate: false,
          };
        });

      const edges: OrthoEdge[] = [];
      allItems.forEach((it) => {
        const child = nodesByKey[it.nodeKey];
        const fNode = it.fatherKey ? nodesByKey[it.fatherKey] : undefined;
        const mNode = it.motherKey ? nodesByKey[it.motherKey] : undefined;
        if (!fNode && !mNode) return;

        const targetX = child.x + SOFA_W / 2;
        const targetY = child.y;
        const parentBottom = (fNode || mNode)!.y + SOFA_H;
        const midY = parentBottom + (targetY - parentBottom) / 2;

        if (fNode) {
          const isBridge = child.person.id === 'M:P-0009' && fNode.person.isCandidateBridge;
          edges.push({
            id: `anc-f-${it.nodeKey}`,
            relatedIds: [child.person.id, fNode.person.id],
            d: buildOrthoCurve(fNode.x + SOFA_W / 2, fNode.y + SOFA_H, targetX, targetY, midY, 7),
            isCandidate: child.person.layer === 2 || fNode.person.layer === 2 || Boolean(isBridge),
            pillText: isBridge ? '+6 пок.' : undefined,
            pillX: isBridge ? (fNode.x + SOFA_W / 2 + targetX) / 2 : undefined,
            pillY: isBridge ? midY : undefined,
          });
        }
        if (mNode) {
          edges.push({
            id: `anc-m-${it.nodeKey}`,
            relatedIds: [child.person.id, mNode.person.id],
            d: buildOrthoCurve(mNode.x + SOFA_W / 2, mNode.y + SOFA_H, targetX, targetY, midY, 7),
            isCandidate: child.person.layer === 2 || mNode.person.layer === 2,
          });
        }
      });

      const years = nodes.map((n) => n.person.birthYear).filter((y): y is number => y !== null);
      const cw = Math.max(420, maxX - minX + 48);
      const ch = Math.max(260, (maxD + 1) * ROW_GAP + 20);
      const lr = nodesByKey[rootKeyLeft];
      const rr = rootKeyRight ? nodesByKey[rootKeyRight] : undefined;
      const focusX = lr && rr ? (lr.x + rr.x + SOFA_W) / 2 : lr ? lr.x + SOFA_W / 2 : cw / 2;
      const focusY = lr ? lr.y + SOFA_H / 2 : ch / 2;

      return {
        nodes,
        marriages: marriageLines,
        edges,
        siblingBadges: [] as SiblingBadge[],
        canvasW: cw,
        canvasH: ch,
        focusX,
        focusY,
        visibleCount: nodes.length,
        genCount: maxD + 1,
        minYear: years.length > 0 ? Math.min(...years) : null,
      };
    }

    // 3. РЕЖИМ "ПОТОМКИ" — КОНТУРНАЯ СБАЛАНСИРОВАННАЯ УКЛАДКА СВЕРХУ ВНИЗ
    if (mode === 'descendants') {
      const root = personsById[effectiveDescendantRootId] || personsById['FAT:BOVDA_NIKIFOR'];
      if (!root) {
        return {
          nodes: [] as PositionedNode[],
          marriages: [] as MarriageLine[],
          edges: [] as OrthoEdge[],
          siblingBadges: [] as SiblingBadge[],
          canvasW: 600,
          canvasH: 400,
          focusX: 300,
          focusY: 200,
          visibleCount: 0,
          genCount: 0,
          minYear: null as number | null,
        };
      }

      interface DescItem {
        id: string;
        person: Person;
        depth: number;
        childIds: string[];
      }
      const itemsById: Record<string, DescItem> = {};
      const seen = new Set<string>();

      const buildDesc = (pid: string, depth: number): boolean => {
        if (depth >= maxGenDepth || seen.has(pid)) return false;
        const p = personsById[pid];
        if (!p || p.layer === 3) return false;
        seen.add(pid);

        const validKids: string[] = [];
        p.childrenIds.forEach((cid) => {
          if (buildDesc(cid, depth + 1)) {
            validKids.push(cid);
          }
        });
        itemsById[pid] = {
          id: pid,
          person: p,
          depth,
          childIds: validKids,
        };
        return true;
      };

      buildDesc(root.id, 0);

      const layoutDescBlock = (id: string): ContourBlock => {
        const it = itemsById[id];
        if (!it) return { xByKey: {}, leftC: {}, rightC: {} };
        if (it.childIds.length === 0) {
          return makeLeafBlock(id, it.depth);
        }
        let merged = layoutDescBlock(it.childIds[0]);
        for (let i = 1; i < it.childIds.length; i++) {
          merged = mergeAdjacentBlocks(merged, layoutDescBlock(it.childIds[i]), SIBLING_GAP);
        }
        const firstX = merged.xByKey[it.childIds[0]];
        const lastX = merged.xByKey[it.childIds[it.childIds.length - 1]];
        const selfX = (firstX + lastX) / 2;
        return {
          xByKey: { ...merged.xByKey, [id]: selfX },
          leftC: { ...merged.leftC, [it.depth]: selfX },
          rightC: { ...merged.rightC, [it.depth]: selfX + SOFA_W },
        };
      };

      const descBlock = layoutDescBlock(root.id);
      const allItems = Object.values(itemsById);
      const maxD = allItems.length > 0 ? Math.max(...allItems.map((it) => it.depth)) : 0;
      const xs = Object.values(descBlock.xByKey);
      const minX = xs.length ? Math.min(...xs) : 0;
      const maxX = xs.length ? Math.max(...xs) + SOFA_W : SOFA_W;
      const shiftX = 36 - minX;

      const nodesById: Record<string, PositionedNode> = {};
      const nodes: PositionedNode[] = [];
      allItems.forEach((it) => {
        const x = (descBlock.xByKey[it.id] ?? 0) + shiftX;
        const y = 30 + it.depth * ROW_GAP;
        const node: PositionedNode = {
          person: it.person,
          x,
          y,
          w: SOFA_W,
          h: SOFA_H,
          gen: it.depth,
          isRoot: it.id === root.id,
        };
        nodesById[it.id] = node;
        nodes.push(node);
      });

      const edges: OrthoEdge[] = [];
      allItems.forEach((it) => {
        const pNode = nodesById[it.id];
        if (!pNode || it.childIds.length === 0) return;
        const px = pNode.x + SOFA_W / 2;
        const py = pNode.y + SOFA_H;
        const firstChild = nodesById[it.childIds[0]];
        const midY = py + (firstChild.y - py) / 2;

        it.childIds.forEach((cid) => {
          const cNode = nodesById[cid];
          if (!cNode) return;
          edges.push({
            id: `desc-${it.id}-${cid}`,
            relatedIds: [it.id, cid],
            d: buildOrthoCurve(px, py, cNode.x + SOFA_W / 2, cNode.y, midY, 7),
            isCandidate: pNode.person.layer === 2 || cNode.person.layer === 2,
          });
        });
      });

      const years = nodes.map((n) => n.person.birthYear).filter((y): y is number => y !== null);
      const cw = Math.max(420, maxX - minX + 48);
      const ch = Math.max(260, (maxD + 1) * ROW_GAP + 20);
      const rootNode = nodesById[root.id];
      return {
        nodes,
        marriages: [] as MarriageLine[],
        edges,
        siblingBadges: [] as SiblingBadge[],
        canvasW: cw,
        canvasH: ch,
        focusX: rootNode ? rootNode.x + SOFA_W / 2 : cw / 2,
        focusY: ch / 2,
        visibleCount: nodes.length,
        genCount: maxD + 1,
        minYear: years.length > 0 ? Math.min(...years) : null,
      };
    }

    // 4. РЕЖИМ "РОДОСЛОВНАЯ" — ПОЛНАЯ МНОГОВЕТОЧНАЯ КАРТА ВСЕХ ВЕТОК И БОКОВЫХ УЗЛОВ
    const visiblePersons = data.persons.filter((p) => {
      if (p.layer === 3) return false;
      if ((GEN_OF[p.id] ?? 0) > maxGenDepth - 1) return false;
      if (filter === 'side') {
        if (!SIDE_BRANCH_IDS.has(p.id)) return false;
        if (!showCandidates && p.layer === 2) return false;
        return true;
      }
      if (SIDE_BRANCH_IDS.has(p.id)) return false;
      if (!showCandidates && p.layer === 2 && !p.isCandidateBridge) return false;
      if (!showSiblings && !DIRECT_ANCESTORS.has(p.id)) return false;
      if (filter === 'vadym') return p.line === 'vadym' || p.line === 'both';
      if (filter === 'tetiana') return p.line === 'tetiana' || p.line === 'both';
      if (filter === 'bovda') return p.branch === 'volkova_bovda' || p.id === 'M:P-0009' || p.id === 'M:P-0016';
      return true;
    });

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
      const cols = visiblePersons.filter((p) => p.id !== 'M:P-0012');
      let cx = 60;
      cols.forEach((p) => {
        personX[p.id] = cx;
        if (p.id === 'M:P-0011') personX['M:P-0012'] = cx;
        cx += SOFA_W + (p.id === 'M:P-0011' ? SPOUSE_GAP : FAMILY_GAP);
      });
    } else if (!showSiblings) {
      const buildPedBlock = (pid: string, visited: Set<string>): ContourBlock => {
        const p = visibleById[pid];
        if (!p || visited.has(pid)) return { xByKey: {}, leftC: {}, rightC: {} };
        const nextVis = new Set(visited);
        nextVis.add(pid);
        const depth = GEN_OF[pid] ?? 0;
        const hasF = Boolean(p.fatherId && visibleById[p.fatherId] && !nextVis.has(p.fatherId));
        const hasM = Boolean(p.motherId && visibleById[p.motherId] && !nextVis.has(p.motherId));
        if (hasF && hasM) {
          const fBlk = buildPedBlock(p.fatherId!, nextVis);
          const mBlk = buildPedBlock(p.motherId!, nextVis);
          const merged = mergeAdjacentBlocks(fBlk, mBlk, SUBTREE_GAP);
          const selfX = (merged.xByKey[p.fatherId!] + merged.xByKey[p.motherId!]) / 2;
          return {
            xByKey: { ...merged.xByKey, [pid]: selfX },
            leftC: { ...merged.leftC, [depth]: selfX },
            rightC: { ...merged.rightC, [depth]: selfX + SOFA_W },
          };
        }
        if (hasF || hasM) {
          const parId = (hasF ? p.fatherId : p.motherId)!;
          const pBlk = buildPedBlock(parId, nextVis);
          const selfX = pBlk.xByKey[parId] ?? 0;
          return {
            xByKey: { ...pBlk.xByKey, [pid]: selfX },
            leftC: { ...pBlk.leftC, [depth]: selfX },
            rightC: { ...pBlk.rightC, [depth]: selfX + SOFA_W },
          };
        }
        return makeLeafBlock(pid, depth);
      };

      const hasVadym = Boolean(visibleById['M:P-0016']);
      const hasTetiana = Boolean(visibleById['T:P-0001']);
      if (hasVadym && hasTetiana) {
        const vBlk = buildPedBlock('M:P-0016', new Set());
        const tBlk = buildPedBlock('T:P-0001', new Set());
        const merged = mergeAdjacentBlocks(vBlk, tBlk, SUBTREE_GAP);
        const vX = merged.xByKey['M:P-0016'];
        const tX = merged.xByKey['T:P-0001'];
        const pairMid = (vX + SOFA_W / 2 + tX + SOFA_W / 2) / 2;
        Object.assign(personX, merged.xByKey);
        personX['M:P-0016'] = pairMid - SPOUSE_GAP / 2 - SOFA_W;
        personX['T:P-0001'] = pairMid + SPOUSE_GAP / 2;
      } else if (hasVadym) {
        Object.assign(personX, buildPedBlock('M:P-0016', new Set()).xByKey);
      } else if (hasTetiana) {
        Object.assign(personX, buildPedBlock('T:P-0001', new Set()).xByKey);
      }
    } else {
      interface RowUnit {
        ids: string[];
        width: number;
        x: number;
        familyKey: string;
      }
      const assigned = new Set<string>();
      const unitsByGen: Record<number, RowUnit[]> = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [] };
      const getFamKey = (p: Person) => `${p.fatherId || ''}__${p.motherId || ''}`;
      const addUnit = (ids: string[]) => {
        const present = ids.filter((id) => Boolean(visibleById[id]));
        if (present.length === 0) return;
        present.forEach((id) => assigned.add(id));
        const g = GEN_OF[present[0]] ?? 2;
        unitsByGen[g].push({
          ids: present,
          width: present.length * SOFA_W + (present.length - 1) * SPOUSE_GAP,
          x: 0,
          familyKey: getFamKey(visibleById[present[0]]),
        });
      };
      SPOUSE_GROUPS.forEach((grp) => addUnit(grp));
      visiblePersons.forEach((p) => {
        if (!assigned.has(p.id)) addUnit([p.id]);
      });
      Object.values(unitsByGen).forEach((list) =>
        list.sort((a, b) => (ORDER_INDEX[a.ids[0]] ?? 99) - (ORDER_INDEX[b.ids[0]] ?? 99))
      );

      [0, 1, 2, 3, 4, 5].forEach((g) => {
        let cx = 60;
        const list = unitsByGen[g];
        list.forEach((u, idx) => {
          if (idx > 0) {
            const prev = list[idx - 1];
            const sameFam = prev.familyKey !== '__' && prev.familyKey === u.familyKey;
            cx += sameFam ? SIBLING_GAP : FAMILY_GAP;
          }
          u.x = cx;
          u.ids.forEach((id, i) => {
            personX[id] = u.x + i * (SOFA_W + SPOUSE_GAP);
          });
          cx += u.width;
        });
      });

      const syncGenX = (g: number) => {
        unitsByGen[g].forEach((u) => {
          u.ids.forEach((id, i) => {
            personX[id] = u.x + i * (SOFA_W + SPOUSE_GAP);
          });
        });
      };

      const resolveUnits = (units: RowUnit[], getIdealCenter: (u: RowUnit) => number) => {
        if (units.length === 0) return;
        units.forEach((u) => {
          u.x = getIdealCenter(u) - u.width / 2;
        });
        for (let i = 1; i < units.length; i++) {
          const prev = units[i - 1];
          const curr = units[i];
          const sameFam = prev.familyKey !== '__' && prev.familyKey === curr.familyKey;
          const minX = prev.x + prev.width + (sameFam ? SIBLING_GAP : FAMILY_GAP);
          if (curr.x < minX) curr.x = minX;
        }
      };

      for (let iter = 0; iter < 4; iter++) {
        for (let g = 1; g <= 5; g++) {
          resolveUnits(unitsByGen[g], (u) => {
            const kidsCenters: number[] = [];
            u.ids.forEach((pid) => {
              visibleById[pid].childrenIds.forEach((cid) => {
                if (personX[cid] !== undefined) kidsCenters.push(personX[cid] + SOFA_W / 2);
              });
            });
            if (kidsCenters.length > 0) {
              return kidsCenters.reduce((a, b) => a + b, 0) / kidsCenters.length;
            }
            const p0 = visibleById[u.ids[0]];
            if (p0.fatherId && personX[p0.fatherId] !== undefined) {
              return personX[p0.fatherId] + SOFA_W / 2;
            }
            return u.x + u.width / 2;
          });
          syncGenX(g);
        }
        for (let g = 3; g >= 0; g--) {
          resolveUnits(unitsByGen[g], (u) => {
            const parentCenters: number[] = [];
            u.ids.forEach((pid) => {
              const p = visibleById[pid];
              if (p.fatherId && personX[p.fatherId] !== undefined) parentCenters.push(personX[p.fatherId] + SOFA_W / 2);
              if (p.motherId && personX[p.motherId] !== undefined) parentCenters.push(personX[p.motherId] + SOFA_W / 2);
            });
            if (parentCenters.length > 0) {
              return parentCenters.reduce((a, b) => a + b, 0) / parentCenters.length;
            }
            return u.x + u.width / 2;
          });
          syncGenX(g);
        }
      }
    }

    const xs = Object.values(personX);
    const minX = xs.length ? Math.min(...xs) : 0;
    const maxX = xs.length ? Math.max(...xs) + SOFA_W : 800;
    const shift = 24 - minX;
    Object.keys(personX).forEach((k) => {
      personX[k] += shift;
    });

    const positioned: PositionedNode[] = [];
    const posById: Record<string, PositionedNode> = {};
    visiblePersons.forEach((p) => {
      const g = GEN_OF[p.id] ?? 0;
      const y = 30 + (rowIndexByGen[g] ?? 0) * ROW_GAP;
      const node: PositionedNode = {
        person: p,
        x: personX[p.id] ?? 40,
        y,
        w: SOFA_W,
        h: SOFA_H,
        gen: g,
        isRoot: p.id === rootId,
      };
      positioned.push(node);
      posById[p.id] = node;
    });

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
          p1: left.person.id,
          p2: right.person.id,
          x1: left.x + SOFA_W,
          x2: right.x,
          y: left.y + SOFA_H / 2,
          isCandidate: left.person.layer === 2 || right.person.layer === 2,
        });
      }
    });

    const famLaneByRow: Record<number, Record<string, number>> = {};
    const orthoEdges: OrthoEdge[] = [];
    positioned.forEach((childNode) => {
      const p = childNode.person;
      const fNode = p.fatherId ? posById[p.fatherId] : undefined;
      const mNode = p.motherId ? posById[p.motherId] : undefined;
      if (!fNode && !mNode) return;
      const famKey = `${fNode?.person.id || ''}__${mNode?.person.id || ''}`;
      const childGen = GEN_OF[p.id] ?? 0;
      if (!famLaneByRow[childGen]) famLaneByRow[childGen] = {};
      if (famLaneByRow[childGen][famKey] === undefined) {
        famLaneByRow[childGen][famKey] = Object.keys(famLaneByRow[childGen]).length;
      }
      const laneIdx = famLaneByRow[childGen][famKey];
      const laneOffset = ((laneIdx % 5) - 2) * 6;

      let startX = 0;
      let startY = 0;
      let isCand = p.layer === 2;
      const relatedIds = [p.id];
      if (fNode) relatedIds.push(fNode.person.id);
      if (mNode) relatedIds.push(mNode.person.id);

      if (fNode && mNode && Math.abs(fNode.y - mNode.y) < 5) {
        const left = fNode.x < mNode.x ? fNode : mNode;
        const right = fNode.x < mNode.x ? mNode : fNode;
        startX = (left.x + SOFA_W + right.x) / 2;
        startY = left.y + SOFA_H / 2;
        if (fNode.person.layer === 2 || mNode.person.layer === 2) isCand = true;
      } else {
        const parent = fNode || mNode!;
        startX = parent.x + SOFA_W / 2;
        startY = parent.y + SOFA_H;
        if (parent.person.layer === 2) isCand = true;
      }

      const targetX = childNode.x + SOFA_W / 2;
      const targetY = childNode.y;
      const baseMidY = (Math.max(startY, (fNode || mNode)!.y + SOFA_H) + targetY) / 2;
      const midY = baseMidY + laneOffset;
      const isBridge = p.id === 'M:P-0009' && fNode?.person.isCandidateBridge;
      orthoEdges.push({
        id: `ped-edge-${p.id}`,
        relatedIds,
        d: buildOrthoCurve(startX, startY, targetX, targetY, midY, 6),
        isCandidate: isCand || Boolean(isBridge),
        pillText: isBridge ? '+6 пок.' : undefined,
        pillX: isBridge ? (startX + targetX) / 2 : undefined,
        pillY: isBridge ? midY : undefined,
      });
    });

    const badges: SiblingBadge[] = [];
    if (!showSiblings && filter !== 'side') {
      HIDDEN_SIBLINGS_SPEC.forEach((spec) => {
        const parents = spec.parentIds.map((id) => posById[id]).filter(Boolean);
        if (parents.length === 0) return;
        const hiddenVisibleCount = spec.hiddenIds.filter((hid) => {
          const hp = personsById[hid];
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
          bx = (l.x + SOFA_W + r.x) / 2;
          by = l.y + SOFA_H + 8;
        } else {
          bx = parents[0].x + SOFA_W / 2;
          by = parents[0].y + SOFA_H + 8;
        }
        badges.push({ id: spec.id, count: hiddenVisibleCount, x: bx, y: by });
      });
    }

    const years = positioned.map((n) => n.person.birthYear).filter((y): y is number => y !== null);
    const cw = Math.max(760, maxX - minX + 48);
    const ch = Math.max(400, activeGens.length * ROW_GAP + 20);
    const vNode = posById['M:P-0016'];
    const tNode = posById['T:P-0001'];
    const focusX =
      vNode && tNode
        ? (vNode.x + tNode.x + SOFA_W) / 2
        : vNode
        ? vNode.x + SOFA_W / 2
        : tNode
        ? tNode.x + SOFA_W / 2
        : cw / 2;
    const focusY = vNode ? vNode.y + SOFA_H / 2 : ch - 80;
    return {
      nodes: positioned,
      marriages: marriageLines,
      edges: orthoEdges,
      siblingBadges: badges,
      canvasW: cw,
      canvasH: ch,
      focusX,
      focusY,
      visibleCount: positioned.length,
      genCount: activeGens.length,
      minYear: years.length > 0 ? Math.min(...years) : null,
    };
  }, [
    mode,
    rootId,
    effectiveDescendantRootId,
    maxGenDepth,
    filter,
    showCandidates,
    showSiblings,
    relationPath,
    data.persons,
    personsById,
  ]);

  const relatedSet = useMemo(() => {
    if (!hoveredId) return null;
    const p = personsById[hoveredId];
    if (!p) return null;
    const set = new Set<string>([p.id]);
    if (p.fatherId) set.add(p.fatherId);
    if (p.motherId) set.add(p.motherId);
    p.spouseIds.forEach((id) => set.add(id));
    p.childrenIds.forEach((id) => set.add(id));
    return set;
  }, [hoveredId, personsById]);

  // Авто-зум с жёстким полом MIN_AUTO_FIT_SCALE = 0.72 (при переполнении — 85% с фокусом на центре рода)
  const applySmartFit = useCallback(() => {
    const el = canvasRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const topPad = 76;
    const bottomPad = 82;
    const sidePad = 16;
    const availW = Math.max(240, rect.width - sidePad * 2);
    const availH = Math.max(220, rect.height - topPad - bottomPad);

    const scaleX = availW / layout.canvasW;
    const scaleY = availH / layout.canvasH;
    const maxCap = mode === 'relation' ? 1.12 : 1.02;
    const rawFit = +Math.min(scaleX, scaleY).toFixed(3);

    if (rawFit >= MIN_AUTO_FIT_SCALE) {
      const fitted = Math.min(maxCap, rawFit);
      setScale(fitted);
      setPan({
        x: (rect.width - layout.canvasW * fitted) / 2,
        y: topPad + (availH - layout.canvasH * fitted) / 2,
      });
    } else {
      const chosen = OVERFLOW_AUTO_SCALE;
      const fx = layout.focusX ?? layout.canvasW / 2;
      const scaledH = layout.canvasH * chosen;
      const panY =
        scaledH <= availH
          ? topPad + (availH - scaledH) / 2
          : Math.min(topPad, rect.height - bottomPad - scaledH);
      setScale(chosen);
      setPan({
        x: rect.width / 2 - fx * chosen,
        y: panY,
      });
    }
  }, [layout.canvasW, layout.canvasH, layout.focusX, mode]);

  // Явный клик по кнопке "Вписать всё": помещает весь граф без нижнего порога
  const fitToScreen = useCallback(() => {
    const el = canvasRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const topPad = 76;
    const bottomPad = 82;
    const sidePad = 32;
    const availW = Math.max(200, rect.width - sidePad * 2);
    const availH = Math.max(200, rect.height - topPad - bottomPad);

    const scaleX = availW / layout.canvasW;
    const scaleY = availH / layout.canvasH;
    const maxCap = mode === 'relation' ? 1.12 : 1.02;
    const fitted = Math.min(maxCap, Math.max(0.35, +Math.min(scaleX, scaleY).toFixed(3)));
    setScale(fitted);
    setPan({
      x: (rect.width - layout.canvasW * fitted) / 2,
      y: topPad + (availH - layout.canvasH * fitted) / 2,
    });
  }, [layout.canvasW, layout.canvasH, mode]);

  useEffect(() => {
    applySmartFit();
  }, [applySmartFit]);

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let nextIdx = idx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % MODE_OPTIONS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + MODE_OPTIONS.length) % MODE_OPTIONS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = MODE_OPTIONS.length - 1;
    else return;
    e.preventDefault();
    onChangeMode(MODE_OPTIONS[nextIdx].id);
    tabRefs.current[nextIdx]?.focus();
  };

  const depthLevels = useMemo(() => {
    const levels: number[] = [];
    for (let i = 1; i <= maxDepthAvailable; i += 1) levels.push(i);
    return levels;
  }, [maxDepthAvailable]);

  const fromPerson = personsById[relationFromId];
  const toPerson = personsById[relationToId];

  return (
    <div className="relative h-[calc(100vh-3.5rem)] w-full overflow-hidden select-none bg-[#f4f6f9] dark:bg-[var(--surface)]">
      {/* Едва заметная точечная сетка под белыми карточками */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.22] dark:opacity-[0.16]"
        style={{
          backgroundImage: 'radial-gradient(#94a3b8 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      {/* СЛЕВА ВВЕРХУ ПОВЕРХ ХОЛСТА — ВОЗДУШНЫЙ ЗАГОЛОВОК-СЧЁТЧИК SoFA */}
      <div className="pointer-events-none absolute top-4 left-5 sm:left-7 z-20 max-w-[46vw]">
        {mode === 'relation' ? (
          <>
            <h1 className="text-[22px] sm:text-[24px] font-semibold tracking-tight leading-tight text-[#111827] dark:text-slate-100">
              {relationSummary}
            </h1>
            <p className="text-[14px] text-[#6b7280] dark:text-slate-400 mt-0.5 truncate">
              {fromPerson ? formatCompactName(fromPerson.fullName) : '—'} →{' '}
              {toPerson ? formatCompactName(toPerson.fullName) : '—'}
            </p>
          </>
        ) : (
          <>
            <h1 className="text-[22px] sm:text-[24px] font-semibold tracking-tight leading-tight text-[#111827] dark:text-slate-100">
              {pluralizeGenerations(layout.genCount)}
            </h1>
            <p className="text-[14px] text-[#6b7280] dark:text-slate-400 mt-0.5">
              {layout.minYear ? `от ${layout.minYear} года` : 'XX–XXI вв.'}
              {mode === 'descendants' && personsById[effectiveDescendantRootId]
                ? ` · от ${formatCompactName(personsById[effectiveDescendantRootId].fullName)}`
                : ''}
            </p>
          </>
        )}
      </div>

      {/* СПРАВА ВВЕРХУ ПОВЕРХ ХОЛСТА — NATIVE APPLE-STYLE SEGMENTED CONTROL */}
      <div className="absolute top-4 right-5 sm:right-7 z-20">
        <div
          role="tablist"
          aria-label="Режим отображения дерева"
          className="inline-flex flex-nowrap items-center rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-100/90 dark:bg-slate-800/90 backdrop-blur-md p-1 shadow-sm"
        >
          {MODE_OPTIONS.map((opt, idx) => {
            const active = mode === opt.id;
            return (
              <button
                key={opt.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                onClick={() => onChangeMode(opt.id)}
                className={`relative rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${
                  active
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white font-semibold shadow-xs border border-slate-200/80 dark:border-slate-600 after:content-[""] after:absolute after:inset-x-3 after:bottom-[2px] after:border-b-2 after:border-blue-500'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-transparent'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ГЛАВНЫЙ ИНТЕРАКТИВНЫЙ ХОЛСТ */}
      <div
        ref={canvasRef}
        className="h-full w-full relative overflow-hidden overscroll-none cursor-grab active:cursor-grabbing"
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button, select, input')) return;
          setIsDragging(true);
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
          setIsDragging(false);
        }}
        onPointerLeave={() => {
          dragRef.current.active = false;
          setIsDragging(false);
        }}
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
            transformOrigin: '0 0',
            width: layout.canvasW,
            height: layout.canvasH,
          }}
          className={`relative sofa-canvas-stage ${isDragging ? '' : 'sofa-canvas-stage--smooth'}`}
        >
          {/* SVG-ЛИНИИ СВЯЗЕЙ */}
          <svg width={layout.canvasW} height={layout.canvasH} className="absolute inset-0 pointer-events-none">
            {layout.marriages.map((m) => {
              const isHighlighted =
                hoveredId !== null && (m.p1 === hoveredId || m.p2 === hoveredId);
              const opacity = hoveredId === null ? 0.92 : isHighlighted ? 1 : 0.45;
              return (
                <line
                  key={m.id}
                  x1={m.x1}
                  y1={m.y}
                  x2={m.x2}
                  y2={m.y}
                  stroke={isHighlighted ? '#2563eb' : m.isCandidate ? '#64748b' : '#94a3b8'}
                  strokeWidth={isHighlighted ? 2.5 : 2}
                  strokeOpacity={opacity}
                  strokeDasharray={m.isCandidate ? '5 4' : undefined}
                />
              );
            })}

            {layout.edges.map((ed) => {
              const isHighlighted =
                hoveredId !== null && ed.relatedIds.includes(hoveredId);
              const strokeColor = isHighlighted
                ? '#2563eb'
                : ed.isCandidate
                ? '#64748b'
                : '#94a3b8';
              const opacity = hoveredId === null ? (ed.isCandidate ? 0.85 : 0.95) : isHighlighted ? 1 : 0.45;
              return (
                <g key={ed.id}>
                  <path
                    d={ed.d}
                    fill="none"
                    stroke={strokeColor}
                    strokeOpacity={opacity}
                    strokeWidth={isHighlighted ? 2.5 : 2}
                    strokeDasharray={ed.isCandidate ? '5 4' : undefined}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {ed.pillText && ed.pillX !== undefined && ed.pillY !== undefined && (
                    <g transform={`translate(${ed.pillX}, ${ed.pillY})`} opacity={opacity}>
                      <rect
                        x={-28}
                        y={-9}
                        width={56}
                        height={18}
                        rx={9}
                        fill="#f8fafc"
                        stroke="#cbd5e1"
                        strokeWidth={1}
                      />
                      <text
                        textAnchor="middle"
                        y={3.5}
                        fill="#64748b"
                        fontSize={10}
                        fontWeight={600}
                      >
                        {ed.pillText}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>

          {/* БЕЙДЖИ +N В РЕЖИМЕ РОДОСЛОВНОЙ */}
          {layout.siblingBadges.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setShowSiblings(true)}
              style={{ left: b.x - 16, top: b.y }}
              title="Показать братьев и сестёр"
              className="absolute z-10 w-8 h-5 rounded-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-[10px] font-mono font-semibold text-slate-600 dark:text-slate-200 hover:border-blue-400 hover:text-blue-600 transition shadow-xs cursor-pointer flex items-center justify-center"
            >
              +{b.count}
            </button>
          ))}

          {/* КАРТОЧКИ ПЕРСОН (ПОЛНЫЕ ИМЕНА, КОНТРАСТ, ОБЪЁМ) */}
          {layout.nodes.map((node, idx) => {
            const p = node.person;
            const isSelected = p.id === selectedPersonId;
            const isHovered = p.id === hoveredId;
            const isRootCard = Boolean(node.isRoot);
            const isRelated = relatedSet ? relatedSet.has(p.id) : false;
            const dimmed = relatedSet !== null && !isRelated;
            const { primary, secondary } = splitCardName(p.fullName);
            const lifeLabel = formatLifeYears(p, GEN_OF[p.id]);
            const isCandidate = p.layer === 2;

            return (
              <div
                key={`${mode}-${rootId}-${relationFromId}-${relationToId}-${p.id}-${idx}`}
                style={{
                  left: node.x,
                  top: node.y,
                  width: node.w,
                  height: node.h,
                  animationDelay: mode === 'relation' ? `${idx * 90}ms` : `${Math.min(node.gen, 5) * 40}ms`,
                }}
                className="group absolute sofa-card-reveal"
                onMouseEnter={() => setHoveredId(p.id)}
                onMouseLeave={() => setHoveredId(null)}
              >
                <button
                  type="button"
                  title={`${p.fullName}${p.place ? ` • ${p.place}` : ''}`}
                  onClick={() => onSelectPerson(p)}
                  className={`w-full h-full min-w-[205px] max-w-[230px] text-left rounded-xl px-3 py-2.5 flex items-center gap-2.5 transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${
                    dimmed ? 'opacity-[0.68]' : 'opacity-100'
                  } ${
                    isHovered || isRootCard || isSelected
                      ? 'bg-white dark:bg-blue-950/70 border-[1.5px] border-[#2563eb] shadow-[0_4px_12px_rgba(37,99,235,0.16)] -translate-y-0.5'
                      : isRelated
                      ? 'bg-white dark:bg-slate-900 border-[1.5px] border-[#2563eb] shadow-[0_3px_10px_rgba(37,99,235,0.12)]'
                      : isCandidate
                      ? 'bg-[#f8fafc] dark:bg-slate-900/90 border border-dashed border-[#94a3b8] dark:border-slate-600 shadow-[0_2px_6px_rgba(15,23,42,0.05)] hover:border-[#2563eb] hover:shadow-[0_4px_12px_rgba(37,99,235,0.12)]'
                      : 'bg-white dark:bg-slate-900 border border-[#cbd5e1] dark:border-slate-700 shadow-[0_2px_6px_rgba(15,23,42,0.06)] hover:border-[#2563eb] hover:shadow-[0_4px_12px_rgba(37,99,235,0.12)]'
                  }`}
                >
                  {/* 1. Квадратный портрет / аватар 40×40px */}
                  {p.portraitUrl ? (
                    <img
                      src={p.portraitUrl}
                      alt=""
                      loading="lazy"
                      className="w-10 h-10 rounded-lg object-cover object-[50%_15%] border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100"
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className={`w-10 h-10 rounded-lg flex items-center justify-center text-xs font-semibold border shrink-0 ${
                        isRootCard
                          ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-900 dark:border-blue-700 dark:text-blue-200'
                          : 'bg-[#f1f5f9] border-slate-200 dark:bg-slate-800 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {getInitials(p.fullName)}
                    </div>
                  )}

                  {/* 2 + 3. Полное Имя (Отчество), полная Фамилия, годы жизни */}
                  <div className="min-w-0 flex-1">
                    {mode === 'relation' && node.roleLabel && (
                      <div className="text-[10.5px] font-medium text-[#2563eb] dark:text-blue-400 truncate leading-tight mb-0.5">
                        {node.roleLabel}
                      </div>
                    )}
                    <div className="text-[13.5px] font-semibold text-[#0f172a] dark:text-slate-100 leading-tight truncate">
                      {primary}
                    </div>
                    {secondary && (
                      <div className="text-[12.5px] font-medium text-[#334155] dark:text-slate-300 leading-tight truncate mt-0.5">
                        {secondary}
                      </div>
                    )}
                    <div className="text-[11.5px] text-[#64748b] dark:text-slate-400 leading-tight tabular-nums truncate mt-0.5">
                      {lifeLabel}
                    </div>
                  </div>
                </button>

                {/* Деликатная hover-кнопка "Сделать корнем" (не загромождает карточки в покое) */}
                {(mode === 'ancestors' || mode === 'descendants') && p.id !== rootId && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onChangeRootId(p.id);
                    }}
                    title="Сделать корнем"
                    aria-label={`Сделать корнем: ${p.fullName}`}
                    className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 absolute -top-2 -right-2 w-5 h-5 rounded-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 shadow-xs flex items-center justify-center text-slate-500 hover:text-blue-600 hover:border-blue-400 transition cursor-pointer"
                  >
                    <Crosshair className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* КОМПАКТНАЯ ПЛАВАЮЩАЯ КАПСУЛА УПРАВЛЕНИЯ ВНИЗУ ПО ЦЕНТРУ (macOS backdrop-blur) */}
      <div className="pointer-events-none fixed bottom-4 inset-x-0 z-20 flex justify-center px-3">
        <div
          role="toolbar"
          aria-label="Управление холстом древа"
          className="pointer-events-auto max-w-[96vw] overflow-x-auto rounded-2xl border border-slate-200/90 dark:border-slate-700/80 bg-white/88 dark:bg-slate-900/88 backdrop-blur-md shadow-[0_8px_28px_rgba(15,23,42,0.1)] px-3 py-1.5 flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200"
        >
          {mode === 'relation' ? (
            <>
              <div role="group" aria-label="Выбор пары персон" className="flex items-center gap-1.5 shrink-0">
                <label htmlFor="canvas-rel-from" className="text-[11px] font-medium text-slate-500 shrink-0">
                  От:
                </label>
                <select
                  id="canvas-rel-from"
                  value={relationFromId}
                  onChange={(e) => onChangeRelationPair(e.target.value, relationToId)}
                  className="max-w-[210px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-xs font-medium outline-none focus-visible:outline-2 focus-visible:outline-blue-500"
                >
                  {rootOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatCompactName(p.fullName)} {p.birthYear ? `(${p.birthYear})` : ''}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => onChangeRelationPair(relationToId, relationFromId)}
                  title="Поменять местами"
                  aria-label="Поменять персоны местами"
                  className="min-w-[28px] min-h-[28px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <label htmlFor="canvas-rel-to" className="text-[11px] font-medium text-slate-500 shrink-0">
                  К:
                </label>
                <select
                  id="canvas-rel-to"
                  value={relationToId}
                  onChange={(e) => onChangeRelationPair(relationFromId, e.target.value)}
                  className="max-w-[210px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-xs font-medium outline-none focus-visible:outline-2 focus-visible:outline-blue-500"
                >
                  {rootOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatCompactName(p.fullName)} {p.birthYear ? `(${p.birthYear})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <span role="separator" aria-orientation="vertical" className="h-5 w-px bg-slate-200 dark:bg-slate-700 shrink-0" />

              <div role="group" aria-label="Быстрые примеры связи" className="hidden md:flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onChangeRelationPair('M:P-0016', 'FAT:BOVDA_NIKIFOR')}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-[11px] hover:border-blue-400 cursor-pointer whitespace-nowrap"
                >
                  Вадим → Никифор Бовда
                </button>
                <button
                  type="button"
                  onClick={() => onChangeRelationPair('T:P-0001', 'FAT:YANOVSKY_STEPAN')}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-[11px] hover:border-blue-400 cursor-pointer whitespace-nowrap"
                >
                  Татьяна → Степан Яновский
                </button>
              </div>
            </>
          ) : (
            <>
              {/* Выбор корня / ветки */}
              <div role="group" aria-label="Выбор корня дерева" className="flex items-center gap-1.5 shrink-0">
                {(mode === 'ancestors' || mode === 'descendants') ? (
                  <>
                    <label htmlFor="sofa-root-select" className="text-[11px] font-medium text-slate-500 shrink-0">
                      Корень:
                    </label>
                    <select
                      id="sofa-root-select"
                      value={mode === 'descendants' ? effectiveDescendantRootId : rootId}
                      onChange={(e) => onChangeRootId(e.target.value)}
                      className="max-w-[230px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-xs font-medium outline-none focus-visible:outline-2 focus-visible:outline-blue-500"
                    >
                      {mode === 'ancestors' && (
                        <option value={COUPLE_ROOT_ID}>Обе ветки (Вадим + Татьяна)</option>
                      )}
                      {rootOptions
                        .filter((p) => (mode === 'descendants' ? p.childrenIds.length > 0 : true))
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {formatCompactName(p.fullName)} {p.birthYear ? `(${p.birthYear})` : ''}
                          </option>
                        ))}
                    </select>
                  </>
                ) : (
                  <>
                    <select
                      aria-label="Фильтр ветки"
                      value={filter}
                      onChange={(e) => handleFilterChange(e.target.value as TreeFilter)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-xs font-medium outline-none"
                    >
                      <option value="all">Все ветки</option>
                      <option value="vadym">Линия Вадима</option>
                      <option value="tetiana">Линия Татьяны</option>
                      <option value="bovda">Казаки Бовда</option>
                      <option value="side">Боковые ветки</option>
                    </select>
                    {filter !== 'side' && (
                      <button
                        type="button"
                        aria-pressed={showSiblings}
                        onClick={() => setShowSiblings((v) => !v)}
                        className={`min-h-[28px] inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                          showSiblings
                            ? 'border-blue-400 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-200'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600'
                        }`}
                      >
                        <Users className="w-3 h-3" aria-hidden="true" />
                        <span>Сиблинги</span>
                      </button>
                    )}
                    <button
                      type="button"
                      aria-pressed={showCandidates}
                      onClick={() => setShowCandidates((v) => !v)}
                      className={`min-h-[28px] inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                        showCandidates
                          ? 'border-[#bfdbfe] bg-[#eff6ff] dark:bg-blue-950/60 text-[#2563eb] dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600'
                      }`}
                    >
                      {showCandidates ? (
                        <Eye className="w-3 h-3" aria-hidden="true" />
                      ) : (
                        <EyeOff className="w-3 h-3" aria-hidden="true" />
                      )}
                      <span>Кандидаты</span>
                    </button>
                  </>
                )}
              </div>

              <span role="separator" aria-orientation="vertical" className="h-5 w-px bg-slate-200 dark:bg-slate-700 shrink-0" />

              {/* Рост поколений */}
              <div role="group" aria-label="Глубина поколений" className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (isGrowing) {
                      setIsGrowing(false);
                    } else {
                      setMaxGenDepth(1);
                      setIsGrowing(true);
                    }
                  }}
                  className={`min-h-[28px] inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer transition ${
                    isGrowing
                      ? 'bg-slate-600 text-white'
                      : 'bg-[#2563eb] text-white hover:bg-[#1d4ed8]'
                  }`}
                >
                  {isGrowing ? (
                    <Pause className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <Play className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span>{isGrowing ? 'Пауза' : 'Рост'}</span>
                </button>

                <div className="flex items-center gap-0.5">
                  {depthLevels.map((lvl) => {
                    const active = maxGenDepth === lvl;
                    const isMax = lvl === maxDepthAvailable;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setIsGrowing(false);
                          setMaxGenDepth(lvl);
                        }}
                        className={`min-w-[26px] min-h-[26px] rounded-md px-1.5 text-[11px] font-mono cursor-pointer transition ${
                          active
                            ? 'bg-blue-50 dark:bg-blue-900/60 text-blue-700 dark:text-blue-200 border border-blue-400 font-bold'
                            : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {isMax ? 'Все' : lvl}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          <span role="separator" aria-orientation="vertical" className="h-5 w-px bg-slate-200 dark:bg-slate-700 shrink-0" />

          {/* Масштаб и Вписать */}
          <div role="group" aria-label="Масштаб холста" className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setScale((s) => Math.max(0.35, +(s - 0.1).toFixed(2)))}
              aria-label="Уменьшить масштаб"
              title="Уменьшить масштаб"
              className="min-w-[26px] min-h-[26px] rounded-md flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setScale(1)}
              title="Масштаб 100%"
              className="min-h-[26px] px-1.5 rounded-md text-[11px] font-mono hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {Math.round(scale * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setScale((s) => Math.min(1.6, +(s + 0.1).toFixed(2)))}
              aria-label="Увеличить масштаб"
              title="Увеличить масштаб"
              className="min-w-[26px] min-h-[26px] rounded-md flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={fitToScreen}
              title="Вписать всё дерево в экран"
              className="min-h-[26px] inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
            >
              <Maximize2 className="w-3 h-3" aria-hidden="true" />
              <span>Вписать всё</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
