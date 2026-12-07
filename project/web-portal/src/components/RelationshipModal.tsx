import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ArrowRightLeft, GitMerge, Search, X } from 'lucide-react';
import type { Person } from '../types';

interface RelationshipModalProps {
  open: boolean;
  persons: Person[];
  personsById: Record<string, Person>;
  initialTargetId: string | null;
  onClose: () => void;
  onSelectPerson: (person: Person) => void;
}

interface PathStep {
  person: Person;
  edgeLabel: string | null;
  deltaGen: number; // +1 вверх (родитель), -1 вниз (ребёнок), 0 супруг(а)
}

function findRelationPath(
  startId: string,
  endId: string,
  personsById: Record<string, Person>,
): PathStep[] | null {
  if (!personsById[startId] || !personsById[endId]) return null;
  if (startId === endId) {
    return [{ person: personsById[startId], edgeLabel: null, deltaGen: 0 }];
  }

  type Edge = { to: string; label: string; deltaGen: number };
  const visited = new Set<string>([startId]);
  const parentOf = new Map<string, { prev: string; label: string; deltaGen: number }>();
  const queue: string[] = [startId];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const p = personsById[cur];
    if (!p) continue;

    const neighbors: Edge[] = [];
    if (p.fatherId && personsById[p.fatherId]) {
      neighbors.push({ to: p.fatherId, label: 'отец', deltaGen: 1 });
    }
    if (p.motherId && personsById[p.motherId]) {
      neighbors.push({ to: p.motherId, label: 'мать', deltaGen: 1 });
    }
    for (const spId of p.spouseIds) {
      const sp = personsById[spId];
      if (sp) {
        neighbors.push({
          to: spId,
          label: sp.gender === 'F' ? 'супруга' : 'супруг',
          deltaGen: 0,
        });
      }
    }
    for (const chId of p.childrenIds) {
      const ch = personsById[chId];
      if (ch) {
        neighbors.push({
          to: chId,
          label: ch.gender === 'F' ? 'дочь' : 'сын',
          deltaGen: -1,
        });
      }
    }

    for (const nb of neighbors) {
      if (visited.has(nb.to)) continue;
      visited.add(nb.to);
      parentOf.set(nb.to, { prev: cur, label: nb.label, deltaGen: nb.deltaGen });
      if (nb.to === endId) {
        const rev: PathStep[] = [];
        let trace: string | undefined = endId;
        while (trace && trace !== startId) {
          const step: { prev: string; label: string; deltaGen: number } | undefined =
            parentOf.get(trace);
          if (!step) break;
          rev.push({
            person: personsById[trace],
            edgeLabel: step.label,
            deltaGen: step.deltaGen,
          });
          trace = step.prev;
        }
        rev.push({ person: personsById[startId], edgeLabel: null, deltaGen: 0 });
        return rev.reverse();
      }
      queue.push(nb.to);
    }
  }

  return null;
}

function describeRelation(path: PathStep[] | null): string {
  if (!path) return 'Связь не найдена в текущем графе';
  const steps = path.length - 1;
  if (steps === 0) return 'Одна и та же персона';
  const labels = path.slice(1).map((s) => s.edgeLabel || '');
  const endGender = path[path.length - 1].person.gender;

  if (steps === 1) {
    const l = labels[0];
    if (l === 'отец' || l === 'мать') return `${l[0].toUpperCase()}${l.slice(1)} — 1 шаг`;
    if (l === 'сын' || l === 'дочь') return `${l[0].toUpperCase()}${l.slice(1)} — 1 шаг`;
    if (l === 'супруг' || l === 'супруга') return `${l[0].toUpperCase()}${l.slice(1)} — 1 шаг`;
  }

  const allUp = labels.every((l) => l === 'отец' || l === 'мать');
  if (allUp) {
    if (steps === 2) return `${endGender === 'F' ? 'Бабушка' : 'Дед'} — 2 шага`;
    if (steps === 3) return `${endGender === 'F' ? 'Прабабушка' : 'Прадед'} — 3 шага`;
    return `${'Пра'.repeat(steps - 2)}${endGender === 'F' ? 'бабушка' : 'дед'} — ${steps} шагов`;
  }

  const allDown = labels.every((l) => l === 'сын' || l === 'дочь');
  if (allDown) {
    if (steps === 2) return `${endGender === 'F' ? 'Внучка' : 'Внук'} — 2 шага`;
    if (steps === 3) return `${endGender === 'F' ? 'Правнучка' : 'Правнук'} — 3 шага`;
    return `Потомок (${steps} пок.) — ${steps} шагов`;
  }

  if (steps === 2 && (labels[0] === 'отец' || labels[0] === 'мать') && (labels[1] === 'сын' || labels[1] === 'дочь')) {
    return `${endGender === 'F' ? 'Родная сестра' : 'Родной брат'} — 2 шага`;
  }
  if (
    steps === 3 &&
    (labels[0] === 'отец' || labels[0] === 'мать') &&
    (labels[1] === 'отец' || labels[1] === 'мать') &&
    (labels[2] === 'сын' || labels[2] === 'дочь')
  ) {
    return `${endGender === 'F' ? 'Тётя' : 'Дядя'} — 3 шага`;
  }
  if (
    steps === 4 &&
    labels.slice(0, 2).every((l) => l === 'отец' || l === 'мать') &&
    labels.slice(2).every((l) => l === 'сын' || l === 'дочь')
  ) {
    return `${endGender === 'F' ? 'Двоюродная сестра' : 'Двоюродный брат'} — 4 шага`;
  }

  const stepWord = steps === 1 ? 'шаг' : steps >= 2 && steps <= 4 ? 'шага' : 'шагов';
  return `Родственная/свойственная цепочка — ${steps} ${stepWord} (${labels.join(' → ')})`;
}

