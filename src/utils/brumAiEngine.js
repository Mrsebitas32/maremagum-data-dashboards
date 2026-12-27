import { computeAnalytics } from './analytics.js';
import { computeDataScienceInsights } from './dataScience.js';
import {
  ALTERNATE_BRAND_KEYS,
  BRAND_META,
  OFFICIAL_BRAND_KEYS,
  PLATFORM_META,
  SIERO_BRAND_KEY,
  formatDateShort,
  formatExact,
  formatPct,
  formatSharePct,
} from './formatters.js';

const TAB_NAMES = {
  overview: 'Resumen',
  insights: 'Insights',
  trends: 'Tendencias',
  lab: 'Lab Visual',
  formats: 'Formatos',
  channels: 'Canales',
  posts: 'Top Posts',
};

function formatPeriodLabel({ periodDays, startDate, endDate, dayCount }) {
  if (periodDays === 'custom') return `${formatDateShort(startDate)} – ${formatDateShort(endDate)} (${dayCount} días)`;
  if (Number(periodDays) === 360) return `1 año (${dayCount} días: ${formatDateShort(startDate)} – ${formatDateShort(endDate)})`;
  return `Últimos ${dayCount} días (${formatDateShort(startDate)} – ${formatDateShort(endDate)})`;
}

function summarizeBrandsFilter({ selectedBrands, sieroExcluded, allBrandCount }) {
  if (!selectedBrands || selectedBrands.length === 0) return `Todas las marcas (${allBrandCount})`;
  const selSet = new Set(selectedBrands);
  if (selSet.size === OFFICIAL_BRAND_KEYS.length && OFFICIAL_BRAND_KEYS.every((k) => selSet.has(k))) {
    return 'Cuentas Oficiales / Institucionales (6 marcas · 20 canales)';
  }
  if (selSet.size === ALTERNATE_BRAND_KEYS.length && ALTERNATE_BRAND_KEYS.every((k) => selSet.has(k))) {
    return 'Cuentas Alternas (3 marcas · 20 canales)';
  }
  if (sieroExcluded && selectedBrands.length === allBrandCount - 1) return 'Sin Sebastián Siero (8 marcas)';
  if (selectedBrands.length === 1) return BRAND_META[selectedBrands[0]]?.short || selectedBrands[0];
  return `${selectedBrands.length} marcas seleccionadas${sieroExcluded ? ' (sin Siero)' : ''}`;
}

/**
 * Builds a strictly bounded, deterministic Grounded Context Pack from active dashboard state.
 * Never alters raw data or filters and never sends bulk unaggregated records.
 */
