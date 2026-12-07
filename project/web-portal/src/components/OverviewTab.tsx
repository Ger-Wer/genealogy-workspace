import { ArrowRight, Award, BookOpen, Compass, Dna, FileCheck2, GitBranch, MapPin, Users } from 'lucide-react';
import type { FamilyData } from '../types';

export type TreeFilter = 'all' | 'vadym' | 'tetiana' | 'bovda' | 'side';

interface OverviewTabProps {
  data: FamilyData;
  onOpenTree: (filter: TreeFilter) => void;
  onOpenTab: (tab: 'overview' | 'tree' | 'map' | 'dna' | 'archive') => void;
}

const BRANCH_CARDS: Array<{
  title: string;
  subtitle: string;
  region: string;
  years: string;
  filter: TreeFilter;
  description: string;
}> = [
  {
    title: 'Михайличенко и Кобыляцкие',
    subtitle: 'Линия Вадима по отцу',
    region: 'сл. Уразово, Валуйский уезд → Луганск',
    years: '1742–2026',
    filter: 'vadym',
    description:
      'Николай Григорьевич Михайличенко (1915–1980, плен Stalag 126), братья Тимофей, Пётр, Фёдор, родители Григорий и Меланья Кобыляцкая, ветка Сильченко.',
  },
  {
    title: 'Волкова и казаки Бовда',
    subtitle: 'Линия Вадима по матери',
    region: 'д. Новый Злеев → с. Весёленькое → Луганск',
    years: '1850–2026',
    filter: 'bovda',
    description:
      'Елена Петровна Волкова (1926) и соединённая 6-поколенная ветка казаков Бовды (M-014..M-021: Никифор → Антон → Феодот 1884 → Алексей 1922, 2× Слава III). Ранний исторический контекст сотни (прямая связь до Никифора ~1820-х не доказана): Васко Бовда (1696), Гаврило Бовда (05.06.1726, ЦДІАК 57-1-8), Тимох Бовда (20.12.1784).',
  },
  {
    title: 'Павленко и Мазий',
    subtitle: 'Линия Татьяны по отцу',
    region: 'с. Хатнее, Волчанский уезд → Луганск',
    years: '1680–2026',
    filter: 'tetiana',
    description:
      'Виктор Васильевич Павленко, Василий Яковлевич Павленко и Мария Калиновна Мазий; кавказский ДНК-кластер (H-005: 275.8 cM). По Филарету (1857): с. Хатнее основано ок. 1680 г., Духо-Сошественский храм 1790–1799 гг.',
  },
  {
    title: 'Яновские и Гроза',
    subtitle: 'Линия Татьяны по матери',
    region: 'с. Хатнее, Духо-Сошественская церковь',
    years: '1706–2019',
    filter: 'tetiana',
    description:
      'Мария Григорьевна Яновская (1942–2019), Григорий Фёдорович Гроза (1903, пропал в 1941), Елена Тихоновна Яновская (1916–1987) и Тихон Яновский (ПМВ). В мартирологе 1933 г. — Гроза Марія Пилипівна (10 л.); Павленко/Мазий/Яновский — 0.',
  },
];

const BREAKTHROUGHS = [
  {
    date: 'M-020 • 30.11.2026',
    badge: 'Новый Злеев',
    title: 'Подтверждены старшие дети Антона Бовды (1875–1880) и точная дата рождения Елены',
    text: 'В Воскресенской церкви с. Новый Злеев (DGS 007783157) найдены Григорий (21.01.1875, кадр 513), Елена (17.05.1876, кадр 579) и первый Феодот (01.03.1878 – 11.04.1880, сословие «казакъ» дословно). Брак Антона и Василисы Савельевой окончательно датирован до 1875 г.',
  },
  {
    date: 'R-035 • M-019',
    badge: 'Казаки Бовда',
    title: 'Подтверждён брак Василия Никифоровича Бовды (1876) и найдена сестра Мелания (1883)',
    text: 'Расширено поколение Никифора Бовды: брак Василия Никифоровича (24.05.1876, кадр 614) и Мелании Никифоровны (30.10.1883, кадр 1003), отозван ошибочный дубль P-0053.',
  },
  {
    date: 'ЦАМО / ОБД',
    badge: 'ВОВ / Плен',
    title: 'Подтверждён Stalag 126 (Смоленск) для Николая Михайличенко и 2× Слава III для Алексея Бовды',
    text: 'Опровергнута коллизия ВТ Красноярска 1941 г. (A-0001). Направлены официальные запросы в РГВА (REQ-0015), Arolsen и Bundesarchiv PA.',
  },
  {
    date: 'ДАХО • R-031..034',
    badge: 'Хатнее',
    title: 'Найдена книга Хатнего 1818 г. (ДАХО 40-110-200) и 34 шифра за 1850–1888 гг.',
    text: 'Закрыты 27/27 браков 1818 г. (0 целевых фамилий); впереди Часть 1 (рождения) и Часть 3 (умершие), а в ДАХО отправлено сводное письмо (REQ-0004/0005/0012).',
  },
];

