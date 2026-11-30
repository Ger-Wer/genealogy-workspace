import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { FamilyData, Person } from '../types';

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

export function MapTab({ data, personsById, focusedPlace, onSelectPerson }: MapTabProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Record<string, L.CircleMarker>>({});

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

    // 22 точки
    data.mapPoints.forEach((pt) => {
      const color = BRANCH_COLOR[pt.branch] || '#1B6B4A';
      const marker = L.circleMarker([pt.lat, pt.lon], {
        radius: 8,
        fillColor: color,
        color: '#FFFDF9',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.92,
      }).addTo(map);

      const container = document.createElement('div');
      container.className = 'text-xs space-y-1.5 min-w-[200px]';

      const title = document.createElement('div');
      title.className = 'font-bold text-sm';
      title.textContent = pt.name;
      container.appendChild(title);

      const jur = document.createElement('div');
      jur.className = 'text-zinc-500';
      jur.textContent = pt.jurisdiction;
      container.appendChild(jur);

      const desc = document.createElement('div');
      desc.className = 'text-zinc-700 leading-snug';
      desc.textContent = pt.description;
      container.appendChild(desc);

      if (pt.persons.length > 0) {
        const pHeader = document.createElement('div');
        pHeader.className = 'font-semibold pt-1 border-t border-zinc-200';
        pHeader.textContent = `Связанные персоны (${pt.persons.length}):`;
        container.appendChild(pHeader);

        const list = document.createElement('div');
        list.className = 'flex flex-col gap-1 max-h-32 overflow-y-auto';
        pt.persons.forEach((lp) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'text-left text-[#1B6B4A] hover:underline font-medium cursor-pointer';
          btn.textContent = `→ ${lp.fullName}`;
          btn.onclick = () => {
            const full = personsById[lp.id];
            if (full) onSelectPerson(full);
          };
          list.appendChild(btn);
        });
        container.appendChild(list);
      }

      marker.bindPopup(container);
      markersRef.current[pt.name] = marker;
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current = {};
    };
  }, [data, personsById, onSelectPerson]);

  useEffect(() => {
    if (!focusedPlace || !mapRef.current) return;
    const marker = markersRef.current[focusedPlace];
    if (marker) {
      mapRef.current.setView(marker.getLatLng(), 9, { animate: true });
      marker.openPopup();
    }
  }, [focusedPlace]);

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)]">
      <div className="border-b border-[var(--border)] bg-[var(--surface)] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-display text-2xl font-bold">Географический атлас рода</h1>
          <p className="text-xs text-[var(--muted)]">
            {data.mapPoints.length} исторических точек и {data.migrations.length} вектора миграции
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
      <div ref={containerRef} className="flex-1 w-full z-0" />
    </div>
  );
}
