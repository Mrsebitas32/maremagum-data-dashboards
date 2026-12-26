import { answerWithDeterministicEngine } from './brumAiEngine.js';
import { formatExact, formatSharePct } from './formatters.js';

const ENDPOINT =
  import.meta.env?.VITE_BRUM_AI_ENDPOINT || 'https://ai.dashboardsbrum.digital/api/brum-ai';

function isOfflineRuntime() {
  if (typeof window === 'undefined') return true;
  if (window.location?.protocol === 'file:' || Boolean(window.__ECOSISTEMA_DATA__)) return true;
  return false;
}

function buildScopeLine(context) {
  if (!context?.active_view || !context?.universe_kpis || !context?.sample_metrics) return '';
  const v = context.active_view;
  const u = context.universe_kpis;
  const s = context.sample_metrics;
  return `Vista: ${v.tab_label} · ${v.period_label} · ${v.platform_label} · ${v.brands_label} · Universo ${formatExact(u.total_posts)} pub. / Muestra destacadas ${formatExact(s.sample_posts_count)} pub. (${formatSharePct(s.sample_coverage_pct)}) · Corte ${context.meta.last_closed_day}.`;
}

function enrichDeterministicWithKpis(precheck, context) {
  if (!context?.universe_kpis) return precheck;
  const u = context.universe_kpis;
  const topBrand = context.brands?.[0];
  const kpis = [
    {
      label: 'Interacciones',
      value: formatExact(u.total_engagement || 0),
      delta:
        u.delta_engagement_pct !== null && u.delta_engagement_pct !== undefined
          ? `${u.delta_engagement_pct >= 0 ? '+' : ''}${u.delta_engagement_pct}% vs. previo`
          : undefined,
      tone:
        u.delta_engagement_pct > 0
          ? 'positive'
          : u.delta_engagement_pct < 0
            ? 'negative'
            : 'neutral',
    },
    {
      label: 'Publicaciones',
      value: formatExact(u.total_posts || 0),
      delta: u.avg_engagement_per_post ? `${formatExact(u.avg_engagement_per_post)} prom./post` : undefined,
      tone: 'neutral',
    },
  ];
  if (topBrand) {
    kpis.push({
      label: 'Líder del corte',
      value: topBrand.short || topBrand.name,
      delta:
        topBrand.share_pct !== null && topBrand.share_pct !== undefined
          ? `${formatSharePct(topBrand.share_pct)} del total`
          : undefined,
      tone: 'positive',
    });
  }
  return {
    ...precheck,
    kpis,
  };
}

/**
 * Checks whether the dedicated BRUM AI cloud analyst is reachable & configured.
 */
export async function probeBrumAiStatus() {
  if (isOfflineRuntime()) {
    return {
      mode: 'offline_deterministic',
      configured: false,
      label: 'Motor Analítico Local (HTML autónomo)',
    };
  }
  try {
    const res = await fetch(ENDPOINT, { method: 'GET', cache: 'no-store' });
    if (!res.ok) {
      return {
        mode: 'deterministic_fallback',
        configured: false,
        label: 'Motor Analítico Determinista (servicio IA en pausa)',
      };
    }
    const data = await res.json();
    if (data?.configured) {
      return {
        mode: 'llm_ready',
        configured: true,
        provider: data.provider || 'BRUM AI',
        model: data.model || 'gemini-2.5-flash',
        deepModel: data.deepModel || 'gemini-2.5-pro',
        label: `BRUM AI Cloud activo (${data.model || 'Gemini 2.5'})`,
      };
    }
    return {
      mode: 'provider_not_configured',
      configured: false,
      label: 'Motor Analítico Local (IA cloud pendiente de activación)',
    };
  } catch {
    return {
      mode: 'deterministic_fallback',
      configured: false,
      label: 'Motor Analítico Determinista (modo local)',
    };
  }
}

/**
 * Executes a BRUM AI query against https://ai.dashboardsbrum.digital/api/brum-ai
 * with rich War-Room structured output (KPIs, verdict, evidence sections, tactical actions, follow-ups)
 * and transparent deterministic fallback when offline or unconfigured.
 */
export async function askBrumAi({ question, history = [], context, mode = 'fast' }) {
  const cleanQuestion = String(question || '').trim();
  if (!cleanQuestion) {
    throw new Error('Escribe una pregunta para consultar a BRUM AI.');
  }

  const precheck = enrichDeterministicWithKpis(
    answerWithDeterministicEngine(cleanQuestion, context),
    context
  );
  const isStrictOutOfScope =
    precheck.title === 'Métrica no disponible en esta extracción' ||
    precheck.title === 'Fuente o capacidad fuera del alcance actual' ||
    precheck.title === 'Modo de actualización de datos' ||
    precheck.title === 'Disponibilidad de compartidos en Instagram';

  if (isStrictOutOfScope || isOfflineRuntime()) {
    return {
      ...precheck,
      providerStatus: isOfflineRuntime() ? 'offline_deterministic' : 'deterministic_guardrail',
      apiNotice: null,
    };
  }

  const controller = new AbortController();
  const timeoutMs = mode === 'deep' ? 45000 : 28000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: cleanQuestion.slice(0, 700),
        history: history.slice(-8),
        context,
        mode,
      }),
    });
    const data = await res.json().catch(() => null);

    if (res.ok && data?.ok && data?.answer) {
      return {
        mode: 'llm',
        analysisMode: data.mode || mode,
        provider: data.provider || 'BRUM AI Cloud',
        model: data.model,
        elapsedMs: data.elapsedMs || null,
        providerStatus: 'llm_connected',
        title: data.answer.title,
        verdict: data.answer.verdict || null,
        kpis: Array.isArray(data.answer.kpis) ? data.answer.kpis : [],
        sections: data.answer.sections || [],
        followUps: data.answer.followUps || [],
        scopeNote: buildScopeLine(context),
        apiNotice: null,
      };
    }

    return {
      ...precheck,
      providerStatus: 'api_error_fallback',
      apiNotice:
        'BRUM AI Cloud en espera de activación de clave: se muestra el diagnóstico verificado del motor analítico local.',
    };
  } catch (err) {
    return {
      ...precheck,
      providerStatus: 'network_fallback',
      apiNotice:
        err?.name === 'AbortError'
          ? 'El análisis superó el tiempo de espera; se muestra el diagnóstico del motor local verificado.'
          : 'Sin conexión temporal con BRUM AI Cloud; se muestra el diagnóstico del motor local verificado.',
    };
  } finally {
    clearTimeout(timer);
  }
}
