export enum UserRole {
  GURU_BESAR = 'GURU_BESAR',
  PK_PENTADBIRAN = 'PK_PENTADBIRAN',
  PK_HEM = 'PK_HEM',
  PK_KOKURIKULUM = 'PK_KOKURIKULUM',
  PT_KEWANGAN = 'PT_KEWANGAN',
  KETUA_PANITIA = 'KETUA_PANITIA',
  GPM_PSS = 'GPM_PSS',
  PENYELARAS_PRASEKOLAH = 'PENYELARAS_PRASEKOLAH',
  PENYELARAS_PPKI = 'PENYELARAS_PPKI',
}

export enum UnitType {
  PENTADBIRAN = 'PENTADBIRAN',
  PANITIA = 'PANITIA',
  PSS = 'PSS',
  PRASEKOLAH = 'PRASEKOLAH',
  PPKI = 'PPKI',
  HEM = 'HEM',
  KOKURIKULUM = 'KOKURIKULUM',
}

export enum VoucherStatus {
  DRAF = 'DRAF',
  MENUNGGU_SEMAKAN = 'MENUNGGU_SEMAKAN',
  DISEMAK = 'DISEMAK',
  DILULUSKAN = 'DILULUSKAN',
  DITOLAK = 'DITOLAK',
}

export enum TransactionType {
  TERIMAAN = 'TERIMAAN',
  BAYARAN = 'BAYARAN',
}

export enum PaymentMethod {
  EFT = 'Pindahan Bank (EFT)',
  CEK = 'Cek Kerajaan',
  TUNAI = 'Tunai / Panjar Wang Runcit',
  JOMPAY = 'JomPAY / Dalam Talian',
}

export enum PermohonanStatus {
  DRAF = 'DRAF',
  DIHANTAR = 'DIHANTAR',
  DISOKONG = 'DISOKONG',
  DILULUSKAN = 'DILULUSKAN',
  DITOLAK = 'DITOLAK',
  SELESAI = 'SELESAI',
}

export enum AuditFindingStatus {
  TERBUKA = 'TERBUKA',
  DALAM_TINDAKAN = 'DALAM_TINDAKAN',
  SELESAI = 'SELESAI',
  DITUTUP = 'DITUTUP',
}

export type PageRoute =
  | 'dashboard'
  | 'peruntukan'
  | 'buku-tunai'
  | 'baucar'
  | 'resit'
  | 'laporan'
  | 'panitia'
  | 'unit-khas'
  | 'dokumen'
  | 'audit'
  | 'kalendar'
  | 'pengguna';

export interface FileAttachmentMeta {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  uploadedAt: string;
  uploadedBy: string;
}

