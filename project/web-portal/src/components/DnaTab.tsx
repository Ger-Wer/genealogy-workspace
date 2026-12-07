import { Dna, ExternalLink, GitBranch, Sparkles } from 'lucide-react';
import type { FamilyData } from '../types';

interface DnaTabProps {
  data: FamilyData;
}

export function DnaTab({ data }: DnaTabProps) {
  const vadym = data.dna.profiles[0];
  const tetiana = data.dna.profiles[1];
  const ostrovska = vadym.matches[0];

  const startPct = ostrovska.startMb && ostrovska.chrLenMb ? (ostrovska.startMb / ostrovska.chrLenMb) * 100 : 28.6;
  const widthPct =
    ostrovska.startMb && ostrovska.endMb && ostrovska.chrLenMb
      ? ((ostrovska.endMb - ostrovska.startMb) / ostrovska.chrLenMb) * 100
      : 13.8;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text)]">
          ДНК-аналитика и гипотезы
        </h1>
        <p className="text-sm text-[var(--muted)] mt-1">
          Подтверждённые общие сегменты GEDmatch, триангуляция и рабочая гипотеза H-005.
        </p>
      </div>

      {/* Линия Вадима */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)] flex items-center justify-center">
              <Dna className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-[var(--text)]">{vadym.owner}</h2>
              <p className="text-xs text-[var(--muted)] tabular-nums">
                GEDmatch {vadym.kit} · GEDCOM {vadym.gedcom}
              </p>
            </div>
          </div>
          <span className="rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-medium text-[var(--accent)]">
            One-to-One подтверждено
          </span>
        </div>

        {/* Визуальная полоса 4-й хромосомы */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]/60 p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="text-xs uppercase tracking-wider text-[var(--muted)] font-medium">
                Хромосома 4 (GRCh37 / B37)
              </div>
              <div className="text-base font-semibold text-[var(--text)] mt-0.5">
                Совпадение с Анной Островской ({ostrovska.kit})
              </div>
            </div>
            <div className="flex flex-wrap gap-2 text-xs tabular-nums">
              <span className="rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)] px-2.5 py-1 font-semibold">
                {ostrovska.cm} cM
              </span>
              <span className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[var(--text-secondary)]">
                {ostrovska.snps?.toLocaleString('ru-RU')} SNP
              </span>
              <span className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[var(--text-secondary)]">
                MRCA {ostrovska.mrca}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="relative h-7 w-full rounded-full bg-[var(--surface)] border border-[var(--border)] overflow-hidden">
              <div
                className="absolute inset-y-0 rounded-full bg-[#2563eb] flex items-center justify-center text-[11px] tabular-nums text-white font-semibold"
                style={{ left: `${startPct}%`, width: `${widthPct}%` }}
                title={`Chr 4: ${ostrovska.startMb}–${ostrovska.endMb} Mb`}
              >
                23.5 cM
              </div>
            </div>
            <div className="flex justify-between text-[11px] tabular-nums text-[var(--muted)]">
              <span>0 Мб</span>
              <span className="text-[#2563eb] font-medium">
                54 657 093 – 81 111 837 п.н. (54.66–81.11 Мб)
              </span>
              <span>191.15 Мб</span>
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[var(--text)] flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5 text-[#2563eb]" aria-hidden="true" />
                <span>Дерево MyHeritage #{ostrovska.treeId} (0 cM с Татьяной)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ostrovska.branches?.map((br) => (
                  <span
                    key={br}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--text-secondary)]"
                  >
                    {br}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Линия Татьяны */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)] flex items-center justify-center">
              <Sparkles className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-[var(--text)]">{tetiana.owner}</h2>
              <p className="text-xs text-[var(--muted)] tabular-nums">
                GEDmatch {tetiana.kit} · GEDCOM {tetiana.gedcom}
              </p>
            </div>
          </div>
          <span className="rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-medium text-[var(--accent)]">
            {tetiana.hypothesis}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tetiana.matches.map((m) => (
            <div
              key={m.name}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]/50 p-5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-[var(--text)]">{m.name}</h3>
                <span className="rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)] px-2.5 py-1 text-xs tabular-nums font-semibold">
                  {m.cm} cM
                </span>
              </div>
              {m.segments && (
                <div className="text-xs tabular-nums text-[var(--muted)]">{m.segments} общих сегментов</div>
              )}
              <p className="text-xs sm:text-sm text-[var(--muted)] leading-relaxed">{m.note}</p>
            </div>
          ))}
        </div>

        {/* Спокойный светлый блок разбора гипотезы H-005 */}
        <div className="rounded-xl border border-[#e2e8f0] dark:border-[var(--border)] bg-[#f8fafc] dark:bg-[var(--surface-2)] text-[#334155] dark:text-slate-200 p-4 space-y-3">
          <div className="font-semibold text-sm flex items-center gap-1.5 text-[#111827] dark:text-slate-100">
            <ExternalLink className="w-4 h-4 text-[#2563eb]" aria-hidden="true" />
            <span>Разбор гипотезы H-005 (25% кавказской ДНК)</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
            <div className="rounded-lg bg-white dark:bg-[var(--surface)] border border-[#e5e7eb] dark:border-[var(--border)] px-3 py-2">
              <div className="text-[#6b7280]">Наталья Таборидзе</div>
              <div className="font-semibold text-[#111827] dark:text-slate-100 mt-0.5">275.8 cM · 12 сегм.</div>
            </div>
            <div className="rounded-lg bg-white dark:bg-[var(--surface)] border border-[#e5e7eb] dark:border-[var(--border)] px-3 py-2">
              <div className="text-[#6b7280]">Нино Маглакелидзе</div>
              <div className="font-semibold text-[#111827] dark:text-slate-100 mt-0.5">16.5 cM</div>
            </div>
            <div className="rounded-lg bg-white dark:bg-[var(--surface)] border border-[#e5e7eb] dark:border-[var(--border)] px-3 py-2">
              <div className="text-[#6b7280]">Матч ZD7649683</div>
              <div className="font-semibold text-[#111827] dark:text-slate-100 mt-0.5">0 cM (отведён)</div>
            </div>
            <div className="rounded-lg bg-white dark:bg-[var(--surface)] border border-[#e5e7eb] dark:border-[var(--border)] px-3 py-2">
              <div className="text-[#6b7280]">Elena Sidlinska</div>
              <div className="font-semibold text-[#111827] dark:text-slate-100 mt-0.5">29.7 cM (закрыт)</div>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-[#4b5563] dark:text-slate-300 leading-relaxed">
            Золотой матч с Натальей Таборидзе и совпадение с Нино Маглакелидзе указывают на вероятного биологического
            деда или прадеда грузинского происхождения (уровень 2–3 поколений). Матч с Александром Маглакелидзе
            (ZD7649683) дал 0 cM, а матч Elena Sidlinska (29.7 cM) закрыт как непересекающийся по фамилиям.
          </p>
        </div>
      </section>
    </div>
  );
}
