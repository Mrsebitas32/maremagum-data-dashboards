import React, { useId } from 'react';

export function SocialIcon({ platform, className = 'h-4 w-4', brandColor = true, color }) {
  const gradId = useId();

  if (platform === 'facebook') {
    const fill = color || (brandColor ? '#1877F2' : 'currentColor');
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-label="Facebook">
        <path
          fill={fill}
          d="M15.12 5.32H17V2.14A26.11 26.11 0 0 0 14.26 2c-2.72 0-4.58 1.66-4.58 4.7v2.62H6.61v3.56h3.07V22h3.68v-9.12h3.06l.46-3.56h-3.52V7.05c0-1.05.28-1.73 1.76-1.73Z"
        />
      </svg>
    );
  }

  if (platform === 'instagram') {
    const stroke = color || (brandColor ? `url(#${gradId})` : 'currentColor');
    const dotFill = color || (brandColor ? '#E1306C' : 'currentColor');
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-label="Instagram">
        {!color && brandColor && (
          <defs>
            <linearGradient id={gradId} x1="2" y1="22" x2="22" y2="2" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FCAF45" />
              <stop offset="50%" stopColor="#E1306C" />
              <stop offset="100%" stopColor="#833AB4" />
            </linearGradient>
          </defs>
        )}
        <rect x="2.75" y="2.75" width="18.5" height="18.5" rx="5.25" stroke={stroke} strokeWidth="2.1" />
        <circle cx="12" cy="12" r="4.1" stroke={stroke} strokeWidth="2.1" />
        <circle cx="17.3" cy="6.7" r="1.2" fill={dotFill} />
      </svg>
    );
  }

  if (platform === 'tiktok') {
    const fill = color || (brandColor ? 'currentColor' : 'currentColor');
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-label="TikTok">
        {!color && brandColor && (
          <>
            <path
              fill="#25F4EE"
              d="M18.6 6.2a4.6 4.6 0 0 1-3.5-4h-.7v13.2a2.75 2.75 0 1 1-2-2.64V9.3a6.1 6.1 0 0 0-.8-.05 6.15 6.15 0 1 0 6.15 6.15V8.7a7.9 7.9 0 0 0 4.55 1.44V6.8a4.5 4.5 0 0 1-3.7-.6Z"
              opacity="0.85"
              transform="translate(-0.7, -0.5)"
            />
            <path
              fill="#FE2C55"
              d="M18.6 6.2a4.6 4.6 0 0 1-3.5-4h-.7v13.2a2.75 2.75 0 1 1-2-2.64V9.3a6.1 6.1 0 0 0-.8-.05 6.15 6.15 0 1 0 6.15 6.15V8.7a7.9 7.9 0 0 0 4.55 1.44V6.8a4.5 4.5 0 0 1-3.7-.6Z"
              opacity="0.85"
              transform="translate(0.7, 0.5)"
            />
          </>
        )}
        <path
          fill={color ? fill : brandColor ? '#10b981' : 'currentColor'}
          d="M18.6 6.2a4.6 4.6 0 0 1-3.5-4h-3.1v13.2a2.75 2.75 0 1 1-2-2.64V9.3a6.1 6.1 0 0 0-.8-.05 6.15 6.15 0 1 0 6.15 6.15V8.7a7.9 7.9 0 0 0 4.55 1.44V6.8a4.5 4.5 0 0 1-1.3-.6Z"
        />
      </svg>
    );
  }

  if (platform === 'twitter') {
    const fill = color || 'currentColor';
    return (
      <svg viewBox="0 0 24 24" fill={fill} className={className} aria-label="X">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    );
  }

  return null;
}

/**
 * Pure SVG glyph group for embedding inside Recharts Pie labels (<g transform="translate(x,y)">)
 */
export function SocialSvgGlyph({ platform, x = 0, y = 0, size = 18, color = '#ffffff' }) {
  const scale = size / 24;
  const tx = x - size / 2;
  const ty = y - size / 2;

  return (
    <g transform={`translate(${tx}, ${ty}) scale(${scale})`} style={{ pointerEvents: 'none' }}>
      {platform === 'facebook' && (
        <path
          fill={color}
          d="M15.12 5.32H17V2.14A26.11 26.11 0 0 0 14.26 2c-2.72 0-4.58 1.66-4.58 4.7v2.62H6.61v3.56h3.07V22h3.68v-9.12h3.06l.46-3.56h-3.52V7.05c0-1.05.28-1.73 1.76-1.73Z"
        />
      )}
      {platform === 'instagram' && (
        <>
          <rect
            x="2.75"
            y="2.75"
            width="18.5"
            height="18.5"
            rx="5.25"
            fill="none"
            stroke={color}
            strokeWidth="2.2"
          />
          <circle cx="12" cy="12" r="4.1" fill="none" stroke={color} strokeWidth="2.2" />
          <circle cx="17.3" cy="6.7" r="1.2" fill={color} />
        </>
      )}
      {platform === 'tiktok' && (
        <path
          fill={color}
          d="M18.6 6.2a4.6 4.6 0 0 1-3.5-4h-3.1v13.2a2.75 2.75 0 1 1-2-2.64V9.3a6.1 6.1 0 0 0-.8-.05 6.15 6.15 0 1 0 6.15 6.15V8.7a7.9 7.9 0 0 0 4.55 1.44V6.8a4.5 4.5 0 0 1-1.3-.6Z"
        />
      )}
      {platform === 'twitter' && (
        <path
          fill={color}
          d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
        />
      )}
    </g>
  );
}
