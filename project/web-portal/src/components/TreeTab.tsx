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

interface Edge {
  id: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  isCandidate: boolean;
  label?: string;
}

const CARD_W = 220;
const CARD_H = 104;
const COL_GAP = 250;
const ROW_GAP = 175;

/**
 * Детерминированная раскладка поколений сверху вниз (без наложений карточек).
 * Уровень 0: 1850-е (Никифор Бовда и предки)
 * Уровень 1: 1855–1880 (Антон Бовда, Василиса, Матрона, Василий, Мелания, отцы)
 * Уровень 2: 1875–1895 (Феодот 1884, Екатерина, дети Антона, Григорий, Меланья, Захар Сильченко, Василий Павленко, Мария Мазий, Тихон, Евдокия, Фёдор Гроза)
 * Уровень 3: 1903–1926 (Алексей Бовда 1922, Елена Волкова 1926, Николай 1915, Татьяна Сильченко, Тимофей, Пётр, Фёдор, Надежда Холод, Григорий Гроза, Елена Яновская)
 * Уровень 4: 1940–1960 (Леонид, Наталья Бовда 1949, Сергей Холод, Наталья Холод, Виктор Павленко, Мария Яновская)
 * Уровень 5: Современники (Вадим Mykhailichenko, Татьяна Павленко)
 */
const GENERATION_ROW: Record<string, number> = {
  'FAT:BOVDA_NIKIFOR': 0,

  'M:P-0045': 1,
  'M:P-0046': 1,
  'M:P-0047': 1,
  'M:P-0049': 1,
  'M:P-0054': 1,
  'FAT:SILCHENKO_ZAKHAR': 1,
  'FAT:VOLKOV_PYOTR': 1,
  'FAT:PAVLENKO_YAKOV': 1,
  'FAT:MAZIY_KALINA': 1,
  'FAT:YANOVSKY_STEPAN': 1,
  'FAT:GROZA_FYODOR': 1,

  'M:P-0055': 2,
  'M:P-0052': 2,
  'M:P-0056': 2,
  'M:P-0050': 2,
  'M:P-0051': 2,
  'M:P-0048': 2,
  'M:P-0043': 2,
  'M:P-0038': 2,
  'M:P-0041': 2,
  'M:P-0044': 2,
  'M:P-0004': 2,
  'M:P-0017': 2,
  'M:P-0005': 2,
  'T:P-0006': 2,
  'T:P-0007': 2,
  'T:P-0008': 2,
  'T:P-0009': 2,
  'T:P-0012': 2,

  'M:P-0037': 3,
  'M:P-0042': 3,
  'M:P-0002': 3,
  'M:P-0001': 3,
  'M:P-0039': 3,
  'M:P-0003': 3,
  'M:P-0008': 3,
  'M:P-0018': 3,
  'M:P-0012': 3,
  'T:P-0004': 3,
  'T:P-0005': 3,

  'M:P-0009': 4,
  'M:P-0010': 4,
  'M:P-0011': 4,
  'M:P-0013': 4,
  'T:P-0003': 4,
  'T:P-0002': 4,

  'M:P-0016': 5,
  'T:P-0001': 5,
};

