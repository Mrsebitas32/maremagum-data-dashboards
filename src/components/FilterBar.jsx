import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CalendarRange,
  Check,
  ChevronDown,
  Filter,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import {
  BRAND_META,
  BRAND_QUICK_GROUPS,
  formatDateShort,
  PLATFORM_META,
} from '../utils/formatters';
import { SocialIcon } from './SocialIcons';
import BrandBadge from './BrandBadge';

const PERIODS = [
  { days: 7, label: '7 días' },
  { days: 30, label: '30 días' },
  { days: 90, label: '90 días' },
];

const EXTRA_PERIODS = [
  { days: 180, label: '180 días' },
  { days: 360, label: '360 días (1 año)' },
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
  startDate,
  endDate,
  prevStartDate,
  prevEndDate,
  hasComparableHistory,
  selectedBrands,
  setSelectedBrands,
  selectedPlatform,
  setSelectedPlatform,
  contentScope,
  setContentScope,
  brands = [],
  brandAvatars = {},
  presentationMode = false,
  onResetAll,
}) {
  const [showCustomDates, setShowCustomDates] = useState(false);
  const [brandPopoverOpen, setBrandPopoverOpen] = useState(false);
  const [brandSearch, setBrandSearch] = useState('');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const popoverRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setBrandPopoverOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setBrandPopoverOpen(false);
        setShowCustomDates(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const activeSet = useMemo(() => {
    if (!selectedBrands || selectedBrands.length === 0) return null; // null = ALL
    return new Set(selectedBrands);
  }, [selectedBrands]);

  const activeQuickGroupId = useMemo(() => {
    if (!activeSet) return 'ALL';
    for (const grp of BRAND_QUICK_GROUPS) {
      if (!grp.brands) continue;
      if (grp.brands.length === activeSet.size && grp.brands.every((b) => activeSet.has(b))) {
        return grp.id;
      }
    }
    return 'CUSTOM';
  }, [activeSet]);

  const filteredBrandsForPopover = useMemo(() => {
    const q = brandSearch.trim().toLowerCase();
    return brands.filter((b) => {
      if (!q) return true;
      const meta = BRAND_META[b.name];
      return `${b.name} ${meta?.short || ''}`.toLowerCase().includes(q);
    });
  }, [brands, brandSearch]);

  const toggleSingleBrand = (brandName) => {
    if (!activeSet) {
      // Transition from ALL -> select ONLY clicked brand
      setSelectedBrands([brandName]);
      return;
    }
    const next = new Set(activeSet);
    if (next.has(brandName)) next.delete(brandName);
    else next.add(brandName);
    if (next.size === 0 || next.size === brands.length) setSelectedBrands(null);
    else setSelectedBrands(Array.from(next));
  };

  const brandSummaryLabel = useMemo(() => {
    if (!activeSet) return `Marcas (${brands.length}) · Todas`;
    if (activeQuickGroupId === 'NON_CORE') return 'Sin Siero ni Municipalidad (7)';
    if (activeSet.size === 1) {
      const only = Array.from(activeSet)[0];
      return BRAND_META[only]?.short || only;
    }
    return `${activeSet.size} de ${brands.length} marcas`;
  }, [activeSet, activeQuickGroupId, brands.length]);

  const hasFilter =
    Boolean(activeSet) ||
    selectedPlatform !== 'ALL' ||
    periodDays !== 30 ||
    contentScope !== 'activity';

  return (
    <div className="border-b border-[#E5E0EB] bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-4 py-2.5 sm:px-6">
        {/* Row 1: Period + Networks + Scope + Comparison summary */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {/* Period Presets */}
            <div className="flex items-center gap-1 rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] p-1 dark:border-slate-800 dark:bg-slate-800/70">
              <Calendar className="ml-1.5 mr-0.5 h-3.5 w-3.5 text-[#635C72] dark:text-slate-400" />
              {PERIODS.map((p) => {
                const active = periodDays === p.days;
                return (
                  <button
                    key={p.days}
                    onClick={() => {
                      setPeriodDays(p.days);
                      setShowCustomDates(false);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                      active
                        ? 'bg-[#682C7C] text-white shadow-xs'
                        : 'text-[#635C72] hover:bg-white hover:text-[#292035] dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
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
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  periodDays === 'custom' || periodDays > 90 || showCustomDates
                    ? 'bg-[#008991] text-white shadow-xs'
                    : 'text-[#635C72] hover:bg-white hover:text-[#292035] dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                <CalendarRange className="h-3.5 w-3.5" />
                <span>
                  {periodDays === 'custom'
                    ? 'Personalizado'
                    : periodDays === 180
                      ? '180 días'
                      : periodDays >= 360
                        ? '1 año'
                        : 'Rango'}
                </span>
                <ChevronDown className={`h-3 w-3 transition-transform ${showCustomDates ? 'rotate-180' : ''}`} />
              </button>
            </div>

            {/* Social Network Selector */}
            <div
              className="flex items-center gap-1 rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] p-1 dark:border-slate-800 dark:bg-slate-800/70"
              role="group"
              aria-label="Filtrar por red social"
            >
              {PLATFORMS.map((plat) => {
                const active = selectedPlatform === plat;
                if (plat === 'ALL') {
                  return (
                    <button
                      key={plat}
                      onClick={() => setSelectedPlatform('ALL')}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                        active
                          ? 'bg-[#682C7C] text-white shadow-xs'
                          : 'text-[#635C72] hover:bg-white hover:text-[#292035] dark:text-slate-300 dark:hover:bg-slate-700'
                      }`}
                    >
                      Todas
                    </button>
                  );
                }
                const meta = PLATFORM_META[plat] || {};
                return (
                  <button
                    key={plat}
                    onClick={() => setSelectedPlatform(active ? 'ALL' : plat)}
                    title={meta.label}
                    aria-label={meta.label}
                    className={`flex h-7 w-8 items-center justify-center rounded-lg transition ${
                      active
                        ? 'bg-[#292035] text-white shadow-xs dark:bg-white dark:text-[#292035]'
                        : 'hover:bg-white dark:hover:bg-slate-700'
                    }`}
                  >
                    <SocialIcon
                      platform={plat}
                      className="h-4 w-4"
                      brandColor={!active}
                      color={active ? 'currentColor' : undefined}
                    />
                  </button>
                );
              })}
            </div>

            {/* Scope Toggle: Two Questions Clearly Separated */}
            {!presentationMode && (
              <div
                className="hidden items-center gap-1 rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] p-1 md:flex dark:border-slate-800 dark:bg-slate-800/70"
                role="group"
                aria-label="Alcance del análisis"
              >
                <button
                  onClick={() => setContentScope('activity')}
                  title="Todas las publicaciones registradas en las cuentas monitoreadas"
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    contentScope === 'activity'
                      ? 'bg-white text-[#682C7C] shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-[#635C72] hover:text-[#292035] dark:text-slate-400'
                  }`}
                >
                  Actividad de perfiles
                </button>
                <button
                  onClick={() => setContentScope('pertinent')}
                  title="Únicamente piezas etiquetadas como pertinentes a Siero o Santa Catarina Pinula"
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    contentScope === 'pertinent'
                      ? 'bg-[#008991] text-white shadow-xs'
                      : 'text-[#635C72] hover:text-[#292035] dark:text-slate-400'
                  }`}
                >
                  Sobre Siero o SCP
                </button>
              </div>
            )}

            {/* Mobile secondary filter toggle */}
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E5E0EB] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#292035] sm:hidden dark:border-slate-800 dark:bg-slate-800 dark:text-slate-200"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filtros
            </button>
          </div>

          {/* Comparison summary + Reset */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#635C72] dark:text-slate-400">
            <span className="tabular-nums">
              <strong className="text-[#292035] dark:text-slate-200">
                {formatDateShort(startDate)} – {formatDateShort(endDate)}
              </strong>{' '}
              ·{' '}
              {hasComparableHistory
                ? `vs. ${formatDateShort(prevStartDate)} – ${formatDateShort(prevEndDate)}`
                : 'Sin histórico comparable'}
            </span>
            {hasFilter && (
              <button
                onClick={onResetAll}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-[#682C7C] hover:bg-purple-50 dark:text-purple-300 dark:hover:bg-purple-950/40"
              >
                <RotateCcw className="h-3 w-3" />
                Restablecer
              </button>
            )}
          </div>
        </div>

        {/* Custom Range Drawer */}
        {showCustomDates && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#008991]/35 bg-[#F7F6FA] p-2.5 dark:border-teal-700/50 dark:bg-slate-800/80">
            <div className="flex flex-wrap items-center gap-2">
              {EXTRA_PERIODS.map((ep) => (
                <button
                  key={ep.days}
                  onClick={() => {
                    setPeriodDays(ep.days);
                    setShowCustomDates(false);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                    periodDays === ep.days
                      ? 'bg-[#008991] text-white'
                      : 'bg-white text-[#635C72] ring-1 ring-[#E5E0EB] hover:text-[#292035] dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700'
                  }`}
                >
                  {ep.label}
                </button>
              ))}
              <div className="mx-1 h-4 w-px bg-[#E5E0EB] dark:bg-slate-700" />
              <label htmlFor="date-from" className="text-xs font-semibold text-[#635C72] dark:text-slate-300">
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
                className="rounded-lg border border-[#E5E0EB] bg-white px-2.5 py-1 text-xs font-semibold text-[#292035] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <label htmlFor="date-to" className="text-xs font-semibold text-[#635C72] dark:text-slate-300">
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
                className="rounded-lg border border-[#E5E0EB] bg-white px-2.5 py-1 text-xs font-semibold text-[#292035] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <span className="text-[11px] text-[#635C72] dark:text-slate-400">
              Cobertura disponible: {formatDateShort(minDate)} – {formatDateShort(maxDate)}
            </span>
          </div>
        )}

        {/* Row 2: Quick Brand Groups + Searchable Multi-Select Marcas (9) */}
        <div
          className={`${
            mobileFiltersOpen ? 'flex' : 'hidden sm:flex'
          } flex-wrap items-center justify-between gap-2 border-t border-[#E5E0EB]/80 pt-2 dark:border-slate-800`}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {BRAND_QUICK_GROUPS.map((grp) => {
              const active = activeQuickGroupId === grp.id;
              return (
                <button
                  key={grp.id}
                  onClick={() => setSelectedBrands(grp.brands ? [...grp.brands] : null)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    active
                      ? grp.id === 'NON_CORE'
                        ? 'bg-[#008991] text-white shadow-xs'
                        : 'bg-[#682C7C] text-white shadow-xs'
                      : 'bg-[#F7F6FA] text-[#635C72] ring-1 ring-[#E5E0EB] hover:bg-white hover:text-[#292035] dark:bg-slate-800/70 dark:text-slate-300 dark:ring-slate-700'
                  }`}
                >
                  {grp.label}
                </button>
              );
            })}

            {/* Multi-select Marcas (9) popover */}
            <div className="relative" ref={popoverRef}>
              <button
                type="button"
                onClick={() => setBrandPopoverOpen((v) => !v)}
                aria-expanded={brandPopoverOpen}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold ring-1 transition ${
                  activeSet && activeQuickGroupId === 'CUSTOM'
                    ? 'bg-[#682C7C] text-white ring-[#682C7C]'
                    : 'bg-white text-[#292035] ring-[#E5E0EB] hover:ring-[#682C7C]/50 dark:bg-slate-800 dark:text-white dark:ring-slate-700'
                }`}
              >
                <Filter className="h-3.5 w-3.5" />
                <span>{brandSummaryLabel}</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </button>

              {brandPopoverOpen && (
                <div className="absolute left-0 top-full z-50 mt-2 w-80 rounded-2xl border border-[#E5E0EB] bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  <div className="relative mb-2">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={brandSearch}
                      onChange={(e) => setBrandSearch(e.target.value)}
                      placeholder="Buscar entre las 9 marcas..."
                      className="w-full rounded-lg border border-[#E5E0EB] bg-[#F7F6FA] py-1.5 pl-8 pr-2.5 text-xs text-[#292035] outline-none focus:border-[#682C7C] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>

                  <div className="mb-2 flex items-center justify-between text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setSelectedBrands(null)}
                      className="text-[#682C7C] hover:underline dark:text-purple-300"
                    >
                      Seleccionar todas
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedBrands(
                          BRAND_QUICK_GROUPS.find((g) => g.id === 'NON_CORE').brands
                        )
                      }
                      className="text-[#008991] hover:underline dark:text-teal-300"
                    >
                      Sin Siero ni Muni
                    </button>
                  </div>

                  <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
                    {filteredBrandsForPopover.map((b) => {
                      const meta = BRAND_META[b.name] || { short: b.name, color: '#64748b' };
                      const checked = !activeSet || activeSet.has(b.name);
                      return (
                        <button
                          key={b.name}
                          type="button"
                          onClick={() => toggleSingleBrand(b.name)}
                          className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition ${
                            checked
                              ? 'bg-[#F7F6FA] text-[#292035] dark:bg-slate-800 dark:text-white'
                              : 'text-[#635C72] opacity-65 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                checked
                                  ? 'border-[#682C7C] bg-[#682C7C] text-white'
                                  : 'border-slate-300 dark:border-slate-600'
                              }`}
                            >
                              {checked && <Check className="h-3 w-3" />}
                            </span>
                            <BrandBadge brand={b.name} avatarUrl={brandAvatars[b.name]} size="xs" />
                            <span className="truncate font-semibold">{meta.short}</span>
                          </span>
                          <span className="ml-2 shrink-0 text-[11px] tabular-nums text-slate-400">
                            {b.profile_keys.length} perf.
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Mobile scope switch when opened */}
          <div className="flex w-full items-center gap-1 pt-1 md:hidden">
            <button
              onClick={() => setContentScope('activity')}
              className={`flex-1 rounded-lg py-1 text-xs font-semibold ${
                contentScope === 'activity'
                  ? 'bg-[#682C7C] text-white'
                  : 'bg-[#F7F6FA] text-[#635C72] dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              Actividad de perfiles
            </button>
            <button
              onClick={() => setContentScope('pertinent')}
              className={`flex-1 rounded-lg py-1 text-xs font-semibold ${
                contentScope === 'pertinent'
                  ? 'bg-[#008991] text-white'
                  : 'bg-[#F7F6FA] text-[#635C72] dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              Sobre Siero o SCP
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
