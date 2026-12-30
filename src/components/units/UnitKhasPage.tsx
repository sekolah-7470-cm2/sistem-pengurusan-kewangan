import React, { useMemo, useState } from 'react';
import { Plus, Upload, Download, CheckCircle2, XCircle, FileSpreadsheet } from 'lucide-react';
import {
  FileAttachmentMeta,
  PermohonanPerbelanjaan,
  PermohonanStatus,
  PortalDatabase,
  UnitType,
  UserAccount,
  UserRole,
} from '../../types/finance';
import { UNIT_KHAS_LIST } from '../../utils/constants';
import {
  formatFileSize,
  formatRM,
  formatTarikhRingkas,
  genId,
  genSequentialNumber,
  PERMOHONAN_STATUS_META,
  todayISO,
} from '../../utils/format';
import { getFileBlob, saveFileBlob } from '../../services/storage';
import { exportToExcel } from '../../services/exports';
import {
  Button,
  EmptyState,
  Field,
  inputCls,
  Modal,
  PageHeader,
  Panel,
  StatusText,
} from '../ui/Primitives';

export function UnitKhasPage({
  db,
  user,
  fiscalYear,
  onSavePermohonan,
  onUpdateStatus,
  onToast,
}: {
  db: PortalDatabase;
  user: UserAccount;
  fiscalYear: number;
  onSavePermohonan: (item: PermohonanPerbelanjaan) => void;
  onUpdateStatus: (id: string, status: PermohonanStatus, note?: string) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}) {
  const lockedUnit: 'PSS' | 'PRASEKOLAH' | 'PPKI' | null =
    user.role === UserRole.GPM_PSS
      ? 'PSS'
      : user.role === UserRole.PENYELARAS_PRASEKOLAH
        ? 'PRASEKOLAH'
        : user.role === UserRole.PENYELARAS_PPKI
          ? 'PPKI'
          : null;

  const visibleUnits = lockedUnit
    ? UNIT_KHAS_LIST.filter((u) => u.id === lockedUnit)
    : [...UNIT_KHAS_LIST];

  const [activeId, setActiveId] = useState<'PSS' | 'PRASEKOLAH' | 'PPKI'>(visibleUnits[0].id);
  const currentUnit = visibleUnits.find((u) => u.id === activeId) || visibleUnits[0];
  const currentUnitType = currentUnit.id as UnitType;

  const [modalOpen, setModalOpen] = useState(false);
  const [tajuk, setTajuk] = useState('');
  const [tujuan, setTujuan] = useState('');
  const [anggaranKos, setAnggaranKos] = useState('');
  const [lampiran, setLampiran] = useState<FileAttachmentMeta[]>([]);

  const canSupport = [UserRole.PK_PENTADBIRAN, UserRole.GURU_BESAR].includes(user.role);
  const canApprove = user.role === UserRole.GURU_BESAR;

  const unitAlloc = useMemo(
    () => db.peruntukan.filter((p) => p.tahun === fiscalYear && p.unitType === currentUnitType),
    [db.peruntukan, fiscalYear, currentUnitType]
  );
  const unitTx = useMemo(
    () =>
      db.bukuTunai
        .filter((b) => b.tahun === fiscalYear && b.unitType === currentUnitType)
        .sort((a, b) => b.tarikh.localeCompare(a.tarikh)),
    [db.bukuTunai, fiscalYear, currentUnitType]
  );
  const unitRequests = useMemo(
    () =>
      db.permohonan
        .filter((pm) => pm.tahun === fiscalYear && pm.unitType === currentUnitType)
        .sort((a, b) => b.tarikh.localeCompare(a.tarikh)),
    [db.permohonan, fiscalYear, currentUnitType]
  );

  const totalDiterima = unitAlloc.reduce((s, p) => s + p.jumlahDiterima, 0);
  const totalBelanja = unitTx.reduce((s, t) => s + t.bayaran, 0);
  const baki = totalDiterima - totalBelanja;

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cost = Number(anggaranKos);
    if (!tajuk.trim() || !tujuan.trim() || !Number.isFinite(cost) || cost <= 0) {
      onToast('error', 'Sila lengkapkan semua maklumat permohonan.');
      return;
    }
    const now = new Date().toISOString();
    onSavePermohonan({
      id: genId('pmh'),
      tahun: fiscalYear,
      noRujukan: genSequentialNumber('PMH', fiscalYear, db.permohonan.map((p) => p.noRujukan)),
      tarikh: todayISO(),
      unitType: currentUnitType,
      tajuk: tajuk.trim(),
      tujuan: tujuan.trim(),
      anggaranKos: Number(cost.toFixed(2)),
      kodAkaun: currentUnit.kod,
      peruntukanId: unitAlloc[0]?.id,
      status: PermohonanStatus.DIHANTAR,
      lampiran,
      dimohonOleh: user.name,
      dimohonOlehId: user.id,
      createdAt: now,
      updatedAt: now,
    });
    setModalOpen(false);
    setTajuk('');
    setTujuan('');
    setAnggaranKos('');
    setLampiran([]);
  };

  const exportUnitExcel = () => {
    exportToExcel(
      `Laporan ${currentUnit.id}`,
      unitTx.map((t) => ({
        Tarikh: formatTarikhRingkas(t.tarikh),
        'No. Rujukan': t.noRujukan,
        Butiran: t.butiran,
        'Kod Akaun': t.kodAkaun,
        'Terimaan (RM)': t.terimaan,
        'Bayaran (RM)': t.bayaran,
      })),
      `Laporan_${currentUnit.id}_SK_Bahang_${fiscalYear}`
    );
    onToast('success', `Laporan ${currentUnit.nama} dieksport ke Excel.`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Modul Unit Khas"
        description={
          lockedUnit
            ? `Pengurusan khusus ${currentUnit.nama} (akses terhad kepada unit anda).`
            : 'Pusat Sumber Sekolah (GPM), Prasekolah dan Program Pendidikan Khas Integrasi (PPKI).'
        }
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={exportUnitExcel}>
              <FileSpreadsheet className="w-3.5 h-3.5" /> Laporan Excel
            </Button>
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" /> Permohonan Baharu
            </Button>
          </>
        }
      />

      {!lockedUnit && (
        <div className="flex flex-wrap gap-1 p-1 bg-[#EAECEF] rounded-lg w-fit">
          {visibleUnits.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => setActiveId(u.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activeId === u.id
                  ? 'bg-white text-[#7A1426] shadow-sm'
                  : 'text-[#525B6E] hover:text-[#1D2433]'
              }`}
            >
              {u.nama}
            </button>
          ))}
        </div>
      )}

      <Panel className="p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-[#7A1426] num">{currentUnit.kod}</div>
          <h2 className="text-lg font-bold text-[#1D2433]">{currentUnit.nama}</h2>
          <p className="text-xs text-[#525B6E] mt-0.5">{currentUnit.keterangan}</p>
        </div>
        <div className="grid grid-cols-3 gap-6 shrink-0">
          <div>
            <div className="text-[11px] text-[#6E778A]">Peruntukan</div>
            <div className="text-base font-bold num text-[#1D2433]">{formatRM(totalDiterima)}</div>
          </div>
          <div>
            <div className="text-[11px] text-[#6E778A]">Perbelanjaan</div>
            <div className="text-base font-bold num text-[#1D2433]">{formatRM(totalBelanja)}</div>
          </div>
          <div>
            <div className="text-[11px] text-[#6E778A]">Baki</div>
            <div className={`text-base font-bold num ${baki < 0 ? 'text-[#B91C1C]' : 'text-[#7A1426]'}`}>
              {formatRM(baki)}
            </div>
          </div>
        </div>
      </Panel>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Permohonan Perbelanjaan */}
        <Panel className="overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E5EB]">
            <h3 className="text-sm font-bold text-[#1D2433]">Permohonan Perbelanjaan Unit</h3>
          </div>
          {unitRequests.length === 0 ? (
            <EmptyState
              title="Tiada permohonan unit"
              description={`Belum ada permohonan perbelanjaan bagi ${currentUnit.nama} tahun ${fiscalYear}.`}
            />
          ) : (
            <div className="divide-y divide-[#F1F3F6]">
              {unitRequests.map((pm) => (
                <div key={pm.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] text-[#6E778A] num">
                        {pm.noRujukan} · {formatTarikhRingkas(pm.tarikh)}
                      </div>
                      <div className="text-sm font-semibold text-[#1D2433]">{pm.tajuk}</div>
                      <div className="text-xs text-[#525B6E] mt-0.5">{pm.tujuan}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-bold num text-[#1D2433]">{formatRM(pm.anggaranKos)}</div>
                      <StatusText
                        label={PERMOHONAN_STATUS_META[pm.status].label}
                        tone={
                          pm.status === PermohonanStatus.DILULUSKAN
                            ? 'green'
                            : pm.status === PermohonanStatus.DITOLAK
                              ? 'red'
                              : pm.status === PermohonanStatus.DISOKONG
                                ? 'blue'
                                : 'amber'
                        }
                      />
                    </div>
                  </div>
                  {pm.lampiran.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {pm.lampiran.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => downloadAttachment(f)}
                          className="inline-flex items-center gap-1 text-xs text-[#7A1426] hover:underline cursor-pointer"
                        >
                          <Download className="w-3 h-3" /> {f.name}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {canSupport && pm.status === PermohonanStatus.DIHANTAR && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onUpdateStatus(pm.id, PermohonanStatus.DISOKONG, 'Disokong PK Pentadbiran.')}
                      >
                        Sokong
                      </Button>
                    )}
                    {canApprove && (pm.status === PermohonanStatus.DIHANTAR || pm.status === PermohonanStatus.DISOKONG) && (
                      <>
                        <Button
                          variant="success"
                          size="sm"
                          onClick={() => onUpdateStatus(pm.id, PermohonanStatus.DILULUSKAN, 'Diluluskan Guru Besar.')}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Lulus
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => onUpdateStatus(pm.id, PermohonanStatus.DITOLAK, 'Ditolak.')}
                        >
                          <XCircle className="w-3.5 h-3.5" /> Tolak
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        {/* Transaksi Unit */}
        <Panel className="overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E5EB]">
            <h3 className="text-sm font-bold text-[#1D2433]">Transaksi Kewangan Unit</h3>
          </div>
          {unitTx.length === 0 ? (
            <EmptyState
              title="Tiada transaksi unit"
              description={`Transaksi Buku Tunai yang dipautkan kepada ${currentUnit.nama} akan dipaparkan di sini.`}
            />
          ) : (
            <div className="divide-y divide-[#F1F3F6]">
              {unitTx.map((t) => (
                <div key={t.id} className="px-5 py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#1D2433] truncate">{t.butiran}</div>
                    <div className="num text-[11px] text-[#6E778A]">
                      {formatTarikhRingkas(t.tarikh)} · {t.noRujukan}
                    </div>
                  </div>
                  <div className={`num text-xs font-semibold shrink-0 ${t.terimaan > 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'}`}>
                    {t.terimaan > 0 ? `+${formatRM(t.terimaan)}` : `-${formatRM(t.bayaran)}`}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Permohonan Perbelanjaan — ${currentUnit.nama}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit" form="form-unit-khas">Hantar Permohonan</Button>
          </>
        }
      >
        <form id="form-unit-khas" onSubmit={handleSubmit} className="space-y-4">
          <Field label="Tajuk Permohonan" required>
            <input type="text" value={tajuk} onChange={(e) => setTajuk(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Tujuan & Butiran" required>
            <textarea rows={3} value={tujuan} onChange={(e) => setTujuan(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Anggaran Kos (RM)" required>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={anggaranKos}
              onChange={(e) => setAnggaranKos(e.target.value)}
              className={`${inputCls} num`}
            />
          </Field>
          <Field label="Lampiran (Sebut Harga / Invois / Resit)">
            <div className="space-y-2">
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-dashed border-[#CBD1DC] bg-[#F9FAFB] hover:bg-[#F1F3F6] text-xs font-medium cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#7A1426]" />
                Muat Naik Fail
                <input type="file" onChange={handleUpload} className="hidden" />
              </label>
              {lampiran.map((f) => (
                <div key={f.id} className="text-xs flex justify-between px-3 py-2 border border-[#E2E5EB] rounded">
                  <span className="truncate">{f.name} · {formatFileSize(f.size)}</span>
                  <button
                    type="button"
                    onClick={() => setLampiran((prev) => prev.filter((x) => x.id !== f.id))}
                    className="text-[#B91C1C] cursor-pointer"
                  >
                    Buang
                  </button>
                </div>
              ))}
            </div>
          </Field>
        </form>
      </Modal>
    </div>
  );
}