export function buildBrumAiContext({
  snapshot,
  analytics,
  activeTab = 'overview',
  periodDays = 30,
  customStart = '',
  customEnd = '',
  selectedBrands = null,
  selectedPlatform = 'ALL',
  contentScope = 'activity',
  manualOverrides = {},
}) {
  if (!snapshot || !analytics) return null;

  const ds = computeDataScienceInsights(analytics);
  const allBrandsList = (snapshot.brands || []).map((b) => b.name);
  const activeBrandsList = analytics.brandStats.map((b) => b.name);
  const sieroExcluded =
    allBrandsList.includes(SIERO_BRAND_KEY) &&
    Array.isArray(selectedBrands) &&
    selectedBrands.length > 0 &&
    !selectedBrands.includes(SIERO_BRAND_KEY);

  // Deterministic Siero counterfactual comparison using exact active period/platform/scope
  const withSieroAnalytics = computeAnalytics(snapshot, {
    periodDays,
    customStart,
    customEnd,
    selectedBrands: null,
    selectedPlatform,
    contentScope,
    manualOverrides,
  });
  const withoutSieroBrands = allBrandsList.filter((n) => n !== SIERO_BRAND_KEY);
  const withoutSieroAnalytics = computeAnalytics(snapshot, {
    periodDays,
    customStart,
    customEnd,
    selectedBrands: withoutSieroBrands,
    selectedPlatform,
    contentScope,
    manualOverrides,
  });

  const periodLabel = formatPeriodLabel({
    periodDays,
    startDate: analytics.startDate,
    endDate: analytics.endDate,
    dayCount: analytics.dayCount,
  });
  const brandsLabel = summarizeBrandsFilter({
    selectedBrands,
    sieroExcluded,
    allBrandCount: allBrandsList.length,
  });
  const platformLabel =
    selectedPlatform === 'ALL'
      ? 'Todas las redes (FB, IG, TT, X)'
      : PLATFORM_META[selectedPlatform]?.label || selectedPlatform;

  const { kpis } = analytics;
  const topChannelsRaw = [...analytics.channelRows]
    .filter((c) => c.window.posts > 0 || c.window.engagement > 0)
    .sort((a, b) => b.window.engagement - a.window.engagement)
    .slice(0, 8)
    .map((c) => ({
      name: c.name,
      brand_short: BRAND_META[c.brand]?.short || c.brand,
      platform: PLATFORM_META[c.platform]?.label || c.platform,
      posts: c.window.posts,
      engagement: c.window.engagement,
      avg_per_post: c.window.avgEngPerPost !== null ? Math.round(c.window.avgEngPerPost) : null,
      followers: c.window.followersEnd,
      eng_rate: c.window.engRate !== null ? Number(c.window.engRate.toFixed(2)) : null,
    }));

  const sieroRowInFull = withSieroAnalytics?.brandStats?.find((b) => b.name === SIERO_BRAND_KEY);
  const leaderWithoutSiero = withoutSieroAnalytics?.brandStats?.[0] || null;

  return {
    meta: {
      project: snapshot.project || 'Guatemala - santa catarina',
      extraction_type: snapshot.extraction_type || 'static_snapshot',
      last_closed_day: snapshot.last_closed_day || analytics.maxDate,
      coverage_start: snapshot.coverage_start || analytics.minDate,
      coverage_days: snapshot.coverage_days || 360,
      timezone: snapshot.timezone || 'America/Guatemala',
      generated_at: snapshot.generated_at || '',
    },
    active_view: {
      active_tab: activeTab,
      tab_label: TAB_NAMES[activeTab] || activeTab,
      period_label: periodLabel,
      start_date: analytics.startDate,
      end_date: analytics.endDate,
      day_count: analytics.dayCount,
      has_comparable_history: analytics.hasComparableHistory,
      prev_start_date: analytics.prevStartDate,
      prev_end_date: analytics.prevEndDate,
      selected_platform: selectedPlatform,
      platform_label: platformLabel,
      selected_brands: selectedBrands || 'ALL',
      brands_label: brandsLabel,
      active_brand_names: activeBrandsList,
      siero_excluded: sieroExcluded,
      content_scope: contentScope,
    },
    universe_kpis: {
      total_engagement: kpis.totalEngagement,
      prev_total_engagement: kpis.prevTotalEngagement,
      delta_engagement: kpis.deltaEngagement,
      delta_engagement_pct: kpis.deltaEngagementPct !== null ? Number(kpis.deltaEngagementPct.toFixed(1)) : null,
      total_posts: kpis.totalPosts,
      prev_total_posts: kpis.prevTotalPosts,
      delta_posts: kpis.deltaPosts,
      delta_posts_pct: kpis.deltaPostsPct !== null ? Number(kpis.deltaPostsPct.toFixed(1)) : null,
      avg_engagement_per_post: kpis.avgEngagementPerPost !== null ? Math.round(kpis.avgEngagementPerPost) : null,
      total_followers: kpis.totalFollowers,
      total_followers_change: kpis.totalFollowersChange,
      total_followers_growth_pct:
        kpis.totalFollowersGrowthPct !== null ? Number(kpis.totalFollowersGrowthPct.toFixed(2)) : null,
      total_video_views: kpis.totalVideoViews,
      video_views_note: 'Valores positivos exclusivos de TikTok en esta extracción',
      active_channel_count: kpis.activeChannelCount,
      total_channel_count: kpis.totalChannelCount,
      ecosystem_engagement: kpis.ecosystemEngagement,
      selection_share_of_ecosystem_pct:
        kpis.selectionShareOfEcosystemPct !== null
          ? Number(kpis.selectionShareOfEcosystemPct.toFixed(1))
          : null,
    },
    sample_metrics: {
      sample_posts_count: analytics.filteredPosts.length,
      sample_coverage_pct:
        analytics.sampleCoveragePct !== null ? Number(analytics.sampleCoveragePct.toFixed(1)) : null,
      sample_median: analytics.sampleMedian,
      editorial_pieces_count: analytics.editorialPieces.length,
      format_source_is_full: analytics.formatSourceIsFull,
    },
    brands: analytics.brandStats.map((b) => ({
      name: b.name,
      short: b.short,
      engagement: b.engagement,
      posts: b.posts,
      share_pct: b.selectionSharePct !== null ? Number(b.selectionSharePct.toFixed(1)) : null,
      ecosystem_share_pct: b.ecosystemSharePct !== null ? Number(b.ecosystemSharePct.toFixed(1)) : null,
      avg_per_post: b.avgPerPost !== null ? Math.round(b.avgPerPost) : null,
      pp_diff: b.ppDiff !== null ? Number(b.ppDiff.toFixed(1)) : null,
      delta_engagement: b.deltaEngagement,
      followers: b.followers,
    })),
    platforms: analytics.platformMix.map((p) => ({
      platform: p.platform,
      label: PLATFORM_META[p.platform]?.label || p.platform,
      profiles: p.profiles,
      posts: p.posts,
      engagement: p.engagement,
      share_pct: kpis.totalEngagement > 0 ? Number(((p.engagement / kpis.totalEngagement) * 100).toFixed(1)) : null,
      avg_per_post: p.posts > 0 ? Math.round(p.engagement / p.posts) : null,
      video_views: p.video_views,
    })),
    top_channels_raw: topChannelsRaw,
    top_channels_bayesian: (ds?.bayesianChannels || []).slice(0, 8).map((c) => ({
      name: c.name,
      brand_short: c.brandShort,
      platform: PLATFORM_META[c.platform]?.label || c.platform,
      posts: c.posts,
      raw_avg: c.rawAvg,
      eb_score: c.ebScore,
      virality_ratio: c.viralityRatio,
      debate_ratio: c.debateRatio,
      engagement: c.engagement,
    })),
    concentration: ds?.concentration || null,
    temporal: {
      peak_day: analytics.peakDay
        ? { date: analytics.peakDay.date, engagement: analytics.peakDay.engagement, posts: analytics.peakDay.posts }
        : null,
      spikes: (analytics.spikes || []).slice(0, 5).map((s) => ({
        date: s.date,
        engagement: s.engagement,
        posts: s.posts,
      })),
      anomalies: (ds?.spc?.anomalies || []).slice(0, 4).map((a) => ({
        date: a.date,
        engagement: a.engagement,
        z_score: a.zScore,
        driver_caption: a.driverPost?.caption ? a.driverPost.caption.slice(0, 90) : null,
      })),
      momentum: (ds?.brandMomentum || []).slice(0, 5).map((m) => ({
        short: m.short,
        delta_pct: m.deltaPct,
        status: m.status,
      })),
    },
    formats: analytics.formatStats.slice(0, 6).map((f) => ({
      label: f.label,
      count: f.count,
      avg_engagement: f.avg_engagement !== null ? Math.round(f.avg_engagement) : null,
      total_engagement: f.total_engagement,
      source: analytics.formatSourceIsFull ? 'full_inventory_360d' : 'sample_posts',
    })),
    narratives: analytics.narrativeStats.slice(0, 7).map((n) => ({
      name: n.name,
      count: n.count,
      median: n.median,
      avg_engagement: n.avgEngagement !== null ? Math.round(n.avgEngagement) : null,
      eng_share_pct: n.engSharePct !== null ? Number(n.engSharePct.toFixed(1)) : null,
      low_sample: n.lowSample,
    })),
    top_posts: analytics.filteredPosts.slice(0, 6).map((p) => ({
      date: p.date,
      brand_short: BRAND_META[p.brand]?.short || p.brand,
      profile_name: p.profile_name,
      platform: PLATFORM_META[p.platform]?.label || p.platform,
      format: p.formatLabel,
      engagement: p.engagement,
      likes: p.likes,
      comments: p.comments,
      shares: p.shares,
      video_views: p.video_views,
      narrative: p.narrative,
      caption_preview: (p.caption || '').replace(/\s+/g, ' ').trim().slice(0, 120),
    })),
    siero_comparison: {
      with_siero_engagement: withSieroAnalytics?.kpis?.totalEngagement ?? 0,
      with_siero_posts: withSieroAnalytics?.kpis?.totalPosts ?? 0,
      without_siero_engagement: withoutSieroAnalytics?.kpis?.totalEngagement ?? 0,
      without_siero_posts: withoutSieroAnalytics?.kpis?.totalPosts ?? 0,
      siero_engagement: sieroRowInFull?.engagement ?? 0,
      siero_share_pct:
        sieroRowInFull?.ecosystemSharePct !== null && sieroRowInFull?.ecosystemSharePct !== undefined
          ? Number(sieroRowInFull.ecosystemSharePct.toFixed(1))
          : 0,
      leader_without_siero: leaderWithoutSiero
        ? {
            short: leaderWithoutSiero.short,
            engagement: leaderWithoutSiero.engagement,
            share_pct:
              leaderWithoutSiero.selectionSharePct !== null
                ? Number(leaderWithoutSiero.selectionSharePct.toFixed(1))
                : 0,
          }
        : null,
    },
    capabilities_and_limits: {
      realtime: false,
      reach: false,
      impressions: false,
      paid_media: false,
      social_listening_external: false,
      comment_scraping: false,
      external_sentiment: false,
      ig_post_shares_available: false,
      video_views_positive_platforms: ['tiktok'],
    },
  };
}

