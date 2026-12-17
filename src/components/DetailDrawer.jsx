import React, { useEffect } from 'react';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Calendar,
  ExternalLink,
  Eye,
  Heart,
  Info,
  MessageCircle,
  Share2,
  X,
} from 'lucide-react';
import {
  BRAND_META,
  formatCompact,
  formatDateFull,
  formatDateShort,
  formatExact,
  formatPct,
  formatSharePct,
  FORMAT_LABELS,
  PLATFORM_META,
} from '../utils/formatters';
import { SocialIcon } from './SocialIcons';

export default function DetailDrawer({
  inspectedDay,
  inspectedProfile,
  analytics,
  snapshot,
  dark,
  onClose,
}) {
  const open = Boolean(inspectedDay || inspectedProfile);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#292035]/45 backdrop-blur-xs">
      <div className="absolute inset-0" onClick={onClose} />
      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col bg-white shadow-2xl dark:bg-slate-950 dark:ring-1 dark:ring-slate-800">
        {inspectedDay && (
          <DayDrawerContent
            date={inspectedDay}
            analytics={analytics}
            onClose={onClose}
          />
        )}
        {inspectedProfile && (
          <ProfileDrawerContent
            profile={inspectedProfile}
            analytics={analytics}
            dark={dark}
            onClose={onClose}
          />
        )}
      </aside>
    </div>
  );
}

