import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  Heart,
  Info,
  Layers,
  LayoutGrid,
  List,
  MessageCircle,
  Search,
  Share2,
  Split,
} from 'lucide-react';
import {
  BRAND_META,
  formatCompact,
  formatDateFull,
  formatExact,
  formatSharePct,
  FORMAT_LABELS,
  PLATFORM_META,
  RELEVANCE_OPTIONS,
} from '../utils/formatters';
import { computeMedian } from '../utils/analytics';
import ChartContextBadges from './ChartContextBadges';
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

export default function PostsTab({
  analytics,
  initialNarrative = 'ALL',
  initialFormat = 'ALL',
  searchQuery,
  setSearchQuery,
  onClearInitialFilters,
  manualOverrides,
  onUpdatePostOverride,
  onSplitPiece,
}) {
  const [granularityView, setGranularityView] = useState('posts'); // 'posts' | 'pieces'
  const [brandFilter, setBrandFilter] = useState('ALL');
  const [profileFilter, setProfileFilter] = useState('ALL');
  const [networkFilter, setNetworkFilter] = useState('ALL');
  const [formatFilter, setFormatFilter] = useState(initialFormat);
  const [narrativeFilter, setNarrativeFilter] = useState(initialNarrative);
  const [dateFilter, setDateFilter] = useState('');
  const [relevanceFilter, setRelevanceFilter] = useState('ALL');
  const [reviewFilter, setReviewFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('engagement'); // 'engagement'|'likes'|'comments'|'shares'|'views'|'recent'
  const [perfFilter, setPerfFilter] = useState('ALL'); // 'ALL'|'above'|'below'
  const [viewMode, setViewMode] = useState('grid');
  const [limit, setLimit] = useState(18);
  const [minRefsForMedian] = useState(5);

  React.useEffect(() => {
    if (initialNarrative && initialNarrative !== 'ALL') setNarrativeFilter(initialNarrative);
  }, [initialNarrative]);

  React.useEffect(() => {
    if (initialFormat && initialFormat !== 'ALL') setFormatFilter(initialFormat);
  }, [initialFormat]);

  // Peer-group baseline median per profile+platform+format when >= minRefsForMedian references
  const postMedianLookup = useMemo(() => {
    const groups = new Map();
    for (const p of analytics.filteredPosts) {
      const k = `${p.profile_key}::${p.type}`;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(p);
    }
    const out = new Map();
    for (const p of analytics.filteredPosts) {
      const k = `${p.profile_key}::${p.type}`;
      const peers = (groups.get(k) || []).filter((x) => x.uid !== p.uid);
      if (peers.length >= minRefsForMedian) {
        const med = computeMedian(peers.map((x) => x.engagement || 0));
        const diff = (p.engagement || 0) - med;
        const band =
          med === 0
            ? diff > 0
              ? 'above'
              : 'neutral'
            : p.engagement >= med * 1.25
              ? 'above'
              : p.engagement <= med * 0.75
                ? 'below'
                : 'neutral';
        out.set(p.uid, { median: med, refCount: peers.length, diff, band });
      }
    }
    return out;
  }, [analytics.filteredPosts, minRefsForMedian]);

  const filterOptions = useMemo(() => {
    const brands = Array.from(new Set(analytics.filteredPosts.map((p) => p.brand)));
    const profiles = Array.from(new Set(analytics.filteredPosts.map((p) => p.profile_name)));
    const platforms = Array.from(new Set(analytics.filteredPosts.map((p) => p.platform)));
    const formats = Array.from(new Set(analytics.filteredPosts.map((p) => p.type).filter(Boolean)));
    const narratives = Array.from(new Set(analytics.filteredPosts.map((p) => p.narrative).filter(Boolean)));
    return { brands, profiles, platforms, formats, narratives };
  }, [analytics.filteredPosts]);

  const filteredItems = useMemo(() => {
    const q = (searchQuery || '').trim().toLowerCase();

    if (granularityView === 'pieces') {
      const list = analytics.editorialPieces.filter((pc) => {
        if (brandFilter !== 'ALL' && pc.brand !== brandFilter) return false;
        if (profileFilter !== 'ALL' && !pc.versions.some((v) => v.profile_name === profileFilter)) return false;
        if (networkFilter !== 'ALL' && !pc.platforms.includes(networkFilter)) return false;
        if (formatFilter !== 'ALL' && !pc.versions.some((v) => v.type === formatFilter)) return false;
        if (narrativeFilter !== 'ALL' && pc.unifiedNarrative !== narrativeFilter) return false;
        if (dateFilter && pc.date !== dateFilter) return false;
        if (relevanceFilter !== 'ALL' && !pc.versions.some((v) => v.relevance === relevanceFilter)) return false;
        if (q) {
          const hay = `${pc.lead.caption} ${pc.profile_name} ${pc.brand}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      const sorted = [...list];
      if (sortBy === 'recent') sorted.sort((a, b) => (b.lead.created_time || '').localeCompare(a.lead.created_time || ''));
      else if (sortBy === 'likes') sorted.sort((a, b) => (b.likes ?? -1) - (a.likes ?? -1));
      else if (sortBy === 'comments') sorted.sort((a, b) => (b.comments ?? -1) - (a.comments ?? -1));
      else if (sortBy === 'shares') sorted.sort((a, b) => (b.shares ?? -1) - (a.shares ?? -1));
      else if (sortBy === 'views') sorted.sort((a, b) => (b.video_views ?? -1) - (a.video_views ?? -1));
      else sorted.sort((a, b) => b.engagement - a.engagement);
      return sorted;
    }

    const list = analytics.filteredPosts.filter((p) => {
      if (brandFilter !== 'ALL' && p.brand !== brandFilter) return false;
      if (profileFilter !== 'ALL' && p.profile_name !== profileFilter) return false;
      if (networkFilter !== 'ALL' && p.platform !== networkFilter) return false;
      if (formatFilter !== 'ALL' && p.type !== formatFilter) return false;
      if (narrativeFilter !== 'ALL' && p.narrative !== narrativeFilter) return false;
      if (dateFilter && p.date !== dateFilter) return false;
      if (relevanceFilter !== 'ALL' && p.relevance !== relevanceFilter) return false;
      if (reviewFilter !== 'ALL' && p.reviewStatus !== reviewFilter) return false;
      if (perfFilter !== 'ALL') {
        const ref = postMedianLookup.get(p.uid);
        if (!ref || ref.band !== perfFilter) return false;
      }
      if (q) {
        const hay = `${p.caption} ${p.profile_name} ${p.brand}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'recent') sorted.sort((a, b) => (b.created_time || '').localeCompare(a.created_time || ''));
    else if (sortBy === 'likes') sorted.sort((a, b) => (b.likes ?? -1) - (a.likes ?? -1));
    else if (sortBy === 'comments') sorted.sort((a, b) => (b.comments ?? -1) - (a.comments ?? -1));
    else if (sortBy === 'shares') sorted.sort((a, b) => (b.shares ?? -1) - (a.shares ?? -1));
    else if (sortBy === 'views') sorted.sort((a, b) => (b.video_views ?? -1) - (a.video_views ?? -1));
    else sorted.sort((a, b) => b.engagement - a.engagement);
    return sorted;
  }, [
    analytics,
    granularityView,
    brandFilter,
    profileFilter,
    networkFilter,
    formatFilter,
    narrativeFilter,
    dateFilter,
    relevanceFilter,
    reviewFilter,
    perfFilter,
    postMedianLookup,
    searchQuery,
    sortBy,
  ]);

  const visibleItems = filteredItems.slice(0, limit);
  const totalMatchingEng = filteredItems.reduce((acc, item) => acc + (item.engagement || 0), 0);

  // Metric-first display helper when sorted by secondary dimension
  const renderPrimaryHeroMetric = (obj) => {
    if (sortBy === 'shares') {
      return {
        primary: `${formatExact(obj.shares ?? 0)} compartidos`,
        secondary: `${formatExact(obj.engagement)} inter.`,
      };
    }
    if (sortBy === 'comments') {
      return {
        primary: `${formatExact(obj.comments ?? 0)} comentarios`,
        secondary: `${formatExact(obj.engagement)} inter.`,
      };
    }
    if (sortBy === 'views') {
      return {
        primary:
          obj.video_views !== null ? `${formatCompact(obj.video_views)} reprod.` : '— reprod.',
        secondary: `${formatExact(obj.engagement)} inter.`,
      };
    }
    if (sortBy === 'likes') {
      return {
        primary: `${formatExact(obj.likes ?? 0)} me gusta`,
        secondary: `${formatExact(obj.engagement)} inter.`,
      };
    }
    return {
      primary: `${formatExact(obj.engagement)} inter.`,
      secondary: null,
    };
  };

  return (
    <div className="space-y-5">
      {/* Sample Coverage Disclosure Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5E0EB] bg-white px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-1 text-[#635C72] dark:text-slate-300">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 shrink-0 text-[#008991]" />
            <span>
              <strong className="text-[#292035] dark:text-white">Muestra de destacadas:</strong>{' '}
              {analytics.filteredPosts.length} publicaciones visibles sobre {formatExact(analytics.kpis.totalPosts)} registradas (cobertura del{' '}
              <strong className="tabular-nums">{formatSharePct(analytics.sampleCoveragePct)}</strong>). En Instagram, los compartidos individuales llegan como ausentes (<code>—</code>) desde la fuente.
            </span>
          </div>
          <ChartContextBadges
            analytics={analytics}
            extra={[
              `Vista: ${granularityView === 'posts' ? 'Publicaciones' : 'Posts agrupados'}`,
              brandFilter !== 'ALL' ? `Marca: ${BRAND_META[brandFilter]?.short || brandFilter}` : null,
              networkFilter !== 'ALL' ? `Red: ${PLATFORM_META[networkFilter]?.label || networkFilter}` : null,
              formatFilter !== 'ALL' ? `Formato: ${FORMAT_LABELS[formatFilter] || formatFilter}` : null,
              narrativeFilter !== 'ALL' ? `Tema: ${narrativeFilter}` : null,
              dateFilter ? `Fecha: ${dateFilter}` : null,
            ]}
          />
        </div>

        <div className="flex rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] p-1 text-xs font-bold dark:border-slate-800 dark:bg-slate-800">
          <button
            onClick={() => setGranularityView('posts')}
            className={`rounded-lg px-3 py-1 transition ${
              granularityView === 'posts'
                ? 'bg-[#682C7C] text-white'
                : 'text-[#635C72] dark:text-slate-400'
            }`}
          >
            Publicaciones ({analytics.filteredPosts.length})
          </button>
          <button
            onClick={() => setGranularityView('pieces')}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 transition ${
              granularityView === 'pieces'
                ? 'bg-[#008991] text-white'
                : 'text-[#635C72] dark:text-slate-400'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Posts agrupados ({analytics.editorialPieces.length})
          </button>
        </div>
      </div>

      {/* Filters Panel */}
      <div className="rounded-2xl border border-[#E5E0EB] bg-white p-4 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setLimit(18);
                }}
                placeholder="Buscar por texto, perfil o marca..."
                className="w-full rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] py-2 pl-9 pr-3 text-xs text-[#292035] outline-none focus:border-[#682C7C] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Ordenar contenidos"
              className="rounded-xl border border-[#E5E0EB] bg-white px-3 py-2 text-xs font-bold text-[#292035] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="engagement">Mayor interacción</option>
              <option value="likes">Más me gusta</option>
              <option value="comments">Más comentarios</option>
              <option value="shares">Más compartidos</option>
              <option value="views">Más reproducciones</option>
              <option value="recent">Más recientes</option>
            </select>

            <input
              type="date"
              value={dateFilter}
              min={analytics.startDate}
              max={analytics.endDate}
              aria-label="Filtrar por fecha exacta"
              onChange={(e) => setDateFilter(e.target.value)}
              className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] px-2.5 py-2 text-xs text-[#292035] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />

            <div className="flex items-center rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] p-1 dark:border-slate-800 dark:bg-slate-800">
              <button
                onClick={() => setViewMode('grid')}
                aria-label="Vista galería"
                className={`rounded-lg p-1.5 ${
                  viewMode === 'grid'
                    ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-[#635C72]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                aria-label="Vista lista"
                className={`rounded-lg p-1.5 ${
                  viewMode === 'list'
                    ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-[#635C72]'
                }`}
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <select
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] px-2.5 py-1.5 text-xs font-semibold text-[#292035] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="ALL">Todas las marcas</option>
              {filterOptions.brands.map((b) => (
                <option key={b} value={b}>{BRAND_META[b]?.short || b}</option>
              ))}
            </select>

            <select
              value={profileFilter}
              onChange={(e) => setProfileFilter(e.target.value)}
              className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] px-2.5 py-1.5 text-xs font-semibold text-[#292035] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="ALL">Todos los perfiles</option>
              {filterOptions.profiles.map((pr) => (
                <option key={pr} value={pr}>{pr}</option>
              ))}
            </select>

            <select
              value={networkFilter}
              onChange={(e) => setNetworkFilter(e.target.value)}
              className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] px-2.5 py-1.5 text-xs font-semibold text-[#292035] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="ALL">Todas las redes</option>
              {filterOptions.platforms.map((pl) => (
                <option key={pl} value={pl}>{PLATFORM_META[pl]?.label || pl}</option>
              ))}
            </select>

            <select
              value={formatFilter}
              onChange={(e) => {
                setFormatFilter(e.target.value);
                onClearInitialFilters?.();
              }}
              className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] px-2.5 py-1.5 text-xs font-semibold text-[#292035] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="ALL">Todos los formatos</option>
              {filterOptions.formats.map((f) => (
                <option key={f} value={f}>{FORMAT_LABELS[f] || f}</option>
              ))}
            </select>

            <select
              value={narrativeFilter}
              onChange={(e) => {
                setNarrativeFilter(e.target.value);
                onClearInitialFilters?.();
              }}
              className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] px-2.5 py-1.5 text-xs font-semibold text-[#292035] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="ALL">Todos los temas</option>
              {filterOptions.narratives.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>

            <select
              value={relevanceFilter}
              onChange={(e) => setRelevanceFilter(e.target.value)}
              className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] px-2.5 py-1.5 text-xs font-semibold text-[#292035] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="ALL">Toda relevancia</option>
              {RELEVANCE_OPTIONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>

            <select
              value={reviewFilter}
              onChange={(e) => setReviewFilter(e.target.value)}
              className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] px-2.5 py-1.5 text-xs font-semibold text-[#292035] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="ALL">Cualquier revisión</option>
              <option value="Automática">Automática</option>
              <option value="Revisada">Revisada</option>
              <option value="Pendiente">Pendiente</option>
            </select>

            {granularityView === 'posts' && (
              <select
                value={perfFilter}
                onChange={(e) => setPerfFilter(e.target.value)}
                className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] px-2.5 py-1.5 text-xs font-semibold text-[#292035] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="ALL">Todos vs. habitual</option>
                <option value="above">Por encima de lo habitual</option>
                <option value="below">Por debajo de lo habitual</option>
              </select>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E0EB] pt-2.5 text-xs text-[#635C72] dark:border-slate-800 dark:text-slate-400">
          <span>
            Mostrando <strong>{visibleItems.length}</strong> de <strong>{filteredItems.length}</strong>{' '}
            {granularityView === 'pieces' ? 'posts agrupados' : 'publicaciones'} (
            <strong className="tabular-nums text-[#682C7C] dark:text-teal-300">
              {formatExact(totalMatchingEng)}
            </strong>{' '}
            interacciones en este subconjunto)
          </span>
          {(brandFilter !== 'ALL' ||
            profileFilter !== 'ALL' ||
            networkFilter !== 'ALL' ||
            formatFilter !== 'ALL' ||
            narrativeFilter !== 'ALL' ||
            relevanceFilter !== 'ALL' ||
            reviewFilter !== 'ALL' ||
            perfFilter !== 'ALL' ||
            dateFilter ||
            searchQuery) && (
            <button
              onClick={() => {
                setBrandFilter('ALL');
                setProfileFilter('ALL');
                setNetworkFilter('ALL');
                setFormatFilter('ALL');
                setNarrativeFilter('ALL');
                setRelevanceFilter('ALL');
                setReviewFilter('ALL');
                setPerfFilter('ALL');
                setDateFilter('');
                setSearchQuery('');
                onClearInitialFilters?.();
              }}
              className="font-bold text-[#008991] hover:underline"
            >
              Limpiar filtros locales
            </button>
          )}
        </div>
      </div>

      {/* Grouped Pieces View OR Individual Publications View */}
      {visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E0EB] bg-white p-12 text-center text-sm text-[#635C72] dark:border-slate-800 dark:bg-slate-900">
          No hay contenidos que coincidan con estos filtros.
        </div>
      ) : granularityView === 'pieces' ? (
        <div className="space-y-4">
          {visibleItems.map((pc, idx) => {
            const hero = renderPrimaryHeroMetric(pc);
            return (
              <div
                key={pc.groupKey}
                className="rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    {pc.lead.picture && (
                      <img
                        src={pc.lead.picture}
                        alt=""
                        className="h-16 w-16 shrink-0 rounded-xl object-cover bg-slate-200"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded-md bg-[#682C7C]/10 px-2 py-0.5 font-bold text-[#682C7C] dark:bg-purple-500/20 dark:text-purple-200">
                          #{idx + 1} · 1 post ({pc.versionCount} {pc.versionCount === 1 ? 'publicación' : 'publicaciones'})
                        </span>
                        <span className="font-bold text-[#292035] dark:text-white">
                          {BRAND_META[pc.brand]?.short || pc.brand}
                        </span>
                        <span className="text-[#635C72] dark:text-slate-400">
                          · {formatDateFull(pc.date)}
                        </span>
                        {pc.hasNarrativeMismatch && (
                          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                            Etiquetas mixtas: {pc.narratives.join(' / ')}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-[#292035] dark:text-slate-200">
                        {pc.lead.caption || 'Sin texto descriptivo'}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="font-display text-lg font-extrabold tabular-nums text-[#682C7C] dark:text-teal-300">
                      {hero.primary}
                    </p>
                    {hero.secondary && (
                      <p className="text-[11px] tabular-nums text-[#635C72]">{hero.secondary}</p>
                    )}
                    <p className="text-[10px] text-[#635C72] dark:text-slate-400">
                      Acumulado de versiones (no equivale a personas únicas)
                    </p>
                  </div>
                </div>

                {/* Editorial unification + Version comparison */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E0EB] pt-3 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <label className="font-semibold text-[#635C72] dark:text-slate-400">
                      Tema unificado:
                    </label>
                    <select
                      value={pc.unifiedNarrative}
                      onChange={(e) =>
                        onUpdatePostOverride(null, 'pieceNarrative', e.target.value, pc.groupKey)
                      }
                      className="rounded-lg border border-[#E5E0EB] bg-[#F7F6FA] px-2 py-1 text-xs font-semibold text-[#292035] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      {NARRATIVE_CHOICES.map((nc) => (
                        <option key={nc} value={nc}>{nc}</option>
                      ))}
                    </select>
                  </div>
                  {pc.versionCount > 1 && (
                    <button
                      onClick={() => onSplitPiece(pc.versions.map((v) => v.uid))}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5E0EB] px-2.5 py-1 text-[11px] font-semibold text-[#635C72] hover:text-rose-600 dark:border-slate-700 dark:text-slate-300"
                    >
                      <Split className="h-3 w-3" />
                      Separar versiones
                    </button>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {pc.versions.map((v) => (
                    <div
                      key={v.uid}
                      className="flex items-center justify-between rounded-xl border border-[#E5E0EB] bg-[#F7F6FA]/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/50"
                    >
                      <span className="flex items-center gap-2">
                        <SocialIcon platform={v.platform} className="h-4 w-4 shrink-0" />
                        <span>
                          <strong className="text-[#292035] dark:text-white">
                            {PLATFORM_META[v.platform]?.label}
                          </strong>{' '}
                          <span className="text-[#635C72] dark:text-slate-400">
                            · {v.formatLabel}
                          </span>
                        </span>
                      </span>
                      <span className="flex items-center gap-2 tabular-nums">
                        <strong className="text-[#682C7C] dark:text-teal-300">
                          {formatExact(v.engagement)}
                        </strong>
                        {v.permalink && (
                          <a href={v.permalink} target="_blank" rel="noreferrer" className="text-[#008991]">
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleItems.map((post, idx) => {
            const hero = renderPrimaryHeroMetric(post);
            const medInfo = postMedianLookup.get(post.uid);
            return (
              <article
                key={post.uid}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#E5E0EB] bg-white transition hover:border-[#682C7C]/50 dark:border-slate-800 dark:bg-slate-900/90"
              >
                <div className="relative h-40 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                  {post.picture ? (
                    <img
                      src={post.picture}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-slate-400">
                      Sin miniatura
                    </div>
                  )}
                  <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-[#292035]/85 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
                    <span>#{idx + 1}</span>
                    <span>·</span>
                    <span>{post.formatLabel}</span>
                  </div>
                  <div className="absolute right-3 top-3 rounded-full bg-[#682C7C]/90 px-2.5 py-1 text-[11px] font-bold text-white tabular-nums">
                    {hero.primary}
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex min-w-0 items-center gap-1.5 font-bold text-[#292035] dark:text-white">
                        <SocialIcon platform={post.platform} className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{post.profile_name}</span>
                      </span>
                      <span className="shrink-0 text-[11px] text-[#635C72] dark:text-slate-400">
                        {formatDateFull(post.date)}
                      </span>
                    </div>

                    {hero.secondary && (
                      <p className="mb-1 text-[11px] font-semibold tabular-nums text-[#008991]">
                        {hero.secondary}
                      </p>
                    )}

                    {/* Median Peer Reference if >= 5 references */}
                    {medInfo && (
                      <div className="mb-2 flex items-center gap-1.5 text-[10px]">
                        <span
                          className={`rounded-full px-2 py-0.5 font-bold ${
                            medInfo.band === 'above'
                              ? 'bg-teal-500/15 text-[#008991] dark:text-teal-300'
                              : medInfo.band === 'below'
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'bg-slate-100 text-[#635C72] dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {medInfo.band === 'above'
                            ? 'Por encima de lo habitual'
                            : medInfo.band === 'below'
                              ? 'Por debajo de lo habitual'
                              : 'En rango habitual'}
                        </span>
                        <span className="tabular-nums text-[#635C72] dark:text-slate-400">
                          Mediana cuenta: {formatExact(medInfo.median)} ({medInfo.refCount} ref.)
                        </span>
                      </div>
                    )}

                    <p className="line-clamp-3 text-xs leading-relaxed text-[#635C72] dark:text-slate-300">
                      {post.caption || 'Sin texto descriptivo'}
                    </p>

                    {/* Editable Relevance + Narrative Tags */}
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[10px]">
                      <select
                        value={post.relevance}
                        aria-label="Relevancia"
                        onChange={(e) => onUpdatePostOverride(post.uid, 'relevance', e.target.value)}
                        className={`rounded-md border px-1.5 py-0.5 font-bold outline-none ${
                          post.relevance === 'Otro asunto'
                            ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                            : post.relevance === 'Por revisar'
                              ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                              : 'border-[#E5E0EB] bg-[#F7F6FA] text-[#682C7C] dark:border-slate-700 dark:bg-slate-800 dark:text-purple-200'
                        }`}
                      >
                        {RELEVANCE_OPTIONS.map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>

                      <select
                        value={post.narrative}
                        aria-label="Tema"
                        onChange={(e) => onUpdatePostOverride(post.uid, 'narrative', e.target.value)}
                        className="rounded-md border border-[#E5E0EB] bg-[#F7F6FA] px-1.5 py-0.5 font-semibold text-[#292035] outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        {NARRATIVE_CHOICES.map((nc) => (
                          <option key={nc} value={nc}>{nc}</option>
                        ))}
                      </select>

                      {post.reviewStatus === 'Revisada' && (
                        <span className="inline-flex items-center gap-0.5 text-teal-600 dark:text-teal-300">
                          <CheckCircle2 className="h-3 w-3" /> Revisada
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-[#E5E0EB] pt-2.5 text-[11px] tabular-nums text-[#635C72] dark:border-slate-800 dark:text-slate-400">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex items-center gap-1">
                        <Heart className="h-3.5 w-3.5 text-rose-500" /> {formatCompact(post.likes)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageCircle className="h-3.5 w-3.5 text-sky-500" /> {formatCompact(post.comments)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Share2 className="h-3.5 w-3.5 text-[#008991]" /> {formatCompact(post.shares)}
                      </span>
                      {post.video_views !== null && post.video_views > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Eye className="h-3.5 w-3.5 text-amber-500" /> {formatCompact(post.video_views)}
                        </span>
                      )}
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
              </article>
            );
          })}
        </div>
      ) : (
        <div className="divide-y divide-[#E5E0EB] overflow-hidden rounded-2xl border border-[#E5E0EB] bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900/90">
          {visibleItems.map((post, idx) => {
            const hero = renderPrimaryHeroMetric(post);
            return (
              <div key={post.uid} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <span className="w-8 text-xs font-bold text-slate-400">#{idx + 1}</span>
                {post.picture && (
                  <img
                    src={post.picture}
                    alt=""
                    loading="lazy"
                    className="h-14 w-14 shrink-0 rounded-xl object-cover bg-slate-200"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <SocialIcon platform={post.platform} className="h-3.5 w-3.5 shrink-0" />
                    <strong className="text-[#292035] dark:text-white">{post.profile_name}</strong>
                    <span className="text-[#635C72]">· {formatDateFull(post.date)} · {post.formatLabel}</span>
                    <span className="rounded bg-[#F7F6FA] px-1.5 py-0.5 text-[10px] font-semibold text-[#682C7C] dark:bg-slate-800 dark:text-purple-200">
                      {post.narrative}
                    </span>
                    <span className="rounded bg-teal-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#008991] dark:text-teal-300">
                      {post.relevance}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-[#635C72] dark:text-slate-300">
                    {post.caption || 'Sin texto descriptivo'}
                  </p>
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  <p className="font-display text-sm font-bold text-[#682C7C] dark:text-teal-300">
                    {hero.primary}
                  </p>
                  {hero.secondary && <p className="text-[11px] text-[#635C72]">{hero.secondary}</p>}
                  {post.permalink && (
                    <a
                      href={post.permalink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#008991] hover:underline"
                    >
                      Abrir <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {visibleItems.length < filteredItems.length && (
        <div className="flex justify-center pt-2">
          <button
            onClick={() => setLimit((l) => l + 18)}
            className="rounded-xl border border-[#E5E0EB] bg-white px-5 py-2.5 text-xs font-bold text-[#682C7C] hover:bg-purple-50 dark:border-slate-700 dark:bg-slate-900 dark:text-teal-300"
          >
            Cargar más ({filteredItems.length - visibleItems.length} restantes)
          </button>
        </div>
      )}
    </div>
  );
}
