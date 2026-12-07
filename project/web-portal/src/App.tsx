import { useEffect, useMemo, useState } from 'react';
import { Archive, BookOpen, Dna, GitBranch, GitMerge, Map as MapIcon, Moon, Search, Sun } from 'lucide-react';
import rawData from './data/familyData.json';
import type { FamilyData, MediaItem, Person } from './types';
import { OverviewTab, type TreeFilter } from './components/OverviewTab';
import { TreeTab, type TreeViewMode } from './components/TreeTab';
import { MapTab } from './components/MapTab';
import { DnaTab } from './components/DnaTab';
import { ArchiveTab } from './components/ArchiveTab';
import { PersonDrawer } from './components/PersonDrawer';
import { MediaViewerModal } from './components/MediaViewerModal';
import { SearchModal } from './components/SearchModal';

type TabId = 'overview' | 'tree' | 'map' | 'dna' | 'archive';

const data = rawData as unknown as FamilyData;

export default function App() {
  const [tab, setTab] = useState<TabId>('overview');
  const [treeFilter, setTreeFilter] = useState<TreeFilter>('all');
  const [treeMode, setTreeMode] = useState<TreeViewMode>('ancestors');
  const [treeRootId, setTreeRootId] = useState<string>('M:P-0016');
  const [relationFromId, setRelationFromId] = useState<string>('M:P-0016');
  const [relationToId, setRelationToId] = useState<string>('FAT:BOVDA_NIKIFOR');

  const [selectedPerson, setSelectedPerson] = useState<Person | null>(null);
  const [activeMedia, setActiveMedia] = useState<MediaItem | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [focusedPlace, setFocusedPlace] = useState<string | null>(null);
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'));

  const personsById = useMemo(() => {
    const map: Record<string, Person> = {};
    data.persons.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, []);

  const mediaById = useMemo(() => {
    const map: Record<string, MediaItem> = {};
    data.media.forEach((m) => {
      map[m.id] = m;
    });
    return map;
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    document.documentElement.classList.toggle('dark', nextDark);
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute('content', nextDark ? 'dark' : 'light');
    try {
      localStorage.setItem('color-scheme', nextDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  };

  const navItems: Array<{ id: TabId; label: string; icon: typeof BookOpen }> = [
    { id: 'overview', label: 'Обзор рода', icon: BookOpen },
    { id: 'tree', label: 'Семейное древо', icon: GitBranch },
    { id: 'map', label: 'Карта рода', icon: MapIcon },
    { id: 'dna', label: 'ДНК и гипотезы', icon: Dna },
    { id: 'archive', label: 'Архив и запросы', icon: Archive },
  ];

  const openRelationOnCanvas = (targetId: string) => {
    const from = treeRootId || 'M:P-0016';
    setRelationFromId(from === targetId ? 'M:P-0016' : from);
    setRelationToId(targetId);
    setTreeMode('relation');
    setSelectedPerson(null);
    setTab('tree');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text)]">
      {/* Верхняя навигация в лёгком стиле SoFA */}
      <header className="sticky top-0 z-30 h-16 border-b border-slate-200/80 dark:border-[var(--border)] bg-white/90 dark:bg-[var(--surface)]/95 backdrop-blur px-3 sm:px-5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 lg:gap-5 min-w-0">
          <button
            type="button"
            onClick={() => setTab('overview')}
            className="flex items-center gap-2 text-left cursor-pointer shrink-0"
          >
            <div className="w-8 h-8 rounded-xl bg-slate-900 dark:bg-[#1B6B4A] text-white flex items-center justify-center font-serif-display text-lg font-bold">
              М
            </div>
            <div className="hidden xl:block">
              <div className="font-serif-display text-lg font-bold leading-none">
                Mykhailichenko &amp; Pavlenko
              </div>
              <div className="text-[10px] text-[var(--muted)] tracking-wide">1742–2026</div>
            </div>
          </button>

          <nav aria-label="Основные разделы" className="flex items-center gap-1 overflow-x-auto">
            {navItems.map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-slate-900 dark:bg-slate-700 text-white shadow-xs'
                      : 'text-slate-600 dark:text-[var(--muted)] hover:text-slate-900 dark:hover:text-[var(--text)] hover:bg-slate-100 dark:hover:bg-[var(--surface-2)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const target = selectedPerson?.id ?? (relationToId || 'FAT:BOVDA_NIKIFOR');
              openRelationOnCanvas(target);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              tab === 'tree' && treeMode === 'relation'
                ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-200'
                : 'border-slate-200 dark:border-[var(--border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 hover:bg-slate-100'
            }`}
          >
            <GitMerge className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Связь</span>
          </button>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-[var(--border)] bg-slate-50 dark:bg-[var(--surface-2)] px-3 py-1.5 text-xs text-[var(--muted)] hover:text-[var(--text)] transition cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Поиск</span>
            <kbd className="hidden sm:inline rounded bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-mono border border-[var(--border)]">
              ⌘K
            </kbd>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Включить светлую тему' : 'Включить тёмную тему'}
            className="rounded-xl border border-slate-200 dark:border-[var(--border)] bg-slate-50 dark:bg-[var(--surface-2)] p-2 hover:bg-slate-100 dark:hover:bg-[var(--border)]/50 transition cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Контент активной вкладки */}
      <main className="flex-1">
        {tab === 'overview' && (
          <OverviewTab
            data={data}
            onOpenTree={(f) => {
              setTreeFilter(f);
              if (f === 'tetiana') {
                setTreeRootId('T:P-0001');
                setTreeMode('ancestors');
              } else if (f === 'vadym') {
                setTreeRootId('M:P-0016');
                setTreeMode('ancestors');
              } else if (f === 'bovda' || f === 'side') {
                setTreeMode('pedigree');
              } else {
                setTreeRootId('M:P-0016');
                setTreeMode('ancestors');
              }
              setTab('tree');
            }}
            onOpenTab={(t) => setTab(t)}
          />
        )}
        {tab === 'tree' && (
          <TreeTab
            data={data}
            filter={treeFilter}
            onChangeFilter={setTreeFilter}
            mode={treeMode}
            onChangeMode={setTreeMode}
            rootId={treeRootId}
            onChangeRootId={setTreeRootId}
            relationFromId={relationFromId}
            relationToId={relationToId}
            onChangeRelationPair={(f, t) => {
              setRelationFromId(f);
              setRelationToId(t);
            }}
            selectedPersonId={selectedPerson?.id ?? null}
            onSelectPerson={(p) => setSelectedPerson(p)}
          />
        )}
        {tab === 'map' && (
          <MapTab
            data={data}
            personsById={personsById}
            focusedPlace={focusedPlace}
            onSelectPerson={(p) => setSelectedPerson(p)}
          />
        )}
        {tab === 'dna' && <DnaTab data={data} />}
        {tab === 'archive' && (
          <ArchiveTab data={data} onOpenMedia={(m) => setActiveMedia(m)} />
        )}
      </main>

      {/* Правая панель-досье персоны */}
      <PersonDrawer
        person={selectedPerson}
        personsById={personsById}
        mediaById={mediaById}
        onClose={() => setSelectedPerson(null)}
        onSelectPerson={(p) => setSelectedPerson(p)}
        onOpenMedia={(m) => setActiveMedia(m)}
        onFindRelation={openRelationOnCanvas}
        onSetAsRoot={(pid) => {
          setTreeRootId(pid);
          setTreeMode('ancestors');
          setSelectedPerson(null);
          setTab('tree');
        }}
      />

      {/* Модальный просмотрщик сканов (Split-view + SVG-подсветки + Линии-выноски + Разметка) */}
      <MediaViewerModal
        media={activeMedia}
        gallery={
          activeMedia && selectedPerson
            ? selectedPerson.mediaIds.map((id) => mediaById[id]).filter(Boolean)
            : data.media
        }
        persons={data.persons}
        personsById={personsById}
        onClose={() => setActiveMedia(null)}
        onSelectMedia={(m) => setActiveMedia(m)}
        onSelectPerson={(p) => setSelectedPerson(p)}
      />

      {/* Глобальный поиск Cmd+K */}
      <SearchModal
        open={searchOpen}
        data={data}
        onClose={() => setSearchOpen(false)}
        onSelectPerson={(p) => {
          setSelectedPerson(p);
          setTab('tree');
        }}
        onSelectMedia={(m) => setActiveMedia(m)}
        onSelectMapPoint={(placeName) => {
          setFocusedPlace(placeName);
          setTab('map');
        }}
      />
    </div>
  );
}