/** Tab- and filter-aware suggested starter questions. */
export function getSuggestedQuestions(activeTab = 'overview', context = null) {
  const sieroExcluded = context?.active_view?.siero_excluded;
  const base = [
    '¿Cuáles son los principales hallazgos del periodo y un resumen ejecutivo?',
    sieroExcluded
      ? '¿Cómo se compara esta vista sin Sebastián Siero frente al ecosistema completo?'
      : '¿Qué cambia cuando excluimos a Sebastián Siero?',
  ];

  const byTab = {
    trends: [
      '¿Cómo ha evolucionado la actividad y qué explica los picos diarios?',
      '¿Qué diferencias existen entre plataformas en este periodo?',
    ],
    channels: [
      '¿Qué perfiles tienen mejor rendimiento ajustado por volumen?',
      '¿Cuál es la marca con mayor concentración de interacciones?',
    ],
    posts: [
      '¿Qué publicaciones destacan en la muestra y por qué?',
      '¿Qué oportunidades estratégicas identificas en contenidos?',
    ],
    formats: [
      '¿Qué formatos y narrativas destacan en este corte?',
      '¿Qué recomendaciones de comunicación sugieres?',
    ],
    insights: [
      '¿Qué actores concentran las interacciones (HHI y diversidad)?',
      '¿Qué perfiles tienen mejor rendimiento por publicación?',
    ],
    lab: [
      '¿Qué diferencias existen entre plataformas y horarios?',
      '¿Qué oportunidades estratégicas identificas?',
    ],
    overview: [
      '¿Qué perfiles tienen mejor rendimiento por publicación?',
      '¿Qué diferencias existen entre plataformas?',
      '¿Qué oportunidades estratégicas identificas?',
    ],
  };

  return [...base, ...(byTab[activeTab] || byTab.overview)].slice(0, 5);
}

