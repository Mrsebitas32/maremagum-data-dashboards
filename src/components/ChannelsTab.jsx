import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Pin,
  PinOff,
  Search,
  TrendingUp,
} from 'lucide-react';
import {
  BRAND_META,
  formatCompact,
  formatExact,
  formatPct,
  formatSharePct,
  formatSignedPp,
  PLATFORM_META,
} from '../utils/formatters';
import { SocialIcon } from './SocialIcons';
import BrandBadge from './BrandBadge';
import ChartContextBadges from './ChartContextBadges';

function MiniSparkline({ data, color }) {
  if (!data || data.length < 2) return <span className="text-[11px] text-slate-400">—</span>;
  const vals = data.map((d) => d.value);
  const max = Math.max(...vals, 1);
  const w = 74;
  const h = 22;
  const pts = vals
    .map((v, i) => {
      const x = (i / (vals.length - 1)) * w;
      const y = h - (v / max) * (h - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width={w} height={h} className="overflow-visible">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

const PLATFORMS_ORDER = ['facebook', 'instagram', 'tiktok', 'twitter'];

export default function ChannelsTab({
  analytics,
  onSelectBrand,
  onSelectPlatform,
  onInspectProfile,
}) {
  const [matrixMetric, setMatrixMetric] = useState('engagement'); // 'engagement' | 'avg' | 'posts'
  const [cellFilter, setCellFilter] = useState(null); // { brand, platform } | null
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('engagement');
  const [sortDir, setSortDir] = useState('desc');
  const [showOptionalCols, setShowOptionalCols] = useState(true);
  const [smallBaseThreshold, setSmallBaseThreshold] = useState(5);
  const [pinnedKeys, setPinnedKeys] = useState([]);

  // Compact Brand x Network Matrix
  const matrix = useMemo(() => {
    let maxVal = 1;
    const rows = analytics.brandStats.map((b) => {
      const cells = {};
      for (const p of PLATFORMS_ORDER) {
        const chs = analytics.channelRows.filter((c) => c.brand === b.name && c.platform === p);
        const eng = chs.reduce((s, c) => s + c.window.engagement, 0);
        const posts = chs.reduce((s, c) => s + c.window.posts, 0);
        const avg = posts > 0 ? eng / posts : null;
        const val =
          matrixMetric === 'engagement' ? eng : matrixMetric === 'posts' ? posts : avg || 0;
        if (val > maxVal) maxVal = val;
        cells[p] = { count: chs.length, eng, posts, avg, val };
      }
      return { brand: b, cells };
    });
    return { rows, maxVal };
  }, [analytics.brandStats, analytics.channelRows, matrixMetric]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = analytics.channelRows.filter((ch) => {
      if (cellFilter) {
        if (ch.brand !== cellFilter.brand || ch.platform !== cellFilter.platform) return false;
      }
      if (!q) return true;
      const hay = `${ch.name} ${ch.brand} ${ch.platform}`.toLowerCase();
      return hay.includes(q);
    });

    const sorted = [...list];
    const mul = sortDir === 'asc' ? 1 : -1;
    sorted.sort((a, b) => {
      if (sortBy === 'name') return mul * a.name.localeCompare(b.name);
      if (sortBy === 'followers') return mul * ((a.window.followersEnd ?? -1) - (b.window.followersEnd ?? -1));
      if (sortBy === 'change') return mul * ((a.window.followersChange ?? -Infinity) - (b.window.followersChange ?? -Infinity));
      if (sortBy === 'posts') return mul * (a.window.posts - b.window.posts);
      if (sortBy === 'avg') return mul * ((a.window.avgEngPerPost ?? -1) - (b.window.avgEngPerPost ?? -1));
      if (sortBy === 'rate') return mul * ((a.window.engRate ?? -1) - (b.window.engRate ?? -1));
      if (sortBy === 'ecoShare') return mul * ((a.window.ecosystemSharePct ?? -1) - (b.window.ecosystemSharePct ?? -1));
      if (sortBy === 'selShare') return mul * ((a.window.selectionSharePct ?? -1) - (b.window.selectionSharePct ?? -1));
      if (sortBy === 'pp') return mul * ((a.window.sharePpDiff ?? -Infinity) - (b.window.sharePpDiff ?? -Infinity));
      return mul * (a.window.engagement - b.window.engagement);
    });
    return sorted;
  }, [analytics.channelRows, cellFilter, query, sortBy, sortDir]);

  const handleSort = (col) => {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  const SortIcon = ({ col }) => {
    if (sortBy !== col) return <ArrowUpDown className="h-3 w-3 opacity-40" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-[#682C7C]" />
    ) : (
      <ArrowDown className="h-3 w-3 text-[#682C7C]" />
    );
  };

  const togglePin = (key, e) => {
    e.stopPropagation();
    setPinnedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : prev.length < 4 ? [...prev, key] : [...prev.slice(1), key]
    );
  };

  const pinnedChannels = useMemo(
    () =>
      pinnedKeys
        .map((k) => analytics.channelRows.find((c) => c.key === k))
        .filter(Boolean),
    [pinnedKeys, analytics.channelRows]
  );

  return (
    <div className="space-y-6">
      {/* Compact Brand x Platform Matrix */}
      <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#292035] dark:text-white">
              Matriz de Marcas y Redes
            </h2>
            <p className="text-xs text-[#635C72] dark:text-slate-400">
              Haz clic en cualquier celda para filtrar el directorio conservando esa marca y red
            </p>
            <ChartContextBadges
              analytics={analytics}
              extra={[
                matrixMetric === 'avg'
                  ? 'Métrica: Interacciones / pub.'
                  : matrixMetric === 'posts'
                    ? 'Métrica: Publicaciones'
                    : 'Métrica: Total interacciones',
              ]}
            />
          </div>

          <div className="flex rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] p-1 text-xs font-semibold dark:border-slate-800 dark:bg-slate-800">
            {[
              { id: 'engagement', label: 'Total interacciones' },
              { id: 'avg', label: 'Interacciones / pub.' },
              { id: 'posts', label: 'Publicaciones' },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setMatrixMetric(m.id)}
                className={`rounded-lg px-2.5 py-1 transition ${
                  matrixMetric === m.id
                    ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-[#635C72] dark:text-slate-400'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E0EB] dark:border-slate-800">
                <th className="py-2.5 pr-4 text-left text-[11px] font-bold uppercase tracking-wider text-[#635C72] dark:text-slate-400">
                  Marca
                </th>
                {PLATFORMS_ORDER.map((p) => (
                  <th key={p} className="px-2 py-2.5 text-center">
                    <button
                      onClick={() => onSelectPlatform && onSelectPlatform(p)}
                      className="inline-flex items-center gap-1.5 font-bold text-[#292035] hover:underline dark:text-slate-200"
                    >
                      <SocialIcon platform={p} className="h-4 w-4" />
                      <span>{PLATFORM_META[p]?.label}</span>
                    </button>
                  </th>
                ))}
                <th className="py-2.5 pl-4 text-right text-[11px] font-bold uppercase tracking-wider text-[#635C72] dark:text-slate-400">
                  Total marca
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E0EB]/80 dark:divide-slate-800">
              {matrix.rows.map(({ brand: b, cells }) => (
                <tr key={b.name} className="hover:bg-[#F7F6FA]/70 dark:hover:bg-slate-800/30">
                  <td className="py-2 pr-4">
                    <button
                      onClick={() => onSelectBrand([b.name])}
                      className="flex items-center gap-2 text-left hover:underline"
                    >
                      <BrandBadge brand={b.name} avatarUrl={b.avatarUrl} size="xs" />
                      <span className="font-bold text-[#292035] dark:text-white">{b.short}</span>
                      <span className="text-[11px] text-[#635C72] dark:text-slate-400">
                        ({b.profiles})
                      </span>
                    </button>
                  </td>
                  {PLATFORMS_ORDER.map((p) => {
                    const cell = cells[p];
                    const selected = cellFilter?.brand === b.name && cellFilter?.platform === p;
                    const ratio = cell.val > 0 ? Math.sqrt(cell.val / matrix.maxVal) : 0;
                    const alpha = cell.val > 0 ? 0.08 + ratio * 0.28 : 0;
                    return (
                      <td key={p} className="px-1.5 py-1.5 text-center">
                        {cell.count === 0 ? (
                          <span className="text-[#635C72]/40 dark:text-slate-600">—</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setCellFilter(selected ? null : { brand: b.name, platform: p })
                            }
                            className={`mx-auto flex w-full max-w-[128px] flex-col items-center rounded-xl px-2 py-1.5 tabular-nums transition ${
                              selected
                                ? 'ring-2 ring-[#682C7C] dark:ring-[#008991]'
                                : 'ring-1 ring-[#E5E0EB]/80 hover:ring-[#682C7C]/40 dark:ring-slate-800'
                            }`}
                            style={{
                              backgroundColor:
                                cell.val > 0 ? `rgba(104, 44, 124, ${alpha.toFixed(2)})` : undefined,
                            }}
                          >
                            <span className="font-bold text-[#292035] dark:text-white">
                              {matrixMetric === 'avg'
                                ? cell.avg !== null
                                  ? formatExact(Math.round(cell.avg))
                                  : '—'
                                : formatExact(cell.val)}
                            </span>
                            <span className="text-[10px] text-[#635C72] dark:text-slate-400">
                              {cell.count} {cell.count === 1 ? 'perf.' : 'perf.'} · {cell.posts} p
                            </span>
                          </button>
                        )}
                      </td>
                    );
                  })}
                  <td className="py-2 pl-4 text-right font-bold tabular-nums text-[#682C7C] dark:text-teal-300">
                    {formatExact(b.engagement)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pinned Side-by-Side Profile Comparison */}
      {pinnedChannels.length > 0 && (
        <div className="rounded-2xl border border-[#008991]/40 bg-teal-50/40 p-4 dark:border-teal-800 dark:bg-teal-950/20">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-[#292035] dark:text-white">
              Comparativa fijada ({pinnedChannels.length}/4 perfiles)
            </h3>
            <button
              onClick={() => setPinnedKeys([])}
              className="text-xs font-bold text-[#008991] hover:underline"
            >
              Limpiar fijados
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {pinnedChannels.map((ch) => (
              <div
                key={ch.key}
                onClick={() => onInspectProfile(ch)}
                className="cursor-pointer rounded-xl border border-[#E5E0EB] bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex min-w-0 items-center gap-1.5 font-bold text-[#292035] dark:text-white">
                    <SocialIcon platform={ch.platform} className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{ch.name}</span>
                  </span>
                  <button
                    onClick={(e) => togglePin(ch.key, e)}
                    title="Quitar de comparativa"
                    className="text-[#635C72] hover:text-rose-500"
                  >
                    <PinOff className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 tabular-nums">
                  <div>
                    <span className="text-[10px] text-[#635C72] dark:text-slate-400">Inter.</span>
                    <p className="font-bold text-[#682C7C] dark:text-teal-300">
                      {formatExact(ch.window.engagement)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#635C72] dark:text-slate-400">Pub.</span>
                    <p className="font-bold text-[#292035] dark:text-white">{ch.window.posts}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#635C72] dark:text-slate-400">Inter./pub.</span>
                    <p className="font-semibold">
                      {ch.window.avgEngPerPost !== null
                        ? formatExact(Math.round(ch.window.avgEngPerPost))
                        : '—'}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#635C72] dark:text-slate-400">Seg.</span>
                    <p className="font-semibold">{formatCompact(ch.window.followersEnd)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Searchable & Sortable Directory */}
      <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-bold text-[#292035] dark:text-white">
                Directorio de perfiles ({rows.length})
              </h2>
              {cellFilter && (
                <button
                  onClick={() => setCellFilter(null)}
                  className="rounded-lg bg-[#682C7C]/10 px-2.5 py-0.5 text-xs font-bold text-[#682C7C] dark:bg-purple-500/20 dark:text-purple-200"
                >
                  {BRAND_META[cellFilter.brand]?.short} · {PLATFORM_META[cellFilter.platform]?.label} ✕
                </button>
              )}
            </div>
            <p className="text-xs text-[#635C72] dark:text-slate-400">
              Clic en cualquier fila para abrir su ficha · fija hasta 4 perfiles para compararlos arriba
            </p>
            <ChartContextBadges
              analytics={analytics}
              extra={[
                cellFilter
                  ? `Celda: ${BRAND_META[cellFilter.brand]?.short || cellFilter.brand} · ${PLATFORM_META[cellFilter.platform]?.label}`
                  : null,
                query ? `Búsqueda: "${query}"` : null,
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs text-[#635C72] dark:text-slate-300">
              Umbral base pequeña:
              <select
                value={smallBaseThreshold}
                onChange={(e) => setSmallBaseThreshold(Number(e.target.value))}
                className="rounded-lg border border-[#E5E0EB] bg-[#F7F6FA] px-2 py-1 text-xs font-bold text-[#292035] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value={3}>&lt; 3 pub.</option>
                <option value={5}>&lt; 5 pub.</option>
                <option value={10}>&lt; 10 pub.</option>
              </select>
            </label>

            <button
              onClick={() => setShowOptionalCols((v) => !v)}
              className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] px-3 py-1.5 text-xs font-semibold text-[#292035] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {showOptionalCols ? 'Ocultar cuotas y pp' : 'Mostrar cuotas y pp'}
            </button>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar perfil, marca o red..."
                className="w-full rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] py-1.5 pl-9 pr-3 text-xs text-[#292035] outline-none focus:border-[#682C7C] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E5E0EB] text-[#635C72] dark:border-slate-800 dark:text-slate-400">
                <th className="py-3 pr-2 font-bold">Fijar</th>
                <th className="py-3 pr-3">
                  <button onClick={() => handleSort('name')} className="inline-flex items-center gap-1 font-bold">
                    Perfil <SortIcon col="name" />
                  </button>
                </th>
                <th className="px-2 py-3 font-bold">Marca</th>
                <th className="px-2 py-3 text-right">
                  <button onClick={() => handleSort('followers')} className="inline-flex items-center gap-1 font-bold">
                    Seguidores <SortIcon col="followers" />
                  </button>
                </th>
                <th className="px-2 py-3 text-right">
                  <button onClick={() => handleSort('posts')} className="inline-flex items-center gap-1 font-bold">
                    Pub. <SortIcon col="posts" />
                  </button>
                </th>
                <th className="px-2 py-3 text-right">
                  <button onClick={() => handleSort('engagement')} className="inline-flex items-center gap-1 font-bold">
                    Interacciones <SortIcon col="engagement" />
                  </button>
                </th>
                {showOptionalCols && (
                  <>
                    <th className="px-2 py-3 text-right">
                      <button onClick={() => handleSort('selShare')} className="inline-flex items-center gap-1 font-bold">
                        C. int. <SortIcon col="selShare" />
                      </button>
                    </th>
                    <th className="px-2 py-3 text-right">
                      <button onClick={() => handleSort('ecoShare')} className="inline-flex items-center gap-1 font-bold">
                        C. eco. <SortIcon col="ecoShare" />
                      </button>
                    </th>
                    <th className="px-2 py-3 text-right">
                      <button onClick={() => handleSort('pp')} className="inline-flex items-center gap-1 font-bold">
                        Dif. pp <SortIcon col="pp" />
                      </button>
                    </th>
                  </>
                )}
                <th className="px-2 py-3 text-right">
                  <button onClick={() => handleSort('avg')} className="inline-flex items-center gap-1 font-bold">
                    Por pub. <SortIcon col="avg" />
                  </button>
                </th>
                <th className="px-2 py-3 text-right">
                  <button onClick={() => handleSort('rate')} className="inline-flex items-center gap-1 font-bold">
                    Tasa* <SortIcon col="rate" />
                  </button>
                </th>
                <th className="py-3 pl-2 text-right font-bold">
                  <span className="inline-flex items-center gap-1">
                    <TrendingUp className="h-3 w-3" /> Ritmo
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E0EB]/70 dark:divide-slate-800">
              {rows.map((ch) => {
                const bm = BRAND_META[ch.brand] || {};
                const pinned = pinnedKeys.includes(ch.key);
                const smallBase = ch.window.posts > 0 && ch.window.posts < smallBaseThreshold;
                const noPosts = ch.window.posts === 0;
                return (
                  <tr
                    key={ch.key}
                    onClick={() => onInspectProfile(ch)}
                    className="cursor-pointer transition hover:bg-[#F7F6FA] dark:hover:bg-slate-800/40"
                  >
                    <td className="py-2.5 pr-2">
                      <button
                        onClick={(e) => togglePin(ch.key, e)}
                        title={pinned ? 'Quitar fijado' : 'Fijar para comparar'}
                        className={`rounded-md p-1 ${
                          pinned
                            ? 'bg-[#008991]/15 text-[#008991]'
                            : 'text-slate-400 hover:text-[#682C7C]'
                        }`}
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        <SocialIcon platform={ch.platform} className="h-4 w-4 shrink-0" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-bold text-[#292035] dark:text-white">
                              {ch.name}
                            </span>
                            {smallBase && (
                              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                                Base &lt;{smallBaseThreshold}
                              </span>
                            )}
                            {noPosts && (
                              <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-[#635C72] dark:bg-slate-800 dark:text-slate-400">
                                {ch.window.hasCoverage ? 'Sin pub.' : 'Sin datos'}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-2 py-2.5">
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#635C72] dark:text-slate-300">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: bm.color }} />
                        {bm.short}
                      </span>
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-[#292035] dark:text-slate-200">
                      {formatExact(ch.window.followersEnd)}
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-[#292035] dark:text-slate-200">
                      {formatExact(ch.window.posts)}
                    </td>
                    <td className="px-2 py-2.5 text-right font-bold tabular-nums text-[#682C7C] dark:text-teal-300">
                      {formatExact(ch.window.engagement)}
                    </td>
                    {showOptionalCols && (
                      <>
                        <td className="px-2 py-2.5 text-right tabular-nums text-[#635C72] dark:text-slate-300">
                          {formatSharePct(ch.window.selectionSharePct)}
                        </td>
                        <td className="px-2 py-2.5 text-right tabular-nums text-[#635C72] dark:text-slate-300">
                          {formatSharePct(ch.window.ecosystemSharePct)}
                        </td>
                        <td className="px-2 py-2.5 text-right font-semibold tabular-nums">
                          {formatSignedPp(ch.window.sharePpDiff)}
                        </td>
                      </>
                    )}
                    <td className="px-2 py-2.5 text-right tabular-nums text-[#292035] dark:text-slate-200">
                      {ch.window.avgEngPerPost !== null
                        ? formatExact(Math.round(ch.window.avgEngPerPost))
                        : '—'}
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-[#635C72] dark:text-slate-300">
                      {ch.window.engRate !== null ? formatSharePct(ch.window.engRate, 2) : '—'}
                    </td>
                    <td className="py-2.5 pl-2 text-right">
                      <div className="inline-flex justify-end">
                        <MiniSparkline data={ch.window.sparkline} color={bm.color || '#682C7C'} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-3 space-y-2 rounded-xl border border-[#E5E0EB] bg-[#F7F6FA]/70 p-3 text-[11px] text-[#635C72] dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300">
          <p>
            <strong>Leyenda de abreviaturas:</strong>{' '}
            <strong>Pub.</strong> = publicaciones registradas · <strong>Por pub.</strong> = promedio (interacciones ÷ publicaciones; mayor = más respuesta por post) ·{' '}
            <strong>C. int.</strong> = cuota interna sobre la selección actual · <strong>C. eco.</strong> = cuota sobre el ecosistema completo ·{' '}
            <strong>Dif. pp</strong> = cuota de interacciones menos cuota de publicaciones en puntos porcentuales (positivo = aporta más interacción que volumen) ·{' '}
            <strong>Tasa*</strong> = (interacciones/pub. ÷ seguidores al cierre) × 100 · <strong>—</strong> = sin publicaciones o denominador cero.
          </p>
        </div>
      </div>
    </div>
  );
}