export function TreeTab({
  data,
  filter,
  onChangeFilter,
  selectedPersonId,
  onSelectPerson,
}: TreeTabProps) {
  const [showCandidates, setShowCandidates] = useState(true);
  const [scale, setScale] = useState(0.82);
  const [pan, setPan] = useState({ x: 40, y: 30 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const visiblePersons = useMemo(() => {
    return data.persons.filter((p) => {
      if (p.layer === 3) return false; // ДНК-матчи в отдельной вкладке ДНК
      if (!showCandidates && p.layer === 2 && !p.isCandidateBridge) return false;
      if (filter === 'vadym') return p.line === 'vadym' || p.line === 'both';
      if (filter === 'tetiana') return p.line === 'tetiana' || p.line === 'both';
      if (filter === 'bovda') return p.branch === 'volkova_bovda' || p.id === 'M:P-0009' || p.id === 'M:P-0016';
      return true;
    });
  }, [data.persons, filter, showCandidates]);

  const { nodes, edges, canvasW, canvasH } = useMemo(() => {
    const byRow: Record<number, Person[]> = {};
    visiblePersons.forEach((p) => {
      const r = GENERATION_ROW[p.id] ?? 3;
      if (!byRow[r]) byRow[r] = [];
      byRow[r].push(p);
    });

    const rowKeys = Object.keys(byRow)
      .map(Number)
      .sort((a, b) => a - b);

    const maxCols = Math.max(1, ...rowKeys.map((r) => byRow[r].length));
    const totalW = Math.max(1100, maxCols * COL_GAP + 120);
    const totalH = Math.max(700, (rowKeys.length + 1) * ROW_GAP + 80);

    const posMap: Record<string, PositionedNode> = {};
    const positioned: PositionedNode[] = [];

    rowKeys.forEach((r, rowIdx) => {
      const rowList = byRow[r];
      const rowWidth = (rowList.length - 1) * COL_GAP + CARD_W;
      const startX = (totalW - rowWidth) / 2;
      const y = 50 + rowIdx * ROW_GAP;
      rowList.forEach((p, colIdx) => {
        const x = startX + colIdx * COL_GAP;
        const node = { person: p, x, y };
        posMap[p.id] = node;
        positioned.push(node);
      });
    });

    const computedEdges: Edge[] = [];
    positioned.forEach((node) => {
      const p = node.person;
      if (p.fatherId && posMap[p.fatherId]) {
        const f = posMap[p.fatherId];
        const isBridgeEdge = p.id === 'M:P-0009' && f.person.isCandidateBridge;
        computedEdges.push({
          id: `${f.person.id}->${p.id}`,
          fromX: f.x + CARD_W / 2,
          fromY: f.y + CARD_H,
          toX: node.x + CARD_W / 2,
          toY: node.y,
          isCandidate: p.layer === 2 || f.person.layer === 2 || isBridgeEdge,
          label: isBridgeEdge ? 'Кандидат №1 — ждёт ЗАГС 1949' : undefined,
        });
      }
      if (p.motherId && posMap[p.motherId]) {
        const m = posMap[p.motherId];
        computedEdges.push({
          id: `${m.person.id}->${p.id}`,
          fromX: m.x + CARD_W / 2,
          fromY: m.y + CARD_H,
          toX: node.x + CARD_W / 2,
          toY: node.y,
          isCandidate: p.layer === 2 || m.person.layer === 2,
        });
      }
    });

    return { nodes: positioned, edges: computedEdges, canvasW: totalW, canvasH: totalH };
  }, [visiblePersons]);

  const canvasRef = useRef<HTMLDivElement>(null);
  const scaleRef = useRef(scale);
  const panRef = useRef(pan);
  scaleRef.current = scale;
  panRef.current = pan;

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        // Pinch-to-zoom на трекпаде или Cmd/Ctrl + колесо — плавный зум к курсору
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
        // Обычная прокрутка / свайп Magic Mouse — перемещение холста (pan)
        setPan((prev) => ({
          x: prev.x - e.deltaX,
          y: prev.y - e.deltaY,
        }));
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const handleResetView = () => {
    setScale(0.82);
    setPan({ x: 40, y: 30 });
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
          {/* SVG связи */}
          <svg width={canvasW} height={canvasH} className="absolute inset-0 pointer-events-none">
            {edges.map((ed) => {
              const midY = (ed.fromY + ed.toY) / 2;
              const d = `M ${ed.fromX} ${ed.fromY} C ${ed.fromX} ${midY}, ${ed.toX} ${midY}, ${ed.toX} ${ed.toY}`;
              return (
                <g key={ed.id}>
                  <path
                    d={d}
                    fill="none"
                    stroke={ed.isCandidate ? '#C26D1F' : '#1B6B4A'}
                    strokeOpacity={ed.isCandidate ? 0.78 : 0.45}
                    strokeWidth={ed.label ? 2.5 : 1.75}
                    strokeDasharray={ed.isCandidate ? '6 5' : undefined}
                  />
                  {ed.label && (
                    <g transform={`translate(${(ed.fromX + ed.toX) / 2}, ${midY})`}>
                      <rect
                        x={-110}
                        y={-12}
                        width={220}
                        height={22}
                        rx={11}
                        fill="#C26D1F"
                      />
                      <text
                        textAnchor="middle"
                        y={3}
                        fill="#ffffff"
                        fontSize={10}
                        fontWeight={600}
                      >
                        {ed.label}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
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
                className={`absolute text-left rounded-2xl border bg-[var(--surface)] shadow-sm hover:shadow-md transition p-3 flex flex-col justify-between overflow-hidden cursor-pointer ${
                  isSelected
                    ? 'ring-2 ring-[#1B6B4A] border-[#1B6B4A]'
                    : 'border-[var(--border)]'
                }`}
              >
                <div
                  className="absolute inset-y-0 left-0 w-1.5"
                  style={{ backgroundColor: stripeColor }}
                />

                <div className="flex items-start gap-2.5 pl-1.5">
                  {p.portraitUrl ? (
                    <img
                      src={p.portraitUrl}
                      alt={p.fullName}
                      loading="lazy"
                      className="w-9 h-9 rounded-lg object-cover border border-[var(--border)] shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-lg bg-[var(--surface-2)] flex items-center justify-center font-serif-display text-sm font-bold text-[var(--muted)] shrink-0">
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
