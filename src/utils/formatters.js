export const BRUM_PALETTE = {
  violet: '#682C7C',
  turquoise: '#008991',
  yellow: '#F2BB39',
  bgLight: '#F7F6FA',
  textPrimary: '#292035',
  textSecondary: '#635C72',
  border: '#E5E0EB',
};

export const BRAND_META = {
  'Oficiales Sebastian Siero': {
    short: 'Sebastián Siero',
    tier: 'oficial',
    tierLabel: 'Oficial',
    color: '#682C7C',
    softBg: 'bg-purple-500/10 text-purple-800 dark:text-purple-300',
    dot: 'bg-[#682C7C]',
  },
  'Municipalidad Santa Catarina': {
    short: 'Municipalidad SCP',
    tier: 'oficial',
    tierLabel: 'Oficial',
    color: '#008991',
    softBg: 'bg-teal-500/10 text-teal-800 dark:text-teal-300',
    dot: 'bg-[#008991]',
  },
  'Medios Nacionales': {
    short: 'Medios Nacionales',
    tier: 'alterna',
    tierLabel: 'Alterna',
    color: '#D94662',
    softBg: 'bg-rose-500/10 text-rose-700 dark:text-rose-300',
    dot: 'bg-[#D94662]',
  },
  Fandoms: {
    short: 'Fandoms',
    tier: 'alterna',
    tierLabel: 'Alterna',
    color: '#E59D18',
    softBg: 'bg-amber-500/10 text-amber-800 dark:text-amber-300',
    dot: 'bg-[#E59D18]',
  },
  'ANAM Guatemala': {
    short: 'ANAM',
    tier: 'oficial',
    tierLabel: 'Oficial',
    color: '#2563EB',
    softBg: 'bg-blue-500/10 text-blue-700 dark:text-blue-300',
    dot: 'bg-[#2563EB]',
  },
  PPEMGuate: {
    short: 'PPEM',
    tier: 'oficial',
    tierLabel: 'Oficial',
    color: '#4F9D45',
    softBg: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    dot: 'bg-[#4F9D45]',
  },
  'Anggi De Siero': {
    short: 'Anggi De Siero',
    tier: 'oficial',
    tierLabel: 'Oficial',
    color: '#A855F7',
    softBg: 'bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-300',
    dot: 'bg-[#A855F7]',
  },
  'Partido Unionista': {
    short: 'Partido Unionista',
    tier: 'oficial',
    tierLabel: 'Oficial',
    color: '#5B6B82',
    softBg: 'bg-slate-500/10 text-slate-700 dark:text-slate-300',
    dot: 'bg-[#5B6B82]',
  },
  'Medios Regionales': {
    short: 'Medios Regionales',
    tier: 'alterna',
    tierLabel: 'Alterna',
    color: '#94A3B8',
    softBg: 'bg-slate-400/15 text-slate-600 dark:text-slate-300',
    dot: 'bg-[#94A3B8]',
  },
};

export const SIERO_BRAND_KEY = 'Oficiales Sebastian Siero';

export const OFFICIAL_BRAND_KEYS = [
  'Oficiales Sebastian Siero',
  'Municipalidad Santa Catarina',
  'ANAM Guatemala',
  'PPEMGuate',
  'Partido Unionista',
  'Anggi De Siero',
];

export const ALTERNATE_BRAND_KEYS = [
  'Fandoms',
  'Medios Nacionales',
  'Medios Regionales',
];

export const BRAND_QUICK_GROUPS = [
  { id: 'ALL', label: 'Todas las marcas', brands: null },
  { id: 'OFFICIAL', label: 'Cuentas Oficiales', brands: OFFICIAL_BRAND_KEYS },
  { id: 'ALTERNATE', label: 'Cuentas Alternas', brands: ALTERNATE_BRAND_KEYS },
  { id: 'SIERO', label: 'Oficiales de Siero', brands: ['Oficiales Sebastian Siero'] },
  { id: 'MUNI', label: 'Municipalidad SCP', brands: ['Municipalidad Santa Catarina'] },
  { id: 'FANDOMS', label: 'Fandoms', brands: ['Fandoms'] },
  { id: 'MEDIOS', label: 'Medios', brands: ['Medios Nacionales', 'Medios Regionales'] },
  {
    id: 'NON_CORE',
    label: 'Sin Siero ni Municipalidad',
    brands: [
      'Medios Nacionales',
      'Fandoms',
      'ANAM Guatemala',
      'PPEMGuate',
      'Anggi De Siero',
      'Partido Unionista',
      'Medios Regionales',
    ],
  },
];

