import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Filter,
  Flame,
  Globe2,
  Hash,
  HeartPulse,
  Info,
  Layers,
  MessageSquareQuote,
  Plus,
  Radio,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import brumLogo from '../assets/brum-logo.png';
import {
  LISTENING_PALETTE,
  LISTENING_PLATFORM_COLORS,
  aggregateCsvMentions,
  formatInt,
  formatReach,
  matchesBooleanQuery,
  normalizeListeningText,
  parseBrand24Csv,
  parseTermList,
} from './brand24Utils';

const LISTENING_SECTIONS = [
  { id: 'overview', label: 'Resumen y Volumen', icon: BarChart3 },
  { id: 'sentiment', label: 'Sentimiento y Reputación', icon: HeartPulse },
  { id: 'narratives', label: 'Temas y Narrativas', icon: Layers },
  { id: 'sources', label: 'Fuentes y Canales', icon: Globe2 },
  { id: 'queries', label: 'Palabras Clave y 12 Búsquedas', icon: Hash },
  { id: 'mentions', label: 'Menciones y Alertas', icon: MessageSquareQuote },
];

const SENTIMENT_BADGE = {
  Positivo: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  Negativo: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
  Neutral: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
};

const RISK_BADGE = {
  'Muy alto': 'bg-rose-100 text-rose-800 border border-rose-200',
  Alto: 'bg-amber-100 text-amber-800 border border-amber-200',
  'Alto en municipio': 'bg-orange-100 text-orange-800 border border-orange-200',
  'Potencialmente alto': 'bg-yellow-100 text-yellow-800 border border-yellow-200',
  Crítica: 'bg-rose-100 text-rose-800 border border-rose-200',
  Alta: 'bg-amber-100 text-amber-800 border border-amber-200',
  Media: 'bg-purple-100 text-purple-800 border border-purple-200',
};

function SectionHeader({ icon: Icon, title, subtitle, badge }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
      <div className="flex items-start gap-2.5">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#682C7C]/10 text-[#682C7C]">
          <Icon className="h-4.5 w-4.5" />
        </div>
        <div>
          <h2 className="text-base font-bold text-[#292035] sm:text-lg">{title}</h2>
          {subtitle && <p className="text-xs text-[#635C72]">{subtitle}</p>}
        </div>
      </div>
      {badge && (
        <span className="inline-flex items-center rounded-full bg-[#F7F6FA] px-3 py-1 text-[11px] font-semibold text-[#635C72] ring-1 ring-[#E5E0EB]">
          {badge}
        </span>
      )}
    </div>
  );
}

