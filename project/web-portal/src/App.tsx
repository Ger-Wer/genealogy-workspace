import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  BookOpen,
  GitBranch,
  Map as MapIcon,
  Moon,
  Search,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import rawData from './data/familyData.json';
import type { ArchivePlace, FamilyData, MediaItem, Person } from './types';
import { OverviewTab, type TreeFilter } from './components/OverviewTab';
import { TreeTab, type TreeViewMode } from './components/TreeTab';
import { MapTab } from './components/MapTab';
import { DnaTab } from './components/DnaTab';
import { ArchiveTab } from './components/ArchiveTab';
import { PersonDrawer } from './components/PersonDrawer';
import { MediaViewerModal } from './components/MediaViewerModal';
import { SearchModal } from './components/SearchModal';

type TabId = 'tree' | 'map' | 'archive' | 'overview';

const data = rawData as unknown as FamilyData;

export default function App() {
  const [tab, setTab] = useState<TabId>('tree');
  const [archivistMode, setArchivistMode] = useState(false);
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

  const placesById = useMemo(() => {
    const map: Record<string, ArchivePlace> = {};
    (data.places || []).forEach((pl) => {
      map[pl.id] = pl;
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
    { id: 'tree', label: 'Древо', icon: GitBranch },
    { id: 'map', label: 'Карта', icon: MapIcon },
    { id: 'archive', label: 'Архив', icon: Archive },
    { id: 'overview', label: 'Обзор и ДНК', icon: BookOpen },
  ];

  const openRelationOnCanvas = (targetId: string) => {
    const rawFrom = treeRootId === '__COUPLE__' ? 'M:P-0016' : treeRootId;
    const from = rawFrom || 'M:P-0016';
    setRelationFromId(from === targetId ? 'M:P-0016' : from);
    setRelationToId(targetId);
    setTreeMode('relation');
    setSelectedPerson(null);
    setTab('tree');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text)]">
      {/* Компактная верхняя панель в стиле macOS toolbar (h-13 = 52px) */}
      <header className="sticky top-0 z-30 h-[52px] border-b border-[var(--border)] bg-[var(--surface)]/90 backdrop-blur-md px-3 sm:px-5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setTab('tree')}
          className="flex items-center gap-2.5 text-left cursor-pointer shrink-0"
        >
          <div className="w-7 h-7 rounded-lg bg-[#2563eb] text-white flex items-center justify-center text-xs font-bold tracking-tight">
            M
          </div>
          <div className="hidden lg:block">
            <div className="text-[13px] font-semibold tracking-tight leading-none text-[var(--text)]">
              Mykhailichenko &amp; Pavlenko
            </div>
            <div className="text-[10.5px] text-[var(--muted)] tabular-nums mt-0.5">1742–2026</div>
          </div>
        </button>

        {/* 4 главные вкладки по центру */}
        <nav aria-label="Основные разделы" className="flex items-center gap-1 overflow-x-auto">
          {navItems.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)] font-semibold'
                    : 'text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] font-medium border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Справа: Поиск + Режим архивариуса + Тема */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs text-[var(--muted)] hover:text-[var(--text)] transition cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Поиск</span>
            <kbd className="hidden md:inline rounded bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-mono border border-[var(--border)]">
              ⌘K
            </kbd>
          </button>

          <button
            type="button"
            aria-pressed={archivistMode}
            onClick={() => setArchivistMode((v) => !v)}
            title="Показать внутренние архивные шифры, ID персон и трекер запросов"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer whitespace-nowrap ${
              archivistMode
                ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-secondary)] hover:bg-[var(--border)]/50'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">Режим архивариуса</span>
            <span className="xl:hidden hidden sm:inline">Архивариус</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Включить светлую тему' : 'Включить тёмную тему'}
            className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-1.5 hover:bg-[var(--border)]/50 transition cursor-pointer"
          >
            {isDark ? <Sun className="w-3.5 h-3.5 text-blue-400" /> : <Moon className="w-3.5 h-3.5 text-[var(--muted)]" />}
          </button>
        </div>
      </header>

      {/* Контент активной вкладки */}
      <main className="flex-1">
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
            archivistMode={archivistMode}
          />
        )}
        {tab === 'map' && (
          <MapTab
            data={data}
            personsById={personsById}
            mediaById={mediaById}
            focusedPlace={focusedPlace}
            onSelectPerson={(p) => setSelectedPerson(p)}
            onOpenMedia={(m) => setActiveMedia(m)}
          />
        )}
        {tab === 'archive' && (
          <ArchiveTab
            data={data}
            archivistMode={archivistMode}
            onOpenMedia={(m) => setActiveMedia(m)}
          />
        )}
        {tab === 'overview' && (
          <div className="space-y-4">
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
            <DnaTab data={data} />
          </div>
        )}
      </main>

      {/* Чистое центрированное досье персоны */}
      <PersonDrawer
        person={selectedPerson}
        personsById={personsById}
        mediaById={mediaById}
        placesById={placesById}
        unions={data.unions || []}
        archivistMode={archivistMode}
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
        onSelectPlace={(placeName) => {
          setFocusedPlace(placeName);
          setSelectedPerson(null);
          setTab('map');
        }}
      />

      {/* Модальный просмотрщик сканов */}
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
        archivistMode={archivistMode}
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