export const PLATFORM_META = {
  facebook: {
    label: 'Facebook',
    short: 'FB',
    color: '#1877F2',
    componentsDesc: 'Reacciones, comentarios y compartidos',
    badge: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
  },
  instagram: {
    label: 'Instagram',
    short: 'IG',
    color: '#E1306C',
    componentsDesc: 'Me gusta y comentarios (compartidos no siempre públicos)',
    badge: 'bg-pink-500/10 text-pink-600 dark:text-pink-400',
  },
  tiktok: {
    label: 'TikTok',
    short: 'TT',
    color: '#008991',
    componentsDesc: 'Me gusta, comentarios y compartidos',
    badge: 'bg-teal-500/10 text-teal-700 dark:text-teal-300',
  },
  twitter: {
    label: 'X',
    short: 'X',
    color: '#475569',
    componentsDesc: 'Me gusta, respuestas y republicaciones',
    badge: 'bg-slate-500/10 text-slate-700 dark:text-slate-300',
  },
};

export const FORMAT_LABELS = {
  reel: 'Reel',
  video: 'Video',
  photo: 'Foto',
  image: 'Imagen',
  album: 'Álbum',
  carousel_album: 'Carrusel',
  link: 'Enlace',
  status: 'Texto',
};

export const FORMAT_FAMILY = {
  reel: 'Video corto',
  video: 'Video',
  photo: 'Imagen estática',
  image: 'Imagen estática',
  album: 'Galería / Carrusel',
  carousel_album: 'Galería / Carrusel',
  link: 'Enlace / Texto',
  status: 'Enlace / Texto',
};

export const RELEVANCE_OPTIONS = [
  'Siero',
  'Municipalidad o municipio',
  'Ambos',
  'Otro asunto',
  'Por revisar',
];

const NUM_FMT = new Intl.NumberFormat('es-ES', { useGrouping: 'always', maximumFractionDigits: 0 });

export function formatExact(n) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return NUM_FMT.format(Math.round(n));
}

export function formatCompact(n) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(2).replace('.', ',')} M`;
  if (abs >= 10_000) return `${(n / 1_000).toFixed(1).replace('.', ',')} mil`;
  if (abs >= 1_000) return `${(n / 1_000).toFixed(1).replace('.', ',')} mil`;
  return NUM_FMT.format(Math.round(n));
}

/** Share percentages: '—' when denominator 0 / null; '0 %' when 0; '<0,1 %' when 0 < n < 0.1. */
export function formatSharePct(n, decimals = 1) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  if (n === 0) return '0 %';
  if (n > 0 && n < 0.1) return '<0,1 %';
  return `${n.toFixed(decimals).replace('.', ',')} %`;
}

export function formatPct(n, showSign = false, decimals = 1) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  if (n > 0 && n < 0.1 && !showSign) return '<0,1 %';
  const sign = showSign && n > 0 ? '+' : n < 0 ? '−' : '';
  return `${sign}${Math.abs(n).toFixed(decimals).replace('.', ',')} %`;
}

export function formatSignedPp(n) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  const sign = n > 0 ? '+' : n < 0 ? '−' : '';
  return `${sign}${Math.abs(n).toFixed(1).replace('.', ',')} pp`;
}

const MONTHS_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DAYS_ES = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

export function formatDateShort(iso) {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getUTCDate()} ${MONTHS_ES[d.getUTCMonth()]}`;
}

