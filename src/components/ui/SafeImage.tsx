'use client';

import React, { useState } from 'react';

const DEFAULT_FALLBACK =
  'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=1000&h=1200&fit=crop&q=80';

interface SafeImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackSrc?: string;
}

/**
 * Renders an image with automatic client-side fallback when external CDN URLs
 * fail to load, preventing broken image icons or collapsed card layouts.
 */
export default function SafeImage({
  src,
  fallbackSrc = DEFAULT_FALLBACK,
  alt = '',
  onError,
  ...rest
}: SafeImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const primarySrc = typeof src === 'string' && src ? src : fallbackSrc;
  const activeSrc = failedSrc === primarySrc ? fallbackSrc : primarySrc;

  const handleError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    if (activeSrc !== fallbackSrc) {
      setFailedSrc(primarySrc);
    }
    onError?.(e);
  };

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={activeSrc} alt={alt} onError={handleError} {...rest} />
  );
}
