import React from 'react';
import {
  Activity,
  BrainCircuit,
  Compass,
  FileText,
  Info,
  LayoutDashboard,
  Layers,
  Moon,
  Presentation,
  Sun,
  Users,
} from 'lucide-react';
import brumLogo from '../assets/brum-logo.png';
import { formatDateShort } from '../utils/formatters';

const BASIC_TABS = [
  { id: 'overview', label: 'Resumen', icon: LayoutDashboard },
  { id: 'trends', label: 'Tendencias', icon: Activity },
  { id: 'channels', label: 'Canales y Marcas', icon: Users },
  { id: 'posts', label: 'Contenidos', icon: FileText },
  { id: 'formats', label: 'Formatos y Temas', icon: Layers },
];

const ADVANCED_TABS = [
  { id: 'insights', label: 'Insights / Data Science', icon: BrainCircuit },
  { id: 'lab', label: 'Lab Visual (Catálogo)', icon: Compass },
];

export default function Navbar({
  viewMode,
  onChangeViewMode,
  activeTab,
  setActiveTab,
  dark,
  setDark,
  presentationMode,
  setPresentationMode,
  startDate,
  endDate,
  dayCount,
  brandCount,
  profileCount,
  onOpenSync,
}) {
  return (
    <header className="border-b-2 border-[#008991] bg-[#682C7C] text-white shadow-sm">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2.5 sm:px-6 2xl:flex-nowrap">
        {/* Brum Identity */}
        <div className="flex min-w-0 shrink-0 items-center gap-3">
          <img
            src={brumLogo}
            alt="Brum"
            className="h-9 w-auto shrink-0 object-contain sm:h-10"
          />
          <div className="hidden h-7 w-px bg-white/25 sm:block" />
          <div className="hidden min-w-0 sm:block">
            <h1 className="font-display truncate text-sm font-bold leading-tight text-white md:text-base">
              Ecosistema Digital · Santa Catarina Pinula
            </h1>
            <p className="truncate text-[11px] font-medium text-white/85 tabular-nums">
              {formatDateShort(startDate)} – {formatDateShort(endDate)} ({dayCount} días) · {brandCount} marcas · {profileCount} perfiles
            </p>
          </div>
        </div>

        {/* 5 Core Sections (Básica) or Insights/Lab Sections */}
        <nav
          aria-label="Secciones principales"
          className="order-3 flex w-full flex-wrap items-center justify-center gap-1 rounded-xl bg-[#471B56]/80 p-1 sm:flex-nowrap sm:justify-start lg:justify-center 2xl:order-2 2xl:w-auto 2xl:shrink-0"
        >
          {(viewMode === 'insights' || viewMode === 'pro' ? ADVANCED_TABS : BASIC_TABS).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setActiveTab(tab.id)}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-bold transition sm:px-3 sm:py-1.5 sm:text-[13px] ${
                  active
                    ? 'bg-white text-[#682C7C] shadow-xs'
                    : 'text-white/95 hover:bg-white/15 hover:text-white'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 ${
                    active ? 'text-[#008991]' : 'text-[#F2BB39]'
                  }`}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="order-2 flex max-w-full flex-wrap items-center justify-end gap-1.5 2xl:order-3 2xl:flex-nowrap">
          <div
            role="group"
            aria-label="Modo de visualización"
            className="flex shrink-0 items-center rounded-lg bg-[#471B56]/85 p-0.5 ring-1 ring-white/20"
          >
            <button
              type="button"
              aria-pressed={viewMode === 'basic'}
              onClick={() => onChangeViewMode('basic')}
              title="Opción 1: Tablero Ejecutivo Brum (5 secciones · corte 16 dic)"
              className={`rounded-md px-2 py-1 text-[11px] font-bold whitespace-nowrap transition ${
                viewMode === 'basic'
                  ? 'bg-white text-[#682C7C] shadow-xs'
                  : 'text-white/85 hover:text-white'
              }`}
            >
              <span className="sm:hidden">1 · Básica</span>
              <span className="hidden sm:inline">Opción 1 · Básica</span>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'insights'}
              onClick={() => onChangeViewMode('insights')}
              title="Insights, Data Science y Lab Visual sobre el corte actualizado (16 dic)"
              className={`rounded-md px-2 py-1 text-[11px] font-bold whitespace-nowrap transition ${
                viewMode === 'insights'
                  ? 'bg-[#008991] text-white shadow-xs'
                  : 'text-white/85 hover:text-white'
              }`}
            >
              <span className="sm:hidden">Insights</span>
              <span className="hidden sm:inline">Insights / DS</span>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'pro'}
              onClick={() => onChangeViewMode('pro')}
              title="Opción 2: Versión Pro heredada (muestra de 671 destacadas · hasta 17 dic · fechas UTC)"
              className={`rounded-md px-2 py-1 text-[11px] font-bold whitespace-nowrap transition ${
                viewMode === 'pro'
                  ? 'bg-[#F2BB39] text-[#292035] shadow-xs'
                  : 'text-white/85 hover:text-white'
              }`}
            >
              <span className="sm:hidden">2 · Pro</span>
              <span className="hidden sm:inline">Opción 2 · Pro</span>
            </button>
          </div>
          {!presentationMode && (
            <button
              onClick={onOpenSync}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-white/12 px-2.5 py-1.5 text-xs font-semibold text-white ring-1 ring-white/20 transition hover:bg-white/20"
              title="Ver ficha metodológica, cobertura y fecha de extracción"
            >
              <Info className="h-3.5 w-3.5 text-[#F2BB39]" />
              <span className="hidden xl:inline">Ficha · {formatDateShort(endDate)}</span>
            </button>
          )}

          <button
            onClick={() => setPresentationMode(!presentationMode)}
            aria-pressed={presentationMode}
            title={
              presentationMode
                ? 'Salir de modo presentación'
                : 'Modo presentación: oculta controles técnicos para reuniones'
            }
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold ring-1 transition ${
              presentationMode
                ? 'bg-[#F2BB39] text-[#292035] ring-[#F2BB39]'
                : 'bg-white/12 text-white ring-white/20 hover:bg-white/20'
            }`}
          >
            <Presentation className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">
              {presentationMode ? 'Presentación ON' : 'Presentación'}
            </span>
          </button>

          <button
            onClick={() => setDark(!dark)}
            aria-label={dark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/12 text-white ring-1 ring-white/20 transition hover:bg-white/20"
          >
            {dark ? <Sun className="h-4 w-4 text-[#F2BB39]" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}
