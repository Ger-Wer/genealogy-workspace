import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { ArrowLeft, MapPin } from 'lucide-react';
import type { BranchId, FamilyData, MapPoint, Person } from '../types';

interface MapTabProps {
  data: FamilyData;
  personsById: Record<string, Person>;
  focusedPlace: string | null;
  onSelectPerson: (person: Person) => void;
}

interface EnrichedMapPoint {
  point: MapPoint;
  personsCount: number;
  docsCount: number;
  weight: number;
}

type MapBranchFilter = 'all' | 'mikhailichenko' | 'volkova_bovda' | 'pavlenko_maziy' | 'groza_yanovsky';

const BRANCH_FILTER_OPTIONS: Array<{ id: MapBranchFilter; label: string }> = [
  { id: 'all', label: 'Все ветки' },
  { id: 'mikhailichenko', label: 'Михайличенко' },
  { id: 'volkova_bovda', label: 'Волкова / Бовда' },
  { id: 'pavlenko_maziy', label: 'Павленко / Мазий' },
  { id: 'groza_yanovsky', label: 'Гроза / Яновские' },
];

// При обзорном масштабе (zoom < 8) подписываем только ключевые непересекающиеся очаги,
// чтобы исключить наложение текстов в тесных кластерах (Злеев, Хатнее, Луганск).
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

// Индивидуальные направления подписей для разведения близких соседей на обзорном зуме
const LABEL_PLACEMENT: Record<string, 'left' | 'top' | 'bottom' | 'right'> = {
  'Новый Злеев': 'left',
  'Чернигов': 'bottom',
  'Харьков': 'left',
  'Хатнее': 'top',
  'Уразово': 'right',
  'Ярцево': 'right',
  'Смоленск': 'left',
};