export function OverviewTab({ data, onOpenTree, onOpenTab }: OverviewTabProps) {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      {/* Hero */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-10 shadow-xs">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1 text-xs font-medium text-[var(--muted)]">
            <BookOpen className="w-3.5 h-3.5 text-[#2563eb]" aria-hidden="true" />
            <span>Семейно-исторический атлас и архивный портал • 1742–2026</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight leading-tight text-[var(--text)]">
            Архив рода Mykhailichenko &amp; Pavlenko
          </h1>
          <p className="text-sm sm:text-base text-[var(--muted)] leading-relaxed">
            Документальная летопись четырёх родовых ветвей Слобожанщины, Черниговщины и Донбасса: от казачьих метрик
            Нового Злеева и Духо-Сошественской церкви с. Хатнее до фронтовых дел Второй мировой войны и генетической
            генеалогии.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOpenTree('all')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] px-5 py-2.5 text-sm font-medium text-white transition cursor-pointer shadow-xs"
            >
              <GitBranch className="w-4 h-4" aria-hidden="true" />
              <span>Открыть семейное древо</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenTab('map')}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-5 py-2.5 text-sm font-medium text-[var(--text)] hover:bg-[var(--border)]/50 transition cursor-pointer"
            >
              <Compass className="w-4 h-4 text-[#2563eb]" aria-hidden="true" />
              <span className="tabular-nums">Карта рода ({data.stats.mapPoints} точек)</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4 ключевые метрики */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between text-[var(--muted)] text-xs mb-2">
            <span>Поколения</span>
            <GitBranch className="w-4 h-4 text-[#2563eb]" aria-hidden="true" />
          </div>
          <div className="text-3xl sm:text-4xl font-semibold tracking-tight tabular-nums text-[var(--text)]">
            {data.stats.generations}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">От 1850-х до современности</div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between text-[var(--muted)] text-xs mb-2">
            <span>Персон в архиве</span>
            <Users className="w-4 h-4 text-[#2563eb]" aria-hidden="true" />
          </div>
          <div className="text-3xl sm:text-4xl font-semibold tracking-tight tabular-nums text-[var(--text)]">
            {data.stats.totalPersons}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">Ядро, кандидаты, ДНК-якоря</div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between text-[var(--muted)] text-xs mb-2">
            <span>Архивные сканы</span>
            <FileCheck2 className="w-4 h-4 text-[#2563eb]" aria-hidden="true" />
          </div>
          <div className="text-3xl sm:text-4xl font-semibold tracking-tight tabular-nums text-[var(--text)]">
            {data.stats.totalScans}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">Метрики FS, Уразово, фото</div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between text-[var(--muted)] text-xs mb-2">
            <span>Активные запросы</span>
            <Dna className="w-4 h-4 text-[#2563eb]" aria-hidden="true" />
          </div>
          <div className="text-3xl sm:text-4xl font-semibold tracking-tight tabular-nums text-[var(--text)]">
            {data.stats.activeRequests}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1 tabular-nums">
            Из {data.archiveRequests.length} в трекере
          </div>
        </div>
      </section>

      {/* 4 карточки родовых веток (без цветных полосок) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text)]">
            Родовые ветви
          </h2>
          <span className="text-xs text-[var(--muted)]">Нажмите на ветку, чтобы открыть её на древе</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {BRANCH_CARDS.map((card) => (
            <button
              key={card.title}
              type="button"
              onClick={() => onOpenTree(card.filter)}
              className="group text-left rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 hover:border-[#bfdbfe] hover:shadow-sm transition cursor-pointer flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs text-[var(--muted)]">
                  <span>{card.subtitle}</span>
                  <span className="tabular-nums font-medium">{card.years}</span>
                </div>
                <h3 className="text-lg font-semibold text-[var(--text)] group-hover:text-[#2563eb] transition">
                  {card.title}
                </h3>
                <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                  <MapPin className="w-3.5 h-3.5 shrink-0 text-[#6b7280]" aria-hidden="true" />
                  <span>{card.region}</span>
                </div>
                <p className="text-xs sm:text-sm text-[var(--muted)] leading-relaxed">{card.description}</p>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563eb] group-hover:text-[#1d4ed8]">
                <span>Перейти к ветке</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition" aria-hidden="true" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Лента документальных прорывов */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Award className="w-5 h-5 text-[#2563eb]" aria-hidden="true" />
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text)]">
            Ключевые документальные прорывы
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {BREAKTHROUGHS.map((item) => (
            <article
              key={item.title}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-block rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                  {item.badge}
                </span>
                <span className="text-[11px] tabular-nums text-[var(--muted)]">{item.date}</span>
              </div>
              <h3 className="text-sm sm:text-base font-semibold leading-snug text-[var(--text)]">
                {item.title}
              </h3>
              <p className="text-xs sm:text-sm text-[var(--muted)] leading-relaxed">{item.text}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
