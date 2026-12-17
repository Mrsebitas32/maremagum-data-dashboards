import React, { useEffect, useMemo, useState } from 'react';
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
import SyncModal from './components/SyncModal';
import { computeAnalytics } from './utils/analytics';

const VALID_TABS = ['overview', 'insights', 'trends', 'lab', 'formats', 'channels', 'posts'];

function parseUrlParams() {
  if (typeof window === 'undefined') return {};
  const sp = new URLSearchParams(window.location.search);
  const tab = sp.get('tab');
  const periodRaw = sp.get('period');
  const brandsRaw = sp.get('brands');
  const platform = sp.get('platform');
  const scope = sp.get('scope');
  const start = sp.get('start') || '';
  const end = sp.get('end') || '';
  return {
    tab: VALID_TABS.includes(tab) ? tab : 'overview',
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
  const [syncOpen, setSyncOpen] = useState(false);
  const [jumpNarrative, setJumpNarrative] = useState('ALL');
  const [jumpFormat, setJumpFormat] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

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
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams();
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
  }, [activeTab, periodDays, customStart, customEnd, selectedBrands, selectedPlatform, contentScope]);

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

  const handleSelectBrandsWithHistory = (nextBrands) => {
    const normalized = Array.isArray(nextBrands) && nextBrands.length > 0 ? nextBrands : null;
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

  return (
    <div className={`min-h-screen ${activeTheme.lightBg} text-[#292035] transition-colors ${activeTheme.darkBg} dark:text-[#F3F0F8]`}>
      <div className="z-40 shadow-xs md:sticky md:top-0">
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

      <SyncModal
        open={syncOpen}
        onClose={() => setSyncOpen(false)}
        snapshot={snapshot}
        analytics={analytics}
      />
    </div>
  );
}
