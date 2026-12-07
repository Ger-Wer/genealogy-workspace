import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { FileText, MapPin, Users, X } from 'lucide-react';
import type { FamilyData, MapPoint, Person } from '../types';

interface MapTabProps {
  data: FamilyData;
  personsById: Record<string, Person>;
  focusedPlace: string | null;
  onSelectPerson: (person: Person) => void;
}

const BRANCH_COLOR: Record<string, string> = {
  mikhailichenko: '#1B6B4A',
  volkova_bovda: '#C26D1F',
  pavlenko_maziy: '#6B3FA0',
  groza_yanovsky: '#235789',
  dna: '#9B5DE5',
  both: '#1C1917',
};

interface EnrichedMapPoint {
  point: MapPoint;
  personsCount: number;
  docsCount: number;
  weight: number;
}

export function MapTab({ data, personsById, focusedPlace, onSelectPerson }: MapTabProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Record<string, L.CircleMarker>>({});
  const [selectedPoint, setSelectedPoint] = useState<EnrichedMapPoint | null>(null);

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

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [50.2, 35.5],
      zoom: 6,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    // Линии миграции
    data.migrations.forEach((mig) => {
      L.polyline([mig.from, mig.to], {
        color: mig.color,
        weight: 2.5,
        dashArray: '6 6',
        opacity: 0.78,
      })
        .bindTooltip(mig.label, { sticky: true })
        .addTo(map);
    });

    // Точки с кольцами активности и числовыми бейджами
    enrichedPoints.forEach((ep) => {
      const pt = ep.point;
      const color = BRANCH_COLOR[pt.branch] || '#1B6B4A';
      const haloRadius = 12 + Math.min(24, ep.weight);

      // Полупрозрачное кольцо активности
      L.circleMarker([pt.lat, pt.lon], {
        radius: haloRadius,
        fillColor: color,
        color,
        weight: 1,
        opacity: 0.35,
        fillOpacity: 0.16,
        interactive: false,
      }).addTo(map);

      // Основной маркер
      const marker = L.circleMarker([pt.lat, pt.lon], {
        radius: 8,
        fillColor: color,
        color: '#FFFDF9',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.94,
      }).addTo(map);

      marker.on('click', () => {
        setSelectedPoint(ep);
      });

      // Числовой бейдж упоминаний
      const badgeVal = ep.personsCount > 0 ? ep.personsCount : 1;
      const badgeIcon = L.divIcon({
        className: 'map-activity-badge',
        html: `<div style="background:${color};color:#fff;font-size:10px;font-weight:700;border:1.5px solid #FFFDF9;border-radius:999px;padding:0 5px;line-height:16px;box-shadow:0 1px 3px rgba(0,0,0,0.3);white-space:nowrap;">${badgeVal}</div>`,
        iconSize: [20, 16],
        iconAnchor: [-6, 14],
      });
      const badgeMarker = L.marker([pt.lat, pt.lon], { icon: badgeIcon, interactive: true }).addTo(map);
      badgeMarker.on('click', () => {
        setSelectedPoint(ep);
      });

      marker.bindTooltip(`${pt.name} · Персон: ${ep.personsCount} · Док.: ${ep.docsCount}`, {
        direction: 'top',
      });

      markersRef.current[pt.name] = marker;
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current = {};
    };
  }, [data.migrations, enrichedPoints]);

  useEffect(() => {
    if (!focusedPlace || !mapRef.current) return;
    const marker = markersRef.current[focusedPlace];
    const ep = enrichedPoints.find((x) => x.point.name === focusedPlace);
    if (marker) {
      mapRef.current.setView(marker.getLatLng(), 9, { animate: true });
    }
    if (ep) setSelectedPoint(ep);
  }, [focusedPlace, enrichedPoints]);

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] relative">
      <div className="border-b border-[var(--border)] bg-[var(--surface)] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-display text-2xl font-bold">Географический атлас рода</h1>
          <p className="text-xs text-[var(--muted)]">
            {data.mapPoints.length} исторических точек (кольца активности по числу персон и документов) и{' '}
            {data.migrations.length} вектора миграции
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#1B6B4A]" /> Михайличенко
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#C26D1F]" /> Волкова / Бовда
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#6B3FA0]" /> Павленко / Мазий
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#235789]" /> Гроза / Яновские
          </span>
        </div>
      </div>

      <div className="relative flex-1 w-full">
        <div ref={containerRef} className="w-full h-full z-0" />

        {/* Боковая / нижняя карточка выбранного места */}
        {selectedPoint && (
          <aside
            aria-label={`Карточка места: ${selectedPoint.point.name}`}
            className="absolute bottom-4 left-4 right-4 sm:left-auto sm:top-4 sm:bottom-auto sm:right-4 sm:w-96 z-20 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur shadow-2xl p-4 space-y-3 max-h-[65vh] overflow-y-auto overscroll-contain"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
                  <MapPin className="w-3.5 h-3.5 text-[#1B6B4A]" />
                  <span>{selectedPoint.point.jurisdiction}</span>
                </div>
                <h2 className="font-serif-display text-xl font-bold mt-0.5">
                  {selectedPoint.point.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPoint(null)}
                aria-label="Закрыть карточку места"
                className="rounded-lg p-1 hover:bg-[var(--surface-2)] transition cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-2)] px-2.5 py-1 font-medium">
                <Users className="w-3.5 h-3.5 text-[#1B6B4A]" />
                Персон: {selectedPoint.personsCount}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-2)] px-2.5 py-1 font-medium">
                <FileText className="w-3.5 h-3.5 text-[#C26D1F]" />
                Документов: {selectedPoint.docsCount}
              </span>
            </div>

            <p className="text-xs text-[var(--muted)] leading-relaxed">
              {selectedPoint.point.description}
            </p>

            {selectedPoint.point.persons.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-[var(--border)]">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Связанные персоны
                </div>
                <div className="flex flex-col gap-1 max-h-44 overflow-y-auto overscroll-contain">
                  {selectedPoint.point.persons.map((lp) => {
                    const full = personsById[lp.id];
                    return (
                      <button
                        key={lp.id}
                        type="button"
                        onClick={() => full && onSelectPerson(full)}
                        className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)]/50 px-3 py-1.5 text-left text-xs font-medium hover:border-[#1B6B4A] hover:text-[#1B6B4A] transition cursor-pointer"
                      >
                        <span className="truncate">{lp.fullName}</span>
                        <span className="text-[10px] text-[var(--muted)] ml-2 shrink-0">
                          {full?.birthYear || ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
