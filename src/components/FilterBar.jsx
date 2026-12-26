import React, { useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  CalendarRange,
  ChevronDown,
  ChevronUp,
  Layers,
  Radio,
  RotateCcw,
  SlidersHorizontal,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import {
  ALTERNATE_BRAND_KEYS,
  BRAND_META,
  formatDateShort,
  OFFICIAL_BRAND_KEYS,
  PLATFORM_META,
  SIERO_BRAND_KEY,
} from '../utils/formatters';
import { SocialIcon } from './SocialIcons';
import BrandBadge from './BrandBadge';

const PERIODS = [
  { days: 7, label: '7d' },
  { days: 30, label: '30d' },
  { days: 90, label: '90d' },
  { days: 180, label: '180d' },
  { days: 360, label: '1 año' },
];

const PLATFORMS = ['ALL', 'facebook', 'instagram', 'tiktok', 'twitter'];

export default function FilterBar({
  periodDays,
  setPeriodDays,
  customStart,
  setCustomStart,
  customEnd,
  setCustomEnd,
  minDate,
  maxDate,
  dayCount,
  startDate,
  endDate,
  prevStartDate,
  prevEndDate,
  hasComparableHistory,
  selectedBrands,
  setSelectedBrands,
  selectedPlatform,
  setSelectedPlatform,
  brands = [],
  brandAvatars = {},
  themeAccent = '#662B81',
  lockedSegment = null,
  onResetAll,
}) {
  const [showCustomDates, setShowCustomDates] = useState(false);
  const [brandsOpen, setBrandsOpen] = useState(true);

  const activeSet = useMemo(() => {
    if (!selectedBrands || selectedBrands.length === 0) return null; // null = ALL
    return new Set(selectedBrands);
  }, [selectedBrands]);

  const officialBrands = useMemo(
    () => brands.filter((b) => OFFICIAL_BRAND_KEYS.includes(b.name) || BRAND_META[b.name]?.tier === 'oficial'),
    [brands]
  );
  const alternateBrands = useMemo(
    () => brands.filter((b) => ALTERNATE_BRAND_KEYS.includes(b.name) || BRAND_META[b.name]?.tier === 'alterna'),
    [brands]
  );
  const officialNames = useMemo(() => officialBrands.map((b) => b.name), [officialBrands]);
  const alternateNames = useMemo(() => alternateBrands.map((b) => b.name), [alternateBrands]);
  const officialChannelCount = useMemo(
    () => officialBrands.reduce((s, b) => s + (b.profile_keys?.length || 0), 0),
    [officialBrands]
  );
  const alternateChannelCount = useMemo(
    () => alternateBrands.reduce((s, b) => s + (b.profile_keys?.length || 0), 0),
    [alternateBrands]
  );

  const orderedBrands = useMemo(() => {
    const rank = (b) => ((BRAND_META[b.name]?.tier || 'alterna') === 'oficial' ? 0 : 1);
    return [...brands].sort((a, b) => rank(a) - rank(b));
  }, [brands]);

  const isOnlyOfficials = useMemo(
    () =>
      Boolean(
        activeSet &&
          officialNames.length > 0 &&
          activeSet.size === officialNames.length &&
          officialNames.every((n) => activeSet.has(n))
      ),
    [activeSet, officialNames]
  );

  const isOnlyAlternates = useMemo(
    () =>
      Boolean(
        activeSet &&
          alternateNames.length > 0 &&
          activeSet.size === alternateNames.length &&
          alternateNames.every((n) => activeSet.has(n))
      ),
    [activeSet, alternateNames]
  );

  const toggleOfficialsSegment = () => {
    if (isOnlyOfficials) {
      setSelectedBrands(null);
      return;
    }
    setSelectedBrands(officialNames);
  };

  const toggleAlternatesSegment = () => {
    if (isOnlyAlternates) {
      setSelectedBrands(null);
      return;
    }
    setSelectedBrands(alternateNames);
  };

  const hasSieroBrand = useMemo(() => brands.some((b) => b.name === SIERO_BRAND_KEY), [brands]);

  const sieroExcluded = useMemo(() => {
    if (!hasSieroBrand || !activeSet) return false;
    return !activeSet.has(SIERO_BRAND_KEY);
  }, [activeSet, hasSieroBrand]);

  const toggleExcludeSiero = () => {
    const allNames = brands.map((b) => b.name);
    if (!activeSet) {
      setSelectedBrands(allNames.filter((n) => n !== SIERO_BRAND_KEY));
      return;
    }
    if (sieroExcluded) {
      const next = new Set(activeSet);
      next.add(SIERO_BRAND_KEY);
      if (next.size >= allNames.length) setSelectedBrands(null);
      else setSelectedBrands(Array.from(next));
    } else {
      const next = Array.from(activeSet).filter((n) => n !== SIERO_BRAND_KEY);
      if (next.length === 0) {
        setSelectedBrands(allNames.filter((n) => n !== SIERO_BRAND_KEY));
      } else {
        setSelectedBrands(next);
      }
    }
  };

  const toggleBrandCard = (brandName) => {
    if (!activeSet) {
      setSelectedBrands([brandName]);
      return;
    }
    if (activeSet.size === 1 && activeSet.has(brandName)) {
      setSelectedBrands(null);
      return;
    }
    setSelectedBrands([brandName]);
  };

  const hasFilter = Boolean(activeSet) || selectedPlatform !== 'ALL' || periodDays !== 30;

  return (
    <div className="border-b border-slate-200/70 bg-white/90 backdrop-blur-md dark:border-slate-800/70 dark:bg-slate-900/90">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-4 py-2 sm:px-6">
        {/* Row 1: Period + Networks (Clean Pro pills) + Date badge + Hide/Show Brands */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Period Presets */}
            <div className="flex flex-wrap items-center gap-1 rounded-2xl bg-white p-1.5 shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-800">
              <Calendar className="ml-1.5 mr-1 h-4 w-4 text-slate-400" />
              {PERIODS.map((p) => {
                const active = periodDays === p.days;
                return (
                  <button
                    key={p.days}
                    type="button"
                    onClick={() => {
                      setPeriodDays(p.days);
                      setShowCustomDates(false);
                    }}
                    className={`rounded-xl px-3 py-1.5 font-display text-xs font-bold transition sm:text-sm ${
                      active
                        ? 'text-white shadow-sm'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                    }`}
                    style={active ? { backgroundColor: themeAccent } : undefined}
                  >
                    {p.label}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  if (!customStart) setCustomStart(startDate);
                  if (!customEnd) setCustomEnd(endDate);
                  setShowCustomDates((v) => !v);
                }}
                className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 font-display text-xs font-bold transition sm:text-sm ${
                  periodDays === 'custom' || showCustomDates
                    ? 'bg-[#0092A4] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <CalendarRange className="h-3.5 w-3.5" />
                <span>Fechas</span>
                <ChevronDown
                  className={`h-3 w-3 transition-transform ${showCustomDates ? 'rotate-180' : ''}`}
                />
              </button>
            </div>

            {/* Social Network Filter */}
            <div
              className="flex items-center gap-1 rounded-2xl bg-white p-1.5 shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-800"
              role="group"
              aria-label="Filtrar por red social"
            >
              {PLATFORMS.map((plat) => {
                const active = selectedPlatform === plat;
                if (plat === 'ALL') {
                  return (
                    <button
                      key={plat}
                      type="button"
                      onClick={() => setSelectedPlatform('ALL')}
                      className={`rounded-xl px-3.5 py-1.5 font-display text-xs font-bold transition sm:text-sm ${
                        active
                          ? 'text-white shadow-sm'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                      }`}
                      style={active ? { backgroundColor: themeAccent } : undefined}
                    >
                      Todas
                    </button>
                  );
                }
                const meta = PLATFORM_META[plat] || {};
                return (
                  <button
                    key={plat}
                    type="button"
                    onClick={() => setSelectedPlatform(active ? 'ALL' : plat)}
                    title={meta.label || plat}
                    aria-label={meta.label || plat}
                    className={`flex h-8 w-10 items-center justify-center rounded-xl transition ${
                      active
                        ? 'bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-900'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <SocialIcon
                      platform={plat}
                      className="h-4 w-4 sm:h-5 sm:w-5"
                      brandColor={!active}
                      color={active ? 'currentColor' : undefined}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right side: Siero indicator if excluded + Date badge + Ocultar marcas + Restablecer */}
          <div className="flex flex-wrap items-center gap-2">
            {sieroExcluded && (
              <button
                type="button"
                onClick={toggleExcludeSiero}
                title="Haz clic para volver a incluir los 4 canales de Sebastián Siero"
                className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-800 ring-1 ring-amber-400/50 transition hover:bg-amber-500/25 dark:text-amber-200"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Sin Sebastián Siero · Incluir</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowCustomDates((v) => !v)}
              className="inline-flex items-center gap-2 rounded-2xl bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs ring-1 ring-slate-200/80 transition hover:ring-[#0092A4]/50 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-800"
              title={
                hasComparableHistory
                  ? `Comparado contra ${formatDateShort(prevStartDate)} – ${formatDateShort(prevEndDate)}`
                  : 'Sin histórico comparable completo'
              }
            >
              <CalendarRange className="h-4 w-4 text-[#0092A4]" />
              <span className="tabular-nums text-[13px] font-bold">
                {formatDateShort(startDate)} – {formatDateShort(endDate)}
              </span>
              <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500 tabular-nums dark:bg-slate-800 dark:text-slate-300">
                {dayCount} días
              </span>
            </button>

            <button
              type="button"
              onClick={() => setBrandsOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs ring-1 ring-slate-200/80 transition hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-800"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#662B81] dark:text-purple-300" />
              <span>{brandsOpen ? 'Ocultar marcas' : 'Mostrar marcas'}</span>
              {brandsOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>

            {hasFilter && (
              <button
                type="button"
                onClick={onResetAll}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-bold text-[#662B81] transition hover:bg-purple-50 dark:text-purple-300 dark:hover:bg-purple-950/50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restablecer
              </button>
            )}
          </div>
        </div>

        {/* Expandable Custom Date Range Panel */}
        {showCustomDates && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-[#0092A4]/30 dark:bg-slate-900 dark:ring-[#00C2D6]/30">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <label htmlFor="date-from" className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Desde
                </label>
                <input
                  id="date-from"
                  type="date"
                  min={minDate}
                  max={customEnd || maxDate}
                  value={customStart || startDate}
                  onChange={(e) => {
                    if (!e.target.value) return;
                    setCustomStart(e.target.value);
                    if (!customEnd) setCustomEnd(endDate || maxDate);
                    setPeriodDays('custom');
                  }}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#0092A4] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="date-to" className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Hasta
                </label>
                <input
                  id="date-to"
                  type="date"
                  min={customStart || minDate}
                  max={maxDate}
                  value={customEnd || endDate}
                  onChange={(e) => {
                    if (!e.target.value) return;
                    setCustomEnd(e.target.value);
                    if (!customStart) setCustomStart(startDate || minDate);
                    setPeriodDays('custom');
                  }}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#0092A4] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            </div>
            <span className="text-[11px] text-slate-400">
              Disponible: {formatDateShort(minDate)} – {formatDateShort(maxDate)}
            </span>
          </div>
        )}

        {/* Brands Section: Segment filters (Oficiales vs Alternas) + Siero Exclusion Toggle + Clean 5x2 Brand Grid */}
        {brandsOpen && (
          <div className="flex flex-col gap-1.5 border-t border-slate-200/60 pt-2 dark:border-slate-800/70">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {(!lockedSegment || lockedSegment === 'oficiales') && (
                  <button
                    type="button"
                    aria-pressed={lockedSegment === 'oficiales' ? !activeSet : isOnlyOfficials}
                    onClick={lockedSegment === 'oficiales' ? () => setSelectedBrands(null) : toggleOfficialsSegment}
                    title="Filtrar solo las 6 marcas oficiales e institucionales (20 canales activos en el monitoreo)"
                    className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-extrabold transition shadow-xs sm:text-[13px] ${
                      (lockedSegment === 'oficiales' ? !activeSet : isOnlyOfficials)
                        ? 'bg-[#008991] text-white ring-2 ring-[#008991]/45 hover:bg-[#00737A]'
                        : 'bg-[#008991]/10 text-[#006F76] ring-1 ring-[#008991]/30 hover:bg-[#008991]/15 dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-500/35'
                    }`}
                  >
                    <Building2 className="h-4 w-4 shrink-0" />
                    <span>
                      Oficiales / Institucionales ({officialBrands.length} · {officialChannelCount} canales)
                    </span>
                  </button>
                )}

                {(!lockedSegment || lockedSegment === 'alternas') && (
                  <button
                    type="button"
                    aria-pressed={lockedSegment === 'alternas' ? !activeSet : isOnlyAlternates}
                    onClick={lockedSegment === 'alternas' ? () => setSelectedBrands(null) : toggleAlternatesSegment}
                    title="Filtrar solo las 3 marcas de cuentas alternas, fandoms y medios (20 canales)"
                    className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-extrabold transition shadow-xs sm:text-[13px] ${
                      (lockedSegment === 'alternas' ? !activeSet : isOnlyAlternates)
                        ? 'bg-[#D97706] text-white ring-2 ring-amber-500/45 hover:bg-[#B45309]'
                        : 'bg-amber-500/10 text-amber-800 ring-1 ring-amber-500/30 hover:bg-amber-500/15 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/35'
                    }`}
                  >
                    <Radio className="h-4 w-4 shrink-0" />
                    <span>
                      Cuentas Alternas ({alternateBrands.length} · {alternateChannelCount} canales)
                    </span>
                  </button>
                )}

                {hasSieroBrand && (
                  <button
                    type="button"
                    aria-pressed={sieroExcluded}
                    onClick={toggleExcludeSiero}
                    title={
                      sieroExcluded
                        ? 'Volver a incluir los 4 canales oficiales de Sebastián Siero'
                        : 'Excluir a Sebastián Siero (4 canales) para analizar el resto del ecosistema sin distorsiones'
                    }
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition shadow-xs sm:text-[13px] ${
                      sieroExcluded
                        ? 'bg-amber-500 text-[#292035] ring-2 ring-amber-600/50 hover:bg-amber-400'
                        : 'bg-[#662B81] text-white ring-1 ring-[#662B81] hover:bg-[#552266]'
                    }`}
                  >
                    {sieroExcluded ? (
                      <UserPlus className="h-4 w-4 shrink-0" />
                    ) : (
                      <UserMinus className="h-4 w-4 shrink-0 text-[#F2BB39]" />
                    )}
                    <span>
                      {sieroExcluded
                        ? 'Incluir a Sebastián Siero (4 canales)'
                        : 'Excluir a Sebastián Siero (4 canales)'}
                    </span>
                  </button>
                )}
              </div>

              <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                {sieroExcluded
                  ? `Mostrando ${activeSet?.size || Math.max(brands.length - 1, 1)} marcas sin Sebastián Siero · comparando vs. periodo previo`
                  : isOnlyOfficials || (lockedSegment === 'oficiales' && !activeSet)
                    ? `Mostrando ${officialBrands.length} marcas oficiales (${officialChannelCount} canales)`
                    : isOnlyAlternates || (lockedSegment === 'alternas' && !activeSet)
                      ? `Mostrando ${alternateBrands.length} marcas alternas (${alternateChannelCount} canales)`
                      : hasComparableHistory
                        ? `Comparado vs. ${formatDateShort(prevStartDate)} – ${formatDateShort(prevEndDate)}`
                        : 'Sin histórico comparable'}
              </span>
            </div>

            <div className={`grid grid-cols-2 gap-1.5 sm:grid-cols-3 ${lockedSegment === 'alternas' ? 'lg:grid-cols-4' : 'lg:grid-cols-5'}`}>
              <button
                type="button"
                onClick={() => setSelectedBrands(null)}
                className={`group flex items-center gap-2.5 rounded-xl px-3 py-1.5 text-left transition ${
                  !activeSet
                    ? 'text-white shadow-sm'
                    : 'bg-white/85 text-slate-800 ring-1 ring-slate-200/80 hover:bg-white hover:ring-slate-300 dark:bg-slate-900/75 dark:text-slate-100 dark:ring-slate-800'
                }`}
                style={!activeSet ? { backgroundColor: themeAccent } : undefined}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-2 ${
                    !activeSet
                      ? 'bg-white/20 text-white ring-white/40'
                      : 'bg-[#662B81]/10 text-[#662B81] ring-[#662B81]/20 dark:bg-purple-500/20 dark:text-purple-300'
                  }`}
                >
                  <Layers className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-[13px] font-bold leading-tight sm:text-sm">
                    {lockedSegment === 'oficiales'
                      ? 'Todas las oficiales'
                      : lockedSegment === 'alternas'
                        ? 'Todas las alternas'
                        : 'Todas las marcas'}
                  </span>
                  <span
                    className={`block text-[11px] font-medium tabular-nums ${
                      !activeSet ? 'text-white/85' : 'text-slate-400'
                    }`}
                  >
                    {brands.length} marcas · {officialChannelCount + alternateChannelCount} canales
                  </span>
                </span>
              </button>

              {orderedBrands.map((b) => {
                const meta = BRAND_META[b.name] || { short: b.name, color: '#64748b', tierLabel: 'Alterna', tier: 'alterna' };
                const isSelected = Boolean(activeSet && activeSet.has(b.name));
                const isExcluded = Boolean(activeSet && !activeSet.has(b.name));
                const isOfficial = meta.tier === 'oficial';
                return (
                  <button
                    key={b.name}
                    type="button"
                    onClick={() => toggleBrandCard(b.name)}
                    title={`${b.name} (${meta.tierLabel}) · ${b.profile_keys.length} canales${isExcluded ? ' (excluida actualmente)' : ''}`}
                    className={`group flex items-center gap-2.5 rounded-xl px-3 py-1.5 text-left transition ${
                      isSelected
                        ? 'text-white shadow-sm'
                        : isExcluded
                          ? 'bg-slate-100/75 text-slate-400 opacity-55 ring-1 ring-slate-200/60 hover:opacity-95 dark:bg-slate-800/40 dark:text-slate-500 dark:ring-slate-800'
                          : 'bg-white/85 text-slate-800 ring-1 ring-slate-200/80 hover:bg-white hover:ring-slate-300 dark:bg-slate-900/75 dark:text-slate-100 dark:ring-slate-800'
                    }`}
                    style={isSelected ? { backgroundColor: meta.color } : undefined}
                  >
                    <BrandBadge
                      brand={b.name}
                      avatarUrl={brandAvatars[b.name]}
                      size="md"
                      active={isSelected}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display text-[13px] font-bold leading-tight sm:text-sm">
                        {meta.short}
                      </span>
                      <span
                        className={`flex items-center gap-1.5 text-[11px] font-medium tabular-nums ${
                          isSelected ? 'text-white/85' : 'text-slate-400'
                        }`}
                      >
                        <span>
                          {b.profile_keys.length} {b.profile_keys.length === 1 ? 'canal' : 'canales'}
                        </span>
                        <span
                          className={`inline-flex rounded px-1 py-0.25 text-[9px] font-bold uppercase tracking-wide ${
                            isSelected
                              ? 'bg-white/20 text-white'
                              : isOfficial
                                ? 'bg-[#008991]/10 text-[#00737A] dark:bg-teal-500/15 dark:text-teal-300'
                                : 'bg-amber-500/12 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                          }`}
                        >
                          {meta.tierLabel}
                        </span>
                        {isExcluded ? '· excl.' : ''}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
