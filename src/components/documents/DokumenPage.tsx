import React, { useMemo, useState } from 'react';
import { Upload, Download, Trash2, Search, FolderOpen } from 'lucide-react';
import {
  DokumenKewangan,
  PortalDatabase,
  UnitType,
  UserAccount,
} from '../../types/finance';
import { DOKUMEN_KATEGORI_LIST, PERMISSIONS } from '../../utils/constants';
import { formatFileSize, formatTarikhRingkas, genId, todayISO } from '../../utils/format';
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

export function DokumenPage({
  db,
  user,
  fiscalYear,
  onAddDokumen,
  onDeleteDokumen,
  onToast,
}: {
  db: PortalDatabase;
  user: UserAccount;
  fiscalYear: number;
  onAddDokumen: (doc: DokumenKewangan) => void;
  onDeleteDokumen: (id: string) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}) {
  const canDelete = PERMISSIONS.canDeleteDocuments(user.role);
  const [selectedKategori, setSelectedKategori] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [tajuk, setTajuk] = useState('');
  const [kategori, setKategori] = useState<string>(DOKUMEN_KATEGORI_LIST[0]);
  const [noRujukan, setNoRujukan] = useState('');
  const [tarikhDokumen, setTarikhDokumen] = useState(todayISO());
  const [unitType, setUnitType] = useState<UnitType>(UnitType.PENTADBIRAN);
  const [catatan, setCatatan] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.dokumen
      .filter((d) => d.tahun === fiscalYear)
      .filter((d) => selectedKategori === 'ALL' || d.kategori === selectedKategori)
      .filter(
        (d) =>
          !q ||
          `${d.tajuk} ${d.kategori} ${d.noRujukan || ''} ${d.file.name} ${d.catatan || ''}`
            .toLowerCase()
            .includes(q)
      )
      .sort((a, b) => b.tarikhDokumen.localeCompare(a.tarikhDokumen));
  }, [db.dokumen, fiscalYear, selectedKategori, search]);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of db.dokumen) {
      if (d.tahun === fiscalYear) {
        map.set(d.kategori, (map.get(d.kategori) || 0) + 1);
      }
    }
    return map;
  }, [db.dokumen, fiscalYear]);

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tajuk.trim() || !selectedFile) {
      onToast('error', 'Sila isi Tajuk Dokumen dan pilih fail untuk dimuat naik.');
      return;
    }
    if (selectedFile.size > 10 * 1024 * 1024) {
      onToast('error', 'Saiz fail melebihi had 10 MB.');
      return;
    }
    const fileId = genId('file');
    await saveFileBlob(fileId, selectedFile);
    onAddDokumen({
      id: genId('doc'),
      tahun: fiscalYear,
      tajuk: tajuk.trim(),
      kategori,
      noRujukan: noRujukan.trim() || undefined,
      tarikhDokumen,
      unitType,
      catatan: catatan.trim() || undefined,
      file: {
        id: fileId,
        name: selectedFile.name,
        size: selectedFile.size,
        mimeType: selectedFile.type || 'application/octet-stream',
        uploadedAt: new Date().toISOString(),
        uploadedBy: user.name,
      },
      createdBy: user.name,
      createdAt: new Date().toISOString(),
    });
    setModalOpen(false);
    setTajuk('');
    setNoRujukan('');
    setCatatan('');
    setSelectedFile(null);
  };

  const handleDownload = async (d: DokumenKewangan) => {
    const blob = await getFileBlob(d.file.id);
    if (!blob) {
      onToast('error', 'Fail tidak ditemui dalam storan tempatan.');
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = d.file.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pusat Dokumen Kewangan"
        description={`Arkib digital dokumen rasmi mengikut 11 kategori kewangan KPM bagi tahun ${fiscalYear}.`}
        actions={
          <Button onClick={() => setModalOpen(true)}>
            <Upload className="w-4 h-4" />
            Muat Naik Dokumen
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Category list */}
        <Panel className="lg:col-span-4 xl:col-span-3 p-3 h-fit">
          <div className="px-2.5 py-2 text-xs font-bold text-[#1D2433]">Kategori Dokumen</div>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => setSelectedKategori('ALL')}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-md text-xs font-medium cursor-pointer ${
                selectedKategori === 'ALL'
                  ? 'bg-[#FCF4F5] text-[#7A1426]'
                  : 'text-[#525B6E] hover:bg-[#F1F3F6]'
              }`}
            >
              <span>Semua Kategori</span>
              <span className="num">
                {db.dokumen.filter((d) => d.tahun === fiscalYear).length}
              </span>
            </button>
            {DOKUMEN_KATEGORI_LIST.map((kat) => (
              <button
                key={kat}
                type="button"
                onClick={() => setSelectedKategori(kat)}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs font-medium text-left cursor-pointer ${
                  selectedKategori === kat
                    ? 'bg-[#FCF4F5] text-[#7A1426]'
                    : 'text-[#525B6E] hover:bg-[#F1F3F6]'
                }`}
              >
                <span className="truncate">{kat}</span>
                <span className="num shrink-0">{counts.get(kat) || 0}</span>
              </button>
            ))}
          </div>
        </Panel>

        {/* Document table */}
        <Panel className="lg:col-span-8 xl:col-span-9 overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E5EB] flex items-center gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#6E778A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari tajuk dokumen, no. rujukan atau nama fail..."
                className={`${inputCls} pl-9`}
              />
            </div>
          </div>

          {rows.length === 0 ? (
            <EmptyState
              icon={<FolderOpen className="w-5 h-5" />}
              title="Tiada dokumen dalam kategori ini"
              description="Muat naik surat menyurat, pekeliling, sebut harga, invois, resit atau laporan untuk simpanan digital sekolah."
              action={<Button onClick={() => setModalOpen(true)}>Muat Naik Dokumen</Button>}
            />
          ) : (
            <div className="divide-y divide-[#F1F3F6]">
              {rows.map((d) => (
                <div key={d.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-[#F9FAFB]">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#1D2433] truncate">{d.tajuk}</div>
                    <div className="text-[11px] text-[#6E778A] mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span>{d.kategori}</span>
                      {d.noRujukan && (
                        <>
                          <span>·</span>
                          <span className="num">{d.noRujukan}</span>
                        </>
                      )}
                      <span>·</span>
                      <span className="num">{formatTarikhRingkas(d.tarikhDokumen)}</span>
                      <span>·</span>
                      <span>{formatFileSize(d.file.size)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button variant="secondary" size="sm" onClick={() => handleDownload(d)}>
                      <Download className="w-3.5 h-3.5" /> Muat Turun
                    </Button>
                    {(canDelete || d.createdBy === user.name) && (
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Padam dokumen "${d.tajuk}"?`)) onDeleteDokumen(d.id);
                        }}
                        className="p-2 text-[#525B6E] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded cursor-pointer"
                        aria-label="Padam dokumen"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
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
        title="Muat Naik Dokumen Kewangan"
        subtitle="Fail disimpan dengan selamat dalam storan digital pelayar (maks. 10 MB)."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit" form="form-dokumen">Simpan Dokumen</Button>
          </>
        }
      >
        <form id="form-dokumen" onSubmit={handleUploadSubmit} className="space-y-4">
          <Field label="Tajuk Dokumen" required>
            <input type="text" value={tajuk} onChange={(e) => setTajuk(e.target.value)} className={inputCls} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Kategori Dokumen" required>
              <select value={kategori} onChange={(e) => setKategori(e.target.value)} className={selectCls}>
                {DOKUMEN_KATEGORI_LIST.map((kat) => (
                  <option key={kat} value={kat}>{kat}</option>
                ))}
              </select>
            </Field>
            <Field label="Tarikh Dokumen" required>
              <input type="date" value={tarikhDokumen} onChange={(e) => setTarikhDokumen(e.target.value)} className={inputCls} />
            </Field>
            <Field label="Nombor Rujukan">
              <input type="text" value={noRujukan} onChange={(e) => setNoRujukan(e.target.value)} className={`${inputCls} num`} />
            </Field>
            <Field label="Unit Berkaitan">
              <select value={unitType} onChange={(e) => setUnitType(e.target.value as UnitType)} className={selectCls}>
                <option value={UnitType.PENTADBIRAN}>Pentadbiran Am</option>
                <option value={UnitType.PANITIA}>Panitia</option>
                <option value={UnitType.PSS}>PSS</option>
                <option value={UnitType.PRASEKOLAH}>Prasekolah</option>
                <option value={UnitType.PPKI}>PPKI</option>
                <option value={UnitType.HEM}>HEM</option>
                <option value={UnitType.KOKURIKULUM}>Kokurikulum</option>
              </select>
            </Field>
          </div>
          <Field label="Pilih Fail" required>
            <input
              type="file"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-[#525B6E] file:mr-3 file:px-3 file:py-2 file:rounded-md file:border-0 file:bg-[#7A1426] file:text-white file:text-xs file:font-semibold hover:file:bg-[#540D1B] cursor-pointer"
            />
          </Field>
          <Field label="Catatan">
            <textarea rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} className={inputCls} />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
