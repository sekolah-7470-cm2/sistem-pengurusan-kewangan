import React, { useMemo, useState } from 'react';
import { Plus, Eye, Printer, FileDown, FileSpreadsheet } from 'lucide-react';
import {
  PaymentMethod,
  PortalDatabase,
  ResitTerimaan,
  UnitType,
  UserAccount,
} from '../../types/finance';
import { KOD_AKAUN_LIST, PERMISSIONS } from '../../utils/constants';
import {
  formatRM,
  formatTarikh,
  formatTarikhRingkas,
  genId,
  genSequentialNumber,
  numberToMalayWords,
  todayISO,
} from '../../utils/format';
import { exportResitPDF, exportToExcel } from '../../services/exports';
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

export function ResitPage({
  db,
  user,
  fiscalYear,
  logoDataUrl,
  onSave,
  onToast,
}: {
  db: PortalDatabase;
  user: UserAccount;
  fiscalYear: number;
  logoDataUrl: string | null;
  onSave: (resit: ResitTerimaan) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}) {
  const canCreate = PERMISSIONS.canManageFinance(user.role);
  const [formOpen, setFormOpen] = useState(false);
  const [viewing, setViewing] = useState<ResitTerimaan | null>(null);

  const [tarikh, setTarikh] = useState(todayISO());
  const [namaPembayar, setNamaPembayar] = useState('');
  const [noKpDaftar, setNoKpDaftar] = useState('');
  const [tujuan, setTujuan] = useState('');
  const [kodAkaun, setKodAkaun] = useState<string>(KOD_AKAUN_LIST[0].kod);
  const [jumlah, setJumlah] = useState('');
  const [kaedahPembayaran, setKaedahPembayaran] = useState<PaymentMethod>(PaymentMethod.EFT);
  const [catatan, setCatatan] = useState('');

  const rows = useMemo(
    () =>
      db.resit
        .filter((r) => r.tahun === fiscalYear)
        .sort((a, b) => b.tarikh.localeCompare(a.tarikh) || b.noResit.localeCompare(a.noResit)),
    [db.resit, fiscalYear]
  );

  const totalTerimaan = rows.reduce((s, r) => s + r.jumlah, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(jumlah);
    if (!namaPembayar.trim() || !tujuan.trim() || !Number.isFinite(amount) || amount <= 0) {
      onToast('error', 'Sila lengkapkan Nama Pembayar, Tujuan dan Jumlah yang sah.');
      return;
    }
    const now = new Date().toISOString();
    const record: ResitTerimaan = {
      id: genId('rst'),
      tahun: fiscalYear,
      noResit: genSequentialNumber('RT', fiscalYear, db.resit.map((r) => r.noResit)),
      tarikh,
      namaPembayar: namaPembayar.trim(),
      noKpDaftar: noKpDaftar.trim() || undefined,
      tujuan: tujuan.trim(),
      kodAkaun,
      jumlah: Number(amount.toFixed(2)),
      kaedahPembayaran,
      catatan: catatan.trim() || undefined,
      namaPenerima: user.name,
      unitType: UnitType.PENTADBIRAN,
      postedToCashbook: true,
      createdBy: user.name,
      createdAt: now,
      updatedAt: now,
    };
    onSave(record);
    setFormOpen(false);
    setNamaPembayar('');
    setNoKpDaftar('');
    setTujuan('');
    setJumlah('');
    setCatatan('');
  };

  const handleExcel = () => {
    exportToExcel(
      `Laporan Terimaan ${fiscalYear}`,
      rows.map((r) => ({
        'No. Resit': r.noResit,
        Tarikh: formatTarikhRingkas(r.tarikh),
        Pembayar: r.namaPembayar,
        Tujuan: r.tujuan,
        'Kod Akaun': r.kodAkaun,
        Kaedah: r.kaedahPembayaran,
        'Jumlah (RM)': r.jumlah,
        Penerima: r.namaPenerima,
      })),
      `Resit_Terimaan_SK_Bahang_${fiscalYear}`
    );
    onToast('success', 'Laporan terimaan dieksport ke Excel.');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Resit Terimaan Rasmi"
        description={`Pengeluaran resit terimaan rasmi dengan nombor automatik dan catatan terus ke Nota Minta (${fiscalYear}).`}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={handleExcel}>
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Eksport Laporan Excel
            </Button>
            {canCreate && (
              <Button size="sm" onClick={() => setFormOpen(true)}>
                <Plus className="w-4 h-4" />
                Keluarkan Resit
              </Button>
            )}
          </>
        }
      />

      <Panel className="p-4 flex items-center justify-between">
        <div>
          <div className="text-xs text-[#525B6E]">Jumlah Terimaan Rasmi ({fiscalYear})</div>
          <div className="mt-1 text-2xl font-bold num text-[#15803D]">{formatRM(totalTerimaan)}</div>
        </div>
        <div className="text-xs text-[#6E778A] num">{rows.length} resit dikeluarkan</div>
      </Panel>

      <Panel className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState
            title="Belum ada resit terimaan"
            description="Setiap resit yang dikeluarkan akan dijana nombor rasmi automatik dan direkod terus dalam Nota Minta."
            action={canCreate ? <Button onClick={() => setFormOpen(true)}>Keluarkan Resit Pertama</Button> : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F9FAFB] border-b border-[#E2E5EB] text-left text-xs font-semibold text-[#525B6E]">
                  <th className="px-4 py-3">No. Resit</th>
                  <th className="px-4 py-3">Tarikh</th>
                  <th className="px-4 py-3">Pembayar & Tujuan</th>
                  <th className="px-4 py-3">Kod Akaun</th>
                  <th className="px-4 py-3">Kaedah</th>
                  <th className="px-4 py-3 text-right">Jumlah</th>
                  <th className="px-4 py-3 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3F6]">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F9FAFB]">
                    <td className="px-4 py-3 num text-xs font-semibold text-[#7A1426] whitespace-nowrap">
                      {r.noResit}
                      {r.isDemo && <span className="block font-sans text-[10px] text-[#6E778A]">Data Demo</span>}
                    </td>
                    <td className="px-4 py-3 num text-xs text-[#525B6E] whitespace-nowrap">
                      {formatTarikhRingkas(r.tarikh)}
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <div className="text-xs font-semibold text-[#1D2433] truncate">{r.namaPembayar}</div>
                      <div className="text-[11px] text-[#525B6E] truncate">{r.tujuan}</div>
                    </td>
                    <td className="px-4 py-3 num text-xs text-[#525B6E] whitespace-nowrap">{r.kodAkaun}</td>
                    <td className="px-4 py-3 text-xs text-[#525B6E]">{r.kaedahPembayaran}</td>
                    <td className="px-4 py-3 num text-xs font-semibold text-right text-[#15803D] whitespace-nowrap">
                      {formatRM(r.jumlah)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewing(r)}
                          className="p-1.5 text-[#525B6E] hover:text-[#1D2433] hover:bg-[#F1F3F6] rounded cursor-pointer"
                          title="Papar & Cetak Resit"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => exportResitPDF(r, db.schoolProfile, logoDataUrl)}
                          className="p-1.5 text-[#525B6E] hover:text-[#7A1426] hover:bg-[#FCF4F5] rounded cursor-pointer"
                          title="Muat Turun PDF"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="Keluarkan Resit Terimaan Rasmi"
        subtitle="Transaksi akan direkodkan secara automatik ke Nota Minta."
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>Batal</Button>
            <Button type="submit" form="form-resit">Simpan & Jana Resit</Button>
          </>
        }
      >
        <form id="form-resit" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Tarikh Terimaan" required>
              <input type="date" value={tarikh} onChange={(e) => setTarikh(e.target.value)} className={inputCls} />
            </Field>
            <Field label="Jumlah Diterima (RM)" required>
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
            <Field label="Nama Pembayar" required>
              <input type="text" value={namaPembayar} onChange={(e) => setNamaPembayar(e.target.value)} className={inputCls} />
            </Field>
            <Field label="No. KP / Pendaftaran">
              <input type="text" value={noKpDaftar} onChange={(e) => setNoKpDaftar(e.target.value)} className={`${inputCls} num`} />
            </Field>
            <Field label="Kod Akaun" required>
              <select value={kodAkaun} onChange={(e) => setKodAkaun(e.target.value)} className={selectCls}>
                {KOD_AKAUN_LIST.map((k) => (
                  <option key={k.kod} value={k.kod}>{k.kod} — {k.nama}</option>
                ))}
              </select>
            </Field>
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
          </div>
          <Field label="Tujuan Pembayaran" required>
            <input type="text" value={tujuan} onChange={(e) => setTujuan(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Catatan">
            <textarea rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} className={inputCls} />
          </Field>
        </form>
      </Modal>

      {viewing && (
        <Modal
          open={true}
          onClose={() => setViewing(null)}
          title={`Resit Rasmi ${viewing.noResit}`}
          size="print"
          footer={
            <>
              <Button variant="secondary" onClick={() => exportResitPDF(viewing, db.schoolProfile, logoDataUrl)}>
                <FileDown className="w-3.5 h-3.5" /> Muat Turun PDF
              </Button>
              <Button onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5" /> Cetak Resit
              </Button>
            </>
          }
        >
          <div className="print-avoid-break">
            <OfficialPrintHeader
              profile={db.schoolProfile}
              logoDataUrl={logoDataUrl}
              documentTitle="Resit Terimaan Rasmi"
              referenceText={`No. Resit: ${viewing.noResit} · Tarikh: ${formatTarikh(viewing.tarikh)}`}
            />
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border border-[#E2E5EB] rounded-md p-5">
              <div>
                <dt className="text-xs text-[#6E778A]">Diterima Daripada</dt>
                <dd className="font-semibold text-[#1D2433] mt-0.5">{viewing.namaPembayar}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#6E778A]">No. KP / Pendaftaran</dt>
                <dd className="num text-[#1D2433] mt-0.5">{viewing.noKpDaftar || '-'}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-[#6E778A]">Tujuan Pembayaran</dt>
                <dd className="text-[#1D2433] mt-0.5">{viewing.tujuan}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#6E778A]">Kod Akaun</dt>
                <dd className="num text-[#1D2433] mt-0.5">{viewing.kodAkaun}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#6E778A]">Kaedah Pembayaran</dt>
                <dd className="text-[#1D2433] mt-0.5">{viewing.kaedahPembayaran}</dd>
              </div>
              <div className="sm:col-span-2 pt-3 border-t border-[#E2E5EB]">
                <dt className="text-xs text-[#6E778A]">Jumlah Diterima</dt>
                <dd className="text-2xl font-bold num text-[#15803D] mt-0.5">
                  {formatRM(viewing.jumlah)}
                </dd>
                <dd className="text-xs italic text-[#525B6E] mt-1">
                  {numberToMalayWords(viewing.jumlah)}
                </dd>
              </div>
              {viewing.catatan && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#6E778A]">Catatan</dt>
                  <dd className="text-xs text-[#525B6E] mt-0.5">{viewing.catatan}</dd>
                </div>
              )}
            </dl>
            <div className="mt-10 text-xs">
              <div className="font-semibold text-[#1D2433]">Diterima oleh:</div>
              <div className="w-56 h-12 border-b border-[#525B6E]" />
              <div className="mt-1.5 font-semibold">{viewing.namaPenerima}</div>
              <div className="text-[#6E778A]">{db.schoolProfile.nama}</div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
