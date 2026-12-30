import { BULAN_MELAYU_PENUH, PANITIA_LIST, UNIT_KHAS_LIST } from './constants';
import {
  AuditFindingStatus,
  PermohonanStatus,
  UnitType,
  VoucherStatus,
} from '../types/finance';

export function formatRM(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('ms-MY', {
    style: 'currency',
    currency: 'MYR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .format(num)
    .replace('MYR', 'RM')
    .replace(/\u00A0/g, ' ');
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('ms-MY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatTarikh(isoDate?: string): string {
  if (!isoDate) return '-';
  const d = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00` : isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  const day = String(d.getDate()).padStart(2, '0');
  const month = BULAN_MELAYU_PENUH[d.getMonth()];
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}

export function formatTarikhRingkas(isoDate?: string): string {
  if (!isoDate) return '-';
  const d = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00` : isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export function formatTarikhMasa(isoDate?: string): string {
  if (!isoDate) return '-';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  const datePart = formatTarikhRingkas(isoDate);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${datePart} ${hh}:${mm}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function genId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function genSequentialNumber(
  prefix: string,
  year: number,
  existingNumbers: string[]
): string {
  const pattern = new RegExp(`^${prefix}/${year}/(\\d+)$`);
  let maxSeq = 0;
  for (const num of existingNumbers) {
    const match = pattern.exec(num);
    if (match) {
      const seq = Number.parseInt(match[1], 10);
      if (seq > maxSeq) maxSeq = seq;
    }
  }
  return `${prefix}/${year}/${String(maxSeq + 1).padStart(4, '0')}`;
}

export function getUnitLabel(unitType: UnitType, panitiaId?: string): string {
  if (unitType === UnitType.PANITIA && panitiaId) {
    return PANITIA_LIST.find((p) => p.id === panitiaId)?.nama || `Panitia ${panitiaId}`;
  }
  if (unitType === UnitType.PSS || unitType === UnitType.PRASEKOLAH || unitType === UnitType.PPKI) {
    return UNIT_KHAS_LIST.find((u) => u.id === unitType)?.nama || unitType;
  }
  const map: Record<UnitType, string> = {
    [UnitType.PENTADBIRAN]: 'Pentadbiran Am',
    [UnitType.PANITIA]: 'Panitia',
    [UnitType.PSS]: 'Pusat Sumber Sekolah (GPM)',
    [UnitType.PRASEKOLAH]: 'Prasekolah',
    [UnitType.PPKI]: 'PPKI',
    [UnitType.HEM]: 'Hal Ehwal Murid (HEM)',
    [UnitType.KOKURIKULUM]: 'Kokurikulum',
  };
  return map[unitType] || unitType;
}

export const VOUCHER_STATUS_META: Record<
  VoucherStatus,
  { label: string; colorClass: string }
> = {
  [VoucherStatus.DRAF]: { label: 'Draf', colorClass: 'text-[#525B6E]' },
  [VoucherStatus.MENUNGGU_SEMAKAN]: { label: 'Menunggu Semakan', colorClass: 'text-[#B45309]' },
  [VoucherStatus.DISEMAK]: { label: 'Disemak (Sedia Dilulus)', colorClass: 'text-[#1D4ED8]' },
  [VoucherStatus.DILULUSKAN]: { label: 'Diluluskan', colorClass: 'text-[#15803D]' },
  [VoucherStatus.DITOLAK]: { label: 'Ditolak', colorClass: 'text-[#B91C1C]' },
};

export const PERMOHONAN_STATUS_META: Record<
  PermohonanStatus,
  { label: string; colorClass: string }
> = {
  [PermohonanStatus.DRAF]: { label: 'Draf', colorClass: 'text-[#525B6E]' },
  [PermohonanStatus.DIHANTAR]: { label: 'Dihantar', colorClass: 'text-[#B45309]' },
  [PermohonanStatus.DISOKONG]: { label: 'Disokong', colorClass: 'text-[#1D4ED8]' },
  [PermohonanStatus.DILULUSKAN]: { label: 'Diluluskan', colorClass: 'text-[#15803D]' },
  [PermohonanStatus.DITOLAK]: { label: 'Ditolak', colorClass: 'text-[#B91C1C]' },
  [PermohonanStatus.SELESAI]: { label: 'Selesai', colorClass: 'text-[#15803D]' },
};

export const AUDIT_STATUS_META: Record<
  AuditFindingStatus,
  { label: string; colorClass: string }
> = {
  [AuditFindingStatus.TERBUKA]: { label: 'Terbuka', colorClass: 'text-[#B91C1C]' },
  [AuditFindingStatus.DALAM_TINDAKAN]: { label: 'Dalam Tindakan', colorClass: 'text-[#B45309]' },
  [AuditFindingStatus.SELESAI]: { label: 'Selesai', colorClass: 'text-[#1D4ED8]' },
  [AuditFindingStatus.DITUTUP]: { label: 'Ditutup', colorClass: 'text-[#15803D]' },
};

export function numberToMalayWords(amount: number): string {
  const num = Math.max(0, Number.isFinite(amount) ? amount : 0);
  const ringgit = Math.floor(num);
  const sen = Math.round((num - ringgit) * 100);

  const ones = [
    '', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Lapan', 'Sembilan',
    'Sepuluh', 'Sebelas',
  ];

  function toWords(n: number): string {
    if (n === 0) return '';
    if (n < 12) return ones[n];
    if (n < 20) return `${ones[n - 10]} Belas`;
    if (n < 100) {
      const tens = Math.floor(n / 10);
      const rem = n % 10;
      return `${ones[tens]} Puluh${rem ? ` ${ones[rem]}` : ''}`;
    }
    if (n < 200) {
      const rem = n % 100;
      return `Seratus${rem ? ` ${toWords(rem)}` : ''}`;
    }
    if (n < 1000) {
      const hundreds = Math.floor(n / 100);
      const rem = n % 100;
      return `${ones[hundreds]} Ratus${rem ? ` ${toWords(rem)}` : ''}`;
    }
    if (n < 2000) {
      const rem = n % 1000;
      return `Seribu${rem ? ` ${toWords(rem)}` : ''}`;
    }
    if (n < 1000000) {
      const thousands = Math.floor(n / 1000);
      const rem = n % 1000;
      return `${toWords(thousands)} Ribu${rem ? ` ${toWords(rem)}` : ''}`;
    }
    const millions = Math.floor(n / 1000000);
    const rem = n % 1000000;
    return `${toWords(millions)} Juta${rem ? ` ${toWords(rem)}` : ''}`;
  }

  const rWords = ringgit === 0 ? 'Sifar' : toWords(ringgit);
  const sWords = sen > 0 ? ` dan Sen ${toWords(sen)}` : '';
  return `Ringgit Malaysia ${rWords}${sWords} Sahaja`;
}
