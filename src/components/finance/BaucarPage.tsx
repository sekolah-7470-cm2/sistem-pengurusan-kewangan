import React, { useMemo, useState } from 'react';
import {
  Plus,
  Printer,
  FileDown,
  Eye,
  Upload,
  Trash2,
  Download,
  Send,
  CheckCircle2,
  XCircle,
  Pencil,
} from 'lucide-react';
import {
  BaucarBayaran,
  BaucarItem,
  FileAttachmentMeta,
  PaymentMethod,
  PortalDatabase,
  UnitType,
  UserAccount,
  VoucherStatus,
} from '../../types/finance';
import { KOD_AKAUN_LIST, PANITIA_LIST, PERMISSIONS } from '../../utils/constants';
import {
  formatFileSize,
  formatRM,
  formatTarikh,
  formatTarikhRingkas,
  genId,
  genSequentialNumber,
  getUnitLabel,
  numberToMalayWords,
  todayISO,
  VOUCHER_STATUS_META,
} from '../../utils/format';
import { getFileBlob, saveFileBlob } from '../../services/storage';
import { exportBaucarPDF } from '../../services/exports';
import {
  Button,
  EmptyState,
  Field,
  inputCls,
  Modal,
  OfficialPrintHeader,
  PageHeader,
  Panel,
  selectCls,
  StatusText,
} from '../ui/Primitives';

