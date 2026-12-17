import React from 'react';

export function ChartModeGlyph({ type, className = 'h-4 w-4' }) {
  switch (type) {
    case 'area':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
          <path
            d="M2.5 14.5L6.5 9.5L10.5 11.5L14.5 5.5L17.5 8V16H2.5V14.5Z"
            fill="currentColor"
            fillOpacity="0.28"
          />
          <path
            d="M2.5 14.5L6.5 9.5L10.5 11.5L14.5 5.5L17.5 8"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'bar':
    case 'bars':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
          <rect x="3" y="10" width="3.2" height="6.5" rx="1" fill="currentColor" />
          <rect x="8.4" y="4" width="3.2" height="12.5" rx="1" fill="currentColor" />
          <rect x="13.8" y="7" width="3.2" height="9.5" rx="1" fill="currentColor" />
        </svg>
      );
    case 'line':
    case 'lines':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
          <path
            d="M2.5 14L7 8.5L11.5 11.5L17.5 4.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="7" cy="8.5" r="1.6" fill="currentColor" />
          <circle cx="11.5" cy="11.5" r="1.6" fill="currentColor" />
          <circle cx="17.5" cy="4.5" r="1.6" fill="currentColor" />
        </svg>
      );
    case 'torta':
    case 'pie':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
          <path d="M10 2.5A7.5 7.5 0 1 0 17.5 10H10V2.5Z" fill="currentColor" fillOpacity="0.35" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M11.8 2.7A7.5 7.5 0 0 1 17.3 8.2H11.8V2.7Z" fill="currentColor" />
        </svg>
      );
    case 'donut':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
          <circle cx="10" cy="10" r="6.2" stroke="currentColor" strokeOpacity="0.3" strokeWidth="3.2" />
          <path d="M10 3.8A6.2 6.2 0 0 1 16.2 10" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M14.4 14.4A6.2 6.2 0 0 1 4.8 13.4" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );
    case 'tiles':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
          <rect x="3" y="3" width="6" height="6" rx="1.5" fill="currentColor" />
          <rect x="11" y="3" width="6" height="6" rx="1.5" fill="currentColor" fillOpacity="0.55" />
          <rect x="3" y="11" width="6" height="6" rx="1.5" fill="currentColor" fillOpacity="0.55" />
          <rect x="11" y="11" width="6" height="6" rx="1.5" fill="currentColor" />
        </svg>
      );
    case 'stacked':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
          <path d="M2.5 16V12L7 9.5L12 11L17.5 7.5V16H2.5Z" fill="currentColor" fillOpacity="0.3" />
          <path d="M2.5 12L7 9.5L12 11L17.5 7.5V4.5L12 7L7 5.5L2.5 8V12Z" fill="currentColor" fillOpacity="0.7" />
        </svg>
      );
    case 'stream':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
          <path
            d="M2.5 10C5.5 6.5 8.5 13 11.5 9.5C13.8 6.8 15.8 7.5 17.5 9.5C15.8 12.8 13.5 13.5 11.5 12C8.5 9.8 5.5 14 2.5 10Z"
            fill="currentColor"
          />
        </svg>
      );
    case 'share':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
          <rect x="3" y="3.5" width="14" height="3.5" rx="1" fill="currentColor" />
          <rect x="3" y="8.3" width="14" height="3.5" rx="1" fill="currentColor" fillOpacity="0.65" />
          <rect x="3" y="13" width="14" height="3.5" rx="1" fill="currentColor" fillOpacity="0.35" />
        </svg>
      );
    default:
      return null;
  }
}
