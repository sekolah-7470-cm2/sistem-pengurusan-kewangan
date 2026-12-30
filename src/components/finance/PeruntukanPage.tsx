import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Upload, Download, Search } from 'lucide-react';
import {
  FileAttachmentMeta,
  Peruntukan,
  PortalDatabase,
  UnitType,
  UserAccount,
} from '../../types/finance';
import {
  JENIS_PERUNTUKAN_LIST,
  KOD_AKAUN_LIST,
  PANITIA_LIST,
  PERMISSIONS,
} from '../../utils/constants';
import {
  formatFileSize,
  formatRM,
  formatTarikhRingkas,
  genId,
  getUnitLabel,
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
} from '../ui/Primitives';

export function PeruntukanPage({
  db,
  user,
  fiscalYear,
  onSave,
  onDelete,
  onToast,
}: {
  db: PortalDatabase;
  user: UserAccount;
  fiscalYear: number;
  onSave: (item: Peruntukan, isNew: boolean) => void;
  onDelete: (id: string) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}) {
  const canManage = PERMISSIONS.canManageFinance(user.role);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Peruntukan | null>(null);

  const [jenis, setJenis] = useState<string>(JENIS_PERUNTUKAN_LIST[0]);
  const [kodPeruntukan, setKodPeruntukan] = useState('');
  const [kodAkaun, setKodAkaun] = useState<string>(KOD_AKAUN_LIST[0].kod);
  const [tarikhPenerimaan, setTarikhPenerimaan] = useState(todayISO());
  const [jumlahDiterima, setJumlahDiterima] = useState('');
  const [unitType, setUnitType] = useState<UnitType>(UnitType.PENTADBIRAN);
  const [panitiaId, setPanitiaId] = useState<string>(PANITIA_LIST[0].id);
  const [catatan, setCatatan] = useState('');
  const [lampiran, setLampiran] = useState<FileAttachmentMeta[]>([]);

  const spentByPeruntukan = useMemo(() => {
    const map = new Map<string, number>();
    for (const bt of db.bukuTunai) {
      if (bt.tahun === fiscalYear && bt.bayaran > 0 && bt.peruntukanId) {
        map.set(bt.peruntukanId, (map.get(bt.peruntukanId) || 0) + bt.bayaran);
      }
    }
    return map;
  }, [db.bukuTunai, fiscalYear]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.peruntukan
      .filter((p) => p.tahun === fiscalYear)
      .filter(
        (p) =>
          !q ||
          `${p.kodPeruntukan} ${p.jenis} ${p.kodAkaun} ${getUnitLabel(p.unitType, p.panitiaId)} ${p.catatan || ''}`
            .toLowerCase()
            .includes(q)
      )
      .sort((a, b) => b.tarikhPenerimaan.localeCompare(a.tarikhPenerimaan));
  }, [db.peruntukan, fiscalYear, search]);

  const totalDiterima = rows.reduce((s, r) => s + r.jumlahDiterima, 0);
  const totalDibelanjakan = rows.reduce((s, r) => s + (spentByPeruntukan.get(r.id) || 0), 0);
  const totalBaki = totalDiterima - totalDibelanjakan;

  const openAdd = () => {
    setEditing(null);
    setJenis(JENIS_PERUNTUKAN_LIST[0]);
    setKodPeruntukan('');
    setKodAkaun(KOD_AKAUN_LIST[0].kod);
    setTarikhPenerimaan(todayISO());
    setJumlahDiterima('');
    setUnitType(UnitType.PENTADBIRAN);
    setPanitiaId(PANITIA_LIST[0].id);
    setCatatan('');
    setLampiran([]);
    setModalOpen(true);
  };

  const openEdit = (p: Peruntukan) => {
    setEditing(p);
    setJenis(p.jenis);
    setKodPeruntukan(p.kodPeruntukan);
    setKodAkaun(p.kodAkaun);
    setTarikhPenerimaan(p.tarikhPenerimaan);
    setJumlahDiterima(String(p.jumlahDiterima));
    setUnitType(p.unitType);
    setPanitiaId(p.panitiaId || PANITIA_LIST[0].id);
    setCatatan(p.catatan || '');
    setLampiran(p.lampiran || []);
    setModalOpen(true);
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
    onToast('success', `Dokumen "${file.name}" dimuat naik.`);
    e.target.value = '';
  };

  const downloadAttachment = async (meta: FileAttachmentMeta) => {
    const blob = await getFileBlob(meta.id);
    if (!blob) {
      onToast('error', 'Fail tidak ditemui dalam storan tempatan.');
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
    const amount = Number(jumlahDiterima);
    if (!kodPeruntukan.trim() || !Number.isFinite(amount) || amount <= 0) {
      onToast('error', 'Sila lengkapkan Kod Peruntukan dan Jumlah Diterima yang sah.');
      return;
    }
    const now = new Date().toISOString();
    const record: Peruntukan = {
      id: editing ? editing.id : genId('per'),
      tahun: fiscalYear,
      jenis,
      kodPeruntukan: kodPeruntukan.trim().toUpperCase(),
      kodAkaun,
      tarikhPenerimaan,
      jumlahDiterima: amount,
      unitType,
      panitiaId: unitType === UnitType.PANITIA ? panitiaId : undefined,
      catatan: catatan.trim() || undefined,
      lampiran,
      createdBy: editing ? editing.createdBy : user.name,
      createdAt: editing ? editing.createdAt : now,
      updatedAt: now,
      isDemo: editing?.isDemo,
    };
    onSave(record, !editing);
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Maklumat Peruntukan"
        description={`Pengurusan peruntukan rasmi sekolah mengikut tahun kewangan ${fiscalYear}, kod akaun dan baki semasa.`}
        actions={
          canManage ? (
            <Button onClick={openAdd}>
              <Plus className="w-4 h-4" />
              Tambah Peruntukan
            </Button>
          ) : undefined
        }
      />

      {/* Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Panel className="p-4">
          <div className="text-xs text-[#525B6E]">Jumlah Diterima ({fiscalYear})</div>
          <div className="mt-1 text-xl font-bold num text-[#1D2433]">{formatRM(totalDiterima)}</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-[#525B6E]">Jumlah Dibelanjakan</div>
          <div className="mt-1 text-xl font-bold num text-[#1D2433]">{formatRM(totalDibelanjakan)}</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-[#525B6E]">Baki Peruntukan</div>
          <div className={`mt-1 text-xl font-bold num ${totalBaki < 0 ? 'text-[#B91C1C]' : 'text-[#7A1426]'}`}>
            {formatRM(totalBaki)}
          </div>
        </Panel>
      </div>

      <Panel className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E5EB] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#6E778A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kod, jenis peruntukan atau unit..."
              className={`${inputCls} pl-9`}
            />
          </div>
          <span className="text-xs text-[#6E778A] num">{rows.length} rekod</span>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            title="Belum ada rekod peruntukan"
            description={`Tambah rekod peruntukan tahun kewangan ${fiscalYear} untuk mula menjejak baki dan perbelanjaan.`}
            action={canManage ? <Button onClick={openAdd}>Tambah Peruntukan Pertama</Button> : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F9FAFB] border-b border-[#E2E5EB] text-left text-xs font-semibold text-[#525B6E]">
                  <th className="px-4 py-3">Kod / Jenis</th>
                  <th className="px-4 py-3">Unit / Panitia</th>
                  <th className="px-4 py-3">Tarikh Terima</th>
                  <th className="px-4 py-3 text-right">Diterima</th>
                  <th className="px-4 py-3 text-right">Dibelanjakan</th>
                  <th className="px-4 py-3 text-right">Baki</th>
                  <th className="px-4 py-3">Lampiran</th>
                  {canManage && <th className="px-4 py-3 text-right">Tindakan</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3F6]">
                {rows.map((p) => {
                  const spent = spentByPeruntukan.get(p.id) || 0;
                  const balance = p.jumlahDiterima - spent;
                  return (
                    <tr key={p.id} className="hover:bg-[#F9FAFB]">
                      <td className="px-4 py-3">
                        <div className="num text-xs font-semibold text-[#7A1426]">
                          {p.kodPeruntukan}
                          {p.isDemo && (
                            <span className="ml-2 font-sans text-[10px] text-[#6E778A]">· Data Demo</span>
                          )}
                        </div>
                        <div className="text-xs text-[#1D2433] mt-0.5">{p.jenis}</div>
                        <div className="text-[11px] text-[#6E778A] num">{p.kodAkaun}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#1D2433]">
                        {getUnitLabel(p.unitType, p.panitiaId)}
                      </td>
                      <td className="px-4 py-3 num text-xs text-[#525B6E]">
                        {formatTarikhRingkas(p.tarikhPenerimaan)}
                      </td>
                      <td className="px-4 py-3 num text-xs text-right font-medium text-[#1D2433]">
                        {formatRM(p.jumlahDiterima)}
                      </td>
                      <td className="px-4 py-3 num text-xs text-right text-[#525B6E]">
                        {formatRM(spent)}
                      </td>
                      <td className={`px-4 py-3 num text-xs text-right font-semibold ${balance < 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'}`}>
                        {formatRM(balance)}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {(p.lampiran || []).length === 0 ? (
                          <span className="text-[#8A93A5]">-</span>
                        ) : (
                          <div className="flex flex-col gap-1">
                            {(p.lampiran || []).map((f) => (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => downloadAttachment(f)}
                                className="inline-flex items-center gap-1 text-[#7A1426] hover:underline text-left cursor-pointer"
                              >
                                <Download className="w-3 h-3 shrink-0" />
                                <span className="truncate max-w-[140px]">{f.name}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </td>
                      {canManage && (
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              className="p-1.5 text-[#525B6E] hover:text-[#1D2433] hover:bg-[#F1F3F6] rounded cursor-pointer"
                              aria-label="Edit peruntukan"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (confirm(`Padam peruntukan ${p.kodPeruntukan}?`)) onDelete(p.id);
                              }}
                              className="p-1.5 text-[#525B6E] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded cursor-pointer"
                              aria-label="Padam peruntukan"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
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
        title={editing ? 'Kemaskini Maklumat Peruntukan' : 'Tambah Peruntukan Baharu'}
        subtitle={`Tahun Kewangan ${fiscalYear}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit" form="form-peruntukan">Simpan Rekod</Button>
          </>
        }
      >
        <form id="form-peruntukan" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Jenis Peruntukan" required>
              <select value={jenis} onChange={(e) => setJenis(e.target.value)} className={selectCls}>
                {JENIS_PERUNTUKAN_LIST.map((j) => (
                  <option key={j} value={j}>{j}</option>
                ))}
              </select>
            </Field>
            <Field label="Kod Peruntukan" required>
              <input
                type="text"
                value={kodPeruntukan}
                onChange={(e) => setKodPeruntukan(e.target.value)}
                placeholder="cth. PCG/BM/2026"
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
            <Field label="Tarikh Penerimaan" required>
              <input
                type="date"
                value={tarikhPenerimaan}
                onChange={(e) => setTarikhPenerimaan(e.target.value)}
                className={inputCls}
              />
            </Field>
            <Field label="Jumlah Diterima (RM)" required>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={jumlahDiterima}
                onChange={(e) => setJumlahDiterima(e.target.value)}
                placeholder="0.00"
                className={`${inputCls} num`}
              />
            </Field>
            <Field label="Agihan Unit / Bahagian" required>
              <select
                value={unitType}
                onChange={(e) => setUnitType(e.target.value as UnitType)}
                className={selectCls}
              >
                <option value={UnitType.PENTADBIRAN}>Pentadbiran Am</option>
                <option value={UnitType.PANITIA}>Panitia Mata Pelajaran</option>
                <option value={UnitType.PSS}>Pusat Sumber Sekolah (GPM)</option>
                <option value={UnitType.PRASEKOLAH}>Prasekolah</option>
                <option value={UnitType.PPKI}>PPKI</option>
                <option value={UnitType.HEM}>Hal Ehwal Murid (HEM)</option>
                <option value={UnitType.KOKURIKULUM}>Kokurikulum</option>
              </select>
            </Field>
          </div>

          {unitType === UnitType.PANITIA && (
            <Field label="Pilih Panitia" required>
              <select value={panitiaId} onChange={(e) => setPanitiaId(e.target.value)} className={selectCls}>
                {PANITIA_LIST.map((p) => (
                  <option key={p.id} value={p.id}>{p.nama} ({p.kod})</option>
                ))}
              </select>
            </Field>
          )}

          <Field label="Catatan">
            <textarea
              rows={2}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Rujukan surat kelulusan atau catatan tambahan..."
              className={inputCls}
            />
          </Field>

          <Field label="Dokumen Sokongan (Surat Kelulusan / Penyata)">
            <div className="space-y-2">
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-dashed border-[#CBD1DC] bg-[#F9FAFB] hover:bg-[#F1F3F6] text-xs font-medium text-[#1D2433] cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#7A1426]" />
                Muat Naik Fail (PDF / Imej, maks. 10 MB)
                <input type="file" onChange={handleFile} className="hidden" />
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
