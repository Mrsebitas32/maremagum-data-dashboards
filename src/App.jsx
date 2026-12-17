import React, { useEffect, useMemo, useState } from 'react';
import Navbar from './components/Navbar';
import FilterBar from './components/FilterBar';
import OverviewTab from './components/OverviewTab';
import TrendsTab from './components/TrendsTab';
import ChannelsTab from './components/ChannelsTab';
import PostsTab from './components/PostsTab';
import FormatsTab from './components/FormatsTab';
import VisualLabTab from './components/VisualLabTab';
import InsightsTab from './components/InsightsTab';
import DetailDrawer from './components/DetailDrawer';
import SyncModal from './components/SyncModal';
import { computeAnalytics } from './utils/analytics';

function parseUrlParams() {
  if (typeof window === 'undefined') return {};
  const sp = new URLSearchParams(window.location.search);
  const modeRaw = sp.get('mode') || sp.get('vista');
  const tab = sp.get('tab');
  const validBasicTabs = ['overview', 'trends', 'channels', 'posts', 'formats'];
  const validInsightsTabs = ['insights', 'lab'];
  const isPro = modeRaw === 'advanced' || modeRaw === 'pro';
  const isInsights = !isPro && (modeRaw === 'insights' || validInsightsTabs.includes(tab));
  const periodRaw = sp.get('period');
  const brandsRaw = sp.get('brands');
  const platform = sp.get('platform');
  const scope = sp.get('scope');
  const start = sp.get('start') || '';
  const end = sp.get('end') || '';
  return {
    viewMode: isPro ? 'pro' : isInsights ? 'insights' : 'basic',
    tab: isInsights
      ? validInsightsTabs.includes(tab)
        ? tab
        : 'insights'
      : validBasicTabs.includes(tab)
        ? tab
        : 'overview',
    periodDays: periodRaw === 'custom' ? 'custom' : Number(periodRaw) || 30,
    customStart: start,
    customEnd: end,
    selectedBrands: brandsRaw ? brandsRaw.split(',').filter(Boolean) : null,
    selectedPlatform: ['facebook', 'instagram', 'tiktok', 'twitter'].includes(platform) ? platform : 'ALL',
    contentScope: scope === 'pertinent' ? 'pertinent' : 'activity',
  };
}

