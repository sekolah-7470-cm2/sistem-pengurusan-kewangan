import React, { useMemo, useState } from 'react';
import { Plus, FileDown } from 'lucide-react';
import {
  AuditFindingStatus,
  PortalDatabase,
  SenaraiSemakAudit,
  TeguranAudit,
  UserAccount,
} from '../../types/finance';
import { PERMISSIONS, ROLE_LABELS } from '../../utils/constants';
import {
  AUDIT_STATUS_META,
  formatTarikhMasa,
  formatTarikhRingkas,
  genId,
  genSequentialNumber,
  todayISO,
} from '../../utils/format';
import { exportGenericReportPDF } from '../../services/exports';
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

export function AuditPage({
  db,
  user,
  fiscalYear,
  logoDataUrl,
  onSaveChecklist,
  onSaveTeguran,
  onToast,
}: {
  db: PortalDatabase;
  user: UserAccount;
  fiscalYear: number;
  logoDataUrl: string | null;
  onSaveChecklist: (item: SenaraiSemakAudit) => void;
  onSaveTeguran: (item: TeguranAudit, isNew: boolean) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}) {
  const canManage = PERMISSIONS.canManageAudit(user.role);
  const [tab, setTab] = useState<'semak' | 'teguran' | 'trail'>('semak');
  const [chkOpen, setChkOpen] = useState(false);
  const [tgrOpen, setTgrOpen] = useState(false);
  const [editingTgr, setEditingTgr] = useState<TeguranAudit | null>(null);

  // Checklist form
  const [perkara, setPerkara] = useState('');
  const [kategori, setKategori] = useState('Buku Tunai & Bank');
  const [chkStatus, setChkStatus] = useState<SenaraiSemakAudit['status']>('BELUM_DISEMAK');
  const [chkCatatan, setChkCatatan] = useState('');

  // Teguran form
  const [tajuk, setTajuk] = useState('');
  const [butiranTeguran, setButiranTeguran] = useState('');
  const [tindakanPembetulan, setTindakanPembetulan] = useState('');
  const [tgrStatus, setTgrStatus] = useState<AuditFindingStatus>(AuditFindingStatus.TERBUKA);
  const [tahapRisiko, setTahapRisiko] = useState<'RENDAH' | 'SEDERHANA' | 'TINGGI'>('SEDERHANA');
  const [pegawai, setPegawai] = useState('');
  const [tarikhTindakan, setTarikhTindakan] = useState('');

  const checklist = useMemo(
    () => db.senaraiSemakAudit.filter((c) => c.tahun === fiscalYear),
    [db.senaraiSemakAudit, fiscalYear]
  );

  const teguran = useMemo(
    () =>
      db.teguranAudit
        .filter((t) => t.tahun === fiscalYear)
        .sort((a, b) => b.tarikhTeguran.localeCompare(a.tarikhTeguran)),
    [db.teguranAudit, fiscalYear]
  );

  const openAddTeguran = () => {
    setEditingTgr(null);
    setTajuk('');
    setButiranTeguran('');
    setTindakanPembetulan('');
    setTgrStatus(AuditFindingStatus.TERBUKA);
    setTahapRisiko('SEDERHANA');
    setPegawai('');
    setTarikhTindakan('');
    setTgrOpen(true);
  };

  const openEditTeguran = (t: TeguranAudit) => {
    setEditingTgr(t);
    setTajuk(t.tajuk);
    setButiranTeguran(t.butiranTeguran);
    setTindakanPembetulan(t.tindakanPembetulan);
    setTgrStatus(t.status);
    setTahapRisiko(t.tahapRisiko);
    setPegawai(t.pegawaiBertanggungjawab);
    setTarikhTindakan(t.tarikhTindakan || '');
    setTgrOpen(true);
  };

  const submitChecklist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!perkara.trim()) {
      onToast('error', 'Sila masukkan perkara semakan.');
      return;
    }
    onSaveChecklist({
      id: genId('chk'),
      tahun: fiscalYear,
      perkara: perkara.trim(),
      kategori,
      status: chkStatus,
      catatan: chkCatatan.trim() || undefined,
      pegawai: user.name,
      tarikhSemakan: todayISO(),
    });
    setChkOpen(false);
    setPerkara('');
    setChkCatatan('');
  };

  const submitTeguran = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tajuk.trim() || !butiranTeguran.trim() || !pegawai.trim()) {
      onToast('error', 'Sila lengkapkan tajuk, butiran teguran dan pegawai bertanggungjawab.');
      return;
    }
    const now = new Date().toISOString();
    onSaveTeguran(
      {
        id: editingTgr ? editingTgr.id : genId('tgr'),
        tahun: fiscalYear,
        noRujukan: editingTgr
          ? editingTgr.noRujukan
          : genSequentialNumber('AUD', fiscalYear, db.teguranAudit.map((x) => x.noRujukan)),
        tarikhTeguran: editingTgr ? editingTgr.tarikhTeguran : todayISO(),
        tajuk: tajuk.trim(),
        butiranTeguran: butiranTeguran.trim(),
        tindakanPembetulan: tindakanPembetulan.trim(),
        status: tgrStatus,
        tarikhTindakan: tarikhTindakan || undefined,
        pegawaiBertanggungjawab: pegawai.trim(),
        tahapRisiko,
        createdBy: editingTgr ? editingTgr.createdBy : user.name,
        createdAt: editingTgr ? editingTgr.createdAt : now,
        updatedAt: now,
        isDemo: editingTgr?.isDemo,
      },
      !editingTgr
    );
    setTgrOpen(false);
  };

  const exportMonitoringPDF = () => {
    exportGenericReportPDF(
      'Laporan Pemantauan & Teguran Audit',
      `Tahun Kewangan ${fiscalYear}`,
      ['No. Rujukan', 'Tarikh', 'Tajuk Teguran', 'Risiko', 'Pegawai', 'Status'],
      teguran.map((t) => [
        t.noRujukan,
        formatTarikhRingkas(t.tarikhTeguran),
        t.tajuk,
        t.tahapRisiko,
        t.pegawaiBertanggungjawab,
        AUDIT_STATUS_META[t.status].label,
      ]),
      db.schoolProfile,
      logoDataUrl,
      `Laporan_Audit_SK_Bahang_${fiscalYear}`
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit & Pemantauan"
        description={`Senarai semak dokumen kewangan, rekod teguran audit, tindakan pembetulan dan log aktiviti pengguna (${fiscalYear}).`}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={exportMonitoringPDF}>
              <FileDown className="w-3.5 h-3.5" /> Laporan Pemantauan PDF
            </Button>
            {canManage && tab === 'semak' && (
              <Button size="sm" onClick={() => setChkOpen(true)}>
                <Plus className="w-4 h-4" /> Tambah Semakan
              </Button>
            )}
            {canManage && tab === 'teguran' && (
              <Button size="sm" onClick={openAddTeguran}>
                <Plus className="w-4 h-4" /> Rekod Teguran
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap gap-1 p-1 bg-[#EAECEF] rounded-lg w-fit">
        {(
          [
            ['semak', `Senarai Semak (${checklist.length})`],
            ['teguran', `Teguran Audit (${teguran.length})`],
            ['trail', `Audit Trail (${db.auditTrail.length})`],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => setTab(val)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
              tab === val ? 'bg-white text-[#1D2433] shadow-sm' : 'text-[#525B6E] hover:text-[#1D2433]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'semak' && (
        <Panel className="overflow-hidden">
          {checklist.length === 0 ? (
            <EmptyState
              title="Tiada senarai semak audit"
              description="Tambah perkara semakan dokumen kewangan untuk pemantauan pematuhan berkala."
              action={canManage ? <Button onClick={() => setChkOpen(true)}>Tambah Perkara Semakan</Button> : undefined}
            />
          ) : (
            <div className="divide-y divide-[#F1F3F6]">
              {checklist.map((c) => (
                <div key={c.id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-[#6E778A]">
                      {c.kategori} · {c.pegawai} · <span className="num">{formatTarikhRingkas(c.tarikhSemakan)}</span>
                      {c.isDemo && ' · Data Demo'}
                    </div>
                    <div className="text-sm font-medium text-[#1D2433] mt-0.5">{c.perkara}</div>
                    {c.catatan && <div className="text-xs text-[#525B6E] mt-0.5">{c.catatan}</div>}
                  </div>
                  <div className="shrink-0">
                    {canManage ? (
                      <select
                        value={c.status}
                        onChange={(e) =>
                          onSaveChecklist({
                            ...c,
                            status: e.target.value as SenaraiSemakAudit['status'],
                            pegawai: user.name,
                            tarikhSemakan: todayISO(),
                          })
                        }
                        className={`${selectCls} text-xs py-1.5`}
                      >
                        <option value="BELUM_DISEMAK">Belum Disemak</option>
                        <option value="PERLU_TINDAKAN">Perlu Tindakan</option>
                        <option value="LENGKAP">Lengkap</option>
                      </select>
                    ) : (
                      <StatusText
                        label={
                          c.status === 'LENGKAP'
                            ? 'Lengkap'
                            : c.status === 'PERLU_TINDAKAN'
                              ? 'Perlu Tindakan'
                              : 'Belum Disemak'
                        }
                        tone={c.status === 'LENGKAP' ? 'green' : c.status === 'PERLU_TINDAKAN' ? 'amber' : 'neutral'}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      {tab === 'teguran' && (
        <Panel className="overflow-hidden">
          {teguran.length === 0 ? (
            <EmptyState
              title="Tiada rekod teguran audit"
              description="Rekod sebarang teguran audit dalaman atau luar bersama tindakan pembetulan dan pegawai bertanggungjawab."
              action={canManage ? <Button onClick={openAddTeguran}>Rekod Teguran Baharu</Button> : undefined}
            />
          ) : (
            <div className="divide-y divide-[#F1F3F6]">
              {teguran.map((t) => (
                <div key={t.id} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-[#6E778A] flex flex-wrap items-center gap-1.5">
                        <span className="num font-semibold text-[#7A1426]">{t.noRujukan}</span>
                        <span>·</span>
                        <span className="num">{formatTarikhRingkas(t.tarikhTeguran)}</span>
                        <span>·</span>
                        <span className="font-semibold">Risiko: {t.tahapRisiko}</span>
                        <span>·</span>
                        <StatusText
                          label={AUDIT_STATUS_META[t.status].label}
                          tone={
                            t.status === AuditFindingStatus.DITUTUP
                              ? 'green'
                              : t.status === AuditFindingStatus.TERBUKA
                                ? 'red'
                                : t.status === AuditFindingStatus.DALAM_TINDAKAN
                                  ? 'amber'
                                  : 'blue'
                          }
                        />
                      </div>
                      <h3 className="text-sm font-bold text-[#1D2433] mt-1">{t.tajuk}</h3>
                    </div>
                    {canManage && (
                      <Button variant="secondary" size="sm" onClick={() => openEditTeguran(t)}>
                        Kemaskini Tindakan
                      </Button>
                    )}
                  </div>
                  <p className="text-xs text-[#525B6E]">{t.butiranTeguran}</p>
                  <div className="text-xs text-[#1D2433] bg-[#F9FAFB] border border-[#E2E5EB] rounded-md p-3">
                    <span className="font-semibold">Tindakan Pembetulan: </span>
                    {t.tindakanPembetulan || 'Belum direkodkan.'}
                    <div className="text-[11px] text-[#6E778A] mt-1">
                      Pegawai: {t.pegawaiBertanggungjawab}
                      {t.tarikhTindakan && ` · Tarikh Tindakan: ${formatTarikhRingkas(t.tarikhTindakan)}`}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      {tab === 'trail' && (
        <Panel className="overflow-hidden">
          {db.auditTrail.length === 0 ? (
            <EmptyState
              title="Tiada log aktiviti lagi"
              description="Setiap tindakan tambah, kemas kini, kelulusan, penolakan dan perubahan sistem akan direkodkan secara automatik."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F9FAFB] border-b border-[#E2E5EB] text-left font-semibold text-[#525B6E]">
                  <tr>
                    <th className="px-4 py-3">Masa</th>
                    <th className="px-4 py-3">Pengguna & Peranan</th>
                    <th className="px-4 py-3">Modul</th>
                    <th className="px-4 py-3">Tindakan</th>
                    <th className="px-4 py-3">Butiran</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3F6]">
                  {db.auditTrail.slice(0, 120).map((log) => (
                    <tr key={log.id} className="hover:bg-[#F9FAFB]">
                      <td className="px-4 py-2.5 num text-[#525B6E] whitespace-nowrap">
                        {formatTarikhMasa(log.timestamp)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-[#1D2433]">{log.userName}</div>
                        <div className="text-[11px] text-[#6E778A]">{ROLE_LABELS[log.userRole]}</div>
                      </td>
                      <td className="px-4 py-2.5 text-[#525B6E]">{log.modul}</td>
                      <td className="px-4 py-2.5 font-semibold text-[#7A1426]">{log.tindakan}</td>
                      <td className="px-4 py-2.5 text-[#1D2433]">{log.butiran}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {/* Checklist Modal */}
      <Modal
        open={chkOpen}
        onClose={() => setChkOpen(false)}
        title="Tambah Perkara Senarai Semak"
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setChkOpen(false)}>Batal</Button>
            <Button type="submit" form="form-chk">Simpan</Button>
          </>
        }
      >
        <form id="form-chk" onSubmit={submitChecklist} className="space-y-4">
          <Field label="Kategori" required>
            <select value={kategori} onChange={(e) => setKategori(e.target.value)} className={selectCls}>
              <option>Buku Tunai & Bank</option>
              <option>Baucar Bayaran</option>
              <option>Resit Terimaan</option>
              <option>Perolehan</option>
              <option>Aset & Inventori</option>
              <option>Pengurusan Panitia & Unit</option>
            </select>
          </Field>
          <Field label="Perkara Semakan" required>
            <textarea rows={2} value={perkara} onChange={(e) => setPerkara(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Status Semasa">
            <select value={chkStatus} onChange={(e) => setChkStatus(e.target.value as SenaraiSemakAudit['status'])} className={selectCls}>
              <option value="BELUM_DISEMAK">Belum Disemak</option>
              <option value="PERLU_TINDAKAN">Perlu Tindakan</option>
              <option value="LENGKAP">Lengkap</option>
            </select>
          </Field>
          <Field label="Catatan">
            <textarea rows={2} value={chkCatatan} onChange={(e) => setChkCatatan(e.target.value)} className={inputCls} />
          </Field>
        </form>
      </Modal>

      {/* Teguran Modal */}
      <Modal
        open={tgrOpen}
        onClose={() => setTgrOpen(false)}
        title={editingTgr ? `Kemaskini Teguran ${editingTgr.noRujukan}` : 'Rekod Teguran Audit Baharu'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setTgrOpen(false)}>Batal</Button>
            <Button type="submit" form="form-tgr">Simpan Rekod</Button>
          </>
        }
      >
        <form id="form-tgr" onSubmit={submitTeguran} className="space-y-4">
          <Field label="Tajuk Teguran" required>
            <input type="text" value={tajuk} onChange={(e) => setTajuk(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Butiran Teguran" required>
            <textarea rows={3} value={butiranTeguran} onChange={(e) => setButiranTeguran(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Tindakan Pembetulan">
            <textarea rows={2} value={tindakanPembetulan} onChange={(e) => setTindakanPembetulan(e.target.value)} className={inputCls} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Pegawai Bertanggungjawab" required>
              <input type="text" value={pegawai} onChange={(e) => setPegawai(e.target.value)} className={inputCls} />
            </Field>
            <Field label="Tarikh Tindakan">
              <input type="date" value={tarikhTindakan} onChange={(e) => setTarikhTindakan(e.target.value)} className={inputCls} />
            </Field>
            <Field label="Status Tindakan">
              <select value={tgrStatus} onChange={(e) => setTgrStatus(e.target.value as AuditFindingStatus)} className={selectCls}>
                <option value={AuditFindingStatus.TERBUKA}>Terbuka</option>
                <option value={AuditFindingStatus.DALAM_TINDAKAN}>Dalam Tindakan</option>
                <option value={AuditFindingStatus.SELESAI}>Selesai</option>
                <option value={AuditFindingStatus.DITUTUP}>Ditutup</option>
              </select>
            </Field>
            <Field label="Tahap Risiko">
              <select value={tahapRisiko} onChange={(e) => setTahapRisiko(e.target.value as 'RENDAH' | 'SEDERHANA' | 'TINGGI')} className={selectCls}>
                <option value="RENDAH">Rendah</option>
                <option value="SEDERHANA">Sederhana</option>
                <option value="TINGGI">Tinggi</option>
              </select>
            </Field>
          </div>
        </form>
      </Modal>
    </div>
  );
}
