import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, FileText, FolderOpen, Search, ShieldX } from 'lucide-react';
import type { FamilyData, MediaItem } from '../types';

interface ArchiveTabProps {
  data: FamilyData;
  onOpenMedia: (media: MediaItem) => void;
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  sent: { label: 'Отправлено', cls: 'bg-[#235789] text-white' },
  sent_unblocked: { label: 'Разблокировано / отправлено', cls: 'bg-[#1B6B4A] text-white' },
  sent_waiting: { label: 'Ждёт ответа', cls: 'bg-[#235789]/80 text-white' },
  confirmed_in_queue: { label: 'В очереди архива', cls: 'bg-[#6B3FA0] text-white' },
  paused_payment_sanctions: { label: 'На паузе (оплата РФ)', cls: 'bg-[#C26D1F] text-white' },
  deferred_until_zleev_m012: { label: 'Отложено', cls: 'bg-[var(--surface-2)] text-[var(--muted)]' },
  replied_negative: { label: 'Отрицательный ответ', cls: 'bg-zinc-500 text-white' },
  replied_formal: { label: 'Формальный ответ', cls: 'bg-zinc-500 text-white' },
  closed_negative: { label: 'Закрыто', cls: 'bg-zinc-600 text-white' },
  closed_suspended: { label: 'Служба приостановлена', cls: 'bg-zinc-600 text-white' },
};

export function ArchiveTab({ data, onOpenMedia }: ArchiveTabProps) {
  const [folderFilter, setFolderFilter] = useState<string>('ALL');
  const [scanQuery, setScanQuery] = useState('');
  const [negOpen, setNegOpen] = useState(false);

  const folders = useMemo(() => {
    const set = new Set(data.media.map((m) => m.folder));
    return ['ALL', ...Array.from(set)];
  }, [data.media]);

  const filteredMedia = useMemo(() => {
    const q = scanQuery.trim().toLowerCase();
    return data.media.filter((m) => {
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
  }, [data.media, folderFilter, scanQuery]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      {/* Галерея сканов */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-serif-display text-3xl sm:text-4xl font-bold">Архив сканов и фото</h1>
            <p className="text-sm text-[var(--muted)] mt-1">
              Всего {data.media.length} документов (FS-M-001..020, семейные альбомы и реставрированные портреты).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={scanQuery}
                onChange={(e) => setScanQuery(e.target.value)}
                placeholder="Фильтр по названию или DGS..."
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-8 pr-3 py-1.5 text-xs outline-none focus:border-[#1B6B4A]"
              />
            </div>
            <select
              value={folderFilter}
              onChange={(e) => setFolderFilter(e.target.value)}
              aria-label="Фильтр по папке"
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs outline-none"
            >
              {folders.map((f) => (
                <option key={f} value={f}>
                  {f === 'ALL' ? 'Все папки' : f}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {filteredMedia.slice(0, 60).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onOpenMedia(m)}
              className="group rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-left hover:border-[#1B6B4A] hover:shadow-sm transition cursor-pointer flex flex-col gap-2"
            >
              {m.type === 'image' ? (
                <img
                  src={m.url}
                  alt={m.title}
                  loading="lazy"
                  className="w-full h-28 object-cover object-[50%_15%] rounded-xl bg-[var(--surface-2)]"
                />
              ) : (
                <div className="w-full h-28 rounded-xl bg-[var(--surface-2)] flex flex-col items-center justify-center gap-1">
                  <FileText className="w-7 h-7 text-[#C26D1F]" />
                  <span className="text-[10px] font-mono text-[var(--muted)]">PDF</span>
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-medium line-clamp-2 group-hover:text-[#1B6B4A]">{m.title}</div>
                <div className="text-[10px] text-[var(--muted)] truncate mt-0.5 flex items-center gap-1">
                  <FolderOpen className="w-3 h-3 shrink-0" />
                  <span>{m.folder}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
        {filteredMedia.length > 60 && (
          <p className="text-xs text-[var(--muted)] text-center">
            Показаны первые 60 из {filteredMedia.length} найденных файлов. Уточните папку или поиск для просмотра остальных.
          </p>
        )}
      </section>

      {/* Трекер 15 архивных запросов */}
      <section className="space-y-4">
        <div>
          <h2 className="font-serif-display text-2xl sm:text-3xl font-bold">
            Трекер архивных запросов ({data.archiveRequests.length})
          </h2>
          <p className="text-xs sm:text-sm text-[var(--muted)]">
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
                  cls: 'bg-[var(--surface-2)] text-[var(--text)]',
                };
                return (
                  <tr key={req.reqId} className="hover:bg-[var(--surface-2)]/40 transition">
                    <td className="px-4 py-3 font-mono font-semibold whitespace-nowrap">{req.reqId}</td>
                    <td className="px-4 py-3 font-medium whitespace-nowrap">{req.archive}</td>
                    <td className="px-4 py-3 min-w-[260px]">
                      <div className="font-medium">{req.targetPersons}</div>
                      <div className="text-[var(--muted)] mt-0.5">{req.lastReplySummary || req.purpose}</div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${st.cls}`}>
                        {st.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[var(--muted)] whitespace-nowrap">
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
          className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[var(--surface-2)]/50 transition cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <ShieldX className="w-5 h-5 text-zinc-500" />
            <div>
              <h2 className="font-serif-display text-xl font-bold">
                Проверенные тупики (Negative Proofs) — {data.negativeProofs.length}
              </h2>
              <p className="text-xs text-[var(--muted)]">
                Гипотезы и фонды, которые уже проверены документально и исключены из поиска
              </p>
            </div>
          </div>
          {negOpen ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
        </button>

        {negOpen && (
          <div className="border-t border-[var(--border)] divide-y divide-[var(--border)]">
            {data.negativeProofs.map((np) => (
              <div key={np.code} className="px-5 py-3.5 text-xs sm:text-sm flex flex-col sm:flex-row sm:items-baseline gap-2">
                <span className="font-mono text-xs font-semibold text-zinc-500 shrink-0 w-36">{np.code}</span>
                <div>
                  <div className="font-semibold">{np.title}</div>
                  <div className="text-[var(--muted)] mt-0.5">{np.result}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