function KpiCard({ label, value, sub, delta, accent = 'purple' }) {
  const accentMap = {
    purple: 'border-t-[#682C7C]',
    teal: 'border-t-[#008991]',
    amber: 'border-t-[#F2BB39]',
    rose: 'border-t-rose-600',
    emerald: 'border-t-emerald-600',
  };
  return (
    <div
      className={`rounded-2xl border border-[#E5E0EB] border-t-4 ${accentMap[accent] || accentMap.purple} bg-white p-4 shadow-sm`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#635C72]">
          {label}
        </span>
        {delta && (
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
              delta.startsWith('+')
                ? 'bg-emerald-50 text-emerald-700'
                : delta.startsWith('-')
                ? 'bg-rose-50 text-rose-700'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            {delta}
          </span>
        )}
      </div>
      <div className="mt-2 text-2xl font-extrabold tabular-nums text-[#292035] sm:text-3xl">
        {value}
      </div>
      {sub && <p className="mt-1.5 text-xs leading-relaxed text-[#635C72]">{sub}</p>}
    </div>
  );
}

export default function SocialListeningApp({ onSwitchModule }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [section, setSection] = useState('overview');
  const [windowMode, setWindowMode] = useState('30d'); // '30d' | '180d'
  const [narrativeFilter, setNarrativeFilter] = useState('ALL');
  const [mentionPlatform, setMentionPlatform] = useState('ALL');
  const [mentionSentiment, setMentionSentiment] = useState('ALL');
  const [mentionScope, setMentionScope] = useState('ALL');
  const [mentionSearch, setMentionSearch] = useState('');

  // Custom / Imported 12 Boolean rules (+ mandatory / - exclusions) stored locally
  const [customRules, setCustomRules] = useState(() => {
    try {
      const saved = localStorage.getItem('brumBrand24BooleanRules');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [activeRuleId, setActiveRuleId] = useState('ALL');
  const [ruleDraft, setRuleDraft] = useState({
    name: '',
    group: 'Identidad del Actor y Cargos',
    baseTerms: '',
    requiredTerms: '',
    excludedTerms: '',
  });

  // Imported CSV mentions (optional session enrichment from official Brand24 export)
  const [csvMentions, setCsvMentions] = useState(null);
  const [csvFileName, setCsvFileName] = useState('');
  const [csvError, setCsvError] = useState('');
  const csvInputRef = useRef(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.__LISTENING_DATA__) {
      setData(window.__LISTENING_DATA__);
      return undefined;
    }
    let active = true;
    fetch('/data/brand24.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json) => {
        if (active) setData(json);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('brumBrand24BooleanRules', JSON.stringify(customRules));
    } catch {}
  }, [customRules]);

  const activeRule = useMemo(
    () => customRules.find((r) => r.id === activeRuleId) || null,
    [customRules, activeRuleId]
  );

  const csvAggregates = useMemo(
    () => (csvMentions ? aggregateCsvMentions(csvMentions, activeRule) : null),
    [csvMentions, activeRule]
  );

  const handleCsvUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvError('');
    try {
      const text = await file.text();
      const parsed = parseBrand24Csv(text);
      if (parsed.length === 0) {
        setCsvError(
          'No se detectaron filas válidas en el archivo. Asegúrate de usar un CSV estándar con encabezados (Date, Author, Content/Mention, Platform, Sentiment, Reach).'
        );
        return;
      }
      setCsvMentions(parsed);
      setCsvFileName(file.name);
      setSection('mentions');
    } catch (err) {
      setCsvError(`Error leyendo el CSV: ${err.message}`);
    }
  };

  const addBooleanRule = (e) => {
    e.preventDefault();
    if (!ruleDraft.name.trim()) return;
    const next = {
      id: `B24-${Date.now()}`,
      name: ruleDraft.name.trim(),
      group: ruleDraft.group,
      baseTerms: parseTermList(ruleDraft.baseTerms),
      requiredTerms: parseTermList(ruleDraft.requiredTerms),
      excludedTerms: parseTermList(ruleDraft.excludedTerms),
    };
    setCustomRules((prev) => [...prev, next].slice(0, 12));
    setRuleDraft({
      name: '',
      group: ruleDraft.group,
      baseTerms: '',
      requiredTerms: '',
      excludedTerms: '',
    });
  };

  const filteredMentions = useMemo(() => {
    const base = csvMentions || data?.verifiedMentionsSample || [];
    const q = normalizeListeningText(mentionSearch);
    return base.filter((m) => {
      if (mentionPlatform !== 'ALL' && m.platform !== mentionPlatform) return false;
      if (mentionSentiment !== 'ALL' && m.sentiment !== mentionSentiment) return false;
      if (mentionScope !== 'ALL' && m.scope !== mentionScope) return false;
      if (
        activeRule &&
        !matchesBooleanQuery(`${m.excerpt} ${m.author} ${m.narrative || ''} ${m.keyword || ''}`, activeRule)
      ) {
        return false;
      }
      if (q) {
        const hay = normalizeListeningText(
          `${m.author} ${m.excerpt} ${m.narrative} ${m.episode || ''} ${m.platform}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    csvMentions,
    data,
    mentionPlatform,
    mentionSentiment,
    mentionScope,
    mentionSearch,
    activeRule,
  ]);

  if (error) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-900">
          <h2 className="text-lg font-bold">No se pudo cargar el módulo Social Listening</h2>
          <p className="mt-1 text-sm">{error}</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-[#635C72]">
        Cargando datos verificados de Escucha Digital...
      </div>
    );
  }

  const w30 = data.window30d;
  const w180 = data.window180d;
  const availablePlatforms = [...new Set((csvMentions || data.verifiedMentionsSample).map((m) => m.platform))];
  const availableScopes = [...new Set((csvMentions || data.verifiedMentionsSample).map((m) => m.scope))];

  return (
    <div className="min-h-screen bg-[#F7F6FA] pb-20 text-[#292035]">
      {/* Module Header */}
      <div
        className="border-b-2 border-[#008991] text-white shadow-md"
        style={{ background: 'linear-gradient(135deg, #292035 0%, #682C7C 58%, #008991 100%)' }}
      >
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3.5">
            <img
              src={brumLogo}
              alt="Brum"
              className="h-10 w-auto shrink-0 object-contain sm:h-11"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#008991]/25 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-cyan-200 ring-1 ring-cyan-300/30">
                  <Radio className="h-3 w-3" /> Social Listening · Conversación Abierta
                </span>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-purple-100">
                  Monitor Reputacional Brum
                </span>
              </div>
              <h1 className="mt-1 text-lg font-extrabold tracking-tight text-white sm:text-xl">
                Escucha Digital y Reputación — {data.meta.subject}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Period Switcher */}
            <div className="inline-flex rounded-full bg-black/25 p-1 ring-1 ring-white/15">
              <button
                type="button"
                onClick={() => setWindowMode('30d')}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                  windowMode === '30d'
                    ? 'bg-[#008991] text-white shadow-sm'
                    : 'text-purple-100 hover:text-white'
                }`}
              >
                30 días (18 nov – 17 dic)
              </button>
              <button
                type="button"
                onClick={() => setWindowMode('180d')}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                  windowMode === '180d'
                    ? 'bg-[#008991] text-white shadow-sm'
                    : 'text-purple-100 hover:text-white'
                }`}
              >
                6 meses (17 jun – 17 dic)
              </button>
            </div>

            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F2BB39] px-3.5 py-1.5 text-xs font-extrabold text-[#292035] shadow-sm transition hover:brightness-105"
            >
              <Upload className="h-3.5 w-3.5" />
              Importar CSV de menciones
            </button>
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,.txt"
              onChange={handleCsvUpload}
              className="hidden"
            />
          </div>
        </div>

        {/* Sub-navigation bar for the 8 Listening areas */}
        <div className="mx-auto max-w-[1440px] px-4 pb-3 sm:px-6">
          <nav
            aria-label="Secciones de Social Listening"
            className="flex items-center gap-1.5 overflow-x-auto rounded-full bg-[#180B22]/70 p-1.5 ring-1 ring-white/10"
          >
            {LISTENING_SECTIONS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'bg-gradient-to-r from-[#008991] to-[#00B4D8] text-white shadow'
                      : 'text-purple-100/90 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Main Container */}
      <main className="mx-auto max-w-[1440px] space-y-5 px-4 pt-5 sm:px-6">
        {/* Source Rigor & Sync Disclosure Banner */}
        <div className="flex flex-col gap-2 rounded-2xl border border-[#E5E0EB] bg-white p-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-xs text-[#635C72]">
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-[#008991]" />
            <div>
              <span className="font-bold text-[#292035]">Fuente Escucha Digital (independiente de Analítica de Canales):</span>{' '}
              {csvMentions ? (
                <span>
                  Mostrando <strong className="text-[#008991]">{formatInt(csvMentions.length)} menciones reales</strong> desde{' '}
                  <code>{csvFileName}</code> junto al corte base de informes.
                </span>
              ) : (
                <span>{data.meta.sourceMechanism}</span>
              )}
              <span className="ml-1.5 inline-block text-[11px] text-[#635C72]">
                · {data.meta.liveSyncStatus}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {csvMentions && (
              <button
                type="button"
                onClick={() => {
                  setCsvMentions(null);
                  setCsvFileName('');
                }}
                className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-3 py-1 text-[11px] font-bold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100"
              >
                <RotateCcw className="h-3 w-3" /> Quitar CSV
              </button>
            )}
            {onSwitchModule && (
              <button
                type="button"
                onClick={() => onSwitchModule('canales')}
                className="inline-flex items-center gap-1 rounded-full bg-[#682C7C]/10 px-3 py-1 text-[11px] font-bold text-[#682C7C] hover:bg-[#682C7C]/20"
              >
                Ir a Canales y Ecosistema →
              </button>
            )}
          </div>
        </div>

        {csvError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-800">
            {csvError}
          </div>
        )}

        {/* ==================== 1 & 2: RESUMEN + VOLUMEN Y EVOLUCIÓN ==================== */}
        {section === 'overview' && (
          <div className="space-y-5">
            {windowMode === '30d' ? (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <KpiCard
                    label="Menciones totales (30d)"
                    value={formatInt(w30.summary.totalMentions)}
                    delta={`${w30.summary.mentionsDeltaPct}%`}
                    sub={`Periodo previo (19 oct – 17 nov): ${formatInt(w30.summary.prevMentions)}. Mención directa a Siero: ${formatInt(w30.summary.sieroDirectMentions)}.`}
                    accent="purple"
                  />
                  <KpiCard
                    label="Alcance estimado (30d)"
                    value={formatReach(w30.summary.totalReach)}
                    delta={`+${w30.summary.reachDeltaPct}%`}
                    sub={`vs. ${formatReach(w30.summary.prevReach)} previo. Pico el ${w30.summary.peakDay.label} (${w30.summary.peakDay.reachDisplay}).`}
                    accent="teal"
                  />
                  <KpiCard
                    label="Sentimiento positivo / negativo"
                    value={`${w30.summary.positivePct}% / ${w30.summary.negativePct}%`}
                    sub={`${w30.summary.positiveMentions} positivas · ${w30.summary.negativeMentions} negativas · ${w30.summary.neutralMentions} neutras (${w30.summary.neutralPct}%).`}
                    accent="emerald"
                  />
                  <KpiCard
                    label="Propiedad y origen (30d)"
                    value={`${formatInt(w30.summary.earnedMentions)} ganadas`}
                    sub={`Solo ${w30.summary.ownedMentions} menciones propias (95,7% TikTok). ${formatInt(w30.summary.gtMentions)} geolocalizadas en GT.`}
                    accent="rose"
                  />
                </div>

                {/* Methodological Noise Note */}
                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-950">
                  <div className="flex items-start gap-2.5">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <div>
                      <span className="font-bold">Control metodológico de ruido (ventana 30 días):</span>{' '}
                      {data.meta.noiseCaveat}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <KpiCard
                  label="Universo global (6 meses)"
                  value={formatInt(w180.summary.globalMentions)}
                  sub={`Todas las plataformas (17 jun – 17 dic · 184 días). Alcance global: ${formatReach(w180.summary.globalReach)}.`}
                  accent="purple"
                />
                <KpiCard
                  label="Medios periodísticos (News/Blogs/Web)"
                  value={formatInt(w180.summary.pressMentions)}
                  sub={`Alcance estimado en prensa: ${formatReach(w180.summary.pressReach)}. Mes pico prensa: Sep (384 menciones, 2,96 M alcance).`}
                  accent="teal"
                />
                <KpiCard
                  label="Negatividad: Global vs Prensa"
                  value={`${w180.summary.globalNegativePct}% vs ${w180.summary.pressNegativePct}%`}
                  sub={`${formatInt(w180.summary.globalNegative)} neg. globales vs ${formatInt(w180.summary.pressNegative)} neg. en prensa (93,4% neutra en medios).`}
                  accent="rose"
                />
                <KpiCard
                  label="Pico semestral de negatividad"
                  value="30 jul: 225 (148 neg)"
                  sub="Debate IUSI / ANAM (29–31 jul) marcó el mayor pico de menciones negativas en todo el semestre."
                  accent="amber"
                />
              </div>
            )}

            {/* Chart + Chronological Episodes / CSV Daily */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="min-w-0 rounded-2xl border border-[#E5E0EB] bg-white p-5 shadow-xs lg:col-span-7">
                <SectionHeader
                  icon={TrendingUp}
                  title={
                    csvAggregates && csvAggregates.dailySeries.length > 0
                      ? 'Evolución diaria desde CSV cargado'
                      : windowMode === '30d'
                      ? 'Pulso diario real de menciones y negatividad (18 nov – 17 dic 2026)'
                      : 'Evolución mensual de menciones totales, prensa y negatividad (17 jun – 17 dic 2026)'
                  }
                  subtitle={
                    csvAggregates && csvAggregates.dailySeries.length > 0
                      ? `${formatInt(csvAggregates.totalMentions)} menciones filtradas del CSV cargado en sesión`
                      : windowMode === '30d'
                      ? `${formatInt(w30.summary.totalMentions)} menciones totales vs. menciones directas a Siero (${formatInt(w30.summary.sieroDirectMentions)}) y negativas (${formatInt(w30.summary.negativeMentions)}).`
                      : `Comparación mensual de universo global (${formatInt(w180.summary.globalMentions)}) y menciones en prensa (${formatInt(w180.summary.pressMentions)}).`
                  }
                  badge={csvAggregates ? 'CSV en sesión' : windowMode === '30d' ? 'Serie diaria real 30d' : 'Serie real 6m'}
                />
                <div className="h-[290px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    {csvAggregates && csvAggregates.dailySeries.length > 0 ? (
                      <ComposedChart data={csvAggregates.dailySeries} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E0EB" />
                        <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#635C72' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#635C72' }} />
                        <Tooltip />
                        <Bar dataKey="mentions" name="Menciones" fill="#682C7C" radius={[6, 6, 0, 0]} />
                        <Line type="monotone" dataKey="negative" name="Negativas" stroke="#DC2626" strokeWidth={2.5} dot={{ r: 3 }} />
                      </ComposedChart>
                    ) : windowMode === '30d' && w30.dailySeries ? (
                      <ComposedChart data={w30.dailySeries} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E0EB" />
                        <XAxis dataKey="shortDate" tick={{ fontSize: 10, fill: '#635C72' }} interval={3} />
                        <YAxis tick={{ fontSize: 11, fill: '#635C72' }} />
                        <Tooltip formatter={(val, name) => [formatInt(val), name]} />
                        <Bar dataKey="mentions" name="Menciones totales" fill="#682C7C" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="sieroDirectMentions" name="Mención directa Siero" fill="#008991" radius={[4, 4, 0, 0]} />
                        <Line type="monotone" dataKey="negative" name="Negativas" stroke="#DC2626" strokeWidth={2.5} dot={{ r: 2.5 }} />
                      </ComposedChart>
                    ) : (
                      <ComposedChart data={w180.monthlyGlobalSeries || w180.monthlySeries} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E0EB" />
                        <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#635C72' }} />
                        <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#635C72' }} />
                        <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#DC2626' }} />
                        <Tooltip
                          formatter={(val, name) => [formatInt(val), name]}
                          labelFormatter={(l) => `Mes: ${l}`}
                        />
                        <Bar yAxisId="left" dataKey="mentions" name="Menciones globales" fill="#682C7C" radius={[6, 6, 0, 0]} />
                        <Line
                          yAxisId="right"
                          type="monotone"
                          dataKey="negative"
                          name="Negativas globales"
                          stroke="#DC2626"
                          strokeWidth={2.5}
                          dot={{ r: 4 }}
                        />
                      </ComposedChart>
                    )}
                  </ResponsiveContainer>
                </div>

                {/* Key Window Highlights */}
                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-xl bg-[#F7F6FA] p-3 text-xs">
                    <span className="font-bold text-[#682C7C]">Pico semana 09–15 dic (30d):</span>{' '}
                    <span className="font-semibold text-[#292035]">
                      {w30.summary.peakNegativeWeek.totalMentions} menciones ({w30.summary.peakNegativeWeek.negativeMentions} negativas)
                    </span>
                    <p className="mt-0.5 text-[11px] text-[#635C72]">
                      Coincide con gira Ilotenango (13 dic, 1,45 M alcance), Festival Navideño y quejas en X (11 dic: 20 neg.).
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F7F6FA] p-3 text-xs">
                    <span className="font-bold text-[#008991]">Semana 25 nov – 01 dic (30d):</span>{' '}
                    <span className="font-semibold text-[#292035]">
                      {w30.summary.secondNegativeWeek.negativeMentions} menciones negativas
                    </span>
                    <p className="mt-0.5 text-[11px] text-[#635C72]">
                      {w30.summary.secondNegativeWeek.note}
                    </p>
                  </div>
                </div>
              </div>

              {/* Chronological Episode Feed (13 verified episodes 30d) */}
              <div className="min-w-0 rounded-2xl border border-[#E5E0EB] bg-white p-5 shadow-xs lg:col-span-5">
                <SectionHeader
                  icon={Activity}
                  title="Línea cronológica de episodios (30 días)"
                  subtitle="13 episodios trazados del 18 nov al 18 dic 2026 con origen y trayectoria."
                  badge="13 episodios"
                />
                <div className="max-h-[380px] space-y-2.5 overflow-y-auto pr-1">
                  {w30.episodes.map((ep) => (
                    <div
                      key={ep.id}
                      className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA]/70 p-3 transition hover:border-[#682C7C]/40"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-[11px] font-extrabold text-[#682C7C]">
                          {ep.id} · {ep.dates}
                        </span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#635C72] ring-1 ring-[#E5E0EB]">
                          {ep.pattern}
                        </span>
                      </div>
                      <h3 className="mt-1 text-xs font-bold text-[#292035]">{ep.title}</h3>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#635C72]">{ep.summary}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-[#008991]">
                        <span>Volumen: {ep.volume}</span>
                        <span>·</span>
                        <span>Tono: {ep.tone}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== 3: SENTIMIENTO Y REPUTACIÓN ==================== */}
        {section === 'sentiment' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Emotions Chart */}
              <div className="min-w-0 rounded-2xl border border-[#E5E0EB] bg-white p-5 shadow-xs lg:col-span-6">
                <SectionHeader
                  icon={HeartPulse}
                  title="Emociones predominantes en la conversación (30d)"
                  subtitle={`Emociones positivas: ${w30.emotions.positiveGroupPct}% vs. negativas: ${w30.emotions.negativeGroupPct}% (clasificación emocional automática)`}
                  badge="18 nov – 18 dic"
                />
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={w30.emotions.items}
                      layout="vertical"
                      margin={{ top: 5, right: 24, left: 20, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E0EB" horizontal={false} />
                      <XAxis type="number" unit="%" tick={{ fontSize: 11, fill: '#635C72' }} />
                      <YAxis
                        type="category"
                        dataKey="label"
                        width={150}
                        tick={{ fontSize: 11, fill: '#292035', fontWeight: 600 }}
                      />
                      <Tooltip formatter={(v) => [`${v}%`, 'Participación emocional']} />
                      <Bar dataKey="pct" radius={[0, 6, 6, 0]}>
                        {w30.emotions.items.map((item) => (
                          <Cell
                            key={item.key}
                            fill={item.polarity === 'positive' ? '#008991' : '#DC2626'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-2 text-xs text-[#635C72]">
                  <strong>Lectura analítica:</strong> Alegría (33%), Anticipación (18%) y Confianza (18%) proceden sobre todo de obras y eventos navideños/Unionista; Enojo (11%), Asco (9%) y Desconfianza (6%) se concentran en X sobre ANAM, Codedes y agua.
                </p>
              </div>

              {/* Negative Rate by Platform + Local vs National */}
              <div className="min-w-0 rounded-2xl border border-[#E5E0EB] bg-white p-5 shadow-xs lg:col-span-6">
                <SectionHeader
                  icon={ShieldAlert}
                  title="Tasa de negatividad por plataforma (30d)"
                  subtitle="X concentra el debate crítico (32,5% neg.); TikTok, News y Facebook se mantienen por debajo de 5%."
                  badge="Polarización por canal"
                />
                <div className="h-[230px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={[...w30.platforms].sort((a, b) => b.negativeRatePct - a.negativeRatePct)}
                      margin={{ top: 10, right: 16, left: 0, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E0EB" />
                      <XAxis dataKey="platform" tick={{ fontSize: 11, fill: '#292035' }} />
                      <YAxis unit="%" tick={{ fontSize: 11, fill: '#635C72' }} />
                      <Tooltip formatter={(v) => [`${v}%`, 'Tasa negativa']} />
                      <Bar dataKey="negativeRatePct" name="Tasa negativa" radius={[6, 6, 0, 0]}>
                        {[...w30.platforms]
                          .sort((a, b) => b.negativeRatePct - a.negativeRatePct)
                          .map((p) => (
                            <Cell
                              key={p.platform}
                              fill={p.negativeRatePct > 15 ? '#DC2626' : '#682C7C'}
                            />
                          ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Local vs National */}
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {w180.summary.localVsNational.map((item) => (
                    <div key={item.scope} className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#292035]">{item.scope}</span>
                        <span className="text-sm font-extrabold text-[#682C7C]">{item.sharePct}%</span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#635C72]">{item.topics}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Reputation Matrix + Contraste informativo */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 shadow-xs">
                <SectionHeader
                  icon={Flame}
                  title="Mapa de vulnerabilidades reputacionales"
                  subtitle="Auditoría periodística cualitativa complementaria (no reemplaza porcentajes del monitoreo abierto)."
                  badge="Auditoría reputacional"
                />
                <div className="space-y-2">
                  {w180.reputationRiskBaseline.map((row) => (
                    <div
                      key={row.narrative}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E0EB] px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-[#292035]">{row.narrative}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-[#635C72]">Rec.: {row.recurrence}</span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            RISK_BADGE[row.risk] || 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {row.risk}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 shadow-xs">
                <SectionHeader
                  icon={CheckCircle2}
                  title="Contraste informativo: señalamiento vs respuesta"
                  subtitle="Documentación de respuestas o silencios observados al 17 dic 2026."
                  badge="Verificación 6m"
                />
                <div className="space-y-2.5">
                  {w180.responseContrasts.map((rc) => (
                    <div key={rc.episode} className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA]/60 p-3 text-xs">
                      <div className="font-bold text-[#682C7C]">{rc.episode}</div>
                      <p className="mt-1 text-[#292035]">
                        <strong>Señalamiento:</strong> {rc.claim}
                      </p>
                      <p className="mt-1 text-[#008991]">
                        <strong>Respuesta documentada:</strong> {rc.response}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== 4: TEMAS Y NARRATIVAS ==================== */}
        {section === 'narratives' && (
          <div className="space-y-5">
            {/* Live AI Topics (30d & 6m) */}
            {(windowMode === '30d' ? w30.aiTopics : w180.aiTopics) && (
              <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 shadow-xs">
                <SectionHeader
                  icon={Sparkles}
                  title={`Tópicos detectados automáticamente (${windowMode === '30d' ? '30 días' : '6 meses'})`}
                  subtitle="Participación de voz (Share of Voice), alcance y polaridad por gran eje temático."
                  badge="Agrupación temática real"
                />
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {(windowMode === '30d' ? w30.aiTopics : w180.aiTopics).map((tp) => (
                    <div key={tp.id} className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA]/70 p-3.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-[#292035]">
                          {tp.emoji} {tp.name}
                        </span>
                        <span className="rounded-full bg-[#682C7C]/10 px-2 py-0.5 text-[10px] font-bold text-[#682C7C]">
                          {tp.shareOfVoice}% SOV
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-[#635C72]">
                        <span>{formatInt(tp.mentions)} menciones</span>
                        <span>·</span>
                        <span>{formatReach(tp.reach)} alcance</span>
                      </div>
                      <div className="mt-2 flex items-center gap-2 text-[10px] font-bold">
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-700">+{tp.posPct}% pos</span>
                        <span className="rounded bg-rose-50 px-1.5 py-0.5 text-rose-700">-{tp.negPct}% neg</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 shadow-xs">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <SectionHeader
                  icon={Layers}
                  title="Matriz comparativa de narrativas (18 nov – 18 dic 2026)"
                  subtitle="9 narrativas previas monitoreadas + 3 narrativas nuevas detectadas (estimación sobre menciones en redes)."
                />
                <div className="inline-flex rounded-full bg-[#F7F6FA] p-1 ring-1 ring-[#E5E0EB]">
                  {[
                    { id: 'ALL', label: 'Todas (12)' },
                    { id: 'Previa', label: 'Previas (9)' },
                    { id: 'Nueva', label: 'Nuevas (3)' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setNarrativeFilter(opt.id)}
                      className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                        narrativeFilter === opt.id
                          ? 'bg-[#682C7C] text-white'
                          : 'text-[#635C72] hover:text-[#292035]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className="min-w-0 lg:col-span-5">
                  <div className="h-[360px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={w30.narratives.filter(
                          (n) => narrativeFilter === 'ALL' || n.origin === narrativeFilter
                        )}
                        layout="vertical"
                        margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E0EB" horizontal={false} />
                        <XAxis type="number" tick={{ fontSize: 11, fill: '#635C72' }} />
                        <YAxis
                          type="category"
                          dataKey="id"
                          width={40}
                          tick={{ fontSize: 11, fontWeight: 700, fill: '#292035' }}
                        />
                        <Tooltip
                          formatter={(val) => [`~${val} menciones est.`, 'Volumen']}
                          labelFormatter={(id) => {
                            const item = w30.narratives.find((x) => x.id === id);
                            return item ? `${item.id}: ${item.title}` : id;
                          }}
                        />
                        <Bar dataKey="mentionsEstimate" radius={[0, 6, 6, 0]}>
                          {w30.narratives
                            .filter((n) => narrativeFilter === 'ALL' || n.origin === narrativeFilter)
                            .map((n) => (
                              <Cell
                                key={n.id}
                                fill={n.origin === 'Nueva' ? '#F2BB39' : '#682C7C'}
                              />
                            ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="min-w-0 space-y-2.5 lg:col-span-7">
                  {w30.narratives
                    .filter((n) => narrativeFilter === 'ALL' || n.origin === narrativeFilter)
                    .map((n) => (
                      <div
                        key={n.id}
                        className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA]/60 p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                                n.origin === 'Nueva'
                                  ? 'bg-[#F2BB39]/30 text-[#292035]'
                                  : 'bg-[#682C7C]/15 text-[#682C7C]'
                              }`}
                            >
                              {n.id} · {n.origin}
                            </span>
                            <span className="font-bold text-[#292035]">{n.title}</span>
                          </div>
                          <span className="font-bold tabular-nums text-[#008991]">
                            ~{n.mentionsEstimate} ({n.shareOfTotalPct}%)
                          </span>
                        </div>
                        <p className="mt-1.5 leading-relaxed text-[#635C72]">{n.description}</p>
                        <div className="mt-2 flex flex-wrap gap-2 text-[10px] font-semibold">
                          <span className="rounded-full bg-white px-2 py-0.5 ring-1 ring-[#E5E0EB]">
                            Estado: {n.status}
                          </span>
                          <span className="rounded-full bg-white px-2 py-0.5 ring-1 ring-[#E5E0EB]">
                            Sentimiento: {n.sentiment}
                          </span>
                          <span className="rounded-full bg-white px-2 py-0.5 ring-1 ring-[#E5E0EB]">
                            Verificación: {n.verificationLevel}
                          </span>
                          <span className="rounded-full bg-white px-2 py-0.5 ring-1 ring-[#E5E0EB]">
                            Tendencia: {n.trend}
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>

            {/* 6-month Press Narratives */}
            <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 shadow-xs">
              <SectionHeader
                icon={FileSpreadsheet}
                title="Narrativas documentadas en medios periodísticos (6 meses: jun–dic 2026)"
                subtitle="Estado al cierre del 17 de diciembre de 2026 en News / Blogs / Web."
                badge="N-1 a N-9"
              />
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {w180.pressNarratives.map((pn) => (
                  <div key={pn.id} className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA]/70 p-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-[#682C7C]">{pn.id} · {pn.period}</span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#008991] ring-1 ring-[#E5E0EB]">
                        {pn.state} · {pn.trend}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-bold text-[#292035]">{pn.title}</h3>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#635C72]">{pn.summary}</p>
                    <p className="mt-1.5 text-[10px] font-semibold text-[#635C72]">Medios: {pn.media}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ==================== 5: FUENTES Y CANALES ==================== */}
        {section === 'sources' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="min-w-0 rounded-2xl border border-[#E5E0EB] bg-white p-5 shadow-xs lg:col-span-5">
                <SectionHeader
                  icon={Globe2}
                  title="Distribución de menciones por plataforma (30d)"
                  subtitle="Comparativa completa de 6 canales en conversación abierta (corte 18 dic)."
                />
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={w30.platforms}
                        dataKey="mentions"
                        nameKey="platform"
                        innerRadius={56}
                        outerRadius={92}
                        paddingAngle={2}
                      >
                        {w30.platforms.map((p) => (
                          <Cell
                            key={p.platform}
                            fill={LISTENING_PLATFORM_COLORS[p.platform] || '#682C7C'}
                          />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val, name) => [`${formatInt(val)} menciones`, name]} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 space-y-1.5">
                  {w30.platforms.map((p) => (
                    <div key={p.platform} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: LISTENING_PLATFORM_COLORS[p.platform] || '#682C7C' }}
                        />
                        <span className="font-bold text-[#292035]">{p.platform}</span>
                      </div>
                      <span className="tabular-nums text-[#635C72]">
                        {formatInt(p.mentions)} ({p.sharePct}%) ·{' '}
                        <strong className="text-rose-700">{p.negativeRatePct}% neg</strong>
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="min-w-0 rounded-2xl border border-[#E5E0EB] bg-white p-5 shadow-xs lg:col-span-7">
                <SectionHeader
                  icon={Radio}
                  title="Rol de cada plataforma y canales oficiales monitoreados"
                  subtitle="Diferencia operativa entre amplificación local, comunicación oficial y debate crítico."
                />
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E5E0EB] text-[11px] uppercase text-[#635C72]">
                        <th className="py-2 pr-3">Plataforma</th>
                        <th className="py-2 pr-3">Origen dominante</th>
                        <th className="py-2">Rol en el ecosistema</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E0EB]/70">
                      {w30.platforms.map((p) => (
                        <tr key={p.platform}>
                          <td className="py-2.5 pr-3 font-bold text-[#292035]">{p.platform}</td>
                          <td className="py-2.5 pr-3 text-[#635C72]">{p.dominantOrigin}</td>
                          <td className="py-2.5 text-[#292035]">{p.ecosystemRole}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Official Accounts, Press Sources, Citizen Voices */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              <div className="rounded-2xl border border-[#E5E0EB] bg-white p-4 shadow-xs">
                <h3 className="mb-3 text-sm font-bold text-[#682C7C]">Canales oficiales e institucionales (30d)</h3>
                <div className="space-y-2 text-xs">
                  {w30.sources.officialChannels.map((c) => (
                    <div key={`${c.account}-${c.platform}`} className="rounded-xl bg-[#F7F6FA] p-2.5">
                      <div className="flex items-center justify-between font-bold text-[#292035]">
                        <span>{c.account}</span>
                        <span className="text-[#008991]">{c.platform} · {c.mentions}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#635C72]">{c.sentiment} — {c.role}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#E5E0EB] bg-white p-4 shadow-xs">
                <h3 className="mb-3 text-sm font-bold text-[#008991]">Medios de comunicación monitorizados</h3>
                <div className="max-h-[380px] space-y-2 overflow-y-auto pr-1 text-xs">
                  {w180.pressSources.map((m) => (
                    <div key={m.domain} className="rounded-xl bg-[#F7F6FA] p-2.5">
                      <div className="flex items-center justify-between font-bold text-[#292035]">
                        <span>{m.domain}</span>
                        <span className="text-[11px] text-[#682C7C]">{m.relevantMentions} rel.</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#635C72]">
                        {m.type} · Narrativas: {m.narratives}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#E5E0EB] bg-white p-4 shadow-xs">
                <h3 className="mb-3 text-sm font-bold text-rose-700">Top cuentas e influenciadores detectados (30d)</h3>
                <div className="max-h-[380px] space-y-2 overflow-y-auto pr-1 text-xs">
                  {(w30.topAuthors || w30.sources.citizenVoices).map((v) => (
                    <div key={`${v.name || v.author}-${v.source || v.platform}`} className="rounded-xl bg-[#F7F6FA] p-2.5">
                      <div className="flex items-center justify-between gap-2 font-bold text-[#292035]">
                        <span>{v.name || v.author}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            SENTIMENT_BADGE[v.sentiment === 'positive' ? 'Positivo' : v.sentiment === 'negative' ? 'Negativo' : v.polarity] || SENTIMENT_BADGE.Neutral
                          }`}
                        >
                          {v.source || v.platform}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#635C72]">
                        {v.followers !== undefined ? (
                          <span>{formatInt(v.followers)} seg. · Influencia {v.influenceScore}/10 · {v.date}</span>
                        ) : (
                          <span>{v.focus}</span>
                        )}
                        {v.url && (
                          <a href={v.url} target="_blank" rel="noreferrer" className="font-bold text-[#008991] hover:underline">
                            Ver origen ↗
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== 6: PALABRAS CLAVE Y LAS 12 BÚSQUEDAS ==================== */}
        {section === 'queries' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Hashtags */}
              <div className="min-w-0 rounded-2xl border border-[#E5E0EB] bg-white p-5 shadow-xs lg:col-span-5">
                <SectionHeader
                  icon={Hash}
                  title="Hashtags detectados (30 días)"
                  subtitle="Los hashtags positivos dominantes provienen casi exclusivamente de contenido oficial."
                  badge="Indicadores de campaña"
                />
                <div className="space-y-2 text-xs">
                  {w30.hashtags.map((h) => (
                    <div
                      key={h.tag}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#E5E0EB] bg-[#F7F6FA]/70 px-3 py-2"
                    >
                      <div>
                        <div className="font-extrabold text-[#682C7C]">{h.tag}</div>
                        <div className="text-[11px] text-[#635C72]">{h.narrative}</div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5 text-[11px] font-bold">
                        {h.total !== null && (
                          <span className="rounded-full bg-white px-2 py-0.5 ring-1 ring-[#E5E0EB]">
                            {h.total}
                          </span>
                        )}
                        {h.positive !== null && (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700">
                            +{h.positive}
                          </span>
                        )}
                        {h.negative !== null && (
                          <span className="rounded-full bg-rose-50 px-2 py-0.5 text-rose-700">
                            -{h.negative}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 12 Boolean Queries Framework */}
              <div className="min-w-0 rounded-2xl border border-[#E5E0EB] bg-white p-5 shadow-xs lg:col-span-7">
                <SectionHeader
                  icon={Filter}
                  title={`Configuración de las ${data.searchQueriesConfig.configuredCount} búsquedas Booleanas (+ / -)`}
                  subtitle={data.meta.planDocumented}
                  badge="Reglas Booleanas"
                />

                <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                  <strong className="font-bold">Estado de extracción de las 12 reglas:</strong>{' '}
                  {data.searchQueriesConfig.exportPendingNote}
                </div>

                {/* Live Measured Clusters */}
                {w30.liveKeywordClusters && (
                  <div className="mb-5">
                    <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#008991]">
                      Agrupaciones de palabras medidas directamente sobre la base (30d)
                    </h3>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {w30.liveKeywordClusters.map((kc) => (
                        <div key={kc.group} className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] p-3 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#292035]">{kc.group}</span>
                            <span className="rounded-full bg-[#008991]/10 px-2 py-0.5 text-[11px] font-extrabold text-[#008991]">
                              {formatInt(kc.mentions)}
                            </span>
                          </div>
                          <p className="mt-1 text-[10px] font-mono text-[#682C7C]">{kc.query}</p>
                          <p className="mt-1 text-[11px] text-[#635C72]">{kc.topChannels}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Thematic Groups documented */}
                <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#635C72]">
                  Agrupaciones temáticas documentadas para Sebastián Siero
                </h3>
                <div className="mb-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {data.searchQueriesConfig.thematicGroups.map((g) => (
                    <div key={g.id} className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#292035]">{g.name}</span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#682C7C] ring-1 ring-[#E5E0EB]">
                          {g.id}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#635C72]">
                        <strong>Términos documentados:</strong> {g.knownTerms.join(', ')}
                      </p>
                      <p className="mt-1 text-[10px] font-semibold text-amber-800">
                        Riesgo de ruido: {g.noiseRisk} · {g.slotEstimate}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Interactive Boolean Query Loader (+ mandatory / - exclusions) */}
                <div className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA]/70 p-4">
                  <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#682C7C]">
                    <Plus className="h-3.5 w-3.5" /> Cargar o probar reglas (+ obligatorias / - exclusiones) sobre menciones
                  </h3>
                  <form onSubmit={addBooleanRule} className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      value={ruleDraft.name}
                      onChange={(e) => setRuleDraft((d) => ({ ...d, name: e.target.value }))}
                      placeholder="Nombre búsqueda (ej. Partido Unionista GT)"
                      className="rounded-lg border border-[#E5E0EB] bg-white px-3 py-1.5 text-xs outline-none focus:border-[#682C7C]"
                    />
                    <select
                      value={ruleDraft.group}
                      onChange={(e) => setRuleDraft((d) => ({ ...d, group: e.target.value }))}
                      className="rounded-lg border border-[#E5E0EB] bg-white px-3 py-1.5 text-xs outline-none focus:border-[#682C7C]"
                    >
                      {data.searchQueriesConfig.thematicGroups.map((g) => (
                        <option key={g.id} value={g.name}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={ruleDraft.baseTerms}
                      onChange={(e) => setRuleDraft((d) => ({ ...d, baseTerms: e.target.value }))}
                      placeholder="Términos base (sep. por coma)"
                      className="rounded-lg border border-[#E5E0EB] bg-white px-3 py-1.5 text-xs outline-none focus:border-[#682C7C]"
                    />
                    <input
                      type="text"
                      value={ruleDraft.requiredTerms}
                      onChange={(e) => setRuleDraft((d) => ({ ...d, requiredTerms: e.target.value }))}
                      placeholder="+ Obligatorias (sep. por coma)"
                      className="rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-emerald-600"
                    />
                    <input
                      type="text"
                      value={ruleDraft.excludedTerms}
                      onChange={(e) => setRuleDraft((d) => ({ ...d, excludedTerms: e.target.value }))}
                      placeholder="- Exclusiones (ej. Irlanda del Norte, España)"
                      className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-rose-600 sm:col-span-2"
                    />
                    <div className="sm:col-span-2">
                      <button
                        type="submit"
                        className="rounded-full bg-[#682C7C] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#532165]"
                      >
                        Guardar regla ({customRules.length}/12)
                      </button>
                    </div>
                  </form>

                  {customRules.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {customRules.map((rule) => (
                        <div
                          key={rule.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E0EB] bg-white px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-bold text-[#292035]">{rule.name}</span>{' '}
                            <span className="text-[11px] text-[#635C72]">({rule.group})</span>
                            <div className="mt-0.5 flex flex-wrap gap-1.5 text-[10px]">
                              {rule.requiredTerms.map((t) => (
                                <span key={t} className="rounded bg-emerald-50 px-1.5 py-0.5 font-bold text-emerald-700">
                                  +{t}
                                </span>
                              ))}
                              {rule.excludedTerms.map((t) => (
                                <span key={t} className="rounded bg-rose-50 px-1.5 py-0.5 font-bold text-rose-700">
                                  -{t}
                                </span>
                              ))}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveRuleId(rule.id);
                                setSection('mentions');
                              }}
                              className="rounded-full bg-[#008991]/10 px-2.5 py-1 text-[11px] font-bold text-[#008991] hover:bg-[#008991]/20"
                            >
                              Filtrar menciones
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setCustomRules((prev) => prev.filter((x) => x.id !== rule.id));
                                if (activeRuleId === rule.id) setActiveRuleId('ALL');
                              }}
                              aria-label="Eliminar regla"
                              className="rounded-full p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== 7 & 8: MENCIONES RELEVANTES + ALERTAS Y OPORTUNIDADES ==================== */}
        {section === 'mentions' && (
          <div className="space-y-5">
            {/* Alerts & Peaks */}
            <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 shadow-xs">
              <SectionHeader
                icon={AlertTriangle}
                title="Alertas tempranas, picos detectados y brechas estratégicas"
                subtitle="Picos reales del monitor (julio–diciembre) y hallazgos críticos sin cobertura en prensa tradicional."
                badge="Prioridad ejecutiva"
              />
              {w30.events && (
                <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-3">
                  {w30.events.map((ev) => (
                    <div
                      key={ev.date}
                      className="rounded-xl border border-[#682C7C]/25 bg-[#682C7C]/5 p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-[#682C7C]">{ev.date}</span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#008991] ring-1 ring-[#E5E0EB]">
                          {formatInt(ev.peakMentions)} men. · {formatReach(ev.peakReach)} alc.
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-bold text-[#292035]">{ev.title}</h3>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#635C72]">{ev.summary}</p>
                    </div>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {w30.unmediatedAlerts.map((al) => (
                  <div
                    key={al.title}
                    className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA]/70 p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          RISK_BADGE[al.severity] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {al.severity}
                      </span>
                      <span className="text-[10px] font-bold text-[#635C72]">{al.platform}</span>
                    </div>
                    <h3 className="mt-2 font-bold text-[#292035]">{al.title}</h3>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#635C72]">{al.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Mentions Explorer */}
            <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 shadow-xs">
              <SectionHeader
                icon={MessageSquareQuote}
                title={
                  csvMentions
                    ? `Menciones importadas desde CSV (${formatInt(filteredMentions.length)} visibles)`
                    : `Muestra literal verificada de menciones relevantes (${filteredMentions.length} de ${data.verifiedMentionsSample.length})`
                }
                subtitle={
                  csvMentions
                    ? `Archivo: ${csvFileName}. Todas las cifras reflejan el CSV real cargado.`
                    : 'Muestra literal documentada en los informes del 17–18 dic 2026 (no inventada). Carga un CSV estándar de menciones para explorar las 1.158 / 5.686 filas completas.'
                }
                badge={csvMentions ? 'CSV cargado en sesión' : 'Muestra verificada'}
              />

              {/* Filters */}
              <div className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                <div className="relative lg:col-span-2">
                  <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-[#635C72]" />
                  <input
                    type="text"
                    value={mentionSearch}
                    onChange={(e) => setMentionSearch(e.target.value)}
                    placeholder="Buscar autor, tema o frase..."
                    className="w-full rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] py-2 pr-3 pl-8 text-xs outline-none focus:border-[#682C7C] focus:bg-white"
                  />
                </div>
                <select
                  value={mentionPlatform}
                  onChange={(e) => setMentionPlatform(e.target.value)}
                  className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] px-3 py-2 text-xs outline-none focus:border-[#682C7C]"
                >
                  <option value="ALL">Todas las plataformas</option>
                  {availablePlatforms.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
                <select
                  value={mentionSentiment}
                  onChange={(e) => setMentionSentiment(e.target.value)}
                  className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] px-3 py-2 text-xs outline-none focus:border-[#682C7C]"
                >
                  <option value="ALL">Todo sentimiento</option>
                  <option value="Positivo">Positivo</option>
                  <option value="Neutral">Neutral</option>
                  <option value="Negativo">Negativo</option>
                </select>
                <select
                  value={mentionScope}
                  onChange={(e) => setMentionScope(e.target.value)}
                  className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] px-3 py-2 text-xs outline-none focus:border-[#682C7C]"
                >
                  <option value="ALL">Todo ámbito</option>
                  {availableScopes.map((sc) => (
                    <option key={sc} value={sc}>
                      {sc}
                    </option>
                  ))}
                </select>
              </div>

              {customRules.length > 0 && (
                <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-[#635C72]">Regla Booleana (+ / -):</span>
                  <button
                    type="button"
                    onClick={() => setActiveRuleId('ALL')}
                    className={`rounded-full px-3 py-1 font-bold ${
                      activeRuleId === 'ALL'
                        ? 'bg-[#682C7C] text-white'
                        : 'bg-[#F7F6FA] text-[#635C72]'
                    }`}
                  >
                    Sin regla
                  </button>
                  {customRules.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setActiveRuleId(r.id)}
                      className={`rounded-full px-3 py-1 font-bold ${
                        activeRuleId === r.id
                          ? 'bg-[#008991] text-white'
                          : 'bg-[#F7F6FA] text-[#635C72]'
                      }`}
                    >
                      {r.name}
                    </button>
                  ))}
                </div>
              )}

              {filteredMentions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#E5E0EB] p-8 text-center text-xs text-[#635C72]">
                  No hay menciones que coincidan con los filtros activos.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {filteredMentions.slice(0, 80).map((m) => (
                    <article
                      key={m.id}
                      className="rounded-xl border border-[#E5E0EB] bg-[#F7F6FA]/60 p-3.5 text-xs transition hover:border-[#682C7C]/40"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-extrabold text-[#292035]">{m.author}</span>
                          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#682C7C] ring-1 ring-[#E5E0EB]">
                            {m.platform}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              SENTIMENT_BADGE[m.sentiment] || SENTIMENT_BADGE.Neutral
                            }`}
                          >
                            {m.sentiment}
                          </span>
                        </div>
                        <span className="text-[11px] font-semibold tabular-nums text-[#635C72]">
                          {m.date}
                        </span>
                      </div>
                      <p className="mt-2 leading-relaxed text-[#292035]">{m.excerpt}</p>
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#635C72]">
                        <span>
                          <strong>{m.narrative}</strong> · {m.classification}
                        </span>
                        <span>{m.sourceDoc}</span>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
