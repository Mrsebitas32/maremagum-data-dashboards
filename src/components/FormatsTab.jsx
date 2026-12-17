import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Heart,
  Info,
  Layers,
  MessageCircle,
  Share2,
  Sparkles,
} from 'lucide-react';
import {
  BRAND_META,
  formatCompact,
  formatExact,
  formatSharePct,
  FORMAT_FAMILY,
  FORMAT_LABELS,
  PLATFORM_META,
  RELEVANCE_OPTIONS,
} from '../utils/formatters';
import { computeMedian } from '../utils/analytics';
import { SocialIcon } from './SocialIcons';

const NARRATIVE_CHOICES = [
  'Obras e infraestructura',
  'Cultura, cercanía y comunidad',
  'Seguridad y sucesos',
  'Movilidad y transporte',
  'Imagen personal y fandom',
  'Gestión pública y política',
  'Otros temas',
];

export default function FormatsTab({
  analytics,
  onSelectTopicAndFormat,
  onUpdatePostOverride,
}) {
  const {
    filteredPosts,
    editorialPieces,
    narrativeStats,
    sampleCoveragePct,
    kpis,
    totalSampleEngagement,
  } = analytics;

  const [heatMetric, setHeatMetric] = useState('count'); // 'count' | 'share' | 'median'
  const [splitByPlatform, setSplitByPlatform] = useState('ALL');
  const [inspectedCell, setInspectedCell] = useState(null); // { topic, format }

  // Posts filtered by optional network split inside Heatmap/Composition
  const activeSamplePosts = useMemo(
    () =>
      splitByPlatform === 'ALL'
        ? filteredPosts
        : filteredPosts.filter((p) => p.platform === splitByPlatform),
    [filteredPosts, splitByPlatform]
  );

  // 1. Cleveland Dot Plot scales (Median vs Mean per Topic)
  const maxDotScale = useMemo(
    () =>
      Math.max(
        ...narrativeStats.flatMap((n) => [n.median || 0, n.avgEngagement || 0]),
        1
      ) * 1.08,
    [narrativeStats]
  );

  // 2. Heatmap Topic x Format
  const heatmap = useMemo(() => {
    const formatTypes = Array.from(
      new Set(activeSamplePosts.map((p) => p.type).filter(Boolean))
    );
    const totalSampleEngNet = activeSamplePosts.reduce((s, p) => s + (p.engagement || 0), 0);
    let maxVal = 1;

    const rows = narrativeStats.map((n) => {
      const cells = {};
      for (const fmt of formatTypes) {
        const matches = activeSamplePosts.filter((p) => p.narrative === n.name && p.type === fmt);
        const count = matches.length;
        const eng = matches.reduce((s, p) => s + (p.engagement || 0), 0);
        const share = totalSampleEngNet > 0 ? (eng / totalSampleEngNet) * 100 : 0;
        const median = count > 0 ? computeMedian(matches.map((p) => p.engagement || 0)) : null;
        const val =
          heatMetric === 'count'
            ? count
            : heatMetric === 'share'
              ? share
              : median || 0;
        if (val > maxVal) maxVal = val;
        cells[fmt] = { count, eng, share, median, val, matches };
      }
      return { topic: n.name, count: n.count, cells };
    });

    return { formatTypes, rows, maxVal };
  }, [activeSamplePosts, narrativeStats, heatMetric]);

  // 3. Thematic Mismatch & Review Queue
  const reviewQueue = useMemo(() => {
    const mismatches = editorialPieces.filter((pc) => pc.hasNarrativeMismatch);
    const pendingOrExternal = filteredPosts.filter(
      (p) => p.relevance === 'Por revisar' || p.relevance === 'Otro asunto'
    );
    return { mismatches, pendingOrExternal: pendingOrExternal.slice(0, 8) };
  }, [editorialPieces, filteredPosts]);

  // 4. Response Composition per 10 publications (by Format, NOT forced to 100%)
  const responseComposition = useMemo(() => {
    const groups = new Map();
    for (const p of activeSamplePosts) {
      const fmt = p.type || 'post';
      if (!groups.has(fmt)) groups.set(fmt, []);
      groups.get(fmt).push(p);
    }

    return Array.from(groups.entries())
      .map(([fmt, list]) => {
        const n = list.length;
        const likesList = list.filter((p) => p.likes !== null && p.likes !== undefined);
        const commList = list.filter((p) => p.comments !== null && p.comments !== undefined);
        const shareList = list.filter((p) => p.shares !== null && p.shares !== undefined);

        const likesPer10 = likesList.length
          ? (likesList.reduce((s, p) => s + p.likes, 0) / likesList.length) * 10
          : null;
        const commPer10 = commList.length
          ? (commList.reduce((s, p) => s + p.comments, 0) / commList.length) * 10
          : null;
        const sharePer10 = shareList.length
          ? (shareList.reduce((s, p) => s + p.shares, 0) / shareList.length) * 10
          : null;

        return {
          type: fmt,
          label: FORMAT_LABELS[fmt] || fmt,
          family: FORMAT_FAMILY[fmt] || 'Otros',
          count: n,
          likesPer10,
          commPer10,
          sharePer10,
          likesCov: n > 0 ? (likesList.length / n) * 100 : 0,
          commCov: n > 0 ? (commList.length / n) * 100 : 0,
          shareCov: n > 0 ? (shareList.length / n) * 100 : 0,
        };
      })
      .sort((a, b) => (b.likesPer10 || 0) - (a.likesPer10 || 0));
  }, [activeSamplePosts]);

  const inspectedPosts = useMemo(() => {
    if (!inspectedCell) return [];
    return activeSamplePosts.filter(
      (p) => p.narrative === inspectedCell.topic && p.type === inspectedCell.format
    );
  }, [inspectedCell, activeSamplePosts]);

  return (
    <div className="space-y-6">
      {/* Dynamic Coverage Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#008991]/35 bg-teal-50/75 px-4 py-3 text-xs text-[#292035] dark:border-teal-800 dark:bg-teal-950/30 dark:text-teal-100">
        <div className="flex items-start gap-2.5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#008991]" />
          <div>
            <strong>Cobertura del análisis temático y de formatos:</strong>{' '}
            <strong className="tabular-nums">{formatExact(filteredPosts.length)}</strong> publicaciones destacadas frente a{' '}
            <strong className="tabular-nums">{formatExact(kpis.totalPosts)}</strong> registradas (
            <strong className="tabular-nums">{formatSharePct(sampleCoveragePct)}</strong>). La muestra está seleccionada por rendimiento, por lo que no representa publicaciones de baja respuesta.
          </div>
        </div>
        <span className="tabular-nums font-bold text-[#682C7C] dark:text-teal-300">
          {formatExact(totalSampleEngagement)} inter. en muestra
        </span>
      </div>

      {/* 1. Gráfica de puntos por tema (Mediana vs Promedio + Top 3 concentration) */}
      <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[#292035] dark:text-white">
              ¿Qué respuesta suele recibir cada tema? (Mediana vs. Promedio)
            </h2>
            <p className="text-xs text-[#635C72] dark:text-slate-400">
              Ordenado por mediana para distinguir resultados habituales de picos aislados · muestra de {filteredPosts.length} destacadas
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 text-[#682C7C] dark:text-purple-300">
              <span className="h-2.5 w-2.5 rounded-full bg-[#682C7C] dark:bg-purple-400" />
              Mediana
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#008991] dark:text-teal-300">
              <span className="h-2.5 w-2.5 rounded-full bg-[#008991] dark:bg-teal-400" />
              Promedio
            </span>
          </div>
        </div>

        <div className="space-y-3">
          {narrativeStats.map((n) => {
            const pMed = n.median !== null ? Math.min((n.median / maxDotScale) * 100, 96) : 0;
            const pMean = n.avgEngagement !== null ? Math.min((n.avgEngagement / maxDotScale) * 100, 96) : 0;
            const left = Math.min(pMed, pMean);
            const width = Math.abs(pMean - pMed);
            const isClose = width < 2.2;
            return (
              <div
                key={n.name}
                onClick={() => onSelectTopicAndFormat(n.name, 'ALL')}
                className="grid cursor-pointer grid-cols-12 items-center gap-2 rounded-xl px-2 py-1.5 text-xs transition hover:bg-[#F7F6FA] dark:hover:bg-slate-800/50"
              >
                <div className="col-span-4 min-w-0 sm:col-span-3">
                  <p className="truncate font-bold text-[#292035] dark:text-white">{n.name}</p>
                  <p className="text-[11px] tabular-nums text-[#635C72] dark:text-slate-400">
                    {n.count} pzs ·{' '}
                    {n.lowSample
                      ? 'Base ≤ 3 piezas'
                      : `Top 3 = ${formatSharePct(n.top3SharePct)}`}
                  </p>
                </div>
                <div className="relative col-span-5 h-6 sm:col-span-6">
                  <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-[#E5E0EB] dark:bg-slate-800" />
                  <div
                    className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-slate-400/70"
                    style={{ left: `${left}%`, width: `${Math.max(width, 1)}%` }}
                  />
                  <span
                    className={`absolute top-1/2 z-10 h-3 w-3 -translate-x-1/2 rounded-full bg-[#682C7C] ring-2 ring-white dark:bg-purple-400 dark:ring-slate-900 ${
                      isClose ? '-translate-y-[85%]' : '-translate-y-1/2'
                    }`}
                    title={`Mediana: ${n.median !== null ? formatExact(Math.round(n.median)) : '—'}`}
                    style={{ left: `${pMed}%` }}
                  />
                  <span
                    className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-[#008991] ring-2 ring-white dark:bg-teal-400 dark:ring-slate-900 ${
                      isClose ? '-translate-y-[15%]' : '-translate-y-1/2'
                    }`}
                    title={`Promedio: ${n.avgEngagement !== null ? formatExact(Math.round(n.avgEngagement)) : '—'}`}
                    style={{ left: `${pMean}%` }}
                  />
                </div>
                <div className="col-span-3 text-right tabular-nums">
                  <span className="font-bold text-[#682C7C] dark:text-purple-300">
                    {n.median !== null ? formatExact(Math.round(n.median)) : '—'}
                  </span>
                  <span className="mx-1 text-[#635C72]">/</span>
                  <span className="font-bold text-[#008991] dark:text-teal-300">
                    {n.avgEngagement !== null ? formatExact(Math.round(n.avgEngagement)) : '—'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Heatmap Tema x Formato */}
      <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#292035] dark:text-white">
              Mapa de calor: Tema × Formato
            </h2>
            <p className="text-xs text-[#635C72] dark:text-slate-400">
              Celdas tenues indican bases menores a 5 piezas · clic en cualquier celda para abrir sus publicaciones
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={splitByPlatform}
              onChange={(e) => setSplitByPlatform(e.target.value)}
              className="rounded-lg border border-[#E5E0EB] bg-[#F7F6FA] px-2.5 py-1.5 text-xs font-semibold text-[#292035] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="ALL">Todas las redes</option>
              {['facebook', 'instagram', 'tiktok', 'twitter'].map((pl) => (
                <option key={pl} value={pl}>{PLATFORM_META[pl]?.label}</option>
              ))}
            </select>

            <div className="flex rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] p-1 text-xs font-semibold dark:border-slate-800 dark:bg-slate-800">
              {[
                { id: 'count', label: 'Publicaciones' },
                { id: 'share', label: 'Cuota inter.' },
                { id: 'median', label: 'Mediana' },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setHeatMetric(m.id)}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    heatMetric === m.id
                      ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-[#635C72] dark:text-slate-400'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[660px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E0EB] dark:border-slate-800">
                <th className="py-2 pr-3 text-left text-[11px] font-bold uppercase tracking-wider text-[#635C72] dark:text-slate-400">
                  Tema
                </th>
                {heatmap.formatTypes.map((fmt) => (
                  <th key={fmt} className="px-2 py-2 text-center">
                    <div className="font-bold text-[#292035] dark:text-white">
                      {FORMAT_LABELS[fmt] || fmt}
                    </div>
                    <div className="text-[10px] font-normal text-[#635C72] dark:text-slate-400">
                      {FORMAT_FAMILY[fmt] || 'Otros'}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E0EB]/70 dark:divide-slate-800">
              {heatmap.rows.map((row) => (
                <tr key={row.topic}>
                  <td className="py-2 pr-3 font-semibold text-[#292035] dark:text-slate-200">
                    {row.topic}
                  </td>
                  {heatmap.formatTypes.map((fmt) => {
                    const cell = row.cells[fmt];
                    const small = cell.count > 0 && cell.count < 5;
                    const alpha = cell.val > 0 ? 0.08 + Math.sqrt(cell.val / heatmap.maxVal) * 0.34 : 0;
                    const isActive =
                      inspectedCell?.topic === row.topic && inspectedCell?.format === fmt;
                    return (
                      <td key={fmt} className="px-1.5 py-1.5 text-center">
                        {cell.count === 0 ? (
                          <span className="text-[#635C72]/40 dark:text-slate-600">—</span>
                        ) : (
                          <button
                            onClick={() =>
                              setInspectedCell(isActive ? null : { topic: row.topic, format: fmt })
                            }
                            className={`mx-auto flex w-full max-w-[100px] flex-col items-center rounded-xl px-2 py-1.5 tabular-nums transition ${
                              isActive
                                ? 'ring-2 ring-[#682C7C]'
                                : 'ring-1 ring-[#E5E0EB] hover:ring-[#682C7C]/50 dark:ring-slate-800'
                            } ${small ? 'opacity-65' : ''}`}
                            style={{
                              backgroundColor: `rgba(0, 137, 145, ${alpha.toFixed(2)})`,
                            }}
                          >
                            <span className="font-bold text-[#292035] dark:text-white">
                              {heatMetric === 'count'
                                ? cell.count
                                : heatMetric === 'share'
                                  ? formatSharePct(cell.share)
                                  : cell.median !== null
                                    ? formatExact(Math.round(cell.median))
                                    : '—'}
                            </span>
                            <span className="text-[10px] text-[#635C72] dark:text-slate-300">
                              base {cell.count}
                            </span>
                          </button>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Exact cell posts inspector */}
        {inspectedCell && (
          <div className="mt-4 rounded-xl border border-[#682C7C]/30 bg-[#F7F6FA] p-4 dark:border-purple-800 dark:bg-slate-800/60">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-bold text-[#682C7C] dark:text-teal-300">
                {inspectedCell.topic} · {FORMAT_LABELS[inspectedCell.format] || inspectedCell.format} ({inspectedPosts.length} piezas)
              </p>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => onSelectTopicAndFormat(inspectedCell.topic, inspectedCell.format)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#008991] hover:underline"
                >
                  Abrir en Contenidos <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => setInspectedCell(null)}
                  className="text-xs text-[#635C72] hover:text-[#292035] dark:text-slate-300"
                >
                  Cerrar ✕
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {inspectedPosts.slice(0, 6).map((p) => (
                <a
                  key={p.uid}
                  href={p.permalink}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg bg-white p-2.5 text-xs ring-1 ring-[#E5E0EB] hover:ring-[#682C7C] dark:bg-slate-900 dark:ring-slate-700"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 font-bold text-[#292035] dark:text-white">
                      <SocialIcon platform={p.platform} className="h-3.5 w-3.5" />
                      {p.profile_name}
                    </span>
                    <span className="font-bold tabular-nums text-[#682C7C] dark:text-teal-300">
                      {formatExact(p.engagement)}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-[#635C72] dark:text-slate-400">
                    {p.caption || 'Sin texto'}
                  </p>
                </a>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Row 3: Thematic Review + Response Composition (per 10 publications) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 3. Revisión temática */}
        <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-6">
          <div className="mb-3 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-[#E59D18]" />
            <div>
              <h2 className="font-display text-base font-bold text-[#292035] dark:text-white">
                Revisión temática y de pertinencia
              </h2>
              <p className="text-xs text-[#635C72] dark:text-slate-400">
                Inconsistencias entre versiones de una misma pieza y casos externos («Otro asunto» / «Por revisar»)
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {reviewQueue.mismatches.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  Versiones con distinta etiqueta automática ({reviewQueue.mismatches.length})
                </p>
                {reviewQueue.mismatches.slice(0, 4).map((pc) => (
                  <div
                    key={pc.groupKey}
                    className="rounded-xl border border-amber-200 bg-amber-50/50 p-3 text-xs dark:border-amber-800/50 dark:bg-amber-950/20"
                  >
                    <p className="line-clamp-2 font-semibold text-[#292035] dark:text-white">
                      {pc.lead.caption || 'Pieza multiplataforma'}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-[#635C72] dark:text-slate-400">
                        {pc.versions.map((v) => `${PLATFORM_META[v.platform]?.label}: ${v.narrative}`).join(' · ')}
                      </span>
                      <select
                        value={pc.unifiedNarrative}
                        onChange={(e) => {
                          for (const v of pc.versions) {
                            onUpdatePostOverride(v.uid, 'narrative', e.target.value);
                          }
                        }}
                        className="rounded-lg border border-[#E5E0EB] bg-white px-2 py-1 text-[11px] font-bold text-[#682C7C] dark:border-slate-700 dark:bg-slate-800 dark:text-teal-300"
                      >
                        {NARRATIVE_CHOICES.map((nc) => (
                          <option key={nc} value={nc}>Unificar en: {nc}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {reviewQueue.pendingOrExternal.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#635C72] dark:text-slate-400">
                  Casos para revisar pertinencia ({reviewQueue.pendingOrExternal.length})
                </p>
                {reviewQueue.pendingOrExternal.slice(0, 4).map((p) => (
                  <div
                    key={p.uid}
                    className="flex items-start justify-between gap-2 rounded-xl border border-[#E5E0EB] bg-[#F7F6FA]/70 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <SocialIcon platform={p.platform} className="h-3.5 w-3.5 shrink-0" />
                        <strong className="truncate text-[#292035] dark:text-white">
                          {p.profile_name}
                        </strong>
                        <span className="tabular-nums font-bold text-[#682C7C] dark:text-teal-300">
                          {formatExact(p.engagement)}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-[#635C72] dark:text-slate-400">
                        {p.caption}
                      </p>
                    </div>
                    <select
                      value={p.relevance}
                      onChange={(e) => onUpdatePostOverride(p.uid, 'relevance', e.target.value)}
                      className="shrink-0 rounded-lg border border-[#E5E0EB] bg-white px-2 py-1 text-[11px] font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      {RELEVANCE_OPTIONS.map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}

            {reviewQueue.mismatches.length === 0 && reviewQueue.pendingOrExternal.length === 0 && (
              <div className="flex items-center gap-2 rounded-xl bg-teal-50/70 p-4 text-xs text-[#008991] dark:bg-teal-950/30 dark:text-teal-300">
                <CheckCircle2 className="h-4 w-4" />
                Sin inconsistencias pendientes en esta selección.
              </div>
            )}
          </div>
        </div>

        {/* 4. Composición de la respuesta (por cada 10 publicaciones) */}
        <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-6">
          <div className="mb-3">
            <h2 className="font-display text-base font-bold text-[#292035] dark:text-white">
              Composición de la respuesta (por cada 10 publicaciones)
            </h2>
            <p className="text-xs text-[#635C72] dark:text-slate-400">
              Componentes separados sin forzar suma a 100 % · muestra cobertura real por métrica
            </p>
          </div>

          <div className="space-y-3">
            {responseComposition.map((rc) => (
              <div
                key={rc.type}
                className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA]/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#292035] dark:text-white">
                    {rc.label}{' '}
                    <span className="font-normal text-[#635C72] dark:text-slate-400">
                      ({rc.count} pzs)
                    </span>
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 tabular-nums">
                  <div>
                    <span className="inline-flex items-center gap-1 text-[10px] text-[#635C72] dark:text-slate-400">
                      <Heart className="h-3 w-3 text-rose-500" /> Me gusta
                    </span>
                    <p className="font-bold text-[#292035] dark:text-white">
                      {rc.likesPer10 !== null ? formatExact(Math.round(rc.likesPer10)) : '—'}
                    </p>
                    <p className="text-[10px] text-[#635C72]">cob. {Math.round(rc.likesCov)} %</p>
                  </div>
                  <div>
                    <span className="inline-flex items-center gap-1 text-[10px] text-[#635C72] dark:text-slate-400">
                      <MessageCircle className="h-3 w-3 text-sky-500" /> Comentarios
                    </span>
                    <p className="font-bold text-[#292035] dark:text-white">
                      {rc.commPer10 !== null ? formatExact(Math.round(rc.commPer10)) : '—'}
                    </p>
                    <p className="text-[10px] text-[#635C72]">cob. {Math.round(rc.commCov)} %</p>
                  </div>
                  <div>
                    <span className="inline-flex items-center gap-1 text-[10px] text-[#635C72] dark:text-slate-400">
                      <Share2 className="h-3 w-3 text-[#008991]" /> Compartidos
                    </span>
                    <p className="font-bold text-[#292035] dark:text-white">
                      {rc.sharePer10 !== null ? formatExact(Math.round(rc.sharePer10)) : '—'}
                    </p>
                    <p className="text-[10px] text-[#635C72]">cob. {Math.round(rc.shareCov)} %</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