function buildScopeNote(ctx) {
  const v = ctx.active_view;
  const u = ctx.universe_kpis;
  const s = ctx.sample_metrics;
  return `Vista: ${v.tab_label} · Periodo: ${v.period_label} · Red: ${v.platform_label} · Marcas: ${v.brands_label} · Monitoreo Digital Brum al ${ctx.meta.last_closed_day} (universo: ${formatExact(u.total_posts)} pub. / muestra destacadas: ${s.sample_posts_count} pub., ${formatSharePct(s.sample_coverage_pct)}).`;
}

/**
 * Deterministic analytical response engine backed strictly by `buildBrumAiContext`.
 * Used directly when no external LLM key is configured or offline, and guarantees
 * exact arithmetic, universe/sample distinction, and strict refusal of unavailable metrics.
 */
export function answerWithDeterministicEngine(questionRaw, ctx) {
  if (!ctx) {
    return {
      mode: 'deterministic',
      title: 'Sin contexto de datos cargado',
      sections: [
        {
          label: 'Estado',
          text: 'Espera a que cargue el snapshot de datos para analizar el ecosistema.',
        },
      ],
      scopeNote: '',
      followUps: [],
    };
  }

  const q = String(questionRaw || '').trim().toLowerCase();
  const v = ctx.active_view;
  const u = ctx.universe_kpis;
  const s = ctx.sample_metrics;
  const scopeNote = buildScopeNote(ctx);

  // 1. Strict guardrails for unavailable metrics / non-integrated capabilities
  if (/\b(alcance|reach|impresiones|impressions)\b/.test(q)) {
    return {
      mode: 'deterministic',
      title: 'Métrica no disponible en esta extracción',
      sections: [
        {
          label: 'Hallazgo principal',
          text: 'El alcance (reach) y las impresiones no están disponibles en el monitoreo orgánico público incluido en este corte de Brum.',
        },
        {
          label: 'Evidencia numérica',
          items: [
            `Métricas verificadas en ${v.period_label}: ${formatExact(u.total_engagement)} interacciones totales en ${formatExact(u.total_posts)} publicaciones.`,
            u.total_video_views !== null
              ? `Reproducciones de video registradas (exclusivamente positivas en TikTok): ${formatExact(u.total_video_views)}.`
              : 'Sin reproducciones de video positivas para la selección actual.',
          ],
        },
        {
          label: 'Recomendación',
          text: 'Utiliza Interacciones, Promedio por publicación y Reproducciones de video en TikTok como indicadores públicos verificables del desempeño.',
        },
      ],
      scopeNote,
      followUps: ['¿Qué diferencias existen entre plataformas?', '¿Cuáles son los principales hallazgos del periodo?'],
    };
  }

  if (/\b(pauta|inversi[oó]n|anuncio|ads|cpm|cpc|roas|brand24|apify|socialinsider|sentimiento)\b/.test(q)) {
    return {
      mode: 'deterministic',
      title: 'Fuente o capacidad fuera del alcance actual',
      verdict:
        'Este corte de Inteligencia Digital Brum mide únicamente el desempeño público orgánico de los canales activos; no incluye inversión en pauta pagada ni lectura de sentimiento sobre comentarios privados.',
      sections: [
        {
          type: 'diagnosis',
          label: 'Alcance verificado del informe',
          text: 'Todos los indicadores visibles reflejan actividad orgánica pública consolidada por Brum sobre los perfiles monitoreados en la vista activa.',
        },
        {
          type: 'evidence',
          label: 'Indicadores sustitutos disponibles hoy',
          items: [
            `Cobertura activa de esta vista: ${v.brands_label} (${u.total_channel_count} canales públicos, corte cerrado al ${ctx.meta.last_closed_day}).`,
            `Volumen verificado del periodo (${v.period_label}): ${formatExact(u.total_engagement)} interacciones orgánicas en ${formatExact(u.total_posts)} publicaciones.`,
            'Para evaluar retorno y tracción de campaña sin datos de pauta, utiliza Promedio por publicación, Cuota por plataforma y Ranking de eficiencia real.',
          ],
        },
        {
          type: 'actions',
          label: 'Cómo complementar esta lectura',
          items: [
            'Cruza este tablero orgánico con tu reporte de pauta publicitaria (inversión y clics) para separar crecimiento orgánico de empuje pagado.',
            'Si necesitas medir conversación abierta o sentimiento de comentarios, solicita a tu consultor Brum activar el módulo de Escucha Digital y Sentimiento.',
          ],
        },
      ],
      scopeNote,
      followUps: ['¿Qué oportunidades estratégicas identificas?', '¿Qué formatos y redes rinden mejor?'],
    };
  }

  if (/\b(tiempo real|en vivo|hoy mismo|última hora|ahorita|actualiza solo)\b/.test(q)) {
    return {
      mode: 'deterministic',
      title: 'Modo de actualización de datos',
      sections: [
        {
          type: 'diagnosis',
          label: 'Frecuencia de corte',
          text: `Este informe de Inteligencia Digital Brum opera con cortes diarios consolidados cerrados al ${ctx.meta.last_closed_day} (hora de Guatemala); no muestra métricas intradía sin cerrar.`,
        },
        {
          type: 'evidence',
          label: 'Ventana verificada',
          items: [
            `Cobertura histórica incluida: ${ctx.meta.coverage_days} días completos (${ctx.meta.coverage_start} al ${ctx.meta.last_closed_day}).`,
            `Ventana consultada actualmente: ${v.period_label}.`,
          ],
        },
      ],
      scopeNote,
      followUps: ['¿Cuáles son los principales hallazgos del periodo?'],
    };
  }

  if (/compartid.*instagram|instagram.*compartid/.test(q)) {
    return {
      mode: 'deterministic',
      title: 'Disponibilidad de compartidos en Instagram',
      sections: [
        {
          type: 'diagnosis',
          label: 'Cobertura de la métrica',
          text: 'En publicaciones individuales destacadas de Instagram, la plataforma no expone de forma completa los compartidos públicos; en la serie diaria agregada se consolidan únicamente los registros públicos disponibles.',
        },
        {
          type: 'actions',
          label: 'Recomendación de lectura',
          text: 'Para Instagram evalúa principalmente Me gusta, Comentarios e Interacciones totales, y usa TikTok y Facebook como referencia principal de viralidad por compartidos.',
        },
      ],
      scopeNote,
      followUps: ['¿Qué diferencias existen entre plataformas?'],
    };
  }

  // Empty data state under current filter combination
  if (u.total_engagement === 0 && u.total_posts === 0) {
    return {
      mode: 'deterministic',
      title: 'Sin actividad en la combinación de filtros activa',
      sections: [
        {
          label: 'Hallazgo principal',
          text: `La selección actual (${v.brands_label} en ${v.platform_label} durante ${v.period_label}) no registra publicaciones ni interacciones.`,
        },
        {
          label: 'Evidencia numérica',
          items: [
            `Perfiles dentro de la selección: ${u.total_channel_count} (${u.active_channel_count} con publicaciones).`,
            `Seguidores sumados acumulados: ${formatExact(u.total_followers)}.`,
          ],
        },
        {
          label: 'Recomendación',
          text: 'Amplía la ventana a 1 año (360 días) o cambia a Todas las redes para verificar si estas cuentas registraron actividad histórica.',
        },
      ],
      scopeNote,
      followUps: ['¿Qué cambia cuando excluimos a Sebastián Siero?'],
    };
  }

  // 2. Siero exclusion comparison
  if (/(exclu|sin .*siero|sin sebasti|cambia.*siero|siero)/.test(q) && /(cambia|exclu|sin|impact|peso|lidera)/.test(q)) {
    const sc = ctx.siero_comparison;
    const leaderOut = sc.leader_without_siero;
    return {
      mode: 'deterministic',
      title: 'Impacto de excluir a Sebastián Siero',
      sections: [
        {
          label: 'Hallazgo principal',
          text: `Al excluir a Sebastián Siero en ${v.period_label}, el ecosistema pasa de ${formatExact(sc.with_siero_engagement)} a ${formatExact(sc.without_siero_engagement)} interacciones totales (Siero concentra el ${formatSharePct(sc.siero_share_pct)} en esta ventana de red/alcance).`,
        },
        {
          label: 'Evidencia numérica',
          items: [
            `Con Sebastián Siero (universo completo): ${formatExact(sc.with_siero_engagement)} interacciones en ${formatExact(sc.with_siero_posts)} publicaciones.`,
            `Sin Sebastián Siero (8 marcas restantes): ${formatExact(sc.without_siero_engagement)} interacciones en ${formatExact(sc.without_siero_posts)} publicaciones.`,
            leaderOut
              ? `Nuevo líder sin Siero: ${leaderOut.short} con ${formatSharePct(leaderOut.share_pct)} de las interacciones restantes (${formatExact(leaderOut.engagement)}).`
              : 'Sin otra marca activa en esta selección.',
          ],
        },
        {
          label: 'Implicación estratégica',
          text: 'Analizar el tablero sin el principal generador permite evaluar el peso real de la cuenta institucional municipal, medios y aliados sin distorsión de escala.',
        },
      ],
      scopeNote,
      followUps: ['¿Qué perfiles tienen mejor rendimiento por publicación?', '¿Cuáles son los principales hallazgos del periodo?'],
    };
  }

  // 3. Profiles / Bayesian ranking
  if (/(perfil|canal|bayes|eficiencia|mejor rendimiento por public)/.test(q)) {
    const topRaw = ctx.top_channels_raw.slice(0, 3);
    const topBayes = ctx.top_channels_bayesian.slice(0, 3);
    return {
      mode: 'deterministic',
      title: 'Rendimiento de perfiles y canales',
      sections: [
        {
          label: 'Hallazgo principal',
          text: topBayes[0]
            ? `Al ajustar por volumen de publicaciones (estimación Bayesiana Empírica m = 20), lidera ${topBayes[0].name} (${topBayes[0].brand_short} · ${topBayes[0].platform}) con ${formatExact(topBayes[0].eb_score)} puntos estimados.`
            : 'No hay suficientes canales activos para calcular el ranking.',
        },
        {
          label: 'Evidencia numérica',
          items: [
            ...topBayes.map(
              (c, idx) =>
                `#${idx + 1} ajustado: ${c.name} (${c.platform}) · ${formatExact(c.eb_score)} pts est. (promedio bruto ${formatExact(c.raw_avg)} en ${c.posts} posts).`
            ),
            topRaw[0]
              ? `Mayor volumen bruto: ${topRaw[0].name} (${topRaw[0].platform}) con ${formatExact(topRaw[0].engagement)} interacciones totales.`
              : '',
          ].filter(Boolean),
        },
        {
          label: 'Interpretación',
          text: 'El ajuste por volumen evita que una cuenta con 1 o 2 publicaciones atípicas supere a perfiles con desempeño sostenido; aun así, no controla diferencias de audiencia entre plataformas.',
        },
      ],
      scopeNote,
      followUps: ['¿Qué diferencias existen entre plataformas?', '¿Qué formatos destacan?'],
    };
  }

  // 4. Temporal evolution / spikes / momentum
  if (/(evoluci|tendencia|pico|anomal|estabilidad|ritmo|mitad|creci)/.test(q)) {
    const pk = ctx.temporal.peak_day;
    const mom = ctx.temporal.momentum[0];
    const deltaText =
      u.delta_engagement_pct !== null
        ? `${formatPct(u.delta_engagement_pct, true)} (${u.delta_engagement >= 0 ? '+' : ''}${formatExact(u.delta_engagement)} interacciones)`
        : 'sin ventana previa comparable para este corte';
    return {
      mode: 'deterministic',
      title: 'Evolución temporal y picos de actividad',
      sections: [
        {
          label: 'Hallazgo principal',
          text: `En ${v.period_label}, el conjunto suma ${formatExact(u.total_engagement)} interacciones (${deltaText})${pk ? `, con pico máximo el ${formatDateShort(pk.date)} (${formatExact(pk.engagement)} interacciones en ${pk.posts} posts)` : ''}.`,
        },
        {
          label: 'Evidencia numérica',
          items: [
            ...(ctx.temporal.spikes || []).slice(0, 3).map(
              (sp) => `Pico destacado: ${formatDateShort(sp.date)} · ${formatExact(sp.engagement)} inter. (${sp.posts} posts).`
            ),
            mom
              ? `Mayor variación interna (2.ª vs. 1.ª mitad): ${mom.short} (${formatPct(mom.delta_pct, true)} · ${mom.status}).`
              : '',
          ].filter(Boolean),
        },
        {
          label: 'Interpretación',
          text: 'Las series diarias en redes muestran alta asimetría: pocos días con eventos o piezas virales explican una porción relevante del volumen del periodo.',
        },
      ],
      scopeNote,
      followUps: ['¿Qué publicaciones sobresalen?', '¿Qué marcas concentran las interacciones?'],
    };
  }

  // 5. Platforms comparison
  if (/(plataforma|red social|redes|facebook|instagram|tiktok|twitter|diferencia)/.test(q)) {
    const pls = ctx.platforms;
    const lead = pls[0];
    return {
      mode: 'deterministic',
      title: 'Comparativa entre plataformas',
      sections: [
        {
          label: 'Hallazgo principal',
          text: lead
            ? `${lead.label} encabeza la generación de interacciones en esta selección con el ${formatSharePct(lead.share_pct)} (${formatExact(lead.engagement)} interacciones en ${formatExact(lead.posts)} posts).`
            : 'Sin actividad por plataforma en esta selección.',
        },
        {
          label: 'Evidencia numérica',
          items: pls.map(
            (p) =>
              `${p.label} (${p.profiles} perfiles): ${formatExact(p.engagement)} inter. (${formatSharePct(p.share_pct)}) · ${formatExact(p.posts)} posts · prom. ${formatExact(p.avg_per_post)}/post.`
          ),
        },
        {
          label: 'Interpretación',
          text: 'Las métricas de interacción y formato no son estrictamente equivalentes entre redes: TikTok aporta además reproducciones de video verificadas, mientras Instagram no entrega compartidos por post.',
        },
      ],
      scopeNote,
      followUps: ['¿Qué formatos destacan?', '¿Qué perfiles tienen mejor rendimiento por publicación?'],
    };
  }

  // 6. Formats & narratives
  if (/(formato|reel|video|foto|carrusel|álbum|tema|narrativa)/.test(q)) {
    const topFmt = ctx.formats[0];
    const topNar = ctx.narratives[0];
    const sourceText = ctx.sample_metrics.format_source_is_full
      ? 'inventario completo de 360 días'
      : `muestra de ${s.sample_posts_count} publicaciones destacadas (${formatSharePct(s.sample_coverage_pct)})`;
    return {
      mode: 'deterministic',
      title: 'Rendimiento por formato y temas predominantes',
      sections: [
        {
          label: 'Hallazgo principal',
          text: `Según ${sourceText}, ${topFmt ? `el formato con mayor promedio es ${topFmt.label} (${formatExact(topFmt.avg_engagement)} inter./post)` : 'no hay formatos activos'}${topNar ? `; en la muestra destacada lidera por mediana la narrativa «${topNar.name}» (${formatExact(topNar.median)} inter. típicas)` : ''}.`,
        },
        {
          label: 'Evidencia numérica',
          items: [
            ...ctx.formats.slice(0, 3).map(
              (f) => `Formato ${f.label}: ${formatExact(f.count)} posts · promedio ${formatExact(f.avg_engagement)} inter./post.`
            ),
            ...ctx.narratives.slice(0, 3).map(
              (n) => `Tema ${n.name} (muestra): ${n.count} posts · mediana ${formatExact(n.median)} inter.${n.low_sample ? ' (muestra reducida)' : ''}.`
            ),
          ],
        },
        {
          label: 'Recomendación',
          text: 'Contrasta siempre el promedio con la mediana temática para evitar apostar recursos solo por un pico aislado.',
        },
      ],
      scopeNote,
      followUps: ['¿Qué publicaciones sobresalen?', '¿Qué oportunidades estratégicas identificas?'],
    };
  }

  // 7. Highlighted posts
  if (/(publicaci|post|sobresal|viral|mejor contenido)/.test(q)) {
    const topP = ctx.top_posts.slice(0, 3);
    return {
      mode: 'deterministic',
      title: 'Publicaciones destacadas de la muestra',
      sections: [
        {
          label: 'Hallazgo principal',
          text: topP[0]
            ? `En la muestra de ${s.sample_posts_count} publicaciones destacadas (${formatSharePct(s.sample_coverage_pct)} del universo), lidera una pieza de ${topP[0].brand_short} en ${topP[0].platform} con ${formatExact(topP[0].engagement)} interacciones (${formatDateShort(topP[0].date)}).`
            : 'No hay publicaciones destacadas registradas en esta selección.',
        },
        {
          label: 'Evidencia numérica',
          items: topP.map(
            (p, i) =>
              `#${i + 1} · ${p.brand_short} (${p.platform}, ${p.format}, ${formatDateShort(p.date)}): ${formatExact(p.engagement)} inter. · "${p.caption_preview || 'Sin texto'}"`
          ),
        },
      ],
      scopeNote,
      followUps: ['¿Qué formatos destacan?', '¿Qué temas funcionan mejor?'],
    };
  }

  // 8. Opportunities & strategic recommendations
  if (/(oportunidad|estrateg|recomend|mejorar|qué hacer|implicaci)/.test(q)) {
    const leadBrand = ctx.brands[0];
    const secondBrand = ctx.brands[1];
    const topBayes = ctx.top_channels_bayesian[0];
    const topNar = ctx.narratives[0];
    const inactiveChannels = u.total_channel_count - u.active_channel_count;
    return {
      mode: 'deterministic',
      title: 'Oportunidades estratégicas y recomendaciones',
      sections: [
        {
          label: 'Hallazgo principal',
          text: `La conversación actual presenta ${ctx.concentration?.label?.toLowerCase() || 'concentración observable'} (HHI ${ctx.concentration?.hhi ?? '—'}) y ${inactiveChannels} de ${u.total_channel_count} perfiles sin publicaciones en ${v.period_label}.`,
        },
        {
          label: 'Evidencia numérica',
          items: [
            leadBrand ? `Actor principal: ${leadBrand.short} con ${formatSharePct(leadBrand.share_pct)} (${formatExact(leadBrand.engagement)} inter.).` : '',
            secondBrand && secondBrand.engagement > 0 ? `Segundo actor: ${secondBrand.short} con ${formatSharePct(secondBrand.share_pct)} (${formatExact(secondBrand.avg_per_post)} prom./post).` : '',
            topBayes ? `Canal más sólido ajustado por volumen: ${topBayes.name} (${topBayes.platform}, ${formatExact(topBayes.eb_score)} pts est.).` : '',
            topNar ? `Tema con mayor respuesta típica muestral: ${topNar.name} (mediana ${formatExact(topNar.median)}).` : '',
          ].filter(Boolean),
        },
        {
          label: 'Implicación estratégica',
          text: 'Una alta dependencia de un solo actor eleva la vulnerabilidad comunicacional si baja su ritmo; fortalecer la respuesta de cuentas institucionales y temas de alta mediana diversifica el alcance orgánico.',
        },
        {
          label: 'Recomendación',
          text: `1) Revisar qué perfiles entre los ${inactiveChannels} inactivos conviene reactivar o depurar; 2) Replicar narrativas con mediana alta (${topNar?.name || 'temas locales'}) en formatos de video corto; 3) Monitorear el tablero en modo "Sin Siero" para medir el ecosistema institucional propio.`,
        },
      ],
      scopeNote,
      followUps: ['¿Qué cambia cuando excluimos a Sebastián Siero?', '¿Qué perfiles tienen mejor rendimiento por publicación?'],
    };
  }

  // 9. Executive Summary / Concentration / Brand Leader / General default
  const lead = ctx.brands[0];
  const second = ctx.brands[1];
  const topNet = ctx.platforms[0];
  const pk = ctx.temporal.peak_day;
  const deltaText =
    u.delta_engagement_pct !== null
      ? `${formatPct(u.delta_engagement_pct, true)} vs. periodo previo`
      : 'sin periodo previo comparable';

  return {
    mode: 'deterministic',
    title: `Informe ejecutivo · ${v.tab_label}`,
    sections: [
      {
        label: 'Hallazgo principal',
        text: `En ${v.period_label} (${v.brands_label}, ${v.platform_label}), el ecosistema suma ${formatExact(u.total_engagement)} interacciones en ${formatExact(u.total_posts)} publicaciones (${deltaText}).${lead ? ` Lidera ${lead.short} con el ${formatSharePct(lead.share_pct)}.` : ''}`,
      },
      {
        label: 'Evidencia numérica',
        items: [
          `Universo agregado: ${formatExact(u.total_engagement)} interacciones · ${formatExact(u.total_posts)} posts · promedio ${formatExact(u.avg_engagement_per_post)} inter./post · ${u.active_channel_count}/${u.total_channel_count} perfiles activos.`,
          `Muestra de destacadas: ${s.sample_posts_count} posts (${formatSharePct(s.sample_coverage_pct)} del total) con mediana de ${formatExact(s.sample_median)} inter./post.`,
          lead ? `Top marcas: ${lead.short} (${formatSharePct(lead.share_pct)})${second && second.engagement > 0 ? ` y ${second.short} (${formatSharePct(second.share_pct)})` : ''} · Concentración HHI ${ctx.concentration?.hhi ?? '—'} (${ctx.concentration?.label || '—'}).` : '',
          topNet ? `Red principal: ${topNet.label} (${formatSharePct(topNet.share_pct)})${pk ? ` · Pico diario: ${formatDateShort(pk.date)} (${formatExact(pk.engagement)} inter.)` : ''}.` : '',
        ].filter(Boolean),
      },
      {
        label: 'Interpretación',
        text: v.siero_excluded
          ? 'Con Sebastián Siero excluido, los totales y cuotas reflejan exclusivamente el desempeño relativo del resto de marcas monitoreadas.'
          : `Los promedios diarios pueden verse impulsados por picos puntuales; la mediana muestral (${formatExact(s.sample_median)}) describe mejor el resultado habitual por post.`,
      },
      {
        label: 'Recomendación',
        text: 'Profundiza comparando la vista actual con la exclusión de Sebastián Siero o revisa el ranking ajustado por volumen en «Insights» y «Canales».',
      },
    ],
    scopeNote,
    followUps: [
      v.siero_excluded ? '¿Cómo cambia al incluir a Sebastián Siero?' : '¿Qué cambia cuando excluimos a Sebastián Siero?',
      '¿Qué oportunidades estratégicas identificas?',
    ],
  };
}
