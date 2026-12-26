import React from 'react';
import {
  Activity,
  BrainCircuit,
  CalendarCheck2,
  Compass,
  LayoutDashboard,
  Layers,
  Lock,
  MessageSquareText,
  Moon,
  Palette,
  Presentation,
  Printer,
  Sparkles,
  Sun,
  Users,
} from 'lucide-react';
import brumLogo from '../assets/brum-logo.png';
import { formatDateShort } from '../utils/formatters';

const TABS = [
  { id: 'overview', label: 'Resumen', icon: LayoutDashboard, color: 'text-cyan-400' },
  { id: 'insights', label: 'Insights', icon: BrainCircuit, color: 'text-sky-400' },
  { id: 'trends', label: 'Tendencias', icon: Activity, color: 'text-emerald-400' },
  { id: 'lab', label: 'Lab Visual', icon: Compass, color: 'text-purple-400' },
  { id: 'formats', label: 'Formatos', icon: Layers, color: 'text-indigo-400' },
  { id: 'channels', label: 'Canales', icon: Users, color: 'text-amber-400' },
  { id: 'posts', label: 'Top Posts', icon: MessageSquareText, color: 'text-rose-400' },
];

export const THEME_PRESETS = [
  {
    id: 'brum',
    label: 'Brum Morado',
    accent: '#662B81',
    headerBg: 'linear-gradient(135deg, #662B81 0%, #43195a 100%)',
    lightBg: 'bg-[#F7F4F9]',
    darkBg: 'dark:bg-[#100917]',
  },
  {
    id: 'indigo',
    label: 'SaaS Índigo',
    accent: '#6366f1',
    headerBg: 'linear-gradient(135deg, #43195a 0%, #312e81 100%)',
    lightBg: 'bg-slate-50',
    darkBg: 'dark:bg-[#090d16]',
  },
  {
    id: 'neon',
    label: 'Sala Neón',
    accent: '#06b6d4',
    headerBg: 'linear-gradient(135deg, #1e1b4b 0%, #0f172a 100%)',
    lightBg: 'bg-cyan-50/30',
    darkBg: 'dark:bg-[#050814]',
  },
  {
    id: 'arena',
    label: 'Editorial Arena',
    accent: '#d97706',
    headerBg: 'linear-gradient(135deg, #5b2178 0%, #7c2d12 100%)',
    lightBg: 'bg-[#faf7f2]',
    darkBg: 'dark:bg-[#12100e]',
  },
];

