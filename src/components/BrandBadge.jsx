import React, { useEffect, useState } from 'react';
import {
  Building2,
  Flame,
  Globe2,
  Landmark,
  Newspaper,
  ShieldCheck,
  Sun,
  User,
} from 'lucide-react';
import { BRAND_META } from '../utils/formatters';

// Brands that represent multi-channel collectives use distinctive vector emblems;
// official figures/institutions display their real flagship profile cover with icon fallback.
const SYMBOL_FIRST_BRANDS = new Set([
  'Fandoms',
  'Medios Nacionales',
  'Medios Regionales',
]);

function BrandGlyph({ brand, className = 'h-3.5 w-3.5', color }) {
  const iconProps = { className, style: color ? { color } : undefined };
  switch (brand) {
    case 'Fandoms':
      return <Flame {...iconProps} />;
    case 'Medios Nacionales':
      return <Newspaper {...iconProps} />;
    case 'Medios Regionales':
      return <Globe2 {...iconProps} />;
    case 'Partido Unionista':
      return <Sun {...iconProps} />;
    case 'Municipalidad Santa Catarina':
      return <Landmark {...iconProps} />;
    case 'ANAM Guatemala':
      return <Building2 {...iconProps} />;
    case 'PPEMGuate':
      return <ShieldCheck {...iconProps} />;
    case 'Oficiales Sebastian Siero':
    case 'Anggi De Siero':
    default:
      return <User {...iconProps} />;
  }
}

export default function BrandBadge({
  brand,
  avatarUrl,
  size = 'sm', // 'xs' | 'sm' | 'md'
  active = false,
}) {
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);
  const meta = BRAND_META[brand] || { color: '#64748b' };
  const useSymbolOnly = SYMBOL_FIRST_BRANDS.has(brand) || !avatarUrl || imgFailed;

  const sizeClass =
    size === 'md'
      ? 'h-8 w-8'
      : size === 'xs'
        ? 'h-4 w-4'
        : 'h-5 w-5';

  const glyphSize =
    size === 'md'
      ? 'h-4 w-4'
      : size === 'xs'
        ? 'h-3 w-3'
        : 'h-3.5 w-3.5';

  if (useSymbolOnly) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-full ${sizeClass}`}
        style={{
          backgroundColor: active ? 'rgba(255,255,255,0.22)' : `${meta.color}18`,
        }}
      >
        <BrandGlyph
          brand={brand}
          className={glyphSize}
          color={active ? '#ffffff' : meta.color}
        />
      </span>
    );
  }

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ring-1 ${sizeClass}`}
      style={{
        backgroundColor: active ? 'rgba(255,255,255,0.22)' : `${meta.color}18`,
        borderColor: active ? '#ffffff' : meta.color,
        '--tw-ring-color': active ? '#ffffff' : meta.color,
      }}
    >
      <BrandGlyph
        brand={brand}
        className={glyphSize}
        color={active ? '#ffffff' : meta.color}
      />
      <img
        src={avatarUrl}
        alt=""
        onError={() => setImgFailed(true)}
        className="absolute inset-0 h-full w-full object-cover"
      />
    </span>
  );
}
