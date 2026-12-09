import type { Person, TreeUnion } from '../types';

export interface PathStep {
  person: Person;
  edgeLabel: string | null;
  stepRoleLabel: string;
  deltaGen: number; // +1 вверх (родитель), -1 вниз (ребёнок), 0 супруг(а)
}

function getCumulativeAncestorRole(depth: number, gender: 'M' | 'F'): string {
  if (depth === 1) return gender === 'F' ? 'мать' : 'отец';
  if (depth === 2) return gender === 'F' ? 'бабушка' : 'дед';
  if (depth === 3) return gender === 'F' ? 'прабабушка' : 'прадед';
  const praCount = depth - 2;
  const base = gender === 'F' ? 'бабушка' : 'дед';
  if (praCount <= 3) return `${'пра'.repeat(praCount)}${base}`;
  return `предок (${depth} пок.)`;
}

export function findRelationPath(
  startId: string,
  endId: string,
  personsById: Record<string, Person>,
  unions: TreeUnion[] = [],
): PathStep[] | null {
  if (!personsById[startId] || !personsById[endId]) return null;
  if (startId === endId) {
    return [
      {
        person: personsById[startId],
        edgeLabel: null,
        stepRoleLabel: 'выбранный центр',
        deltaGen: 0,
      },
    ];
  }

  type Edge = { to: string; label: string; deltaGen: number };
  const adj: Record<string, Edge[]> = {};
  const addEdge = (from: string, edge: Edge) => {
    if (!personsById[from] || !personsById[edge.to]) return;
    if (!adj[from]) adj[from] = [];
    if (!adj[from].some((e) => e.to === edge.to && e.deltaGen === edge.deltaGen)) {
      adj[from].push(edge);
    }
  };

  if (unions.length > 0) {
    for (const u of unions) {
      const p1 = u.partner1Id && personsById[u.partner1Id] ? personsById[u.partner1Id] : null;
      const p2 = u.partner2Id && personsById[u.partner2Id] ? personsById[u.partner2Id] : null;
      if (p1 && p2) {
        addEdge(p1.id, { to: p2.id, label: p2.gender === 'F' ? 'супруга' : 'супруг', deltaGen: 0 });
        addEdge(p2.id, { to: p1.id, label: p1.gender === 'F' ? 'супруга' : 'супруг', deltaGen: 0 });
      }
      for (const cid of u.childIds) {
        const ch = personsById[cid];
        if (!ch) continue;
        if (p1) {
          addEdge(cid, { to: p1.id, label: p1.gender === 'F' ? 'мать' : 'отец', deltaGen: 1 });
          addEdge(p1.id, { to: cid, label: ch.gender === 'F' ? 'дочь' : 'сын', deltaGen: -1 });
        }
        if (p2) {
          addEdge(cid, { to: p2.id, label: p2.gender === 'F' ? 'мать' : 'отец', deltaGen: 1 });
          addEdge(p2.id, { to: cid, label: ch.gender === 'F' ? 'дочь' : 'сын', deltaGen: -1 });
        }
      }
    }
  } else {
    for (const p of Object.values(personsById)) {
      if (p.fatherId) addEdge(p.id, { to: p.fatherId, label: 'отец', deltaGen: 1 });
      if (p.motherId) addEdge(p.id, { to: p.motherId, label: 'мать', deltaGen: 1 });
      for (const spId of p.spouseIds) {
        const sp = personsById[spId];
        if (sp) addEdge(p.id, { to: spId, label: sp.gender === 'F' ? 'супруга' : 'супруг', deltaGen: 0 });
      }
      for (const chId of p.childrenIds) {
        const ch = personsById[chId];
        if (ch) addEdge(p.id, { to: chId, label: ch.gender === 'F' ? 'дочь' : 'сын', deltaGen: -1 });
      }
    }
  }

  const visited = new Set<string>([startId]);
  const parentOf = new Map<string, { prev: string; label: string; deltaGen: number }>();
  const queue: string[] = [startId];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const neighbors = adj[cur] || [];
    for (const nb of neighbors) {
      if (visited.has(nb.to)) continue;
      visited.add(nb.to);
      parentOf.set(nb.to, { prev: cur, label: nb.label, deltaGen: nb.deltaGen });
      if (nb.to === endId) {
        const raw: Array<{ person: Person; edgeLabel: string | null; deltaGen: number }> = [];
        let trace: string | undefined = endId;
        while (trace && trace !== startId) {
          const step = parentOf.get(trace);
          if (!step) break;
          raw.push({
            person: personsById[trace],
            edgeLabel: step.label,
            deltaGen: step.deltaGen,
          });
          trace = step.prev;
        }
        raw.push({ person: personsById[startId], edgeLabel: null, deltaGen: 0 });
        const ordered = raw.reverse();
        const isPureAscendant = ordered
          .slice(1)
          .every((s) => s.edgeLabel === 'отец' || s.edgeLabel === 'мать');
        return ordered.map((item, idx) => ({
          ...item,
          stepRoleLabel:
            idx === 0
              ? 'от кого'
              : isPureAscendant
              ? getCumulativeAncestorRole(idx, item.person.gender)
              : item.edgeLabel || '',
        }));
      }
      queue.push(nb.to);
    }
  }

  return null;
}

