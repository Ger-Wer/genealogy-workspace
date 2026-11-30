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
        <h1 className="font-serif-display text-3xl sm:text-4xl font-bold">ДНК-аналитика и гипотезы</h1>
        <p className="text-sm text-[var(--muted)] mt-1">
          Подтверждённые общие сегменты GEDmatch, триангуляция и рабочая гипотеза H-005.
        </p>
      </div>

      {/* Линия Вадима */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#6B3FA0]/15 text-[#6B3FA0] flex items-center justify-center">
              <Dna className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif-display text-2xl font-bold">{vadym.owner}</h2>
              <p className="text-xs text-[var(--muted)] font-mono">
                GEDmatch {vadym.kit} • GEDCOM {vadym.gedcom}
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#6B3FA0] px-3 py-1 text-xs font-medium text-white">
            One-to-One подтверждено
          </span>
        </div>

        {/* Визуальная полоса 4-й хромосомы */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)]/60 p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="text-xs uppercase tracking-wider text-[var(--muted)] font-semibold">
                Хромосома 4 (GRCh37 / B37)
              </div>
              <div className="text-base font-semibold mt-0.5">
                Совпадение с Анной Островской ({ostrovska.kit})
              </div>
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-mono">
              <span className="rounded-lg bg-[#6B3FA0]/15 text-[#6B3FA0] px-2.5 py-1 font-semibold">
                {ostrovska.cm} cM
              </span>
              <span className="rounded-lg bg-[var(--surface-2)] px-2.5 py-1">
                {ostrovska.snps?.toLocaleString('ru-RU')} SNP
              </span>
              <span className="rounded-lg bg-[var(--surface-2)] px-2.5 py-1">MRCA {ostrovska.mrca}</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="relative h-7 w-full rounded-full bg-[var(--surface-2)] border border-[var(--border)] overflow-hidden">
              <div
                className="absolute inset-y-0 rounded-full bg-gradient-to-r from-[#6B3FA0] to-[#9B5DE5] flex items-center justify-center text-[10px] font-mono text-white font-semibold shadow-sm"
                style={{ left: `${startPct}%`, width: `${widthPct}%` }}
                title={`Chr 4: ${ostrovska.startMb}–${ostrovska.endMb} Mb`}
              >
                23.5 cM
              </div>
            </div>
            <div className="flex justify-between text-[11px] font-mono text-[var(--muted)]">
              <span>0 Мб</span>
              <span className="text-[#6B3FA0] font-semibold">
                54 657 093 – 81 111 837 п.н. (54.66–81.11 Мб)
              </span>
              <span>191.15 Мб</span>
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-semibold flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5 text-[#1B6B4A]" />
                Дерево MyHeritage #{ostrovska.treeId} (0 cM с Татьяной)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ostrovska.branches?.map((br) => (
                  <span
                    key={br}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs"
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
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#C26D1F]/15 text-[#C26D1F] flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif-display text-2xl font-bold">{tetiana.owner}</h2>
              <p className="text-xs text-[var(--muted)] font-mono">
                GEDmatch {tetiana.kit} • GEDCOM {tetiana.gedcom}
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#C26D1F] px-3 py-1 text-xs font-medium text-white">
            {tetiana.hypothesis}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tetiana.matches.map((m) => (
            <div
              key={m.name}
              className="rounded-2xl border border-[var(--border)] bg-[var(--bg)]/60 p-5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold">{m.name}</h3>
                <span className="rounded-lg bg-[#C26D1F]/15 text-[#C26D1F] px-2.5 py-1 text-xs font-mono font-bold">
                  {m.cm} cM
                </span>
              </div>
              {m.segments && (
                <div className="text-xs font-mono text-[var(--muted)]">{m.segments} общих сегментов</div>
              )}
              <p className="text-xs sm:text-sm text-[var(--muted)] leading-relaxed">{m.note}</p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]/60 p-4 text-xs sm:text-sm leading-relaxed space-y-1.5">
          <div className="font-semibold flex items-center gap-1.5">
            <ExternalLink className="w-3.5 h-3.5 text-[#6B3FA0]" />
            Разбор гипотезы H-005 (25% кавказской ДНК)
          </div>
          <p className="text-[var(--muted)]">
            Золотой матч с Натальей Таборидзе (275.8 cM, 12 сегментов) и совпадение с Нино Маглакелидзе (16.5 cM)
            указывают на вероятного биологического деда или прадеда грузинского происхождения (уровень 2–3 поколений).
            Матч с Александром Маглакелидзе (ZD7649683) дал 0 cM, а матч Elena Sidlinska (29.7 cM) закрыт как
            непересекающийся по фамилиям.
          </p>
        </div>
      </section>
    </div>
  );
}
