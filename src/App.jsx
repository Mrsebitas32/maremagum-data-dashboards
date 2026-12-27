import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import Navbar, { THEME_PRESETS } from './components/Navbar';
import FilterBar from './components/FilterBar';
import OverviewTab from './components/OverviewTab';
import TrendsTab from './components/TrendsTab';
import ChannelsTab from './components/ChannelsTab';
import PostsTab from './components/PostsTab';
import FormatsTab from './components/FormatsTab';
import VisualLabTab from './components/VisualLabTab';
import InsightsTab from './components/InsightsTab';
import DetailDrawer from './components/DetailDrawer';
import BrumAiDrawer from './components/BrumAiDrawer';
import Guatemala3DMap from './components/Guatemala3DMap';
import DailyDeltaBrief from './components/DailyDeltaBrief';
import PasswordGate, { clearAccessSession, hasValidAccessSession } from './components/PasswordGate';
import { computeAnalytics } from './utils/analytics';
import {
  SEGMENT_CONFIG,
  detectLockedSegment,
  sanitizeSelectedBrandsForSegment,
  scopeSnapshotBySegment,
} from './utils/segmentScope';
import {
  BRAND_META,
  PLATFORM_META,
  SIERO_BRAND_KEY,
  formatDateShort,
  formatExact,
  formatPct,
  formatSharePct,
} from './utils/formatters';

const TAB_LABELS = {
  overview: 'Resumen',
  insights: 'Insights',
  trends: 'Tendencias',
  lab: 'Lab Visual',
  formats: 'Formatos',
  channels: 'Canales',
  posts: 'Top Posts',
};

const VALID_TABS = ['overview', 'insights', 'trends', 'lab', 'formats', 'channels', 'posts'];

function parseUrlParams(lockedSegment = null) {
  if (typeof window === 'undefined') return {};
  const sp = new URLSearchParams(window.location.search);
  const tab = sp.get('tab');
  const periodRaw = sp.get('period');
  const brandsRaw = sp.get('brands');
  const platform = sp.get('platform');
  const scope = sp.get('scope');
  const start = sp.get('start') || '';
  const end = sp.get('end') || '';
  const rawBrands = brandsRaw ? brandsRaw.split(',').filter(Boolean) : null;
  return {
    tab: VALID_TABS.includes(tab) ? tab : 'overview',
    periodDays: periodRaw === 'custom' ? 'custom' : Number(periodRaw) || 30,
    customStart: start,
    customEnd: end,
    selectedBrands: sanitizeSelectedBrandsForSegment(rawBrands, lockedSegment),
    selectedPlatform: ['facebook', 'instagram', 'tiktok', 'twitter'].includes(platform) ? platform : 'ALL',
    contentScope: scope === 'pertinent' ? 'pertinent' : 'activity',
    vistaParam: sp.get('vista') || '',
  };
}

