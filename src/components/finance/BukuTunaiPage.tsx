import React, { useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Printer,
  FileDown,
  FileSpreadsheet,
  Search,
  Lock,
  Upload,
} from 'lucide-react';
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

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseFlexibleDate(raw: string, fallbackYear: number): string {
  const clean = raw.trim();
  if (!clean) return `${fallbackYear}-01-01`;
  // DD/MM/YYYY or D/M/YYYY
  const dmy = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/.exec(clean);
  if (dmy) {
    const dd = dmy[1].padStart(2, '0');
    const mm = dmy[2].padStart(2, '0');
    return `${dmy[3]}-${mm}-${dd}`;
  }
  // Already ISO YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
  return todayISO();
}

export function BukuTunaiPage({
  db,
  user,
  fiscalYear,
  logoDataUrl,
  onSave,
  onImportEntries,
  onDelete,
  onToast,
}: {
  db: PortalDatabase;
  user: UserAccount;
  fiscalYear: number;
  logoDataUrl: string | null;
  onSave: (entry: BukuTunaiEntry, isNew: boolean) => void;
  onImportEntries: (entries: BukuTunaiEntry[]) => void;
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

  // Calculate running balance chronologically: BAKI = Baki Sebelum + DEBIT - KREDIT
  const entriesWithBalance = useMemo(() => {
    const sorted = db.bukuTunai
      .filter((e) => e.tahun === fiscalYear)
      .sort((a, b) => a.tarikh.localeCompare(b.tarikh) || a.createdAt.localeCompare(b.createdAt));

    let running = 0;
    return sorted.map((e) => {
      running = Number((running + e.terimaan - e.bayaran).toFixed(2));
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

  const totalDebit = filtered.reduce((s, e) => s + e.terimaan, 0);
  const totalKredit = filtered.reduce((s, e) => s + e.bayaran, 0);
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
    if (!butiran.trim() || !Number.isFinite(amount) || amount <= 0) {
      onToast('error', 'Sila lengkapkan Perkara dan Jumlah (Debit/Kredit) yang sah.');
      return;
    }
    const now = new Date().toISOString();
    const record: BukuTunaiEntry = {
      id: editing ? editing.id : genId('nm'),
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

  const handleImportCSV = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const lines = text
        .replace(/^\uFEFF/, '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        onToast('error', 'Fail CSV kosong atau tiada baris rekod.');
        e.target.value = '';
        return;
      }

      const headers = parseCsvLine(lines[0]).map((h) => h.toUpperCase());
      const findIdx = (keys: string[]) => headers.findIndex((h) => keys.some((k) => h.includes(k)));
      const idxTarikh = findIdx(['TARIKH']);
      const idxPerkara = findIdx(['PERKARA', 'BUTIRAN']);
      const idxNoSiri = findIdx(['NO SIRI', 'NO. SIRI', 'NOTA MINTA', 'RUJUKAN']);
      const idxDebit = findIdx(['DEBIT', 'TERIMAAN']);
      const idxKredit = findIdx(['KREDIT', 'KREDTI', 'BAYARAN']);

      const imported: BukuTunaiEntry[] = [];
      let lastDate = `${fiscalYear}-01-01`;
      const baseTime = Date.now();

      for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i]);
        const rawDebit = idxDebit >= 0 ? cols[idxDebit] || '' : '';
        const rawKredit = idxKredit >= 0 ? cols[idxKredit] || '' : '';
        const debitVal = Number(rawDebit.replace(/[^0-9.\-]/g, '')) || 0;
        const kreditVal = Number(rawKredit.replace(/[^0-9.\-]/g, '')) || 0;
        const rawPerkara = idxPerkara >= 0 ? (cols[idxPerkara] || '').trim() : '';
        const rawNoSiri = idxNoSiri >= 0 ? (cols[idxNoSiri] || '').trim() : '';

        // Skip empty template rows with no amount and no perkara
        if (debitVal <= 0 && kreditVal <= 0 && !rawPerkara) continue;

        const rawTarikh = idxTarikh >= 0 ? (cols[idxTarikh] || '').trim() : '';
        const parsedDate = rawTarikh ? parseFlexibleDate(rawTarikh, fiscalYear) : lastDate;
        lastDate = parsedDate;

        const parsedYear = Number(parsedDate.slice(0, 4)) || fiscalYear;
        const isDebit = debitVal > 0 && kreditVal <= 0;
        const ts = new Date(baseTime + i).toISOString();

        imported.push({
          id: genId('nm'),
          tahun: parsedYear,
          tarikh: parsedDate,
          noRujukan: rawNoSiri,
          butiran: rawPerkara || (isDebit ? 'DEBIT / TERIMAAN' : 'PERBELANJAAN NOTA MINTA'),
          kodAkaun: KOD_AKAUN_LIST[0].kod,
          jenis: isDebit ? TransactionType.TERIMAAN : TransactionType.BAYARAN,
          terimaan: debitVal > 0 ? debitVal : 0,
          bayaran: kreditVal > 0 ? kreditVal : 0,
          unitType: UnitType.PENTADBIRAN,
          sumberJenis: 'MANUAL',
          kaedahPembayaran: PaymentMethod.EFT,
          locked: false,
          createdBy: user.name,
          createdAt: ts,
          updatedAt: ts,
        });
      }

      if (imported.length === 0) {
        onToast('error', 'Tiada baris data sah ditemui dalam fail CSV tersebut.');
      } else {
        onImportEntries(imported);
      }
    } catch {
      onToast('error', 'Gagal membaca fail CSV. Pastikan format fail betul.');
    }
    e.target.value = '';
  };

  const handleExportExcel = () => {
    exportToExcel(
      `Nota Minta ${fiscalYear}`,
      filtered.map((e) => ({
        TARIKH: formatTarikhRingkas(e.tarikh),
        PERKARA: e.butiran,
        'NO SIRI NOTA MINTA': e.noRujukan || '',
        'DEBIT (RM)': e.terimaan > 0 ? e.terimaan : '',
        'KREDIT (RM)': e.bayaran > 0 ? e.bayaran : '',
        'BAKI (RM)': e.bakiTerkumpul,
      })),
      `Nota_Minta_SK_Bahang_${fiscalYear}`
    );
    onToast('success', 'Fail Excel Nota Minta berjaya dieksport.');
  };

  const handleExportPDF = () => {
    exportBukuTunaiPDF(
      filtered,
      db.schoolProfile,
      `Tahun Kewangan ${fiscalYear}${dateFrom || dateTo ? ` · Tempoh: ${dateFrom || 'Awal'} hingga ${dateTo || 'Terkini'}` : ''}`,
      logoDataUrl
    );
    onToast('success', 'Fail PDF Nota Minta berjaya dimuat turun.');
  };

  return (
    <div className="space-y-6">
      <div className="print-only">
        <OfficialPrintHeader
          profile={db.schoolProfile}
          logoDataUrl={logoDataUrl}
          documentTitle="Nota Minta — Rekod Perbelanjaan"
          referenceText={`Tahun Kewangan ${fiscalYear}`}
        />
      </div>

      <PageHeader
        title="Nota Minta"
        description={`Rekod perbelanjaan dan aliran baki mengikut format rasmi Nota Minta (Tarikh, Perkara, No. Siri Nota Minta, Debit, Kredit & Baki) bagi tahun ${fiscalYear}.`}
        actions={
          <>
            {canManage && (
              <label className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md border border-[#CBD1DC] bg-white text-[#1D2433] hover:bg-[#F1F3F6] whitespace-nowrap shrink-0 cursor-pointer no-print">
                <Upload className="w-3.5 h-3.5 text-[#7A1426]" />
                Import CSV
                <input type="file" accept=".csv,text/csv" onChange={handleImportCSV} className="hidden" />
              </label>
            )}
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
                Tambah Rekod
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Panel className="p-4">
          <div className="text-xs text-[#525B6E]">Jumlah Debit (Tapisan)</div>
          <div className="mt-1 text-xl font-bold num text-[#15803D]">{formatRM(totalDebit)}</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-[#525B6E]">Jumlah Kredit (Tapisan)</div>
          <div className="mt-1 text-xl font-bold num text-[#B91C1C]">{formatRM(totalKredit)}</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-[#525B6E]">Baki Semasa</div>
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
              placeholder="Cari perkara, no. siri nota minta atau kod akaun..."
              className={`${inputCls} pl-9`}
            />
          </div>
          <div className="md:col-span-2">
            <select
              value={jenisFilter}
              onChange={(e) => setJenisFilter(e.target.value as 'ALL' | TransactionType)}
              className={selectCls}
            >
              <option value="ALL">Semua Rekod</option>
              <option value={TransactionType.TERIMAAN}>Debit sahaja</option>
              <option value={TransactionType.BAYARAN}>Kredit sahaja</option>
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
            title="Tiada rekod Nota Minta"
            description="Tambah rekod baharu seperti Baki Bawa Ke Bawah / perbelanjaan Nota Minta, atau gunakan butang Import CSV untuk memuat masuk fail Rekod Perbelanjaan sedia ada."
            action={canManage ? <Button onClick={openAdd}>Tambah Rekod Pertama</Button> : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F9FAFB] border-b border-[#E2E5EB] text-left text-xs font-semibold text-[#525B6E]">
                  <th className="px-4 py-3 whitespace-nowrap">TARIKH</th>
                  <th className="px-4 py-3">PERKARA</th>
                  <th className="px-4 py-3 whitespace-nowrap">NO. SIRI NOTA MINTA</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">DEBIT (RM)</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">KREDIT (RM)</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">BAKI (RM)</th>
                  {canManage && <th className="px-4 py-3 text-right no-print">TINDAKAN</th>}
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
                      <td className="px-4 py-3">
                        <div className="text-xs text-[#1D2433] font-medium">
                          {e.butiran}
                          {e.isDemo && <span className="ml-2 text-[10px] text-[#6E778A]">· Data Demo</span>}
                        </div>
                        <div className="text-[11px] text-[#6E778A]">
                          <span className="num">{e.kodAkaun}</span> · {getUnitLabel(e.unitType, e.panitiaId)}
                        </div>
                      </td>
                      <td className="px-4 py-3 num text-xs font-semibold text-[#7A1426] whitespace-nowrap">
                        {e.noRujukan || '-'}
                        {e.locked && (
                          <Lock className="inline w-3 h-3 ml-1 text-[#6E778A]" aria-label="Rekod terkunci (diluluskan)" />
                        )}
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
                                aria-label="Edit rekod"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (confirm(`Padam rekod "${e.butiran}"?`)) onDelete(e.id);
                                }}
                                className="p-1.5 text-[#525B6E] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded cursor-pointer"
                                aria-label="Padam rekod"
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
              <tfoot className="bg-[#F9FAFB] border-t border-[#E2E5EB] font-bold text-xs">
                <tr>
                  <td colSpan={3} className="px-4 py-3 text-right text-[#1D2433]">
                    JUMLAH KESELURUHAN
                  </td>
                  <td className="px-4 py-3 text-right num text-[#15803D]">
                    {formatRM(totalDebit)}
                  </td>
                  <td className="px-4 py-3 text-right num text-[#B91C1C]">
                    {formatRM(totalKredit)}
                  </td>
                  <td className={`px-4 py-3 text-right num ${bakiAkhir < 0 ? 'text-[#B91C1C]' : 'text-[#7A1426]'}`}>
                    {formatRM(bakiAkhir)}
                  </td>
                  {canManage && <td className="no-print" />}
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Panel>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Rekod Nota Minta' : 'Tambah Rekod Nota Minta'}
        subtitle={`Tahun Kewangan ${fiscalYear} · Baki dikira secara automatik (Baki + Debit - Kredit)`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit" form="form-nota-minta">Simpan Rekod</Button>
          </>
        }
      >
        <form id="form-nota-minta" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Tarikh" required>
              <input type="date" value={tarikh} onChange={(e) => setTarikh(e.target.value)} className={inputCls} />
            </Field>
            <Field label="No. Siri Nota Minta" hint="Boleh dikosongkan untuk Baki Bawa Ke Bawah.">
              <input
                type="text"
                value={noRujukan}
                onChange={(e) => setNoRujukan(e.target.value)}
                placeholder="cth. NM/2026/001"
                className={`${inputCls} num`}
              />
            </Field>
            <Field label="Jenis Catatan" required>
              <select
                value={jenis}
                onChange={(e) => setJenis(e.target.value as TransactionType)}
                className={selectCls}
              >
                <option value={TransactionType.TERIMAAN}>Debit (Terimaan / Baki Bawa +)</option>
                <option value={TransactionType.BAYARAN}>Kredit (Bayaran / Perbelanjaan -)</option>
              </select>
            </Field>
            <Field label={jenis === TransactionType.TERIMAAN ? 'Jumlah Debit (RM)' : 'Jumlah Kredit (RM)'} required>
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

          <Field label="Perkara" required>
            <div className="space-y-2">
              <textarea
                rows={2}
                value={butiran}
                onChange={(e) => setButiran(e.target.value)}
                placeholder="cth. BAKI BAWA KE BAWAH atau butiran pembelian Nota Minta..."
                className={inputCls}
              />
              {!editing && (
                <button
                  type="button"
                  onClick={() => {
                    setButiran('BAKI BAWA KE BAWAH');
                    setJenis(TransactionType.TERIMAAN);
                    setNoRujukan('');
                  }}
                  className="text-[11px] font-semibold text-[#7A1426] hover:underline cursor-pointer"
                >
                  Isi pantas: BAKI BAWA KE BAWAH (Debit)
                </button>
              )}
            </div>
          </Field>
        </form>
      </Modal>
    </div>
  );
}
