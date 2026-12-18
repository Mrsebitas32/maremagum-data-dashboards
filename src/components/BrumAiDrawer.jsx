import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Cpu,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { buildBrumAiContext, getSuggestedQuestions } from '../utils/brumAiEngine';
import { askBrumAi, probeBrumAiStatus } from '../utils/brumAiClient';

export default function BrumAiDrawer({
  snapshot,
  analytics,
  activeTab,
  periodDays,
  customStart,
  customEnd,
  selectedBrands,
  selectedPlatform,
  contentScope,
  manualOverrides,
}) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([]);
  const [serverStatus, setServerStatus] = useState({
    mode: 'probing',
    configured: false,
    label: 'Comprobando motor…',
  });

  const listEndRef = useRef(null);
  const inputRef = useRef(null);

  const context = useMemo(
    () =>
      buildBrumAiContext({
        snapshot,
        analytics,
        activeTab,
        periodDays,
        customStart,
        customEnd,
        selectedBrands,
        selectedPlatform,
        contentScope,
        manualOverrides,
      }),
    [
      snapshot,
      analytics,
      activeTab,
      periodDays,
      customStart,
      customEnd,
      selectedBrands,
      selectedPlatform,
      contentScope,
      manualOverrides,
    ]
  );

  const suggested = useMemo(
    () => getSuggestedQuestions(activeTab, context),
    [activeTab, context]
  );

  useEffect(() => {
    if (!open) return undefined;
    let mounted = true;
    probeBrumAiStatus().then((st) => {
      if (mounted) setServerStatus(st);
    });
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 120);
    return () => {
      mounted = false;
      window.removeEventListener('keydown', onKey);
      clearTimeout(focusTimer);
    };
  }, [open]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSend = async (rawQuestion) => {
    const q = String(rawQuestion ?? input).trim();
    if (!q || loading || !context) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: q,
    };

    const compactHistory = messages.slice(-6).map((m) => ({
      role: m.role,
      text:
        m.role === 'user'
          ? m.text
          : `${m.answer?.title || ''}: ${(m.answer?.sections || [])
              .map((s) => s.text || (s.items || []).join(' | '))
              .join(' ')}`.slice(0, 550),
    }));

    setMessages((prev) => [...prev, userMsg]);
    if (rawQuestion === undefined) setInput('');
    setLoading(true);

    try {
      const answer = await askBrumAi({
        question: q,
        history: compactHistory,
        context,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          answer,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          error: err?.message || 'No se pudo procesar la consulta.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Discrete Floating BRUM AI Launcher */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Abrir asistente BRUM AI"
          className="no-print fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full border border-white/25 bg-gradient-to-r from-[#662B81] via-[#54216e] to-[#008991] px-4 py-2.5 font-display text-xs font-bold text-white shadow-xl shadow-purple-950/30 transition hover:scale-[1.03] hover:shadow-2xl"
        >
          <Sparkles className="h-4 w-4 text-[#F2BB39]" />
          <span>BRUM AI</span>
        </button>
      )}

      {/* Conversational Analyst Drawer */}
      {open && (
        <div className="no-print fixed inset-0 z-50 flex justify-end">
          <div
            className="absolute inset-0 bg-[#292035]/45 backdrop-blur-xs"
            onClick={() => setOpen(false)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="BRUM AI · Analista de Inteligencia Digital"
            className="relative z-10 flex h-full w-full flex-col bg-[#F7F6FA] shadow-2xl dark:bg-slate-950 sm:w-[460px]"
          >
            {/* Header */}
            <div className="border-b border-white/15 bg-gradient-to-r from-[#662B81] to-[#43195a] px-4 py-3.5 text-white">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20">
                    <Sparkles className="h-4 w-4 text-[#F2BB39]" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-sm font-extrabold tracking-tight">
                        BRUM AI
                      </h2>
                      <span className="rounded-full bg-[#008991]/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                        Analista
                      </span>
                    </div>
                    <p className="text-[11px] text-purple-100/85">
                      Inteligencia Digital · Datos verificados
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  {messages.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setMessages([])}
                      title="Reiniciar conversación"
                      aria-label="Reiniciar conversación"
                      className="rounded-lg p-1.5 text-purple-100/80 transition hover:bg-white/15 hover:text-white"
                    >
                      <RotateCcw className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Cerrar BRUM AI"
                    className="rounded-lg p-1.5 text-purple-100/80 transition hover:bg-white/15 hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Active Context & Engine Transparency Strip */}
              {context && (
                <div className="mt-2.5 space-y-1.5 rounded-xl bg-[#1C0B28]/55 px-3 py-2 text-[11px] text-purple-100">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-semibold">
                    <span className="text-[#00D4E5]">{context.active_view.tab_label}</span>
                    <span className="text-white/40">·</span>
                    <span>{context.active_view.period_label}</span>
                    <span className="text-white/40">·</span>
                    <span>{context.active_view.brands_label}</span>
                    {context.active_view.selected_platform !== 'ALL' && (
                      <>
                        <span className="text-white/40">·</span>
                        <span>{context.active_view.platform_label}</span>
                      </>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10px] text-purple-200/80">
                    <span className="inline-flex items-center gap-1">
                      <Cpu className="h-3 w-3 text-[#F2BB39]" />
                      {serverStatus.label}
                    </span>
                    <span className="tabular-nums">Corte: {context.meta.last_closed_day}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Messages Area */}
            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {messages.length === 0 ? (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-[#E5E0EB] bg-white p-4 text-xs leading-relaxed text-[#292035] shadow-xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
                    <div className="mb-1.5 flex items-center gap-1.5 font-display text-xs font-bold text-[#662B81] dark:text-purple-300">
                      <ShieldCheck className="h-4 w-4 text-[#008991]" />
                      <span>Análisis basado estrictamente en tus filtros activos</span>
                    </div>
                    <p className="text-[#635C72] dark:text-slate-400">
                      Consulta cifras reales de marcas, perfiles, evolución, formatos y publicaciones destacadas. No invento métricas ausentes (alcance, impresiones o pauta) ni modifico tus filtros.
                    </p>
                  </div>

                  <div>
                    <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#635C72] dark:text-slate-400">
                      Preguntas sugeridas para «{context?.active_view?.tab_label || 'Resumen'}»
                    </p>
                    <div className="flex flex-col gap-2">
                      {suggested.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => handleSend(q)}
                          className="rounded-xl border border-[#E5E0EB] bg-white px-3.5 py-2.5 text-left text-xs font-semibold text-[#292035] shadow-xs transition hover:border-[#008991] hover:bg-teal-50/40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-700 dark:hover:bg-slate-800"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                messages.map((msg) => {
                  if (msg.role === 'user') {
                    return (
                      <div key={msg.id} className="flex justify-end">
                        <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[#662B81] px-3.5 py-2.5 text-xs font-medium leading-relaxed text-white shadow-xs">
                          {msg.text}
                        </div>
                      </div>
                    );
                  }

                  if (msg.error) {
                    return (
                      <div
                        key={msg.id}
                        className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{msg.error}</span>
                      </div>
                    );
                  }

                  const ans = msg.answer;
                  return (
                    <div
                      key={msg.id}
                      className="rounded-2xl rounded-bl-sm border border-[#E5E0EB] bg-white p-3.5 text-xs shadow-xs dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="mb-2 flex items-start justify-between gap-2 border-b border-[#E5E0EB]/70 pb-2 dark:border-slate-800">
                        <div className="flex items-center gap-1.5">
                          <Bot className="h-4 w-4 shrink-0 text-[#008991]" />
                          <h3 className="font-display font-bold text-[#292035] dark:text-white">
                            {ans.title}
                          </h3>
                        </div>
                        <span className="shrink-0 rounded-md bg-[#F7F6FA] px-1.5 py-0.5 text-[10px] font-semibold text-[#635C72] dark:bg-slate-800 dark:text-slate-300">
                          {ans.mode === 'llm' ? `${ans.provider}` : 'Motor determinista'}
                        </span>
                      </div>

                      {ans.apiNotice && (
                        <p className="mb-2 rounded-lg bg-amber-50/80 px-2.5 py-1.5 text-[10px] font-medium text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                          {ans.apiNotice}
                        </p>
                      )}

                      <div className="space-y-2.5 leading-relaxed text-[#292035] dark:text-slate-200">
                        {(ans.sections || []).map((sec, idx) => (
                          <div key={`${sec.label}-${idx}`}>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#662B81] dark:text-teal-300">
                              {sec.label}
                            </p>
                            {sec.text && <p className="mt-0.5">{sec.text}</p>}
                            {Array.isArray(sec.items) && sec.items.length > 0 && (
                              <ul className="mt-1 space-y-1 pl-3.5 text-[11.5px] text-[#4A4358] dark:text-slate-300">
                                {sec.items.map((item, i2) => (
                                  <li key={i2} className="list-disc">
                                    {item}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        ))}
                      </div>

                      {ans.scopeNote && (
                        <p className="mt-2.5 border-t border-[#E5E0EB]/70 pt-2 text-[10px] leading-snug text-[#635C72] dark:border-slate-800 dark:text-slate-400">
                          {ans.scopeNote}
                        </p>
                      )}

                      {Array.isArray(ans.followUps) && ans.followUps.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {ans.followUps.map((f) => (
                            <button
                              key={f}
                              type="button"
                              disabled={loading}
                              onClick={() => handleSend(f)}
                              className="rounded-lg bg-[#F7F6FA] px-2.5 py-1 text-[10.5px] font-semibold text-[#662B81] ring-1 ring-[#E5E0EB] transition hover:bg-purple-50 disabled:opacity-50 dark:bg-slate-800 dark:text-teal-300 dark:ring-slate-700"
                            >
                              {f}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}

              {loading && (
                <div className="flex items-center gap-2 rounded-2xl border border-[#E5E0EB] bg-white px-3.5 py-2.5 text-xs font-medium text-[#635C72] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#008991] border-t-transparent" />
                  <span>Analizando métricas de la ventana activa…</span>
                </div>
              )}

              <div ref={listEndRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="border-t border-[#E5E0EB] bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  maxLength={600}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Pregunta sobre marcas, picos, formatos o sin Siero…"
                  className="flex-1 rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] px-3 py-2 text-xs text-[#292035] placeholder:text-[#635C72]/70 focus:border-[#008991] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400"
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  aria-label="Enviar pregunta a BRUM AI"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#008991] text-white shadow-xs transition hover:bg-[#00747b] disabled:opacity-45"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}
    </>
  );
}