export default function App() {
  const lockedSegment = useMemo(() => {
    if (typeof window === 'undefined') return null;
    return detectLockedSegment(window.location.pathname, window.location.search);
  }, []);
  const segmentConfig = lockedSegment ? SEGMENT_CONFIG[lockedSegment] : null;
  const initial = useMemo(() => parseUrlParams(lockedSegment), [lockedSegment]);

  const [isUnlocked, setIsUnlocked] = useState(() => hasValidAccessSession());
  const [rawSnapshot, setRawSnapshot] = useState(null);
  const snapshot = useMemo(
    () => scopeSnapshotBySegment(rawSnapshot, lockedSegment),
    [rawSnapshot, lockedSegment]
  );
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState(initial.tab);
  const [periodDays, setPeriodDays] = useState(initial.periodDays);
  const [customStart, setCustomStart] = useState(initial.customStart);
  const [customEnd, setCustomEnd] = useState(initial.customEnd);
  const [selectedBrands, setSelectedBrands] = useState(initial.selectedBrands);
  const [previousBrandsSnapshot, setPreviousBrandsSnapshot] = useState(null);
  const [selectedPlatform, setSelectedPlatform] = useState(initial.selectedPlatform);
  const [contentScope, setContentScope] = useState(initial.contentScope);
  const [presentationMode, setPresentationMode] = useState(false);
  const [brumAiOpen, setBrumAiOpen] = useState(false);

  const [dark, setDark] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('brumThemeMode') === 'dark';
  });
  const [themePreset, setThemePreset] = useState(() => {
    if (typeof window === 'undefined') return 'brum';
    return localStorage.getItem('brumThemePreset') || 'brum';
  });

  const [manualOverrides, setManualOverrides] = useState(() => {
    if (typeof window === 'undefined') {
      return { narratives: {}, relevance: {}, reviewStatus: {}, groups: {}, pieceNarratives: {} };
    }
    try {
      const saved = localStorage.getItem('brumManualOverrides');
      return saved
        ? JSON.parse(saved)
        : { narratives: {}, relevance: {}, reviewStatus: {}, groups: {}, pieceNarratives: {} };
    } catch {
      return { narratives: {}, relevance: {}, reviewStatus: {}, groups: {}, pieceNarratives: {} };
    }
  });

  const [inspectedDay, setInspectedDay] = useState(null);
  const [inspectedProfileKey, setInspectedProfileKey] = useState(null);
  const [jumpNarrative, setJumpNarrative] = useState('ALL');
  const [jumpFormat, setJumpFormat] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Auto-hide sticky header when scrolled; reveal smoothly on hover/top-edge peek
  const headerRef = useRef(null);
  const closeMenuTimerRef = useRef(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [isScrolledPast, setIsScrolledPast] = useState(false);
  const [menuHoverOpen, setMenuHoverOpen] = useState(false);

  useEffect(() => {
    const el = headerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateHeight = () => {
      const h = el.offsetHeight;
      if (h > 0) setHeaderHeight(h);
    };
    updateHeight();
    const ro = new ResizeObserver(updateHeight);
    ro.observe(el);
    return () => ro.disconnect();
  }, [snapshot, presentationMode]);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || 0;
      setIsScrolledPast((prev) => {
        if (!prev && y > 170) return true;
        if (prev && y < 100) {
          setMenuHoverOpen(false);
          return false;
        }
        return prev;
      });
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuHoverOpen(false);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const openFloatingMenu = () => {
    if (closeMenuTimerRef.current) {
      clearTimeout(closeMenuTimerRef.current);
      closeMenuTimerRef.current = null;
    }
    setMenuHoverOpen(true);
  };

  const scheduleCloseFloatingMenu = () => {
    if (closeMenuTimerRef.current) clearTimeout(closeMenuTimerRef.current);
    closeMenuTimerRef.current = setTimeout(() => {
      const active = document.activeElement;
      if (active && headerRef.current?.contains(active) && active.tagName === 'INPUT') {
        return;
      }
      setMenuHoverOpen(false);
    }, 180);
  };

  useEffect(() => {
    if (!isScrolledPast || !menuHoverOpen) return undefined;
    const onPointerMove = (e) => {
      const rect = headerRef.current?.getBoundingClientRect();
      const limitY = (rect?.bottom ?? 220) + 12;
      if (e.clientY > limitY) {
        scheduleCloseFloatingMenu();
      } else {
        openFloatingMenu();
      }
    };
    window.addEventListener('mousemove', onPointerMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onPointerMove);
      if (closeMenuTimerRef.current) clearTimeout(closeMenuTimerRef.current);
    };
  }, [isScrolledPast, menuHoverOpen]);

  useEffect(() => {
    document.documentElement.removeAttribute('data-zen');
  }, []);

  useEffect(() => {
    if (segmentConfig?.pageTitle) {
      document.title = segmentConfig.pageTitle;
    }
  }, [segmentConfig]);

  useEffect(() => {
    const root = document.documentElement;
    if (dark) {
      root.classList.add('dark');
      localStorage.setItem('brumThemeMode', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('brumThemeMode', 'light');
    }
  }, [dark]);

  useEffect(() => {
    try {
      localStorage.setItem('brumThemePreset', themePreset);
    } catch {}
  }, [themePreset]);

  useEffect(() => {
    try {
      localStorage.setItem('brumManualOverrides', JSON.stringify(manualOverrides));
    } catch {}
  }, [manualOverrides]);

  // Shareable URL filter synchronization
  useEffect(() => {
    if (typeof window === 'undefined' || !isUnlocked) return;
    const sp = new URLSearchParams();
    if (initial.vistaParam && !detectLockedSegment(window.location.pathname, '')) {
      sp.set('vista', initial.vistaParam);
    }
    if (activeTab !== 'overview') sp.set('tab', activeTab);
    if (periodDays !== 30) sp.set('period', String(periodDays));
    if (periodDays === 'custom' && customStart && customEnd) {
      sp.set('start', customStart);
      sp.set('end', customEnd);
    }
    if (selectedBrands && selectedBrands.length > 0) {
      sp.set('brands', selectedBrands.join(','));
    }
    if (selectedPlatform !== 'ALL') sp.set('platform', selectedPlatform);
    if (contentScope !== 'activity') sp.set('scope', contentScope);

    const qs = sp.toString();
    const newUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, '', newUrl);
  }, [isUnlocked, initial.vistaParam, activeTab, periodDays, customStart, customEnd, selectedBrands, selectedPlatform, contentScope]);

  useEffect(() => {
    if (!isUnlocked) return;
    if (typeof window !== 'undefined' && window.__ECOSISTEMA_DATA__) {
      setRawSnapshot(window.__ECOSISTEMA_DATA__);
      return;
    }
    fetch('/data/ecosistema.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(setRawSnapshot)
      .catch((err) => setError(err.message));
  }, [isUnlocked]);

  const analytics = useMemo(
    () =>
      computeAnalytics(snapshot, {
        periodDays,
        customStart,
        customEnd,
        selectedBrands,
        selectedPlatform,
        contentScope,
        manualOverrides,
      }),
    [snapshot, periodDays, customStart, customEnd, selectedBrands, selectedPlatform, contentScope, manualOverrides]
  );

  const inspectedProfile = useMemo(() => {
    if (!inspectedProfileKey || !analytics) return null;
    return analytics.allChannelRows.find((c) => c.key === inspectedProfileKey) || null;
  }, [inspectedProfileKey, analytics]);

  const brandAvatars = useMemo(() => {
    if (!snapshot) return {};
    const map = {};
    for (const p of snapshot.profiles) {
      if (!map[p.brand] && p.profile_pic) map[p.brand] = p.profile_pic;
    }
    return map;
  }, [snapshot]);

  const heroTakeaway = useMemo(() => {
    if (!snapshot || !analytics) return null;
    const brandsActive = analytics.brandStats || [];
    const totalEng = analytics.kpis?.totalEngagement || 0;
    const totalPosts = analytics.kpis?.totalPosts || 0;
    const deltaPct = analytics.kpis?.deltaEngagementPct;
    const deltaSuffix =
      deltaPct !== null && deltaPct !== undefined
        ? ` (${formatPct(deltaPct, true)} frente al periodo previo)`
        : '';

    if (totalEng === 0) {
      return 'Sin interacciones registradas con esta combinación de filtros; prueba ampliar el periodo o cambiar de marca.';
    }
    if (brandsActive.length === 1) {
      const only = brandsActive[0];
      return `${only.short} registra ${formatExact(only.engagement)} interacciones en ${formatExact(only.posts)} publicaciones (${formatExact(Math.round(only.avgPerPost || 0))} por post)${deltaSuffix}.`;
    }
    const leader = brandsActive[0];
    const second = brandsActive[1];
    const isSieroExcluded =
      snapshot.brands.some((b) => b.name === SIERO_BRAND_KEY) &&
      !brandsActive.some((b) => b.name === SIERO_BRAND_KEY);

    if (isSieroExcluded && leader) {
      return `Sin Sebastián Siero, ${leader.short} lidera con el ${formatSharePct(leader.sharePct)} de las ${formatExact(totalEng)} interacciones restantes en ${formatExact(totalPosts)} posts${deltaSuffix}.`;
    }
    if (leader) {
      const runnerUp =
        second && second.engagement > 0
          ? `, seguido por ${second.short} (${formatSharePct(second.sharePct)})`
          : '';
      return `${leader.short} concentra el ${formatSharePct(leader.sharePct)} de las interacciones del periodo (${formatExact(leader.engagement)})${runnerUp}${deltaSuffix}.`;
    }
    return null;
  }, [analytics, snapshot]);

  const handleSelectBrandsWithHistory = (nextBrands) => {
    const normalized = sanitizeSelectedBrandsForSegment(nextBrands, lockedSegment);
    if (normalized && normalized.length === 1) {
      setPreviousBrandsSnapshot(selectedBrands);
    }
    setSelectedBrands(normalized);
  };

  const handleRestorePreviousBrands = () => {
    setSelectedBrands(previousBrandsSnapshot || null);
    setPreviousBrandsSnapshot(null);
  };

  const handleResetAll = () => {
    setPeriodDays(30);
    setCustomStart('');
    setCustomEnd('');
    setSelectedBrands(null);
    setPreviousBrandsSnapshot(null);
    setSelectedPlatform('ALL');
    setContentScope('activity');
    setJumpNarrative('ALL');
    setJumpFormat('ALL');
    setSearchQuery('');
  };

  const handleUpdatePostOverride = (uid, field, value) => {
    setManualOverrides((prev) => {
      const next = {
        ...prev,
        [field === 'narrative' ? 'narratives' : field]: {
          ...(prev[field === 'narrative' ? 'narratives' : field] || {}),
          [uid]: value,
        },
        reviewStatus: {
          ...(prev.reviewStatus || {}),
          [uid]: 'Revisada',
        },
      };
      return next;
    });
  };

  const handleSplitPiece = (uids) => {
    setManualOverrides((prev) => {
      const groups = { ...prev.groups };
      for (const uid of uids) groups[uid] = `single::${uid}`;
      return { ...prev, groups };
    });
  };

  const handleLock = () => {
    clearAccessSession();
    setRawSnapshot(null);
    setError(null);
    setIsUnlocked(false);
  };

  if (!isUnlocked) {
    return <PasswordGate onUnlock={() => setIsUnlocked(true)} />;
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-lg dark:border-rose-900 dark:bg-slate-900">
          <p className="font-display text-base font-bold text-rose-600">
            Error cargando datos del ecosistema
          </p>
          <p className="mt-1 text-xs text-slate-500">{error}</p>
        </div>
      </div>
    );
  }

  if (!snapshot || !analytics) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex items-center gap-3 text-sm font-medium text-[#635C72]">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#682C7C] border-t-transparent" />
          Cargando ecosistema digital…
        </div>
      </div>
    );
  }

  const activeTheme = THEME_PRESETS.find((t) => t.id === themePreset) || THEME_PRESETS[0];

  const brandSummaryLabel = !selectedBrands || selectedBrands.length === 0
    ? segmentConfig?.allLabel || 'Todas las marcas'
    : selectedBrands.length === (snapshot?.brands?.length || 9) - 1 &&
        snapshot?.brands?.some((b) => b.name === SIERO_BRAND_KEY) &&
        !selectedBrands.includes(SIERO_BRAND_KEY)
      ? 'Sin Sebastián Siero'
      : selectedBrands.length === 1
        ? BRAND_META[selectedBrands[0]]?.short || selectedBrands[0]
        : `${selectedBrands.length} marcas`;

  const periodSummaryLabel = periodDays === 'custom'
    ? 'Fechas'
    : Number(periodDays) === 360
      ? '1 año'
      : `${periodDays}d`;

  const platformSummaryLabel = selectedPlatform === 'ALL'
    ? null
    : PLATFORM_META[selectedPlatform]?.label || selectedPlatform;

  return (
    <div className={`min-h-screen ${activeTheme.lightBg} text-[#292035] transition-colors ${activeTheme.darkBg} dark:text-[#F3F0F8]`}>
      {/* Slim Floating Hover Trigger when scrolled down */}
      {isScrolledPast && !menuHoverOpen && (
        <div
          onMouseEnter={openFloatingMenu}
          className="no-print fixed inset-x-0 top-0 z-50 flex h-4 justify-center"
        >
          <button
            type="button"
            onClick={openFloatingMenu}
            aria-label="Mostrar menú y filtros"
            className="mt-2 inline-flex h-8 items-center gap-2 rounded-full border border-white/25 px-3.5 text-xs font-semibold text-white shadow-lg shadow-purple-950/25 backdrop-blur-md transition hover:scale-[1.02]"
            style={{ background: activeTheme.headerBg }}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#00D4E5]" />
            <span>{TAB_LABELS[activeTab] || 'Menú'}</span>
            <span className="text-white/40">·</span>
            <span className="text-teal-200">{periodSummaryLabel}</span>
            <span className="hidden text-white/40 sm:inline">·</span>
            <span className="hidden max-w-[160px] truncate text-purple-100 sm:inline">
              {brandSummaryLabel}
              {platformSummaryLabel ? ` (${platformSummaryLabel})` : ''}
            </span>
            <span className="hidden text-[10px] font-medium text-white/70 md:inline">
              · pasa el mouse para menú
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-white/80" />
          </button>
        </div>
      )}

      {/* Reserved height container prevents layout jump when header switches to fixed overlay */}
      <div
        className="print:min-h-0"
        style={isScrolledPast && headerHeight > 0 ? { minHeight: `${headerHeight}px` } : undefined}
      >
        <div
          ref={headerRef}
          onMouseEnter={isScrolledPast ? openFloatingMenu : undefined}
          onMouseLeave={isScrolledPast ? scheduleCloseFloatingMenu : undefined}
          className={
            isScrolledPast
              ? `print-header-only fixed inset-x-0 top-0 z-50 shadow-2xl transition-all duration-200 ease-out ${
                  menuHoverOpen
                    ? 'translate-y-0 opacity-100 pointer-events-auto'
                    : '-translate-y-full opacity-0 pointer-events-none'
                }`
              : 'relative z-40 shadow-xs'
          }
        >
        <Navbar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          dark={dark}
          setDark={setDark}
          themePreset={themePreset}
          setThemePreset={setThemePreset}
          presentationMode={presentationMode}
          setPresentationMode={setPresentationMode}
          startDate={analytics.startDate}
          endDate={analytics.endDate}
          dayCount={analytics.dayCount}
          brandCount={snapshot.brands.length}
          profileCount={snapshot.profiles.length}
          onOpenBrumAi={() => setBrumAiOpen(true)}
          onLock={handleLock}
        />

        <div className="no-print">
          <FilterBar
            periodDays={periodDays}
            setPeriodDays={setPeriodDays}
            customStart={customStart}
            setCustomStart={setCustomStart}
            customEnd={customEnd}
            setCustomEnd={setCustomEnd}
            minDate={analytics.minDate}
            maxDate={analytics.maxDate}
            dayCount={analytics.dayCount}
            startDate={analytics.startDate}
            endDate={analytics.endDate}
            prevStartDate={analytics.prevStartDate}
            prevEndDate={analytics.prevEndDate}
            hasComparableHistory={analytics.hasComparableHistory}
            selectedBrands={selectedBrands}
            setSelectedBrands={handleSelectBrandsWithHistory}
            selectedPlatform={selectedPlatform}
            setSelectedPlatform={setSelectedPlatform}
            brands={snapshot.brands}
            brandAvatars={brandAvatars}
            themeAccent={activeTheme.accent}
            lockedSegment={lockedSegment}
            onResetAll={handleResetAll}
          />
        </div>

        {isScrolledPast && menuHoverOpen && (
          <div className="no-print flex justify-center border-b border-[#E5E0EB]/70 bg-white/95 py-1 md:hidden dark:border-slate-800 dark:bg-slate-900/95">
            <button
              type="button"
              onClick={() => setMenuHoverOpen(false)}
              className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-0.5 text-[11px] font-semibold text-[#635C72] dark:bg-slate-800 dark:text-slate-300"
            >
              <X className="h-3 w-3" />
              Ocultar menú
            </button>
          </div>
        )}
        </div>
      </div>

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {activeTab === 'overview' ? (
          <>
            <DailyDeltaBrief
              snapshot={snapshot}
              analytics={analytics}
              periodDays={periodDays}
              selectedBrands={selectedBrands}
              selectedPlatform={selectedPlatform}
              contentScope={contentScope}
              manualOverrides={manualOverrides}
              onInspectDay={(d) => {
                setInspectedProfileKey(null);
                setInspectedDay(d);
              }}
              onNavigateTab={setActiveTab}
            />
            <div className="mb-6 grid grid-cols-1 items-center gap-5 rounded-2xl border border-[#E5E0EB] bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/90 lg:grid-cols-12">
            <div className="space-y-2.5 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#008991]/12 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#008991] dark:bg-teal-500/15 dark:text-teal-300">
                <span>{segmentConfig?.badgeText || 'Territorio · Santa Catarina Pinula, Guatemala'}</span>
              </div>
              <h1 className="font-display text-2xl font-extrabold uppercase tracking-tight text-[#662B81] dark:text-white sm:text-3xl lg:text-[34px] lg:leading-tight">
                {segmentConfig?.heroTitle || 'ECOSISTEMA DIGITAL SEBASTIÁN SIERO'}
              </h1>
              <p className="max-w-2xl text-xs leading-relaxed text-[#635C72] dark:text-slate-300 sm:text-sm">
                Panorama ejecutivo de actividad y respuesta pública en redes sociales ·{' '}
                <strong className="text-[#292035] dark:text-white">{snapshot.brands.length} marcas</strong> ·{' '}
                <strong className="text-[#292035] dark:text-white">{snapshot.profiles.length} perfiles monitoreados</strong> · corte al{' '}
                <strong className="text-[#292035] dark:text-white">{formatDateShort(analytics.endDate)}</strong>.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <span className="rounded-xl bg-[#F7F6FA] px-3 py-1.5 font-bold tabular-nums text-[#662B81] ring-1 ring-[#E5E0EB] dark:bg-slate-800 dark:text-purple-200 dark:ring-slate-700">
                  {formatExact(analytics.kpis.totalEngagement)} interacciones
                </span>
                <span className="rounded-xl bg-[#F7F6FA] px-3 py-1.5 font-bold tabular-nums text-[#008991] ring-1 ring-[#E5E0EB] dark:bg-slate-800 dark:text-teal-300 dark:ring-slate-700">
                  {analytics.kpis.activeChannelCount} / {analytics.kpis.totalChannelCount} cuentas activas
                </span>
                <span className="rounded-xl bg-[#F7F6FA] px-3 py-1.5 font-semibold text-[#635C72] ring-1 ring-[#E5E0EB] dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700">
                  Región Metropolitana · 14.57° N, 90.50° O
                </span>
              </div>
              {heroTakeaway && (
                <div className="flex items-start gap-2 rounded-xl border border-[#008991]/20 bg-[#F7F6FA] px-3.5 py-2 text-xs leading-relaxed text-[#292035] dark:border-teal-800/50 dark:bg-slate-800/70 dark:text-slate-200">
                  <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#008991] dark:text-teal-300" />
                  <span>
                    <strong className="text-[#662B81] dark:text-purple-200">Lectura clave:</strong>{' '}
                    {heroTakeaway}
                  </span>
                </div>
              )}
            </div>

            <div className="lg:col-span-5">
              <Guatemala3DMap analytics={analytics} dark={dark} compact />
            </div>
          </div>
          </>
        ) : (
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E5E0EB] pb-3 dark:border-slate-800">
            <h1 className="font-display text-2xl font-extrabold uppercase tracking-tight text-[#662B81] dark:text-white sm:text-3xl">
              {segmentConfig?.heroTitle || 'ECOSISTEMA DIGITAL SEBASTIÁN SIERO'}
            </h1>
            <span className="text-xs font-semibold text-[#635C72] dark:text-slate-400">
              {segmentConfig ? `${segmentConfig.label} · ` : ''}Santa Catarina Pinula · {snapshot.brands.length} marcas · {snapshot.profiles.length} perfiles
            </span>
          </div>
        )}

        {activeTab === 'overview' && (
          <OverviewTab
            snapshot={snapshot}
            analytics={analytics}
            dark={dark}
            periodDays={periodDays}
            setPeriodDays={setPeriodDays}
            selectedBrands={selectedBrands}
            selectedPlatform={selectedPlatform}
            manualOverrides={manualOverrides}
            previousBrandsSnapshot={previousBrandsSnapshot}
            onSelectBrand={handleSelectBrandsWithHistory}
            onRestoreBrands={handleRestorePreviousBrands}
            onNavigateTab={setActiveTab}
            onInspectDay={(d) => {
              setInspectedProfileKey(null);
              setInspectedDay(d);
            }}
            onInspectProfile={(prof) => {
              setInspectedDay(null);
              setInspectedProfileKey(prof.key);
            }}
          />
        )}

        {activeTab === 'insights' && (
          <InsightsTab
            analytics={analytics}
            dark={dark}
            onInspectDay={(d) => {
              setInspectedProfileKey(null);
              setInspectedDay(d);
            }}
            onInspectProfile={(prof) => {
              setInspectedDay(null);
              setInspectedProfileKey(prof.key);
            }}
          />
        )}

        {activeTab === 'trends' && (
          <TrendsTab
            analytics={analytics}
            dark={dark}
            selectedBrands={selectedBrands}
            brandAvatars={brandAvatars}
            onInspectDay={(d) => {
              setInspectedProfileKey(null);
              setInspectedDay(d);
            }}
            onInspectProfile={(prof) => {
              setInspectedDay(null);
              setInspectedProfileKey(prof.key);
            }}
          />
        )}

        {activeTab === 'lab' && (
          <VisualLabTab
            analytics={analytics}
            dark={dark}
            onInspectProfile={(prof) => {
              setInspectedDay(null);
              setInspectedProfileKey(prof.key);
            }}
          />
        )}

        {activeTab === 'formats' && (
          <FormatsTab
            analytics={analytics}
            dark={dark}
            onSelectTopicAndFormat={(topic, fmt) => {
              setJumpNarrative(topic);
              setJumpFormat(fmt);
              setActiveTab('posts');
            }}
            onUpdatePostOverride={handleUpdatePostOverride}
          />
        )}

        {activeTab === 'channels' && (
          <ChannelsTab
            analytics={analytics}
            onSelectBrand={handleSelectBrandsWithHistory}
            onSelectPlatform={setSelectedPlatform}
            onInspectProfile={(prof) => {
              setInspectedDay(null);
              setInspectedProfileKey(prof.key);
            }}
          />
        )}

        {activeTab === 'posts' && (
          <PostsTab
            analytics={analytics}
            initialNarrative={jumpNarrative}
            initialFormat={jumpFormat}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            onClearInitialFilters={() => {
              setJumpNarrative('ALL');
              setJumpFormat('ALL');
            }}
            manualOverrides={manualOverrides}
            onUpdatePostOverride={handleUpdatePostOverride}
            onSplitPiece={handleSplitPiece}
          />
        )}
      </main>

      <footer className="mx-auto max-w-[1440px] border-t border-[#E5E0EB] px-4 py-4 text-[11px] text-[#635C72] sm:px-6 dark:border-slate-800 dark:text-slate-400">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            Brum · Ecosistema Digital · Santa Catarina Pinula, Guatemala ({snapshot.timezone}) · Corte al{' '}
            {snapshot.last_closed_day}
          </span>
          <span>
            Las interacciones reflejan actividad registrada en perfiles monitoreados; no equivalen a personas únicas ni intención de voto.
          </span>
        </div>
      </footer>

      <DetailDrawer
        inspectedDay={inspectedDay}
        inspectedProfile={inspectedProfile}
        analytics={analytics}
        snapshot={snapshot}
        dark={dark}
        onClose={() => {
          setInspectedDay(null);
          setInspectedProfileKey(null);
        }}
      />

      <BrumAiDrawer
        snapshot={snapshot}
        analytics={analytics}
        activeTab={activeTab}
        periodDays={periodDays}
        setPeriodDays={setPeriodDays}
        customStart={customStart}
        customEnd={customEnd}
        selectedBrands={selectedBrands}
        selectedPlatform={selectedPlatform}
        contentScope={contentScope}
        manualOverrides={manualOverrides}
        open={brumAiOpen}
        setOpen={setBrumAiOpen}
      />
    </div>
  );
}
