import React, { useEffect, useState, useCallback } from 'react';
import {
  BaucarBayaran,
  BukuTunaiEntry,
  DokumenKewangan,
  KalendarEvent,
  NotaMintaRecord,
  PageRoute,
  PaymentMethod,
  PermohonanPerbelanjaan,
  PermohonanStatus,
  Peruntukan,
  PortalDatabase,
  ResitTerimaan,
  SchoolProfile,
  SenaraiSemakAudit,
  TeguranAudit,
  TransactionType,
  UserAccount,
  UserRole,
  VoucherStatus,
} from './types/finance';
import { PERMISSIONS } from './utils/constants';
import { genId, todayISO } from './utils/format';
import {
  buildDemoRecords,
  clearDemoRecords,
  deleteFileBlob,
  getFileDataUrl,
  hashPassword,
  initializeDatabase,
  loadSessionUserId,
  makeAuditLog,
  saveDatabaseSync,
  saveFileBlob,
  saveSessionUserId,
} from './services/storage';
import { ToastMessage, ToastStack } from './components/ui/Primitives';
import { OFFICIAL_SK_BAHANG_LOGO } from './components/ui/SchoolLogo';
import { LoginPage } from './components/auth/LoginPage';
import { AppShell } from './components/layout/AppShell';
import { GlobalSearchModal } from './components/modals/GlobalSearchModal';
import { DashboardPage } from './components/dashboard/DashboardPage';
import { PeruntukanPage } from './components/finance/PeruntukanPage';
import { NotaMintaPage } from './components/finance/NotaMintaPage';
import { BaucarPage } from './components/finance/BaucarPage';
import { ResitPage } from './components/finance/ResitPage';
import { LaporanPage } from './components/reports/LaporanPage';
import { PanitiaPage } from './components/panitia/PanitiaPage';
import { UnitKhasPage } from './components/units/UnitKhasPage';
import { DokumenPage } from './components/documents/DokumenPage';
import { AuditPage } from './components/audit/AuditPage';
import { KalendarPage } from './components/calendar/KalendarPage';
import { PenggunaTetapanPage } from './components/settings/PenggunaTetapanPage';