export default function App() {
  const initial = useMemo(() => parseUrlParams(), []);

  const [snapshot, setSnapshot] = useState(null);
  const [error, setError] = useState(null);
  const [viewMode, setViewMode] = useState(initial.viewMode);
  const [activeTab, setActiveTab] = useState(initial.tab);
  const [periodDays, setPeriodDays] = useState(initial.periodDays);
  const [customStart, setCustomStart] = useState(initial.customStart);
  const [customEnd, setCustomEnd] = useState(initial.customEnd);
  const [selectedBrands, setSelectedBrands] = useState(initial.selectedBrands);
  const [previousBrandsSnapshot, setPreviousBrandsSnapshot] = useState(null);
  const [selectedPlatform, setSelectedPlatform] = useState(initial.selectedPlatform);
  const [contentScope, setContentScope] = useState(initial.contentScope);
  const [presentationMode, setPresentationMode] = useState(false);

  const [dark, setDark] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('brumThemeMode') === 'dark';
  });

  const [manualOverrides, setManualOverrides] = useState(() => {
    if (typeof window === 'undefined') return { narratives: {}, relevance: {}, reviewStatus: {}, groups: {}, pieceNarratives: {} };
    try {
      const saved = localStorage.getItem('brumManualOverrides');
      return saved ? JSON.parse(saved) : { narratives: {}, relevance: {}, reviewStatus: {}, groups: {}, pieceNarratives: {} };
    } catch {
      return { narratives: {}, relevance: {}, reviewStatus: {}, groups: {}, pieceNarratives: {} };
    }
  });

  const [inspectedDay, setInspectedDay] = useState(null);
  const [inspectedProfileKey, setInspectedProfileKey] = useState(null);
  const [syncOpen, setSyncOpen] = useState(false);
  const [jumpNarrative, setJumpNarrative] = useState('ALL');
  const [jumpFormat, setJumpFormat] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Ensure zen attribute from previous version is cleaned up
  useEffect(() => {
    document.documentElement.removeAttribute('data-zen');
  }, []);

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
      localStorage.setItem('brumManualOverrides', JSON.stringify(manualOverrides));
    } catch {}
  }, [manualOverrides]);

  // Shareable URL filter synchronization
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams();
    if (viewMode === 'pro') {
      sp.set('mode', 'pro');
    } else if (viewMode === 'insights') {
      sp.set('tab', activeTab === 'lab' ? 'lab' : 'insights');
    } else if (activeTab !== 'overview') {
      sp.set('tab', activeTab);
    }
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
  }, [viewMode, activeTab, periodDays, customStart, customEnd, selectedBrands, selectedPlatform, contentScope]);

  const handleChangeViewMode = (nextMode) => {
    setViewMode(nextMode);
    if (nextMode === 'insights' && !['insights', 'lab'].includes(activeTab)) {
      setActiveTab('insights');
    } else if (nextMode === 'pro' && typeof window !== 'undefined' && window.location.protocol === 'file:' && !['insights', 'lab'].includes(activeTab)) {
      setActiveTab('insights');
    } else if (nextMode === 'basic' && ['insights', 'lab'].includes(activeTab)) {
      setActiveTab('overview');
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && window.__ECOSISTEMA_DATA__) {
      setSnapshot(window.__ECOSISTEMA_DATA__);
      return;
    }
    fetch('/data/ecosistema.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(setSnapshot)
      .catch((err) => setError(err.message));
  }, []);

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

  // Derive inspectedProfile cleanly from current analytics so it always inherits filters!
  const inspectedProfile = useMemo(() => {
    if (!inspectedProfileKey || !analytics) return null;
    return analytics.allChannelRows.find((c) => c.key === inspectedProfileKey) || null;
  }, [inspectedProfileKey, analytics]);

  const brandAvatars = useMemo(() => {
    if (!snapshot?.profiles) return {};
    const map = {};
    for (const b of snapshot.brands || []) {
      const ps = snapshot.profiles
        .filter((p) => p.brand === b.name && p.profile_pic)
        .sort((a, b2) => (b2.summary?.followers_end?.value || 0) - (a.summary?.followers_end?.value || 0));
      if (ps[0]?.profile_pic) map[b.name] = ps[0].profile_pic;
    }
    return map;
  }, [snapshot]);

  const handleSelectBrandsWithHistory = (nextBrands) => {
    setPreviousBrandsSnapshot(selectedBrands);
    setSelectedBrands(nextBrands);
  };

  const handleRestorePreviousBrands = () => {
    setSelectedBrands(previousBrandsSnapshot ?? null);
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

  const handleUpdatePostOverride = (uid, field, value, groupKey = null) => {
    setManualOverrides((prev) => {
      const next = {
        narratives: { ...prev.narratives },
        relevance: { ...prev.relevance },
        reviewStatus: { ...prev.reviewStatus },
        groups: { ...prev.groups },
        pieceNarratives: { ...prev.pieceNarratives },
      };
      if (field === 'narrative' && uid) {
        next.narratives[uid] = value;
        next.reviewStatus[uid] = 'Revisada';
      } else if (field === 'relevance' && uid) {
        next.relevance[uid] = value;
        next.reviewStatus[uid] = 'Revisada';
      } else if (field === 'pieceNarrative' && groupKey) {
        next.pieceNarratives[groupKey] = value;
      }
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

  const isFileProtocol = typeof window !== 'undefined' && window.location.protocol === 'file:';

  if (viewMode === 'pro' && !isFileProtocol) {
    return (
      <div className="flex h-screen flex-col overflow-hidden bg-[#120E19]">
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#008991]/70 bg-[#682C7C] px-3 py-1.5 text-white sm:px-5">
          <div className="flex items-center gap-2.5 text-xs font-semibold">
            <span className="inline-flex h-2 w-2 rounded-full bg-[#F2BB39]" />
            <span className="font-display font-bold">Brum · Archivo Histórico Pro</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Modo de visualización"
              className="flex items-center rounded-lg bg-[#471B56]/90 p-0.5 ring-1 ring-white/20"
            >
              <button
                type="button"
                onClick={() => handleChangeViewMode('basic')}
                className="rounded-md px-2.5 py-1 text-[11px] font-bold text-white/90 transition hover:bg-white/10 hover:text-white"
              >
                <span className="sm:hidden">1 · Básica</span>
                <span className="hidden sm:inline">Opción 1 · Básica</span>
              </button>
              <button
                type="button"
                onClick={() => handleChangeViewMode('insights')}
                className="rounded-md px-2.5 py-1 text-[11px] font-bold text-white/90 transition hover:bg-white/10 hover:text-white"
              >
                <span className="sm:hidden">Insights</span>
                <span className="hidden sm:inline">Insights / DS</span>
              </button>
              <button
                type="button"
                onClick={() => handleChangeViewMode('pro')}
                className="rounded-md bg-[#F2BB39] px-2.5 py-1 text-[11px] font-bold text-[#292035] shadow-xs"
              >
                <span className="sm:hidden">2 · Pro</span>
                <span className="hidden sm:inline">Opción 2 · Pro (17 dic)</span>
              </button>
            </div>

            <a
              href="./pro/"
              target="_blank"
              rel="noreferrer"
              className="hidden rounded-lg bg-white/12 px-2.5 py-1 text-[11px] font-semibold text-white ring-1 ring-white/20 transition hover:bg-white/20 sm:inline-flex"
            >
              Abrir aparte ↗
            </a>
          </div>
        </header>

        <div
          role="note"
          className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-amber-400/40 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-950 sm:px-5 dark:bg-amber-950/90 dark:text-amber-100"
        >
          <span>
            <strong>Corte histórico heredado (no comparable directamente con Opción 1):</strong> conserva datos hasta el <strong>17 dic</strong> (con día parcial), muestra de <strong>671</strong> destacadas (vs. 775 actuales), fechas <strong>UTC</strong> en publicaciones e incluye métricas heredadas de alcance (<code>reach</code>) e impresiones (<code>impressions</code>).
          </span>
          <button
            type="button"
            onClick={() => handleChangeViewMode('insights')}
            className="shrink-0 font-bold text-[#682C7C] underline hover:no-underline dark:text-amber-300"
          >
            Ver Insights actualizados (16 dic) →
          </button>
        </div>

        <iframe
          src="./pro/"
          title="Ecosistema Digital · Versión Avanzada Pro"
          className="min-h-0 w-full flex-1 border-0 bg-white"
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F6FA] text-[#292035] transition-colors dark:bg-[#120E19] dark:text-[#F3F0F8]">
      <div className="z-40 shadow-xs md:sticky md:top-0">
        <Navbar
          viewMode={viewMode}
          onChangeViewMode={handleChangeViewMode}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          dark={dark}
          setDark={setDark}
          presentationMode={presentationMode}
          setPresentationMode={setPresentationMode}
          startDate={analytics.startDate}
          endDate={analytics.endDate}
          dayCount={analytics.dayCount}
          brandCount={snapshot.brands.length}
          profileCount={snapshot.profiles.length}
          onOpenSync={() => setSyncOpen(true)}
        />

        <FilterBar
          periodDays={periodDays}
          setPeriodDays={setPeriodDays}
          customStart={customStart}
          setCustomStart={setCustomStart}
          customEnd={customEnd}
          setCustomEnd={setCustomEnd}
          minDate={analytics.minDate}
          maxDate={analytics.maxDate}
          startDate={analytics.startDate}
          endDate={analytics.endDate}
          prevStartDate={analytics.prevStartDate}
          prevEndDate={analytics.prevEndDate}
          hasComparableHistory={analytics.hasComparableHistory}
          selectedBrands={selectedBrands}
          setSelectedBrands={handleSelectBrandsWithHistory}
          selectedPlatform={selectedPlatform}
          setSelectedPlatform={setSelectedPlatform}
          contentScope={contentScope}
          setContentScope={setContentScope}
          brands={snapshot.brands}
          brandAvatars={brandAvatars}
          presentationMode={presentationMode}
          onResetAll={handleResetAll}
        />
      </div>

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {activeTab === 'overview' && (
          <OverviewTab
            analytics={analytics}
            dark={dark}
            selectedBrands={selectedBrands}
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

        {activeTab === 'trends' && (
          <TrendsTab
            analytics={analytics}
            dark={dark}
            selectedBrands={selectedBrands}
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

        {activeTab === 'formats' && (
          <FormatsTab
            analytics={analytics}
            onSelectTopicAndFormat={(topic, fmt) => {
              setJumpNarrative(topic);
              setJumpFormat(fmt);
              setViewMode('basic');
              setActiveTab('posts');
            }}
            onUpdatePostOverride={handleUpdatePostOverride}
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

      <SyncModal
        open={syncOpen}
        onClose={() => setSyncOpen(false)}
        snapshot={snapshot}
        analytics={analytics}
      />
    </div>
  );
}
