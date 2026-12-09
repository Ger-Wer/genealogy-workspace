import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { ArrowLeft, ArrowUpRight, MapPin } from 'lucide-react';
import type { ArchivePlace, BranchId, FamilyData, MediaItem, Person } from '../types';

interface MapTabProps {
  data: FamilyData;
  personsById: Record<string, Person>;
  mediaById: Record<string, MediaItem>;
  focusedPlace: string | null;
  onSelectPerson: (person: Person) => void;
  onOpenMedia: (media: MediaItem) => void;
}

type MapBranchFilter = 'all' | 'mikhailichenko' | 'volkova_bovda' | 'pavlenko_maziy' | 'groza_yanovsky';

const BRANCH_FILTER_OPTIONS: Array<{ id: MapBranchFilter; label: string }> = [
  { id: 'all', label: 'Все ветки' },
  { id: 'mikhailichenko', label: 'Михайличенко' },
  { id: 'volkova_bovda', label: 'Волкова / Бовда' },
  { id: 'pavlenko_maziy', label: 'Павленко / Мазий' },
  { id: 'groza_yanovsky', label: 'Гроза / Яновские' },
];

const OVERVIEW_LABELED_PLACES = new Set<string>([
  'Смоленск',
  'Воронеж',
  'Киев',
  'Чернигов',
  'Новый Злеев',
  'Харьков',
  'Хатнее',
  'Уразово',
  'Луганск',
  'Ярцево',
  'Сватово',
]);

const LABEL_PLACEMENT: Record<string, 'left' | 'top' | 'bottom' | 'right'> = {
  'Новый Злеев': 'left',
  'Чернигов': 'bottom',
  'Харьков': 'left',
  'Хатнее': 'top',
  'Уразово': 'right',
  'Ярцево': 'right',
  'Смоленск': 'left',
};

function formatPlacesCount(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} место`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} места`;
  return `${n} мест`;
}

interface PlaceCluster {
  id: string;
  lat: number;
  lon: number;
  places: ArchivePlace[];
  lead: ArchivePlace;
  totalOccurrences: number;
  totalPersons: number;
  totalDocs: number;
}