export function formatDateFull(iso) {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${DAYS_ES[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS_ES[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function classifyNarrative(caption = '') {
  const t = caption.toLowerCase();
  if (!t.trim()) return 'Otros temas';
  if (
    /(cable|subterráneo|paso a desnivel|obra|constru|parque|escuela|clínica|guardería|gimnasio|duela|infraestructura|asfalto|bache|agua|pozo|paviment|calle|cancha)/.test(
      t
    )
  ) {
    return 'Obras e infraestructura';
  }
  if (
    /(jaguares|policía|seguridad|totem|tótem|captur|detenid|sicario|extorsión|denuncia|whatsapp|pnc|ataque|robo|asalt|accidente|trágico|pelea|riña)/.test(
      t
    )
  ) {
    return 'Seguridad y sucesos';
  }
  if (/(transpinula|bus|buses|tráfico|vial|piloto|tarjeta juvenil|transporte|movilidad|eléctrico)/.test(t)) {
    return 'Movilidad y transporte';
  }
  if (
    /(feria|señorita|coronación|navidad|navideñ|carrozas|fiambre|desfile|música|danza|arte|cultura|tradición|cumpleaños|peluditos|mascotas|adulto mayor|vecino)/.test(
      t
    )
  ) {
    return 'Cultura, cercanía y comunidad';
  }
  if (/(canchito|inge|guapo|yayui|bombon|patrón|novia|frutinovela|enamor|pasos prohibidos)/.test(t)) {
    return 'Imagen personal y fandom';
  }
  if (/(anam|ppem|pension|alcalde|municipalismo|presupuesto|diputado|congreso|ley|unionista|afilia|polític|gobierno)/.test(t)) {
    return 'Gestión pública y política';
  }
  return 'Otros temas';
}

/**
 * Classifies pertinence to Sebastián Siero or Santa Catarina Pinula:
 * Returns one of: 'Siero' | 'Municipalidad o municipio' | 'Ambos' | 'Otro asunto' | 'Por revisar'
 */
export function classifyRelevance(post) {
  const brand = post.brand || '';
  const txt = `${post.caption || ''} ${post.profile_name || ''}`.toLowerCase();

  const mentionsExternalActor =
    /(bernardo arévalo|arévalo|omar camposeco|jalapa|antigua|mixco|villa nueva|petén|quetzaltenango)/.test(
      txt
    );
  const mentionsSiero =
    brand === 'Oficiales Sebastian Siero' ||
    brand === 'Fandoms' ||
    brand === 'Anggi De Siero' ||
    /(sebasti[aá]n siero|siero|canchito|ingenierosiero|mistersiero)/.test(txt);
  const mentionsMuni =
    brand === 'Municipalidad Santa Catarina' ||
    /(santa catarina pinula|santa catarina|pinula|transpinula|muniscp|municipalidad de santa)/.test(
      txt
    );

  if (brand === 'Medios Nacionales' || brand === 'Medios Regionales') {
    if (mentionsSiero && mentionsMuni) return 'Ambos';
    if (mentionsSiero) return 'Siero';
    if (mentionsMuni) return 'Municipalidad o municipio';
    if (mentionsExternalActor) return 'Otro asunto';
    return 'Por revisar';
  }

  if (brand === 'ANAM Guatemala' || brand === 'PPEMGuate') {
    if (mentionsSiero && mentionsMuni) return 'Ambos';
    if (mentionsSiero) return 'Siero';
    if (mentionsMuni) return 'Municipalidad o municipio';
    return 'Otro asunto';
  }

  if (mentionsSiero && mentionsMuni) return 'Ambos';
  if (mentionsSiero) return 'Siero';
  if (mentionsMuni) return 'Municipalidad o municipio';
  return 'Por revisar';
}

export function isPertinentTag(tag) {
  return tag === 'Siero' || tag === 'Municipalidad o municipio' || tag === 'Ambos';
}

/** Normalized text fingerprint to cluster cross-platform versions of the same editorial piece. */
export function normalizeCaptionSignature(caption = '') {
  const cleaned = caption
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[#@]\S+/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return cleaned.slice(0, 56);
}

/** Escape CSV cell with formula-injection neutralization and RFC 4180 quoting. */
export function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