export function describeRelation(path: PathStep[] | null): string {
  if (!path) return 'Связь не найдена в текущем графе';
  const steps = path.length - 1;
  if (steps === 0) return 'Одна и та же персона';
  const labels = path.slice(1).map((s) => s.edgeLabel || '');
  const endGender = path[path.length - 1].person.gender;

  if (steps === 1) {
    const l = labels[0];
    if (l === 'отец' || l === 'мать' || l === 'сын' || l === 'дочь' || l === 'супруг' || l === 'супруга') {
      return `${l[0].toUpperCase()}${l.slice(1)} · 1 шаг`;
    }
  }

  const allUp = labels.every((l) => l === 'отец' || l === 'мать');
  if (allUp) {
    if (steps === 2) return `${endGender === 'F' ? 'Бабушка' : 'Дед'} · 2 шага`;
    if (steps === 3) return `${endGender === 'F' ? 'Прабабушка' : 'Прадед'} · 3 шага`;
    if (steps <= 5) {
      const word = `${'пра'.repeat(steps - 2)}${endGender === 'F' ? 'бабушка' : 'дед'}`;
      return `${word[0].toUpperCase()}${word.slice(1)} · ${steps} шагов`;
    }
    return `Прямой предок (${steps} пок.) · ${steps} шагов`;
  }

  const allDown = labels.every((l) => l === 'сын' || l === 'дочь');
  if (allDown) {
    if (steps === 2) return `${endGender === 'F' ? 'Внучка' : 'Внук'} · 2 шага`;
    if (steps === 3) return `${endGender === 'F' ? 'Правнучка' : 'Правнук'} · 3 шага`;
    return `Потомок (${steps} пок.) · ${steps} шагов`;
  }

  if (steps === 2 && (labels[0] === 'отец' || labels[0] === 'мать') && (labels[1] === 'сын' || labels[1] === 'дочь')) {
    return `${endGender === 'F' ? 'Родная сестра' : 'Родной брат'} · 2 шага`;
  }
  if (
    steps === 3 &&
    (labels[0] === 'отец' || labels[0] === 'мать') &&
    (labels[1] === 'отец' || labels[1] === 'мать') &&
    (labels[2] === 'сын' || labels[2] === 'дочь')
  ) {
    return `${endGender === 'F' ? 'Тётя' : 'Дядя'} · 3 шага`;
  }
  if (
    steps === 4 &&
    labels.slice(0, 2).every((l) => l === 'отец' || l === 'мать') &&
    labels.slice(2).every((l) => l === 'сын' || l === 'дочь')
  ) {
    return `${endGender === 'F' ? 'Двоюродная сестра' : 'Двоюродный брат'} · 4 шага`;
  }

  const stepWord = steps === 1 ? 'шаг' : steps >= 2 && steps <= 4 ? 'шага' : 'шагов';
  return `Родственная цепочка · ${steps} ${stepWord}`;
}
