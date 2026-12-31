import React, { useState } from 'react';
import { Upload, Download, Database, Trash2, Plus, KeyRound } from 'lucide-react';
import {
  PortalDatabase,
  SchoolProfile,
  UserAccount,
  UserRole,
} from '../../types/finance';
import {
  PANITIA_LIST,
  PERMISSIONS,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
} from '../../utils/constants';
import { formatTarikhMasa, genId } from '../../utils/format';
import { hashPassword } from '../../services/storage';
import { SchoolLogo } from '../ui/SchoolLogo';
import {
  Button,
  Field,
  inputCls,
  Modal,
  PageHeader,
  Panel,
  selectCls,
  StatusText,
} from '../ui/Primitives';

export function PenggunaTetapanPage({
  db,
  user,
  logoDataUrl,
  onUploadLogo,
  onRemoveLogo,
  onUpdateProfile,
  onSaveUser,
  onChangePassword,
  onLoadDemo,
  onClearDemo,
  onExportBackup,
  onImportBackup,
  onToast,
}: {
  db: PortalDatabase;
  user: UserAccount;
  logoDataUrl: string | null;
  onUploadLogo: (file: File) => Promise<void>;
  onRemoveLogo: () => Promise<void>;
  onUpdateProfile: (profile: SchoolProfile) => void;
  onSaveUser: (u: UserAccount, isNew: boolean) => void;
  onChangePassword: (userId: string, newPass: string) => Promise<void>;
  onLoadDemo: () => void;
  onClearDemo: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => Promise<void>;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}) {
  const canManageUsers = PERMISSIONS.canManageUsers(user.role);
  const canUploadLogo = PERMISSIONS.canUploadLogo(user.role);

  const [tab, setTab] = useState<'profil' | 'pengguna' | 'sekolah' | 'sandaran'>('profil');

  // Password change
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');

  // School profile edit
  const [schoolForm, setSchoolForm] = useState<SchoolProfile>(db.schoolProfile);

  // Add user modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [uUsername, setUUsername] = useState('');
  const [uName, setUName] = useState('');
  const [uEmail, setUEmail] = useState('');
  const [uJawatan, setUJawatan] = useState('');
  const [uRole, setURole] = useState<UserRole>(UserRole.KETUA_PANITIA);
  const [uPanitiaId, setUPanitiaId] = useState<string>(PANITIA_LIST[0].id);
  const [uUnitId, setUUnitId] = useState<'PSS' | 'PRASEKOLAH' | 'PPKI'>('PSS');
  const [uPass, setUPass] = useState('');

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass.length < 6) {
      onToast('error', 'Kata laluan baharu mestilah sekurang-kurangnya 6 aksara.');
      return;
    }
    if (newPass !== confirmPass) {
      onToast('error', 'Pengesahan kata laluan tidak sepadan.');
      return;
    }
    await onChangePassword(user.id, newPass);
    setNewPass('');
    setConfirmPass('');
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uUsername.trim() || !uName.trim() || uPass.length < 6) {
      onToast('error', 'Sila lengkapkan ID, Nama dan Kata Laluan (min. 6 aksara).');
      return;
    }
    if (db.users.some((x) => x.username.toLowerCase() === uUsername.trim().toLowerCase())) {
      onToast('error', 'ID Pengguna tersebut sudah wujud.');
      return;
    }
    const id = genId('usr');
    const salt = `salt_${id}`;
    const passwordHash = await hashPassword(uPass, salt);
    onSaveUser(
      {
        id,
        username: uUsername.trim().toLowerCase(),
        name: uName.trim(),
        email: uEmail.trim() || `${uUsername.trim()}@moe-dl.edu.my`,
        jawatan: uJawatan.trim() || ROLE_LABELS[uRole],
        role: uRole,
        panitiaId: uRole === UserRole.KETUA_PANITIA ? uPanitiaId : undefined,
        unitId:
          uRole === UserRole.GPM_PSS
            ? 'PSS'
            : uRole === UserRole.PENYELARAS_PRASEKOLAH
              ? 'PRASEKOLAH'
              : uRole === UserRole.PENYELARAS_PPKI
                ? 'PPKI'
                : undefined,
        passwordHash,
        salt,
        active: true,
        createdAt: new Date().toISOString(),
      },
      true
    );
    setUserModalOpen(false);
    setUUsername('');
    setUName('');
    setUEmail('');
    setUJawatan('');
    setUPass('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pengguna & Tetapan"
        description="Tetapan profil peribadi, pengurusan akses RBAC (9 peranan), logo rasmi SK Bahang dan sandaran data."
      />

      <div className="flex flex-wrap gap-1 p-1 bg-[#EAECEF] rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setTab('profil')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
            tab === 'profil' ? 'bg-white text-[#1D2433] shadow-sm' : 'text-[#525B6E]'
          }`}
        >
          Profil Saya
        </button>
        {canManageUsers && (
          <>
            <button
              type="button"
              onClick={() => setTab('pengguna')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                tab === 'pengguna' ? 'bg-white text-[#1D2433] shadow-sm' : 'text-[#525B6E]'
              }`}
            >
              Pengurusan Pengguna ({db.users.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('sekolah')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                tab === 'sekolah' ? 'bg-white text-[#1D2433] shadow-sm' : 'text-[#525B6E]'
              }`}
            >
              Logo & Identiti Sekolah
            </button>
            <button
              type="button"
              onClick={() => setTab('sandaran')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                tab === 'sandaran' ? 'bg-white text-[#1D2433] shadow-sm' : 'text-[#525B6E]'
              }`}
            >
              Sandaran & Data Demo
            </button>
          </>
        )}
      </div>

      {/* Profil Saya */}
      {tab === 'profil' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Panel className="p-6 space-y-4">
            <h2 className="text-sm font-bold text-[#1D2433]">Maklumat Akaun</h2>
            <dl className="grid grid-cols-2 gap-y-3 text-xs">
              <dt className="text-[#6E778A]">Nama Penuh</dt>
              <dd className="font-semibold text-[#1D2433]">{user.name}</dd>
              <dt className="text-[#6E778A]">ID Pengguna</dt>
              <dd className="num text-[#1D2433]">{user.username}</dd>
              <dt className="text-[#6E778A]">Peranan Akses</dt>
              <dd className="font-semibold text-[#7A1426]">{ROLE_LABELS[user.role]}</dd>
              <dt className="text-[#6E778A]">Jawatan</dt>
              <dd className="text-[#1D2433]">{user.jawatan}</dd>
              <dt className="text-[#6E778A]">E-mel</dt>
              <dd className="text-[#1D2433]">{user.email}</dd>
              <dt className="text-[#6E778A]">Skop Akses</dt>
              <dd className="text-[#525B6E]">{ROLE_DESCRIPTIONS[user.role]}</dd>
            </dl>
          </Panel>

          <Panel className="p-6">
            <h2 className="text-sm font-bold text-[#1D2433] mb-4 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#7A1426]" /> Tukar Kata Laluan
            </h2>
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <Field label="Kata Laluan Baharu" required>
                <input
                  type="password"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  className={inputCls}
                />
              </Field>
              <Field label="Sahkan Kata Laluan Baharu" required>
                <input
                  type="password"
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  className={inputCls}
                />
              </Field>
              <Button type="submit">Simpan Kata Laluan</Button>
            </form>
          </Panel>
        </div>
      )}

      {/* Pengurusan Pengguna */}
      {tab === 'pengguna' && canManageUsers && (
        <Panel className="overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E5EB] flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#1D2433]">Senarai Pengguna & Peranan RBAC</h2>
              <p className="text-xs text-[#6E778A]">Kawalan akses mengikut 9 peranan pengurusan kewangan sekolah.</p>
            </div>
            <Button size="sm" onClick={() => setUserModalOpen(true)}>
              <Plus className="w-3.5 h-3.5" /> Tambah Pengguna
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F9FAFB] border-b border-[#E2E5EB] text-left font-semibold text-[#525B6E]">
                <tr>
                  <th className="px-4 py-3">Nama / ID</th>
                  <th className="px-4 py-3">Peranan</th>
                  <th className="px-4 py-3">Skop Unit / Panitia</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3F6]">
                {db.users.map((u) => (
                  <tr key={u.id} className="hover:bg-[#F9FAFB]">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#1D2433]">{u.name}</div>
                      <div className="num text-[11px] text-[#6E778A]">{u.username} · {u.email}</div>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#7A1426]">{ROLE_LABELS[u.role]}</td>
                    <td className="px-4 py-3 text-[#525B6E]">
                      {u.panitiaId ? `Panitia ${u.panitiaId}` : u.unitId || 'Sekolah'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusText label={u.active ? 'Aktif' : 'Dinyahaktif'} tone={u.active ? 'green' : 'red'} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {u.id !== user.id && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => onSaveUser({ ...u, active: !u.active }, false)}
                        >
                          {u.active ? 'Nyahaktif' : 'Aktifkan'}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {/* Logo & Identiti Sekolah */}
      {tab === 'sekolah' && canManageUsers && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Panel className="lg:col-span-5 p-6 space-y-4">
            <h2 className="text-sm font-bold text-[#1D2433]">Logo Rasmi SK Bahang</h2>
            <p className="text-xs text-[#525B6E] leading-relaxed">
              Muat naik fail logo rasmi Sekolah Kebangsaan Bahang (PNG/JPG/SVG). Logo asal akan dipaparkan tanpa sebarang pengubahsuaian bentuk pada halaman log masuk, header, sidebar dan semua cetakan rasmi (Baucar, Resit, Nota Minta & Laporan).
            </p>
            <div className="flex items-center gap-5 pt-2">
              <SchoolLogo logoDataUrl={logoDataUrl} size="xl" variant="light" className="border border-[#E2E5EB]" />
              <div className="space-y-2">
                {canUploadLogo && (
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-[#7A1426] text-white text-xs font-medium hover:bg-[#540D1B] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {logoDataUrl ? 'Tukar Logo' : 'Muat Naik Logo'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/svg+xml,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) await onUploadLogo(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                )}
                {canUploadLogo && (
                  <button
                    type="button"
                    onClick={onRemoveLogo}
                    className="block text-xs text-[#525B6E] hover:text-[#7A1426] hover:underline cursor-pointer"
                  >
                    Kembali ke Logo Rasmi Asal
                  </button>
                )}
              </div>
            </div>
          </Panel>

          <Panel className="lg:col-span-7 p-6">
            <h2 className="text-sm font-bold text-[#1D2433] mb-4">Maklumat Rasmi Sekolah</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onUpdateProfile({ ...schoolForm, updatedAt: new Date().toISOString() });
              }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              <Field label="Nama Sekolah">
                <input
                  type="text"
                  value={schoolForm.nama}
                  onChange={(e) => setSchoolForm({ ...schoolForm, nama: e.target.value })}
                  className={inputCls}
                />
              </Field>
              <Field label="Kod Sekolah">
                <input
                  type="text"
                  value={schoolForm.kodSekolah}
                  onChange={(e) => setSchoolForm({ ...schoolForm, kodSekolah: e.target.value })}
                  className={`${inputCls} num`}
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Alamat">
                  <input
                    type="text"
                    value={schoolForm.alamat}
                    onChange={(e) => setSchoolForm({ ...schoolForm, alamat: e.target.value })}
                    className={inputCls}
                  />
                </Field>
              </div>
              <Field label="Telefon">
                <input
                  type="text"
                  value={schoolForm.telefon}
                  onChange={(e) => setSchoolForm({ ...schoolForm, telefon: e.target.value })}
                  className={`${inputCls} num`}
                />
              </Field>
              <Field label="E-mel Rasmi">
                <input
                  type="email"
                  value={schoolForm.emel}
                  onChange={(e) => setSchoolForm({ ...schoolForm, emel: e.target.value })}
                  className={inputCls}
                />
              </Field>
              <Field label="Nama Bank Akaun Sekolah">
                <input
                  type="text"
                  value={schoolForm.namaBank}
                  onChange={(e) => setSchoolForm({ ...schoolForm, namaBank: e.target.value })}
                  className={inputCls}
                />
              </Field>
              <Field label="No. Akaun Bank Sekolah">
                <input
                  type="text"
                  value={schoolForm.noAkaunBank}
                  onChange={(e) => setSchoolForm({ ...schoolForm, noAkaunBank: e.target.value })}
                  className={`${inputCls} num`}
                />
              </Field>
              <Field label="Nama Guru Besar (Pelulus Nota Minta)">
                <input
                  type="text"
                  value={schoolForm.namaGuruBesar}
                  onChange={(e) => setSchoolForm({ ...schoolForm, namaGuruBesar: e.target.value })}
                  className={inputCls}
                />
              </Field>
              <Field label="Nama Pembantu Tadbir Kewangan (Pemohon)">
                <input
                  type="text"
                  value={schoolForm.namaPTKewangan}
                  onChange={(e) => setSchoolForm({ ...schoolForm, namaPTKewangan: e.target.value })}
                  className={inputCls}
                />
              </Field>
              <div className="sm:col-span-2 flex justify-end pt-2">
                <Button type="submit">Simpan Maklumat Sekolah</Button>
              </div>
            </form>
          </Panel>
        </div>
      )}

      {/* Sandaran & Data Demo */}
      {tab === 'sandaran' && canManageUsers && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Panel className="p-6 space-y-4">
            <h2 className="text-sm font-bold text-[#1D2433]">Sandaran & Pemulihan Data (JSON)</h2>
            <p className="text-xs text-[#525B6E] leading-relaxed">
              Muat turun salinan penuh semua rekod kewangan (peruntukan, buku tunai, baucar, resit, panitia, unit khas, audit dan pengguna) untuk arkib atau pemindahan ke komputer lain.
            </p>
            {db.lastBackupAt && (
              <p className="text-[11px] text-[#6E778A] num">
                Sandaran terakhir: {formatTarikhMasa(db.lastBackupAt)}
              </p>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              <Button onClick={onExportBackup}>
                <Download className="w-4 h-4" /> Muat Turun Sandaran
              </Button>
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[#CBD1DC] bg-white hover:bg-[#F1F3F6] text-sm font-medium text-[#1D2433] cursor-pointer">
                <Upload className="w-4 h-4 text-[#7A1426]" />
                Pulihkan Fail JSON
                <input
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) await onImportBackup(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </Panel>

          <Panel className="p-6 space-y-4">
            <h2 className="text-sm font-bold text-[#1D2433]">Pengurusan Data Demo</h2>
            <p className="text-xs text-[#525B6E] leading-relaxed">
              Rekod kewangan bermula kosong (RM 0.00). Anda boleh memuatkan data demo yang dilabel dengan jelas bagi tujuan latihan atau pengujian laporan, dan memadamkannya pada bila-bila masa tanpa menjejaskan rekod sebenar.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button variant="secondary" onClick={onLoadDemo}>
                <Database className="w-4 h-4" /> Muat Data Demo
              </Button>
              <Button variant="danger" onClick={onClearDemo}>
                <Trash2 className="w-4 h-4" /> Padam Semua Data Demo
              </Button>
            </div>
          </Panel>
        </div>
      )}

      {/* Tambah Pengguna Modal */}
      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title="Tambah Pengguna Baharu"
        footer={
          <>
            <Button variant="secondary" onClick={() => setUserModalOpen(false)}>Batal</Button>
            <Button type="submit" form="form-new-user">Simpan Pengguna</Button>
          </>
        }
      >
        <form id="form-new-user" onSubmit={handleCreateUser} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="ID Pengguna" required>
              <input type="text" value={uUsername} onChange={(e) => setUUsername(e.target.value)} className={`${inputCls} num`} />
            </Field>
            <Field label="Kata Laluan Awal" required>
              <input type="password" value={uPass} onChange={(e) => setUPass(e.target.value)} className={inputCls} />
            </Field>
            <Field label="Nama Penuh" required>
              <input type="text" value={uName} onChange={(e) => setUName(e.target.value)} className={inputCls} />
            </Field>
            <Field label="E-mel">
              <input type="email" value={uEmail} onChange={(e) => setUEmail(e.target.value)} className={inputCls} />
            </Field>
            <Field label="Peranan RBAC" required>
              <select value={uRole} onChange={(e) => setURole(e.target.value as UserRole)} className={selectCls}>
                {Object.values(UserRole).map((r) => (
                  <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                ))}
              </select>
            </Field>
            <Field label="Jawatan">
              <input type="text" value={uJawatan} onChange={(e) => setUJawatan(e.target.value)} className={inputCls} />
            </Field>
          </div>
          {uRole === UserRole.KETUA_PANITIA && (
            <Field label="Tetapkan Panitia">
              <select value={uPanitiaId} onChange={(e) => setUPanitiaId(e.target.value)} className={selectCls}>
                {PANITIA_LIST.map((p) => (
                  <option key={p.id} value={p.id}>{p.nama}</option>
                ))}
              </select>
            </Field>
          )}
          {(uRole === UserRole.GPM_PSS ||
            uRole === UserRole.PENYELARAS_PRASEKOLAH ||
            uRole === UserRole.PENYELARAS_PPKI) && (
            <Field label="Unit Khas">
              <select
                value={uUnitId}
                onChange={(e) => setUUnitId(e.target.value as 'PSS' | 'PRASEKOLAH' | 'PPKI')}
                className={selectCls}
              >
                <option value="PSS">Pusat Sumber Sekolah (GPM)</option>
                <option value="PRASEKOLAH">Prasekolah</option>
                <option value="PPKI">PPKI</option>
              </select>
            </Field>
          )}
        </form>
      </Modal>
    </div>
  );
}
