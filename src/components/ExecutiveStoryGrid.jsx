import React, { useMemo } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { BRAND_META, formatCompact, formatDateShort, formatExact } from '../utils/formatters';
import BrandBadge from './BrandBadge';

function computeMedian(values) {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 !== 0 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export default function ExecutiveStoryGrid({
  analytics,
  snapshot,
  selectedBrand = 'ALL',
  selectedPlatform = 'ALL',
  dark,
  onSelectBrand,
}) {
  const { kpis, brandStats = [], filteredPosts = [], endDate } = analytics;

  // Card 1: Donut + Exact Share Table
  const donutSlices = useMemo(
    () =>
      brandStats
        .filter((b) => b.engagement > 0)
        .map((b) => ({
          name: b.name,
          short: b.short,
          value: b.engagement,
          sharePct: b.sharePct,
          color: b.color,
        })),
    [brandStats]
  );

  // Card 2: Posts% vs Engagement% + Percentage Point (pp) Spread
  const efficiencySpread = useMemo(() => {
    const active = brandStats.map((b) => {
      const postsPct = kpis.totalPosts > 0 ? (b.posts / kpis.totalPosts) * 100 : 0;
      const engPct = b.sharePct || 0;
      return {
        name: b.name,
        short: b.short,
        color: b.color,
        postsPct,
        engPct,
        diffPp: engPct - postsPct,
        isGroup: false,
      };
    });

    const topFour = active.slice(0, 4);
    const rest = active.slice(4);
    if (rest.length > 0) {
      const restPosts = rest.reduce((s, r) => s + r.postsPct, 0);
      const restEng = rest.reduce((s, r) => s + r.engPct, 0);
      topFour.push({
        name: 'OTHER_GROUP',
        short: `Otras ${rest.length} marcas`,
        color: '#94a3b8',
        postsPct: restPosts,
        engPct: restEng,
        diffPp: restEng - restPosts,
        isGroup: true,
      });
    }

    const maxPct = Math.max(...topFour.flatMap((r) => [r.postsPct, r.engPct]), 1);
    const top2Posts = (topFour[0]?.postsPct || 0) + (topFour[1]?.postsPct || 0);
    const top2Eng = (topFour[0]?.engPct || 0) + (topFour[1]?.engPct || 0);
    return { rows: topFour, maxPct, top2Posts, top2Eng };
  }, [brandStats, kpis.totalPosts]);

  // Card 3: Weekly Attribution Waterfall (Last 7d vs Prior 7d ending at analytics.endDate)
  const waterfall = useMemo(() => {
    const profiles = (snapshot?.profiles || []).filter((p) => {
      if (selectedBrand !== 'ALL' && p.brand !== selectedBrand) return false;
      if (selectedPlatform !== 'ALL' && p.platform !== selectedPlatform) return false;
      return true;
    });
    const dates = (profiles[0]?.daily || [])
      .map((d) => d.date)
      .filter((d) => !endDate || d <= endDate);

    if (dates.length < 14) return null;

    const w2Dates = dates.slice(-7);
    const w1Dates = dates.slice(-14, -7);
    const w1Set = new Set(w1Dates);
    const w2Set = new Set(w2Dates);

    const byBrand = new Map();
    let baseTotal = 0;
    let endTotal = 0;

    for (const p of profiles) {
      if (!byBrand.has(p.brand)) byBrand.set(p.brand, { w1: 0, w2: 0 });
      const bAcc = byBrand.get(p.brand);
      for (const r of p.daily) {
        if (w1Set.has(r.date)) {
          const v = r.engagement || 0;
          bAcc.w1 += v;
          baseTotal += v;
        } else if (w2Set.has(r.date)) {
          const v = r.engagement || 0;
          bAcc.w2 += v;
          endTotal += v;
        }
      }
    }

    const deltas = Array.from(byBrand.entries())
      .map(([brand, { w1, w2 }]) => ({
        brand,
        short: BRAND_META[brand]?.short || brand,
        w1,
        w2,
        delta: w2 - w1,
      }))
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

    const topDrivers = deltas.slice(0, 2);
    const restDelta = deltas.slice(2).reduce((s, d) => s + d.delta, 0);
    const restCount = Math.max(0, deltas.length - 2);

    const bars = [];
    let running = baseTotal;

    bars.push({
      id: 'base',
      label: `${formatDateShort(w1Dates[0])}–${formatDateShort(w1Dates[w1Dates.length - 1])}`,
      sub: 'Base',
      start: 0,
      end: baseTotal,
      value: baseTotal,
      kind: 'total',
    });

    for (const drv of topDrivers) {
      const next = running + drv.delta;
      bars.push({
        id: drv.brand,
        label: drv.short.split(' ')[0],
        sub: drv.short.split(' ').slice(1).join(' ') || 'Marca',
        start: Math.min(running, next),
        end: Math.max(running, next),
        value: drv.delta,
        kind: drv.delta >= 0 ? 'pos' : 'neg',
      });
      running = next;
    }

    if (restCount > 0) {
      const next = running + restDelta;
      bars.push({
        id: 'rest',
        label: 'Otras',
        sub: `${restCount} marcas`,
        start: Math.min(running, next),
        end: Math.max(running, next),
        value: restDelta,
        kind: restDelta >= 0 ? 'pos' : 'neg',
      });
      running = next;
    }

    bars.push({
      id: 'total',
      label: `${formatDateShort(w2Dates[0])}–${formatDateShort(w2Dates[w2Dates.length - 1])}`,
      sub: 'Total',
      start: 0,
      end: endTotal,
      value: endTotal,
      kind: 'total',
    });

    const maxY = Math.max(...bars.map((b) => b.end), 1) * 1.16;
    const changePct = baseTotal > 0 ? ((endTotal - baseTotal) / baseTotal) * 100 : 0;
    const lead = topDrivers[0];
    const leadW1Share = baseTotal > 0 && lead ? (lead.w1 / baseTotal) * 100 : 0;
    const leadW2Share = endTotal > 0 && lead ? (lead.w2 / endTotal) * 100 : 0;

    return {
      bars,
      maxY,
      baseTotal,
      endTotal,
      changePct,
      w1Range: `${formatDateShort(w1Dates[0])} al ${formatDateShort(w1Dates[w1Dates.length - 1])}`,
      w2Range: `${formatDateShort(w2Dates[0])} al ${formatDateShort(w2Dates[w2Dates.length - 1])}`,
      lead,
      leadW1Share,
      leadW2Share,
    };
  }, [snapshot, selectedBrand, selectedPlatform, endDate]);

  // Card 4: Cleveland Dot Plot / Dumbbell (Median vs Mean per Topic)
  const topicDumbbell = useMemo(() => {
    const map = new Map();
    for (const p of filteredPosts) {
      const topic = p.narrative || 'Otros temas';
      if (!map.has(topic)) map.set(topic, []);
      map.get(topic).push(p.engagement || 0);
    }

    const rows = Array.from(map.entries())
      .map(([topic, vals]) => {
        const sortedDesc = [...vals].sort((a, b) => b - a);
        const total = vals.reduce((s, v) => s + v, 0);
        const mean = vals.length > 0 ? total / vals.length : 0;
        const median = computeMedian(vals);
        const top3Share =
          total > 0 ? (sortedDesc.slice(0, 3).reduce((s, v) => s + v, 0) / total) * 100 : 0;
        const skewRatio = median > 0 ? mean / median : 1;
        return {
          topic,
          count: vals.length,
          median,
          mean,
          top3Share,
          skewRatio,
        };
      })
      .sort((a, b) => b.median - a.median)
      .slice(0, 7);

    const maxScale = Math.max(...rows.flatMap((r) => [r.median, r.mean]), 1) * 1.08;
    const mostSkewed = [...rows]
      .filter((r) => r.count >= 3)
      .sort((a, b) => b.skewRatio - a.skewRatio)[0];

    const samplePct = kpis.totalPosts > 0 ? (filteredPosts.length / kpis.totalPosts) * 100 : 0;
    return { rows, maxScale, mostSkewed, samplePct };
  }, [filteredPosts, kpis.totalPosts]);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Resumen ejecutivo · Las 4 preguntas clave
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Atribución de interacciones, brecha de eficiencia, cascada semanal y respuesta típica por tema
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* 1. ¿Quién genera las interacciones? */}
        <div className="rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80 lg:col-span-6">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            ¿Quién genera las interacciones?
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Cuota por marca sobre el total de los perfiles filtrados
          </p>

          <div className="mt-4 grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
            {/* Donut with centered Grand Total */}
            <div className="flex flex-col items-center sm:col-span-5">
              <div className="relative h-[180px] w-[180px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutSlices}
                      dataKey="value"
                      nameKey="short"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={82}
                      paddingAngle={1.5}
                      stroke={dark ? '#0f172a' : '#ffffff'}
                      strokeWidth={1.5}
                      onClick={(entry) => entry?.name && onSelectBrand && onSelectBrand(entry.name)}
                      className="cursor-pointer"
                    >
                      {donutSlices.map((s) => (
                        <Cell key={s.name} fill={s.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v, name) => [`${formatExact(v)} inter.`, name]} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-display text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                    {formatExact(kpis.totalEngagement)}
                  </span>
                  <span className="text-[11px] font-medium text-slate-400">interacciones</span>
                </div>
              </div>
              <p className="mt-1 text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
                {formatExact(kpis.totalPosts)} publicaciones
              </p>
            </div>

            {/* Exact Table */}
            <div className="sm:col-span-7">
              <div className="grid grid-cols-12 border-b border-slate-100 pb-1.5 text-[11px] font-semibold text-slate-400 dark:border-slate-800">
                <span className="col-span-6">Marca</span>
                <span className="col-span-3 text-right">Inter.</span>
                <span className="col-span-3 text-right">Cuota</span>
              </div>
              <div className="mt-1 space-y-1.5">
                {brandStats.map((b) => {
                  const pctLabel =
                    b.engagement === 0
                      ? '0%'
                      : b.sharePct < 0.1
                        ? '<0,1%'
                        : `${b.sharePct.toFixed(1).replace('.', ',')}%`;
                  return (
                    <button
                      key={b.name}
                      onClick={() => onSelectBrand && onSelectBrand(b.name)}
                      className="grid w-full grid-cols-12 items-center rounded-md px-1 py-0.5 text-left text-xs transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <span className="col-span-6 flex min-w-0 items-center gap-1.5">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: b.engagement > 0 ? b.color : '#cbd5e1' }}
                        />
                        <BrandBadge brand={b.name} avatarUrl={b.avatarUrl} size="xs" />
                        <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                          {b.short}
                        </span>
                      </span>
                      <span className="col-span-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                        {formatExact(b.engagement)}
                      </span>
                      <span className="col-span-3 text-right font-bold tabular-nums text-slate-900 dark:text-white">
                        {pctLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* 2. ¿Quién publica más y quién recibe más respuesta? */}
        <div className="flex flex-col justify-between rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80 lg:col-span-6">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              ¿Quién publica más y quién recibe más respuesta?
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Porcentaje de publicaciones vs. interacciones en el mismo periodo (diferencia en pp)
            </p>

            <div className="mt-3 flex items-center justify-between text-[11px] font-semibold text-slate-400">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-500" />
                  Publicaciones
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                  <span className="h-2 w-2 rounded-full bg-[#662B81] dark:bg-[#00C2D6]" />
                  Interacciones
                </span>
              </div>
              <span>Diferencia</span>
            </div>

            <div className="mt-3 space-y-3">
              {efficiencySpread.rows.map((r) => (
                <div key={r.name} className="grid grid-cols-12 items-center gap-2 text-xs">
                  <span className="col-span-4 truncate font-semibold text-slate-800 dark:text-slate-200">
                    {r.short}
                  </span>
                  <div className="col-span-4 space-y-1">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-slate-400/55 dark:bg-slate-500/70"
                        style={{ width: `${Math.max((r.postsPct / efficiencySpread.maxPct) * 100, r.postsPct > 0 ? 3 : 0)}%` }}
                      />
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-[#662B81] dark:bg-[#00C2D6]"
                        style={{ width: `${Math.max((r.engPct / efficiencySpread.maxPct) * 100, r.engPct > 0 ? 3 : 0)}%` }}
                      />
                    </div>
                  </div>
                  <div className="col-span-2 text-right text-[11px] leading-tight tabular-nums text-slate-500 dark:text-slate-400">
                    <div>{r.postsPct.toFixed(1).replace('.', ',')}%</div>
                    <div className="font-semibold text-slate-800 dark:text-slate-200">
                      {r.engPct.toFixed(1).replace('.', ',')}%
                    </div>
                  </div>
                  <div
                    className={`col-span-2 text-right text-xs font-bold tabular-nums ${
                      r.diffPp > 0
                        ? 'text-teal-600 dark:text-teal-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {r.diffPp >= 0 ? `+${r.diffPp.toFixed(1)}` : r.diffPp.toFixed(1)} pp
                  </div>
                </div>
              ))}
            </div>
          </div>

          {efficiencySpread.rows.length >= 2 && (
            <div className="mt-4 rounded-xl bg-purple-50/75 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700 dark:bg-purple-950/30 dark:text-slate-200">
              <strong>
                {efficiencySpread.rows[0].short} y {efficiencySpread.rows[1].short}
              </strong>{' '}
              suman el <strong>{efficiencySpread.top2Posts.toFixed(1).replace('.', ',')}%</strong> de las publicaciones y el{' '}
              <strong>{efficiencySpread.top2Eng.toFixed(1).replace('.', ',')}%</strong> de las interacciones.
            </div>
          )}
        </div>

        {/* 3. ¿Qué explica el aumento semanal? (Waterfall Chart) */}
        <div className="flex flex-col justify-between rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80 lg:col-span-6">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              ¿Qué explica la variación semanal? (Cascada)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {waterfall
                ? `Interacciones del ${waterfall.w2Range} frente al ${waterfall.w1Range}`
                : 'Se requieren al menos 14 días de datos para construir la cascada semanal'}
            </p>

            {waterfall && (
              <div className="mt-3">
                <svg viewBox="0 0 460 205" className="h-[205px] w-full">
                  {[0, 0.33, 0.66, 1].map((t) => {
                    const y = 160 - t * 130;
                    const val = Math.round(t * waterfall.maxY);
                    return (
                      <g key={t}>
                        <line
                          x1={46}
                          y1={y}
                          x2={446}
                          y2={y}
                          stroke={dark ? 'rgba(148,163,184,0.12)' : 'rgba(148,163,184,0.2)'}
                          strokeDasharray={t === 0 ? undefined : '2 2'}
                        />
                        <text x={40} y={y + 3} textAnchor="end" fontSize={9.5} fill={dark ? '#64748b' : '#94a3b8'}>
                          {val === 0 ? '0' : formatCompact(val)}
                        </text>
                      </g>
                    );
                  })}

                  {waterfall.bars.map((b, idx) => {
                    const colW = 54;
                    const gap = 22;
                    const x = 62 + idx * (colW + gap);
                    const yTop = 160 - (b.end / waterfall.maxY) * 130;
                    const yBot = 160 - (b.start / waterfall.maxY) * 130;
                    const h = Math.max(yBot - yTop, 3);
                    const fill =
                      b.kind === 'total'
                        ? '#662B81'
                        : b.kind === 'pos'
                          ? '#0092A4'
                          : '#e11d48';
                    const valStr =
                      b.kind === 'total'
                        ? formatExact(b.value)
                        : `${b.value >= 0 ? '+' : '−'}${formatExact(Math.abs(b.value))}`;

                    const nextBar = waterfall.bars[idx + 1];
                    const connY =
                      b.kind === 'total' ? yTop : b.value >= 0 ? yTop : yBot;

                    return (
                      <g key={b.id}>
                        {nextBar && (
                          <line
                            x1={x + colW}
                            y1={connY}
                            x2={x + colW + gap}
                            y2={connY}
                            stroke={dark ? '#475569' : '#cbd5e1'}
                            strokeDasharray="3 3"
                          />
                        )}
                        <rect x={x} y={yTop} width={colW} height={h} rx={3} fill={fill} />
                        <text
                          x={x + colW / 2}
                          y={Math.max(yTop - 6, 12)}
                          textAnchor="middle"
                          fontSize={10.5}
                          fontWeight={700}
                          fill={b.kind === 'total' ? (dark ? '#e2e8f0' : '#0f172a') : fill}
                        >
                          {valStr}
                        </text>
                        <text
                          x={x + colW / 2}
                          y={178}
                          textAnchor="middle"
                          fontSize={10}
                          fontWeight={700}
                          fill={dark ? '#e2e8f0' : '#334155'}
                        >
                          {b.label}
                        </text>
                        <text
                          x={x + colW / 2}
                          y={191}
                          textAnchor="middle"
                          fontSize={9}
                          fill={dark ? '#64748b' : '#94a3b8'}
                        >
                          {b.sub}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}
          </div>

          {waterfall && (
            <div className="mt-2 flex items-center gap-3 rounded-xl bg-teal-50/75 px-3.5 py-2.5 text-xs dark:bg-teal-950/30">
              <span
                className={`font-display text-base font-extrabold tabular-nums ${
                  waterfall.changePct >= 0
                    ? 'text-teal-700 dark:text-teal-300'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {waterfall.changePct >= 0 ? `+${waterfall.changePct.toFixed(1)}%` : `${waterfall.changePct.toFixed(1)}%`}
              </span>
              <p className="leading-snug text-slate-700 dark:text-slate-200">
                {waterfall.lead
                  ? `Principal motor: ${waterfall.lead.short} (${waterfall.lead.delta >= 0 ? '+' : ''}${formatExact(waterfall.lead.delta)}). Su cuota semanal pasó de ${waterfall.leadW1Share.toFixed(1)}% a ${waterfall.leadW2Share.toFixed(1)}%.`
                  : 'Variación semanal consolidada en los perfiles seleccionados.'}
              </p>
            </div>
          )}
        </div>

        {/* 4. ¿Qué respuesta suele recibir cada tema? (Dumbbell Median vs Mean) */}
        <div className="flex flex-col justify-between rounded-2xl bg-white p-5 shadow-sm shadow-slate-200/60 ring-1 ring-slate-200/60 dark:bg-slate-900/90 dark:shadow-none dark:ring-slate-800/80 lg:col-span-6">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              ¿Qué respuesta suele recibir cada tema?
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Interacciones por publicación en la muestra de {filteredPosts.length} destacadas ({topicDumbbell.samplePct.toFixed(1)}% del total)
            </p>

            <div className="mt-3 grid grid-cols-12 items-center border-b border-slate-100 pb-1.5 text-[11px] font-semibold text-slate-400 dark:border-slate-800">
              <span className="col-span-4">Tema</span>
              <span className="col-span-1 text-right">Pzs</span>
              <div className="col-span-4 flex items-center justify-center gap-3">
                <span className="inline-flex items-center gap-1 text-[#662B81] dark:text-purple-300">
                  <span className="h-2 w-2 rounded-full bg-[#662B81] dark:bg-purple-400" />
                  Mediana
                </span>
                <span className="inline-flex items-center gap-1 text-[#0092A4] dark:text-[#00C2D6]">
                  <span className="h-2 w-2 rounded-full bg-[#0092A4] dark:bg-[#00C2D6]" />
                  Prom.
                </span>
              </div>
              <span className="col-span-3 text-right">Med / Prom</span>
            </div>

            <div className="mt-2 space-y-2.5">
              {topicDumbbell.rows.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">Sin temas clasificados en este filtro.</p>
              ) : (
                topicDumbbell.rows.map((r) => {
                  const pMed = Math.min((r.median / topicDumbbell.maxScale) * 100, 96);
                  const pMean = Math.min((r.mean / topicDumbbell.maxScale) * 100, 96);
                  const left = Math.min(pMed, pMean);
                  const width = Math.abs(pMean - pMed);
                  return (
                    <div key={r.topic} className="grid grid-cols-12 items-center gap-2 text-xs">
                      <span className="col-span-4 truncate font-medium text-slate-700 dark:text-slate-200" title={r.topic}>
                        {r.topic}
                      </span>
                      <span className="col-span-1 text-right tabular-nums text-slate-400">
                        {r.count}
                      </span>
                      <div className="relative col-span-4 h-4">
                        <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-slate-200/70 dark:bg-slate-800" />
                        <div
                          className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-slate-400/70"
                          style={{ left: `${left}%`, width: `${Math.max(width, 1)}%` }}
                        />
                        <span
                          title={`Mediana: ${formatExact(Math.round(r.median))}`}
                          className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#662B81] ring-2 ring-white dark:bg-purple-400 dark:ring-slate-900"
                          style={{ left: `${pMed}%` }}
                        />
                        <span
                          title={`Promedio: ${formatExact(Math.round(r.mean))}`}
                          className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0092A4] ring-2 ring-white dark:bg-[#00C2D6] dark:ring-slate-900"
                          style={{ left: `${pMean}%` }}
                        />
                      </div>
                      <span className="col-span-3 text-right text-[11px] tabular-nums">
                        <strong className="text-slate-900 dark:text-white">{formatExact(Math.round(r.median))}</strong>
                        <span className="text-slate-400"> / </span>
                        <span className="font-semibold text-[#0092A4] dark:text-[#00C2D6]">
                          {formatExact(Math.round(r.mean))}
                        </span>
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {topicDumbbell.mostSkewed && (
            <div className="mt-4 rounded-xl bg-purple-50/75 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700 dark:bg-purple-950/30 dark:text-slate-200">
              En <strong>{topicDumbbell.mostSkewed.topic}</strong>, las 3 primeras piezas reúnen el{' '}
              <strong>{topicDumbbell.mostSkewed.top3Share.toFixed(1).replace('.', ',')}%</strong> de las interacciones. El resultado de una publicación típica se entiende mejor con la <strong>mediana</strong>.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