export function MapTab({
  data,
  personsById,
  mediaById,
  focusedPlace,
  onSelectPerson,
  onOpenMedia,
}: MapTabProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const overlayLayerRef = useRef<L.LayerGroup | null>(null);
  const [branchFilter, setBranchFilter] = useState<MapBranchFilter>('all');
  const [showWw2, setShowWw2] = useState(false);
  const [showArchives, setShowArchives] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState<ArchivePlace | null>(null);
  const [mapZoom, setMapZoom] = useState<number>(6);

  const placesList = useMemo<ArchivePlace[]>(() => {
    if (data.places && data.places.length > 0) return data.places;
    return data.mapPoints.map((mp) => ({
      id: mp.id || mp.name,
      name: mp.name,
      lat: mp.lat,
      lon: mp.lon,
      jurisdiction: mp.jurisdiction,
      branch: mp.branch,
      kind: mp.kind === 'ww2' ? 'ww2' : mp.kind === 'archive' ? 'archive' : 'life',
      description: mp.description,
      occurrences: [],
      persons: mp.persons,
      mediaCount: 0,
    }));
  }, [data.places, data.mapPoints]);

  const filteredPlaces = useMemo(() => {
    const list = placesList.filter((pl) => {
      if (pl.kind === 'ww2' && !showWw2) return false;
      if (pl.kind === 'archive' && !showArchives) return false;
      if (branchFilter !== 'all') {
        const b: BranchId | 'both' = pl.branch;
        if (b !== 'both' && b !== branchFilter) return false;
      }
      return true;
    });
    return [...list].sort(
      (a, b) =>
        b.occurrences.length - a.occurrences.length ||
        b.persons.length - a.persons.length ||
        b.mediaCount - a.mediaCount,
    );
  }, [placesList, branchFilter, showWw2, showArchives]);

  const filteredMigrations = useMemo(() => {
    return data.migrations.filter((mig) => {
      const k = mig.kind ?? 'life';
      if (k === 'ww2' && !showWw2) return false;
      if (k === 'archive' && !showArchives) return false;
      return true;
    });
  }, [data.migrations, showWw2, showArchives]);

  const topSummary = useMemo(() => {
    const khatnie = placesList.find((pl) => pl.name === 'Хатнее');
    const zleev = placesList.find((pl) => pl.name === 'Новый Злеев');
    return {
      khatnieOcc: khatnie ? khatnie.occurrences.length : 0,
      zleevOcc: zleev ? zleev.occurrences.length : 0,
    };
  }, [placesList]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [49.9, 35.6],
      zoom: 6,
      zoomSnap: 1,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
        maxZoom: 16,
      },
    ).addTo(map);

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
      {
        opacity: 0.45,
        maxZoom: 16,
      },
    ).addTo(map);

    const onZoom = () => setMapZoom(map.getZoom());
    map.on('zoomend', onZoom);

    const layerGroup = L.layerGroup().addTo(map);
    overlayLayerRef.current = layerGroup;
    mapRef.current = map;

    return () => {
      map.off('zoomend', onZoom);
      map.remove();
      mapRef.current = null;
      overlayLayerRef.current = null;
    };
  }, []);

  // Динамическая гео-кластеризация MapClustering по пиксельному расстоянию текущего зума
  useEffect(() => {
    const map = mapRef.current;
    const group = overlayLayerRef.current;
    if (!map || !group) return;
    group.clearLayers();

    filteredMigrations.forEach((mig) => {
      L.polyline([mig.from, mig.to], {
        color: '#3b82f6',
        weight: 1.75,
        dashArray: '5 5',
        opacity: 0.42,
      }).addTo(group);
    });

    const clusterRadiusPx = mapZoom <= 6 ? 44 : mapZoom === 7 ? 32 : mapZoom === 8 ? 18 : 0;
    const projected = filteredPlaces.map((pl) => ({
      pl,
      pt: map.project([pl.lat, pl.lon], mapZoom),
    }));

    const used = new Set<string>();
    const clusters: PlaceCluster[] = [];

    for (const item of projected) {
      if (used.has(item.pl.id)) continue;
      used.add(item.pl.id);
      const members = [item];

      if (clusterRadiusPx > 0) {
        for (const cand of projected) {
          if (used.has(cand.pl.id)) continue;
          const dist = Math.hypot(item.pt.x - cand.pt.x, item.pt.y - cand.pt.y);
          if (dist <= clusterRadiusPx) {
            used.add(cand.pl.id);
            members.push(cand);
          }
        }
      }

      const memberPlaces = members.map((m) => m.pl);
      const lead = memberPlaces[0];
      const weights = memberPlaces.map((p) => Math.max(1, p.occurrences.length));
      const wSum = weights.reduce((a, b) => a + b, 0);
      const avgLat = memberPlaces.reduce((s, p, idx) => s + p.lat * weights[idx], 0) / wSum;
      const avgLon = memberPlaces.reduce((s, p, idx) => s + p.lon * weights[idx], 0) / wSum;

      const uniqPersons = new Set<string>();
      memberPlaces.forEach((p) => p.persons.forEach((per) => uniqPersons.add(per.id)));

      clusters.push({
        id: memberPlaces.map((p) => p.id).join('+'),
        lat: avgLat,
        lon: avgLon,
        places: memberPlaces,
        lead,
        totalOccurrences: memberPlaces.reduce((s, p) => s + p.occurrences.length, 0),
        totalPersons: uniqPersons.size,
        totalDocs: memberPlaces.reduce((s, p) => s + p.mediaCount, 0),
      });
    }

    clusters.forEach((cl) => {
      const isCluster = cl.places.length > 1;
      const isSelected = Boolean(selectedPlace && cl.places.some((p) => p.id === selectedPlace.id));
      const shortPlace = cl.lead.name.split('(')[0].split('/')[0].trim();
      const totalWeight = cl.totalOccurrences + cl.totalPersons * 2;
      const isMajor = isCluster || cl.totalOccurrences >= 2 || /хатн|злеев|уразово|луганск|веселеньк/i.test(cl.lead.name);

      if (isMajor || isSelected) {
        L.circleMarker([cl.lat, cl.lon], {
          radius: 16 + Math.min(26, totalWeight * 0.7),
          fillColor: '#2563eb',
          color: '#2563eb',
          weight: 1,
          opacity: isSelected ? 0.5 : 0.24,
          fillOpacity: isSelected ? 0.22 : 0.12,
          interactive: false,
        }).addTo(group);
      }

      if (isCluster) {
        const badgeCount = cl.totalOccurrences > 0 ? cl.totalOccurrences : cl.places.length;
        const size = badgeCount >= 20 ? 32 : 28;
        const placement = LABEL_PLACEMENT[shortPlace] || 'right';
        const labelPosStyle =
          placement === 'left'
            ? 'position:absolute;right:38px;top:50%;transform:translateY(-50%);'
            : placement === 'top'
            ? 'position:absolute;bottom:36px;left:50%;transform:translateX(-50%);'
            : 'position:absolute;left:38px;top:50%;transform:translateY(-50%);';

        const clusterHtml = `
          <div style="position:relative;width:${size}px;height:${size}px;transform:translate(-${size / 2}px,-${size / 2}px);cursor:pointer;">
            <span style="width:${size}px;height:${size}px;border-radius:9999px;background:#2563eb;border:2.5px solid #ffffff;box-shadow:0 3px 10px rgba(37,99,235,0.45);display:flex;align-items:center;justify-content:center;color:#ffffff;font-size:11.5px;font-weight:700;font-variant-numeric:tabular-nums;">${badgeCount}</span>
            <span class="sofa-map-label" style="${labelPosStyle}white-space:nowrap;font-size:11.5px;font-weight:600;color:#111827;line-height:1;">${shortPlace} (+${cl.places.length - 1})</span>
          </div>
        `;
        const marker = L.marker([cl.lat, cl.lon], {
          icon: L.divIcon({ className: 'sofa-map-pin-wrap', html: clusterHtml, iconSize: [0, 0], iconAnchor: [0, 0] }),
          zIndexOffset: 250,
        }).addTo(group);

        const namesList = cl.places.map((p) => `${p.name} (${p.occurrences.length})`).join(', ');
        marker.bindTooltip(`Кластер: ${namesList}`, { direction: 'top', offset: [0, -14] });
        marker.on('click', () => {
          map.flyTo([cl.lat, cl.lon], Math.max(map.getZoom() + 3, 10), { duration: 0.65 });
        });
        return;
      }

      const pt = cl.lead;
      const showLabel = isSelected || mapZoom >= 8 || OVERVIEW_LABELED_PLACES.has(shortPlace);
      const pinSize = isSelected ? 13 : 10;
      const placement = LABEL_PLACEMENT[shortPlace] || 'right';
      const labelPosStyle =
        placement === 'left'
          ? 'position:absolute;right:14px;top:50%;transform:translateY(-50%);'
          : placement === 'top'
          ? 'position:absolute;bottom:14px;left:50%;transform:translateX(-50%);'
          : placement === 'bottom'
          ? 'position:absolute;top:14px;left:50%;transform:translateX(-50%);'
          : 'position:absolute;left:14px;top:50%;transform:translateY(-50%);';

      const pinHtml = `
        <div style="position:relative;width:${pinSize}px;height:${pinSize}px;transform:translate(-${pinSize / 2}px,-${pinSize / 2}px);cursor:pointer;">
          <span style="width:${pinSize}px;height:${pinSize}px;border-radius:9999px;background:#2563eb;border:2px solid #ffffff;box-shadow:0 2px 6px rgba(37,99,235,0.45);display:block;"></span>
          ${
            showLabel
              ? `<span class="sofa-map-label" style="${labelPosStyle}white-space:nowrap;font-size:11.5px;font-weight:${
                  isMajor || isSelected ? 600 : 500
                };color:#111827;line-height:1;">${shortPlace}</span>`
              : ''
          }
        </div>
      `;

      const marker = L.marker([pt.lat, pt.lon], {
        icon: L.divIcon({ className: 'sofa-map-pin-wrap', html: pinHtml, iconSize: [0, 0], iconAnchor: [0, 0] }),
        zIndexOffset: isSelected ? 500 : isMajor ? 100 : 0,
      }).addTo(group);

      marker.bindTooltip(`${pt.name} · Событий: ${pt.occurrences.length} · Персон: ${pt.persons.length}`, {
        direction: 'top',
        offset: [0, -8],
      });

      marker.on('click', () => {
        setSelectedPlace(pt);
        map.flyTo([pt.lat, pt.lon], Math.max(map.getZoom(), 9), { duration: 0.65 });
      });
    });
  }, [filteredMigrations, filteredPlaces, selectedPlace, mapZoom]);

  useEffect(() => {
    if (!focusedPlace || !mapRef.current) return;
    const pl = placesList.find((x) => x.name === focusedPlace || x.id === focusedPlace);
    if (pl) {
      if (pl.kind === 'ww2') setShowWw2(true);
      if (pl.kind === 'archive') setShowArchives(true);
      setSelectedPlace(pl);
      mapRef.current.flyTo([pl.lat, pl.lon], 10, { duration: 0.7 });
    }
  }, [focusedPlace, placesList]);

  return (
    <div className="relative h-[calc(100vh-3.25rem)] w-full overflow-hidden">
      <div ref={containerRef} className="w-full h-full z-0" />

      <aside
        aria-label={selectedPlace ? `Место: ${selectedPlace.name}` : 'Сводка карты мест'}
        className="absolute top-4 left-4 z-20 w-[300px] max-w-[calc(100vw-2rem)] max-h-[calc(100%-2rem)] overflow-y-auto overscroll-contain rounded-2xl border border-black/5 dark:border-slate-700/80 bg-white/92 dark:bg-slate-900/92 backdrop-blur-md shadow-lg p-4 space-y-3"
      >
        {selectedPlace ? (
          <>
            <button
              type="button"
              onClick={() => setSelectedPlace(null)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#2563eb] hover:text-[#1d4ed8] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Все места</span>
            </button>

            <div>
              <h2 className="text-[17px] font-semibold text-[#111827] dark:text-slate-100 leading-snug flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#2563eb] shrink-0" aria-hidden="true" />
                <span>{selectedPlace.name}</span>
              </h2>
              <div className="text-xs text-[#6b7280] mt-0.5">{selectedPlace.jurisdiction}</div>
            </div>

            <div className="flex items-center gap-2 text-xs tabular-nums">
              <span className="rounded-lg bg-[#eff6ff] dark:bg-blue-950/60 border border-[#bfdbfe] dark:border-blue-700 px-2.5 py-1 font-semibold text-[#2563eb]">
                Событий: {selectedPlace.occurrences.length}
              </span>
              <span className="rounded-lg bg-[#f5f5f7] dark:bg-slate-800 border border-[#e5e7eb] dark:border-slate-700 px-2.5 py-1 font-medium text-[#374151] dark:text-slate-200">
                Документов: {selectedPlace.mediaCount}
              </span>
            </div>

            <p className="text-xs text-[#4b5563] dark:text-slate-300 leading-relaxed">
              {selectedPlace.description}
            </p>

            {selectedPlace.occurrences.length > 0 && (
              <div className="space-y-1.5 pt-1 border-t border-[#e5e7eb] dark:border-slate-700">
                <div className="text-[11px] font-medium text-[#9ca3af]">
                  Зафиксированные события ({selectedPlace.occurrences.length})
                </div>
                <div className="flex flex-col gap-1.5 max-h-52 overflow-y-auto overscroll-contain pr-1">
                  {selectedPlace.occurrences.map((occ, idx) => {
                    const person = personsById[occ.personId];
                    const scan = occ.mediaId ? mediaById[occ.mediaId] : null;
                    return (
                      <div
                        key={`${occ.personId}-${occ.eventType}-${idx}`}
                        className="rounded-lg border border-[#f1f5f9] dark:border-slate-800 bg-[#f8fafc] dark:bg-slate-800/60 px-2.5 py-1.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => person && onSelectPerson(person)}
                            className="font-medium text-[#111827] dark:text-slate-100 hover:text-[#2563eb] text-left truncate cursor-pointer"
                          >
                            {occ.personName}
                          </button>
                          <span className="text-[11px] text-[#6b7280] tabular-nums shrink-0">
                            {occ.dateText || occ.sortYear || ''}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#4b5563] dark:text-slate-300 mt-0.5">
                          <span className="truncate">{occ.eventTitle}</span>
                          {scan && (
                            <button
                              type="button"
                              onClick={() => onOpenMedia(scan)}
                              className="inline-flex items-center gap-0.5 text-[#2563eb] hover:text-[#1d4ed8] font-medium shrink-0 cursor-pointer"
                            >
                              <span>Скан</span>
                              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <div>
              <h1 className="text-[16px] font-semibold text-[#111827] dark:text-slate-100 tabular-nums">
                {formatPlacesCount(filteredPlaces.length)} жизни предков
              </h1>
              <p className="text-[12.5px] text-[#6b7280] dark:text-slate-400 tabular-nums mt-0.5 leading-snug">
                Новый Злеев — {topSummary.zleevOcc} соб. · Хатнее — {topSummary.khatnieOcc} соб.
              </p>
            </div>

            <div className="space-y-2">
              <label htmlFor="map-branch-filter" className="sr-only">
                Фильтр по ветке
              </label>
              <select
                id="map-branch-filter"
                value={branchFilter}
                onChange={(e) => {
                  setBranchFilter(e.target.value as MapBranchFilter);
                  setSelectedPlace(null);
                }}
                className="w-full rounded-xl border border-[#e5e7eb] dark:border-slate-700 bg-[#f5f5f7] dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-[#111827] dark:text-slate-100 outline-none"
              >
                {BRANCH_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-[#4b5563] dark:text-slate-300">
                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showWw2}
                    onChange={(e) => setShowWw2(e.target.checked)}
                    className="rounded border-[#d1d5db] text-[#2563eb] focus:ring-[#2563eb]"
                  />
                  <span>ВОВ и плен</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showArchives}
                    onChange={(e) => setShowArchives(e.target.checked)}
                    className="rounded border-[#d1d5db] text-[#2563eb] focus:ring-[#2563eb]"
                  />
                  <span>Архивы</span>
                </label>
              </div>
            </div>

            <div className="space-y-1 pt-1 border-t border-[#e5e7eb] dark:border-slate-700 max-h-56 overflow-y-auto overscroll-contain">
              {filteredPlaces.slice(0, 8).map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => {
                    setSelectedPlace(pl);
                    mapRef.current?.flyTo([pl.lat, pl.lon], 10, { duration: 0.65 });
                  }}
                  className="w-full flex items-center justify-between rounded-lg px-2 py-1 text-left text-xs text-[#374151] dark:text-slate-200 hover:bg-[#eff6ff] dark:hover:bg-slate-800 hover:text-[#2563eb] transition cursor-pointer"
                >
                  <span className="truncate font-medium">{pl.name.split('(')[0].trim()}</span>
                  <span className="text-[11px] text-[#6b7280] tabular-nums ml-2 shrink-0">
                    {pl.occurrences.length > 0 ? `${pl.occurrences.length} соб.` : `${pl.persons.length} чел.`}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
