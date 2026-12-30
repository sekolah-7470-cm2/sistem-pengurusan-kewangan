import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Printer, FileDown, FileSpreadsheet, Search, Lock } from 'lucide-react';
import {
  BukuTunaiEntry,
  PaymentMethod,
  PortalDatabase,
  TransactionType,
  UnitType,
  UserAccount,
  UserRole,
} from '../../types/finance';
import { KOD_AKAUN_LIST, PANITIA_LIST, PERMISSIONS } from '../../utils/constants';
import {
  formatRM,
  formatTarikhRingkas,
  genId,
  getUnitLabel,
  todayISO,
} from '../../utils/format';
import { exportBukuTunaiPDF, exportToExcel } from '../../services/exports';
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
} from '../ui/Primitives';

export function BukuTunaiPage({
  db,
  user,
  fiscalYear,
  logoDataUrl,
  onSave,
  onDelete,
  onToast,
}: {
  db: PortalDatabase;
  user: UserAccount;
  fiscalYear: number;
  logoDataUrl: string | null;
  onSave: (entry: BukuTunaiEntry, isNew: boolean) => void;
  onDelete: (id: string) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}) {
  const canManage = PERMISSIONS.canManageFinance(user.role);
  const isGB = user.role === UserRole.GURU_BESAR;

  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [jenisFilter, setJenisFilter] = useState<'ALL' | TransactionType>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BukuTunaiEntry | null>(null);

  const [tarikh, setTarikh] = useState(todayISO());
  const [noRujukan, setNoRujukan] = useState('');
  const [butiran, setButiran] = useState('');
  const [kodAkaun, setKodAkaun] = useState<string>(KOD_AKAUN_LIST[0].kod);
  const [jenis, setJenis] = useState<TransactionType>(TransactionType.BAYARAN);
  const [jumlah, setJumlah] = useState('');
  const [peruntukanId, setPeruntukanId] = useState('');
  const [unitType, setUnitType] = useState<UnitType>(UnitType.PENTADBIRAN);
  const [panitiaId, setPanitiaId] = useState<string>(PANITIA_LIST[0].id);
  const [kaedah, setKaedah] = useState<PaymentMethod>(PaymentMethod.EFT);

  const yearPeruntukan = useMemo(
    () => db.peruntukan.filter((p) => p.tahun === fiscalYear),
    [db.peruntukan, fiscalYear]
  );

  // Calculate running balance chronologically before display filtering
  const entriesWithBalance = useMemo(() => {
    const sorted = db.bukuTunai
      .filter((e) => e.tahun === fiscalYear)
      .sort((a, b) => a.tarikh.localeCompare(b.tarikh) || a.createdAt.localeCompare(b.createdAt));

    let running = 0;
    return sorted.map((e) => {
      running += e.terimaan - e.bayaran;
      return { ...e, bakiTerkumpul: running };
    });
  }, [db.bukuTunai, fiscalYear]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entriesWithBalance.filter((e) => {
      if (jenisFilter !== 'ALL' && e.jenis !== jenisFilter) return false;
      if (dateFrom && e.tarikh < dateFrom) return false;
      if (dateTo && e.tarikh > dateTo) return false;
      if (
        q &&
        !`${e.noRujukan} ${e.butiran} ${e.kodAkaun} ${getUnitLabel(e.unitType, e.panitiaId)}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [entriesWithBalance, search, dateFrom, dateTo, jenisFilter]);

  const totalTerimaan = filtered.reduce((s, e) => s + e.terimaan, 0);
  const totalBayaran = filtered.reduce((s, e) => s + e.bayaran, 0);
  const bakiAkhir = entriesWithBalance.length
    ? entriesWithBalance[entriesWithBalance.length - 1].bakiTerkumpul
    : 0;

  const openAdd = () => {
    setEditing(null);
    setTarikh(todayISO());
    setNoRujukan('');
    setButiran('');
    setKodAkaun(KOD_AKAUN_LIST[0].kod);
    setJenis(TransactionType.BAYARAN);
    setJumlah('');
    setPeruntukanId('');
    setUnitType(UnitType.PENTADBIRAN);
    setPanitiaId(PANITIA_LIST[0].id);
    setKaedah(PaymentMethod.EFT);
    setModalOpen(true);
  };

  const openEdit = (e: BukuTunaiEntry) => {
    setEditing(e);
    setTarikh(e.tarikh);
    setNoRujukan(e.noRujukan);
    setButiran(e.butiran);
    setKodAkaun(e.kodAkaun);
    setJenis(e.jenis);
    setJumlah(String(e.terimaan > 0 ? e.terimaan : e.bayaran));
    setPeruntukanId(e.peruntukanId || '');
    setUnitType(e.unitType);
    setPanitiaId(e.panitiaId || PANITIA_LIST[0].id);
    setKaedah(e.kaedahPembayaran || PaymentMethod.EFT);
    setModalOpen(true);
  };

  const handleSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const amount = Number(jumlah);
    if (!noRujukan.trim() || !butiran.trim() || !Number.isFinite(amount) || amount <= 0) {
      onToast('error', 'Sila lengkapkan No. Rujukan, Butiran dan Jumlah yang sah.');
      return;
    }
    const now = new Date().toISOString();
    const record: BukuTunaiEntry = {
      id: editing ? editing.id : genId('bt'),
      tahun: fiscalYear,
      tarikh,
      noRujukan: noRujukan.trim(),
      butiran: butiran.trim(),
      kodAkaun,
      jenis,
      terimaan: jenis === TransactionType.TERIMAAN ? amount : 0,
      bayaran: jenis === TransactionType.BAYARAN ? amount : 0,
      peruntukanId: peruntukanId || undefined,
      unitType,
      panitiaId: unitType === UnitType.PANITIA ? panitiaId : undefined,
      sumberJenis: editing ? editing.sumberJenis : 'MANUAL',
      sumberId: editing?.sumberId,
      kaedahPembayaran: kaedah,
      locked: editing ? editing.locked : false,
      createdBy: editing ? editing.createdBy : user.name,
      createdAt: editing ? editing.createdAt : now,
      updatedAt: now,
      isDemo: editing?.isDemo,
    };
    onSave(record, !editing);
    setModalOpen(false);
  };

  const handleExportExcel = () => {
    exportToExcel(
      `Buku Tunai ${fiscalYear}`,
      filtered.map((e) => ({
        Tarikh: formatTarikhRingkas(e.tarikh),
        'No. Rujukan': e.noRujukan,
        Butiran: e.butiran,
        'Kod Akaun': e.kodAkaun,
        Jenis: e.jenis === TransactionType.TERIMAAN ? 'Terimaan' : 'Bayaran',
        'Unit / Panitia': getUnitLabel(e.unitType, e.panitiaId),
        'Terimaan (RM)': e.terimaan,
        'Bayaran (RM)': e.bayaran,
        'Baki Terkumpul (RM)': e.bakiTerkumpul,
      })),
      `Buku_Tunai_SK_Bahang_${fiscalYear}`
    );
    onToast('success', 'Fail Excel Buku Tunai berjaya dieksport.');
  };

  const handleExportPDF = () => {
    exportBukuTunaiPDF(
      filtered,
      db.schoolProfile,
      `Tahun Kewangan ${fiscalYear}${dateFrom || dateTo ? ` · Tempoh: ${dateFrom || 'Awal'} hingga ${dateTo || 'Terkini'}` : ''}`,
      logoDataUrl
    );
    onToast('success', 'Fail PDF Buku Tunai berjaya dimuat turun.');
  };

  return (
    <div className="space-y-6">
      <div className="print-only">
        <OfficialPrintHeader
          profile={db.schoolProfile}
          logoDataUrl={logoDataUrl}
          documentTitle="Buku Tunai Digital"
          referenceText={`Tahun Kewangan ${fiscalYear}`}
        />
      </div>

      <PageHeader
        title="Buku Tunai Digital"
        description={`Rekod terimaan, bayaran dan baki terkumpul automatik bagi tahun kewangan ${fiscalYear}.`}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" />
              Cetak
            </Button>
            <Button variant="secondary" size="sm" onClick={handleExportPDF}>
              <FileDown className="w-3.5 h-3.5" />
              PDF
            </Button>
            <Button variant="secondary" size="sm" onClick={handleExportExcel}>
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Excel
            </Button>
            {canManage && (
              <Button size="sm" onClick={openAdd}>
                <Plus className="w-3.5 h-3.5" />
                Tambah Transaksi
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Panel className="p-4">
          <div className="text-xs text-[#525B6E]">Jumlah Terimaan (Tapisan)</div>
          <div className="mt-1 text-xl font-bold num text-[#15803D]">{formatRM(totalTerimaan)}</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-[#525B6E]">Jumlah Bayaran (Tapisan)</div>
          <div className="mt-1 text-xl font-bold num text-[#B91C1C]">{formatRM(totalBayaran)}</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-[#525B6E]">Baki Terkumpul Semasa</div>
          <div className={`mt-1 text-xl font-bold num ${bakiAkhir < 0 ? 'text-[#B91C1C]' : 'text-[#7A1426]'}`}>
            {formatRM(bakiAkhir)}
          </div>
        </Panel>
      </div>

      <Panel className="overflow-hidden">
        {/* Filters */}
        <div className="px-5 py-4 border-b border-[#E2E5EB] grid grid-cols-1 md:grid-cols-12 gap-3 no-print">
          <div className="relative md:col-span-4">
            <Search className="w-4 h-4 text-[#6E778A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari no. rujukan, butiran atau kod akaun..."
              className={`${inputCls} pl-9`}
            />
          </div>
          <div className="md:col-span-2">
            <select
              value={jenisFilter}
              onChange={(e) => setJenisFilter(e.target.value as 'ALL' | TransactionType)}
              className={selectCls}
            >
              <option value="ALL">Semua Jenis</option>
              <option value={TransactionType.TERIMAAN}>Terimaan</option>
              <option value={TransactionType.BAYARAN}>Bayaran</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Tarikh Mula"
              className={inputCls}
            />
          </div>
          <div className="md:col-span-3">
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Tarikh Akhir"
              className={inputCls}
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="Tiada transaksi Buku Tunai"
            description="Transaksi akan direkodkan secara automatik apabila baucar diluluskan atau resit dikeluarkan, atau boleh ditambah secara manual."
            action={canManage ? <Button onClick={openAdd}>Tambah Transaksi Pertama</Button> : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F9FAFB] border-b border-[#E2E5EB] text-left text-xs font-semibold text-[#525B6E]">
                  <th className="px-4 py-3">Tarikh</th>
                  <th className="px-4 py-3">No. Rujukan</th>
                  <th className="px-4 py-3">Butiran Transaksi</th>
                  <th className="px-4 py-3">Kod Akaun</th>
                  <th className="px-4 py-3 text-right">Terimaan</th>
                  <th className="px-4 py-3 text-right">Bayaran</th>
                  <th className="px-4 py-3 text-right">Baki Terkumpul</th>
                  {canManage && <th className="px-4 py-3 text-right no-print">Tindakan</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3F6]">
                {filtered.map((e) => {
                  const canEditRow = canManage && (!e.locked || isGB);
                  return (
                    <tr key={e.id} className="hover:bg-[#F9FAFB]">
                      <td className="px-4 py-3 num text-xs text-[#525B6E] whitespace-nowrap">
                        {formatTarikhRingkas(e.tarikh)}
                      </td>
                      <td className="px-4 py-3 num text-xs font-semibold text-[#7A1426] whitespace-nowrap">
                        {e.noRujukan}
                        {e.locked && (
                          <Lock className="inline w-3 h-3 ml-1 text-[#6E778A]" aria-label="Rekod terkunci (diluluskan)" />
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs text-[#1D2433] font-medium">
                          {e.butiran}
                          {e.isDemo && <span className="ml-2 text-[10px] text-[#6E778A]">· Data Demo</span>}
                        </div>
                        <div className="text-[11px] text-[#6E778A]">
                          {getUnitLabel(e.unitType, e.panitiaId)}
                        </div>
                      </td>
                      <td className="px-4 py-3 num text-xs text-[#525B6E] whitespace-nowrap">
                        {e.kodAkaun}
                      </td>
                      <td className="px-4 py-3 num text-xs text-right font-medium text-[#15803D] whitespace-nowrap">
                        {e.terimaan > 0 ? formatRM(e.terimaan) : '-'}
                      </td>
                      <td className="px-4 py-3 num text-xs text-right font-medium text-[#B91C1C] whitespace-nowrap">
                        {e.bayaran > 0 ? formatRM(e.bayaran) : '-'}
                      </td>
                      <td className="px-4 py-3 num text-xs text-right font-semibold text-[#1D2433] whitespace-nowrap">
                        {formatRM(e.bakiTerkumpul)}
                      </td>
                      {canManage && (
                        <td className="px-4 py-3 text-right no-print whitespace-nowrap">
                          {canEditRow ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEdit(e)}
                                className="p-1.5 text-[#525B6E] hover:text-[#1D2433] hover:bg-[#F1F3F6] rounded cursor-pointer"
                                aria-label="Edit transaksi"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (confirm(`Padam transaksi ${e.noRujukan}?`)) onDelete(e.id);
                                }}
                                className="p-1.5 text-[#525B6E] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded cursor-pointer"
                                aria-label="Padam transaksi"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-[#8A93A5]">Dikunci</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Transaksi Buku Tunai' : 'Tambah Transaksi Buku Tunai'}
        subtitle={`Tahun Kewangan ${fiscalYear}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit" form="form-buku-tunai">Simpan Transaksi</Button>
          </>
        }
      >
        <form id="form-buku-tunai" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Tarikh Transaksi" required>
              <input type="date" value={tarikh} onChange={(e) => setTarikh(e.target.value)} className={inputCls} />
            </Field>
            <Field label="Nombor Rujukan" required>
              <input
                type="text"
                value={noRujukan}
                onChange={(e) => setNoRujukan(e.target.value)}
                placeholder="cth. MAN/2026/001"
                className={`${inputCls} num`}
              />
            </Field>
            <Field label="Jenis Transaksi" required>
              <select
                value={jenis}
                onChange={(e) => setJenis(e.target.value as TransactionType)}
                className={selectCls}
              >
                <option value={TransactionType.TERIMAAN}>Terimaan (+)</option>
                <option value={TransactionType.BAYARAN}>Bayaran (-)</option>
              </select>
            </Field>
            <Field label="Jumlah (RM)" required>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={jumlah}
                onChange={(e) => setJumlah(e.target.value)}
                placeholder="0.00"
                className={`${inputCls} num`}
              />
            </Field>
            <Field label="Kod Akaun" required>
              <select value={kodAkaun} onChange={(e) => setKodAkaun(e.target.value)} className={selectCls}>
                {KOD_AKAUN_LIST.map((k) => (
                  <option key={k.kod} value={k.kod}>{k.kod} — {k.nama}</option>
                ))}
              </select>
            </Field>
            <Field label="Pautkan Peruntukan (Pilihan)">
              <select value={peruntukanId} onChange={(e) => setPeruntukanId(e.target.value)} className={selectCls}>
                <option value="">-- Tiada Pautan Khusus --</option>
                {yearPeruntukan.map((p) => (
                  <option key={p.id} value={p.id}>{p.kodPeruntukan} — {p.jenis}</option>
                ))}
              </select>
            </Field>
            <Field label="Unit / Panitia">
              <select value={unitType} onChange={(e) => setUnitType(e.target.value as UnitType)} className={selectCls}>
                <option value={UnitType.PENTADBIRAN}>Pentadbiran Am</option>
                <option value={UnitType.PANITIA}>Panitia</option>
                <option value={UnitType.PSS}>Pusat Sumber Sekolah (GPM)</option>
                <option value={UnitType.PRASEKOLAH}>Prasekolah</option>
                <option value={UnitType.PPKI}>PPKI</option>
                <option value={UnitType.HEM}>HEM</option>
                <option value={UnitType.KOKURIKULUM}>Kokurikulum</option>
              </select>
            </Field>
            <Field label="Kaedah Pembayaran">
              <select value={kaedah} onChange={(e) => setKaedah(e.target.value as PaymentMethod)} className={selectCls}>
                {Object.values(PaymentMethod).map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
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

          <Field label="Butiran Transaksi" required>
            <textarea
              rows={2}
              value={butiran}
              onChange={(e) => setButiran(e.target.value)}
              placeholder="Nyatakan penerangan jelas transaksi kewangan..."
              className={inputCls}
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
