import React from 'react';

export const OFFICIAL_SK_BAHANG_LOGO = '/assets/aistudio/image_93f2d650.png';

/**
 * Renders the exact official SK Bahang logo unmodified (`object-contain`).
 * Uses the uploaded school crest by default, or any replacement uploaded via settings.
 */
export function SchoolLogo({
  logoDataUrl,
  size = 'md',
  variant = 'light',
  className = '',
}: {
  logoDataUrl: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'light' | 'dark';
  className?: string;
}) {
  const sizes = {
    sm: 'w-9 h-9',
    md: 'w-11 h-11',
    lg: 'w-16 h-16',
    xl: 'w-20 h-20',
  };

  const src = logoDataUrl || OFFICIAL_SK_BAHANG_LOGO;

  return (
    <div
      className={`${sizes[size]} shrink-0 flex items-center justify-center rounded-md overflow-hidden bg-white ${
        variant === 'dark' ? 'p-1' : 'p-0.5'
      } ${className}`}
    >
      <img
        src={src}
        alt="Logo Rasmi Sekolah Kebangsaan Bahang Penampang"
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain"
      />
    </div>
  );
}
