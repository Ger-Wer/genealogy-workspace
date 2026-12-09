import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, FileText, FolderOpen, Search, ShieldX } from 'lucide-react';
import type { FamilyData, MediaItem } from '../types';

interface ArchiveTabProps {
  data: FamilyData;
  archivistMode: boolean;
  onOpenMedia: (media: MediaItem) => void;
}

type MediaKindTab = 'all' | 'annotated' | 'images' | 'pdfs';

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  sent: { label: 'Отправлено', cls: 'bg-[#eff6ff] text-[#2563eb] border border-[#bfdbfe]' },
  sent_unblocked: { label: 'Разблокировано', cls: 'bg-[#eff6ff] text-[#2563eb] border border-[#bfdbfe]' },
  sent_waiting: { label: 'Ждёт ответа', cls: 'bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe]' },
  confirmed_in_queue: { label: 'В очереди архива', cls: 'bg-[#f5f5f7] text-[#374151] border border-[#e5e7eb]' },
  paused_payment_sanctions: { label: 'На паузе (оплата РФ)', cls: 'bg-[#f5f5f7] text-[#4b5563] border border-[#e5e7eb]' },
  deferred_until_zleev_m012: { label: 'Отложено', cls: 'bg-[#f5f5f7] text-[#6b7280] border border-[#e5e7eb]' },
  replied_negative: { label: 'Отрицательный ответ', cls: 'bg-[#f3f4f6] text-[#4b5563] border border-[#e5e7eb]' },
  replied_formal: { label: 'Формальный ответ', cls: 'bg-[#f3f4f6] text-[#4b5563] border border-[#e5e7eb]' },
  closed_negative: { label: 'Закрыто', cls: 'bg-[#f3f4f6] text-[#4b5563] border border-[#e5e7eb]' },
  closed_suspended: { label: 'Приостановлено', cls: 'bg-[#f3f4f6] text-[#4b5563] border border-[#e5e7eb]' },
};

