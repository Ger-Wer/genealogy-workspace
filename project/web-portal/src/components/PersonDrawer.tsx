import { useMemo } from 'react';
import { ArrowLeft, ArrowUpRight, FileText, X } from 'lucide-react';
import type { MediaItem, Person } from '../types';
import { formatRuDate, getInitials } from '../utils/personFormat';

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

const DOT_PLACEHOLDER = '\u0001';
const ABBR_TOKEN_RE =
  /(^|[\s(\[«"])(с|д|г|сл|х|хут|ст|обл|р-н|губ|у|пов|в|вв|ок|р|род|ум|кр|арк|л|стр|ф|оп|спр|им|ул|пер|п|пос|т|кн|ч|стт|др|пр|см|напр|т\.е|г\.р|урожд|замуж)\.(?=\s|$|[)\]»",;:])/gi;

function splitRussianSentences(text: string): string[] {
  const masked = text
    .replace(ABBR_TOKEN_RE, (_m, prefix: string, abbr: string) => `${prefix}${abbr}${DOT_PLACEHOLDER}`)
    .replace(/([А-ЯЁA-Z])\.([А-ЯЁA-Z])\./g, `$1${DOT_PLACEHOLDER}$2${DOT_PLACEHOLDER}`)
    .replace(/(^|[\s(\[])([А-ЯЁA-Z])\.(?=\s+[А-ЯЁA-Z])/g, `$1$2${DOT_PLACEHOLDER}`);
  return masked
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.replaceAll(DOT_PLACEHOLDER, '.').trim())
    .filter(Boolean);
}

function splitLeadSummary(text: string): { lead: string; rest: string } {
  const clean = formatRuDate(text.trim());
  if (!clean) return { lead: '', rest: '' };
  if (clean.length <= 360) return { lead: clean, rest: '' };
  const sentences = splitRussianSentences(clean);
  let lead = sentences[0] || '';
  let idx = 1;
  while (idx < sentences.length && lead.length + 1 + sentences[idx].length <= 300) {
    lead = `${lead} ${sentences[idx]}`;
    idx += 1;
  }
  const rest = sentences.slice(idx).join(' ').trim();
  return { lead, rest };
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
  const sortedMedia = useMemo(() => {
    if (!person) return [];
    const list = person.mediaIds.map((id) => mediaById[id]).filter(Boolean);
    return [...list].sort((a, b) => {
      const aScore = (a.annotation ? 4 : 0) + (a.type === 'image' ? 2 : 0);
      const bScore = (b.annotation ? 4 : 0) + (b.type === 'image' ? 2 : 0);
      return bScore - aScore;
    });
  }, [person, mediaById]);

  if (!person) return null;

  const statusLabel =
    person.layer === 1
      ? 'Подтверждено'
      : person.layer === 2
      ? 'Рабочий слой'
      : 'ДНК-якорь';

  const familyLinks = [
    person.fatherId ? { role: 'Отец', p: personsById[person.fatherId] } : null,
    person.motherId ? { role: 'Мать', p: personsById[person.motherId] } : null,
    ...person.spouseIds.map((id) => ({ role: 'Супруг(а)', p: personsById[id] })),
    ...person.childrenIds.map((id) => ({ role: 'Ребёнок', p: personsById[id] })),
  ].filter((x): x is { role: string; p: Person } => Boolean(x && x.p));

  const sortedEvents = [...person.events].sort(
    (a, b) => extractSortYear(a.date) - extractSortYear(b.date),
  );

  const formattedBirthDate = formatRuDate(person.birthDate || '');
  const formattedDeathDate = formatRuDate(person.deathDate || '');
  const lifeDatesStr = person.isLiving
    ? formattedBirthDate
      ? `род. ${formattedBirthDate}`
      : 'ныне здравствует'
    : `${formattedBirthDate || '—'} — ${formattedDeathDate || '?'}`;
  const mainPlaceStr =
    person.birthPlace && person.deathPlace && person.birthPlace !== person.deathPlace
      ? `${person.birthPlace} — ${person.deathPlace}`
      : person.birthPlace || person.place || '';
  const headerSubtitle = mainPlaceStr ? `${lifeDatesStr} · ${mainPlaceStr}` : lifeDatesStr;

  const { lead: summaryLead, rest: summaryRest } = splitLeadSummary(person.bio.summary);
  const filteredBadges = person.badges.filter(
    (b) => !/^(Сканов|Фото|Документов)\s*:/i.test(b.trim()),
  );
  const realLifeStatus =
    person.bio.lifeAndStatus &&
    !person.bio.lifeAndStatus.startsWith('Сведения о жизненном пути уточняются')
      ? person.bio.lifeAndStatus
      : '';

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/20 backdrop-blur-[2px]">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <aside
        aria-label={`Жизнеописание: ${person.fullName}`}
        className="relative z-10 w-full max-w-[960px] h-full border-l border-[var(--border)] bg-[var(--surface)] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Верхняя навигационная строка досье */}
        <div className="flex items-center justify-between gap-4 px-6 sm:px-8 py-3.5 border-b border-[#f3f4f6] dark:border-[var(--border)]">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted)] hover:text-[var(--text)] transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Назад к порталу</span>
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

        {/* Основное содержимое: просторный белый лист SoFA */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-6 sm:px-10 py-7 sm:py-8 space-y-8">
          {/* Шапка досье без тяжёлых коробок */}
          <header className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                {person.portraitUrl ? (
                  <img
                    src={person.portraitUrl}
                    alt={person.fullName}
                    className="w-14 h-14 rounded-xl object-cover object-[50%_15%] bg-[#f3f4f6] shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-[#f3f4f6] dark:bg-slate-800 flex items-center justify-center text-lg font-semibold text-[#374151] dark:text-slate-200 shrink-0">
                    {getInitials(person.fullName)}
                  </div>
                )}

                <div className="min-w-0">
                  <h2 className="text-[26px] sm:text-[28px] font-semibold tracking-tight leading-tight text-[var(--text)]">
                    {person.fullName}
                  </h2>
                  <p className="text-[14px] text-[#6b7280] dark:text-slate-400 tabular-nums mt-1">
                    {headerSubtitle}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0 sm:pt-1">
                <span className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                  {statusLabel}
                </span>
                {onSetAsRoot && person.layer !== 3 && (
                  <button
                    type="button"
                    onClick={() => onSetAsRoot(person.id)}
                    className="text-xs font-medium text-[#6b7280] hover:text-[#2563eb] transition cursor-pointer"
                  >
                    Сделать корнем
                  </button>
                )}
                {person.id !== 'M:P-0016' && (
                  <button
                    type="button"
                    onClick={() => onFindRelation(person.id)}
                    className="text-xs font-medium text-[#2563eb] hover:text-[#1d4ed8] transition cursor-pointer"
                  >
                    Показать связь
                  </button>
                )}
              </div>
            </div>

            {summaryLead && (
              <p className="text-[15px] leading-relaxed text-[#1f2937] dark:text-slate-200 max-w-3xl">
                {summaryLead}
              </p>
            )}
          </header>

          {/* Две воздушные колонки без рамок и карточек */}
          <div className="grid grid-cols-1 lg:grid-cols-[68fr_28fr] gap-10 items-start pt-2 border-t border-[#f3f4f6] dark:border-[var(--border)]">
            {/* ЛЕВАЯ КОЛОНКА (68%): Хронология + Архивные заметки + Галерея миниатюр */}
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
                        {sortedEvents.map((ev, idx) => {
                          const yr = extractSortYear(ev.date);
                          const isBirthOrDeath = ev.type === 'Рождение' || ev.type === 'Смерть';
                          const matchedScan = ev.mediaId
                            ? mediaById[ev.mediaId] || null
                            : yr < 9999
                            ? sortedMedia.find(
                                (m) =>
                                  m.year.includes(String(yr)) &&
                                  (!isBirthOrDeath || m.type === 'pdf' || m.folder.startsWith('FS-')),
                              ) || null
                            : null;
                          const eventText = ev.place ? `${ev.type} — ${ev.place}` : ev.type;

                          return (
                            <tr
                              key={idx}
                              className="border-b border-[#f3f4f6] dark:border-[var(--border)]/60 last:border-b-0"
                            >
                              <td className="py-3 pr-4 align-top tabular-nums text-[13.5px] text-[#6b7280] dark:text-slate-400 whitespace-nowrap">
                                {formatRuDate(ev.date || '') || 'Уточняется'}
                              </td>
                              <td className="py-3 align-top text-[14px] leading-relaxed text-[var(--text)]">
                                <span>{eventText}</span>
                                {matchedScan && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenMedia(matchedScan)}
                                    className="inline-flex items-center gap-0.5 ml-2 text-[12.5px] font-medium text-[#2563eb] hover:text-[#1d4ed8] transition cursor-pointer align-baseline whitespace-nowrap"
                                  >
                                    <span>Скан</span>
                                    <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                                  </button>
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

              {/* Архивные заметки (сворачиваемый чистый блок без дубля верхнего резюме) */}
              {(summaryRest || realLifeStatus || person.bio.sources || person.bio.openQuestions) && (
                <section className="pt-2 border-t border-[#f3f4f6] dark:border-[var(--border)]">
                  <details className="group" open>
                    <summary className="text-[15px] font-semibold text-[var(--text)] cursor-pointer select-none list-none flex items-center justify-between py-1">
                      <span>Архивные заметки и источники</span>
                      <span className="text-xs font-normal text-[#6b7280] group-open:hidden">
                        Показать
                      </span>
                    </summary>
                    <div className="mt-3 space-y-4 text-[13.5px] leading-relaxed text-[#4b5563] dark:text-slate-300">
                      {summaryRest && <p>{summaryRest}</p>}
                      {realLifeStatus && <p>{realLifeStatus}</p>}
                      {person.bio.sources && (
                        <div className="rounded-xl bg-[#f8fafc] dark:bg-[var(--surface-2)] border border-[#e5e7eb] dark:border-[var(--border)] p-3.5 text-xs whitespace-pre-wrap text-[#4b5563] dark:text-slate-300">
                          {person.bio.sources}
                        </div>
                      )}
                      {person.bio.openQuestions && (
                        <p className="text-xs text-[#6b7280]">
                          Открытые вопросы: {person.bio.openQuestions}
                        </p>
                      )}
                    </div>
                  </details>
                </section>
              )}

              {/* Галерея миниатюр документов и фото */}
              {sortedMedia.length > 0 && (
                <section
                  id="bio-media-gallery"
                  className="space-y-3 pt-2 border-t border-[#f3f4f6] dark:border-[var(--border)]"
                >
                  <div className="flex items-baseline justify-between">
                    <h3 className="text-[15px] font-semibold text-[var(--text)]">
                      Документы и фото ({sortedMedia.length})
                    </h3>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {sortedMedia.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onOpenMedia(m)}
                        className="group text-left rounded-xl border border-[#e5e7eb] dark:border-[var(--border)] bg-[var(--surface)] hover:border-[#2563eb] transition overflow-hidden cursor-pointer flex flex-col"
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
                            {m.year || m.folder}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>

            {/* ПРАВАЯ КОЛОНКА (28%): Чистая вертикальная мета-колонка без внешних рамок */}
            <aside className="space-y-5 min-w-0 text-[13.5px]">
              <div>
                <div className="text-[12px] font-medium text-[#9ca3af]">Рождение</div>
                <div className="mt-1 text-[var(--text)] tabular-nums">
                  {formattedBirthDate || 'Дата уточняется'}
                </div>
                {(person.birthPlace || person.place) && (
                  <div className="text-xs text-[#6b7280] mt-0.5">
                    {person.birthPlace || person.place}
                  </div>
                )}
              </div>

              {!person.isLiving && formattedDeathDate && (
                <div>
                  <div className="text-[12px] font-medium text-[#9ca3af]">Смерть</div>
                  <div className="mt-1 text-[var(--text)] tabular-nums">
                    {formattedDeathDate}
                  </div>
                  {person.deathPlace && (
                    <div className="text-xs text-[#6b7280] mt-0.5">{person.deathPlace}</div>
                  )}
                </div>
              )}

              {filteredBadges.length > 0 && (
                <div>
                  <div className="text-[12px] font-medium text-[#9ca3af]">Сословие и статус</div>
                  <div className="mt-1 text-[var(--text)]">{filteredBadges.join(' · ')}</div>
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

              <div>
                <div className="text-[12px] font-medium text-[#9ca3af]">Архивных материалов</div>
                <div className="mt-1 tabular-nums">
                  {sortedMedia.length > 0 ? (
                    <a
                      href="#bio-media-gallery"
                      className="text-[13.5px] font-medium text-[#2563eb] hover:text-[#1d4ed8] transition"
                    >
                      {sortedMedia.length} сканов →
                    </a>
                  ) : (
                    <span className="text-[var(--muted)]">Нет привязанных сканов</span>
                  )}
                </div>
              </div>
            </aside>
          </div>
        </div>
      </aside>
    </div>
  );
}
