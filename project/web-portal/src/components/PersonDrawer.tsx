import { useMemo } from 'react';
import { ArrowLeft, ArrowUpRight, FileText, MapPin, X } from 'lucide-react';
import type { ArchivePlace, MediaItem, Person, TreeUnion } from '../types';
import { formatRuDate, getInitials } from '../utils/personFormat';

interface PersonDrawerProps {
  person: Person | null;
  personsById: Record<string, Person>;
  mediaById: Record<string, MediaItem>;
  placesById: Record<string, ArchivePlace>;
  unions: TreeUnion[];
  archivistMode: boolean;
  onClose: () => void;
  onSelectPerson: (person: Person) => void;
  onOpenMedia: (media: MediaItem) => void;
  onFindRelation: (personId: string) => void;
  onSetAsRoot?: (personId: string) => void;
  onSelectPlace?: (placeName: string) => void;
}

export function PersonDrawer({
  person,
  personsById,
  mediaById,
  placesById,
  unions,
  archivistMode,
  onClose,
  onSelectPerson,
  onOpenMedia,
  onFindRelation,
  onSetAsRoot,
  onSelectPlace,
}: PersonDrawerProps) {
  const sortedMedia = useMemo(() => {
    if (!person) return [];
    const list = person.mediaIds.map((id) => mediaById[id]).filter(Boolean);
    return [...list].sort((a, b) => {
      const aScore = (a.annotation ? 4 : 0) + (a.type === 'image' ? 2 : 0);
      const bScore = (b.annotation ? 4 : 0) + (b.type === 'image' ? 2 : 0);
      return bScore - aScore;
    });
  }, [person, mediaById]);

  const familyLinks = useMemo(() => {
    if (!person) return [];
    const links: Array<{ role: string; p: Person }> = [];
    const seen = new Set<string>();
    const addLink = (role: string, pid?: string | null) => {
      if (!pid || !personsById[pid] || seen.has(pid)) return;
      seen.add(pid);
      links.push({ role, p: personsById[pid] });
    };
    addLink('Отец', person.fatherId);
    addLink('Мать', person.motherId);

    // Супруги и дети через TreeUnion[]
    for (const u of unions) {
      if (u.partner1Id === person.id && u.partner2Id) {
        addLink('Супруг(а)', u.partner2Id);
      } else if (u.partner2Id === person.id && u.partner1Id) {
        addLink('Супруг(а)', u.partner1Id);
      }
      if (u.partner1Id === person.id || u.partner2Id === person.id) {
        for (const cid of u.childIds) {
          const cp = personsById[cid];
          addLink(cp?.sex === 'F' ? 'Дочь' : cp?.sex === 'M' ? 'Сын' : 'Ребёнок', cid);
        }
      }
    }
    person.spouseIds.forEach((id) => addLink('Супруг(а)', id));
    person.childrenIds.forEach((id) => addLink('Ребёнок', id));
    return links;
  }, [person, personsById, unions]);

  const lifePlaces = useMemo(() => {
    if (!person) return [];
    const res: ArchivePlace[] = [];
    const seen = new Set<string>();
    const pushPlace = (pid?: string | null) => {
      if (!pid || seen.has(pid)) return;
      const pl = placesById[pid];
      if (pl && pl.kind !== 'archive') {
        seen.add(pid);
        res.push(pl);
      }
    };
    pushPlace(person.vital?.birth?.placeId);
    pushPlace(person.vital?.death?.placeId);
    for (const ev of person.events) {
      pushPlace(ev.placeId);
    }
    return res;
  }, [person, placesById]);

  if (!person) return null;

  const birthDateFmt = formatRuDate(person.vital?.birth?.dateText || person.birthDate || '');
  const birthPlaceStr = person.vital?.birth?.placeName || person.birthPlace || person.place || '';
  const deathDateFmt = person.isLiving
    ? ''
    : formatRuDate(person.vital?.death?.dateText || person.deathDate || '');
  const deathPlaceStr = person.isLiving
    ? ''
    : person.vital?.death?.placeName || person.deathPlace || '';

  const lifeDatesStr = person.isLiving
    ? birthDateFmt
      ? `род. ${birthDateFmt}`
      : 'ныне здравствует'
    : `${birthDateFmt || '—'} — ${deathDateFmt || '?'}`;

  const mainPlaceStr =
    birthPlaceStr && deathPlaceStr && birthPlaceStr !== deathPlaceStr
      ? `${birthPlaceStr} — ${deathPlaceStr}`
      : birthPlaceStr || deathPlaceStr || '';
  const headerSubtitle = mainPlaceStr ? `${lifeDatesStr} · ${mainPlaceStr}` : lifeDatesStr;

  const sortedEvents = [...person.events].sort(
    (a, b) => (a.sortYear ?? 9999) - (b.sortYear ?? 9999),
  );

  const altNameItems = [
    ...(person.maidenSurname ? [`урожд. ${person.maidenSurname}`] : []),
    ...(person.alternateNames || []),
  ];

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-slate-900/25 backdrop-blur-[2px] p-3 sm:p-6 md:p-8 flex items-start justify-center">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <aside
        aria-label={`Жизнеописание: ${person.fullName}`}
        className="relative z-10 w-full max-w-[920px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl overflow-hidden my-auto"
      >
        {/* Верхняя строка навигации */}
        <div className="flex items-center justify-between gap-4 px-6 sm:px-8 py-3.5 border-b border-[#f1f5f9] dark:border-[var(--border)]">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted)] hover:text-[var(--text)] transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Назад</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть досье"
            className="rounded-lg p-1.5 text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Основной белый лист */}
        <div className="px-6 sm:px-10 py-7 sm:py-8 space-y-8">
          <header className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                {person.portraitUrl ? (
                  <img
                    src={person.portraitUrl}
                    alt={person.fullName}
                    className="w-14 h-14 rounded-xl object-cover object-[50%_15%] bg-[#f3f4f6] border border-[#e5e7eb] dark:border-[var(--border)] shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-[#f3f4f6] dark:bg-slate-800 flex items-center justify-center text-lg font-semibold text-[#374151] dark:text-slate-200 shrink-0">
                    {getInitials(person.fullName)}
                  </div>
                )}

                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <h2 className="text-[24px] sm:text-[28px] font-semibold tracking-tight leading-tight text-[var(--text)]">
                      {person.fullName}
                    </h2>
                    {archivistMode && (
                      <span className="font-mono text-[11px] rounded bg-[#f1f5f9] dark:bg-slate-800 px-1.5 py-0.5 text-[#64748b]">
                        {person.id}
                      </span>
                    )}
                  </div>
                  <p className="text-[14px] text-[#6b7280] dark:text-slate-400 tabular-nums mt-1">
                    {headerSubtitle}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 sm:pt-1">
                {onSetAsRoot && person.layer !== 3 && (
                  <button
                    type="button"
                    onClick={() => onSetAsRoot(person.id)}
                    className="rounded-lg border border-[#e5e7eb] dark:border-[var(--border)] bg-[#f8fafc] dark:bg-[var(--surface-2)] px-3 py-1.5 text-xs font-medium text-[var(--text)] hover:border-[#2563eb] hover:text-[#2563eb] transition cursor-pointer"
                  >
                    Построить дерево от него
                  </button>
                )}
                {person.id !== 'M:P-0016' && (
                  <button
                    type="button"
                    onClick={() => onFindRelation(person.id)}
                    className="rounded-lg border border-[#bfdbfe] bg-[#eff6ff] dark:bg-blue-950/50 px-3 py-1.5 text-xs font-medium text-[#2563eb] hover:text-[#1d4ed8] transition cursor-pointer"
                  >
                    Связь
                  </button>
                )}
              </div>
            </div>

            {person.shortBio && (
              <p className="text-[15px] leading-relaxed text-[#1f2937] dark:text-slate-200 max-w-3xl">
                {person.shortBio}
              </p>
            )}
          </header>

          {/* Две воздушные колонки */}
          <div className="grid grid-cols-1 lg:grid-cols-[68fr_28fr] gap-10 items-start pt-4 border-t border-[#f1f5f9] dark:border-[var(--border)]">
            {/* ЛЕВАЯ КОЛОНКА (68%) */}
            <div className="space-y-8 min-w-0">
              <section className="space-y-2">
                <h3
                  id="bio-timeline-heading"
                  className="text-[16px] font-semibold text-[var(--text)]"
                >
                  Хронология
                </h3>

                {sortedEvents.length > 0 ? (
                  <div
                    role="region"
                    aria-labelledby="bio-timeline-heading"
                    tabIndex={0}
                    className="overflow-x-auto"
                  >
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#e5e7eb] dark:border-[var(--border)] text-[12px] font-medium text-[#9ca3af]">
                          <th scope="col" className="py-2 pr-4 font-medium w-[112px]">
                            Год
                          </th>
                          <th scope="col" className="py-2 font-medium">
                            Событие
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {sortedEvents.map((ev) => {
                          const linkedScan =
                            ev.mediaIds?.length > 0 ? mediaById[ev.mediaIds[0]] || null : null;
                          const evTitle =
                            ev.placeName && !ev.title.includes(ev.placeName)
                              ? `${ev.title} — ${ev.placeName}`
                              : ev.title;

                          return (
                            <tr
                              key={ev.id}
                              className="border-b border-[#f3f4f6] dark:border-[var(--border)]/60 last:border-b-0"
                            >
                              <td className="py-3 pr-4 align-top tabular-nums text-[13.5px] text-[#6b7280] dark:text-slate-400 whitespace-nowrap">
                                {formatRuDate(ev.dateText || '') || 'Уточняется'}
                              </td>
                              <td className="py-3 align-top text-[14px] leading-relaxed text-[var(--text)]">
                                <span>{evTitle}</span>
                                {linkedScan && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenMedia(linkedScan)}
                                    className="inline-flex items-center gap-0.5 ml-2 text-[12.5px] font-medium text-[#2563eb] hover:text-[#1d4ed8] transition cursor-pointer align-baseline whitespace-nowrap"
                                  >
                                    <span>Скан</span>
                                    <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                                  </button>
                                )}
                                {archivistMode && ev.sourceRef && (
                                  <span className="block text-[11px] font-mono text-[#64748b] mt-0.5">
                                    {ev.sourceRef}
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-sm text-[#6b7280]">События хронологии уточняются.</p>
                )}
              </section>

              {sortedMedia.length > 0 && (
                <section
                  id="bio-media-gallery"
                  className="space-y-3 pt-4 border-t border-[#f1f5f9] dark:border-[var(--border)]"
                >
                  <h3 className="text-[15px] font-semibold text-[var(--text)]">
                    Документы и фото ({sortedMedia.length})
                  </h3>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {sortedMedia.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onOpenMedia(m)}
                        className="group rounded-xl border border-[#e5e7eb] dark:border-[var(--border)] bg-[var(--surface)] overflow-hidden text-left hover:border-[#2563eb] transition cursor-pointer"
                      >
                        {m.type === 'image' ? (
                          <img
                            src={m.url}
                            alt={m.title}
                            loading="lazy"
                            className="w-full h-24 object-cover object-[50%_15%] bg-[#f5f5f7]"
                          />
                        ) : (
                          <div className="w-full h-24 bg-[#f8fafc] dark:bg-[var(--surface-2)] flex flex-col items-center justify-center gap-1">
                            <FileText className="w-5 h-5 text-[#6b7280]" aria-hidden="true" />
                            <span className="text-[10px] font-medium text-[#9ca3af]">PDF</span>
                          </div>
                        )}
                        <div className="p-2.5">
                          <div className="text-xs font-medium text-[var(--text)] line-clamp-2 group-hover:text-[#2563eb]">
                            {m.title}
                          </div>
                          <div className="text-[10px] text-[#6b7280] tabular-nums mt-0.5 truncate">
                            {m.year || 'Архив'}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Спойлер заметок исследователя (свёрнут по умолчанию, раскрыт в Режиме архивариуса) */}
              {person.researchNotes.length > 0 && (
                <section className="pt-4 border-t border-[#f1f5f9] dark:border-[var(--border)]">
                  <details
                    key={`${person.id}-${archivistMode ? 'arch' : 'user'}`}
                    className="group"
                    open={archivistMode}
                  >
                    <summary className="text-[14px] font-medium text-[#64748b] hover:text-[var(--text)] cursor-pointer select-none list-none flex items-center justify-between py-1 transition">
                      <span>Материалы исследования и архивные шифры ({person.researchNotes.length})</span>
                      <span className="text-xs font-normal text-[#2563eb] group-open:hidden">
                        Показать
                      </span>
                      <span className="text-xs font-normal text-[#94a3b8] hidden group-open:inline">
                        Скрыть
                      </span>
                    </summary>
                    <div className="mt-3 space-y-2.5 text-[13px] leading-relaxed text-[#475569] dark:text-slate-300">
                      {person.researchNotes.map((rn) => (
                        <div
                          key={rn.id}
                          className="rounded-xl bg-[#f8fafc] dark:bg-[var(--surface-2)] border border-[#e2e8f0] dark:border-[var(--border)] px-3.5 py-2.5"
                        >
                          {rn.ref && (
                            <span className="inline-block font-mono text-[11px] font-semibold text-[#2563eb] mr-2">
                              {rn.ref}
                            </span>
                          )}
                          <span className="text-xs">{rn.body}</span>
                        </div>
                      ))}
                    </div>
                  </details>
                </section>
              )}
            </div>

            {/* ПРАВАЯ КОЛОНКА (28%): Чистая вертикальная мета-колонка */}
            <aside className="space-y-5 min-w-0 text-[13.5px]">
              <div>
                <div className="text-[12px] font-medium text-[#9ca3af]">Рождение</div>
                <div className="mt-1 text-[var(--text)] tabular-nums">
                  {birthDateFmt || 'Дата уточняется'}
                </div>
                {birthPlaceStr && (
                  <div className="text-xs text-[#6b7280] mt-0.5">{birthPlaceStr}</div>
                )}
              </div>

              {!person.isLiving && (deathDateFmt || deathPlaceStr) && (
                <div>
                  <div className="text-[12px] font-medium text-[#9ca3af]">Смерть</div>
                  <div className="mt-1 text-[var(--text)] tabular-nums">
                    {deathDateFmt || 'Дата уточняется'}
                  </div>
                  {deathPlaceStr && (
                    <div className="text-xs text-[#6b7280] mt-0.5">{deathPlaceStr}</div>
                  )}
                </div>
              )}

              {person.estates.length > 0 && (
                <div>
                  <div className="text-[12px] font-medium text-[#9ca3af]">Сословие</div>
                  <div className="mt-1 text-[var(--text)]">{person.estates.join(' · ')}</div>
                </div>
              )}

              {altNameItems.length > 0 && (
                <div>
                  <div className="text-[12px] font-medium text-[#9ca3af]">Варианты имени</div>
                  <ul className="mt-1 space-y-0.5 text-xs text-[#4b5563] dark:text-slate-300">
                    {altNameItems.map((alt) => (
                      <li key={alt}>{alt}</li>
                    ))}
                  </ul>
                </div>
              )}

              {familyLinks.length > 0 && (
                <div>
                  <div className="text-[12px] font-medium text-[#9ca3af] mb-1.5">Семья</div>
                  <ul className="space-y-2">
                    {familyLinks.map(({ role, p }) => (
                      <li key={`${role}-${p.id}`} className="flex flex-col">
                        <span className="text-[11px] text-[#9ca3af]">{role}</span>
                        <button
                          type="button"
                          onClick={() => onSelectPerson(p)}
                          className="text-left text-[13.5px] font-medium text-[var(--text)] hover:text-[#2563eb] transition cursor-pointer"
                        >
                          {p.fullName}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {lifePlaces.length > 0 && (
                <div>
                  <div className="text-[12px] font-medium text-[#9ca3af] mb-1.5">Места жизни</div>
                  <ul className="space-y-1">
                    {lifePlaces.map((pl) => (
                      <li key={pl.id}>
                        <button
                          type="button"
                          onClick={() => onSelectPlace?.(pl.name)}
                          className="inline-flex items-center gap-1.5 text-left text-[13px] font-medium text-[#2563eb] hover:text-[#1d4ed8] transition cursor-pointer"
                        >
                          <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{pl.name}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </aside>
          </div>
        </div>
      </aside>
    </div>
  );
}
