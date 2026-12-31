import React, { useMemo, useState } from 'react';
import {
  Plus,
  Printer,
  FileDown,
  Eye,
  Pencil,
  Trash2,
  CheckCircle2,
  XCircle,
  Send,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import {
  BukuTunaiEntry,
  NotaMintaItem,
  NotaMintaRecord,
  PortalDatabase,
  UnitType,
  UserAccount,
  UserRole,
} from '../../types/finance';
import { KOD_AKAUN_LIST, PANITIA_LIST, PERMISSIONS } from '../../utils/constants';
import {
  formatRM,
  formatTarikhRingkas,
  genId,
  todayISO,
} from '../../utils/format';
import {
  exportNotaMintaPDF,
  exportPesananSekolahPDF,
  exportToExcel,
  getPembekalShortName,
  getShortSchoolName,
  hasLampiranPesananSekolah,
} from '../../services/exports';
import { SchoolLogo } from '../ui/SchoolLogo';
import {
  Button,
  EmptyState,
  Field,
  inputCls,
  Modal,
  PageHeader,
  Panel,
  selectCls,
  StatusText,
} from '../ui/Primitives';
import { BukuTunaiPage } from './BukuTunaiPage';

const CATATAN_OPTIONS = [
  '',
  'PEMBELIAN DILULUSKAN',
  'DILULUSKAN',
  'TIDAK DILULUSKAN',
  'DITANGGUHKAN',
  'SEMAK SEMULA',
] as const;

const NM_STATUS_META: Record<
  NotaMintaRecord['status'],
  { label: string; tone: 'neutral' | 'amber' | 'green' | 'red' }
> = {
  DRAF: { label: 'Draf', tone: 'neutral' },
  DIHANTAR: { label: 'Menunggu Kelulusan', tone: 'amber' },
  DILULUSKAN: { label: 'Diluluskan', tone: 'green' },
  TIDAK_DILULUSKAN: { label: 'Tidak Diluluskan', tone: 'red' },
};

const UNIT_SUGGESTIONS = [
  'UNIT',
  'SET',
  'KOTAK',
  'BUAH',
  'BOTOL',
  'PEK',
  'RIM',
  'BATANG',
  'GULUNG',
  'BIJI',
  'PASANG',
] as const;

function makeEmptyItem(): NotaMintaItem {
  return {
    id: genId('nmi'),
    perihalBarang: '',
    kuantiti: 1,
    unit: 'UNIT',
    hargaUnit: 0,
    anggaranHarga: 0,
    tarikhDiperlukan: '',
    catatanPengurus: '',
  };
}

export function NotaMintaPage({
  db,
  user,
  fiscalYear,
  logoDataUrl,
  onSaveNotaMinta,
  onApproveNotaMinta,
  onDeleteNotaMinta,
  onSaveLedger,
  onImportLedger,
  onDeleteLedger,
  onToast,
}: {
  db: PortalDatabase;
  user: UserAccount;
  fiscalYear: number;
  logoDataUrl: string | null;
  onSaveNotaMinta: (rec: NotaMintaRecord, isNew: boolean) => void;
  onApproveNotaMinta: (id: string, approve: boolean) => void;
  onDeleteNotaMinta: (id: string) => void;
  onSaveLedger: (entry: BukuTunaiEntry, isNew: boolean) => void;
  onImportLedger: (entries: BukuTunaiEntry[]) => void;
  onDeleteLedger: (id: string) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}) {
  const canCreate = PERMISSIONS.canManageFinance(user.role);
  const canApprove = user.role === UserRole.GURU_BESAR;

  const [tab, setTab] = useState<'borang' | 'lejar'>('borang');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<NotaMintaRecord | null>(null);
  const [viewing, setViewing] = useState<NotaMintaRecord | null>(null);
  const [viewMode, setViewMode] = useState<'semua' | 'borang' | 'lampiran'>('borang');

  // Form fields matching SK Bahang Nota Minta template
  const [namaSyarikatDipilih, setNamaSyarikatDipilih] = useState('');
  const [rujukanKami, setRujukanKami] = useState('');
  const [tarikh, setTarikh] = useState(todayISO());
  const [noPesanan, setNoPesanan] = useState('');
  const [tarikhPesanan, setTarikhPesanan] = useState('');
  const [kepada, setKepada] = useState('GURU BESAR, SK BAHANG');
  const [daripada, setDaripada] = useState('PEMBANTU TADBIR (P/O)');
  const [tajukTahun, setTajukTahun] = useState(String(fiscalYear));
  const [items, setItems] = useState<NotaMintaItem[]>([makeEmptyItem(), makeEmptyItem(), makeEmptyItem()]);
  const [peruntukanId, setPeruntukanId] = useState('');
  const [peruntukanDikenakan, setPeruntukanDikenakan] = useState('');
  const [bakiTerkiniInput, setBakiTerkiniInput] = useState('0');
  const [namaPemohon, setNamaPemohon] = useState('');
  const [jawatanPemohon, setJawatanPemohon] = useState('PEMBANTU TADBIR (P/O)');
  const [tarikhPemohon, setTarikhPemohon] = useState(todayISO());
  const [namaPelulus, setNamaPelulus] = useState('');
  const [jawatanPelulus, setJawatanPelulus] = useState('GURU BESAR');
  const [unitType, setUnitType] = useState<UnitType>(UnitType.PENTADBIRAN);
  const [panitiaId, setPanitiaId] = useState<string>(PANITIA_LIST[0].id);
  const [kodAkaun, setKodAkaun] = useState<string>(KOD_AKAUN_LIST[0].kod);

  const yearPeruntukan = useMemo(
    () => db.peruntukan.filter((p) => p.tahun === fiscalYear),
    [db.peruntukan, fiscalYear]
  );

  const spentByPeruntukan = useMemo(() => {
    const map = new Map<string, number>();
    for (const bt of db.bukuTunai) {
      if (bt.tahun === fiscalYear && bt.bayaran > 0 && bt.peruntukanId) {
        map.set(bt.peruntukanId, (map.get(bt.peruntukanId) || 0) + bt.bayaran);
      }
    }
    return map;
  }, [db.bukuTunai, fiscalYear]);

  const rows = useMemo(
    () =>
      (db.notaMinta || [])
        .filter((n) => n.tahun === fiscalYear)
        .sort((a, b) => b.tarikh.localeCompare(a.tarikh) || b.createdAt.localeCompare(a.createdAt)),
    [db.notaMinta, fiscalYear]
  );

  const jumlahKeseluruhan = useMemo(
    () => Number(items.reduce((s, i) => s + i.kuantiti * i.hargaUnit, 0).toFixed(2)),
    [items]
  );
  const bakiTerkiniNum = Number(bakiTerkiniInput) || 0;
  const bakiSelepas = Number((bakiTerkiniNum - jumlahKeseluruhan).toFixed(2));

  const filledItemCount = useMemo(
    () => items.filter((i) => i.perihalBarang.trim() !== '').length,
    [items]
  );
  const formHasLampiranPS = filledItemCount > 5;

  const openView = (rec: NotaMintaRecord, mode?: 'semua' | 'borang' | 'lampiran') => {
    setViewing(rec);
    if (hasLampiranPesananSekolah(rec)) {
      setViewMode(mode || 'semua');
    } else {
      setViewMode('borang');
    }
  };

  const openAdd = () => {
    setEditing(null);
    const nextSeq = rows.length + 1;
    setNamaSyarikatDipilih('');
    setRujukanKami(`KWK/LPBT/${nextSeq}`);
    setTarikh(todayISO());
    setNoPesanan('');
    setTarikhPesanan('');
    setKepada('GURU BESAR, SK BAHANG');
    setDaripada(user.jawatan ? user.jawatan.toUpperCase() : 'PEMBANTU TADBIR (P/O)');
    setTajukTahun(String(fiscalYear));
    setItems([makeEmptyItem(), makeEmptyItem(), makeEmptyItem()]);
    setPeruntukanId('');
    setPeruntukanDikenakan('');
    setBakiTerkiniInput('0');
    setNamaPemohon(db.schoolProfile.namaPTKewangan || user.name);
    setJawatanPemohon('PEMBANTU TADBIR (P/O)');
    setTarikhPemohon(todayISO());
    setNamaPelulus(db.schoolProfile.namaGuruBesar || 'GURU BESAR');
    setJawatanPelulus('GURU BESAR');
    setUnitType(UnitType.PENTADBIRAN);
    setPanitiaId(PANITIA_LIST[0].id);
    setKodAkaun(KOD_AKAUN_LIST[0].kod);
    setFormOpen(true);
  };

  const openEdit = (rec: NotaMintaRecord) => {
    setEditing(rec);
    setNamaSyarikatDipilih(rec.namaSyarikatDipilih);
    setRujukanKami(rec.rujukanKami);
    setTarikh(rec.tarikh);
    setNoPesanan(rec.noPesanan || '');
    setTarikhPesanan(rec.tarikhPesanan || '');
    setKepada(rec.kepada);
    setDaripada(rec.daripada);
    setTajukTahun(rec.tajukTahun);
    setItems(
      rec.items.length > 0
        ? rec.items.map((it) => ({ ...it, unit: it.unit || 'UNIT' }))
        : [makeEmptyItem()]
    );
    setPeruntukanId(rec.peruntukanId || '');
    setPeruntukanDikenakan(rec.peruntukanDikenakan);
    setBakiTerkiniInput(String(rec.bakiTerkini));
    setNamaPemohon(rec.namaPemohon);
    setJawatanPemohon(rec.jawatanPemohon);
    setTarikhPemohon(rec.tarikhPemohon);
    setNamaPelulus(rec.namaPelulus);
    setJawatanPelulus(rec.jawatanPelulus);
    setUnitType(rec.unitType);
    setPanitiaId(rec.panitiaId || PANITIA_LIST[0].id);
    setKodAkaun(rec.kodAkaun);
    setFormOpen(true);
  };

  const handleSelectPeruntukan = (id: string) => {
    setPeruntukanId(id);
    const p = yearPeruntukan.find((x) => x.id === id);
    if (!p) return;
    const spent = spentByPeruntukan.get(p.id) || 0;
    const bal = Number((p.jumlahDiterima - spent).toFixed(2));
    setPeruntukanDikenakan(`${p.jenis} (${p.kodPeruntukan})`);
    setBakiTerkiniInput(String(bal));
    setKodAkaun(p.kodAkaun);
    setUnitType(p.unitType);
    if (p.panitiaId) setPanitiaId(p.panitiaId);
  };

  const updateItem = (id: string, field: keyof NotaMintaItem, value: string) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const next = { ...it };
        if (field === 'perihalBarang') next.perihalBarang = value;
        if (field === 'kuantiti') next.kuantiti = Math.max(0, Number(value) || 0);
        if (field === 'unit') next.unit = value.toUpperCase();
        if (field === 'hargaUnit') next.hargaUnit = Math.max(0, Number(value) || 0);
        if (field === 'tarikhDiperlukan') next.tarikhDiperlukan = value;
        if (field === 'catatanPengurus') next.catatanPengurus = value;
        next.anggaranHarga = Number((next.kuantiti * next.hargaUnit).toFixed(2));
        return next;
      })
    );
  };

  const saveForm = (targetStatus: NotaMintaRecord['status']) => {
    const filledItems = items.filter((i) => i.perihalBarang.trim() !== '');
    if (!rujukanKami.trim() || filledItems.length === 0) {
      onToast('error', 'Sila isi Rujukan Kami dan sekurang-kurangnya satu Perihal Barang.');
      return;
    }
    const now = new Date().toISOString();
    const total = Number(
      filledItems.reduce((s, i) => s + i.kuantiti * i.hargaUnit, 0).toFixed(2)
    );
    const balNow = Number(bakiTerkiniInput) || 0;
    const rec: NotaMintaRecord = {
      id: editing ? editing.id : genId('nmf'),
      tahun: fiscalYear,
      namaSyarikatDipilih: namaSyarikatDipilih.trim(),
      rujukanKami: rujukanKami.trim(),
      tarikh,
      noPesanan: noPesanan.trim() || undefined,
      tarikhPesanan: tarikhPesanan || undefined,
      kepada: kepada.trim() || 'GURU BESAR, SK BAHANG',
      daripada: daripada.trim() || 'PEMBANTU TADBIR (P/O)',
      tajukTahun: tajukTahun.trim() || String(fiscalYear),
      items: filledItems.map((i) => ({
        ...i,
        unit: (i.unit || 'UNIT').trim().toUpperCase(),
        anggaranHarga: Number((i.kuantiti * i.hargaUnit).toFixed(2)),
      })),
      jumlahKeseluruhan: total,
      peruntukanId: peruntukanId || undefined,
      peruntukanDikenakan: peruntukanDikenakan.trim() || '-',
      bakiTerkini: balNow,
      bakiSelepas: Number((balNow - total).toFixed(2)),
      status: targetStatus,
      namaPemohon: namaPemohon.trim() || user.name,
      jawatanPemohon: jawatanPemohon.trim() || 'PEMBANTU TADBIR (P/O)',
      tarikhPemohon,
      namaPelulus: namaPelulus.trim() || db.schoolProfile.namaGuruBesar,
      jawatanPelulus: jawatanPelulus.trim() || 'GURU BESAR',
      tarikhPelulus: editing?.tarikhPelulus,
      unitType,
      panitiaId: unitType === UnitType.PANITIA ? panitiaId : undefined,
      kodAkaun,
      postedToLedger: editing?.postedToLedger || false,
      createdBy: editing ? editing.createdBy : user.name,
      createdAt: editing ? editing.createdAt : now,
      updatedAt: now,
      isDemo: editing?.isDemo,
    };
    onSaveNotaMinta(rec, !editing);
    setFormOpen(false);
  };

  const handleExportListExcel = () => {
    exportToExcel(
      `Senarai Nota Minta ${fiscalYear}`,
      rows.map((r) => ({
        'RUJUKAN KAMI': r.rujukanKami,
        TARIKH: formatTarikhRingkas(r.tarikh),
        'NAMA SYARIKAT DIPILIH': r.namaSyarikatDipilih,
        'PERUNTUKAN DIKENAKAN': r.peruntukanDikenakan,
        'JUMLAH KESELURUHAN (RM)': r.jumlahKeseluruhan,
        'BAKI TERKINI (RM)': r.bakiTerkini,
        'BAKI SELEPAS (RM)': r.bakiSelepas,
        'LAMPIRAN PESANAN SEKOLAH': hasLampiranPesananSekolah(r) ? 'YA (>5 ITEM)' : 'TIDAK',
        'NO. PESANAN': r.noPesanan || '-',
        STATUS: NM_STATUS_META[r.status].label,
      })),
      `Senarai_Nota_Minta_SK_Bahang_${fiscalYear}`
    );
    onToast('success', 'Senarai Nota Minta dieksport ke Excel.');
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation: Borang Nota Minta (default) & Lejar Rekod Perbelanjaan */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EAECEF] rounded-lg w-fit no-print">
        <button
          type="button"
          onClick={() => setTab('borang')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'borang'
              ? 'bg-white text-[#7A1426] shadow-sm'
              : 'text-[#525B6E] hover:text-[#1D2433]'
          }`}
        >
          Borang Nota Minta ({rows.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('lejar')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'lejar'
              ? 'bg-white text-[#7A1426] shadow-sm'
              : 'text-[#525B6E] hover:text-[#1D2433]'
          }`}
        >
          Lejar Rekod Perbelanjaan (Debit / Kredit)
        </button>
      </div>

      {tab === 'lejar' ? (
        <BukuTunaiPage
          db={db}
          user={user}
          fiscalYear={fiscalYear}
          logoDataUrl={logoDataUrl}
          onSave={onSaveLedger}
          onImportEntries={onImportLedger}
          onDelete={onDeleteLedger}
          onToast={onToast}
        />
      ) : (
        <>
          <PageHeader
            title="Nota Minta"
            description={`Borang rasmi permohonan bekalan & peralatan sekolah mengikut format SK Bahang (${fiscalYear}).`}
            actions={
              <>
                <Button variant="secondary" size="sm" onClick={handleExportListExcel}>
                  <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
                </Button>
                {canCreate && (
                  <Button size="sm" onClick={openAdd}>
                    <Plus className="w-4 h-4" /> Sedia Nota Minta
                  </Button>
                )}
              </>
            }
          />

          <Panel className="overflow-hidden">
            {rows.length === 0 ? (
              <EmptyState
                title="Belum ada Borang Nota Minta"
                description="Klik Sedia Nota Minta untuk mengisi borang rasmi mengikut format SK Bahang (Nama Syarikat Dipilih, Rujukan Kami, jadual Perihal Barang, Baki Peruntukan Semasa dan tandatangan Guru Besar)."
                action={canCreate ? <Button onClick={openAdd}>Sedia Nota Minta Pertama</Button> : undefined}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[#F9FAFB] border-b border-[#E2E5EB] text-left text-xs font-semibold text-[#525B6E]">
                      <th className="px-4 py-3 whitespace-nowrap">Rujukan Kami</th>
                      <th className="px-4 py-3 whitespace-nowrap">Tarikh</th>
                      <th className="px-4 py-3">Syarikat Dipilih & Peruntukan</th>
                      <th className="px-4 py-3 text-right whitespace-nowrap">Jumlah (RM)</th>
                      <th className="px-4 py-3 text-right whitespace-nowrap">Baki Selepas</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Tindakan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F3F6]">
                    {rows.map((r) => {
                      const canEdit = canCreate && r.status !== 'DILULUSKAN';
                      const hasPS = hasLampiranPesananSekolah(r);
                      return (
                        <tr key={r.id} className="hover:bg-[#F9FAFB]">
                          <td className="px-4 py-3 num text-xs font-semibold text-[#7A1426] whitespace-nowrap">
                            {r.rujukanKami}
                          </td>
                          <td className="px-4 py-3 num text-xs text-[#525B6E] whitespace-nowrap">
                            {formatTarikhRingkas(r.tarikh)}
                          </td>
                          <td className="px-4 py-3 max-w-xs">
                            <div className="text-xs font-semibold text-[#1D2433] truncate">
                              {r.namaSyarikatDipilih || '-'}
                            </div>
                            <div className="text-[11px] text-[#6E778A] truncate">
                              {r.peruntukanDikenakan} · {r.items.length} item
                              {hasPS && (
                                <span className="text-[#7A1426] font-semibold">
                                  {' '}· Lampiran PS
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 num text-xs text-right font-semibold text-[#1D2433] whitespace-nowrap">
                            {formatRM(r.jumlahKeseluruhan)}
                          </td>
                          <td className={`px-4 py-3 num text-xs text-right font-semibold whitespace-nowrap ${r.bakiSelepas < 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'}`}>
                            {formatRM(r.bakiSelepas)}
                          </td>
                          <td className="px-4 py-3">
                            <StatusText
                              label={NM_STATUS_META[r.status].label}
                              tone={NM_STATUS_META[r.status].tone}
                            />
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openView(r, hasPS ? 'semua' : 'borang')}
                                className="p-1.5 text-[#525B6E] hover:text-[#1D2433] hover:bg-[#F1F3F6] rounded cursor-pointer"
                                title={hasPS ? 'Lihat Nota Minta & Lampiran PS' : 'Lihat & Cetak Borang'}
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              {hasPS && (
                                <button
                                  type="button"
                                  onClick={() => openView(r, 'lampiran')}
                                  className="p-1.5 text-[#7A1426] hover:bg-[#FCF4F5] rounded cursor-pointer"
                                  title="Lihat Pesanan Sekolah (Lampiran)"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => openEdit(r)}
                                  className="p-1.5 text-[#525B6E] hover:text-[#1D2433] hover:bg-[#F1F3F6] rounded cursor-pointer"
                                  title="Edit Nota Minta"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => exportNotaMintaPDF(r, db.schoolProfile, logoDataUrl)}
                                className="p-1.5 text-[#525B6E] hover:text-[#7A1426] hover:bg-[#FCF4F5] rounded cursor-pointer"
                                title={hasPS ? 'Muat Turun PDF (Nota Minta + Lampiran PS)' : 'Muat Turun PDF'}
                              >
                                <FileDown className="w-3.5 h-3.5" />
                              </button>
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (confirm(`Padam Nota Minta ${r.rujukanKami}?`)) onDeleteNotaMinta(r.id);
                                  }}
                                  className="p-1.5 text-[#525B6E] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded cursor-pointer"
                                  title="Padam"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </>
      )}

      {/* Create / Edit Modal mirroring exact SK Bahang Nota Minta layout */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Nota Minta — ${editing.rujukanKami}` : 'Sedia Borang Nota Minta'}
        subtitle="Format rasmi Nota Minta SK Bahang dengan kiraan baki peruntukan automatik."
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>Batal</Button>
            <Button variant="secondary" onClick={() => saveForm('DRAF')}>Simpan Draf</Button>
            <Button onClick={() => saveForm('DIHANTAR')}>
              <Send className="w-3.5 h-3.5" /> Hantar untuk Kelulusan
            </Button>
          </>
        }
      >
        <div className="space-y-5 text-xs">
          {/* Row 1: Nama Syarikat Dipilih */}
          <Field label="NAMA SYARIKAT DIPILIH" required>
            <input
              type="text"
              value={namaSyarikatDipilih}
              onChange={(e) => setNamaSyarikatDipilih(e.target.value)}
              placeholder="cth. Nama Syarikat & Alamat Pembekal"
              className={`${inputCls} font-semibold uppercase`}
            />
          </Field>

          {/* Header block mirroring form */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start border border-[#E2E5EB] rounded-md p-4 bg-[#FAFAFC]">
            <div className="md:col-span-7 space-y-3">
              <div className="text-lg font-extrabold tracking-wide text-[#1D2433]">
                NOTA MINTA
              </div>
              <Field label="KEPADA" required>
                <input
                  type="text"
                  value={kepada}
                  onChange={(e) => setKepada(e.target.value)}
                  className={`${inputCls} font-semibold uppercase`}
                />
              </Field>
              <Field label="DARIPADA" required>
                <input
                  type="text"
                  value={daripada}
                  onChange={(e) => setDaripada(e.target.value)}
                  className={`${inputCls} font-semibold uppercase`}
                />
              </Field>
            </div>
            <div className="md:col-span-5 space-y-2">
              <div className="text-right text-[11px] font-bold italic text-[#525B6E]">
                UNTUK KEGUNAAN PEJABAT
              </div>
              <div className="border border-[#1D2433] rounded-sm p-3 bg-white space-y-2.5">
                <Field label="Rujukan Kami" required>
                  <input
                    type="text"
                    value={rujukanKami}
                    onChange={(e) => setRujukanKami(e.target.value)}
                    placeholder="cth. KWK/LPBT/1"
                    className={`${inputCls} num font-semibold`}
                  />
                </Field>
                <Field label="Tarikh" required>
                  <input
                    type="date"
                    value={tarikh}
                    onChange={(e) => setTarikh(e.target.value)}
                    className={`${inputCls} num`}
                  />
                </Field>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-[#1D2433]">
            <span>Permohonan Mendapatkan Bekalan Peralatan Bagi Tahun</span>
            <input
              type="text"
              value={tajukTahun}
              onChange={(e) => setTajukTahun(e.target.value)}
              className="w-20 border border-[#CBD1DC] rounded px-2 py-1 num font-bold text-center"
            />
          </div>

          <p className="text-xs text-[#525B6E]">
            Berhubung dengan perkara di atas diharap tuan dapat meluluskan permohonan mendapatkan bekalan seperti berikut :-
          </p>

          {/* 7-column official item table (+ Unit column for Pesanan Sekolah Lampiran) */}
          <datalist id="skb-unit-list">
            {UNIT_SUGGESTIONS.map((u) => (
              <option key={u} value={u} />
            ))}
          </datalist>
          <div className="border border-[#1D2433] rounded-sm overflow-x-auto">
            <table className="w-full text-xs border-collapse min-w-[780px]">
              <thead className="bg-[#F6F7F9] text-[#1D2433]">
                <tr>
                  <th className="border border-[#CBD1DC] px-2 py-2 text-center w-10">Bil</th>
                  <th className="border border-[#CBD1DC] px-2 py-2 text-left">Perihal Barang</th>
                  <th className="border border-[#CBD1DC] px-2 py-2 text-center w-16">Kuantiti</th>
                  <th className="border border-[#CBD1DC] px-2 py-2 text-center w-20">Unit</th>
                  <th className="border border-[#CBD1DC] px-2 py-2 text-right w-28">Harga/Unit</th>
                  <th className="border border-[#CBD1DC] px-2 py-2 text-right w-28">Anggaran Harga</th>
                  <th className="border border-[#CBD1DC] px-2 py-2 text-center w-32">Tarikh Diperlukan</th>
                  <th className="border border-[#CBD1DC] px-2 py-2 text-left w-44">Catatan oleh / Guru Besar</th>
                  <th className="border border-[#CBD1DC] px-1 py-2 w-8"></th>
                </tr>
              </thead>
              <tbody>
                {items.map((it, idx) => (
                  <tr key={it.id}>
                    <td className="border border-[#CBD1DC] px-2 py-1.5 text-center num font-semibold">
                      {idx + 1}
                    </td>
                    <td className="border border-[#CBD1DC] p-1">
                      <input
                        type="text"
                        value={it.perihalBarang}
                        onChange={(e) => updateItem(it.id, 'perihalBarang', e.target.value)}
                        placeholder="Huraian barangan / peralatan"
                        className="w-full px-2 py-1 text-xs rounded border border-transparent hover:border-[#CBD1DC] focus:border-[#7A1426] focus:outline-none"
                      />
                    </td>
                    <td className="border border-[#CBD1DC] p-1">
                      <input
                        type="number"
                        min="0"
                        value={it.kuantiti}
                        onChange={(e) => updateItem(it.id, 'kuantiti', e.target.value)}
                        className="w-full px-1.5 py-1 text-xs text-center num font-semibold rounded border border-transparent hover:border-[#CBD1DC] focus:border-[#7A1426] focus:outline-none"
                      />
                    </td>
                    <td className="border border-[#CBD1DC] p-1">
                      <input
                        type="text"
                        list="skb-unit-list"
                        value={it.unit ?? 'UNIT'}
                        onChange={(e) => updateItem(it.id, 'unit', e.target.value)}
                        placeholder="UNIT"
                        className="w-full px-1.5 py-1 text-[11px] text-center uppercase font-medium rounded border border-transparent hover:border-[#CBD1DC] focus:border-[#7A1426] focus:outline-none"
                      />
                    </td>
                    <td className="border border-[#CBD1DC] p-1">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={it.hargaUnit}
                        onChange={(e) => updateItem(it.id, 'hargaUnit', e.target.value)}
                        className="w-full px-2 py-1 text-xs text-right num rounded border border-transparent hover:border-[#CBD1DC] focus:border-[#7A1426] focus:outline-none"
                      />
                    </td>
                    <td className="border border-[#CBD1DC] px-2 py-1.5 text-right num font-semibold text-[#1D2433]">
                      {(it.kuantiti * it.hargaUnit).toFixed(2)}
                    </td>
                    <td className="border border-[#CBD1DC] p-1">
                      <input
                        type="date"
                        value={it.tarikhDiperlukan || ''}
                        onChange={(e) => updateItem(it.id, 'tarikhDiperlukan', e.target.value)}
                        className="w-full px-1 py-1 text-[11px] num rounded border border-transparent hover:border-[#CBD1DC] focus:border-[#7A1426] focus:outline-none"
                      />
                    </td>
                    <td className="border border-[#CBD1DC] p-1">
                      <select
                        value={it.catatanPengurus || ''}
                        onChange={(e) => updateItem(it.id, 'catatanPengurus', e.target.value)}
                        className="w-full px-1.5 py-1 text-[11px] rounded border border-[#E2E5EB] bg-white focus:border-[#7A1426] focus:outline-none"
                      >
                        {CATATAN_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt || '-- Pilih Catatan --'}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="border border-[#CBD1DC] p-1 text-center">
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))}
                          className="text-[#B91C1C] p-1 cursor-pointer"
                          aria-label="Buang baris"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-[#F6F7F9] font-bold">
                <tr>
                  <td colSpan={5} className="border border-[#CBD1DC] px-3 py-2 text-center tracking-wide">
                    JUMLAH KESELURUHAN
                  </td>
                  <td className="border border-[#CBD1DC] px-2 py-2 text-right num text-[#7A1426]">
                    {jumlahKeseluruhan.toFixed(2)}
                  </td>
                  <td colSpan={3} className="border border-[#CBD1DC]"></td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setItems((prev) => [...prev, makeEmptyItem()])}
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Baris Item
            </Button>
            <div className={`text-[11px] ${formHasLampiranPS ? 'font-semibold text-[#7A1426]' : 'text-[#6E778A]'}`}>
              {formHasLampiranPS
                ? `${filledItemCount} item (>5) — Dipautkan secara automatik ke Pesanan Sekolah (Lampiran).`
                : `${filledItemCount} item diisi — Pesanan Sekolah (Lampiran) dipautkan automatik jika item melebihi 5.`}
            </div>
          </div>

          {/* Automatic Pesanan Sekolah (Lampiran) linking fields when >5 items */}
          {formHasLampiranPS && (
            <div className="border border-[#E2E5EB] rounded-md p-4 bg-[#FCF4F5] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[#7A1426]">
                    Pesanan Sekolah (Lampiran) — Dipautkan Automatik
                  </div>
                  <p className="text-[11px] text-[#525B6E]">
                    Pembekal dipautkan daripada Nama Syarikat Dipilih:{' '}
                    <span className="font-semibold text-[#1D2433] uppercase">
                      {getPembekalShortName(namaSyarikatDipilih)}
                    </span>
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="No. Pesanan (Pilihan)">
                  <input
                    type="text"
                    value={noPesanan}
                    onChange={(e) => setNoPesanan(e.target.value)}
                    placeholder="cth. PS 001/2026 (kosongkan jika belum dijana)"
                    className={`${inputCls} num bg-white`}
                  />
                </Field>
                <Field label="Tarikh Pesanan (Pilihan)">
                  <input
                    type="date"
                    value={tarikhPesanan}
                    onChange={(e) => setTarikhPesanan(e.target.value)}
                    className={`${inputCls} num bg-white`}
                  />
                </Field>
              </div>
            </div>
          )}

          {/* Peruntukan Dikenakan & Baki Peruntukan Semasa */}
          <div className="border border-[#E2E5EB] rounded-md p-4 space-y-4 bg-[#FAFAFC]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Pautkan Rekod Peruntukan (Pilihan)">
                <select
                  value={peruntukanId}
                  onChange={(e) => handleSelectPeruntukan(e.target.value)}
                  className={selectCls}
                >
                  <option value="">-- Masukkan Secara Manual --</option>
                  {yearPeruntukan.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.kodPeruntukan} — {p.jenis} (Baki: {formatRM(p.jumlahDiterima - (spentByPeruntukan.get(p.id) || 0))})
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="PERUNTUKAN DIKENAKAN" required>
                <input
                  type="text"
                  value={peruntukanDikenakan}
                  onChange={(e) => setPeruntukanDikenakan(e.target.value)}
                  placeholder="cth. BAHASA INGGERIS / LPBT"
                  className={`${inputCls} font-semibold uppercase`}
                />
              </Field>
            </div>

            <div>
              <div className="text-xs font-bold text-[#1D2433] mb-2">BAKI PERUNTUKAN SEMASA</div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold">RM</span>
                <input
                  type="number"
                  step="0.01"
                  value={bakiTerkiniInput}
                  onChange={(e) => setBakiTerkiniInput(e.target.value)}
                  className="w-28 rounded-md border border-[#CBD1DC] bg-white px-2.5 py-1.5 num font-bold text-right"
                />
                <span className="text-[#525B6E]">(Baki Terkini)</span>
                <span className="font-bold px-1">−</span>
                <span className="font-bold num">RM {jumlahKeseluruhan.toFixed(2)}</span>
                <span className="text-[#525B6E]">(perbelanjaan)</span>
                <span className="font-bold px-1">=</span>
                <span className={`font-bold num text-sm ${bakiSelepas < 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'}`}>
                  RM {bakiSelepas.toFixed(2)}
                </span>
              </div>
              {bakiSelepas < 0 && (
                <p className="mt-1.5 text-[11px] font-semibold text-[#B91C1C]">
                  Amaran: Jumlah perbelanjaan melebihi baki peruntukan semasa.
                </p>
              )}
            </div>
          </div>

          {/* Dual Signatory Block */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
            <div className="space-y-2.5 border border-[#E2E5EB] rounded-md p-4">
              <div className="font-bold text-[#1D2433]">Yang Benar (Pemohon)</div>
              <Field label="Nama Pemohon">
                <input type="text" value={namaPemohon} onChange={(e) => setNamaPemohon(e.target.value)} className={inputCls} />
              </Field>
              <Field label="Jawatan">
                <input type="text" value={jawatanPemohon} onChange={(e) => setJawatanPemohon(e.target.value)} className={inputCls} />
              </Field>
              <Field label="Tarikh">
                <input type="date" value={tarikhPemohon} onChange={(e) => setTarikhPemohon(e.target.value)} className={inputCls} />
              </Field>
            </div>
            <div className="space-y-2.5 border border-[#E2E5EB] rounded-md p-4">
              <div className="font-bold text-[#1D2433]">Permohonan di atas diluluskan / Tidak Diluluskan</div>
              <Field label="Nama Guru Besar">
                <input type="text" value={namaPelulus} onChange={(e) => setNamaPelulus(e.target.value)} className={inputCls} />
              </Field>
              <Field label="Jawatan">
                <input type="text" value={jawatanPelulus} onChange={(e) => setJawatanPelulus(e.target.value)} className={inputCls} />
              </Field>
            </div>
          </div>
        </div>
      </Modal>

      {/* Official Printable Nota Minta + Automatic Pesanan Sekolah (Lampiran) View Modal */}
      {viewing && (() => {
        const hasPS = hasLampiranPesananSekolah(viewing);
        const showNotaMinta = !hasPS || viewMode === 'semua' || viewMode === 'borang';
        const showLampiran = hasPS && (viewMode === 'semua' || viewMode === 'lampiran');
        const filledItems = viewing.items.filter((i) => i.perihalBarang.trim() !== '');
        return (
          <Modal
            open={true}
            onClose={() => setViewing(null)}
            title={
              viewMode === 'lampiran' && hasPS
                ? `Pesanan Sekolah (Lampiran) — ${viewing.rujukanKami}`
                : `Borang Nota Minta — ${viewing.rujukanKami}`
            }
            size="print"
            footer={
              <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                <div className="flex items-center gap-2">
                  {canApprove && viewing.status === 'DIHANTAR' && (
                    <>
                      <Button
                        variant="success"
                        size="sm"
                        onClick={() => {
                          onApproveNotaMinta(viewing.id, true);
                          setViewing(null);
                        }}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Diluluskan & Rekod Lejar
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => {
                          onApproveNotaMinta(viewing.id, false);
                          setViewing(null);
                        }}
                      >
                        <XCircle className="w-3.5 h-3.5" /> Tidak Diluluskan
                      </Button>
                    </>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {hasPS && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => exportPesananSekolahPDF(viewing, db.schoolProfile)}
                    >
                      <FileDown className="w-3.5 h-3.5" /> PDF Lampiran PS
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => exportNotaMintaPDF(viewing, db.schoolProfile, logoDataUrl)}
                  >
                    <FileDown className="w-3.5 h-3.5" /> {hasPS ? 'PDF (2 Halaman)' : 'PDF'}
                  </Button>
                  <Button size="sm" onClick={() => window.print()}>
                    <Printer className="w-3.5 h-3.5" /> Cetak Borang
                  </Button>
                </div>
              </div>
            }
          >
            {/* Segmented view tabs when Pesanan Sekolah (Lampiran) is automatically linked */}
            {hasPS && (
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-3 border-b border-[#E2E5EB] no-print">
                <div className="inline-flex items-center gap-1 p-1 bg-[#EAECEF] rounded-lg">
                  {([
                    { id: 'semua', label: 'Semua (2 Halaman)' },
                    { id: 'borang', label: 'Borang Nota Minta' },
                    { id: 'lampiran', label: 'Pesanan Sekolah (Lampiran)' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setViewMode(opt.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        viewMode === opt.id
                          ? 'bg-white text-[#7A1426] shadow-sm'
                          : 'text-[#525B6E] hover:text-[#1D2433]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="text-[11px] font-semibold text-[#7A1426]">
                  {filledItems.length} item (&gt;5) · Dipautkan automatik
                </div>
              </div>
            )}

            {/* Page 1: Borang Nota Minta */}
            {showNotaMinta && (
              <div className="print-avoid-break text-[#000000] space-y-4">
                {/* School logo mini strip + Nama Syarikat Dipilih */}
                <div className="flex items-center justify-between gap-4 border-b border-[#CBD1DC] pb-3">
                  <div className="flex items-center gap-3">
                    <SchoolLogo logoDataUrl={logoDataUrl} size="md" variant="light" />
                    <div>
                      <div className="text-xs font-bold text-[#7A1426]">{db.schoolProfile.nama}</div>
                      <div className="text-[11px] text-[#525B6E]">{db.schoolProfile.alamat} · Tel: {db.schoolProfile.telefon}</div>
                    </div>
                  </div>
                  <div className="text-[11px] font-bold italic text-[#1D2433]">
                    UNTUK KEGUNAAN PEJABAT
                  </div>
                </div>

                <div className="text-xs flex flex-wrap gap-2">
                  <span className="font-semibold">NAMA SYARIKAT DIPILIH :</span>
                  <span className="font-bold underline underline-offset-4 uppercase">
                    {viewing.namaSyarikatDipilih || '-'}
                  </span>
                </div>

                <div className="grid grid-cols-12 gap-4 items-start">
                  <div className="col-span-7 space-y-3">
                    <h2 className="text-2xl font-extrabold tracking-wide text-center sm:text-left">
                      NOTA MINTA
                    </h2>
                    <div className="text-xs grid grid-cols-[88px_1fr] gap-y-2">
                      <span className="font-semibold">KEPADA</span>
                      <span className="font-bold underline underline-offset-4 uppercase">{viewing.kepada}</span>
                      <span className="font-semibold">DARIPADA</span>
                      <span className="font-bold underline underline-offset-4 uppercase">{viewing.daripada}</span>
                    </div>
                  </div>
                  <div className="col-span-5">
                    <table className="w-full text-xs border border-[#000000] border-collapse">
                      <tbody>
                        <tr>
                          <td className="border border-[#000000] px-2.5 py-1.5 font-medium w-28">Rujukan kami</td>
                          <td className="border border-[#000000] px-2.5 py-1.5 num font-bold text-center">{viewing.rujukanKami}</td>
                        </tr>
                        <tr>
                          <td className="border border-[#000000] px-2.5 py-1.5 font-medium">Tarikh</td>
                          <td className="border border-[#000000] px-2.5 py-1.5 num font-bold text-center">{formatTarikhRingkas(viewing.tarikh)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="text-xs font-semibold pt-1">
                  Permohonan Mendapatkan Bekalan Peralatan Bagi Tahun <span className="num font-bold underline px-2">{viewing.tajukTahun}</span>
                </div>

                <p className="text-xs">
                  Berhubung dengan perkara di atas diharap tuan dapat meluluskan permohonan mendapatkan bekalan seperti berikut :-
                </p>

                {/* Exact 7-Column Printed Table */}
                <table className="w-full text-xs border border-[#000000] border-collapse">
                  <thead className="bg-[#F6F7F9]">
                    <tr>
                      <th className="border border-[#000000] px-2 py-2 text-center w-9">Bil</th>
                      <th className="border border-[#000000] px-2 py-2 text-left">Perihal Barang</th>
                      <th className="border border-[#000000] px-2 py-2 text-center w-16">Kuantiti</th>
                      <th className="border border-[#000000] px-2 py-2 text-right w-24">Harga/Unit</th>
                      <th className="border border-[#000000] px-2 py-2 text-right w-24">Anggaran Harga</th>
                      <th className="border border-[#000000] px-2 py-2 text-center w-24">Tarikh Diperlukan</th>
                      <th className="border border-[#000000] px-2 py-2 text-left w-36">Catatan oleh / Pengetua / Guru Besar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {viewing.items.map((it, idx) => (
                      <tr key={it.id}>
                        <td className="border border-[#000000] px-2 py-1.5 text-center num">{idx + 1}</td>
                        <td className="border border-[#000000] px-2 py-1.5 uppercase">{it.perihalBarang}</td>
                        <td className="border border-[#000000] px-2 py-1.5 text-center num font-bold">{it.kuantiti}</td>
                        <td className="border border-[#000000] px-2 py-1.5 text-right num">{it.hargaUnit.toFixed(2)}</td>
                        <td className="border border-[#000000] px-2 py-1.5 text-right num">{it.anggaranHarga.toFixed(2)}</td>
                        <td className="border border-[#000000] px-2 py-1.5 text-center num">
                          {it.tarikhDiperlukan ? formatTarikhRingkas(it.tarikhDiperlukan) : ''}
                        </td>
                        <td className="border border-[#000000] px-2 py-1.5 text-[10px] font-semibold">
                          {it.catatanPengurus || ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="font-bold">
                    <tr>
                      <td colSpan={4} className="border border-[#000000] px-3 py-2 text-center">
                        JUMLAH KESELURUHAN
                      </td>
                      <td className="border border-[#000000] px-2 py-2 text-right num">
                        {viewing.jumlahKeseluruhan.toFixed(2)}
                      </td>
                      <td colSpan={2} className="border border-[#000000]"></td>
                    </tr>
                  </tfoot>
                </table>

                {/* Peruntukan Dikenakan & Baki Peruntukan Semasa */}
                <div className="space-y-2.5 text-xs pt-2">
                  <div>
                    <span className="font-bold">PERUNTUKAN DIKENAKAN : </span>
                    <span className="uppercase">{viewing.peruntukanDikenakan}</span>
                  </div>
                  <div>
                    <div className="font-bold mb-1">BAKI PERUNTUKAN SEMASA</div>
                    <div className="flex flex-wrap items-center gap-2 num">
                      <span>RM</span>
                      <span className="font-bold">{viewing.bakiTerkini.toFixed(2)}</span>
                      <span className="font-sans">(Baki Terkini)</span>
                      <span>−</span>
                      <span>RM</span>
                      <span className="font-bold">{viewing.jumlahKeseluruhan.toFixed(2)}</span>
                      <span className="font-sans">(perbelanjaan)</span>
                      <span>=</span>
                      <span>RM</span>
                      <span className={`font-bold ${viewing.bakiSelepas < 0 ? 'text-[#B91C1C]' : ''}`}>
                        {viewing.bakiSelepas.toFixed(2)}
                      </span>
                    </div>
                  </div>
                  {hasPS && (
                    <p className="text-[11px] italic font-semibold text-[#7A1426] pt-1">
                      * Bilangan item melebihi 5 — Sila rujuk Halaman 2 (PESANAN SEKOLAH - LAMPIRAN).
                    </p>
                  )}
                  <p className="font-semibold pt-2">Sekian dan terima kasih.</p>
                </div>

                {/* Dual Signatures matching screenshot */}
                <div className="grid grid-cols-2 gap-8 pt-6 text-xs">
                  <div>
                    <div className="font-bold">Yang Benar</div>
                    <div className="h-14 border-b border-[#000000] w-56 mt-2" />
                    <div className="font-bold mt-1.5 uppercase">({viewing.namaPemohon})</div>
                    <div className="uppercase">{viewing.jawatanPemohon}</div>
                    <div className="num">TARIKH : {formatTarikhRingkas(viewing.tarikhPemohon)}</div>
                  </div>
                  <div>
                    <div className="font-bold">
                      Permohonan di atas{' '}
                      {viewing.status === 'DILULUSKAN'
                        ? 'diluluskan'
                        : viewing.status === 'TIDAK_DILULUSKAN'
                          ? 'Tidak Diluluskan'
                          : 'diluluskan / Tidak Diluluskan'}
                    </div>
                    <div className="h-14 border-b border-[#000000] w-56 mt-2" />
                    <div className="font-bold mt-1.5 uppercase">({viewing.namaPelulus})</div>
                    <div className="font-bold uppercase">{viewing.jawatanPelulus}</div>
                    <div className="num">
                      TARIKH : {viewing.tarikhPelulus ? formatTarikhRingkas(viewing.tarikhPelulus) : ''}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Page 2: PESANAN SEKOLAH (LAMPIRAN) — auto-linked when items > 5 */}
            {showLampiran && (
              <div
                className={`text-[#000000] space-y-5 print-avoid-break ${
                  viewMode === 'semua'
                    ? 'print-page-break mt-10 pt-8 border-t-2 border-dashed border-[#CBD1DC]'
                    : ''
                }`}
              >
                <div className="text-base font-extrabold tracking-wide uppercase">
                  PESANAN SEKOLAH (LAMPIRAN)
                </div>

                {/* Header metadata rows matching exact screenshot */}
                <div className="text-xs space-y-1.5">
                  <div className="grid grid-cols-[120px_1fr] items-center">
                    <span className="font-medium uppercase">TARIKH</span>
                    <span className="num">
                      {viewing.tarikhPesanan ? formatTarikhRingkas(viewing.tarikhPesanan) : ''}
                    </span>
                  </div>
                  <div className="grid grid-cols-[120px_1fr] items-center">
                    <span className="font-medium uppercase">NO PESANAN</span>
                    <span className="num">{viewing.noPesanan || ''}</span>
                  </div>
                  <div className="grid grid-cols-[120px_1fr] sm:grid-cols-[54%_1fr] items-center pt-0.5">
                    <span className="font-medium uppercase">PEMBEKAL</span>
                    <span className="font-extrabold uppercase tracking-wide">
                      {getPembekalShortName(viewing.namaSyarikatDipilih)}
                    </span>
                  </div>
                </div>

                {/* Exact Pesanan Sekolah (Lampiran) Table */}
                <table className="w-full text-xs border border-[#000000] border-collapse">
                  <thead>
                    <tr>
                      <th
                        rowSpan={2}
                        className="border border-[#000000] px-2 py-2 text-center font-bold w-10"
                      >
                        BIL
                      </th>
                      <th
                        rowSpan={2}
                        className="border border-[#000000] px-2 py-2 text-center font-bold"
                      >
                        PERIHAL
                      </th>
                      <th
                        rowSpan={2}
                        colSpan={2}
                        className="border border-[#000000] px-2 py-2 text-center font-bold w-28"
                      >
                        KUANTITI
                      </th>
                      <th
                        className="border border-[#000000] px-2 py-1.5 text-center font-bold w-32 leading-tight"
                      >
                        HARGA SEUNIT<br />DAN DISKAUN
                      </th>
                      <th
                        rowSpan={2}
                        className="border border-[#000000] px-2 py-2 text-center font-bold w-28 leading-tight"
                      >
                        HARGA BERSIH
                      </th>
                    </tr>
                    <tr>
                      <th className="border border-[#000000] px-2 py-1 text-center font-bold">
                        RM
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filledItems.map((it, idx) => (
                      <tr key={it.id}>
                        <td className="border border-[#000000] px-2 py-1.5 text-center num">
                          {idx + 1}
                        </td>
                        <td className="border border-[#000000] px-2.5 py-1.5 uppercase">
                          {it.perihalBarang}
                        </td>
                        <td className="border border-[#000000] px-2 py-1.5 text-center num w-12">
                          {it.kuantiti}
                        </td>
                        <td className="border border-[#000000] px-2 py-1.5 text-center uppercase w-16">
                          {(it.unit || 'UNIT').toUpperCase()}
                        </td>
                        <td className="border border-[#000000] px-2.5 py-1.5 text-right num">
                          {it.hargaUnit.toFixed(2)}
                        </td>
                        <td className="border border-[#000000] px-2.5 py-1.5 text-right num">
                          {it.anggaranHarga.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="font-bold">
                      <td
                        colSpan={5}
                        className="border border-[#000000] px-3 py-2 text-center tracking-wide"
                      >
                        JUMLAH KESELURUHAN
                      </td>
                      <td className="border border-[#000000] px-2.5 py-2 text-right num font-extrabold">
                        {viewing.jumlahKeseluruhan.toFixed(2)}
                      </td>
                    </tr>
                  </tfoot>
                </table>

                {/* DISAHKAN OLEH Signature Block matching exact screenshot */}
                <div className="pt-2 text-xs space-y-0.5">
                  <div className="font-bold uppercase">DISAHKAN OLEH</div>
                  <div className="h-16 border-b border-[#000000] w-64" />
                  <div className="font-extrabold uppercase pt-1.5">
                    ({viewing.namaPelulus})
                  </div>
                  <div className="font-extrabold uppercase">{viewing.jawatanPelulus}</div>
                  <div className="font-extrabold uppercase">
                    {getShortSchoolName(db.schoolProfile.nama)}
                  </div>
                  <div className="text-[10px] text-[#6E778A] pt-3 num">
                    Rujukan Nota Minta: {viewing.rujukanKami}
                  </div>
                </div>
              </div>
            )}
          </Modal>
        );
      })()}
    </div>
  );
}