export function RelationshipModal({
  open,
  persons,
  personsById,
  initialTargetId,
  onClose,
  onSelectPerson,
}: RelationshipModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [fromId, setFromId] = useState<string>('M:P-0016');
  const [toId, setToId] = useState<string>('M:P-0037');
  const [queryA, setQueryA] = useState('');
  const [queryB, setQueryB] = useState('');

  useEffect(() => {
    if (initialTargetId && personsById[initialTargetId]) {
      setFromId('M:P-0016');
      setToId(initialTargetId);
      setQueryA('');
      setQueryB('');
    }
  }, [initialTargetId, personsById]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      dlg.showModal();
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

  // Light-dismiss pointerdown/pointerup fallback для браузеров без dialog[closedby]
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

  const filteredA = useMemo(() => {
    const q = queryA.trim().toLowerCase();
    if (!q) return sortedPersons;
    return sortedPersons.filter(
      (p) => p.fullName.toLowerCase().includes(q) || p.id.toLowerCase().includes(q),
    );
  }, [sortedPersons, queryA]);

  const filteredB = useMemo(() => {
    const q = queryB.trim().toLowerCase();
    if (!q) return sortedPersons;
    return sortedPersons.filter(
      (p) => p.fullName.toLowerCase().includes(q) || p.id.toLowerCase().includes(q),
    );
  }, [sortedPersons, queryB]);

  const path = useMemo(() => findRelationPath(fromId, toId, personsById), [fromId, toId, personsById]);
  const relationSummary = useMemo(() => describeRelation(path), [path]);

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      onClose={onClose}
      aria-labelledby="rel-finder-title"
      className="m-auto w-[95vw] max-w-5xl rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-2xl p-0 overflow-hidden"
    >
      {open && (
        <div className="flex flex-col max-h-[88vh]">
          <div className="flex items-center justify-between gap-4 border-b border-[var(--border)] px-5 py-4 bg-[var(--surface-2)]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#1B6B4A] text-white flex items-center justify-center shrink-0">
                <GitMerge className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h1 id="rel-finder-title" className="font-serif-display text-2xl font-bold leading-none">
                  Как связаны персоны
                </h1>
                <p className="text-xs text-[var(--muted)] mt-1">
                  Кратчайший путь по графу кровного родства и браков ({persons.length} персон)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть поиск родства"
              className="rounded-lg p-1.5 hover:bg-[var(--surface)] transition cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 space-y-5 overflow-y-auto overscroll-contain">
            {/* Два селектора с быстрым поиском */}
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-end">
              <div className="space-y-1.5 min-w-0">
                <label htmlFor="rel-person-a" className="block text-xs font-semibold text-[var(--muted)]">
                  Персона А (от кого)
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[var(--muted)] absolute left-3 top-2.5 pointer-events-none" />
                  <input
                    type="search"
                    value={queryA}
                    onChange={(e) => setQueryA(e.target.value)}
                    placeholder="Фильтр по ФИО или ID..."
                    aria-label="Поиск Персоны А"
                    className="w-full rounded-t-xl border border-b-0 border-[var(--border)] bg-[var(--surface-2)] pl-8 pr-3 py-1.5 text-xs outline-none"
                  />
                </div>
                <select
                  id="rel-person-a"
                  value={fromId}
                  onChange={(e) => setFromId(e.target.value)}
                  className="w-full rounded-b-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs font-medium outline-none"
                >
                  {filteredA.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} {p.birthYear ? `(${p.birthYear})` : ''} [{p.id}]
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => {
                  setFromId(toId);
                  setToId(fromId);
                }}
                title="Поменять местами"
                aria-label="Поменять персоны местами"
                className="justify-self-center rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-2.5 hover:bg-[var(--surface)] transition cursor-pointer"
              >
                <ArrowRightLeft className="w-4 h-4" />
              </button>

              <div className="space-y-1.5 min-w-0">
                <label htmlFor="rel-person-b" className="block text-xs font-semibold text-[var(--muted)]">
                  Персона Б (к кому)
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[var(--muted)] absolute left-3 top-2.5 pointer-events-none" />
                  <input
                    type="search"
                    value={queryB}
                    onChange={(e) => setQueryB(e.target.value)}
                    placeholder="Фильтр по ФИО или ID..."
                    aria-label="Поиск Персоны Б"
                    className="w-full rounded-t-xl border border-b-0 border-[var(--border)] bg-[var(--surface-2)] pl-8 pr-3 py-1.5 text-xs outline-none"
                  />
                </div>
                <select
                  id="rel-person-b"
                  value={toId}
                  onChange={(e) => setToId(e.target.value)}
                  className="w-full rounded-b-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs font-medium outline-none"
                >
                  {filteredB.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} {p.birthYear ? `(${p.birthYear})` : ''} [{p.id}]
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Итоговая формула родства */}
            <div className="rounded-xl border border-[#1B6B4A]/35 bg-[#1B6B4A]/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-[#1B6B4A] dark:text-emerald-300">
                {relationSummary}
              </div>
              {path && (
                <span className="text-xs font-mono text-[var(--muted)]">
                  Узлов в цепочке: {path.length}
                </span>
              )}
            </div>

            {/* Горизонтальная/адаптивная лесенка карточек */}
            {path ? (
              <div className="flex flex-wrap items-center gap-2.5 pb-2">
                {path.map((step, idx) => {
                  const p = step.person;
                  const stripe =
                    p.layer === 1 ? '#1B6B4A' : p.layer === 2 ? '#C26D1F' : '#6B3FA0';
                  return (
                    <div key={`${p.id}-${idx}`} className="flex items-center gap-2">
                      {idx > 0 && (
                        <div className="flex flex-col items-center px-1 text-center shrink-0">
                          <span className="rounded-full bg-[var(--surface-2)] border border-[var(--border)] px-2 py-0.5 text-[10px] font-medium text-[var(--muted)] mb-1">
                            {step.edgeLabel}
                          </span>
                          <ArrowRight className="w-4 h-4 text-[#1B6B4A]" />
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          onSelectPerson(p);
                          onClose();
                        }}
                        className="relative w-44 rounded-2xl border border-[var(--border)] bg-[var(--bg)]/60 hover:border-[#1B6B4A] hover:bg-[var(--surface-2)] transition p-2.5 text-left flex items-center gap-2.5 overflow-hidden cursor-pointer shadow-sm"
                      >
                        <div
                          className="absolute inset-y-0 left-0 w-1.5"
                          style={{ backgroundColor: stripe }}
                        />
                        {p.portraitUrl ? (
                          <img
                            src={p.portraitUrl}
                            alt={p.fullName}
                            className="w-9 h-9 rounded-lg object-cover object-[50%_15%] border border-[var(--border)] shrink-0 ml-1"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-lg bg-[var(--surface-2)] flex items-center justify-center font-serif-display text-xs font-bold text-[var(--muted)] shrink-0 ml-1">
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
                          <div className="text-[10px] text-[var(--muted)] mt-0.5 truncate">
                            {p.birthDate || '?'} {p.deathDate ? `– ${p.deathDate}` : ''}
                          </div>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--muted)]">
                Персоны относятся к изолированным веткам или ДНК-якорям без прямых связей в графе.
              </div>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
