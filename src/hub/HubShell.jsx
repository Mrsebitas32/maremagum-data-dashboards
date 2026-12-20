import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart2,
  Home,
  Radio,
  ShieldCheck,
} from 'lucide-react';
import App from '../App.jsx';
import SocialListeningApp from '../listening/SocialListeningApp.jsx';
import brumLogo from '../assets/brum-logo.png';

function resolveInitialModule() {
  if (typeof window === 'undefined') return 'hub';
  const hash = (window.location.hash || '').toLowerCase();
  if (hash === '#/escucha' || hash === '#escucha' || hash === '#/listening' || hash === '#listening') {
    return 'listening';
  }
  if (hash === '#/canales' || hash === '#canales' || hash === '#/socialinsider' || hash === '#socialinsider') {
    return 'canales';
  }
  if (hash === '#/hub' || hash === '#hub') return 'hub';

  const sp = new URLSearchParams(window.location.search);
  if (sp.has('tab') || sp.has('period') || sp.has('brands') || sp.has('platform') || sp.has('scope')) {
    return 'canales';
  }
  return 'hub';
}

export default function HubShell() {
  const [activeModule, setActiveModule] = useState(resolveInitialModule);
  const [showFloatingSwitcher, setShowFloatingSwitcher] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setShowFloatingSwitcher((window.scrollY || 0) > 200);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navigateModule = (nextModule) => {
    const normalized = nextModule === 'socialinsider' ? 'canales' : nextModule;
    setActiveModule(normalized);
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('brumHubModule', normalized);
      } catch {}
      try {
        if (normalized === 'listening') {
          window.history.replaceState(null, '', `${window.location.pathname}#/escucha`);
        } else if (normalized === 'hub') {
          window.history.replaceState(null, '', window.location.pathname);
        } else {
          window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#/canales`);
        }
      } catch {}
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const onHashChange = () => {
      const hash = (window.location.hash || '').toLowerCase();
      if (hash === '#/escucha' || hash === '#escucha' || hash === '#/listening' || hash === '#listening') {
        setActiveModule('listening');
      } else if (hash === '#/canales' || hash === '#canales' || hash === '#/socialinsider' || hash === '#socialinsider') {
        setActiveModule('canales');
      } else if (hash === '#/hub' || hash === '#hub') {
        setActiveModule('hub');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return (
    <div className="min-h-screen bg-[#F7F6FA] text-[#292035]">
      {/* Global BRUM Digital Intelligence Hub Bar */}
      <div className="no-print relative z-30 border-b border-[#008991]/40 bg-[#1B0C26] text-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
          <button
            type="button"
            onClick={() => navigateModule('hub')}
            className="flex items-center gap-2 text-left transition hover:opacity-90"
          >
            <span className="inline-flex h-6 items-center rounded-md bg-gradient-to-r from-[#682C7C] to-[#008991] px-2 text-[10px] font-extrabold tracking-widest uppercase text-white shadow-xs">
              BRUM HUB
            </span>
            <span className="text-xs font-bold tracking-tight text-purple-100 sm:text-[13px]">
              Digital Intelligence Hub · <span className="text-[#F2BB39]">Sebastián Siero</span>
            </span>
          </button>

          <nav
            aria-label="Navegación global de módulos"
            className="flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full bg-white/10 p-1 ring-1 ring-white/15 sm:gap-1"
          >
            <button
              type="button"
              onClick={() => navigateModule('hub')}
              className={`flex shrink-0 whitespace-nowrap items-center gap-1 rounded-full px-2 py-1 text-[10.5px] font-bold transition sm:gap-1.5 sm:px-3 sm:text-[11px] ${
                activeModule === 'hub'
                  ? 'bg-white text-[#292035] shadow-xs'
                  : 'text-purple-100 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Home className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span>Hub</span>
            </button>
            <button
              type="button"
              onClick={() => navigateModule('canales')}
              className={`flex shrink-0 whitespace-nowrap items-center gap-1 rounded-full px-2 py-1 text-[10.5px] font-bold transition sm:gap-1.5 sm:px-3 sm:text-[11px] ${
                activeModule === 'canales'
                  ? 'bg-[#682C7C] text-white ring-1 ring-purple-300/40 shadow-xs'
                  : 'text-purple-100 hover:bg-white/10 hover:text-white'
              }`}
            >
              <BarChart2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span>Canales y Ecosistema</span>
            </button>
            <button
              type="button"
              onClick={() => navigateModule('listening')}
              className={`flex shrink-0 whitespace-nowrap items-center gap-1 rounded-full px-2 py-1 text-[10.5px] font-bold transition sm:gap-1.5 sm:px-3 sm:text-[11px] ${
                activeModule === 'listening'
                  ? 'bg-[#008991] text-white ring-1 ring-cyan-300/40 shadow-xs'
                  : 'text-purple-100 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Radio className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span>Social Listening</span>
            </button>
          </nav>
        </div>
      </div>

      {/* HUB HOME — Open Two-Page Book Spread */}
      {activeModule === 'hub' && (
        <div
          className="min-h-[calc(100vh-48px)]"
          style={{
            backgroundColor: '#EFECE6',
            backgroundImage:
              'radial-gradient(at 14% 16%, rgba(104, 44, 124, 0.14) 0px, transparent 48%), radial-gradient(at 86% 84%, rgba(0, 137, 145, 0.14) 0px, transparent 48%), radial-gradient(rgba(41, 32, 53, 0.055) 1px, transparent 1px)',
            backgroundSize: '100% 100%, 100% 100%, 22px 22px',
          }}
        >
          <main className="mx-auto max-w-[1180px] space-y-5 px-4 py-6 sm:px-6 sm:py-8">
            {/* Compact Generic Platform Masthead + Large Active Subject Titleplate */}
            <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center rounded-lg bg-[#292035] px-2.5 py-1 shadow-xs">
                    <img src={brumLogo} alt="Brum" className="h-6 w-auto object-contain" />
                  </span>
                  <span className="text-[10px] font-extrabold tracking-[0.18em] uppercase text-[#635C72]">
                    Plataforma de Inteligencia Digital · Dossier Ejecutivo
                  </span>
                </div>
                <h1 className="text-3xl font-black tracking-tight text-[#292035] sm:text-5xl">
                  SEBASTIÁN SIERO
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#635C72]">
                <span className="rounded-full border border-[#D8D2C8] bg-[#FCFBF8]/90 px-3 py-1">
                  Santa Catarina Pinula · Expediente Activo
                </span>
                <span className="rounded-full border border-[#D8D2C8] bg-[#FCFBF8]/90 px-3 py-1 tabular-nums">
                  22 dic 2025 – 17 dic 2026
                </span>
              </div>
            </header>

            {/* Two-Page Open Book Container */}
            <section
              aria-label="Libro de dos páginas: módulos de análisis"
              className="relative rounded-[26px] bg-gradient-to-b from-[#332642] via-[#292035] to-[#1D1528] p-2 shadow-[0_26px_60px_-18px_rgba(41,32,53,0.45)] sm:p-3"
            >
              {/* Top center bookmark ribbon accent */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-1/2 z-10 hidden h-5 w-4 -translate-x-1/2 rounded-b-sm bg-gradient-to-b from-[#F2BB39] to-[#D99B16] shadow-md lg:block"
              />

              <div className="grid grid-cols-1 overflow-hidden rounded-[18px] bg-[#FCFBF7] lg:grid-cols-2">
                {/* LEFT PAGE — Capítulo 01: Canales y Ecosistema */}
                <article className="flex flex-col justify-between border-b border-[#E5DFD5] p-6 sm:p-8 lg:border-r lg:border-b-0 lg:shadow-[inset_-24px_0_30px_-22px_rgba(41,32,53,0.22)]">
                  <div>
                    <div className="flex items-center justify-between gap-2 border-b border-[#E8E2D9] pb-3 text-[10px] font-bold tracking-[0.14em] uppercase text-[#682C7C]">
                      <span className="inline-flex items-center gap-1.5">
                        <BarChart2 className="h-3.5 w-3.5" /> Capítulo 01 · Analítica de Canales
                      </span>
                      <span className="font-semibold tracking-normal normal-case text-[#635C72]">
                        22 dic 25 – 16 dic 26
                      </span>
                    </div>

                    <h2 className="mt-4 text-xl font-extrabold tracking-tight text-[#292035] sm:text-2xl">
                      Canales y Ecosistema
                    </h2>
                    <p className="mt-1 text-xs text-[#635C72]">
                      40 perfiles en 9 marcas · Facebook, Instagram, TikTok y X
                    </p>

                    <div className="mt-5 grid grid-cols-3 divide-x divide-[#E5DFD5] border-y border-[#E5DFD5] py-3.5 text-center">
                      <div className="px-2">
                        <div className="text-lg font-extrabold tabular-nums text-[#682C7C] sm:text-xl">
                          3,86 M
                        </div>
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-[#635C72]">
                          Interacciones
                        </div>
                      </div>
                      <div className="px-2">
                        <div className="text-lg font-extrabold tabular-nums text-[#292035] sm:text-xl">
                          5.290
                        </div>
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-[#635C72]">
                          Publicaciones
                        </div>
                      </div>
                      <div className="px-2">
                        <div className="text-lg font-extrabold tabular-nums text-[#008991] sm:text-xl">
                          7 + IA
                        </div>
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-[#635C72]">
                          Secciones
                        </div>
                      </div>
                    </div>

                    <ul className="mt-4 space-y-1.5 text-[11px] leading-snug text-[#635C72]">
                      <li>· Resumen, Insights, Tendencias, Lab Visual, Formatos, Canales y Top Posts (775).</li>
                      <li>· Filtro de exclusión del actor principal y asistente BRUM AI.</li>
                    </ul>
                  </div>

                  <div className="mt-6 flex items-center justify-between gap-3 pt-2">
                    <span className="text-[10px] font-bold tracking-widest uppercase text-[#8A8296]">
                      Pág. 01
                    </span>
                    <button
                      type="button"
                      onClick={() => navigateModule('canales')}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#682C7C] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#532165]"
                    >
                      <span>Entrar a Canales y Ecosistema</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>

                {/* RIGHT PAGE — Capítulo 02: Social Listening */}
                <article className="flex flex-col justify-between p-6 sm:p-8 lg:shadow-[inset_24px_0_30px_-22px_rgba(41,32,53,0.22)]">
                  <div>
                    <div className="flex items-center justify-between gap-2 border-b border-[#E8E2D9] pb-3 text-[10px] font-bold tracking-[0.14em] uppercase text-[#008991]">
                      <span className="inline-flex items-center gap-1.5">
                        <Radio className="h-3.5 w-3.5" /> Capítulo 02 · Escucha Digital
                      </span>
                      <span className="font-semibold tracking-normal normal-case text-[#635C72]">
                        17 jun – 17 dic 26
                      </span>
                    </div>

                    <h2 className="mt-4 text-xl font-extrabold tracking-tight text-[#292035] sm:text-2xl">
                      Social Listening
                    </h2>
                    <p className="mt-1 text-xs text-[#635C72]">
                      Conversación abierta, prensa, sentimiento y reputación
                    </p>

                    <div className="mt-5 grid grid-cols-3 divide-x divide-[#E5DFD5] border-y border-[#E5DFD5] py-3.5 text-center">
                      <div className="px-2">
                        <div className="text-lg font-extrabold tabular-nums text-[#008991] sm:text-xl">
                          1.158
                        </div>
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-[#635C72]">
                          Menciones 30d
                        </div>
                      </div>
                      <div className="px-2">
                        <div className="text-lg font-extrabold tabular-nums text-[#292035] sm:text-xl">
                          12,65 M
                        </div>
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-[#635C72]">
                          Alcance 30d
                        </div>
                      </div>
                      <div className="px-2">
                        <div className="text-lg font-extrabold tabular-nums text-[#682C7C] sm:text-xl">
                          5.686
                        </div>
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-[#635C72]">
                          Histórico 6m
                        </div>
                      </div>
                    </div>

                    <ul className="mt-4 space-y-1.5 text-[11px] leading-snug text-[#635C72]">
                      <li>· Sentimiento, 9 emociones, 6 tópicos, 12 narrativas y 13 episodios.</li>
                      <li>· 184 días sincronizados, reglas Booleanas (+ / -) e importador CSV.</li>
                    </ul>
                  </div>

                  <div className="mt-6 flex items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => navigateModule('listening')}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#008991] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#007178]"
                    >
                      <span>Entrar a Social Listening</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <span className="text-[10px] font-bold tracking-widest uppercase text-[#8A8296]">
                      Pág. 02
                    </span>
                  </div>
                </article>
              </div>
            </section>

            {/* Minimalist Colophon */}
            <footer className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[#635C72]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#682C7C]" />
                Arquitectura modular multi-cliente: métricas de canales propios y escucha abierta permanecen separadas.
              </span>
              <span className="font-semibold text-[#292035]">Brum · Digital Intelligence</span>
            </footer>
          </main>
        </div>
      )}

      {/* MODULE 1: UNTOUCHED CHANNELS DASHBOARD */}
      {activeModule === 'canales' && (
        <>
          <App />
          {/* Persistent discreet bottom-left pill only when scrolled past top Hub bar */}
          {showFloatingSwitcher && (
            <div className="no-print fixed bottom-5 left-5 z-30 flex items-center gap-1 rounded-full border border-[#E5E0EB] bg-white/95 p-1 shadow-lg backdrop-blur-md">
              <button
                type="button"
                onClick={() => navigateModule('hub')}
                className="rounded-full px-2.5 py-1 text-[11px] font-bold text-[#635C72] transition hover:bg-[#F7F6FA] hover:text-[#292035]"
                title="Volver al Hub principal"
              >
                Hub
              </button>
              <button
                type="button"
                onClick={() => navigateModule('listening')}
                className="inline-flex items-center gap-1 rounded-full bg-[#008991] px-3 py-1 text-[11px] font-bold text-white transition hover:bg-[#007178]"
                title="Cambiar a Social Listening"
              >
                <Radio className="h-3 w-3" /> Social Listening
              </button>
            </div>
          )}
        </>
      )}

      {/* MODULE 2: SOCIAL LISTENING */}
      {activeModule === 'listening' && (
        <SocialListeningApp onSwitchModule={navigateModule} />
      )}
    </div>
  );
}