export function ArchiveTab({ data, archivistMode, onOpenMedia }: ArchiveTabProps) {
  const [folderFilter, setFolderFilter] = useState<string>('ALL');
  const [kindTab, setKindTab] = useState<MediaKindTab>('all');
  const [scanQuery, setScanQuery] = useState('');
  const [negOpen, setNegOpen] = useState(false);

  const folders = useMemo(() => {
    const set = new Set(data.media.map((m) => m.folder));
    return ['ALL', ...Array.from(set)];
  }, [data.media]);

  const counts = useMemo(() => {
    const annotated = data.media.filter((m) => Boolean(m.annotation)).length;
    const images = data.media.filter((m) => m.type === 'image').length;
    const pdfs = data.media.filter((m) => m.type === 'pdf').length;
    return { annotated, images, pdfs, total: data.media.length };
  }, [data.media]);

  // По умолчанию первыми идут аннотированные сканы, затем JPG-фото, затем PDF
  const sortedMedia = useMemo(() => {
    return [...data.media].sort((a, b) => {
      const score = (m: MediaItem) => (m.annotation ? 4 : 0) + (m.type === 'image' ? 2 : 0);
      return score(b) - score(a);
    });
  }, [data.media]);

  const filteredMedia = useMemo(() => {
    const q = scanQuery.trim().toLowerCase();
    return sortedMedia.filter((m) => {
      if (kindTab === 'annotated' && !m.annotation) return false;
      if (kindTab === 'images' && m.type !== 'image') return false;
      if (kindTab === 'pdfs' && m.type !== 'pdf') return false;
      if (folderFilter !== 'ALL' && m.folder !== folderFilter) return false;
      if (q) {
        return (
          m.title.toLowerCase().includes(q) ||
          m.archiveRef.toLowerCase().includes(q) ||
          m.filename.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [sortedMedia, kindTab, folderFilter, scanQuery]);

  const kindTabs: Array<{ id: MediaKindTab; label: string }> = [
    { id: 'annotated', label: `С расшифровкой (${counts.annotated})` },
    { id: 'images', label: `Сканы и фото (${counts.images})` },
    { id: 'pdfs', label: `PDF-документы (${counts.pdfs})` },
    { id: 'all', label: `Все (${counts.total})` },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      {/* Галерея сканов */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text)]">
              Архив сканов и фото
            </h1>
            <p className="text-sm text-[var(--muted)] mt-1 tabular-nums">
              Всего {data.media.length} оцифрованных документов, метрик и семейных фотографий.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={scanQuery}
                onChange={(e) => setScanQuery(e.target.value)}
                placeholder="Фильтр по названию или DGS..."
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-8 pr-3 py-1.5 text-xs outline-none focus:border-[#2563eb]"
              />
            </div>
            <select
              value={folderFilter}
              onChange={(e) => setFolderFilter(e.target.value)}
              aria-label="Фильтр по коллекции"
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs outline-none"
            >
              {folders.map((f) => (
                <option key={f} value={f}>
                  {f === 'ALL' ? 'Все коллекции' : f}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Быстрые пилюли-фильтры */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Тип материалов">
          {kindTabs.map((t) => {
            const active = kindTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={active}
                onClick={() => setKindTab(t.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium tabular-nums transition cursor-pointer ${
                  active
                    ? 'bg-[#eff6ff] dark:bg-blue-950/60 text-[#2563eb] dark:text-blue-300 border border-[#bfdbfe] dark:border-blue-500/50 font-semibold'
                    : 'bg-[var(--surface)] text-[var(--muted)] border border-[var(--border)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {filteredMedia.slice(0, 60).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onOpenMedia(m)}
              className="group rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-left hover:border-[#2563eb] hover:shadow-xs transition cursor-pointer flex flex-col gap-2"
            >
              {m.type === 'image' ? (
                <div className="relative">
                  <img
                    src={m.url}
                    alt={m.title}
                    loading="lazy"
                    className="w-full h-28 object-cover object-[50%_15%] rounded-xl bg-[var(--surface-2)]"
                  />
                  {m.annotation && (
                    <span className="absolute top-1.5 right-1.5 rounded-full bg-white/90 dark:bg-slate-900/90 border border-[#bfdbfe] px-1.5 py-0.5 text-[9px] font-semibold text-[#2563eb]">
                      Разметка
                    </span>
                  )}
                </div>
              ) : (
                <div className="w-full h-28 rounded-xl bg-[#f8fafc] dark:bg-[var(--surface-2)] border border-[#e5e7eb] dark:border-[var(--border)] flex flex-col items-center justify-center gap-1">
                  <FileText className="w-7 h-7 text-[#6b7280]" aria-hidden="true" />
                  <span className="text-[10px] font-medium text-[#9ca3af]">PDF</span>
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-medium line-clamp-2 text-[var(--text)] group-hover:text-[#2563eb]">
                  {m.title}
                </div>
                <div className="text-[10px] text-[var(--muted)] truncate mt-0.5 flex items-center gap-1">
                  <FolderOpen className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{archivistMode ? m.folder : m.year || 'Архивный фонд'}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
        {filteredMedia.length > 60 && (
          <p className="text-xs text-[var(--muted)] text-center tabular-nums">
            Показаны первые 60 из {filteredMedia.length} найденных файлов. Уточните фильтр или поиск для просмотра остальных.
          </p>
        )}
      </section>

      {/* Трекер запросов и журнал проверенных тупиков — только в Режиме архивариуса */}
      {archivistMode ? (
        <>
          <section className="space-y-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text)] tabular-nums">
            Трекер архивных запросов ({data.archiveRequests.length})
          </h2>
          <p className="text-xs sm:text-sm text-[var(--muted)] mt-0.5">
            Статус официальных обращений в государственные и военные архивы с контрольными датами.
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[var(--surface-2)] text-[var(--muted)] border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3 font-semibold">ID</th>
                <th className="px-4 py-3 font-semibold">Архив</th>
                <th className="px-4 py-3 font-semibold">Целевые персоны / Цель</th>
                <th className="px-4 py-3 font-semibold">Статус</th>
                <th className="px-4 py-3 font-semibold">Контроль</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {data.archiveRequests.map((req) => {
                const st = STATUS_BADGE[req.status] || {
                  label: req.status,
                  cls: 'bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border)]',
                };
                return (
                  <tr key={req.reqId} className="hover:bg-[var(--surface-2)]/50 transition">
                    <td className="px-4 py-3 font-mono font-semibold whitespace-nowrap">{req.reqId}</td>
                    <td className="px-4 py-3 font-medium whitespace-nowrap">{req.archive}</td>
                    <td className="px-4 py-3 min-w-[260px]">
                      <div className="font-medium text-[var(--text)]">{req.targetPersons}</div>
                      <div className="text-[var(--muted)] mt-0.5">{req.lastReplySummary || req.purpose}</div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${st.cls}`}>
                        {st.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[var(--muted)] whitespace-nowrap">
                      {req.nextCheckDate || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Свёрнутый справочник проверенных тупиков */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <button
          type="button"
          onClick={() => setNegOpen((v) => !v)}
          className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[var(--surface-2)]/60 transition cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <ShieldX className="w-5 h-5 text-[var(--muted)]" aria-hidden="true" />
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-[var(--text)] tabular-nums">
                Проверенные тупики (Negative Proofs) — {data.negativeProofs.length}
              </h2>
              <p className="text-xs text-[var(--muted)]">
                Гипотезы и фонды, которые уже проверены документально и исключены из поиска
              </p>
            </div>
          </div>
          {negOpen ? <ChevronDown className="w-5 h-5 text-[var(--muted)]" /> : <ChevronRight className="w-5 h-5 text-[var(--muted)]" />}
        </button>

        {negOpen && (
          <div className="border-t border-[var(--border)] divide-y divide-[var(--border)]">
            {data.negativeProofs.map((np) => (
              <div key={np.code} className="px-5 py-3.5 text-xs sm:text-sm flex flex-col sm:flex-row sm:items-baseline gap-2">
                <span className="font-mono text-xs font-semibold text-[var(--muted)] shrink-0 w-44">{np.code}</span>
                <div>
                  <div className="font-semibold text-[var(--text)]">{np.title}</div>
                  <div className="text-[var(--muted)] mt-0.5">{np.result}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
        </>
      ) : (
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-5 py-4 text-xs text-[var(--muted)] flex items-center justify-between gap-3">
          <span>
            Служебный трекер запросов ({data.archiveRequests.length}) и журнал проверенных тупиков ({data.negativeProofs.length}) скрыты в обычном режиме.
          </span>
          <span className="font-medium text-[var(--text-secondary)] shrink-0">
            Включите «Режим архивариуса» вверху
          </span>
        </section>
      )}
    </div>
  );
}