export function MapTab({ data, personsById, focusedPlace, onSelectPerson }: MapTabProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const overlayLayerRef = useRef<L.LayerGroup | null>(null);
  const [branchFilter, setBranchFilter] = useState<MapBranchFilter>('all');
  const [selectedPoint, setSelectedPoint] = useState<EnrichedMapPoint | null>(null);
  const [mapZoom, setMapZoom] = useState<number>(6);

  const enrichedPoints = useMemo<EnrichedMapPoint[]>(() => {
    return data.mapPoints.map((pt) => {
      const pIds = new Set(pt.persons.map((x) => x.id));
      const docIds = new Set<string>();
      data.media.forEach((m) => {
        if (m.personIds.some((id) => pIds.has(id))) {
          docIds.add(m.id);
        }
      });
      const personsCount = pt.persons.length;
      const docsCount = docIds.size;
      const weight = personsCount * 3 + Math.min(20, Math.round(docsCount / 4));
      return { point: pt, personsCount, docsCount, weight };
    });
  }, [data.mapPoints, data.media]);

  const filteredPoints = useMemo(() => {
    if (branchFilter === 'all') return enrichedPoints;
    return enrichedPoints.filter((ep) => {
      const b: BranchId | 'both' = ep.point.branch;
      return b === 'both' || b === branchFilter;
    });
  }, [enrichedPoints, branchFilter]);

  const topSummary = useMemo(() => {
    const findStat = (substr: string) =>
      enrichedPoints.find((ep) => ep.point.name.toLowerCase().includes(substr));
    const khatnie = findStat('хатн');
    const zleev = findStat('злеев');
    const kCount = khatnie ? khatnie.docsCount + khatnie.personsCount : 0;
    const zCount = zleev ? zleev.docsCount + zleev.personsCount : 0;
    return { khatnieCount: kCount, zleevCount: zCount };
  }, [enrichedPoints]);

  // Инициализация карты (светлая минималистичная подложка Esri World_Light_Gray_Base без API key)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [49.9, 35.6],
      zoom: 6,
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

  // Рендер голубых пинов, ореолов и миграционных линий
  useEffect(() => {
    const map = mapRef.current;
    const group = overlayLayerRef.current;
    if (!map || !group) return;
    group.clearLayers();

    // Тонкие линии миграций
    data.migrations.forEach((mig) => {
      L.polyline([mig.from, mig.to], {
        color: '#3b82f6',
        weight: 1.75,
        dashArray: '5 5',
        opacity: 0.45,
      }).addTo(group);
    });

    filteredPoints.forEach((ep) => {
      const pt = ep.point;
      const isSelected = selectedPoint?.point.name === pt.name;
      const shortPlace = pt.name.split('(')[0].split('/')[0].trim();
      const isMajor =
        ep.personsCount >= 2 ||
        /хатн|злеев|уразово|луганск|веселеньк/i.test(pt.name);

      // Мягкий голубой ореол для крупных очагов
      if (isMajor || isSelected) {
        L.circleMarker([pt.lat, pt.lon], {
          radius: 15 + Math.min(24, ep.weight * 1.1),
          fillColor: '#2563eb',
          color: '#2563eb',
          weight: 1,
          opacity: isSelected ? 0.5 : 0.25,
          fillOpacity: isSelected ? 0.22 : 0.13,
          interactive: false,
        }).addTo(group);
      }

      const showLabel =
        isSelected || mapZoom >= 8 || OVERVIEW_LABELED_PLACES.has(shortPlace);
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

      const markerIcon = L.divIcon({
        className: 'sofa-map-pin-wrap',
        html: pinHtml,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([pt.lat, pt.lon], {
        icon: markerIcon,
        zIndexOffset: isSelected ? 500 : isMajor ? 100 : 0,
      }).addTo(group);

      marker.bindTooltip(`${pt.name} · Персон: ${ep.personsCount} · Док.: ${ep.docsCount}`, {
        direction: 'top',
        offset: [0, -8],
      });

      marker.on('click', () => {
        setSelectedPoint(ep);
        map.flyTo([pt.lat, pt.lon], Math.max(map.getZoom(), 9), { duration: 0.65 });
      });
    });
  }, [data.migrations, filteredPoints, selectedPoint, mapZoom]);

  useEffect(() => {
    if (!focusedPlace || !mapRef.current) return;
    const ep = enrichedPoints.find((x) => x.point.name === focusedPlace);
    if (ep) {
      setSelectedPoint(ep);
      mapRef.current.flyTo([ep.point.lat, ep.point.lon], 9, { duration: 0.7 });
    }
  }, [focusedPlace, enrichedPoints]);

  return (
    <div className="relative h-[calc(100vh-3.5rem)] w-full overflow-hidden">
      {/* Карта на 100% площади экрана */}
      <div ref={containerRef} className="w-full h-full z-0" />

      {/* Одна плавающая стеклянная карточка слева вверху поверх карты */}
      <aside
        aria-label={selectedPoint ? `Место: ${selectedPoint.point.name}` : 'Сводка карты мест'}
        className="absolute top-4 left-4 z-20 w-[290px] max-w-[calc(100vw-2rem)] max-h-[calc(100%-2rem)] overflow-y-auto overscroll-contain rounded-2xl border border-black/5 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md shadow-lg p-4 space-y-3"
      >
        {selectedPoint ? (
          <>
            <button
              type="button"
              onClick={() => setSelectedPoint(null)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#2563eb] hover:text-[#1d4ed8] transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Все места ({filteredPoints.length})</span>
            </button>

            <div>
              <h1 className="text-[16px] font-semibold text-[#111827] dark:text-slate-100 leading-snug">
                {selectedPoint.point.name}
              </h1>
              <div className="flex items-center gap-1 text-xs text-[#6b7280] dark:text-slate-400 mt-0.5">
                <MapPin className="w-3 h-3 shrink-0 text-[#2563eb]" aria-hidden="true" />
                <span>{selectedPoint.point.jurisdiction}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs font-medium text-[#374151] dark:text-slate-200 tabular-nums border-y border-[#e5e7eb] dark:border-slate-700 py-2">
              <span>Персон: {selectedPoint.personsCount}</span>
              <span className="text-[#d1d5db]">·</span>
              <span>Документов: {selectedPoint.docsCount}</span>
            </div>

            <p className="text-xs leading-relaxed text-[#4b5563] dark:text-slate-300">
              {selectedPoint.point.description}
            </p>

            {selectedPoint.point.persons.length > 0 && (
              <div className="space-y-1 pt-1">
                <div className="text-[11px] font-medium text-[#9ca3af]">Упомянутые персоны</div>
                <div className="flex flex-col gap-1 max-h-44 overflow-y-auto overscroll-contain">
                  {selectedPoint.point.persons.map((lp) => {
                    const full = personsById[lp.id];
                    return (
                      <button
                        key={lp.id}
                        type="button"
                        onClick={() => full && onSelectPerson(full)}
                        className="flex items-center justify-between rounded-lg px-2 py-1 text-left text-xs font-medium text-[#111827] dark:text-slate-100 hover:bg-[#eff6ff] dark:hover:bg-slate-800 hover:text-[#2563eb] transition cursor-pointer"
                      >
                        <span className="truncate">{lp.fullName}</span>
                        <span className="text-[11px] text-[#6b7280] tabular-nums ml-2 shrink-0">
                          {full?.birthYear || ''}
                        </span>
                      </button>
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
                {filteredPoints.length} места в архиве
              </h1>
              <p className="text-[13px] text-[#6b7280] dark:text-slate-400 tabular-nums mt-0.5 leading-snug">
                Хатнє — {topSummary.khatnieCount} упом. · Новый Злеев — {topSummary.zleevCount}
              </p>
            </div>

            <div>
              <label htmlFor="map-branch-filter" className="sr-only">
                Фильтр по ветке
              </label>
              <select
                id="map-branch-filter"
                value={branchFilter}
                onChange={(e) => {
                  setBranchFilter(e.target.value as MapBranchFilter);
                  setSelectedPoint(null);
                }}
                className="w-full rounded-xl border border-[#e5e7eb] dark:border-slate-700 bg-[#f5f5f7] dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-[#111827] dark:text-slate-100 outline-none"
              >
                {BRANCH_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1 pt-1 border-t border-[#e5e7eb] dark:border-slate-700 max-h-44 overflow-y-auto overscroll-contain">
              {filteredPoints.slice(0, 6).map((ep) => (
                <button
                  key={ep.point.name}
                  type="button"
                  onClick={() => {
                    setSelectedPoint(ep);
                    mapRef.current?.flyTo([ep.point.lat, ep.point.lon], 9, { duration: 0.65 });
                  }}
                  className="w-full flex items-center justify-between rounded-lg px-2 py-1 text-left text-xs text-[#374151] dark:text-slate-200 hover:bg-[#eff6ff] dark:hover:bg-slate-800 hover:text-[#2563eb] transition cursor-pointer"
                >
                  <span className="truncate font-medium">{ep.point.name.split('(')[0].trim()}</span>
                  <span className="text-[11px] text-[#6b7280] tabular-nums ml-2 shrink-0">
                    {ep.personsCount} чел.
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