export default function App() {
  const [db, setDb] = useState<PortalDatabase | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [route, setRoute] = useState<PageRoute>('dashboard');
  const [fiscalYear, setFiscalYear] = useState<number>(new Date().getFullYear());
  const [searchOpen, setSearchOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const toast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = genId('toast');
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  useEffect(() => {
    (async () => {
      const loaded = await initializeDatabase();
      setDb(loaded);
      const savedUid = loadSessionUserId();
      if (savedUid && loaded.users.some((u) => u.id === savedUid && u.active)) {
        setCurrentUserId(savedUid);
      }
      if (loaded.schoolProfile.logoAttachmentId) {
        const url = await getFileDataUrl(loaded.schoolProfile.logoAttachmentId);
        if (url) {
          setLogoDataUrl(url);
          return;
        }
      }
      try {
        const resp = await fetch(OFFICIAL_SK_BAHANG_LOGO);
        if (resp.ok) {
          const blob = await resp.blob();
          const reader = new FileReader();
          reader.onloadend = () => {
            if (typeof reader.result === 'string') setLogoDataUrl(reader.result);
          };
          reader.readAsDataURL(blob);
        }
      } catch {
        // SchoolLogo falls back directly to OFFICIAL_SK_BAHANG_LOGO
      }
    })();
  }, []);

  const updateDb = useCallback((updater: (prev: PortalDatabase) => PortalDatabase) => {
    setDb((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      saveDatabaseSync(next);
      return next;
    });
  }, []);

  const currentUser = db?.users.find((u) => u.id === currentUserId) || null;

  // Keep current route valid for role
  useEffect(() => {
    if (!currentUser) return;
    const allowed = PERMISSIONS.allowedRoutes(currentUser.role);
    if (!allowed.includes(route)) {
      setRoute(allowed[0] || 'dashboard');
    }
  }, [currentUser, route]);

  const handleLogin = async (username: string, password: string): Promise<string | null> => {
    if (!db) return 'Sistem sedang dimuatkan.';
    const found = db.users.find(
      (u) => u.username.toLowerCase() === username.toLowerCase()
    );
    if (!found) return 'ID Pengguna tidak ditemui dalam sistem.';
    if (!found.active) return 'Akaun ini telah dinyahaktifkan. Sila hubungi Guru Besar.';
    const hash = await hashPassword(password, found.salt);
    if (hash !== found.passwordHash) return 'Kata laluan tidak tepat.';

    saveSessionUserId(found.id);
    setCurrentUserId(found.id);
    setRoute('dashboard');
    updateDb((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === found.id ? { ...u, lastLoginAt: new Date().toISOString() } : u
      ),
      auditTrail: [
        makeAuditLog(found, 'LOG_MASUK', 'Pengesahan', `${found.name} log masuk ke portal.`),
        ...prev.auditTrail,
      ].slice(0, 500),
    }));
    toast('success', `Selamat datang, ${found.name}.`);
    return null;
  };

  const handleLogout = () => {
    if (currentUser) {
      updateDb((prev) => ({
        ...prev,
        auditTrail: [
          makeAuditLog(currentUser, 'LOG_KELUAR', 'Pengesahan', `${currentUser.name} log keluar.`),
          ...prev.auditTrail,
        ].slice(0, 500),
      }));
    }
    saveSessionUserId(null);
    setCurrentUserId(null);
  };

  const handleUploadLogo = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast('error', 'Sila muat naik fail imej sahaja (PNG, JPG, SVG atau WebP).');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      toast('error', 'Saiz logo tidak boleh melebihi 3 MB.');
      return;
    }
    const id = genId('logo');
    await saveFileBlob(id, file);
    const dataUrl = await getFileDataUrl(id);
    setLogoDataUrl(dataUrl);
    updateDb((prev) => ({
      ...prev,
      schoolProfile: {
        ...prev.schoolProfile,
        logoAttachmentId: id,
        updatedAt: new Date().toISOString(),
      },
      auditTrail: currentUser
        ? [
            makeAuditLog(currentUser, 'MUAT_NAIK_LOGO', 'Tetapan Sekolah', 'Logo rasmi SK Bahang dikemas kini.'),
            ...prev.auditTrail,
          ].slice(0, 500)
        : prev.auditTrail,
    }));
    toast('success', 'Logo rasmi SK Bahang berjaya dimuat naik dan dipaparkan tanpa perubahan bentuk asal.');
  };

  const handleRemoveLogo = async () => {
    if (db?.schoolProfile.logoAttachmentId) {
      await deleteFileBlob(db.schoolProfile.logoAttachmentId);
    }
    try {
      const resp = await fetch(OFFICIAL_SK_BAHANG_LOGO);
      if (resp.ok) {
        const blob = await resp.blob();
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') setLogoDataUrl(reader.result);
        };
        reader.readAsDataURL(blob);
      } else {
        setLogoDataUrl(null);
      }
    } catch {
      setLogoDataUrl(null);
    }
    updateDb((prev) => ({
      ...prev,
      schoolProfile: {
        ...prev.schoolProfile,
        logoAttachmentId: undefined,
        updatedAt: new Date().toISOString(),
      },
    }));
    toast('info', 'Logo dikembalikan kepada logo rasmi asal SK Bahang.');
  };

  const handleLoadDemo = () => {
    if (!currentUser) return;
    const demo = buildDemoRecords(fiscalYear, currentUser);
    updateDb((prev) => {
      const cleaned = clearDemoRecords(prev);
      return {
        ...cleaned,
        peruntukan: [...cleaned.peruntukan, ...demo.peruntukan],
        bukuTunai: [...cleaned.bukuTunai, ...demo.bukuTunai],
        baucar: [...cleaned.baucar, ...demo.baucar],
        resit: [...cleaned.resit, ...demo.resit],
        permohonan: [...cleaned.permohonan, ...demo.permohonan],
        senaraiSemakAudit: [...cleaned.senaraiSemakAudit, ...demo.senaraiSemakAudit],
        teguranAudit: [...cleaned.teguranAudit, ...demo.teguranAudit],
        kalendar: [...cleaned.kalendar, ...demo.kalendar],
        notifikasi: [...demo.notifikasi, ...cleaned.notifikasi],
        auditTrail: [
          makeAuditLog(currentUser, 'MUAT_DATA_DEMO', 'Sistem', `Data demo tahun ${fiscalYear} dimuatkan untuk pengujian.`),
          ...cleaned.auditTrail,
        ].slice(0, 500),
      };
    });
    toast('success', `Data demo bagi tahun ${fiscalYear} berjaya dimuatkan.`);
  };

  const handleClearDemo = () => {
    if (!currentUser) return;
    updateDb((prev) => {
      const cleaned = clearDemoRecords(prev);
      return {
        ...cleaned,
        auditTrail: [
          makeAuditLog(currentUser, 'PADAM_DATA_DEMO', 'Sistem', 'Semua rekod berlabel Data Demo dipadam.'),
          ...cleaned.auditTrail,
        ].slice(0, 500),
      };
    });
    toast('info', 'Semua data demo telah dipadam.');
  };

  if (!db) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9] text-sm text-[#525B6E]">
        Memuatkan Portal Kewangan SK Bahang...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <LoginPage
          profile={db.schoolProfile}
          logoDataUrl={logoDataUrl}
          users={db.users}
          onLogin={handleLogin}
          onUploadLogo={handleUploadLogo}
        />
        <ToastStack toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
      </>
    );
  }

  return (
    <>
      <AppShell
        profile={db.schoolProfile}
        logoDataUrl={logoDataUrl}
        user={currentUser}
        route={route}
        onNavigate={setRoute}
        fiscalYear={fiscalYear}
        onFiscalYearChange={setFiscalYear}
        notifikasi={db.notifikasi}
        onMarkAllRead={() =>
          updateDb((prev) => ({
            ...prev,
            notifikasi: prev.notifikasi.map((n) => ({ ...n, dibaca: true })),
          }))
        }
        onOpenSearch={() => setSearchOpen(true)}
        onLogout={handleLogout}
      >
        {route === 'dashboard' && (
          <DashboardPage
            db={db}
            user={currentUser}
            fiscalYear={fiscalYear}
            onNavigate={setRoute}
            onLoadDemo={handleLoadDemo}
            onClearDemo={handleClearDemo}
          />
        )}

        {route === 'peruntukan' && (
          <PeruntukanPage
            db={db}
            user={currentUser}
            fiscalYear={fiscalYear}
            onToast={toast}
            onSave={(item: Peruntukan, isNew: boolean) => {
              updateDb((prev) => ({
                ...prev,
                peruntukan: isNew
                  ? [item, ...prev.peruntukan]
                  : prev.peruntukan.map((x) => (x.id === item.id ? item : x)),
                auditTrail: [
                  makeAuditLog(
                    currentUser,
                    isNew ? 'TAMBAH' : 'KEMASKINI',
                    'Peruntukan',
                    `${item.kodPeruntukan} (${item.jenis}) — RM ${item.jumlahDiterima.toFixed(2)}`,
                    item.id
                  ),
                  ...prev.auditTrail,
                ].slice(0, 500),
              }));
              toast('success', `Peruntukan ${item.kodPeruntukan} disimpan.`);
            }}
            onDelete={(id: string) => {
              const target = db.peruntukan.find((x) => x.id === id);
              updateDb((prev) => ({
                ...prev,
                peruntukan: prev.peruntukan.filter((x) => x.id !== id),
                auditTrail: [
                  makeAuditLog(currentUser, 'PADAM', 'Peruntukan', `Memadam ${target?.kodPeruntukan || id}`, id),
                  ...prev.auditTrail,
                ].slice(0, 500),
              }));
              toast('info', 'Rekod peruntukan dipadam.');
            }}
          />
        )}

        {route === 'buku-tunai' && (
          <NotaMintaPage
            db={db}
            user={currentUser}
            fiscalYear={fiscalYear}
            logoDataUrl={logoDataUrl}
            onToast={toast}
            onSaveNotaMinta={(rec: NotaMintaRecord, isNew: boolean) => {
              updateDb((prev) => {
                const list = prev.notaMinta || [];
                return {
                  ...prev,
                  notaMinta: isNew ? [rec, ...list] : list.map((x) => (x.id === rec.id ? rec : x)),
                  auditTrail: [
                    makeAuditLog(
                      currentUser,
                      isNew ? 'TAMBAH_NOTA_MINTA' : 'KEMASKINI_NOTA_MINTA',
                      'Nota Minta',
                      `${rec.rujukanKami} (${rec.status}) — RM ${rec.jumlahKeseluruhan.toFixed(2)}`,
                      rec.id
                    ),
                    ...prev.auditTrail,
                  ].slice(0, 500),
                };
              });
              toast('success', `Nota Minta ${rec.rujukanKami} disimpan.`);
            }}
            onApproveNotaMinta={(id: string, approve: boolean) => {
              const target = (db.notaMinta || []).find((x) => x.id === id);
              if (!target) return;
              const now = new Date().toISOString();
              const today = todayISO();
              updateDb((prev) => {
                const nextStatus = approve ? 'DILULUSKAN' as const : 'TIDAK_DILULUSKAN' as const;
                const updated: NotaMintaRecord = {
                  ...target,
                  status: nextStatus,
                  tarikhPelulus: today,
                  postedToLedger: approve ? true : target.postedToLedger,
                  updatedAt: now,
                };
                const addLedger = approve && !target.postedToLedger
                  ? [
                      ...prev.bukuTunai,
                      {
                        id: genId('nm'),
                        tahun: target.tahun,
                        tarikh: today,
                        noRujukan: target.rujukanKami,
                        butiran: `Nota Minta — ${target.namaSyarikatDipilih || target.peruntukanDikenakan}`,
                        kodAkaun: target.kodAkaun,
                        jenis: TransactionType.BAYARAN,
                        terimaan: 0,
                        bayaran: target.jumlahKeseluruhan,
                        peruntukanId: target.peruntukanId,
                        unitType: target.unitType,
                        panitiaId: target.panitiaId,
                        sumberId: target.id,
                        sumberJenis: 'MANUAL' as const,
                        kaedahPembayaran: PaymentMethod.EFT,
                        locked: true,
                        createdBy: currentUser.name,
                        createdAt: now,
                        updatedAt: now,
                      },
                    ]
                  : prev.bukuTunai;
                return {
                  ...prev,
                  notaMinta: (prev.notaMinta || []).map((x) => (x.id === id ? updated : x)),
                  bukuTunai: addLedger,
                  auditTrail: [
                    makeAuditLog(
                      currentUser,
                      approve ? 'LULUS_NOTA_MINTA' : 'TOLAK_NOTA_MINTA',
                      'Nota Minta',
                      `${target.rujukanKami} — RM ${target.jumlahKeseluruhan.toFixed(2)}`,
                      target.id
                    ),
                    ...prev.auditTrail,
                  ].slice(0, 500),
                };
              });
              toast(
                approve ? 'success' : 'info',
                approve
                  ? `Nota Minta ${target.rujukanKami} diluluskan dan direkodkan ke Lejar.`
                  : `Nota Minta ${target.rujukanKami} ditandakan Tidak Diluluskan.`
              );
            }}
            onDeleteNotaMinta={(id: string) => {
              const target = (db.notaMinta || []).find((x) => x.id === id);
              updateDb((prev) => ({
                ...prev,
                notaMinta: (prev.notaMinta || []).filter((x) => x.id !== id),
                auditTrail: [
                  makeAuditLog(currentUser, 'PADAM_NOTA_MINTA', 'Nota Minta', `Memadam ${target?.rujukanKami || id}`, id),
                  ...prev.auditTrail,
                ].slice(0, 500),
              }));
              toast('info', 'Borang Nota Minta dipadam.');
            }}
            onSaveLedger={(entry: BukuTunaiEntry, isNew: boolean) => {
              updateDb((prev) => ({
                ...prev,
                bukuTunai: isNew
                  ? [...prev.bukuTunai, entry]
                  : prev.bukuTunai.map((x) => (x.id === entry.id ? entry : x)),
                auditTrail: [
                  makeAuditLog(
                    currentUser,
                    isNew ? 'TAMBAH' : 'KEMASKINI',
                    'Nota Minta',
                    `${entry.noRujukan ? `${entry.noRujukan} — ` : ''}${entry.butiran}`,
                    entry.id
                  ),
                  ...prev.auditTrail,
                ].slice(0, 500),
              }));
              toast('success', `Rekod lejar Nota Minta berjaya disimpan.`);
            }}
            onImportLedger={(entries: BukuTunaiEntry[]) => {
              updateDb((prev) => ({
                ...prev,
                bukuTunai: [...prev.bukuTunai, ...entries],
                auditTrail: [
                  makeAuditLog(
                    currentUser,
                    'IMPORT_CSV',
                    'Nota Minta',
                    `Mengimport ${entries.length} rekod daripada fail CSV Nota Minta.`
                  ),
                  ...prev.auditTrail,
                ].slice(0, 500),
              }));
              toast('success', `${entries.length} rekod Nota Minta berjaya diimport daripada CSV.`);
            }}
            onDeleteLedger={(id: string) => {
              const target = db.bukuTunai.find((x) => x.id === id);
              updateDb((prev) => ({
                ...prev,
                bukuTunai: prev.bukuTunai.filter((x) => x.id !== id),
                auditTrail: [
                  makeAuditLog(currentUser, 'PADAM', 'Nota Minta', `Memadam ${target?.butiran || id}`, id),
                  ...prev.auditTrail,
                ].slice(0, 500),
              }));
              toast('info', 'Rekod lejar Nota Minta dipadam.');
            }}
          />
        )}

        {route === 'baucar' && (
          <BaucarPage
            db={db}
            user={currentUser}
            fiscalYear={fiscalYear}
            logoDataUrl={logoDataUrl}
            onToast={toast}
            onSave={(v: BaucarBayaran, isNew: boolean) => {
              updateDb((prev) => ({
                ...prev,
                baucar: isNew ? [v, ...prev.baucar] : prev.baucar.map((x) => (x.id === v.id ? v : x)),
                notifikasi:
                  v.status === VoucherStatus.MENUNGGU_SEMAKAN
                    ? [
                        {
                          id: genId('not'),
                          tarikh: todayISO(),
                          tajuk: `Baucar ${v.noBaucar} menunggu semakan`,
                          mesej: `${v.namaPenerima} — RM ${v.jumlah.toFixed(2)}`,
                          jenis: 'TINDAKAN',
                          dibaca: false,
                          pautan: 'baucar',
                          targetRoles: [UserRole.GURU_BESAR, UserRole.PK_PENTADBIRAN],
                        },
                        ...prev.notifikasi,
                      ]
                    : prev.notifikasi,
                auditTrail: [
                  makeAuditLog(
                    currentUser,
                    isNew ? 'TAMBAH_BAUCAR' : 'KEMASKINI_BAUCAR',
                    'Baucar Bayaran',
                    `${v.noBaucar} (${v.status}) — RM ${v.jumlah.toFixed(2)}`,
                    v.id
                  ),
                  ...prev.auditTrail,
                ].slice(0, 500),
              }));
              toast('success', `Baucar ${v.noBaucar} disimpan (${v.status}).`);
            }}
            onAction={(id, action, note) => {
              const target = db.baucar.find((x) => x.id === id);
              if (!target) return;
              const now = new Date().toISOString();
              let updated: BaucarBayaran = { ...target, updatedAt: now };

              if (action === 'HANTAR') {
                updated.status = VoucherStatus.MENUNGGU_SEMAKAN;
              } else if (action === 'SEMAK') {
                updated.status = VoucherStatus.DISEMAK;
                updated.disemakOleh = currentUser.name;
                updated.disemakPada = now;
                updated.catatanSemakan = note;
              } else if (action === 'LULUS') {
                updated.status = VoucherStatus.DILULUSKAN;
                updated.diluluskanOleh = currentUser.name;
                updated.diluluskanPada = now;
                updated.catatanKelulusan = note;
                updated.postedToCashbook = true;
              } else if (action === 'TOLAK') {
                updated.status = VoucherStatus.DITOLAK;
                updated.ditolakSebab = note;
              }

              updateDb((prev) => {
                const newCashbook =
                  action === 'LULUS' && !target.postedToCashbook
                    ? [
                        ...prev.bukuTunai,
                        {
                          id: genId('bt'),
                          tahun: target.tahun,
                          tarikh: target.tarikh,
                          noRujukan: target.noBaucar,
                          butiran: `Bayaran kepada ${target.namaPenerima} — ${target.tujuan}`,
                          kodAkaun: target.kodAkaun,
                          jenis: TransactionType.BAYARAN,
                          terimaan: 0,
                          bayaran: target.jumlah,
                          peruntukanId: target.peruntukanId,
                          unitType: target.unitType,
                          panitiaId: target.panitiaId,
                          sumberId: target.id,
                          sumberJenis: 'BAUCAR' as const,
                          kaedahPembayaran: target.kaedahPembayaran,
                          locked: true,
                          createdBy: currentUser.name,
                          createdAt: now,
                          updatedAt: now,
                          isDemo: target.isDemo,
                        },
                      ]
                    : prev.bukuTunai;

                const newNotifs =
                  action === 'SEMAK'
                    ? [
                        {
                          id: genId('not'),
                          tarikh: todayISO(),
                          tajuk: `Baucar ${target.noBaucar} menunggu kelulusan`,
                          mesej: `Telah disemak oleh ${currentUser.name} — RM ${target.jumlah.toFixed(2)}`,
                          jenis: 'TINDAKAN' as const,
                          dibaca: false,
                          pautan: 'baucar' as PageRoute,
                          targetRoles: [UserRole.GURU_BESAR],
                        },
                        ...prev.notifikasi,
                      ]
                    : action === 'LULUS'
                      ? [
                          {
                            id: genId('not'),
                            tarikh: todayISO(),
                            tajuk: `Baucar ${target.noBaucar} diluluskan`,
                            mesej: `Direkodkan secara automatik ke Nota Minta (RM ${target.jumlah.toFixed(2)}).`,
                            jenis: 'BERJAYA' as const,
                            dibaca: false,
                            pautan: 'buku-tunai' as PageRoute,
                            targetRoles: [UserRole.PT_KEWANGAN, UserRole.PK_PENTADBIRAN],
                          },
                          ...prev.notifikasi,
                        ]
                      : prev.notifikasi;

                return {
                  ...prev,
                  baucar: prev.baucar.map((x) => (x.id === id ? updated : x)),
                  bukuTunai: newCashbook,
                  notifikasi: newNotifs,
                  auditTrail: [
                    makeAuditLog(
                      currentUser,
                      `BAUCAR_${action}`,
                      'Baucar Bayaran',
                      `${target.noBaucar} ${action}${note ? ` — ${note}` : ''}`,
                      target.id
                    ),
                    ...prev.auditTrail,
                  ].slice(0, 500),
                };
              });

              toast(
                action === 'TOLAK' ? 'info' : 'success',
                action === 'LULUS'
                  ? `Baucar ${target.noBaucar} diluluskan dan direkod terus ke Nota Minta.`
                  : `Status baucar ${target.noBaucar} dikemas kini.`
              );
            }}
          />
        )}

        {route === 'resit' && (
          <ResitPage
            db={db}
            user={currentUser}
            fiscalYear={fiscalYear}
            logoDataUrl={logoDataUrl}
            onToast={toast}
            onSave={(r: ResitTerimaan) => {
              const now = new Date().toISOString();
              updateDb((prev) => ({
                ...prev,
                resit: [r, ...prev.resit],
                bukuTunai: [
                  ...prev.bukuTunai,
                  {
                    id: genId('bt'),
                    tahun: r.tahun,
                    tarikh: r.tarikh,
                    noRujukan: r.noResit,
                    butiran: `Terimaan daripada ${r.namaPembayar} — ${r.tujuan}`,
                    kodAkaun: r.kodAkaun,
                    jenis: TransactionType.TERIMAAN,
                    terimaan: r.jumlah,
                    bayaran: 0,
                    peruntukanId: r.peruntukanId,
                    unitType: r.unitType,
                    panitiaId: r.panitiaId,
                    sumberId: r.id,
                    sumberJenis: 'RESIT',
                    kaedahPembayaran: r.kaedahPembayaran,
                    locked: true,
                    createdBy: currentUser.name,
                    createdAt: now,
                    updatedAt: now,
                  },
                ],
                auditTrail: [
                  makeAuditLog(
                    currentUser,
                    'JANA_RESIT',
                    'Resit Terimaan',
                    `${r.noResit} daripada ${r.namaPembayar} — RM ${r.jumlah.toFixed(2)}`,
                    r.id
                  ),
                  ...prev.auditTrail,
                ].slice(0, 500),
              }));
              toast('success', `Resit ${r.noResit} dijana dan direkod ke Nota Minta.`);
            }}
          />
        )}

        {route === 'laporan' && (
          <LaporanPage db={db} fiscalYear={fiscalYear} logoDataUrl={logoDataUrl} onToast={toast} />
        )}

        {route === 'panitia' && (
          <PanitiaPage
            db={db}
            user={currentUser}
            fiscalYear={fiscalYear}
            onToast={toast}
            onSavePermohonan={(pm: PermohonanPerbelanjaan) => {
              updateDb((prev) => ({
                ...prev,
                permohonan: [pm, ...prev.permohonan],
                notifikasi: [
                  {
                    id: genId('not'),
                    tarikh: todayISO(),
                    tajuk: `Permohonan baharu ${pm.noRujukan}`,
                    mesej: `${pm.tajuk} (${pm.dimohonOleh})`,
                    jenis: 'TINDAKAN',
                    dibaca: false,
                    pautan: 'panitia',
                    targetRoles: [UserRole.GURU_BESAR, UserRole.PK_PENTADBIRAN],
                  },
                  ...prev.notifikasi,
                ],
                auditTrail: [
                  makeAuditLog(currentUser, 'MOHON_PANITIA', 'Pengurusan Panitia', `${pm.noRujukan} — ${pm.tajuk}`, pm.id),
                  ...prev.auditTrail,
                ].slice(0, 500),
              }));
              toast('success', `Permohonan ${pm.noRujukan} berjaya dihantar.`);
            }}
            onUpdateStatus={(id, status: PermohonanStatus, note) => {
              updateDb((prev) => ({
                ...prev,
                permohonan: prev.permohonan.map((x) =>
                  x.id === id
                    ? {
                        ...x,
                        status,
                        catatanPengulas: note || x.catatanPengulas,
                        disahkanOleh: currentUser.name,
                        disahkanPada: new Date().toISOString(),
                        updatedAt: new Date().toISOString(),
                      }
                    : x
                ),
                auditTrail: [
                  makeAuditLog(currentUser, `STATUS_${status}`, 'Pengurusan Panitia', `Kemaskini status permohonan kepada ${status}`, id),
                  ...prev.auditTrail,
                ].slice(0, 500),
              }));
              toast('success', `Status permohonan dikemas kini: ${status}.`);
            }}
          />
        )}

        {route === 'unit-khas' && (
          <UnitKhasPage
            db={db}
            user={currentUser}
            fiscalYear={fiscalYear}
            onToast={toast}
            onSavePermohonan={(pm: PermohonanPerbelanjaan) => {
              updateDb((prev) => ({
                ...prev,
                permohonan: [pm, ...prev.permohonan],
                auditTrail: [
                  makeAuditLog(currentUser, 'MOHON_UNIT_KHAS', 'Unit Khas', `${pm.noRujukan} — ${pm.tajuk}`, pm.id),
                  ...prev.auditTrail,
                ].slice(0, 500),
              }));
              toast('success', `Permohonan ${pm.noRujukan} dihantar.`);
            }}
            onUpdateStatus={(id, status: PermohonanStatus, note) => {
              updateDb((prev) => ({
                ...prev,
                permohonan: prev.permohonan.map((x) =>
                  x.id === id
                    ? {
                        ...x,
                        status,
                        catatanPengulas: note || x.catatanPengulas,
                        disahkanOleh: currentUser.name,
                        disahkanPada: new Date().toISOString(),
                        updatedAt: new Date().toISOString(),
                      }
                    : x
                ),
                auditTrail: [
                  makeAuditLog(currentUser, `STATUS_${status}`, 'Unit Khas', `Kemaskini status permohonan kepada ${status}`, id),
                  ...prev.auditTrail,
                ].slice(0, 500),
              }));
              toast('success', `Status permohonan dikemas kini: ${status}.`);
            }}
          />
        )}

        {route === 'dokumen' && (
          <DokumenPage
            db={db}
            user={currentUser}
            fiscalYear={fiscalYear}
            onToast={toast}
            onAddDokumen={(d: DokumenKewangan) => {
              updateDb((prev) => ({
                ...prev,
                dokumen: [d, ...prev.dokumen],
                auditTrail: [
                  makeAuditLog(currentUser, 'MUAT_NAIK_DOKUMEN', 'Dokumen Kewangan', `${d.tajuk} (${d.kategori})`, d.id),
                  ...prev.auditTrail,
                ].slice(0, 500),
              }));
              toast('success', `Dokumen "${d.tajuk}" berjaya dimuat naik.`);
            }}
            onDeleteDokumen={async (id: string) => {
              const target = db.dokumen.find((x) => x.id === id);
              if (target) await deleteFileBlob(target.file.id);
              updateDb((prev) => ({
                ...prev,
                dokumen: prev.dokumen.filter((x) => x.id !== id),
                auditTrail: [
                  makeAuditLog(currentUser, 'PADAM_DOKUMEN', 'Dokumen Kewangan', `Memadam ${target?.tajuk || id}`, id),
                  ...prev.auditTrail,
                ].slice(0, 500),
              }));
              toast('info', 'Dokumen dipadam.');
            }}
          />
        )}

        {route === 'audit' && (
          <AuditPage
            db={db}
            user={currentUser}
            fiscalYear={fiscalYear}
            logoDataUrl={logoDataUrl}
            onToast={toast}
            onSaveChecklist={(item: SenaraiSemakAudit) => {
              updateDb((prev) => {
                const exists = prev.senaraiSemakAudit.some((x) => x.id === item.id);
                return {
                  ...prev,
                  senaraiSemakAudit: exists
                    ? prev.senaraiSemakAudit.map((x) => (x.id === item.id ? item : x))
                    : [item, ...prev.senaraiSemakAudit],
                  auditTrail: [
                    makeAuditLog(currentUser, exists ? 'KEMASKINI_SEMAK' : 'TAMBAH_SEMAK', 'Audit', `${item.perkara} (${item.status})`, item.id),
                    ...prev.auditTrail,
                  ].slice(0, 500),
                };
              });
              toast('success', 'Senarai semak audit dikemas kini.');
            }}
            onSaveTeguran={(item: TeguranAudit, isNew: boolean) => {
              updateDb((prev) => ({
                ...prev,
                teguranAudit: isNew
                  ? [item, ...prev.teguranAudit]
                  : prev.teguranAudit.map((x) => (x.id === item.id ? item : x)),
                auditTrail: [
                  makeAuditLog(currentUser, isNew ? 'TAMBAH_TEGURAN' : 'KEMASKINI_TEGURAN', 'Audit', `${item.noRujukan} — ${item.tajuk}`, item.id),
                  ...prev.auditTrail,
                ].slice(0, 500),
              }));
              toast('success', `Rekod teguran ${item.noRujukan} disimpan.`);
            }}
          />
        )}

        {route === 'kalendar' && (
          <KalendarPage
            db={db}
            user={currentUser}
            fiscalYear={fiscalYear}
            onToast={toast}
            onSaveEvent={(ev: KalendarEvent) => {
              updateDb((prev) => ({
                ...prev,
                kalendar: [...prev.kalendar, ev],
                auditTrail: [
                  makeAuditLog(currentUser, 'TAMBAH_ACARA', 'Kalendar', `${ev.tajuk} (${ev.tarikh})`, ev.id),
                  ...prev.auditTrail,
                ].slice(0, 500),
              }));
              toast('success', 'Acara kalendar kewangan ditambah.');
            }}
            onDeleteEvent={(id: string) => {
              updateDb((prev) => ({
                ...prev,
                kalendar: prev.kalendar.filter((x) => x.id !== id),
              }));
              toast('info', 'Acara dipadam.');
            }}
          />
        )}

        {route === 'pengguna' && (
          <PenggunaTetapanPage
            db={db}
            user={currentUser}
            logoDataUrl={logoDataUrl}
            onUploadLogo={handleUploadLogo}
            onRemoveLogo={handleRemoveLogo}
            onToast={toast}
            onUpdateProfile={(profile: SchoolProfile) => {
              updateDb((prev) => ({
                ...prev,
                schoolProfile: profile,
                auditTrail: [
                  makeAuditLog(currentUser, 'KEMASKINI_SEKOLAH', 'Tetapan', 'Maklumat rasmi sekolah dikemas kini.'),
                  ...prev.auditTrail,
                ].slice(0, 500),
              }));
              toast('success', 'Maklumat rasmi sekolah berjaya disimpan.');
            }}
            onSaveUser={(u: UserAccount, isNew: boolean) => {
              updateDb((prev) => ({
                ...prev,
                users: isNew ? [...prev.users, u] : prev.users.map((x) => (x.id === u.id ? u : x)),
                auditTrail: [
                  makeAuditLog(
                    currentUser,
                    isNew ? 'TAMBAH_PENGGUNA' : 'KEMASKINI_PENGGUNA',
                    'Pengguna & RBAC',
                    `${u.name} (${u.username})`,
                    u.id
                  ),
                  ...prev.auditTrail,
                ].slice(0, 500),
              }));
              toast('success', isNew ? 'Pengguna baharu ditambah.' : 'Status pengguna dikemas kini.');
            }}
            onChangePassword={async (userId: string, newPass: string) => {
              const target = db.users.find((x) => x.id === userId);
              if (!target) return;
              const newHash = await hashPassword(newPass, target.salt);
              updateDb((prev) => ({
                ...prev,
                users: prev.users.map((x) => (x.id === userId ? { ...x, passwordHash: newHash } : x)),
                auditTrail: [
                  makeAuditLog(currentUser, 'TUKAR_KATA_LALUAN', 'Profil', 'Kata laluan dikemas kini.'),
                  ...prev.auditTrail,
                ].slice(0, 500),
              }));
              toast('success', 'Kata laluan berjaya ditukar.');
            }}
            onLoadDemo={handleLoadDemo}
            onClearDemo={handleClearDemo}
            onExportBackup={() => {
              const backup = { ...db, lastBackupAt: new Date().toISOString() };
              updateDb(() => backup);
              const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `Sandaran_Kewangan_SK_Bahang_${todayISO()}.json`;
              a.click();
              URL.revokeObjectURL(url);
              toast('success', 'Sandaran JSON berjaya dimuat turun.');
            }}
            onImportBackup={async (file: File) => {
              try {
                const text = await file.text();
                const parsed = JSON.parse(text) as PortalDatabase;
                if (!parsed || !Array.isArray(parsed.users) || !parsed.schoolProfile) {
                  toast('error', 'Format fail sandaran JSON tidak sah.');
                  return;
                }
                updateDb(() => parsed);
                toast('success', 'Data sandaran berjaya dipulihkan.');
              } catch {
                toast('error', 'Gagal membaca fail sandaran JSON.');
              }
            }}
          />
        )}
      </AppShell>

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        db={db}
        user={currentUser}
        onNavigate={setRoute}
      />

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))}
      />
    </>
  );
}
