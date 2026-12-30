import { PageRoute, UserRole } from '../types/finance';

export const SCHOOL_IDENTITY = {
  nama: 'SEKOLAH KEBANGSAAN BAHANG',
  kodSekolah: 'XBA4128',
  alamat: 'Peti Surat 712, 89507 Penampang, Sabah.',
  telefon: '088-723949',
  emel: 'xba4128@moe.edu.my',
  moto: 'BERILMU BERAMAL',
  lamanWeb: 'https://sites.google.com/moe-dl.edu.my/sekolah-kebangsaan-bahang/home',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.GURU_BESAR]: 'Guru Besar',
  [UserRole.PK_PENTADBIRAN]: 'Penolong Kanan Pentadbiran',
  [UserRole.PK_HEM]: 'Penolong Kanan HEM',
  [UserRole.PK_KOKURIKULUM]: 'Penolong Kanan Kokurikulum',
  [UserRole.PT_KEWANGAN]: 'Pembantu Tadbir Kewangan',
  [UserRole.KETUA_PANITIA]: 'Ketua Panitia',
  [UserRole.GPM_PSS]: 'Guru Perpustakaan dan Media',
  [UserRole.PENYELARAS_PRASEKOLAH]: 'Penyelaras Kewangan Prasekolah',
  [UserRole.PENYELARAS_PPKI]: 'Penyelaras Kewangan PPKI',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  [UserRole.GURU_BESAR]: 'Akses keseluruhan, pemantauan dan kelulusan muktamad.',
  [UserRole.PK_PENTADBIRAN]: 'Semakan baucar, laporan dan pemantauan kewangan.',
  [UserRole.PK_HEM]: 'Akses rekod kebajikan, RMT, KWAPM dan berkaitan HEM.',
  [UserRole.PK_KOKURIKULUM]: 'Akses rekod BKK, sukan dan aktiviti kokurikulum.',
  [UserRole.PT_KEWANGAN]: 'Pengurusan penuh rekod kewangan, baucar, resit dan buku tunai.',
  [UserRole.KETUA_PANITIA]: 'Akses dan permohonan rekod panitia masing-masing sahaja.',
  [UserRole.GPM_PSS]: 'Pengurusan kewangan dan rekod Pusat Sumber Sekolah (PSS).',
  [UserRole.PENYELARAS_PRASEKOLAH]: 'Pengurusan kewangan dan rekod Prasekolah.',
  [UserRole.PENYELARAS_PPKI]: 'Pengurusan kewangan dan rekod Program Pendidikan Khas Integrasi (PPKI).',
};

export const PANITIA_LIST = [
  { id: 'BM', nama: 'Panitia Bahasa Melayu', kod: 'PCG-BM' },
  { id: 'BI', nama: 'Panitia Bahasa Inggeris', kod: 'PCG-BI' },
  { id: 'MT', nama: 'Panitia Matematik', kod: 'PCG-MT' },
  { id: 'SN', nama: 'Panitia Sains', kod: 'PCG-SN' },
  { id: 'PI', nama: 'Panitia Pendidikan Islam', kod: 'PCG-PI' },
  { id: 'PM', nama: 'Panitia Pendidikan Moral', kod: 'PCG-PM' },
  { id: 'SEJ', nama: 'Panitia Sejarah', kod: 'PCG-SEJ' },
  { id: 'RBT', nama: 'Panitia Reka Bentuk & Teknologi', kod: 'PCG-RBT' },
  { id: 'PSV', nama: 'Panitia Pendidikan Seni Visual', kod: 'PCG-PSV' },
  { id: 'MZ', nama: 'Panitia Pendidikan Muzik', kod: 'PCG-MZ' },
  { id: 'PJPK', nama: 'Panitia Pendidikan Jasmani & Kesihatan', kod: 'PCG-PJPK' },
  { id: 'BK', nama: 'Panitia Bahasa Kadazandusun', kod: 'PCG-BKD' },
] as const;

export const UNIT_KHAS_LIST = [
  { id: 'PSS', nama: 'Pusat Sumber Sekolah (GPM)', kod: 'KWS-PSS', keterangan: 'Peruntukan PCG PSS, bahan bacaan, NILAM dan pengurusan perpustakaan.' },
  { id: 'PRASEKOLAH', nama: 'Prasekolah', kod: 'KWS-PRA', keterangan: 'Bantuan Makan Prasekolah (BMP), PCG Prasekolah dan aktiviti kokurikulum.' },
  { id: 'PPKI', nama: 'Program Pendidikan Khas Integrasi (PPKI)', kod: 'KWS-PPKI', keterangan: 'Peruntukan PCG PPKI, elaun murid khas dan bahan terapi pembelajaran.' },
] as const;

