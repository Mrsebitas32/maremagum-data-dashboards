import { answerWithDeterministicEngine } from './brumAiEngine.js';
import { formatExact, formatSharePct } from './formatters.js';

const ENDPOINT = import.meta.env?.VITE_BRUM_AI_ENDPOINT || '/.netlify/functions/brum-ai';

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
  return `Vista: ${v.tab_label} · ${v.period_label} · ${v.platform_label} · ${v.brands_label} · Universo ${formatExact(u.total_posts)} pub. / Muestra destacadas ${formatExact(s.sample_posts_count)} pub. (${formatSharePct(s.sample_coverage_pct)}) · Corte estático ${context.meta.last_closed_day}.`;
}

/**
 * Checks whether the serverless LLM adapter has a server-side provider key configured.
 * Never reads or sends any API key from the browser.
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
        label: 'Motor Analítico Determinista (servidor IA no activo aquí)',
      };
    }
    const data = await res.json();
    if (data?.configured) {
      return {
        mode: 'llm_ready',
        configured: true,
        provider: data.provider,
        model: data.model,
        label: `IA conectada (${data.provider} · ${data.model})`,
      };
    }
    return {
      mode: 'provider_not_configured',
      configured: false,
      label: 'Motor Analítico Determinista (falta clave API en servidor)',
    };
  } catch {
    return {
      mode: 'deterministic_fallback',
      configured: false,
      label: 'Motor Analítico Determinista (sin enlace serverless)',
    };
  }
}

/**
 * Executes a BRUM AI query:
 * 1) Sends bounded question + compact grounded context to Netlify Function if online.
 * 2) When offline or unconfigured (503/404), runs deterministic project engine without faking LLM.
 * 3) On transient API failure (429/502/504), reports the error honestly and supplies verified fallback.
 */
export async function askBrumAi({ question, history = [], context }) {
  const cleanQuestion = String(question || '').trim();
  if (!cleanQuestion) {
    throw new Error('Escribe una pregunta para consultar a BRUM AI.');
  }

  // Deterministic guardrails for unavailable metrics apply BEFORE any network spend
  const precheck = answerWithDeterministicEngine(cleanQuestion, context);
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
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: cleanQuestion.slice(0, 600),
        history: history.slice(-6),
        context,
      }),
    });
    const data = await res.json().catch(() => null);

    if (res.ok && data?.ok && data?.answer) {
      return {
        mode: 'llm',
        provider: data.provider,
        model: data.model,
        providerStatus: 'llm_connected',
        title: data.answer.title,
        sections: data.answer.sections,
        followUps: data.answer.followUps || [],
        scopeNote: buildScopeLine(context),
        apiNotice: null,
      };
    }

    if (res.status === 503 || res.status === 404 || data?.code === 'PROVIDER_NOT_CONFIGURED') {
      return {
        ...precheck,
        providerStatus: 'provider_not_configured',
        apiNotice:
          'Proveedor LLM pendiente de clave API privada en Netlify: respuesta generada con el motor analítico determinista verificado.',
      };
    }

    return {
      ...precheck,
      providerStatus: 'api_error_fallback',
      apiNotice:
        data?.message ||
        `El servicio IA respondió HTTP ${res.status}; se muestra análisis determinista verificado sobre tus filtros.`,
    };
  } catch (err) {
    return {
      ...precheck,
      providerStatus: 'network_fallback',
      apiNotice:
        err?.name === 'AbortError'
          ? 'Tiempo de espera agotado en el servidor IA; respuesta calculada con el motor determinista local.'
          : 'Sin enlace con el endpoint serverless; respuesta calculada con el motor determinista local.',
    };
  } finally {
    clearTimeout(timer);
  }
}
