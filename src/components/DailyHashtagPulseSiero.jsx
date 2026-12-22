import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Hash } from 'lucide-react';
import { formatDateFull, formatDateShort, formatExact } from '../utils/formatters';

const STOP_TAGS = new Set([
  'fyp', 'fypシ', 'fpyシ', 'fypage', 'fypp', 'fyppp', 'fypppp', 'fyppppppppppppppppppppppp',
  'foryou', 'foryoupage', 'viral', 'videoviral', 'video', 'epic', 'tiktok', 'parati', 'live', 'reels',
]);

const TAG_COLORS = ['#682C7C', '#008991', '#D97706', '#E11D48', '#2563EB'];

export default function DailyHashtagPulseSiero({ filteredPosts = [], dailySeries = [], dark }) {
  const [metric, setMetric] = useState('engagement'); // 'engagement' | 'posts'

  const { topTags, chartData, activeDefault } = useMemo(() => {
    const tagStats = new Map();
    const dates = dailySeries.map((d) => d.date);

    for (const p of filteredPosts) {
      if (!p.date) continue;
      const found = new Set();
      for (const h of p.hashtags || []) {
        const clean = String(h).replace(/^#/, '').trim().toLowerCase();
        if (clean.length >= 3 && !STOP_TAGS.has(clean) && !/^fyp/i.test(clean)) found.add(clean);
      }
      const captionMatches = (p.caption || '').match(/#[\p{L}\p{N}_]+/gu) || [];
      for (const m of captionMatches) {
        const clean = m.slice(1).toLowerCase();
        if (clean.length >= 3 && !STOP_TAGS.has(clean) && !/^fyp/i.test(clean)) found.add(clean);
      }

      for (const tag of found) {
        if (!tagStats.has(tag)) {
          tagStats.set(tag, { tag, posts: 0, engagement: 0, byDate: new Map() });
        }
        const entry = tagStats.get(tag);
        entry.posts += 1;
        entry.engagement += p.engagement || 0;
        const dayObj = entry.byDate.get(p.date) || { posts: 0, engagement: 0 };
        dayObj.posts += 1;
        dayObj.engagement += p.engagement || 0;
        entry.byDate.set(p.date, dayObj);
      }
    }

    const sorted = Array.from(tagStats.values())
      .filter((t) => t.posts >= 2)
      .sort((a, b) => b.engagement - a.engagement || b.posts - a.posts)
      .slice(0, 5)
      .map((t, idx) => {
        let peakDate = '';
        let peakVal = -1;
        for (const [dt, v] of t.byDate.entries()) {
          const score = metric === 'engagement' ? v.engagement : v.posts;
          if (score > peakVal) {
            peakVal = score;
            peakDate = dt;
          }
        }
        return {
          ...t,
          label: `#${t.tag}`,
          color: TAG_COLORS[idx % TAG_COLORS.length],
          peakDate,
          peakVal,
        };
      });

    const rows = dates.map((dt) => {
      const row = { date: dt, shortDate: formatDateShort(dt) };
      for (const t of sorted) {
        const v = t.byDate.get(dt) || { posts: 0, engagement: 0 };
        row[t.tag] = metric === 'engagement' ? v.engagement : v.posts;
        row[`${t.tag}_posts`] = v.posts;
        row[`${t.tag}_eng`] = v.engagement;
      }
      return row;
    });

    return {
      topTags: sorted,
      chartData: rows,
      activeDefault: sorted.map((t) => t.tag),
    };
  }, [filteredPosts, dailySeries, metric]);

  const [selectedTags, setSelectedTags] = useState(null);
  const activeTags = selectedTags && selectedTags.length
    ? topTags.filter((t) => selectedTags.includes(t.tag))
    : topTags;

  if (!topTags.length || !chartData.length) return null;

  const toggleTag = (tag) => {
    const curr = selectedTags && selectedTags.length ? selectedTags : activeDefault;
    if (curr.includes(tag)) {
      if (curr.length === 1) setSelectedTags(null);
      else setSelectedTags(curr.filter((x) => x !== tag));
    } else {
      setSelectedTags([...curr, tag]);
    }
  };

  return (
    <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/90">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#008991]/12 text-[#008991]">
            <Hash className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-[#292035] dark:text-white sm:text-base">
              Pulso Diario de Hashtags Activos — Picos en Muestra Destacada
            </h3>
            <p className="text-xs text-[#635C72] dark:text-slate-400">
              Evolución diaria de las etiquetas editoriales con mayor respuesta en el periodo seleccionado (excluye tags genéricos como #fyp/#viral).
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-full bg-[#F7F6FA] p-1 ring-1 ring-[#E5E0EB] dark:bg-slate-800 dark:ring-slate-700">
          <button
            type="button"
            onClick={() => setMetric('engagement')}
            className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
              metric === 'engagement'
                ? 'bg-[#682C7C] text-white'
                : 'text-[#635C72] dark:text-slate-300'
            }`}
          >
            Interacciones
          </button>
          <button
            type="button"
            onClick={() => setMetric('posts')}
            className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
              metric === 'posts'
                ? 'bg-[#008991] text-white'
                : 'text-[#635C72] dark:text-slate-300'
            }`}
          >
            Publicaciones
          </button>
        </div>
      </div>

      {/* Interactive Tag Filter Pills */}
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {topTags.map((t) => {
          const isOn = activeTags.some((a) => a.tag === t.tag);
          return (
            <button
              key={t.tag}
              type="button"
              onClick={() => toggleTag(t.tag)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                isOn
                  ? 'text-white shadow-xs'
                  : 'bg-[#F7F6FA] text-[#635C72] ring-1 ring-[#E5E0EB] dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700'
              }`}
              style={isOn ? { backgroundColor: t.color } : undefined}
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: isOn ? '#FFFFFF' : t.color }} />
              {t.label}
              <span className="opacity-80">
                ({metric === 'engagement' ? formatExact(t.engagement) : `${t.posts} posts`})
              </span>
            </button>
          );
        })}
        {selectedTags && (
          <button
            type="button"
            onClick={() => setSelectedTags(null)}
            className="rounded-full px-2.5 py-1 text-[10px] font-bold text-[#008991] hover:underline"
          >
            Ver todos
          </button>
        )}
      </div>

      <div className="h-[250px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 12, right: 14, left: 0, bottom: 4 }}>
            <defs>
              {topTags.map((t) => (
                <linearGradient key={`sg-${t.tag}`} id={`sg-${t.tag}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={t.color} stopOpacity={0.34} />
                  <stop offset="95%" stopColor={t.color} stopOpacity={0.02} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={dark ? 'rgba(148,163,184,0.12)' : '#E5E0EB'} />
            <XAxis
              dataKey="shortDate"
              tick={{ fontSize: 10, fill: dark ? '#94a3b8' : '#635C72' }}
              interval="preserveStartEnd"
            />
            <YAxis tick={{ fontSize: 10.5, fill: dark ? '#94a3b8' : '#635C72' }} />
            <Tooltip
              cursor={{ stroke: '#682C7C', strokeWidth: 1.5, strokeDasharray: '4 3' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const row = payload[0]?.payload;
                return (
                  <div className="min-w-[215px] rounded-2xl border border-white/15 bg-[#1C1229]/95 p-3 text-xs text-white shadow-2xl backdrop-blur-md">
                    <div className="mb-1.5 border-b border-white/15 pb-1 font-extrabold text-cyan-200">
                      {formatDateFull(row?.date)}
                    </div>
                    <div className="space-y-1">
                      {activeTags.map((t) => (
                        <div key={t.tag} className="flex items-center justify-between gap-3 tabular-nums">
                          <span className="flex items-center gap-1.5 font-bold">
                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: t.color }} />
                            {t.label}
                          </span>
                          <span>
                            <strong>{formatExact(row?.[`${t.tag}_eng`] || 0)}</strong> int. ·{' '}
                            <span className="text-purple-200">{row?.[`${t.tag}_posts`] || 0}p</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              }}
            />
            {activeTags.map((t) => (
              <Area
                key={t.tag}
                type="monotone"
                dataKey={t.tag}
                name={t.label}
                stroke={t.color}
                strokeWidth={2.3}
                fill={`url(#sg-${t.tag})`}
                activeDot={{ r: 5, stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            ))}
            {activeTags.map(
              (t) =>
                t.peakDate &&
                t.peakVal > 0 && (
                  <ReferenceDot
                    key={`pk-${t.tag}`}
                    x={formatDateShort(t.peakDate)}
                    y={t.peakVal}
                    r={5.5}
                    fill={t.color}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  />
                )
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