export function BaucarPage({
  db,
  user,
  fiscalYear,
  logoDataUrl,
  onSave,
  onAction,
  onToast,
}: {
  db: PortalDatabase;
  user: UserAccount;
  fiscalYear: number;
  logoDataUrl: string | null;
  onSave: (baucar: BaucarBayaran, isNew: boolean) => void;
  onAction: (
    baucarId: string,
    action: 'HANTAR' | 'SEMAK' | 'LULUS' | 'TOLAK',
    note?: string
  ) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}) {
  const canCreate = PERMISSIONS.canManageFinance(user.role);
  const canReview = PERMISSIONS.canReviewVoucher(user.role);
  const canApprove = PERMISSIONS.canApproveVoucher(user.role);

  const [statusFilter, setStatusFilter] = useState<'ALL' | VoucherStatus>('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BaucarBayaran | null>(null);
  const [viewing, setViewing] = useState<BaucarBayaran | null>(null);
  const [rejectTarget, setRejectTarget] = useState<BaucarBayaran | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Form state
  const [tarikh, setTarikh] = useState(todayISO());
  const [namaPenerima, setNamaPenerima] = useState('');
  const [noKpDaftar, setNoKpDaftar] = useState('');
  const [tujuan, setTujuan] = useState('');
  const [kodAkaun, setKodAkaun] = useState<string>(KOD_AKAUN_LIST[0].kod);
  const [peruntukanId, setPeruntukanId] = useState('');
  const [kaedahPembayaran, setKaedahPembayaran] = useState<PaymentMethod>(PaymentMethod.EFT);
  const [namaBank, setNamaBank] = useState('');
  const [noAkaunBank, setNoAkaunBank] = useState('');
  const [unitType, setUnitType] = useState<UnitType>(UnitType.PENTADBIRAN);
  const [panitiaId, setPanitiaId] = useState<string>(PANITIA_LIST[0].id);
  const [items, setItems] = useState<BaucarItem[]>([
    { id: genId('item'), butiran: '', kuantiti: 1, hargaSeunit: 0, jumlah: 0 },
  ]);
  const [lampiran, setLampiran] = useState<FileAttachmentMeta[]>([]);

  const yearPeruntukan = useMemo(
    () => db.peruntukan.filter((p) => p.tahun === fiscalYear),
    [db.peruntukan, fiscalYear]
  );

  const rows = useMemo(
    () =>
      db.baucar
        .filter((v) => v.tahun === fiscalYear)
        .filter((v) => statusFilter === 'ALL' || v.status === statusFilter)
        .sort((a, b) => b.tarikh.localeCompare(a.tarikh) || b.noBaucar.localeCompare(a.noBaucar)),
    [db.baucar, fiscalYear, statusFilter]
  );

  const totalItems = items.reduce((s, i) => s + i.kuantiti * i.hargaSeunit, 0);

  const openAdd = () => {
    setEditing(null);
    setTarikh(todayISO());
    setNamaPenerima('');
    setNoKpDaftar('');
    setTujuan('');
    setKodAkaun(KOD_AKAUN_LIST[0].kod);
    setPeruntukanId('');
    setKaedahPembayaran(PaymentMethod.EFT);
    setNamaBank('');
    setNoAkaunBank('');
    setUnitType(UnitType.PENTADBIRAN);
    setPanitiaId(PANITIA_LIST[0].id);
    setItems([{ id: genId('item'), butiran: '', kuantiti: 1, hargaSeunit: 0, jumlah: 0 }]);
    setLampiran([]);
    setFormOpen(true);
  };

  const openEdit = (v: BaucarBayaran) => {
    setEditing(v);
    setTarikh(v.tarikh);
    setNamaPenerima(v.namaPenerima);
    setNoKpDaftar(v.noKpDaftar);
    setTujuan(v.tujuan);
    setKodAkaun(v.kodAkaun);
    setPeruntukanId(v.peruntukanId || '');
    setKaedahPembayaran(v.kaedahPembayaran);
    setNamaBank(v.namaBank || '');
    setNoAkaunBank(v.noAkaunBank || '');
    setUnitType(v.unitType);
    setPanitiaId(v.panitiaId || PANITIA_LIST[0].id);
    setItems(v.items);
    setLampiran(v.lampiran);
    setFormOpen(true);
  };

  const updateItem = (id: string, field: keyof BaucarItem, value: string) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const next = { ...it };
        if (field === 'butiran') next.butiran = value;
        if (field === 'kuantiti') next.kuantiti = Math.max(0, Number(value) || 0);
        if (field === 'hargaSeunit') next.hargaSeunit = Math.max(0, Number(value) || 0);
        next.jumlah = Number((next.kuantiti * next.hargaSeunit).toFixed(2));
        return next;
      })
    );
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      onToast('error', 'Saiz fail melebihi had 10 MB.');
      return;
    }
    const id = genId('file');
    await saveFileBlob(id, file);
    setLampiran((prev) => [
      ...prev,
      {
        id,
        name: file.name,
        size: file.size,
        mimeType: file.type || 'application/octet-stream',
        uploadedAt: new Date().toISOString(),
        uploadedBy: user.name,
      },
    ]);
    e.target.value = '';
  };

  const downloadAttachment = async (meta: FileAttachmentMeta) => {
    const blob = await getFileBlob(meta.id);
    if (!blob) {
      onToast('error', 'Fail tidak ditemui.');
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = meta.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const saveVoucher = (status: VoucherStatus) => {
    const validItems = items.filter((i) => i.butiran.trim() && i.kuantiti > 0 && i.hargaSeunit > 0);
    if (!namaPenerima.trim() || !tujuan.trim() || validItems.length === 0) {
      onToast('error', 'Sila lengkapkan Nama Penerima, Tujuan dan sekurang-kurangnya satu butiran perbelanjaan.');
      return;
    }
    const now = new Date().toISOString();
    const total = validItems.reduce((s, i) => s + i.kuantiti * i.hargaSeunit, 0);
    const existingNums = db.baucar.map((b) => b.noBaucar);
    const record: BaucarBayaran = {
      id: editing ? editing.id : genId('bcr'),
      tahun: fiscalYear,
      noBaucar: editing ? editing.noBaucar : genSequentialNumber('BB', fiscalYear, existingNums),
      tarikh,
      namaPenerima: namaPenerima.trim(),
      noKpDaftar: noKpDaftar.trim(),
      tujuan: tujuan.trim(),
      items: validItems.map((i) => ({ ...i, jumlah: Number((i.kuantiti * i.hargaSeunit).toFixed(2)) })),
      kodAkaun,
      peruntukanId: peruntukanId || undefined,
      jumlah: Number(total.toFixed(2)),
      kaedahPembayaran,
      namaBank: namaBank.trim() || undefined,
      noAkaunBank: noAkaunBank.trim() || undefined,
      unitType,
      panitiaId: unitType === UnitType.PANITIA ? panitiaId : undefined,
      lampiran,
      status,
      disediakanOleh: editing ? editing.disediakanOleh : user.name,
      disediakanOlehId: editing ? editing.disediakanOlehId : user.id,
      disediakanPada: editing ? editing.disediakanPada : now,
      postedToCashbook: editing?.postedToCashbook || false,
      updatedAt: now,
      isDemo: editing?.isDemo,
    };
    onSave(record, !editing);
    setFormOpen(false);
  };

  const statusTone = (s: VoucherStatus) =>
    s === VoucherStatus.DILULUSKAN
      ? 'green'
      : s === VoucherStatus.DITOLAK
        ? 'red'
        : s === VoucherStatus.DISEMAK
          ? 'blue'
          : s === VoucherStatus.MENUNGGU_SEMAKAN
            ? 'amber'
            : 'neutral';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Baucar Bayaran"
        description={`Penyediaan, semakan, kelulusan rasmi Guru Besar dan cetakan baucar bayaran tahun ${fiscalYear}.`}
        actions={
          canCreate ? (
            <Button onClick={openAdd}>
              <Plus className="w-4 h-4" />
              Sedia Baucar Baharu
            </Button>
          ) : undefined
        }
      />

      {/* Interactive Status Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EAECEF] rounded-lg w-fit no-print">
        {(
          [
            ['ALL', 'Semua'],
            [VoucherStatus.DRAF, 'Draf'],
            [VoucherStatus.MENUNGGU_SEMAKAN, 'Menunggu Semakan'],
            [VoucherStatus.DISEMAK, 'Disemak'],
            [VoucherStatus.DILULUSKAN, 'Diluluskan'],
            [VoucherStatus.DITOLAK, 'Ditolak'],
          ] as Array<['ALL' | VoucherStatus, string]>
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => setStatusFilter(val)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              statusFilter === val
                ? 'bg-white text-[#1D2433] shadow-sm'
                : 'text-[#525B6E] hover:text-[#1D2433]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <Panel className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState
            title="Tiada baucar bayaran ditemui"
            description="Sediakan baucar bayaran baharu untuk melalui aliran kerja draf, semakan dan kelulusan."
            action={canCreate ? <Button onClick={openAdd}>Sedia Baucar Baharu</Button> : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F9FAFB] border-b border-[#E2E5EB] text-left text-xs font-semibold text-[#525B6E]">
                  <th className="px-4 py-3">No. Baucar</th>
                  <th className="px-4 py-3">Tarikh</th>
                  <th className="px-4 py-3">Penerima & Tujuan</th>
                  <th className="px-4 py-3">Kod Akaun</th>
                  <th className="px-4 py-3 text-right">Jumlah</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3F6]">
                {rows.map((v) => {
                  const canEdit = canCreate && (v.status === VoucherStatus.DRAF || v.status === VoucherStatus.DITOLAK);
                  return (
                    <tr key={v.id} className="hover:bg-[#F9FAFB]">
                      <td className="px-4 py-3 num text-xs font-semibold text-[#7A1426] whitespace-nowrap">
                        {v.noBaucar}
                        {v.isDemo && <span className="block font-sans text-[10px] text-[#6E778A]">Data Demo</span>}
                      </td>
                      <td className="px-4 py-3 num text-xs text-[#525B6E] whitespace-nowrap">
                        {formatTarikhRingkas(v.tarikh)}
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        <div className="text-xs font-semibold text-[#1D2433] truncate">{v.namaPenerima}</div>
                        <div className="text-[11px] text-[#525B6E] truncate">{v.tujuan}</div>
                      </td>
                      <td className="px-4 py-3 num text-xs text-[#525B6E] whitespace-nowrap">
                        {v.kodAkaun}
                      </td>
                      <td className="px-4 py-3 num text-xs font-semibold text-right text-[#1D2433] whitespace-nowrap">
                        {formatRM(v.jumlah)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusText label={VOUCHER_STATUS_META[v.status].label} tone={statusTone(v.status)} />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewing(v)}
                            className="p-1.5 text-[#525B6E] hover:text-[#1D2433] hover:bg-[#F1F3F6] rounded cursor-pointer"
                            title="Lihat & Cetak Baucar"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEdit(v)}
                              className="p-1.5 text-[#525B6E] hover:text-[#1D2433] hover:bg-[#F1F3F6] rounded cursor-pointer"
                              title="Edit Draf"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => exportBaucarPDF(v, db.schoolProfile, logoDataUrl)}
                            className="p-1.5 text-[#525B6E] hover:text-[#7A1426] hover:bg-[#FCF4F5] rounded cursor-pointer"
                            title="Muat Turun PDF"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                          </button>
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

      {/* Voucher Create/Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Kemaskini Baucar ${editing.noBaucar}` : 'Sedia Baucar Bayaran Baharu'}
        subtitle="Nombor baucar dijana secara automatik mengikut turutan tahunan."
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>Batal</Button>
            <Button variant="secondary" onClick={() => saveVoucher(VoucherStatus.DRAF)}>
              Simpan Draf
            </Button>
            <Button onClick={() => saveVoucher(VoucherStatus.MENUNGGU_SEMAKAN)}>
              <Send className="w-3.5 h-3.5" />
              Hantar untuk Semakan
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Tarikh Baucar" required>
              <input type="date" value={tarikh} onChange={(e) => setTarikh(e.target.value)} className={inputCls} />
            </Field>
            <Field label="Nama Penerima / Syarikat" required>
              <input type="text" value={namaPenerima} onChange={(e) => setNamaPenerima(e.target.value)} className={inputCls} />
            </Field>
            <Field label="No. KP / No. Pendaftaran (SSM)">
              <input type="text" value={noKpDaftar} onChange={(e) => setNoKpDaftar(e.target.value)} className={`${inputCls} num`} />
            </Field>
          </div>

          <Field label="Tujuan Bayaran" required>
            <input type="text" value={tujuan} onChange={(e) => setTujuan(e.target.value)} className={inputCls} />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Kod Akaun" required>
              <select value={kodAkaun} onChange={(e) => setKodAkaun(e.target.value)} className={selectCls}>
                {KOD_AKAUN_LIST.map((k) => (
                  <option key={k.kod} value={k.kod}>{k.kod} — {k.nama}</option>
                ))}
              </select>
            </Field>
            <Field label="Pautan Peruntukan">
              <select value={peruntukanId} onChange={(e) => setPeruntukanId(e.target.value)} className={selectCls}>
                <option value="">-- Pilihan --</option>
                {yearPeruntukan.map((p) => (
                  <option key={p.id} value={p.id}>{p.kodPeruntukan} — {p.jenis}</option>
                ))}
              </select>
            </Field>
            <Field label="Unit / Panitia">
              <select value={unitType} onChange={(e) => setUnitType(e.target.value as UnitType)} className={selectCls}>
                <option value={UnitType.PENTADBIRAN}>Pentadbiran Am</option>
                <option value={UnitType.PANITIA}>Panitia</option>
                <option value={UnitType.PSS}>PSS (GPM)</option>
                <option value={UnitType.PRASEKOLAH}>Prasekolah</option>
                <option value={UnitType.PPKI}>PPKI</option>
                <option value={UnitType.HEM}>HEM</option>
                <option value={UnitType.KOKURIKULUM}>Kokurikulum</option>
              </select>
            </Field>
          </div>

          {unitType === UnitType.PANITIA && (
            <Field label="Pilih Panitia">
              <select value={panitiaId} onChange={(e) => setPanitiaId(e.target.value)} className={selectCls}>
                {PANITIA_LIST.map((p) => (
                  <option key={p.id} value={p.id}>{p.nama}</option>
                ))}
              </select>
            </Field>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Kaedah Pembayaran">
              <select
                value={kaedahPembayaran}
                onChange={(e) => setKaedahPembayaran(e.target.value as PaymentMethod)}
                className={selectCls}
              >
                {Object.values(PaymentMethod).map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </Field>
            <Field label="Nama Bank (Jika EFT)">
              <input type="text" value={namaBank} onChange={(e) => setNamaBank(e.target.value)} className={inputCls} />
            </Field>
            <Field label="No. Akaun Bank">
              <input type="text" value={noAkaunBank} onChange={(e) => setNoAkaunBank(e.target.value)} className={`${inputCls} num`} />
            </Field>
          </div>

          {/* Line Items */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#1D2433]">Butiran Perbelanjaan *</span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setItems((prev) => [
                    ...prev,
                    { id: genId('item'), butiran: '', kuantiti: 1, hargaSeunit: 0, jumlah: 0 },
                  ])
                }
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Baris
              </Button>
            </div>
            <div className="border border-[#E2E5EB] rounded-md overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-[#F9FAFB] border-b border-[#E2E5EB]">
                  <tr>
                    <th className="px-3 py-2 text-left">Butiran</th>
                    <th className="px-3 py-2 text-right w-24">Kuantiti</th>
                    <th className="px-3 py-2 text-right w-32">Harga Seunit (RM)</th>
                    <th className="px-3 py-2 text-right w-32">Jumlah (RM)</th>
                    <th className="px-2 py-2 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3F6]">
                  {items.map((it) => (
                    <tr key={it.id}>
                      <td className="p-2">
                        <input
                          type="text"
                          value={it.butiran}
                          onChange={(e) => updateItem(it.id, 'butiran', e.target.value)}
                          placeholder="Huraian item / perkhidmatan"
                          className={inputCls}
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          min="1"
                          value={it.kuantiti}
                          onChange={(e) => updateItem(it.id, 'kuantiti', e.target.value)}
                          className={`${inputCls} text-right num`}
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={it.hargaSeunit}
                          onChange={(e) => updateItem(it.id, 'hargaSeunit', e.target.value)}
                          className={`${inputCls} text-right num`}
                        />
                      </td>
                      <td className="px-3 py-2 text-right num font-semibold">
                        {formatRM(it.kuantiti * it.hargaSeunit)}
                      </td>
                      <td className="p-2 text-center">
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
                <tfoot className="bg-[#F9FAFB] border-t border-[#E2E5EB]">
                  <tr>
                    <td colSpan={3} className="px-3 py-2.5 text-right font-bold">
                      JUMLAH KESELURUHAN:
                    </td>
                    <td className="px-3 py-2.5 text-right num font-bold text-[#7A1426]">
                      {formatRM(totalItems)}
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Attachments */}
          <Field label="Lampiran Invois & Resit">
            <div className="space-y-2">
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-dashed border-[#CBD1DC] bg-[#F9FAFB] hover:bg-[#F1F3F6] text-xs font-medium cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#7A1426]" />
                Muat Naik Invois / Sebut Harga / Resit
                <input type="file" onChange={handleUpload} className="hidden" />
              </label>
              {lampiran.length > 0 && (
                <div className="divide-y divide-[#F1F3F6] border border-[#E2E5EB] rounded-md">
                  {lampiran.map((f) => (
                    <div key={f.id} className="px-3 py-2 flex items-center justify-between text-xs">
                      <span className="truncate">{f.name} · {formatFileSize(f.size)}</span>
                      <button
                        type="button"
                        onClick={() => setLampiran((prev) => prev.filter((x) => x.id !== f.id))}
                        className="text-[#B91C1C] hover:underline ml-2 cursor-pointer"
                      >
                        Buang
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Field>
        </div>
      </Modal>

      {/* Official Printable Voucher View Modal */}
      {viewing && (
        <Modal
          open={true}
          onClose={() => setViewing(null)}
          title={`Baucar Bayaran ${viewing.noBaucar}`}
          subtitle={VOUCHER_STATUS_META[viewing.status].label}
          size="print"
          footer={
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              <div className="flex flex-wrap items-center gap-2">
                {canCreate && viewing.status === VoucherStatus.DRAF && (
                  <Button
                    size="sm"
                    onClick={() => {
                      onAction(viewing.id, 'HANTAR');
                      setViewing(null);
                    }}
                  >
                    <Send className="w-3.5 h-3.5" /> Hantar Semakan
                  </Button>
                )}
                {canReview && viewing.status === VoucherStatus.MENUNGGU_SEMAKAN && (
                  <>
                    <Button
                      variant="success"
                      size="sm"
                      onClick={() => {
                        onAction(viewing.id, 'SEMAK', 'Dokumen dan butiran disemak lengkap.');
                        setViewing(null);
                      }}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Sahkan Semakan
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        setRejectTarget(viewing);
                        setRejectReason('');
                      }}
                    >
                      <XCircle className="w-3.5 h-3.5" /> Tolak
                    </Button>
                  </>
                )}
                {canApprove && viewing.status === VoucherStatus.DISEMAK && (
                  <>
                    <Button
                      variant="success"
                      size="sm"
                      onClick={() => {
                        onAction(viewing.id, 'LULUS', 'Diluluskan mengikut peruntukan semasa.');
                        setViewing(null);
                      }}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Luluskan & Rekod Buku Tunai
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        setRejectTarget(viewing);
                        setRejectReason('');
                      }}
                    >
                      <XCircle className="w-3.5 h-3.5" /> Tolak
                    </Button>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => exportBaucarPDF(viewing, db.schoolProfile, logoDataUrl)}
                >
                  <FileDown className="w-3.5 h-3.5" /> PDF
                </Button>
                <Button size="sm" onClick={() => window.print()}>
                  <Printer className="w-3.5 h-3.5" /> Cetak Rasmi
                </Button>
              </div>
            </div>
          }
        >
          <div className="print-avoid-break">
            <OfficialPrintHeader
              profile={db.schoolProfile}
              logoDataUrl={logoDataUrl}
              documentTitle="Baucar Bayaran Rasmi"
              referenceText={`No. Baucar: ${viewing.noBaucar} · Tarikh: ${formatTarikh(viewing.tarikh)}`}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 text-xs mb-5">
              <div>
                <span className="text-[#6E778A] block">Dibayar Kepada:</span>
                <span className="font-semibold text-[#1D2433]">{viewing.namaPenerima}</span>
              </div>
              <div>
                <span className="text-[#6E778A] block">No. KP / No. Pendaftaran:</span>
                <span className="num font-medium text-[#1D2433]">{viewing.noKpDaftar || '-'}</span>
              </div>
              <div>
                <span className="text-[#6E778A] block">Unit / Panitia:</span>
                <span className="font-medium text-[#1D2433]">{getUnitLabel(viewing.unitType, viewing.panitiaId)}</span>
              </div>
              <div>
                <span className="text-[#6E778A] block">Kod Akaun:</span>
                <span className="num font-medium text-[#1D2433]">{viewing.kodAkaun}</span>
              </div>
              <div>
                <span className="text-[#6E778A] block">Kaedah Pembayaran:</span>
                <span className="font-medium text-[#1D2433]">{viewing.kaedahPembayaran}</span>
              </div>
              <div>
                <span className="text-[#6E778A] block">Maklumat Bank:</span>
                <span className="font-medium text-[#1D2433] num">
                  {viewing.namaBank ? `${viewing.namaBank} (${viewing.noAkaunBank || '-'})` : '-'}
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-[#6E778A] block">Tujuan Bayaran:</span>
                <span className="font-medium text-[#1D2433]">{viewing.tujuan}</span>
              </div>
            </div>

            <table className="w-full text-xs border border-[#CBD1DC] mb-4">
              <thead className="bg-[#F6F7F9]">
                <tr>
                  <th className="border border-[#CBD1DC] px-3 py-2 text-center w-10">Bil</th>
                  <th className="border border-[#CBD1DC] px-3 py-2 text-left">Butiran Perbelanjaan</th>
                  <th className="border border-[#CBD1DC] px-3 py-2 text-right w-20">Kuantiti</th>
                  <th className="border border-[#CBD1DC] px-3 py-2 text-right w-28">Harga Seunit</th>
                  <th className="border border-[#CBD1DC] px-3 py-2 text-right w-28">Jumlah</th>
                </tr>
              </thead>
              <tbody>
                {viewing.items.map((it, idx) => (
                  <tr key={it.id}>
                    <td className="border border-[#CBD1DC] px-3 py-2 text-center num">{idx + 1}</td>
                    <td className="border border-[#CBD1DC] px-3 py-2">{it.butiran}</td>
                    <td className="border border-[#CBD1DC] px-3 py-2 text-right num">{it.kuantiti}</td>
                    <td className="border border-[#CBD1DC] px-3 py-2 text-right num">{formatRM(it.hargaSeunit)}</td>
                    <td className="border border-[#CBD1DC] px-3 py-2 text-right num font-medium">{formatRM(it.jumlah)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-[#F6F7F9] font-bold">
                <tr>
                  <td colSpan={4} className="border border-[#CBD1DC] px-3 py-2 text-right">
                    JUMLAH BAYARAN
                  </td>
                  <td className="border border-[#CBD1DC] px-3 py-2 text-right num text-[#7A1426]">
                    {formatRM(viewing.jumlah)}
                  </td>
                </tr>
              </tfoot>
            </table>

            <p className="text-xs italic text-[#525B6E] mb-6">
              Dalam perkataan: <strong className="text-[#1D2433]">{numberToMalayWords(viewing.jumlah)}</strong>
            </p>

            {viewing.status === VoucherStatus.DITOLAK && viewing.ditolakSebab && (
              <div className="mb-5 p-3 bg-[#FEF2F2] border border-[#FECACA] rounded text-xs text-[#991B1B]">
                <strong>Sebab Penolakan:</strong> {viewing.ditolakSebab}
              </div>
            )}

            {viewing.lampiran.length > 0 && (
              <div className="mb-6 no-print">
                <div className="text-xs font-semibold text-[#1D2433] mb-1.5">Lampiran Invois / Resit:</div>
                <div className="flex flex-wrap gap-2">
                  {viewing.lampiran.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => downloadAttachment(f)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#F6F7F9] border border-[#E2E5EB] rounded hover:bg-[#EAECEF] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#7A1426]" />
                      {f.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Signature Blocks */}
            <div className="grid grid-cols-3 gap-6 pt-8 mt-6 border-t border-[#E2E5EB] text-xs">
              <div>
                <div className="font-semibold text-[#1D2433]">Disediakan oleh:</div>
                <div className="h-12 border-b border-[#525B6E] mt-2" />
                <div className="mt-1.5 font-semibold">{viewing.disediakanOleh}</div>
                <div className="text-[11px] text-[#6E778A] num">{formatTarikhRingkas(viewing.disediakanPada)}</div>
              </div>
              <div>
                <div className="font-semibold text-[#1D2433]">Disemak oleh:</div>
                <div className="h-12 border-b border-[#525B6E] mt-2" />
                <div className="mt-1.5 font-semibold">{viewing.disemakOleh || 'Belum disemak'}</div>
                <div className="text-[11px] text-[#6E778A] num">
                  {viewing.disemakPada ? formatTarikhRingkas(viewing.disemakPada) : '-'}
                </div>
              </div>
              <div>
                <div className="font-semibold text-[#1D2433]">Diluluskan oleh:</div>
                <div className="h-12 border-b border-[#525B6E] mt-2" />
                <div className="mt-1.5 font-semibold">{viewing.diluluskanOleh || 'Belum diluluskan'}</div>
                <div className="text-[11px] text-[#6E778A] num">
                  {viewing.diluluskanPada ? formatTarikhRingkas(viewing.diluluskanPada) : '-'}
                </div>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <Modal
          open={true}
          onClose={() => setRejectTarget(null)}
          title={`Tolak Baucar ${rejectTarget.noBaucar}`}
          size="md"
          footer={
            <>
              <Button variant="secondary" onClick={() => setRejectTarget(null)}>Batal</Button>
              <Button
                variant="danger"
                onClick={() => {
                  if (!rejectReason.trim()) {
                    onToast('error', 'Sila nyatakan sebab penolakan.');
                    return;
                  }
                  onAction(rejectTarget.id, 'TOLAK', rejectReason.trim());
                  setRejectTarget(null);
                  setViewing(null);
                }}
              >
                Sahkan Penolakan
              </Button>
            </>
          }
        >
          <Field label="Sebab Penolakan" required>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Nyatakan pembetulan atau dokumen yang diperlukan..."
              className={inputCls}
            />
          </Field>
        </Modal>
      )}
    </div>
  );
}
