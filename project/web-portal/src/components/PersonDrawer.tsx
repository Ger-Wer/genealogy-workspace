import { Calendar, Clock, Crosshair, FileText, GitMerge, MapPin, ShieldAlert, Users, X } from 'lucide-react';
import type { MediaItem, Person } from '../types';

interface PersonDrawerProps {
  person: Person | null;
  personsById: Record<string, Person>;
  mediaById: Record<string, MediaItem>;
  onClose: () => void;
  onSelectPerson: (person: Person) => void;
  onOpenMedia: (media: MediaItem) => void;
  onFindRelation: (personId: string) => void;
  onSetAsRoot?: (personId: string) => void;
}

function extractSortYear(dateStr: string): number {
  const m = dateStr.match(/\b(1[6-9]\d{2}|20\d{2})\b/);
  return m ? parseInt(m[1], 10) : 9999;
}

export function PersonDrawer({
  person,
  personsById,
  mediaById,
  onClose,
  onSelectPerson,
  onOpenMedia,
  onFindRelation,
  onSetAsRoot,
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
      ? 'Рабочий слой / Кандидат'
      : 'ДНК-якорь';

  const familyLinks = [
    person.fatherId ? { role: 'Отец', p: personsById[person.fatherId] } : null,
    person.motherId ? { role: 'Мать', p: personsById[person.motherId] } : null,
    ...person.spouseIds.map((id) => ({ role: 'Супруг(а)', p: personsById[id] })),
    ...person.childrenIds.map((id) => ({ role: 'Ребёнок', p: personsById[id] })),
  ].filter((x): x is { role: string; p: Person } => Boolean(x && x.p));

  const attachedMedia = person.mediaIds.map((id) => mediaById[id]).filter(Boolean);

  const sortedEvents = [...person.events].sort(
    (a, b) => extractSortYear(a.date) - extractSortYear(b.date),
  );

  return (
    <aside
      aria-label={`Досье: ${person.fullName}`}
      className="fixed inset-y-0 right-0 z-40 w-full max-w-4xl border-l border-[var(--border)] bg-[var(--surface)] shadow-2xl flex flex-col overflow-hidden"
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

      {/* Двухколоночное тело досье (на мобильном стекается вертикально) */}
      <div className="flex-1 overflow-y-auto overscroll-contain p-5">
        {person.isCandidateBridge && (
          <div className="mb-5 rounded-xl border border-[#C26D1F]/40 bg-[#C26D1F]/10 p-3.5 flex items-start gap-2.5 text-xs">
            <ShieldAlert className="w-4 h-4 text-[#C26D1F] shrink-0 mt-0.5" />
            <div>
              <strong className="font-semibold">Соединённый узел:</strong> документальный мост между слоями.
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-6 items-start">
          {/* ЛЕВАЯ КОЛОНКА — Хронология жизни + Жизнеописание */}
          <div className="space-y-6 min-w-0">
            {/* Вертикальный таймлайн событий */}
            <section className="space-y-3">
              <h3 className="font-serif-display text-lg font-bold border-b border-[var(--border)] pb-1 flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#1B6B4A]" />
                Хронология жизни
              </h3>
              {sortedEvents.length > 0 ? (
                <ol className="relative border-l-2 border-[#1B6B4A]/30 ml-2.5 pl-4 space-y-4">
                  {sortedEvents.map((ev, i) => {
                    const yr = extractSortYear(ev.date);
                    const matchingMedia =
                      yr < 9999
                        ? attachedMedia.filter((m) => m.year.includes(String(yr))).slice(0, 3)
                        : [];
                    return (
                      <li key={i} className="relative">
                        <span className="absolute -left-[23px] top-1 w-3 h-3 rounded-full bg-[#1B6B4A] border-2 border-[var(--surface)]" />
                        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/50 p-3 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#1B6B4A] dark:text-emerald-300">
                              {ev.date || 'Дата уточняется'}
                            </span>
                            <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-medium">
                              {ev.type}
                            </span>
                          </div>
                          {ev.place && (
                            <p className="text-xs text-[var(--muted)] leading-snug">{ev.place}</p>
                          )}
                          {matchingMedia.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {matchingMedia.map((m) => (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => onOpenMedia(m)}
                                  className="inline-flex items-center gap-1 rounded-md border border-[#1B6B4A]/30 bg-[#1B6B4A]/10 px-2 py-0.5 text-[10px] font-medium text-[#1B6B4A] dark:text-emerald-300 hover:bg-[#1B6B4A] hover:text-white transition cursor-pointer"
                                >
                                  <FileText className="w-3 h-3" />
                                  <span className="truncate max-w-[160px]">{m.filename}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="text-xs text-[var(--muted)]">События хронологии уточняются.</p>
              )}
            </section>

            {/* Биография и архивная сводка */}
            <section className="space-y-3">
              <h3 className="font-serif-display text-lg font-bold border-b border-[var(--border)] pb-1">
                Биография и архивные заметки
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
          </div>

          {/* ПРАВАЯ КОЛОНКА — Паспорт персоны, семья и сканы */}
          <div className="space-y-5 min-w-0">
            {/* Паспорт персоны */}
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)]/50 p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2">
                <span className="font-serif-display text-base font-bold">Паспорт персоны</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {onSetAsRoot && person.layer !== 3 && (
                    <button
                      type="button"
                      onClick={() => onSetAsRoot(person.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-400/70 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-200 px-2 py-1 text-[11px] font-medium hover:bg-blue-100 transition cursor-pointer"
                    >
                      <Crosshair className="w-3 h-3" />
                      <span>Сделать корнем</span>
                    </button>
                  )}
                  {person.id !== 'M:P-0016' && (
                    <button
                      type="button"
                      onClick={() => onFindRelation(person.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#1B6B4A] text-white px-2.5 py-1 text-[11px] font-medium hover:opacity-90 transition cursor-pointer"
                    >
                      <GitMerge className="w-3 h-3" />
                      <span>Связь от центра</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div>
                  <div className="flex items-center gap-1.5 text-[var(--muted)]">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Годы жизни</span>
                  </div>
                  <div className="font-medium mt-0.5">
                    {person.birthDate || '—'} — {person.deathDate || (person.isLiving ? 'ныне здравствует' : '—')}
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-1.5 text-[var(--muted)]">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Место рождения / жительства</span>
                  </div>
                  <div className="font-medium mt-0.5">{person.place || 'Уточняется'}</div>
                </div>

                {person.badges.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {person.badges.map((b) => (
                      <span
                        key={b}
                        className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-medium"
                      >
                        {b}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Семья */}
            {familyLinks.length > 0 && (
              <section className="space-y-2">
                <h3 className="font-serif-display text-base font-bold border-b border-[var(--border)] pb-1 flex items-center gap-2">
                  <Users className="w-4 h-4 text-[var(--muted)]" />
                  Семья и связи ({familyLinks.length})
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
                        <span className="text-[11px] text-[var(--muted)] mr-1.5">{role}:</span>
                        <span className="text-xs font-medium">{p.fullName}</span>
                      </div>
                      <span className="text-[11px] text-[var(--muted)] shrink-0">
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
                <h3 className="font-serif-display text-base font-bold border-b border-[var(--border)] pb-1">
                  Прикреплённые сканы и фото ({attachedMedia.length})
                </h3>
                <div className="grid grid-cols-2 gap-2">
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
                          className="w-full h-20 object-cover object-[50%_15%] rounded-lg"
                        />
                      ) : (
                        <div className="w-full h-20 rounded-lg bg-[var(--surface)] border border-[var(--border)] flex flex-col items-center justify-center gap-1 text-[var(--muted)]">
                          <FileText className="w-5 h-5 text-[#C26D1F]" />
                          <span className="text-[10px] font-mono">PDF</span>
                        </div>
                      )}
                      <div className="text-[11px] font-medium line-clamp-2 group-hover:text-[#1B6B4A]">
                        {m.title}
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