export const KOD_AKAUN_LIST = [
  { kod: 'KWS-TERAS', nama: 'PCG Mata Pelajaran Teras' },
  { kod: 'KWS-WAJIB', nama: 'PCG Mata Pelajaran Wajib' },
  { kod: 'KWS-TAMB', nama: 'PCG Bahasa Tambahan' },
  { kod: 'KWS-PSS', nama: 'PCG Pusat Sumber Sekolah' },
  { kod: 'KWS-BK', nama: 'Bimbingan dan Kaunseling' },
  { kod: 'KWS-LPBT', nama: 'LPBT / LPK Sekolah' },
  { kod: 'KWS-PRA', nama: 'PCG & Bantuan Makan Prasekolah' },
  { kod: 'KWS-PPKI', nama: 'PCG Pendidikan Khas (PPKI)' },
  { kod: 'KWS-BKK', nama: 'Bantuan Kokurikulum (BKK)' },
  { kod: 'KWS-BSS', nama: 'Bantuan Sukan Sekolah (BSS)' },
  { kod: 'KWS-RMT', nama: 'Rancangan Makanan Tambahan (RMT)' },
  { kod: 'KWS-KWAPM', nama: 'KWAPM / Bantuan Murid' },
  { kod: 'SUWA-KANTIN', nama: 'SUWA - Sewa Kantin & Pelbagai' },
  { kod: 'SUWA-SUMB', nama: 'SUWA - Sumbangan Awam / PIBG' },
  { kod: 'ASRAMA', nama: 'Kumpulan Wang Asrama / Lain-lain' },
] as const;

export const JENIS_PERUNTUKAN_LIST = [
  'Bantuan Geran Per Kapita (PCG)',
  'LPBT / LPK Sekolah',
  'Bantuan Kokurikulum Sekolah (BKK)',
  'Bantuan Sukan Sekolah (BSS)',
  'Bantuan Makanan Prasekolah (BMP)',
  'Rancangan Makanan Tambahan (RMT)',
  'Kumpulan Wang Amanah Pelajar Miskin (KWAPM)',
  'Peruntukan Pendidikan Khas (PPKI)',
  'Sumbangan Wang Awam (SUWA)',
  'Peruntukan Khas / Bantuan One-Off KPM',
] as const;

export const DOKUMEN_KATEGORI_LIST = [
  'Surat menyurat kewangan',
  'Pekeliling kewangan',
  'Arahan perbendaharaan',
  'Tatacara pengurusan kewangan',
  'Dokumen peruntukan',
  'Sebut harga',
  'Invois',
  'Resit',
  'Baucar bayaran',
  'Laporan kewangan',
  'Dokumen audit',
] as const;

export const BULAN_MELAYU = [
  'Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun',
  'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis',
] as const;

export const BULAN_MELAYU_PENUH = [
  'Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun',
  'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember',
] as const;

export const FISCAL_YEARS = [2024, 2025, 2026, 2027];

export const PERMISSIONS = {
  canViewAllFinance(role: UserRole): boolean {
    return [
      UserRole.GURU_BESAR,
      UserRole.PK_PENTADBIRAN,
      UserRole.PK_HEM,
      UserRole.PK_KOKURIKULUM,
      UserRole.PT_KEWANGAN,
    ].includes(role);
  },
  canManageFinance(role: UserRole): boolean {
    return [UserRole.GURU_BESAR, UserRole.PT_KEWANGAN].includes(role);
  },
  canReviewVoucher(role: UserRole): boolean {
    return [UserRole.GURU_BESAR, UserRole.PK_PENTADBIRAN].includes(role);
  },
  canApproveVoucher(role: UserRole): boolean {
    return role === UserRole.GURU_BESAR;
  },
  canManageUsers(role: UserRole): boolean {
    return [UserRole.GURU_BESAR, UserRole.PT_KEWANGAN].includes(role);
  },
  canManageAudit(role: UserRole): boolean {
    return [UserRole.GURU_BESAR, UserRole.PK_PENTADBIRAN, UserRole.PT_KEWANGAN].includes(role);
  },
  canUploadLogo(role: UserRole): boolean {
    return [UserRole.GURU_BESAR, UserRole.PT_KEWANGAN].includes(role);
  },
  canManageDocuments(role: UserRole): boolean {
    return true;
  },
  canDeleteDocuments(role: UserRole): boolean {
    return [UserRole.GURU_BESAR, UserRole.PT_KEWANGAN].includes(role);
  },
  allowedRoutes(role: UserRole): PageRoute[] {
    if (
      role === UserRole.GURU_BESAR ||
      role === UserRole.PK_PENTADBIRAN ||
      role === UserRole.PT_KEWANGAN
    ) {
      return [
        'dashboard',
        'peruntukan',
        'buku-tunai',
        'baucar',
        'resit',
        'laporan',
        'panitia',
        'unit-khas',
        'dokumen',
        'audit',
        'kalendar',
        'pengguna',
      ];
    }
    if (role === UserRole.PK_HEM || role === UserRole.PK_KOKURIKULUM) {
      return [
        'dashboard',
        'peruntukan',
        'buku-tunai',
        'baucar',
        'resit',
        'laporan',
        'panitia',
        'unit-khas',
        'dokumen',
        'audit',
        'kalendar',
        'pengguna',
      ];
    }
    if (role === UserRole.KETUA_PANITIA) {
      return ['dashboard', 'panitia', 'dokumen', 'kalendar', 'pengguna'];
    }
    return ['dashboard', 'unit-khas', 'dokumen', 'kalendar', 'pengguna'];
  },
};
