import React from 'react';

export function BrandWordmark({ height = 28, className = '' }) {
  return (
    <img
      src="/brand/dripzee-wordmark.svg"
      alt="DRIPZEE"
      style={{ height: `${height}px`, width: 'auto', display: 'block' }}
      className={className}
    />
  );
}

export function DZMonogram({ size = 36, className = '' }) {
  return (
    <img
      src="/brand/dz-monogram.svg"
      alt="DZ Monogram"
      style={{ width: `${size}px`, height: `${size}px`, display: 'block' }}
      className={className}
    />
  );
}

export function DZGlobe({ size = 34, className = '' }) {
  return (
    <img
      src="/brand/dz-globe.svg"
      alt="DRIPZEE Globe Identity"
      style={{ width: `${size}px`, height: `${size}px`, display: 'block' }}
      className={className}
    />
  );
}