export interface UserAccount {
  id: string;
  username: string;
  name: string;
  email: string;
  role: UserRole;
  jawatan: string;
  panitiaId?: string;
  unitId?: 'PSS' | 'PRASEKOLAH' | 'PPKI';
  passwordHash: string;
  salt: string;
  active: boolean;
  isDemo?: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export interface SchoolProfile {
  nama: string;
  kodSekolah: string;
  alamat: string;
  telefon: string;
  emel: string;
  moto: string;
  lamanWeb: string;
  namaGuruBesar: string;
  namaPTKewangan: string;
  namaBank: string;
  noAkaunBank: string;
  logoAttachmentId?: string;
  updatedAt: string;
}

export interface Peruntukan {
  id: string;
  tahun: number;
  jenis: string;
  kodPeruntukan: string;
  kodAkaun: string;
  tarikhPenerimaan: string;
  jumlahDiterima: number;
  unitType: UnitType;
  panitiaId?: string;
  catatan?: string;
  lampiran?: FileAttachmentMeta[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface BukuTunaiEntry {
  id: string;
  tahun: number;
  tarikh: string;
  noRujukan: string;
  butiran: string;
  kodAkaun: string;
  jenis: TransactionType;
  terimaan: number;
  bayaran: number;
  peruntukanId?: string;
  unitType: UnitType;
  panitiaId?: string;
  sumberId?: string;
  sumberJenis?: 'BAUCAR' | 'RESIT' | 'MANUAL' | 'PERUNTUKAN';
  kaedahPembayaran?: PaymentMethod;
  locked: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface BaucarItem {
  id: string;
  butiran: string;
  kuantiti: number;
  hargaSeunit: number;
  jumlah: number;
}

export interface BaucarBayaran {
  id: string;
  tahun: number;
  noBaucar: string;
  tarikh: string;
  namaPenerima: string;
  noKpDaftar: string;
  tujuan: string;
  items: BaucarItem[];
  kodAkaun: string;
  peruntukanId?: string;
  jumlah: number;
  kaedahPembayaran: PaymentMethod;
  namaBank?: string;
  noAkaunBank?: string;
  unitType: UnitType;
  panitiaId?: string;
  lampiran: FileAttachmentMeta[];
  status: VoucherStatus;
  disediakanOleh: string;
  disediakanOlehId: string;
  disediakanPada: string;
  disemakOleh?: string;
  disemakPada?: string;
  catatanSemakan?: string;
  diluluskanOleh?: string;
  diluluskanPada?: string;
  catatanKelulusan?: string;
  ditolakSebab?: string;
  postedToCashbook?: boolean;
  updatedAt: string;
  isDemo?: boolean;
}

export interface ResitTerimaan {
  id: string;
  tahun: number;
  noResit: string;
  tarikh: string;
  namaPembayar: string;
  noKpDaftar?: string;
  tujuan: string;
  kodAkaun: string;
  peruntukanId?: string;
  jumlah: number;
  kaedahPembayaran: PaymentMethod;
  catatan?: string;
  namaPenerima: string;
  unitType: UnitType;
  panitiaId?: string;
  postedToCashbook?: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface PermohonanPerbelanjaan {
  id: string;
  tahun: number;
  noRujukan: string;
  tarikh: string;
  unitType: UnitType;
  panitiaId?: string;
  tajuk: string;
  tujuan: string;
  anggaranKos: number;
  kodAkaun: string;
  peruntukanId?: string;
  status: PermohonanStatus;
  catatanPengulas?: string;
  lampiran: FileAttachmentMeta[];
  dimohonOleh: string;
  dimohonOlehId: string;
  disahkanOleh?: string;
  disahkanPada?: string;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface DokumenKewangan {
  id: string;
  tahun: number;
  tajuk: string;
  kategori: string;
  noRujukan?: string;
  tarikhDokumen: string;
  unitType?: UnitType;
  panitiaId?: string;
  catatan?: string;
  file: FileAttachmentMeta;
  createdBy: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface SenaraiSemakAudit {
  id: string;
  tahun: number;
  perkara: string;
  kategori: string;
  status: 'LENGKAP' | 'PERLU_TINDAKAN' | 'BELUM_DISEMAK';
  catatan?: string;
  pegawai: string;
  tarikhSemakan?: string;
  isDemo?: boolean;
}

export interface TeguranAudit {
  id: string;
  tahun: number;
  noRujukan: string;
  tarikhTeguran: string;
  tajuk: string;
  butiranTeguran: string;
  tindakanPembetulan: string;
  status: AuditFindingStatus;
  tarikhTindakan?: string;
  pegawaiBertanggungjawab: string;
  tahapRisiko: 'RENDAH' | 'SEDERHANA' | 'TINGGI';
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface AuditTrailEntry {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  tindakan: string;
  modul: string;
  rujukanId?: string;
  butiran: string;
}

export interface KalendarEvent {
  id: string;
  tahun: number;
  tarikh: string;
  tajuk: string;
  jenis: 'TARIKH_AKHIR' | 'MESYUARAT' | 'AUDIT' | 'PERUNTUKAN' | 'LAIN';
  catatan?: string;
  createdBy: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface NotifikasiItem {
  id: string;
  tarikh: string;
  tajuk: string;
  mesej: string;
  jenis: 'INFO' | 'TINDAKAN' | 'AMARAN' | 'BERJAYA';
  dibaca: boolean;
  pautan?: PageRoute;
  targetRoles?: UserRole[];
}

export interface NotaMintaItem {
  id: string;
  perihalBarang: string;
  kuantiti: number;
  unit?: string;
  hargaUnit: number;
  anggaranHarga: number;
  tarikhDiperlukan?: string;
  catatanPengurus?: string;
}

export interface NotaMintaRecord {
  id: string;
  tahun: number;
  namaSyarikatDipilih: string;
  rujukanKami: string;
  tarikh: string;
  noPesanan?: string;
  tarikhPesanan?: string;
  kepada: string;
  daripada: string;
  tajukTahun: string;
  items: NotaMintaItem[];
  jumlahKeseluruhan: number;
  peruntukanId?: string;
  peruntukanDikenakan: string;
  bakiTerkini: number;
  bakiSelepas: number;
  status: 'DRAF' | 'DIHANTAR' | 'DILULUSKAN' | 'TIDAK_DILULUSKAN';
  namaPemohon: string;
  jawatanPemohon: string;
  tarikhPemohon: string;
  namaPelulus: string;
  jawatanPelulus: string;
  tarikhPelulus?: string;
  unitType: UnitType;
  panitiaId?: string;
  kodAkaun: string;
  postedToLedger?: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface PortalDatabase {
  version: number;
  schoolProfile: SchoolProfile;
  users: UserAccount[];
  peruntukan: Peruntukan[];
  bukuTunai: BukuTunaiEntry[];
  notaMinta?: NotaMintaRecord[];
  baucar: BaucarBayaran[];
  resit: ResitTerimaan[];
  permohonan: PermohonanPerbelanjaan[];
  dokumen: DokumenKewangan[];
  senaraiSemakAudit: SenaraiSemakAudit[];
  teguranAudit: TeguranAudit[];
  auditTrail: AuditTrailEntry[];
  kalendar: KalendarEvent[];
  notifikasi: NotifikasiItem[];
  lastBackupAt?: string;
}
