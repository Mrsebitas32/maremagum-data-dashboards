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

function buildFallbackVisual(context, question = '') {
  if (!context) return null;
  const q = String(question || '').toLowerCase();
  const wantsDonut = /cuota|distribuci|porcentaje|participaci|donut|pastel/.test(q);
  const wantsPlatforms = /red|plataforma|facebook|instagram|tiktok|twitter|canal/.test(q);
  const wantsInfographic = /infograf|pdf|lámina|lamina|visual|reporte|resumen|brief/.test(q);

  if (wantsPlatforms && Array.isArray(context.platforms) && context.platforms.length >= 2) {
    const total = context.platforms.reduce((s, p) => s + (p.engagement || 0), 0) || 1;
    return {
      kind: wantsDonut ? 'donut' : wantsInfographic ? 'infographic' : 'bars',
      title: 'Distribución de interacciones por plataforma',
      subtitle: `${context.active_view?.period_label || ''} · ${context.active_view?.brands_label || ''}`,
      unit: 'interacciones',
      highlight: `${context.platforms[0].label || context.platforms[0].platform} lidera con ${formatExact(context.platforms[0].engagement)} interacciones`,
      items: context.platforms.slice(0, 6).map((p, idx) => ({
        label: p.label || p.platform,
        value: p.engagement || 0,
        formatted: formatExact(p.engagement || 0),
        sharePct: Math.round(((p.engagement || 0) / total) * 1000) / 10,
        tone: idx === 0 ? 'primary' : idx === 1 ? 'teal' : 'neutral',
      })),
    };
  }

  if (Array.isArray(context.brands) && context.brands.length >= 2) {
    return {
      kind: wantsDonut ? 'donut' : wantsInfographic ? 'infographic' : 'bars',
      title: 'Cuota de interacciones por marca activa',
      subtitle: `${context.active_view?.period_label || ''} · ${context.active_view?.platform_label || ''}`,
      unit: 'interacciones',
      highlight: `${context.brands[0].name} concentra el ${formatSharePct(context.brands[0].share_pct || 0)} del corte`,
      items: context.brands.slice(0, 6).map((b, idx) => ({
        label: b.short || b.name,
        value: b.engagement || 0,
        formatted: formatExact(b.engagement || 0),
        sharePct: b.share_pct !== undefined && b.share_pct !== null ? Number(b.share_pct) : null,
        tone: idx === 0 ? 'primary' : idx === 1 ? 'teal' : 'neutral',
      })),
    };
  }
  return null;
}

function enrichDeterministicWithKpis(precheck, context, question = '') {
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
  const visual = precheck.visual || buildFallbackVisual(context, question);
  return {
    ...precheck,
    kpis,
    ...(visual ? { visual } : {}),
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
        label: data.capabilities?.includes('infographics')
          ? `BRUM AI 3.0 Visual · PDF & PNG`
          : `BRUM AI Cloud activo (${data.model || 'Gemini 2.5'})`,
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
    context,
    cleanQuestion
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
      const visual =
        data.answer.visual ||
        (/infograf|gr[aá]fic|pdf|visual|l[aá]mina|brief|ranking|cuota|compar/.test(cleanQuestion.toLowerCase())
          ? buildFallbackVisual(context, cleanQuestion)
          : null);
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
        ...(visual ? { visual } : {}),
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
