import React from 'react';

/**
 * Renders the exact uploaded official SK Bahang logo unmodified (`object-contain`).
 * When no logo has been uploaded yet, displays a clean typographic monogram placeholder (`SKB`)
 * so the official emblem is never redrawn or altered.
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
    sm: 'w-9 h-9 text-xs',
    md: 'w-11 h-11 text-sm',
    lg: 'w-16 h-16 text-lg',
    xl: 'w-20 h-20 text-xl',
  };

  if (logoDataUrl) {
    return (
      <div
        className={`${sizes[size]} shrink-0 flex items-center justify-center rounded-md overflow-hidden ${
          variant === 'dark' ? 'bg-white p-1' : 'bg-white'
        } ${className}`}
      >
        <img
          src={logoDataUrl}
          alt="Logo Rasmi Sekolah Kebangsaan Bahang"
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizes[size]} shrink-0 flex items-center justify-center rounded-md font-bold tracking-tight select-none ${
        variant === 'dark'
          ? 'bg-white text-[#7A1426] border border-white/20'
          : 'bg-[#7A1426] text-white'
      } ${className}`}
      aria-label="Ruang Logo Rasmi Sekolah Kebangsaan Bahang"
      title="Muat naik logo rasmi SK Bahang di menu Pengguna & Tetapan"
    >
      SKB
    </div>
  );
}
