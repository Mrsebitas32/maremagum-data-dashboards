import { ALTERNATE_BRAND_KEYS, OFFICIAL_BRAND_KEYS } from './formatters.js';

export const SEGMENT_CONFIG = {
  oficiales: {
    id: 'oficiales',
    label: 'Oficiales / Institucionales',
    shortLabel: 'Oficiales',
    allLabel: 'Todas las oficiales',
    badgeText: 'Territorio · Santa Catarina Pinula, Guatemala · Oficiales / Institucionales',
    pageTitle: 'Ecosistema Digital · Oficiales e Institucionales | Brum',
    heroTitle: 'ECOSISTEMA DIGITAL · OFICIALES E INSTITUCIONALES',
    allowedBrands: OFFICIAL_BRAND_KEYS,
  },
  alternas: {
    id: 'alternas',
    label: 'Cuentas Alternas y Fandoms',
    shortLabel: 'Alternas y Fandoms',
    allLabel: 'Todas las alternas',
    badgeText: 'Territorio · Santa Catarina Pinula, Guatemala · Cuentas Alternas y Fandoms',
    pageTitle: 'Ecosistema Digital · Cuentas Alternas y Fandoms | Brum',
    heroTitle: 'ECOSISTEMA DIGITAL · CUENTAS ALTERNAS Y FANDOMS',
    allowedBrands: ALTERNATE_BRAND_KEYS,
  },
};

export function detectLockedSegment(pathname = '', search = '') {
  const cleanPath = String(pathname || '')
    .toLowerCase()
    .replace(/\/+$/, '');
  if (
    cleanPath === '/oficiales' ||
    cleanPath.startsWith('/oficiales/') ||
    cleanPath === '/institucionales' ||
    cleanPath.startsWith('/institucionales/')
  ) {
    return 'oficiales';
  }
  if (
    cleanPath === '/alternas' ||
    cleanPath.startsWith('/alternas/') ||
    cleanPath === '/fandoms' ||
    cleanPath.startsWith('/fandoms/')
  ) {
    return 'alternas';
  }
  if (search) {
    const sp = new URLSearchParams(search);
    const vista = (sp.get('vista') || sp.get('segment') || '').toLowerCase().trim();
    if (vista === 'oficiales' || vista === 'institucionales') return 'oficiales';
    if (vista === 'alternas' || vista === 'fandoms') return 'alternas';
  }
  return null;
}

export function scopeSnapshotBySegment(snapshot, lockedSegment) {
  if (!snapshot || !lockedSegment) return snapshot;
  const cfg = SEGMENT_CONFIG[lockedSegment];
  if (!cfg) return snapshot;

  const allowedSet = new Set(cfg.allowedBrands);
  const brands = (snapshot.brands || []).filter((b) => allowedSet.has(b.name));
  const profiles = (snapshot.profiles || []).filter((p) => allowedSet.has(p.brand));
  const allowedProfileKeys = new Set(profiles.map((p) => p.key || `${p.platform}::${String(p.id)}`));
  const top_posts = (snapshot.top_posts || []).filter(
    (post) => allowedSet.has(post.brand) || allowedProfileKeys.has(post.profile_key)
  );

  return {
    ...snapshot,
    brands,
    profiles,
    top_posts,
  };
}

export function sanitizeSelectedBrandsForSegment(selectedBrands, lockedSegment) {
  if (!selectedBrands || !Array.isArray(selectedBrands) || selectedBrands.length === 0) return null;
  if (!lockedSegment) return selectedBrands;
  const cfg = SEGMENT_CONFIG[lockedSegment];
  if (!cfg) return selectedBrands;
  const allowedSet = new Set(cfg.allowedBrands);
  const filtered = selectedBrands.filter((b) => allowedSet.has(b));
  if (filtered.length === 0 || filtered.length >= cfg.allowedBrands.length) return null;
  return filtered;
}
