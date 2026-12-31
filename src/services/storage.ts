import {
  AuditFindingStatus,
  AuditTrailEntry,
  PaymentMethod,
  PermohonanStatus,
  PortalDatabase,
  TransactionType,
  UnitType,
  UserAccount,
  UserRole,
  VoucherStatus,
} from '../types/finance';
import { SCHOOL_IDENTITY } from '../utils/constants';
import { genId, todayISO } from '../utils/format';

const DB_STORAGE_KEY = 'skb_portal_kewangan_db_v1';
const SESSION_STORAGE_KEY = 'skb_portal_kewangan_session_v1';
const IDB_NAME = 'skb_portal_kewangan_files_v1';
const IDB_STORE = 'files';

export async function hashPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback deterministic digest if Web Crypto unavailable
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }
  return `fb_${(hash >>> 0).toString(16)}`;
}

// IndexedDB for storing uploaded binary files (official logo, invoices, receipts, documents)
function openFilesDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveFileBlob(id: string, blob: Blob): Promise<void> {
  const db = await openFilesDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getFileBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openFilesDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(id);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function getFileDataUrl(id: string): Promise<string | null> {
  const blob = await getFileBlob(id);
  if (!blob) return null;
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

export async function deleteFileBlob(id: string): Promise<void> {
  try {
    const db = await openFilesDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore cleanup error
  }
}

export async function createDefaultUsers(): Promise<UserAccount[]> {
  const now = new Date().toISOString();
  const presets: Array<{
    id: string;
    username: string;
    name: string;
    email: string;
    role: UserRole;
    jawatan: string;
    panitiaId?: string;
    unitId?: 'PSS' | 'PRASEKOLAH' | 'PPKI';
    pass: string;
  }> = [
    {
      id: 'usr-gb',
      username: 'gurubesar',
      name: 'Guru Besar SK Bahang',
      email: 'gb.xba4128@moe-dl.edu.my',
      role: UserRole.GURU_BESAR,
      jawatan: 'Guru Besar',
      pass: 'skb2026',
    },
    {
      id: 'usr-pkp',
      username: 'pkpentadbiran',
      name: 'Penolong Kanan Pentadbiran',
      email: 'pkp.xba4128@moe-dl.edu.my',
      role: UserRole.PK_PENTADBIRAN,
      jawatan: 'PK Pentadbiran',
      pass: 'skb2026',
    },
    {
      id: 'usr-pkhem',
      username: 'pkhem',
      name: 'Penolong Kanan HEM',
      email: 'pkhem.xba4128@moe-dl.edu.my',
      role: UserRole.PK_HEM,
      jawatan: 'PK Hal Ehwal Murid',
      pass: 'skb2026',
    },
    {
      id: 'usr-pkkoko',
      username: 'pkkoko',
      name: 'Penolong Kanan Kokurikulum',
      email: 'pkkoko.xba4128@moe-dl.edu.my',
      role: UserRole.PK_KOKURIKULUM,
      jawatan: 'PK Kokurikulum',
      pass: 'skb2026',
    },
    {
      id: 'usr-ptk',
      username: 'ptkewangan',
      name: 'Pembantu Tadbir Kewangan',
      email: 'kewangan.xba4128@moe-dl.edu.my',
      role: UserRole.PT_KEWANGAN,
      jawatan: 'Pembantu Tadbir (P/O) Kewangan',
      pass: 'skb2026',
    },
    {
      id: 'usr-kp-bm',
      username: 'kp.bm',
      name: 'Ketua Panitia Bahasa Melayu',
      email: 'kpbm.xba4128@moe-dl.edu.my',
      role: UserRole.KETUA_PANITIA,
      jawatan: 'Ketua Panitia BM',
      panitiaId: 'BM',
      pass: 'skb2026',
    },
    {
      id: 'usr-gpm',
      username: 'gpm.pss',
      name: 'Guru Perpustakaan & Media',
      email: 'pss.xba4128@moe-dl.edu.my',
      role: UserRole.GPM_PSS,
      jawatan: 'Guru Perpustakaan dan Media',
      unitId: 'PSS',
      pass: 'skb2026',
    },
    {
      id: 'usr-pra',
      username: 'penyelaras.pra',
      name: 'Penyelaras Kewangan Prasekolah',
      email: 'pra.xba4128@moe-dl.edu.my',
      role: UserRole.PENYELARAS_PRASEKOLAH,
      jawatan: 'Penyelaras Prasekolah',
      unitId: 'PRASEKOLAH',
      pass: 'skb2026',
    },
    {
      id: 'usr-ppki',
      username: 'penyelaras.ppki',
      name: 'Penyelaras Kewangan PPKI',
      email: 'ppki.xba4128@moe-dl.edu.my',
      role: UserRole.PENYELARAS_PPKI,
      jawatan: 'Penyelaras PPKI',
      unitId: 'PPKI',
      pass: 'skb2026',
    },
  ];

  const users: UserAccount[] = [];
  for (const p of presets) {
    const salt = `salt_${p.id}`;
    const passwordHash = await hashPassword(p.pass, salt);
    users.push({
      id: p.id,
      username: p.username,
      name: p.name,
      email: p.email,
      role: p.role,
      jawatan: p.jawatan,
      panitiaId: p.panitiaId,
      unitId: p.unitId,
      passwordHash,
      salt,
      active: true,
      createdAt: now,
    });
  }
  return users;
}

export async function createEmptyDatabase(): Promise<PortalDatabase> {
  const users = await createDefaultUsers();
  return {
    version: 1,
    schoolProfile: {
      ...SCHOOL_IDENTITY,
      namaGuruBesar: 'Guru Besar SK Bahang',
      namaPTKewangan: 'Pembantu Tadbir Kewangan',
      namaBank: 'Bank Simpanan Nasional / Maybank (Isi dalam Tetapan)',
      noAkaunBank: '-',
      updatedAt: new Date().toISOString(),
    },
    users,
    peruntukan: [],
    bukuTunai: [],
    notaMinta: [],
    baucar: [],
    resit: [],
    permohonan: [],
    dokumen: [],
    senaraiSemakAudit: [],
    teguranAudit: [],
    auditTrail: [],
    kalendar: [],
    notifikasi: [],
  };
}

export function loadDatabaseSync(): PortalDatabase | null {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PortalDatabase;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.users)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveDatabaseSync(db: PortalDatabase): void {
  localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
}

export async function initializeDatabase(): Promise<PortalDatabase> {
  const existing = loadDatabaseSync();
  if (existing) return existing;
  const fresh = await createEmptyDatabase();
  saveDatabaseSync(fresh);
  return fresh;
}

export function saveSessionUserId(userId: string | null): void {
  if (userId) {
    localStorage.setItem(SESSION_STORAGE_KEY, userId);
  } else {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  }
}

export function loadSessionUserId(): string | null {
  try {
    return localStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function makeAuditLog(
  user: UserAccount,
  tindakan: string,
  modul: string,
  butiran: string,
  rujukanId?: string
): AuditTrailEntry {
  return {
    id: genId('log'),
    timestamp: new Date().toISOString(),
    userId: user.id,
    userName: user.name,
    userRole: user.role,
    tindakan,
    modul,
    rujukanId,
    butiran,
  };
}

export function buildDemoRecords(year: number, actor: UserAccount): Pick<
  PortalDatabase,
  | 'peruntukan'
  | 'bukuTunai'
  | 'baucar'
  | 'resit'
  | 'permohonan'
  | 'senaraiSemakAudit'
  | 'teguranAudit'
  | 'kalendar'
  | 'notifikasi'
> {
  const now = new Date().toISOString();

  const p1 = `demo-per-${year}-1`;
  const p2 = `demo-per-${year}-2`;
  const p3 = `demo-per-${year}-3`;
  const p4 = `demo-per-${year}-4`;
  const p5 = `demo-per-${year}-5`;
  const p6 = `demo-per-${year}-6`;

  const peruntukan: PortalDatabase['peruntukan'] = [
    {
      id: p1,
      tahun: year,
      jenis: 'Bantuan Geran Per Kapita (PCG)',
      kodPeruntukan: `PCG/BM/${year}`,
      kodAkaun: 'KWS-TERAS',
      tarikhPenerimaan: `${year}-01-18`,
      jumlahDiterima: 18500,
      unitType: UnitType.PANITIA,
      panitiaId: 'BM',
      catatan: '[DATA DEMO] Peruntukan PCG Panitia Bahasa Melayu',
      createdBy: actor.name,
      createdAt: now,
      updatedAt: now,
      isDemo: true,
    },
    {
      id: p2,
      tahun: year,
      jenis: 'Bantuan Geran Per Kapita (PCG)',
      kodPeruntukan: `PCG/MT/${year}`,
      kodAkaun: 'KWS-TERAS',
      tarikhPenerimaan: `${year}-01-18`,
      jumlahDiterima: 14200,
      unitType: UnitType.PANITIA,
      panitiaId: 'MT',
      catatan: '[DATA DEMO] Peruntukan PCG Panitia Matematik',
      createdBy: actor.name,
      createdAt: now,
      updatedAt: now,
      isDemo: true,
    },
    {
      id: p3,
      tahun: year,
      jenis: 'LPBT / LPK Sekolah',
      kodPeruntukan: `LPBT/${year}`,
      kodAkaun: 'KWS-LPBT',
      tarikhPenerimaan: `${year}-01-20`,
      jumlahDiterima: 28000,
      unitType: UnitType.PENTADBIRAN,
      catatan: '[DATA DEMO] Peruntukan LPBT pengurusan & utiliti sekolah',
      createdBy: actor.name,
      createdAt: now,
      updatedAt: now,
      isDemo: true,
    },
    {
      id: p4,
      tahun: year,
      jenis: 'Bantuan Geran Per Kapita (PCG)',
      kodPeruntukan: `PCG/PSS/${year}`,
      kodAkaun: 'KWS-PSS',
      tarikhPenerimaan: `${year}-02-05`,
      jumlahDiterima: 9800,
      unitType: UnitType.PSS,
      catatan: '[DATA DEMO] Peruntukan Pusat Sumber Sekolah',
      createdBy: actor.name,
      createdAt: now,
      updatedAt: now,
      isDemo: true,
    },
    {
      id: p5,
      tahun: year,
      jenis: 'Bantuan Makanan Prasekolah (BMP)',
      kodPeruntukan: `BMP/PRA/${year}`,
      kodAkaun: 'KWS-PRA',
      tarikhPenerimaan: `${year}-02-10`,
      jumlahDiterima: 22400,
      unitType: UnitType.PRASEKOLAH,
      catatan: '[DATA DEMO] Bantuan Makanan & PCG Prasekolah',
      createdBy: actor.name,
      createdAt: now,
      updatedAt: now,
      isDemo: true,
    },
    {
      id: p6,
      tahun: year,
      jenis: 'Peruntukan Pendidikan Khas (PPKI)',
      kodPeruntukan: `PPKI/${year}`,
      kodAkaun: 'KWS-PPKI',
      tarikhPenerimaan: `${year}-02-12`,
      jumlahDiterima: 16500,
      unitType: UnitType.PPKI,
      catatan: '[DATA DEMO] Peruntukan PCG & terapi PPKI',
      createdBy: actor.name,
      createdAt: now,
      updatedAt: now,
      isDemo: true,
    },
  ];

  const baucar: PortalDatabase['baucar'] = [
    {
      id: `demo-bcr-${year}-1`,
      tahun: year,
      noBaucar: `BB/${year}/0001`,
      tarikh: `${year}-02-14`,
      namaPenerima: 'Syarikat Pustaka Kinabalu (Demo)',
      noKpDaftar: 'SSM-88412-S',
      tujuan: 'Pembelian buku latihan dan bahan bacaan BM Tahap 1',
      items: [
        { id: 'i1', butiran: 'Set Modul Pemahaman BM Tahun 1-3', kuantiti: 120, hargaSeunit: 18, jumlah: 2160 },
        { id: 'i2', butiran: 'Kad Imbasan Suku Kata & Poster', kuantiti: 15, hargaSeunit: 45, jumlah: 675 },
      ],
      kodAkaun: 'KWS-TERAS',
      peruntukanId: p1,
      jumlah: 2835,
      kaedahPembayaran: PaymentMethod.EFT,
      namaBank: 'Bank Islam Malaysia Berhad',
      noAkaunBank: '10023000123456',
      unitType: UnitType.PANITIA,
      panitiaId: 'BM',
      lampiran: [],
      status: VoucherStatus.DILULUSKAN,
      disediakanOleh: 'Pembantu Tadbir Kewangan',
      disediakanOlehId: 'usr-ptk',
      disediakanPada: `${year}-02-12T09:00:00.000Z`,
      disemakOleh: 'Penolong Kanan Pentadbiran',
      disemakPada: `${year}-02-13T11:30:00.000Z`,
      diluluskanOleh: 'Guru Besar SK Bahang',
      diluluskanPada: `${year}-02-14T14:20:00.000Z`,
      postedToCashbook: true,
      updatedAt: now,
      isDemo: true,
    },
    {
      id: `demo-bcr-${year}-2`,
      tahun: year,
      noBaucar: `BB/${year}/0002`,
      tarikh: `${year}-03-08`,
      namaPenerima: 'Pembekal Alat Tulis Penampang (Demo)',
      noKpDaftar: 'SSM-90123-P',
      tujuan: 'Pembelian kertas A4, dakwat pencetak dan alatan pejabat',
      items: [
        { id: 'i3', butiran: 'Kertas A4 80gsm (Kotak)', kuantiti: 30, hargaSeunit: 68, jumlah: 2040 },
        { id: 'i4', butiran: 'Toner Pencetak Hitam', kuantiti: 8, hargaSeunit: 295, jumlah: 2360 },
      ],
      kodAkaun: 'KWS-LPBT',
      peruntukanId: p3,
      jumlah: 4400,
      kaedahPembayaran: PaymentMethod.EFT,
      namaBank: 'Maybank',
      noAkaunBank: '510142009876',
      unitType: UnitType.PENTADBIRAN,
      lampiran: [],
      status: VoucherStatus.DILULUSKAN,
      disediakanOleh: 'Pembantu Tadbir Kewangan',
      disediakanOlehId: 'usr-ptk',
      disediakanPada: `${year}-03-05T10:15:00.000Z`,
      disemakOleh: 'Penolong Kanan Pentadbiran',
      disemakPada: `${year}-03-07T09:10:00.000Z`,
      diluluskanOleh: 'Guru Besar SK Bahang',
      diluluskanPada: `${year}-03-08T15:00:00.000Z`,
      postedToCashbook: true,
      updatedAt: now,
      isDemo: true,
    },
    {
      id: `demo-bcr-${year}-3`,
      tahun: year,
      noBaucar: `BB/${year}/0003`,
      tarikh: `${year}-04-15`,
      namaPenerima: 'Koperasi Ilmu Sabah (Demo)',
      noKpDaftar: 'KOP-55210-SB',
      tujuan: 'Perolehan buku fiksyen dan rujukan Pusat Sumber Sekolah',
      items: [
        { id: 'i5', butiran: 'Buku Cerita Nilam Dwi-Bahasa', kuantiti: 150, hargaSeunit: 16, jumlah: 2400 },
      ],
      kodAkaun: 'KWS-PSS',
      peruntukanId: p4,
      jumlah: 2400,
      kaedahPembayaran: PaymentMethod.CEK,
      unitType: UnitType.PSS,
      lampiran: [],
      status: VoucherStatus.DISEMAK,
      disediakanOleh: 'Pembantu Tadbir Kewangan',
      disediakanOlehId: 'usr-ptk',
      disediakanPada: `${year}-04-12T08:45:00.000Z`,
      disemakOleh: 'Penolong Kanan Pentadbiran',
      disemakPada: `${year}-04-14T10:00:00.000Z`,
      catatanSemakan: 'Sebut harga dan invois lengkap.',
      postedToCashbook: false,
      updatedAt: now,
      isDemo: true,
    },
    {
      id: `demo-bcr-${year}-4`,
      tahun: year,
      noBaucar: `BB/${year}/0004`,
      tarikh: `${year}-05-04`,
      namaPenerima: 'Dapur Sri Bahang Enterprise (Demo)',
      noKpDaftar: 'SSM-77312-D',
      tujuan: 'Bekalan bahan makanan basah & kering Prasekolah Mei',
      items: [
        { id: 'i6', butiran: 'Bekalan Makanan Murid Prasekolah (25 murid x 20 hari)', kuantiti: 1, hargaSeunit: 3200, jumlah: 3200 },
      ],
      kodAkaun: 'KWS-PRA',
      peruntukanId: p5,
      jumlah: 3200,
      kaedahPembayaran: PaymentMethod.EFT,
      namaBank: 'BSN',
      noAkaunBank: '1210041000567890',
      unitType: UnitType.PRASEKOLAH,
      lampiran: [],
      status: VoucherStatus.MENUNGGU_SEMAKAN,
      disediakanOleh: 'Pembantu Tadbir Kewangan',
      disediakanOlehId: 'usr-ptk',
      disediakanPada: `${year}-05-04T09:30:00.000Z`,
      postedToCashbook: false,
      updatedAt: now,
      isDemo: true,
    },
  ];

  const resit: PortalDatabase['resit'] = [
    {
      id: `demo-rst-${year}-1`,
      tahun: year,
      noResit: `RT/${year}/0001`,
      tarikh: `${year}-01-18`,
      namaPembayar: 'Jabatan Pendidikan Negeri Sabah (Demo)',
      tujuan: 'Penyaluran Peruntukan PCG Mata Pelajaran Teras (BM & MT)',
      kodAkaun: 'KWS-TERAS',
      peruntukanId: p1,
      jumlah: 32700,
      kaedahPembayaran: PaymentMethod.EFT,
      catatan: '[DATA DEMO] Kredit terus ke akaun KWK sekolah',
      namaPenerima: 'Pembantu Tadbir Kewangan',
      unitType: UnitType.PENTADBIRAN,
      postedToCashbook: true,
      createdBy: actor.name,
      createdAt: now,
      updatedAt: now,
      isDemo: true,
    },
    {
      id: `demo-rst-${year}-2`,
      tahun: year,
      noResit: `RT/${year}/0002`,
      tarikh: `${year}-02-05`,
      namaPembayar: 'Pengusaha Kantin SK Bahang (Demo)',
      tujuan: 'Bayaran sewa kantin bulan Januari hingga Februari',
      kodAkaun: 'SUWA-KANTIN',
      jumlah: 2400,
      kaedahPembayaran: PaymentMethod.TUNAI,
      catatan: '[DATA DEMO] Dimasukkan ke akaun SUWA',
      namaPenerima: 'Pembantu Tadbir Kewangan',
      unitType: UnitType.PENTADBIRAN,
      postedToCashbook: true,
      createdBy: actor.name,
      createdAt: now,
      updatedAt: now,
      isDemo: true,
    },
  ];

  const bukuTunai: PortalDatabase['bukuTunai'] = [
    {
      id: `demo-bt-${year}-1`,
      tahun: year,
      tarikh: `${year}-01-18`,
      noRujukan: `RT/${year}/0001`,
      butiran: 'Terimaan PCG BM & Matematik (Data Demo)',
      kodAkaun: 'KWS-TERAS',
      jenis: TransactionType.TERIMAAN,
      terimaan: 32700,
      bayaran: 0,
      peruntukanId: p1,
      unitType: UnitType.PENTADBIRAN,
      sumberId: resit[0].id,
      sumberJenis: 'RESIT',
      kaedahPembayaran: PaymentMethod.EFT,
      locked: true,
      createdBy: actor.name,
      createdAt: now,
      updatedAt: now,
      isDemo: true,
    },
    {
      id: `demo-bt-${year}-2`,
      tahun: year,
      tarikh: `${year}-01-20`,
      noRujukan: `LPBT/${year}`,
      butiran: 'Terimaan Peruntukan LPBT / LPK Sekolah (Data Demo)',
      kodAkaun: 'KWS-LPBT',
      jenis: TransactionType.TERIMAAN,
      terimaan: 28000,
      bayaran: 0,
      peruntukanId: p3,
      unitType: UnitType.PENTADBIRAN,
      sumberId: p3,
      sumberJenis: 'PERUNTUKAN',
      kaedahPembayaran: PaymentMethod.EFT,
      locked: true,
      createdBy: actor.name,
      createdAt: now,
      updatedAt: now,
      isDemo: true,
    },
    {
      id: `demo-bt-${year}-3`,
      tahun: year,
      tarikh: `${year}-02-05`,
      noRujukan: `RT/${year}/0002`,
      butiran: 'Sewa Kantin Sekolah Jan-Feb (Data Demo)',
      kodAkaun: 'SUWA-KANTIN',
      jenis: TransactionType.TERIMAAN,
      terimaan: 2400,
      bayaran: 0,
      unitType: UnitType.PENTADBIRAN,
      sumberId: resit[1].id,
      sumberJenis: 'RESIT',
      kaedahPembayaran: PaymentMethod.TUNAI,
      locked: true,
      createdBy: actor.name,
      createdAt: now,
      updatedAt: now,
      isDemo: true,
    },
    {
      id: `demo-bt-${year}-4`,
      tahun: year,
      tarikh: `${year}-02-14`,
      noRujukan: `BB/${year}/0001`,
      butiran: 'Bayaran Syarikat Pustaka Kinabalu — Modul BM Tahap 1 (Data Demo)',
      kodAkaun: 'KWS-TERAS',
      jenis: TransactionType.BAYARAN,
      terimaan: 0,
      bayaran: 2835,
      peruntukanId: p1,
      unitType: UnitType.PANITIA,
      panitiaId: 'BM',
      sumberId: baucar[0].id,
      sumberJenis: 'BAUCAR',
      kaedahPembayaran: PaymentMethod.EFT,
      locked: true,
      createdBy: actor.name,
      createdAt: now,
      updatedAt: now,
      isDemo: true,
    },
    {
      id: `demo-bt-${year}-5`,
      tahun: year,
      tarikh: `${year}-03-08`,
      noRujukan: `BB/${year}/0002`,
      butiran: 'Bayaran Alat Tulis & Toner Pejabat (Data Demo)',
      kodAkaun: 'KWS-LPBT',
      jenis: TransactionType.BAYARAN,
      terimaan: 0,
      bayaran: 4400,
      peruntukanId: p3,
      unitType: UnitType.PENTADBIRAN,
      sumberId: baucar[1].id,
      sumberJenis: 'BAUCAR',
      kaedahPembayaran: PaymentMethod.EFT,
      locked: true,
      createdBy: actor.name,
      createdAt: now,
      updatedAt: now,
      isDemo: true,
    },
    {
      id: `demo-bt-${year}-6`,
      tahun: year,
      tarikh: `${year}-04-02`,
      noRujukan: `MAN/${year}/001`,
      butiran: 'Bil Elektrik & Air Mac (Data Demo)',
      kodAkaun: 'KWS-LPBT',
      jenis: TransactionType.BAYARAN,
      terimaan: 0,
      bayaran: 3180,
      peruntukanId: p3,
      unitType: UnitType.PENTADBIRAN,
      sumberJenis: 'MANUAL',
      kaedahPembayaran: PaymentMethod.JOMPAY,
      locked: false,
      createdBy: actor.name,
      createdAt: now,
      updatedAt: now,
      isDemo: true,
    },
    {
      id: `demo-bt-${year}-7`,
      tahun: year,
      tarikh: `${year}-05-12`,
      noRujukan: `MAN/${year}/002`,
      butiran: 'Peralatan Terapi Sensori PPKI (Data Demo)',
      kodAkaun: 'KWS-PPKI',
      jenis: TransactionType.BAYARAN,
      terimaan: 0,
      bayaran: 2950,
      peruntukanId: p6,
      unitType: UnitType.PPKI,
      sumberJenis: 'MANUAL',
      kaedahPembayaran: PaymentMethod.EFT,
      locked: false,
      createdBy: actor.name,
      createdAt: now,
      updatedAt: now,
      isDemo: true,
    },
  ];

  const permohonan: PortalDatabase['permohonan'] = [
    {
      id: `demo-pmh-${year}-1`,
      tahun: year,
      noRujukan: `PMH/${year}/0001`,
      tarikh: `${year}-03-19`,
      unitType: UnitType.PANITIA,
      panitiaId: 'BM',
      tajuk: 'Program Minggu Bahasa Melayu & Hadiah Pertandingan',
      tujuan: 'Penyediaan hadiah buku dan bahan aktiviti murid Tahap 1 & 2',
      anggaranKos: 1650,
      kodAkaun: 'KWS-TERAS',
      peruntukanId: p1,
      status: PermohonanStatus.DIHANTAR,
      lampiran: [],
      dimohonOleh: 'Ketua Panitia Bahasa Melayu',
      dimohonOlehId: 'usr-kp-bm',
      createdAt: now,
      updatedAt: now,
      isDemo: true,
    },
    {
      id: `demo-pmh-${year}-2`,
      tahun: year,
      noRujukan: `PMH/${year}/0002`,
      tarikh: `${year}-04-05`,
      unitType: UnitType.PSS,
      tajuk: 'Pembaharuan Sudut Bacaan & Label Barkod',
      tujuan: 'Membeli rak paparan dan pelekat barkod koleksi buku baharu',
      anggaranKos: 1850,
      kodAkaun: 'KWS-PSS',
      peruntukanId: p4,
      status: PermohonanStatus.DISOKONG,
      catatanPengulas: 'Disokong oleh PK Pentadbiran.',
      lampiran: [],
      dimohonOleh: 'Guru Perpustakaan & Media',
      dimohonOlehId: 'usr-gpm',
      disahkanOleh: 'Penolong Kanan Pentadbiran',
      disahkanPada: `${year}-04-08T10:00:00.000Z`,
      createdAt: now,
      updatedAt: now,
      isDemo: true,
    },
    {
      id: `demo-pmh-${year}-3`,
      tahun: year,
      noRujukan: `PMH/${year}/0003`,
      tarikh: `${year}-04-22`,
      unitType: UnitType.PPKI,
      tajuk: 'Lawatan Sambil Belajar Kemahiran Hidup PPKI',
      tujuan: 'Pengangkutan dan bahan pembelajaran luar bilik darjah',
      anggaranKos: 2200,
      kodAkaun: 'KWS-PPKI',
      peruntukanId: p6,
      status: PermohonanStatus.DILULUSKAN,
      catatanPengulas: 'Diluluskan mengikut baki PCG PPKI.',
      lampiran: [],
      dimohonOleh: 'Penyelaras Kewangan PPKI',
      dimohonOlehId: 'usr-ppki',
      disahkanOleh: 'Guru Besar SK Bahang',
      disahkanPada: `${year}-04-25T15:00:00.000Z`,
      createdAt: now,
      updatedAt: now,
      isDemo: true,
    },
  ];

  const senaraiSemakAudit: PortalDatabase['senaraiSemakAudit'] = [
    {
      id: `demo-chk-${year}-1`,
      tahun: year,
      perkara: 'Penyata Penyesuaian Bank bulan Januari–Mac lengkap dan ditandatangani',
      kategori: 'Nota Minta & Bank',
      status: 'LENGKAP',
      pegawai: 'Pembantu Tadbir Kewangan',
      tarikhSemakan: `${year}-04-10`,
      catatan: '[DATA DEMO] Tiada perbezaan baki dikesan.',
      isDemo: true,
    },
    {
      id: `demo-chk-${year}-2`,
      tahun: year,
      perkara: 'Semua Baucar Bayaran disertakan invois asal dan resit pembekal',
      kategori: 'Baucar Bayaran',
      status: 'PERLU_TINDAKAN',
      pegawai: 'Penolong Kanan Pentadbiran',
      tarikhSemakan: `${year}-04-18`,
      catatan: '[DATA DEMO] 1 baucar menunggu lampiran sebut harga.',
      isDemo: true,
    },
    {
      id: `demo-chk-${year}-3`,
      tahun: year,
      perkara: 'Daftar Bil dan Nota Minta dikemas kini setiap minggu',
      kategori: 'Perolehan',
      status: 'LENGKAP',
      pegawai: 'Pembantu Tadbir Kewangan',
      tarikhSemakan: `${year}-04-20`,
      isDemo: true,
    },
  ];

  const teguranAudit: PortalDatabase['teguranAudit'] = [
    {
      id: `demo-tgr-${year}-1`,
      tahun: year,
      noRujukan: `AUD/${year}/01`,
      tarikhTeguran: `${year}-04-15`,
      tajuk: 'Tarikh pengesahan Nota Minta selepas tarikh invois',
      butiranTeguran: '[DATA DEMO] Ditemui satu pesanan pembelian panitia dengan tarikh invois mendahului tarikh kelulusan Guru Besar.',
      tindakanPembetulan: 'Taklimat ringkas pematuhan Tatacara Pengurusan Perakaunan Kumpulan Wang Sekolah (TPPKWS) kepada semua Ketua Panitia.',
      status: AuditFindingStatus.DALAM_TINDAKAN,
      tarikhTindakan: `${year}-05-05`,
      pegawaiBertanggungjawab: 'Penolong Kanan Pentadbiran',
      tahapRisiko: 'SEDERHANA',
      createdBy: actor.name,
      createdAt: now,
      updatedAt: now,
      isDemo: true,
    },
  ];

  const kalendar: PortalDatabase['kalendar'] = [
    {
      id: `demo-kal-${year}-1`,
      tahun: year,
      tarikh: `${year}-05-10`,
      tajuk: 'Mesyuarat Jawatankuasa Pengurusan Kewangan & Akaun (JPKA) Suku 2',
      jenis: 'MESYUARAT',
      catatan: '[DATA DEMO] Bilik Mesyuarat SK Bahang, 2.00 petang.',
      createdBy: actor.name,
      createdAt: now,
      isDemo: true,
    },
    {
      id: `demo-kal-${year}-2`,
      tahun: year,
      tarikh: `${year}-05-30`,
      tajuk: 'Tarikh Akhir Penyata Penyesuaian Bank Mei',
      jenis: 'TARIKH_AKHIR',
      catatan: '[DATA DEMO] Hantar salinan ke pejabat Guru Besar.',
      createdBy: actor.name,
      createdAt: now,
      isDemo: true,
    },
  ];

  const notifikasi: PortalDatabase['notifikasi'] = [
    {
      id: `demo-not-${year}-1`,
      tarikh: todayISO(),
      tajuk: 'Baucar BB/' + year + '/0003 menunggu kelulusan',
      mesej: 'Baucar bayaran PSS bernilai RM 2,400.00 telah disemak dan menunggu kelulusan Guru Besar. (Data Demo)',
      jenis: 'TINDAKAN',
      dibaca: false,
      pautan: 'baucar',
      targetRoles: [UserRole.GURU_BESAR],
    },
    {
      id: `demo-not-${year}-2`,
      tarikh: todayISO(),
      tajuk: 'Baucar BB/' + year + '/0004 menunggu semakan',
      mesej: 'Baucar bayaran Prasekolah bernilai RM 3,200.00 perlu disemak sebelum kelulusan. (Data Demo)',
      jenis: 'INFO',
      dibaca: false,
      pautan: 'baucar',
      targetRoles: [UserRole.GURU_BESAR, UserRole.PK_PENTADBIRAN],
    },
  ];

  return {
    peruntukan,
    bukuTunai,
    baucar,
    resit,
    permohonan,
    senaraiSemakAudit,
    teguranAudit,
    kalendar,
    notifikasi,
  };
}

export function clearDemoRecords(db: PortalDatabase): PortalDatabase {
  return {
    ...db,
    peruntukan: db.peruntukan.filter((x) => !x.isDemo),
    bukuTunai: db.bukuTunai.filter((x) => !x.isDemo),
    notaMinta: (db.notaMinta || []).filter((x) => !x.isDemo),
    baucar: db.baucar.filter((x) => !x.isDemo),
    resit: db.resit.filter((x) => !x.isDemo),
    permohonan: db.permohonan.filter((x) => !x.isDemo),
    dokumen: db.dokumen.filter((x) => !x.isDemo),
    senaraiSemakAudit: db.senaraiSemakAudit.filter((x) => !x.isDemo),
    teguranAudit: db.teguranAudit.filter((x) => !x.isDemo),
    kalendar: db.kalendar.filter((x) => !x.isDemo),
    notifikasi: db.notifikasi.filter((x) => !x.id.startsWith('demo-')),
  };
}