function DayDrawerContent({ date, analytics, onClose }) {
  const dayRow = analytics.dailySeries.find((d) => d.date === date);
  const postsPublishedOnDay = analytics.filteredPosts.filter((p) => p.date === date);

  // Channels with recorded daily activity on that civil date
  const activeChannelsOnDay = analytics.channelRows
    .map((ch) => {
      const r = ch.window.daily.find((d) => d.date === date);
      return r && (r.engagement > 0 || r.posts > 0) ? { ch, row: r } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.row.engagement - a.row.engagement);

  return (
    <>
      <div className="flex items-center justify-between border-b border-[#E5E0EB] px-6 py-4 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#682C7C] dark:text-teal-300">
            <Calendar className="h-3.5 w-3.5" />
            Detalle del día · America/Guatemala
          </div>
          <h3 className="font-display mt-0.5 text-lg font-bold text-[#292035] dark:text-white">
            {formatDateFull(date)}
          </h3>
        </div>
        <button
          onClick={onClose}
          aria-label="Cerrar detalle"
          className="rounded-xl p-2 text-[#635C72] hover:bg-[#F7F6FA] dark:text-slate-400 dark:hover:bg-slate-800"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto p-6">
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-[#F7F6FA] p-3 dark:bg-slate-900">
            <p className="text-[11px] text-[#635C72] dark:text-slate-400">Actividad registrada</p>
            <p className="font-display text-lg font-bold tabular-nums text-[#682C7C] dark:text-teal-300">
              {formatExact(dayRow?.engagement || 0)}
            </p>
          </div>
          <div className="rounded-xl bg-[#F7F6FA] p-3 dark:bg-slate-900">
            <p className="text-[11px] text-[#635C72] dark:text-slate-400">Publicaciones</p>
            <p className="font-display text-lg font-bold tabular-nums text-[#292035] dark:text-white">
              {formatExact(dayRow?.posts || 0)}
            </p>
          </div>
          <div className="rounded-xl bg-[#F7F6FA] p-3 dark:bg-slate-900">
            <p className="text-[11px] text-[#635C72] dark:text-slate-400">Reprod. video</p>
            <p className="font-display text-lg font-bold tabular-nums text-[#008991] dark:text-teal-300">
              {dayRow?.video_views > 0 ? formatCompact(dayRow.video_views) : '—'}
            </p>
          </div>
        </div>

        {/* Explanatory note separating daily recorded activity vs lifetime post totals */}
        <div className="flex items-start gap-2 rounded-xl border border-[#E5E0EB] bg-[#F7F6FA]/70 p-3 text-[11px] leading-relaxed text-[#635C72] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#008991]" />
          <span>
            <strong>Actividad registrada</strong> refleja el corte diario agregado por cuenta.{' '}
            <strong>Piezas publicadas</strong> agrupa contenidos cuya hora de publicación en Guatemala (UTC−6) cae en esta fecha y muestra su interacción acumulada hasta el cierre.
          </span>
        </div>

        {/* Section 1: Actividad registrada */}
        <div>
          <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#635C72] dark:text-slate-400">
            Actividad registrada por perfil ({activeChannelsOnDay.length})
          </h4>
          {activeChannelsOnDay.length === 0 ? (
            <p className="text-xs text-[#635C72] dark:text-slate-400">
              Sin actividad registrada en los perfiles filtrados.
            </p>
          ) : (
            <div className="space-y-2">
              {activeChannelsOnDay.slice(0, 12).map(({ ch, row }) => {
                const bm = BRAND_META[ch.brand] || {};
                return (
                  <div
                    key={ch.key}
                    className="flex items-center justify-between rounded-xl border border-[#E5E0EB] bg-[#F7F6FA]/60 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: bm.color || '#64748b' }}
                      />
                      <SocialIcon platform={ch.platform} className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate font-semibold text-[#292035] dark:text-slate-200">
                        {ch.name}
                      </span>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <span className="font-bold text-[#292035] dark:text-white">
                        {formatExact(row.engagement)}
                      </span>
                      <span className="ml-2 text-[#635C72] dark:text-slate-400">
                        {row.posts} pub.
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Section 2: Piezas publicadas */}
        <div>
          <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#635C72] dark:text-slate-400">
            Piezas publicadas ese día en la muestra ({postsPublishedOnDay.length})
          </h4>
          {postsPublishedOnDay.length === 0 ? (
            <p className="rounded-xl bg-[#F7F6FA] p-4 text-xs text-[#635C72] dark:bg-slate-900 dark:text-slate-400">
              No hay piezas publicadas esta fecha dentro de la muestra de destacadas.
            </p>
          ) : (
            <div className="space-y-3">
              {postsPublishedOnDay.map((post) => (
                <div
                  key={post.uid}
                  className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA]/70 p-3.5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <SocialIcon platform={post.platform} className="h-3.5 w-3.5 shrink-0" />
                      <span className="text-xs font-bold text-[#292035] dark:text-white">
                        {post.profile_name}
                      </span>
                    </div>
                    <span className="text-xs font-bold tabular-nums text-[#682C7C] dark:text-teal-300">
                      {formatExact(post.engagement)} inter. acum.
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#635C72] dark:text-slate-300">
                    {post.caption || 'Sin texto descriptivo'}
                  </p>
                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#635C72] dark:text-slate-400">
                    <div className="flex items-center gap-3 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Heart className="h-3 w-3 text-rose-500" /> {formatCompact(post.likes)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageCircle className="h-3 w-3 text-sky-500" /> {formatCompact(post.comments)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Share2 className="h-3 w-3 text-teal-600" /> {formatCompact(post.shares)}
                      </span>
                    </div>
                    {post.permalink && (
                      <a
                        href={post.permalink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-[#682C7C] hover:underline dark:text-teal-300"
                      >
                        Abrir <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function ProfileDrawerContent({ profile, analytics, dark, onClose }) {
  const pm = PLATFORM_META[profile.platform] || {};
  const bm = BRAND_META[profile.brand] || {};

  // Strictly inherit active date window + scope from analytics.filteredPosts!
  const profilePosts = analytics.filteredPosts.filter(
    (p) => p.profile_key === profile.key
  );

  // Compute formats strictly from active window sample (or full summary when full coverage)
  const windowFormats = (() => {
    if (analytics.formatSourceIsFull && profile.posts_summary?.by_type?.length) {
      return profile.posts_summary.by_type.map((t) => ({
        type: t.type,
        label: FORMAT_LABELS[t.type] || t.type,
        count: t.count,
        avg: t.avg_engagement,
      }));
    }
    const m = new Map();
    for (const p of profilePosts) {
      const k = p.type || 'post';
      if (!m.has(k)) m.set(k, { type: k, label: FORMAT_LABELS[k] || k, count: 0, eng: 0 });
      const row = m.get(k);
      row.count += 1;
      row.eng += p.engagement || 0;
    }
    return Array.from(m.values())
      .map((x) => ({ ...x, avg: x.count > 0 ? x.eng / x.count : null }))
      .sort((a, b) => (b.avg || 0) - (a.avg || 0));
  })();

  return (
    <>
      <div className="flex items-center justify-between border-b border-[#E5E0EB] px-6 py-4 dark:border-slate-800">
        <div className="flex min-w-0 items-center gap-3">
          <img
            src={profile.profile_pic}
            alt=""
            className="h-11 w-11 shrink-0 rounded-full bg-slate-200 object-cover dark:bg-slate-800"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <SocialIcon platform={profile.platform} className="h-3.5 w-3.5 shrink-0" />
              <span className="text-xs font-semibold text-[#635C72] dark:text-slate-400">
                {bm.short || profile.brand} · {pm.label}
              </span>
            </div>
            <h3 className="font-display truncate text-base font-bold text-[#292035] dark:text-white">
              {profile.name}
            </h3>
            <p className="text-[10px] text-[#635C72] dark:text-slate-500">
              ID técnico: {profile.id} · {formatDateShort(analytics.startDate)}–{formatDateShort(analytics.endDate)}
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          aria-label="Cerrar ficha de perfil"
          className="rounded-xl p-2 text-[#635C72] hover:bg-[#F7F6FA] dark:text-slate-400 dark:hover:bg-slate-800"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto p-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-[#F7F6FA] p-3 dark:bg-slate-900">
            <p className="text-[11px] text-[#635C72] dark:text-slate-400">Seguidores</p>
            <p className="font-display text-base font-bold tabular-nums text-[#292035] dark:text-white">
              {formatExact(profile.window.followersEnd)}
            </p>
          </div>
          <div className="rounded-xl bg-[#F7F6FA] p-3 dark:bg-slate-900">
            <p className="text-[11px] text-[#635C72] dark:text-slate-400">Aporte eco.</p>
            <p className="font-display text-base font-bold tabular-nums text-[#008991] dark:text-teal-300">
              {formatSharePct(profile.window.ecosystemSharePct)}
            </p>
          </div>
          <div className="rounded-xl bg-[#F7F6FA] p-3 dark:bg-slate-900">
            <p className="text-[11px] text-[#635C72] dark:text-slate-400">Interacciones</p>
            <p className="font-display text-base font-bold tabular-nums text-[#682C7C] dark:text-purple-300">
              {formatExact(profile.window.engagement)}
            </p>
          </div>
          <div className="rounded-xl bg-[#F7F6FA] p-3 dark:bg-slate-900">
            <p className="text-[11px] text-[#635C72] dark:text-slate-400">Publicaciones</p>
            <p className="font-display text-base font-bold tabular-nums text-[#292035] dark:text-white">
              {formatExact(profile.window.posts)}
            </p>
          </div>
        </div>

        <div>
          <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#635C72] dark:text-slate-400">
            Tendencia en el periodo ({analytics.dayCount} días)
          </h4>
          <div className="h-[175px] w-full rounded-xl border border-[#E5E0EB] bg-[#F7F6FA]/70 p-2 dark:border-slate-800 dark:bg-slate-900">
            <ResponsiveContainer width="100%" height={158} minWidth={0}>
              <AreaChart data={profile.window.daily}>
                <XAxis
                  dataKey="date"
                  tickFormatter={formatDateShort}
                  tick={{ fontSize: 10, fill: dark ? '#94a3b8' : '#635C72' }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={20}
                />
                <YAxis hide />
                <Tooltip
                  labelFormatter={(l) => formatDateFull(l)}
                  formatter={(v) => [formatExact(v), 'Interacciones']}
                />
                <Area
                  type="monotone"
                  dataKey="engagement"
                  stroke={bm.color || '#682C7C'}
                  fill={bm.color || '#682C7C'}
                  fillOpacity={0.22}
                  strokeWidth={2}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {windowFormats.length > 0 && (
          <div>
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#635C72] dark:text-slate-400">
              {analytics.formatSourceIsFull
                ? 'Formatos del periodo completo'
                : 'Formatos en la muestra del periodo activo'}
            </h4>
            <div className="grid grid-cols-2 gap-2">
              {windowFormats.map((t) => (
                <div
                  key={t.type}
                  className="flex items-center justify-between rounded-xl border border-[#E5E0EB] bg-[#F7F6FA]/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <span className="font-semibold text-[#292035] dark:text-slate-200">
                    {t.label} ({t.count})
                  </span>
                  <span className="font-bold tabular-nums text-[#682C7C] dark:text-teal-300">
                    {t.avg !== null ? `${formatExact(Math.round(t.avg))}/p` : '—'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div>
          <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#635C72] dark:text-slate-400">
            Publicaciones disponibles en el periodo ({profilePosts.length})
          </h4>
          {profilePosts.length === 0 ? (
            <p className="text-xs text-[#635C72] dark:text-slate-400">
              Sin publicaciones registradas dentro del rango y alcance seleccionados.
            </p>
          ) : (
            <div className="space-y-2.5">
              {profilePosts.slice(0, 15).map((post) => (
                <div
                  key={post.uid}
                  className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA]/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[#635C72] dark:text-slate-400">
                      {formatDateFull(post.date)} · {FORMAT_LABELS[post.type] || post.type} · {post.relevance}
                    </span>
                    <span className="font-bold tabular-nums text-[#682C7C] dark:text-teal-300">
                      {formatExact(post.engagement)} inter.
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-[#292035] dark:text-slate-300">
                    {post.caption || 'Sin texto descriptivo'}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    {post.video_views !== null && post.video_views > 0 ? (
                      <span className="inline-flex items-center gap-1 tabular-nums text-[#008991] dark:text-teal-300">
                        <Eye className="h-3 w-3" /> {formatExact(post.video_views)} reprod.
                      </span>
                    ) : (
                      <span />
                    )}
                    {post.permalink && (
                      <a
                        href={post.permalink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-[#682C7C] hover:underline dark:text-teal-300"
                      >
                        Abrir publicación <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
