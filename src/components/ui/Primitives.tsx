import React, { useEffect } from 'react';
import { X, AlertCircle, CheckCircle2, Info, Inbox } from 'lucide-react';
import { SchoolProfile } from '../../types/finance';
import { SchoolLogo } from './SchoolLogo';

export function Panel({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`bg-white border border-[#E2E5EB] rounded-lg ${className}`}>
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-5 border-b border-[#E2E5EB]">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-[#1D2433]">{title}</h1>
        {description && (
          <p className="mt-1 text-sm text-[#525B6E] max-w-3xl">{description}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
          {actions}
        </div>
      )}
    </div>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
  size?: 'sm' | 'md';
}) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
  };
  const variants = {
    primary: 'bg-[#7A1426] text-white hover:bg-[#540D1B]',
    secondary: 'bg-white text-[#1D2433] border border-[#CBD1DC] hover:bg-[#F1F3F6]',
    ghost: 'text-[#525B6E] hover:text-[#1D2433] hover:bg-[#F1F3F6]',
    danger: 'bg-[#B91C1C] text-white hover:bg-[#991B1B]',
    success: 'bg-[#15803D] text-white hover:bg-[#166534]',
  };
  return (
    <button
      type={type}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  required,
  hint,
  error,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-xs font-semibold text-[#1D2433]">
        {label} {required && <span className="text-[#B91C1C]">*</span>}
      </span>
      {children}
      {hint && !error && <span className="block text-xs text-[#6E778A]">{hint}</span>}
      {error && <span className="block text-xs text-[#B91C1C]">{error}</span>}
    </label>
  );
}

export const inputCls =
  'w-full rounded-md border border-[#CBD1DC] bg-white px-3 py-2 text-sm text-[#1D2433] placeholder:text-[#8A93A5] focus:border-[#7A1426] focus:outline-none disabled:bg-[#F1F3F6] disabled:text-[#6E778A]';

export const selectCls = inputCls;

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
      <div className="w-11 h-11 rounded-md bg-[#F1F3F6] flex items-center justify-center text-[#6E778A] mb-3">
        {icon || <Inbox className="w-5 h-5" />}
      </div>
      <h3 className="text-sm font-semibold text-[#1D2433]">{title}</h3>
      <p className="mt-1 text-xs text-[#525B6E] max-w-md">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function StatusText({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'amber' | 'blue' | 'green' | 'red' | 'maroon';
}) {
  const tones = {
    neutral: 'text-[#525B6E]',
    amber: 'text-[#B45309]',
    blue: 'text-[#1D4ED8]',
    green: 'text-[#15803D]',
    red: 'text-[#B91C1C]',
    maroon: 'text-[#7A1426]',
  };
  return (
    <span className={`text-xs font-semibold whitespace-nowrap ${tones[tone]}`}>
      {label}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  size = 'lg',
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'md' | 'lg' | 'xl' | 'print';
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const widths = {
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
    print: 'max-w-4xl',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 overflow-y-auto print-modal-wrapper"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`relative w-full ${widths[size]} bg-white rounded-lg border border-[#E2E5EB] shadow-xl my-auto max-h-[92vh] flex flex-col print-surface`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#E2E5EB] no-print shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-[#1D2433]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-[#525B6E]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#525B6E] hover:bg-[#F1F3F6] hover:text-[#1D2433] cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-6 py-5 overflow-y-auto flex-1 print-surface">{children}</div>
        {footer && (
          <div className="px-6 py-3.5 border-t border-[#E2E5EB] bg-[#F9FAFB] rounded-b-lg flex items-center justify-end gap-2 shrink-0 no-print">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full no-print pointer-events-none">
      {toasts.map((t) => {
        const icon =
          t.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
          ) : t.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-[#7A1426] shrink-0" />
          );
        const border =
          t.type === 'success'
            ? 'border-[#BBF7D0]'
            : t.type === 'error'
              ? 'border-[#FECACA]'
              : 'border-[#E2E5EB]';
        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-2.5 bg-white border ${border} rounded-lg px-4 py-3 shadow-md text-sm text-[#1D2433]`}
          >
            <div className="mt-0.5">{icon}</div>
            <p className="flex-1 text-xs leading-relaxed">{t.text}</p>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="text-[#6E778A] hover:text-[#1D2433] cursor-pointer"
              aria-label="Tutup notifikasi"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function OfficialPrintHeader({
  profile,
  logoDataUrl,
  documentTitle,
  referenceText,
}: {
  profile: SchoolProfile;
  logoDataUrl: string | null;
  documentTitle: string;
  referenceText?: string;
}) {
  return (
    <div className="border-b-2 border-[#7A1426] pb-4 mb-5">
      <div className="flex items-center gap-4">
        <SchoolLogo logoDataUrl={logoDataUrl} size="lg" variant="light" />
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-semibold tracking-wider text-[#7A1426]">
            KEMENTERIAN PENDIDIKAN MALAYSIA
          </div>
          <h2 className="text-lg font-bold text-[#1D2433] leading-tight">
            {profile.nama}
          </h2>
          <p className="text-xs text-[#525B6E] mt-0.5">
            {profile.alamat} · Tel: {profile.telefon} · E-mel: {profile.emel}
          </p>
          <p className="text-[11px] font-semibold text-[#7A1426] mt-0.5">
            Moto: {profile.moto}
          </p>
        </div>
      </div>
      <div className="mt-4 pt-3 border-t border-[#E2E5EB] flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-bold text-[#1D2433] uppercase tracking-wide">
          {documentTitle}
        </h3>
        {referenceText && (
          <span className="num text-xs text-[#525B6E]">{referenceText}</span>
        )}
      </div>
    </div>
  );
}
