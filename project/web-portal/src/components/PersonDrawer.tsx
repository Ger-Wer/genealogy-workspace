import { Calendar, FileText, MapPin, ShieldAlert, Users, X } from 'lucide-react';
import type { MediaItem, Person } from '../types';

interface PersonDrawerProps {
  person: Person | null;
  personsById: Record<string, Person>;
  mediaById: Record<string, MediaItem>;
  onClose: () => void;
  onSelectPerson: (person: Person) => void;
  onOpenMedia: (media: MediaItem) => void;
}

export function PersonDrawer({
  person,
  personsById,
  mediaById,
  onClose,
  onSelectPerson,
  onOpenMedia,
}: PersonDrawerProps) {
  if (!person) return null;

  const statusColor =
    person.layer === 1
      ? 'bg-[#1B6B4A] text-white'
      : person.layer === 2
      ? 'bg-[#C26D1F] text-white'
      : 'bg-[#6B3FA0] text-white';

  const statusLabel =
    person.layer === 1
      ? 'Подтверждено документально'
      : person.layer === 2
      ? 'Кандидат (ветка казаков Бовды)'
      : 'ДНК-якорь';

  const familyLinks = [
    person.fatherId ? { role: 'Отец', p: personsById[person.fatherId] } : null,
    person.motherId ? { role: 'Мать', p: personsById[person.motherId] } : null,
    ...person.spouseIds.map((id) => ({ role: 'Супруг(а)', p: personsById[id] })),
    ...person.childrenIds.map((id) => ({ role: 'Ребёнок', p: personsById[id] })),
  ].filter((x): x is { role: string; p: Person } => Boolean(x && x.p));

  const attachedMedia = person.mediaIds.map((id) => mediaById[id]).filter(Boolean);

  return (
    <aside
      aria-label={`Досье: ${person.fullName}`}
      className="fixed inset-y-0 right-0 z-40 w-full max-w-lg border-l border-[var(--border)] bg-[var(--surface)] shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Шапка */}
      <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] p-5 bg-[var(--surface-2)]">
        <div className="flex items-center gap-4 min-w-0">
          {person.portraitUrl ? (
            <img
              src={person.portraitUrl}
              alt={person.fullName}
              className="w-16 h-16 rounded-xl object-cover object-[50%_15%] border border-[var(--border)] shrink-0 shadow-sm"
            />
          ) : (
            <div className="w-16 h-16 rounded-xl bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center font-serif-display text-2xl font-bold text-[var(--muted)] shrink-0">
              {person.fullName
                .split(' ')
                .slice(0, 2)
                .map((w) => w[0])
                .join('')}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${statusColor}`}>
                {statusLabel}
              </span>
              <span className="text-[11px] font-mono text-[var(--muted)]">{person.id}</span>
            </div>
            <h2 className="font-serif-display text-2xl font-bold leading-tight">
              {person.fullName}
            </h2>
            {person.latName && <p className="text-xs text-[var(--muted)]">{person.latName}</p>}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть досье"
          className="rounded-lg p-1.5 hover:bg-[var(--surface)] transition cursor-pointer shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Тело досье */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {person.isCandidateBridge && (
          <div className="rounded-xl border border-[#C26D1F]/40 bg-[#C26D1F]/10 p-3.5 flex items-start gap-2.5 text-xs">
            <ShieldAlert className="w-4 h-4 text-[#C26D1F] shrink-0 mt-0.5" />
            <div>
              <strong className="font-semibold">Соединённый узел (M:P-0015 = M:P-0037):</strong> главный
              документальный кандидат №1 на роль отца Натальи Алексеевны Бовды (1949). Ожидает подтверждения актом ЗАГС Луганска.
            </div>
          </div>
        )}

        {/* Ключевые факты */}
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl border border-[var(--border)] p-3 bg-[var(--bg)]/50">
            <div className="flex items-center gap-1.5 text-[var(--muted)] mb-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>Годы жизни</span>
            </div>
            <div className="font-medium">
              {person.birthDate || '—'} — {person.deathDate || (person.isLiving ? 'ныне здравствует' : '—')}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border)] p-3 bg-[var(--bg)]/50">
            <div className="flex items-center gap-1.5 text-[var(--muted)] mb-1">
              <MapPin className="w-3.5 h-3.5" />
              <span>Место</span>
            </div>
            <div className="font-medium">{person.place || 'Уточняется'}</div>
          </div>
        </div>

        {/* Читаемая биография */}
        <section className="space-y-3">
          <h3 className="font-serif-display text-lg font-bold border-b border-[var(--border)] pb-1">
            Биография и исследование
          </h3>
          <div className="space-y-3 text-sm leading-relaxed">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-0.5">
                Краткая сводка
              </div>
              <p>{person.bio.summary}</p>
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-0.5">
                Жизненный путь / Военная служба / Сословие
              </div>
              <p>{person.bio.lifeAndStatus}</p>
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-0.5">
                Документальные источники и шифры
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs text-[var(--muted)] bg-[var(--surface-2)] rounded-xl p-3">
                {person.bio.sources}
              </pre>
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-0.5">
                Открытые вопросы
              </div>
              <p className="text-xs text-[var(--muted)]">{person.bio.openQuestions}</p>
            </div>
          </div>
        </section>

        {/* События */}
        {person.events.length > 0 && (
          <section className="space-y-2">
            <h3 className="font-serif-display text-lg font-bold border-b border-[var(--border)] pb-1">
              Хронология событий
            </h3>
            <div className="rounded-xl border border-[var(--border)] overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-[var(--surface-2)] text-[var(--muted)]">
                  <tr>
                    <th className="px-3 py-2 font-medium">Событие</th>
                    <th className="px-3 py-2 font-medium">Дата</th>
                    <th className="px-3 py-2 font-medium">Место</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {person.events.map((ev, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2 font-medium">{ev.type}</td>
                      <td className="px-3 py-2">{ev.date || '—'}</td>
                      <td className="px-3 py-2 text-[var(--muted)]">{ev.place}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Семья */}
        {familyLinks.length > 0 && (
          <section className="space-y-2">
            <h3 className="font-serif-display text-lg font-bold border-b border-[var(--border)] pb-1 flex items-center gap-2">
              <Users className="w-4 h-4 text-[var(--muted)]" />
              Семья и связи
            </h3>
            <div className="grid grid-cols-1 gap-1.5">
              {familyLinks.map(({ role, p }, i) => (
                <button
                  key={`${p.id}-${i}`}
                  type="button"
                  onClick={() => onSelectPerson(p)}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] px-3 py-2 text-left hover:bg-[var(--surface-2)] transition cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="text-[11px] text-[var(--muted)] mr-2">{role}:</span>
                    <span className="text-sm font-medium">{p.fullName}</span>
                  </div>
                  <span className="text-xs text-[var(--muted)] shrink-0">
                    {p.birthYear ? `${p.birthYear}` : ''}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Галерея сканов */}
        {attachedMedia.length > 0 && (
          <section className="space-y-2">
            <h3 className="font-serif-display text-lg font-bold border-b border-[var(--border)] pb-1">
              Прикреплённые сканы и фото ({attachedMedia.length})
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {attachedMedia.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onOpenMedia(m)}
                  className="group rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/50 p-2 text-left hover:border-[#1B6B4A] transition cursor-pointer flex flex-col gap-1.5"
                >
                  {m.type === 'image' ? (
                    <img
                      src={m.url}
                      alt={m.title}
                      loading="lazy"
                      className="w-full h-24 object-cover object-[50%_15%] rounded-lg"
                    />
                  ) : (
                    <div className="w-full h-24 rounded-lg bg-[var(--surface)] border border-[var(--border)] flex flex-col items-center justify-center gap-1 text-[var(--muted)]">
                      <FileText className="w-6 h-6 text-[#C26D1F]" />
                      <span className="text-[10px] font-mono">PDF</span>
                    </div>
                  )}
                  <div className="text-xs font-medium line-clamp-2 group-hover:text-[#1B6B4A]">
                    {m.title}
                  </div>
                  <div className="text-[10px] text-[var(--muted)] truncate">{m.folder}</div>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </aside>
  );
}