export default function Navbar({
  activeTab,
  setActiveTab,
  dark,
  setDark,
  themePreset = 'brum',
  setThemePreset,
  presentationMode,
  setPresentationMode,
  endDate,
  brandCount,
  onOpenBrumAi,
  onLock,
}) {
  const activePreset = THEME_PRESETS.find((t) => t.id === themePreset) || THEME_PRESETS[0];

  const cycleTheme = () => {
    if (!setThemePreset) return;
    const idx = THEME_PRESETS.findIndex((t) => t.id === themePreset);
    const next = THEME_PRESETS[(idx + 1) % THEME_PRESETS.length];
    setThemePreset(next.id);
    if (next.id === 'neon') setDark(true);
    if (next.id === 'arena' || next.id === 'brum') setDark(false);
  };

  return (
    <header
      className="border-b-2 border-[#0092A4] text-white shadow-lg shadow-purple-950/15 backdrop-blur-xl"
      style={{ background: activePreset.headerBg }}
    >
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2.5 px-4 py-2 sm:px-6 lg:flex-nowrap">
        {/* Large Official BRUM Logo */}
        <div className="flex shrink-0 items-center gap-3">
          <img
            src={brumLogo}
            alt="Brum · Comunicación política y digital"
            className="h-10 w-auto shrink-0 object-contain sm:h-12"
          />
          <div className="hidden h-8 w-px bg-white/20 2xl:block" />
          <div className="hidden 2xl:block">
            <h1 className="font-display text-[14px] font-bold leading-tight tracking-tight text-white">
              Ecosistema Digital
            </h1>
            <p className="text-[11px] font-medium text-purple-100/80">
              Santa Catarina Pinula · {brandCount || 9} marcas
            </p>
          </div>
        </div>

        {/* Center Tabs — rounded-full Pro pill bar with distinct colored section icons */}
        <nav
          aria-label="Secciones principales"
          className="no-print order-3 flex w-full items-center gap-1 overflow-x-auto rounded-full bg-[#1C0B28]/75 p-1.5 shadow-inner backdrop-blur-md lg:order-2 lg:w-auto lg:shrink-0"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setActiveTab(tab.id)}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 font-display text-xs font-bold transition-all sm:text-[13px] ${
                  active
                    ? 'bg-gradient-to-r from-[#00B4D8] to-[#0092A4] text-white shadow-md shadow-cyan-500/25'
                    : 'text-slate-100/90 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-white' : tab.color
                  }`}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Controls — BRUM AI + Palette + Corte + PDF + Presentación + Theme */}
        <div className="order-2 flex shrink-0 items-center gap-1.5 lg:order-3">
          {!presentationMode && onOpenBrumAi && (
            <button
              type="button"
              onClick={onOpenBrumAi}
              title="Abrir analista estratégico BRUM AI"
              aria-label="Abrir analista estratégico BRUM AI"
              className="no-print inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-[#00B4D8] to-[#008991] px-3 text-xs font-extrabold text-white shadow-md shadow-cyan-950/30 ring-1 ring-white/30 transition hover:brightness-110"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#F2BB39]" />
              <span>BRUM AI</span>
            </button>
          )}

          {!presentationMode && setThemePreset && (
            <button
              type="button"
              onClick={cycleTheme}
              className="no-print flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/20 transition hover:bg-white/20"
              title={`Estilo visual: ${activePreset.label} (clic para cambiar colores)`}
              aria-label={`Cambiar paleta de colores (actual: ${activePreset.label})`}
            >
              <Palette className="h-4 w-4 text-[#FFC000]" />
            </button>
          )}

          {!presentationMode && (
            <span
              className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-white/10 px-2.5 text-xs font-semibold text-white ring-1 ring-white/20"
              title={`Último día completo incluido: ${formatDateShort(endDate)}`}
            >
              <CalendarCheck2 className="h-3.5 w-3.5 text-teal-300" />
              <span className="tabular-nums">Corte: {formatDateShort(endDate)}</span>
            </span>
          )}

          {!presentationMode && (
            <button
              type="button"
              onClick={() => window.print()}
              aria-label="Exportar vista a PDF o imprimir"
              title="Exportar vista actual como PDF o imprimir"
              className="no-print inline-flex h-9 w-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-white/10 text-xs font-semibold text-white ring-1 ring-white/20 transition hover:bg-white/20 2xl:w-auto 2xl:px-3"
            >
              <Printer className="h-4 w-4 text-cyan-200" />
              <span className="hidden 2xl:inline">PDF</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setPresentationMode(!presentationMode)}
            aria-pressed={presentationMode}
            title={
              presentationMode
                ? 'Salir de modo presentación'
                : 'Modo presentación: oculta controles técnicos para reuniones'
            }
            className={`no-print inline-flex h-9 w-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full text-xs font-semibold ring-1 transition 2xl:w-auto 2xl:px-3 ${
              presentationMode
                ? 'bg-[#F2BB39] text-[#292035] ring-[#F2BB39]'
                : 'bg-white/10 text-white ring-white/20 hover:bg-white/20'
            }`}
          >
            <Presentation className="h-3.5 w-3.5" />
            <span className="hidden 2xl:inline">
              {presentationMode ? 'Presentación ON' : 'Presentación'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setDark(!dark)}
            aria-label={dark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
            className="no-print flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/20 transition hover:bg-white/20"
          >
            {dark ? <Sun className="h-4 w-4 text-[#F2BB39]" /> : <Moon className="h-4 w-4" />}
          </button>

          {onLock && (
            <button
              type="button"
              onClick={onLock}
              aria-label="Bloquear reporte y cerrar sesión"
              title="Bloquear reporte (pedir contraseña de nuevo)"
              className="no-print flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/20 transition hover:bg-rose-500/30 hover:ring-rose-300/50"
            >
              <Lock className="h-4 w-4 text-purple-100" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
