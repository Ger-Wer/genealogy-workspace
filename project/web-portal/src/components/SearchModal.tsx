import { useEffect, useMemo, useRef, useState } from 'react';
import { FileText, MapPin, Search, User, X } from 'lucide-react';
import type { FamilyData, MediaItem, Person } from '../types';

interface SearchModalProps {
  open: boolean;
  data: FamilyData;
  archivistMode: boolean;
  onClose: () => void;
  onSelectPerson: (person: Person) => void;
  onSelectMedia: (media: MediaItem) => void;
  onSelectMapPoint: (placeName: string) => void;
}

export function SearchModal({
  open,
  data,
  archivistMode,
  onClose,
  onSelectPerson,
  onSelectMedia,
  onSelectMapPoint,
}: SearchModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      setQuery('');
      dlg.showModal();
      setTimeout(() => inputRef.current?.focus(), 20);
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return {
        persons: data.persons.slice(0, 6),
        places: data.mapPoints.slice(0, 4),
        media: data.media.slice(0, 4),
      };
    }
    return {
      persons: data.persons
        .filter(
          (p) =>
            p.fullName.toLowerCase().includes(q) ||
            p.latName.toLowerCase().includes(q) ||
            p.maidenSurname.toLowerCase().includes(q) ||
            p.alternateNames.some((a) => a.toLowerCase().includes(q)) ||
            p.place.toLowerCase().includes(q) ||
            p.shortBio.toLowerCase().includes(q) ||
            (archivistMode && p.id.toLowerCase().includes(q)) ||
            (archivistMode && p.sourceIds.some((s) => s.toLowerCase().includes(q))),
        )
        .slice(0, 8),
      places: (data.places?.length ? data.places : data.mapPoints)
        .filter(
          (pt) =>
            pt.name.toLowerCase().includes(q) ||
            pt.jurisdiction.toLowerCase().includes(q) ||
            pt.description.toLowerCase().includes(q),
        )
        .slice(0, 5),
      media: data.media
        .filter(
          (m) =>
            m.title.toLowerCase().includes(q) ||
            m.archiveRef.toLowerCase().includes(q) ||
            m.filename.toLowerCase().includes(q)
        )
        .slice(0, 6),
    };
  }, [query, data]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      aria-label="Глобальный поиск по архиву"
      className="m-auto mt-16 w-[92vw] max-w-2xl rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-2xl p-0 overflow-hidden"
    >
      <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3">
        <Search className="w-4 h-4 text-[var(--muted)] shrink-0" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Поиск по именам, сёлам, шифрам (DGS, ДАХО, РГАДА)..."
          className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--muted)]"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть поиск"
          className="rounded-lg p-1 hover:bg-[var(--surface-2)] transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="max-h-[65vh] overflow-y-auto p-3 space-y-4">
        {results.persons.length > 0 && (
          <div>
            <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              Персоны
            </div>
            <div className="space-y-1">
              {results.persons.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onSelectPerson(p);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-[var(--surface-2)] transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <User className="w-4 h-4 text-[var(--emerald)] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{p.fullName}</div>
                      <div className="text-xs text-[var(--muted)] truncate">
                        {p.birthDate || '?'} {p.place ? `• ${p.place}` : ''}
                      </div>
                    </div>
                  </div>
                  {archivistMode && (
                    <span className="text-[11px] font-mono text-[var(--muted)] shrink-0">{p.id}</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {results.places.length > 0 && (
          <div>
            <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              Населённые пункты
            </div>
            <div className="space-y-1">
              {results.places.map((pt) => (
                <button
                  key={pt.name}
                  type="button"
                  onClick={() => {
                    onSelectMapPoint(pt.name);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-[var(--surface-2)] transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MapPin className="w-4 h-4 text-[var(--sapphire)] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{pt.name}</div>
                      <div className="text-xs text-[var(--muted)] truncate">{pt.jurisdiction}</div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {results.media.length > 0 && (
          <div>
            <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              Архивные сканы и фото
            </div>
            <div className="space-y-1">
              {results.media.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onSelectMedia(m);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-[var(--surface-2)] transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="w-4 h-4 text-[var(--amber)] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{m.title}</div>
                      <div className="text-xs text-[var(--muted)] truncate">{m.archiveRef}</div>
                    </div>
                  </div>
                  {archivistMode && (
                    <span className="text-[11px] font-mono text-[var(--muted)] shrink-0">{m.folder}</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {results.persons.length === 0 && results.places.length === 0 && results.media.length === 0 && (
          <div className="py-8 text-center text-sm text-[var(--muted)]">
            Ничего не найдено по запросу «{query}»
          </div>
        )}
      </div>
    </dialog>
  );
}
