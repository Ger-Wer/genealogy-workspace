import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Maximize2,
  Pencil,
  Trash2,
  User,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { MediaHighlight, MediaItem, Person } from '../types';
import { formatCompactName, getInitials } from '../utils/personFormat';

interface MediaViewerModalProps {
  media: MediaItem | null;
  gallery: MediaItem[];
  persons: Person[];
  personsById: Record<string, Person>;
  onClose: () => void;
  onSelectMedia: (media: MediaItem) => void;
  onSelectPerson: (person: Person) => void;
}

interface CalloutGeometry {
  hl: MediaHighlight;
  idx: number;
  dotX: number;
  dotY: number;
  badgeTop: number;
  badgeLeft: number;
  badgeMidY: number;
  inBounds: boolean;
}

const STORAGE_KEY = 'mp_portal_custom_highlights_v1';
const CALLOUT_BADGE_H = 46;
const CALLOUT_MIN_STEP = 54;

function loadCustomHighlights(): Record<string, MediaHighlight[]> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function MediaViewerModal({
  media,
  gallery,
  persons,
  personsById,
  onClose,
  onSelectMedia,
  onSelectPerson,
}: MediaViewerModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const railRef = useRef<HTMLDivElement>(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [showHighlights, setShowHighlights] = useState(true);
  const [hoveredHlId, setHoveredHlId] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [imgLoadedTick, setImgLoadedTick] = useState(0);
  const [callouts, setCallouts] = useState<CalloutGeometry[]>([]);
  const [stageSize, setStageSize] = useState({ w: 0, h: 0 });

  // Режим разметки
  const [annotateMode, setAnnotateMode] = useState(false);
  const [customMap, setCustomMap] = useState<Record<string, MediaHighlight[]>>(() =>
    loadCustomHighlights(),
  );
  const [drawing, setDrawing] = useState<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);
  const [draftRect, setDraftRect] = useState<{ x: number; y: number; w: number; h: number } | null>(
    null,
  );
  const [draftPersonId, setDraftPersonId] = useState<string>('M:P-0016');
  const [draftRole, setDraftRole] = useState('');
  const [draftQuote, setDraftQuote] = useState('');

  const panDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (media && !dlg.open) {
      dlg.showModal();
    } else if (!media && dlg.open) {
      dlg.close();
    }
  }, [media]);

  // Сброс зума/пана/черновика при смене документа
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setHoveredHlId(null);
    setDraftRect(null);
    setDrawing(null);
    setImgLoadedTick((t) => t + 1);
  }, [media?.id]);

  // Light-dismiss fallback (pointerdown + pointerup вне диалога)
  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) onClose();
    };
    dlg.addEventListener('pointerdown', onDown);
    dlg.addEventListener('pointerup', onUp);
    return () => {
      dlg.removeEventListener('pointerdown', onDown);
      dlg.removeEventListener('pointerup', onUp);
    };
  }, [onClose]);

  const sortedPersons = useMemo(
    () => [...persons].sort((a, b) => a.fullName.localeCompare(b.fullName, 'ru')),
    [persons],
  );

  const combinedHighlights = useMemo(() => {
    if (!media) return [];
    const base = media.annotation?.highlights ?? [];
    const custom = customMap[media.filename] ?? [];
    return [...base, ...custom];
  }, [media, customMap]);

  const showCalloutRail =
    Boolean(media && media.type === 'image') &&
    showHighlights &&
    !annotateMode &&
    combinedHighlights.length > 0;

  // Пересчёт точных экранных координат выносок с анти-коллизией
  const recomputeCallouts = useCallback(() => {
    const stageEl = stageRef.current;
    const imgEl = imgRef.current;
    const railEl = railRef.current;
    if (!stageEl || !imgEl || !showCalloutRail) {
      setCallouts([]);
      return;
    }

    const stageRect = stageEl.getBoundingClientRect();
    const imgRect = imgEl.getBoundingClientRect();
    if (stageRect.width <= 0 || stageRect.height <= 0 || imgRect.width <= 0 || imgRect.height <= 0) {
      setCallouts([]);
      return;
    }

    const railLeft = railEl ? railEl.getBoundingClientRect().left - stageRect.left : stageRect.width - 210;
    const badgeLeft = railLeft + 14;
    const maxY = Math.max(16, stageRect.height - CALLOUT_BADGE_H - 16);

    const rawItems = combinedHighlights.map((hl, idx) => {
      const dotX = imgRect.left - stageRect.left + ((hl.x + hl.w) / 100) * imgRect.width;
      const dotY = imgRect.top - stageRect.top + ((hl.y + hl.h / 2) / 100) * imgRect.height;
      const inBounds = dotX >= 0 && dotX <= railLeft - 6 && dotY >= 8 && dotY <= stageRect.height - 8;
      return {
        hl,
        idx,
        dotX,
        dotY,
        badgeTop: Math.max(16, Math.min(maxY, dotY - CALLOUT_BADGE_H / 2)),
        badgeLeft,
        inBounds,
      };
    });

    // Сортируем по вертикали для анти-коллизии
    const sorted = [...rawItems].sort((a, b) => a.dotY - b.dotY);
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      if (curr.badgeTop < prev.badgeTop + CALLOUT_MIN_STEP) {
        curr.badgeTop = prev.badgeTop + CALLOUT_MIN_STEP;
      }
    }
    for (let i = sorted.length - 1; i >= 0; i--) {
      if (i === sorted.length - 1) {
        if (sorted[i].badgeTop > maxY) sorted[i].badgeTop = maxY;
      } else if (sorted[i].badgeTop > sorted[i + 1].badgeTop - CALLOUT_MIN_STEP) {
        sorted[i].badgeTop = Math.max(16, sorted[i + 1].badgeTop - CALLOUT_MIN_STEP);
      }
    }

    setStageSize({ w: stageRect.width, h: stageRect.height });
    setCallouts(
      sorted.map((item) => ({
        ...item,
        badgeMidY: item.badgeTop + CALLOUT_BADGE_H / 2,
      })),
    );
  }, [combinedHighlights, showCalloutRail]);

  useLayoutEffect(() => {
    recomputeCallouts();
  }, [recomputeCallouts, zoom, pan, imgLoadedTick, media?.id]);

  useEffect(() => {
    const stageEl = stageRef.current;
    const imgEl = imgRef.current;
    if (!stageEl) return;
    const ro = new ResizeObserver(() => recomputeCallouts());
    ro.observe(stageEl);
    if (imgEl) ro.observe(imgEl);
    window.addEventListener('resize', recomputeCallouts);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', recomputeCallouts);
    };
  }, [recomputeCallouts]);

  const currentIndex = useMemo(() => {
    if (!media) return -1;
    return gallery.findIndex((m) => m.id === media.id);
  }, [gallery, media]);

  const saveCustomList = (fn: string, nextList: MediaHighlight[]) => {
    const nextMap = { ...customMap, [fn]: nextList };
    setCustomMap(nextMap);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextMap));
    } catch {
      // ignore storage errors
    }
  };

  const getRelCoords = (clientX: number, clientY: number) => {
    const img = imgRef.current;
    if (!img) return null;
    const r = img.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    const x = Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100));
    const y = Math.max(0, Math.min(100, ((clientY - r.top) / r.height) * 100));
    return { x: +x.toFixed(2), y: +y.toFixed(2) };
  };

  const handleAddHighlight = () => {
    if (!media || !draftRect) return;
    const p = personsById[draftPersonId];
    const newHl: MediaHighlight = {
      id: `hl-${Date.now().toString(36)}`,
      ...draftRect,
      personId: draftPersonId,
      label: p ? p.fullName : draftPersonId,
      role: draftRole.trim() || 'Упоминание / фрагмент',
      quote: draftQuote.trim() || 'Размечено вручную',
    };
    const existing = customMap[media.filename] ?? [];
    saveCustomList(media.filename, [...existing, newHl]);
    setDraftRect(null);
    setDraftRole('');
    setDraftQuote('');
    setShowHighlights(true);
  };

  const handleCopyJson = () => {
    if (!media) return;
    const payload = {
      [media.filename]: {
        archiveRef: media.annotation?.archiveRef || media.archiveRef,
        date: media.annotation?.date || media.year,
        docType: media.annotation?.docType || (media.type === 'pdf' ? 'Документ PDF' : 'Скан / фото'),
        transcription: media.annotation?.transcription || '',
        highlights: combinedHighlights,
      },
    };
    navigator.clipboard?.writeText(JSON.stringify(payload, null, 2));
    setCopiedJson(true);
    window.setTimeout(() => setCopiedJson(false), 1800);
  };

  const handleCopyText = (txt: string) => {
    navigator.clipboard?.writeText(txt);
    setCopiedText(true);
    window.setTimeout(() => setCopiedText(false), 1800);
  };

  const ann = media?.annotation;
  const displayTranscription =
    ann?.transcription ||
    (media
      ? `Документ: ${media.title}.\nАрхивный шифр: ${media.archiveRef}.\nДатировка: ${media.year || 'уточняется'}.\n\nПодробная построчная транскрипция для данного файла пока не внесена в базу media_annotations.json — вы можете переключить «Режим разметки», выделить ключевую строку или лицо и экспортировать JSON.`
      : '');

  const linkedPersons = useMemo(() => {
    if (!media) return [];
    return media.personIds.map((id) => personsById[id]).filter(Boolean);
  }, [media, personsById]);

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      onClose={onClose}
      aria-labelledby="media-modal-title"
      className="m-auto w-[96vw] max-w-[1380px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-2xl p-0 overflow-hidden"
    >
      {media && (
        <div className="flex flex-col h-[90vh]">
          {/* Верхняя панель управления просмотрщика */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-4 sm:px-5 py-3 bg-[var(--surface-2)]">
            <div className="min-w-0 flex-1">
              <h1 id="media-modal-title" className="text-sm sm:text-base font-semibold truncate">
                {media.title}
              </h1>
              <p className="text-[11px] text-[var(--muted)] truncate">
                {ann?.archiveRef || media.archiveRef}
                {(ann?.date || media.year) ? ` • ${ann?.date || media.year}` : ''} • {media.filename}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {gallery.length > 1 && currentIndex >= 0 && (
                <div className="flex items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] overflow-hidden mr-1">
                  <button
                    type="button"
                    disabled={currentIndex <= 0}
                    onClick={() => onSelectMedia(gallery[currentIndex - 1])}
                    aria-label="Предыдущий скан"
                    className="p-1.5 hover:bg-[var(--surface-2)] disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-2 text-[11px] font-mono text-[var(--muted)]">
                    {currentIndex + 1}/{gallery.length}
                  </span>
                  <button
                    type="button"
                    disabled={currentIndex >= gallery.length - 1}
                    onClick={() => onSelectMedia(gallery[currentIndex + 1])}
                    aria-label="Следующий скан"
                    className="p-1.5 hover:bg-[var(--surface-2)] disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {media.type === 'image' && (
                <>
                  <div className="flex items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))}
                      aria-label="Уменьшить скан"
                      className="p-1.5 hover:bg-[var(--surface-2)] cursor-pointer"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-2 text-[11px] font-mono">{Math.round(zoom * 100)}%</span>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.min(4, +(z + 0.25).toFixed(2)))}
                      aria-label="Увеличить скан"
                      className="p-1.5 hover:bg-[var(--surface-2)] cursor-pointer"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setZoom(1);
                        setPan({ x: 0, y: 0 });
                      }}
                      title="По ширине / сброс"
                      aria-label="Сбросить масштаб"
                      className="px-2 py-1 text-[11px] border-l border-[var(--border)] hover:bg-[var(--surface-2)] cursor-pointer inline-flex items-center gap-1"
                    >
                      <Maximize2 className="w-3 h-3" />
                      <span className="hidden md:inline">По ширине</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    aria-pressed={showHighlights}
                    onClick={() => setShowHighlights((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                      showHighlights
                        ? 'border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]'
                    }`}
                  >
                    {showHighlights ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>Подсветки ({combinedHighlights.length})</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={annotateMode}
                    onClick={() => {
                      setAnnotateMode((v) => !v);
                      setDraftRect(null);
                      setDrawing(null);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                      annotateMode
                        ? 'border-[#2563eb] bg-[#2563eb] text-white'
                        : 'border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-2)]'
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>{annotateMode ? 'Завершить разметку' : 'Разметить'}</span>
                  </button>
                </>
              )}

              <a
                href={media.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--surface-2)] transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Оригинал</span>
              </a>

              <button
                type="button"
                onClick={onClose}
                autoFocus
                aria-label="Закрыть просмотрщик"
                className="rounded-lg p-1.5 hover:bg-[var(--surface)] transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Split-View: Скан + физические линии-выноски слева (68%) и Транскрипция справа (32%) */}
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
            {/* ЛЕВАЯ СЦЕНА — СКАН + ПРАВОЕ ПОЛЕ ВЫНОСОК + ЕДИНЫЙ SVG-СЛОЙ ЛИНИЙ */}
            <div
              ref={stageRef}
              onWheel={(e) => {
                if (media.type !== 'image') return;
                e.preventDefault();
                const delta = e.deltaY < 0 ? 0.18 : -0.18;
                setZoom((z) => Math.min(4, Math.max(0.5, +(z + delta).toFixed(2))));
              }}
              onPointerDown={(e) => {
                if (media.type !== 'image') return;
                if ((e.target as HTMLElement).closest('button')) return;
                if (annotateMode) {
                  const pt = getRelCoords(e.clientX, e.clientY);
                  if (pt) {
                    setDrawing({ startX: pt.x, startY: pt.y, curX: pt.x, curY: pt.y });
                    setDraftRect(null);
                  }
                  return;
                }
                panDragRef.current = {
                  active: true,
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: pan.x,
                  origY: pan.y,
                };
              }}
              onPointerMove={(e) => {
                if (annotateMode && drawing) {
                  const pt = getRelCoords(e.clientX, e.clientY);
                  if (pt) setDrawing((d) => (d ? { ...d, curX: pt.x, curY: pt.y } : null));
                  return;
                }
                if (panDragRef.current.active) {
                  setPan({
                    x: panDragRef.current.origX + (e.clientX - panDragRef.current.startX),
                    y: panDragRef.current.origY + (e.clientY - panDragRef.current.startY),
                  });
                }
              }}
              onPointerUp={() => {
                if (annotateMode && drawing) {
                  const x = Math.min(drawing.startX, drawing.curX);
                  const y = Math.min(drawing.startY, drawing.curY);
                  const w = Math.abs(drawing.curX - drawing.startX);
                  const h = Math.abs(drawing.curY - drawing.startY);
                  setDrawing(null);
                  if (w >= 1 && h >= 1) {
                    setDraftRect({
                      x: +x.toFixed(2),
                      y: +y.toFixed(2),
                      w: +w.toFixed(2),
                      h: +h.toFixed(2),
                    });
                  }
                }
                panDragRef.current.active = false;
              }}
              className={`relative lg:w-[68%] h-[50vh] lg:h-full bg-slate-100 dark:bg-slate-950/95 flex overflow-hidden select-none ${
                annotateMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
              }`}
            >
              {/* Область самого документа / фото */}
              <div className="flex-1 min-w-0 h-full flex items-center justify-center p-4 overflow-hidden">
                {media.type === 'image' ? (
                  <div
                    style={{
                      transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                      transformOrigin: 'center center',
                    }}
                    className="relative inline-block max-w-[96%] max-h-[94%]"
                  >
                    <img
                      ref={imgRef}
                      src={media.url}
                      alt={media.title}
                      draggable={false}
                      onLoad={() => setImgLoadedTick((t) => t + 1)}
                      className="block max-h-[78vh] max-w-full w-auto h-auto object-contain rounded-lg shadow-lg ring-1 ring-slate-200/90 dark:ring-slate-700"
                    />

                    {/* SVG оверлей жёлтых рамок внутри трансформируемого скана */}
                    {(showHighlights || annotateMode) && (
                      <svg
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                        className="absolute inset-0 w-full h-full pointer-events-none"
                      >
                        {showHighlights &&
                          combinedHighlights.map((hl, idx) => {
                            const isActive = hoveredHlId === hl.id;
                            return (
                              <g key={hl.id}>
                                <rect
                                  x={hl.x}
                                  y={hl.y}
                                  width={hl.w}
                                  height={hl.h}
                                  rx={0.5}
                                  fill={isActive ? 'rgba(250, 204, 21, 0.42)' : 'rgba(250, 204, 21, 0.25)'}
                                  stroke={isActive ? '#2563eb' : '#d97706'}
                                  strokeWidth={isActive ? 0.65 : 0.4}
                                  vectorEffect="non-scaling-stroke"
                                  className="pointer-events-auto cursor-pointer"
                                  onMouseEnter={() => setHoveredHlId(hl.id)}
                                  onMouseLeave={() => setHoveredHlId(null)}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const p = personsById[hl.personId];
                                    if (p) {
                                      onClose();
                                      onSelectPerson(p);
                                    }
                                  }}
                                />
                                <circle
                                  cx={Math.max(1.5, hl.x)}
                                  cy={Math.max(1.5, hl.y)}
                                  r={1.35}
                                  fill={isActive ? '#2563eb' : '#d97706'}
                                />
                                <text
                                  x={Math.max(1.5, hl.x)}
                                  y={Math.max(1.5, hl.y) + 0.48}
                                  textAnchor="middle"
                                  fill="#ffffff"
                                  fontSize="1.35"
                                  fontWeight="700"
                                >
                                  {idx + 1}
                                </text>
                              </g>
                            );
                          })}

                        {drawing && (
                          <rect
                            x={Math.min(drawing.startX, drawing.curX)}
                            y={Math.min(drawing.startY, drawing.curY)}
                            width={Math.abs(drawing.curX - drawing.startX)}
                            height={Math.abs(drawing.curY - drawing.startY)}
                            fill="rgba(37, 99, 235, 0.22)"
                            stroke="#2563eb"
                            strokeWidth={0.45}
                            strokeDasharray="1 0.8"
                            vectorEffect="non-scaling-stroke"
                          />
                        )}
                        {draftRect && (
                          <rect
                            x={draftRect.x}
                            y={draftRect.y}
                            width={draftRect.w}
                            height={draftRect.h}
                            fill="rgba(250, 204, 21, 0.38)"
                            stroke="#2563eb"
                            strokeWidth={0.5}
                            vectorEffect="non-scaling-stroke"
                          />
                        )}
                      </svg>
                    )}
                  </div>
                ) : (
                  <div className="w-full h-full flex flex-col">
                    <iframe
                      src={media.url}
                      title={media.title}
                      className="w-full flex-1 rounded-lg border border-[var(--border)] bg-white"
                    />
                  </div>
                )}
              </div>

              {/* ПРАВОЕ ПОЛЕ ВЫНОСОК ВНУТРИ СЦЕНЫ (компактные SoFA-бейджи по высоте строк) */}
              {showCalloutRail && (
                <div
                  ref={railRef}
                  className="hidden lg:block w-[236px] shrink-0 relative bg-slate-50/70 dark:bg-slate-900/60 border-l border-slate-200/70 dark:border-slate-800"
                >
                  {callouts.map((c) => {
                    const p = personsById[c.hl.personId];
                    const isActive = hoveredHlId === c.hl.id;
                    const compactName = formatCompactName(c.hl.label);
                    return (
                      <button
                        key={`callout-badge-${c.hl.id}`}
                        type="button"
                        style={{ top: c.badgeTop, left: 14, right: 12, height: CALLOUT_BADGE_H }}
                        onMouseEnter={() => setHoveredHlId(c.hl.id)}
                        onMouseLeave={() => setHoveredHlId(null)}
                        onClick={() => {
                          if (p) {
                            onClose();
                            onSelectPerson(p);
                          }
                        }}
                        className={`absolute z-20 rounded-[10px] px-2.5 py-1.5 flex items-center gap-2 text-left transition cursor-pointer shadow-sm ${
                          isActive
                            ? 'bg-amber-50 dark:bg-amber-950/60 border-[1.5px] border-amber-500 ring-2 ring-amber-400/30'
                            : 'bg-white dark:bg-slate-900 border border-[#e2e8f0] dark:border-slate-700 hover:border-blue-400'
                        }`}
                      >
                        {p?.portraitUrl ? (
                          <img
                            src={p.portraitUrl}
                            alt=""
                            className="w-7 h-7 rounded-[6px] object-cover object-[50%_15%] border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                        ) : (
                          <div
                            aria-hidden="true"
                            className="w-7 h-7 rounded-[6px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center text-[10px] font-semibold shrink-0"
                          >
                            {getInitials(c.hl.label)}
                          </div>
                        )}
                        <div className="min-w-0 flex-1 leading-tight">
                          <div className="text-[11.5px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {compactName}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {c.hl.role}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* ЕДИНЫЙ ЭКРАННЫЙ SVG-СЛОЙ ГОРИЗОНТАЛЬНЫХ ЛИНИЙ-ВЫНОСОК С ТОЧКОЙ */}
              {showCalloutRail && stageSize.w > 0 && stageSize.h > 0 && (
                <svg
                  width={stageSize.w}
                  height={stageSize.h}
                  aria-hidden="true"
                  className="hidden lg:block pointer-events-none absolute inset-0 z-10"
                >
                  {callouts.map((c) => {
                    if (!c.inBounds) return null;
                    const isActive = hoveredHlId === c.hl.id;
                    const strokeColor = isActive ? '#f59e0b' : '#94a3b8';
                    const isHorizontal = Math.abs(c.badgeMidY - c.dotY) <= 1.5;
                    const kneeX = Math.max(c.dotX + 12, c.badgeLeft - 18);
                    const pathD = isHorizontal
                      ? `M ${c.dotX} ${c.dotY} H ${c.badgeLeft}`
                      : `M ${c.dotX} ${c.dotY} H ${kneeX} L ${c.badgeLeft} ${c.badgeMidY}`;

                    return (
                      <g key={`callout-line-${c.hl.id}`}>
                        <path
                          d={pathD}
                          fill="none"
                          stroke="#ffffff"
                          strokeOpacity={0.7}
                          strokeWidth={isActive ? 4 : 3}
                        />
                        <path
                          d={pathD}
                          fill="none"
                          stroke={strokeColor}
                          strokeWidth={isActive ? 2.2 : 1.5}
                          strokeLinecap="round"
                        />
                        <circle
                          cx={c.dotX}
                          cy={c.dotY}
                          r={isActive ? 4.5 : 3.5}
                          fill={strokeColor}
                          stroke="#ffffff"
                          strokeWidth={1.3}
                        />
                      </g>
                    );
                  })}
                </svg>
              )}

              {annotateMode && (
                <div className="pointer-events-none absolute bottom-3 left-3 z-20 rounded-lg bg-[#2563eb]/95 text-white px-3 py-1.5 text-xs shadow-lg">
                  Зажмите левую кнопку мыши и обведите строку или лицо на скане
                </div>
              )}
            </div>

            {/* ПРАВАЯ ПАНЕЛЬ — ДОКУМЕНТ, УПОМЯНУТЫЕ ПЕРСОНЫ И ТРАНСКРИПЦИЯ */}
            <div className="lg:w-[32%] flex-1 min-w-0 border-t lg:border-t-0 lg:border-l border-[var(--border)] bg-[var(--surface)] overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-5">
              {/* Паспорт скана */}
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/60 p-3.5 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-[#eff6ff] border border-[#bfdbfe] text-[#2563eb] px-2.5 py-0.5 text-[10px] font-semibold">
                    {ann?.docType || (media.type === 'pdf' ? 'Архивный PDF' : 'Архивный скан / фото')}
                  </span>
                  <span className="tabular-nums text-[11px] text-[var(--muted)]">
                    {ann?.date || media.year || 'Без даты'}
                  </span>
                </div>
                <div className="font-medium text-[var(--text)] pt-1">
                  {ann?.archiveRef || media.archiveRef}
                </div>
              </div>

              {/* Форма сохранения новой разметки (если нарисована рамка) */}
              {annotateMode && draftRect && (
                <div className="rounded-xl border-2 border-[#2563eb] bg-[#eff6ff]/70 dark:bg-blue-950/30 p-3.5 space-y-2.5 text-xs">
                  <div className="font-semibold text-[#2563eb] dark:text-blue-300">
                    Новая подсветка ({draftRect.x}%, {draftRect.y}%, {draftRect.w}×{draftRect.h}%)
                  </div>
                  <select
                    value={draftPersonId}
                    onChange={(e) => setDraftPersonId(e.target.value)}
                    aria-label="Персона для разметки"
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
                  >
                    {sortedPersons.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.fullName} [{p.id}]
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={draftRole}
                    onChange={(e) => setDraftRole(e.target.value)}
                    placeholder="Роль (напр.: Отец / Жених / На фото)"
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={draftQuote}
                    onChange={(e) => setDraftQuote(e.target.value)}
                    placeholder="Краткая цитата со строки"
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAddHighlight}
                      className="rounded-lg bg-[#2563eb] text-white px-3 py-1.5 font-medium cursor-pointer hover:bg-[#1d4ed8]"
                    >
                      Добавить рамку
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraftRect(null)}
                      className="rounded-lg border border-[var(--border)] px-3 py-1.5 cursor-pointer"
                    >
                      Отмена
                    </button>
                  </div>
                </div>
              )}

              {/* Кнопка экспорта JSON разметки */}
              {(annotateMode || (customMap[media.filename]?.length ?? 0) > 0) && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)]/50 px-3 py-2 text-xs">
                  <span className="text-[var(--muted)]">Экспорт разметки для репозитория:</span>
                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] px-2.5 py-1 font-medium hover:border-[#2563eb] cursor-pointer"
                  >
                    {copiedJson ? <Check className="w-3.5 h-3.5 text-[#2563eb]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedJson ? 'Скопировано!' : 'Скопировать JSON'}</span>
                  </button>
                </div>
              )}

              {/* Упомянутые на скане / Хто є хто */}
              <section className="space-y-2">
                <h2 className="text-base font-semibold border-b border-[var(--border)] pb-1.5">
                  {combinedHighlights.length > 0
                    ? `Предки на странице (${combinedHighlights.length})`
                    : `Связанные персоны (${linkedPersons.length})`}
                </h2>

                {combinedHighlights.length > 0 ? (
                  <div className="space-y-2">
                    {combinedHighlights.map((hl, idx) => {
                      const isActive = hoveredHlId === hl.id;
                      const isCustom = (customMap[media.filename] ?? []).some((c) => c.id === hl.id);
                      const target = personsById[hl.personId];
                      return (
                        <div
                          key={hl.id}
                          onMouseEnter={() => setHoveredHlId(hl.id)}
                          onMouseLeave={() => setHoveredHlId(null)}
                          className={`rounded-xl border p-2.5 transition ${
                            isActive
                              ? 'border-amber-500 bg-amber-500/15 shadow-sm'
                              : 'border-[var(--border)] bg-[var(--bg)]/50 hover:border-amber-500/60'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                if (target) {
                                  onClose();
                                  onSelectPerson(target);
                                }
                              }}
                              className="text-left flex-1 min-w-0 cursor-pointer"
                            >
                              <div className="flex items-center gap-1.5">
                                <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-600 text-white text-[10px] font-bold shrink-0">
                                  {idx + 1}
                                </span>
                                <span className="text-xs font-semibold truncate hover:text-[#2563eb]">
                                  {hl.label}
                                </span>
                              </div>
                              <div className="text-[11px] text-[#2563eb] font-medium mt-0.5 pl-5">
                                {hl.role}
                              </div>
                              {hl.quote && (
                                <div className="text-[11px] text-[var(--muted)] mt-1 pl-5 leading-snug italic">
                                  «{hl.quote}»
                                </div>
                              )}
                            </button>
                            {isCustom && (
                              <button
                                type="button"
                                aria-label="Удалить пользовательскую рамку"
                                onClick={() =>
                                  saveCustomList(
                                    media.filename,
                                    (customMap[media.filename] ?? []).filter((c) => c.id !== hl.id),
                                  )
                                }
                                className="p-1 text-[var(--muted)] hover:text-red-600 cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : linkedPersons.length > 0 ? (
                  <div className="space-y-1.5">
                    {linkedPersons.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectPerson(p);
                        }}
                        className="w-full flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] px-3 py-2 text-left text-xs font-medium hover:border-[#2563eb] hover:bg-[var(--surface-2)] transition cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5 truncate">
                          <User className="w-3.5 h-3.5 text-[#2563eb] shrink-0" />
                          {p.fullName}
                        </span>
                        <span className="text-[11px] text-[var(--muted)] shrink-0">
                          {p.birthYear || ''}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--muted)]">Общефондовый документ без прямой привязки к узлу.</p>
                )}
              </section>

              {/* Транскрипция и расшифровка */}
              <section className="space-y-2">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-1.5">
                  <h2 className="text-base font-semibold flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-[#2563eb]" />
                    Транскрипция
                  </h2>
                  <button
                    type="button"
                    onClick={() => handleCopyText(displayTranscription)}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-[11px] hover:border-[#2563eb] cursor-pointer"
                  >
                    {copiedText ? <Check className="w-3 h-3 text-[#2563eb]" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedText ? 'Скопировано' : 'Копировать текст'}</span>
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-[var(--text)] bg-[var(--bg)]/60 border border-[var(--border)] rounded-xl p-3.5">
                  {displayTranscription}
                </pre>
              </section>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
