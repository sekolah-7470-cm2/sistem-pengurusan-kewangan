import React, { useMemo, useState } from 'react';
import { Plus, Upload, Download, CheckCircle2, XCircle } from 'lucide-react';
import {
  FileAttachmentMeta,
  PermohonanPerbelanjaan,
  PermohonanStatus,
  PortalDatabase,
  UnitType,
  UserAccount,
  UserRole,
} from '../../types/finance';
import { KOD_AKAUN_LIST, PANITIA_LIST, PERMISSIONS } from '../../utils/constants';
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

export function PanitiaPage({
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
  const isKetuaPanitia = user.role === UserRole.KETUA_PANITIA;
  const isAllAdmin = PERMISSIONS.canViewAllFinance(user.role);
  const canSupport = [UserRole.PK_PENTADBIRAN, UserRole.GURU_BESAR].includes(user.role);
  const canApprove = user.role === UserRole.GURU_BESAR;

  const accessiblePanitia = useMemo(() => {
    if (isKetuaPanitia && user.panitiaId) {
      return PANITIA_LIST.filter((p) => p.id === user.panitiaId);
    }
    return [...PANITIA_LIST];
  }, [isKetuaPanitia, user.panitiaId]);

  const [selectedId, setSelectedId] = useState<string>(accessiblePanitia[0]?.id || 'BM');
  const currentPanitia = accessiblePanitia.find((p) => p.id === selectedId) || accessiblePanitia[0];

  const [modalOpen, setModalOpen] = useState(false);
  const [tajuk, setTajuk] = useState('');
  const [tujuan, setTujuan] = useState('');
  const [anggaranKos, setAnggaranKos] = useState('');
  const [kodAkaun, setKodAkaun] = useState<string>(KOD_AKAUN_LIST[0].kod);
  const [peruntukanId, setPeruntukanId] = useState('');
  const [lampiran, setLampiran] = useState<FileAttachmentMeta[]>([]);

  const panitiaPeruntukan = useMemo(
    () =>
      db.peruntukan.filter(
        (p) =>
          p.tahun === fiscalYear &&
          p.unitType === UnitType.PANITIA &&
          p.panitiaId === currentPanitia?.id
      ),
    [db.peruntukan, fiscalYear, currentPanitia]
  );

  const panitiaSpent = useMemo(
    () =>
      db.bukuTunai
        .filter(
          (b) =>
            b.tahun === fiscalYear &&
            b.bayaran > 0 &&
            b.unitType === UnitType.PANITIA &&
            b.panitiaId === currentPanitia?.id
        )
        .reduce((s, b) => s + b.bayaran, 0),
    [db.bukuTunai, fiscalYear, currentPanitia]
  );

  const totalAlloc = panitiaPeruntukan.reduce((s, p) => s + p.jumlahDiterima, 0);
  const balance = totalAlloc - panitiaSpent;

  const permohonanList = useMemo(
    () =>
      db.permohonan
        .filter(
          (pm) =>
            pm.tahun === fiscalYear &&
            pm.unitType === UnitType.PANITIA &&
            pm.panitiaId === currentPanitia?.id
        )
        .sort((a, b) => b.tarikh.localeCompare(a.tarikh)),
    [db.permohonan, fiscalYear, currentPanitia]
  );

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
      onToast('error', 'Sila lengkapkan tajuk, tujuan dan anggaran kos yang sah.');
      return;
    }
    const now = new Date().toISOString();
    const rec: PermohonanPerbelanjaan = {
      id: genId('pmh'),
      tahun: fiscalYear,
      noRujukan: genSequentialNumber('PMH', fiscalYear, db.permohonan.map((p) => p.noRujukan)),
      tarikh: todayISO(),
      unitType: UnitType.PANITIA,
      panitiaId: currentPanitia.id,
      tajuk: tajuk.trim(),
      tujuan: tujuan.trim(),
      anggaranKos: Number(cost.toFixed(2)),
      kodAkaun,
      peruntukanId: peruntukanId || panitiaPeruntukan[0]?.id,
      status: PermohonanStatus.DIHANTAR,
      lampiran,
      dimohonOleh: user.name,
      dimohonOlehId: user.id,
      createdAt: now,
      updatedAt: now,
    };
    onSavePermohonan(rec);
    setModalOpen(false);
    setTajuk('');
    setTujuan('');
    setAnggaranKos('');
    setLampiran([]);
  };

  const statusTone = (s: PermohonanStatus) =>
    s === PermohonanStatus.DILULUSKAN || s === PermohonanStatus.SELESAI
      ? 'green'
      : s === PermohonanStatus.DITOLAK
        ? 'red'
        : s === PermohonanStatus.DISOKONG
          ? 'blue'
          : s === PermohonanStatus.DIHANTAR
            ? 'amber'
            : 'neutral';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pengurusan Panitia"
        description={
          isKetuaPanitia
            ? `Ruang khusus ${currentPanitia?.nama} (akses terhad kepada panitia anda sahaja).`
            : `Pantau peruntukan, permohonan pembelian, sebut harga dan baki setiap panitia bagi tahun ${fiscalYear}.`
        }
        actions={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" />
            Permohonan Pembelian
          </Button>
        }
      />

      {!isKetuaPanitia && (
        <div className="flex flex-wrap gap-1.5">
          {accessiblePanitia.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedId(p.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                selectedId === p.id
                  ? 'bg-[#7A1426] text-white border-[#7A1426]'
                  : 'bg-white text-[#525B6E] border-[#E2E5EB] hover:bg-[#F9FAFB]'
              }`}
            >
              {p.nama.replace('Panitia ', '')}
            </button>
          ))}
        </div>
      )}

      {/* Selected Panitia Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Panel className="p-4">
          <div className="text-xs text-[#525B6E]">Peruntukan {currentPanitia?.nama}</div>
          <div className="mt-1 text-xl font-bold num text-[#1D2433]">{formatRM(totalAlloc)}</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-[#525B6E]">Telah Dibelanjakan</div>
          <div className="mt-1 text-xl font-bold num text-[#1D2433]">{formatRM(panitiaSpent)}</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-[#525B6E]">Baki Peruntukan Semasa</div>
          <div className={`mt-1 text-xl font-bold num ${balance < 0 ? 'text-[#B91C1C]' : 'text-[#7A1426]'}`}>
            {formatRM(balance)}
          </div>
        </Panel>
      </div>

      {/* Permohonan List */}
      <Panel className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E5EB]">
          <h2 className="text-sm font-bold text-[#1D2433]">
            Rekod Permohonan Pembelian & Cadangan Perbelanjaan — {currentPanitia?.nama}
          </h2>
        </div>
        {permohonanList.length === 0 ? (
          <EmptyState
            title="Belum ada permohonan panitia"
            description="Kemukakan cadangan perbelanjaan beserta sebut harga, invois atau resit sokongan."
            action={<Button onClick={() => setModalOpen(true)}>Buat Permohonan Baharu</Button>}
          />
        ) : (
          <div className="divide-y divide-[#F1F3F6]">
            {permohonanList.map((pm) => (
              <div key={pm.id} className="p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="num font-semibold text-[#7A1426]">{pm.noRujukan}</span>
                    <span aria-hidden="true">·</span>
                    <span className="num text-[#6E778A]">{formatTarikhRingkas(pm.tarikh)}</span>
                    <span aria-hidden="true">·</span>
                    <StatusText label={PERMOHONAN_STATUS_META[pm.status].label} tone={statusTone(pm.status)} />
                    {pm.isDemo && <span className="text-[11px] text-[#6E778A]">· Data Demo</span>}
                  </div>
                  <div className="text-sm font-bold text-[#1D2433]">{pm.tajuk}</div>
                  <p className="text-xs text-[#525B6E]">{pm.tujuan}</p>
                  <div className="text-[11px] text-[#6E778A]">
                    Dimohon oleh: {pm.dimohonOleh} · Kod: <span className="num">{pm.kodAkaun}</span>
                    {pm.catatanPengulas && ` · Catatan: ${pm.catatanPengulas}`}
                  </div>
                  {pm.lampiran.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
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
                </div>
                <div className="flex flex-col sm:items-end gap-2 shrink-0">
                  <div className="text-lg font-bold num text-[#1D2433]">{formatRM(pm.anggaranKos)}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {canSupport && pm.status === PermohonanStatus.DIHANTAR && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onUpdateStatus(pm.id, PermohonanStatus.DISOKONG, 'Disokong untuk kelulusan.')}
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
                          onClick={() => onUpdateStatus(pm.id, PermohonanStatus.DITOLAK, 'Perlu semakan semula.')}
                        >
                          <XCircle className="w-3.5 h-3.5" /> Tolak
                        </Button>
                      </>
                    )}
                    {isAllAdmin && pm.status === PermohonanStatus.DILULUSKAN && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onUpdateStatus(pm.id, PermohonanStatus.SELESAI, 'Perolehan selesai.')}
                      >
                        Tandakan Selesai
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Permohonan Pembelian — ${currentPanitia?.nama}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit" form="form-permohonan-panitia">Hantar Permohonan</Button>
          </>
        }
      >
        <form id="form-permohonan-panitia" onSubmit={handleSubmit} className="space-y-4">
          <Field label="Tajuk Permohonan / Program" required>
            <input type="text" value={tajuk} onChange={(e) => setTajuk(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Tujuan & Justifikasi Perbelanjaan" required>
            <textarea rows={3} value={tujuan} onChange={(e) => setTujuan(e.target.value)} className={inputCls} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            <Field label="Kod Akaun">
              <select value={kodAkaun} onChange={(e) => setKodAkaun(e.target.value)} className={selectCls}>
                {KOD_AKAUN_LIST.map((k) => (
                  <option key={k.kod} value={k.kod}>{k.kod} — {k.nama}</option>
                ))}
              </select>
            </Field>
          </div>
          {panitiaPeruntukan.length > 0 && (
            <Field label="Peruntukan Berkaitan">
              <select value={peruntukanId} onChange={(e) => setPeruntukanId(e.target.value)} className={selectCls}>
                {panitiaPeruntukan.map((p) => (
                  <option key={p.id} value={p.id}>{p.kodPeruntukan} — {formatRM(p.jumlahDiterima)}</option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Muat Naik Sebut Harga / Invois / Resit">
            <div className="space-y-2">
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-dashed border-[#CBD1DC] bg-[#F9FAFB] hover:bg-[#F1F3F6] text-xs font-medium cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#7A1426]" />
                Pilih Fail Sokongan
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
        </form>
      </Modal>
    </div>
  );
}
