import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Database, Trash2, ArrowUpRight } from 'lucide-react';
import {
  PageRoute,
  PortalDatabase,
  UnitType,
  UserAccount,
  UserRole,
  VoucherStatus,
} from '../../types/finance';
import { BULAN_MELAYU, PERMISSIONS, ROLE_LABELS } from '../../utils/constants';
import {
  formatRM,
  formatTarikhRingkas,
  getUnitLabel,
  VOUCHER_STATUS_META,
} from '../../utils/format';
import { Button, PageHeader, Panel, StatusText } from '../ui/Primitives';

const CHART_COLORS = ['#7A1426', '#334155', '#B45309', '#15803D', '#1D4ED8', '#6D28D9'];

export function DashboardPage({
  db,
  user,
  fiscalYear,
  onNavigate,
  onLoadDemo,
  onClearDemo,
}: {
  db: PortalDatabase;
  user: UserAccount;
  fiscalYear: number;
  onNavigate: (r: PageRoute) => void;
  onLoadDemo: () => void;
  onClearDemo: () => void;
}) {
  const isAllFinance = PERMISSIONS.canViewAllFinance(user.role);
  const canManageDemo = PERMISSIONS.canManageFinance(user.role);

  const scopeFilter = useMemo(() => {
    return (unitType: UnitType, panitiaId?: string) => {
      if (isAllFinance) return true;
      if (user.role === UserRole.KETUA_PANITIA) {
        return unitType === UnitType.PANITIA && panitiaId === user.panitiaId;
      }
      if (user.role === UserRole.GPM_PSS) return unitType === UnitType.PSS;
      if (user.role === UserRole.PENYELARAS_PRASEKOLAH) return unitType === UnitType.PRASEKOLAH;
      if (user.role === UserRole.PENYELARAS_PPKI) return unitType === UnitType.PPKI;
      return false;
    };
  }, [isAllFinance, user]);

  const yearPeruntukan = useMemo(
    () => db.peruntukan.filter((p) => p.tahun === fiscalYear && scopeFilter(p.unitType, p.panitiaId)),
    [db.peruntukan, fiscalYear, scopeFilter]
  );

  const yearBukuTunai = useMemo(
    () =>
      db.bukuTunai
        .filter((b) => b.tahun === fiscalYear && scopeFilter(b.unitType, b.panitiaId))
        .sort((a, b) => a.tarikh.localeCompare(b.tarikh) || a.createdAt.localeCompare(b.createdAt)),
    [db.bukuTunai, fiscalYear, scopeFilter]
  );

  const yearBaucar = useMemo(
    () =>
      db.baucar
        .filter((v) => v.tahun === fiscalYear && scopeFilter(v.unitType, v.panitiaId))
        .sort((a, b) => b.tarikh.localeCompare(a.tarikh)),
    [db.baucar, fiscalYear, scopeFilter]
  );

  const yearResit = useMemo(
    () =>
      db.resit
        .filter((r) => r.tahun === fiscalYear && scopeFilter(r.unitType, r.panitiaId))
        .sort((a, b) => b.tarikh.localeCompare(a.tarikh)),
    [db.resit, fiscalYear, scopeFilter]
  );

  const hasDemoData = useMemo(
    () =>
      db.peruntukan.some((p) => p.isDemo) ||
      db.bukuTunai.some((b) => b.isDemo) ||
      db.baucar.some((v) => v.isDemo),
    [db]
  );

  const isDatabaseEmpty =
    yearPeruntukan.length === 0 &&
    yearBukuTunai.length === 0 &&
    yearBaucar.length === 0 &&
    yearResit.length === 0;

  // Live computed KPIs
  const jumlahPeruntukan = yearPeruntukan.reduce((sum, p) => sum + p.jumlahDiterima, 0);
  const jumlahTerimaan = yearBukuTunai.reduce((sum, b) => sum + b.terimaan, 0);
  const jumlahBayaran = yearBukuTunai.reduce((sum, b) => sum + b.bayaran, 0);
  const jumlahPerbelanjaan = jumlahBayaran;
  const bakiPeruntukan = jumlahPeruntukan - jumlahPerbelanjaan;
  const bilanganTransaksi = yearBukuTunai.length;

  // Monthly series for 3 charts
  const monthlyData = useMemo(() => {
    const months = BULAN_MELAYU.map((nama, idx) => ({
      bulan: nama,
      idx,
      terimaan: 0,
      bayaran: 0,
      baki: 0,
    }));

    for (const entry of yearBukuTunai) {
      const m = new Date(`${entry.tarikh}T00:00:00`).getMonth();
      if (m >= 0 && m < 12) {
        months[m].terimaan += entry.terimaan;
        months[m].bayaran += entry.bayaran;
      }
    }

    let running = 0;
    for (const m of months) {
      running += m.terimaan - m.bayaran;
      m.baki = Number(running.toFixed(2));
    }
    return months;
  }, [yearBukuTunai]);

  // Peruntukan by category (kod akaun / jenis)
  const categoryData = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of yearPeruntukan) {
      map.set(p.kodAkaun, (map.get(p.kodAkaun) || 0) + p.jumlahDiterima);
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [yearPeruntukan]);

  // Comparison: Peruntukan vs Perbelanjaan by kod akaun
  const comparisonData = useMemo(() => {
    const map = new Map<string, { kod: string; peruntukan: number; perbelanjaan: number }>();
    for (const p of yearPeruntukan) {
      const curr = map.get(p.kodAkaun) || { kod: p.kodAkaun, peruntukan: 0, perbelanjaan: 0 };
      curr.peruntukan += p.jumlahDiterima;
      map.set(p.kodAkaun, curr);
    }
    for (const b of yearBukuTunai) {
      if (b.bayaran > 0) {
        const curr = map.get(b.kodAkaun) || { kod: b.kodAkaun, peruntukan: 0, perbelanjaan: 0 };
        curr.perbelanjaan += b.bayaran;
        map.set(b.kodAkaun, curr);
      }
    }
    return Array.from(map.values());
  }, [yearPeruntukan, yearBukuTunai]);

  const pendingVouchers = yearBaucar.filter(
    (v) => v.status === VoucherStatus.MENUNGGU_SEMAKAN || v.status === VoucherStatus.DISEMAK
  );

  const recentNotifs = db.notifikasi
    .filter((n) => !n.targetRoles || n.targetRoles.includes(user.role))
    .slice(0, 5);

  const kpis = [
    {
      label: 'Jumlah Peruntukan Diterima',
      value: formatRM(jumlahPeruntukan),
      sub: `${yearPeruntukan.length} rekod peruntukan`,
    },
    {
      label: 'Jumlah Perbelanjaan',
      value: formatRM(jumlahPerbelanjaan),
      sub: jumlahPeruntukan > 0 ? `${((jumlahPerbelanjaan / jumlahPeruntukan) * 100).toFixed(1)}% daripada peruntukan` : '0.0% penggunaan',
    },
    {
      label: 'Baki Peruntukan',
      value: formatRM(bakiPeruntukan),
      sub: bakiPeruntukan < 0 ? 'Melebihi peruntukan' : 'Baki tersedia semasa',
      accent: bakiPeruntukan < 0 ? 'text-[#B91C1C]' : 'text-[#7A1426]',
    },
    {
      label: 'Jumlah Terimaan',
      value: formatRM(jumlahTerimaan),
      sub: `${yearResit.length} resit rasmi direkod`,
    },
    {
      label: 'Jumlah Bayaran',
      value: formatRM(jumlahBayaran),
      sub: `${yearBaucar.filter((v) => v.status === VoucherStatus.DILULUSKAN).length} baucar diluluskan`,
    },
    {
      label: 'Bilangan Transaksi',
      value: String(bilanganTransaksi),
      sub: `Tahun kewangan ${fiscalYear}`,
    },
  ];

  const toneForVoucher = (s: VoucherStatus) =>
    s === VoucherStatus.DILULUSKAN
      ? 'green'
      : s === VoucherStatus.DITOLAK
        ? 'red'
        : s === VoucherStatus.DISEMAK
          ? 'blue'
          : s === VoucherStatus.MENUNGGU_SEMAKAN
            ? 'amber'
            : 'neutral';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard Utama"
        description={`Ringkasan kewangan ${isAllFinance ? 'keseluruhan sekolah' : getUnitLabel(user.role === UserRole.KETUA_PANITIA ? UnitType.PANITIA : user.unitId === 'PSS' ? UnitType.PSS : user.unitId === 'PRASEKOLAH' ? UnitType.PRASEKOLAH : UnitType.PPKI, user.panitiaId)} · Tahun ${fiscalYear} · Peranan: ${ROLE_LABELS[user.role]}`}
        actions={
          canManageDemo ? (
            <>
              {hasDemoData ? (
                <Button variant="secondary" size="sm" onClick={onClearDemo}>
                  <Trash2 className="w-3.5 h-3.5" />
                  Padam Data Demo
                </Button>
              ) : (
                <Button variant="secondary" size="sm" onClick={onLoadDemo}>
                  <Database className="w-3.5 h-3.5" />
                  Muat Data Demo ({fiscalYear})
                </Button>
              )}
              <Button size="sm" onClick={() => onNavigate('baucar')}>
                Baucar Baharu
              </Button>
            </>
          ) : undefined
        }
      />

      {/* Explicit Demo Notice or Empty State Prompt */}
      {hasDemoData && (
        <div className="bg-[#FCF4F5] border border-[#F3D1D8] rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#540D1B]">
          <span>
            <strong>Mod Pratonton Data Demo:</strong> Sebahagian rekod yang dipaparkan dilabel sebagai{' '}
            <em>Data Demo</em> untuk tujuan pengujian sistem sahaja dan bukan rekod kewangan sebenar SK Bahang.
          </span>
          {canManageDemo && (
            <button
              type="button"
              onClick={onClearDemo}
              className="font-semibold underline hover:text-[#7A1426] cursor-pointer whitespace-nowrap"
            >
              Kosongkan Data Demo
            </button>
          )}
        </div>
      )}

      {isDatabaseEmpty && !hasDemoData && (
        <Panel className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-[#1D2433]">
              Tiada rekod kewangan bagi Tahun {fiscalYear}
            </h2>
            <p className="mt-1 text-xs text-[#525B6E]">
              Semua jumlah dipaparkan sebagai RM 0.00 mengikut rekod sebenar. Anda boleh mula memasukkan peruntukan dan transaksi, atau memuatkan data demo yang dilabel dengan jelas untuk menguji graf dan laporan.
            </p>
          </div>
          {canManageDemo && (
            <div className="flex flex-wrap gap-2 shrink-0">
              <Button variant="secondary" size="sm" onClick={onLoadDemo}>
                Muat Data Demo
              </Button>
              <Button size="sm" onClick={() => onNavigate('peruntukan')}>
                Tambah Peruntukan
              </Button>
            </div>
          )}
        </Panel>
      )}

      {/* A. 6 Financial KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" aria-label="Statistik Kewangan">
        {kpis.map((k) => (
          <Panel key={k.label} className="p-5">
            <div className="text-xs font-medium text-[#525B6E]">{k.label}</div>
            <div className={`mt-2 text-2xl font-bold num tracking-tight ${k.accent || 'text-[#1D2433]'}`}>
              {k.value}
            </div>
            <div className="mt-1 text-[11px] text-[#6E778A]">{k.sub}</div>
          </Panel>
        ))}
      </section>

      {/* B. Charts & Financial Analysis */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5" aria-label="Graf dan Analisis">
        {/* 1. Graf Perbelanjaan Bulanan */}
        <Panel className="p-5 lg:col-span-7">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-[#1D2433]">Graf Perbelanjaan Bulanan</h2>
            <p className="text-xs text-[#6E778A]">Aliran keluar mengikut bulan bagi tahun {fiscalYear} (RM)</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E5EB" vertical={false} />
                <XAxis dataKey="bulan" tick={{ fontSize: 11, fill: '#525B6E' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#525B6E' }} axisLine={false} tickLine={false} width={60} />
                <Tooltip
                  formatter={(v) => formatRM(Number(v ?? 0))}
                  contentStyle={{ borderColor: '#E2E5EB', fontSize: 12, borderRadius: 6 }}
                />
                <Bar dataKey="bayaran" name="Perbelanjaan" fill="#7A1426" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        {/* 2. Graf Peruntukan Mengikut Kategori */}
        <Panel className="p-5 lg:col-span-5">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-[#1D2433]">Peruntukan Mengikut Kategori</h2>
            <p className="text-xs text-[#6E778A]">Taburan kod akaun peruntukan diterima</p>
          </div>
          <div className="h-64 w-full">
            {categoryData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#6E778A]">
                Tiada data peruntukan untuk dipaparkan.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={82}
                    paddingAngle={2}
                  >
                    {categoryData.map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v) => formatRM(Number(v ?? 0))}
                    contentStyle={{ borderColor: '#E2E5EB', fontSize: 12, borderRadius: 6 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </Panel>

        {/* 3. Analisis Terimaan dan Bayaran */}
        <Panel className="p-5 lg:col-span-6">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-[#1D2433]">Analisis Terimaan dan Bayaran</h2>
            <p className="text-xs text-[#6E778A]">Perbandingan bulanan aliran tunai masuk dan keluar</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E5EB" vertical={false} />
                <XAxis dataKey="bulan" tick={{ fontSize: 11, fill: '#525B6E' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#525B6E' }} axisLine={false} tickLine={false} width={60} />
                <Tooltip
                  formatter={(v) => formatRM(Number(v ?? 0))}
                  contentStyle={{ borderColor: '#E2E5EB', fontSize: 12, borderRadius: 6 }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="terimaan" name="Terimaan" fill="#15803D" radius={[3, 3, 0, 0]} />
                <Bar dataKey="bayaran" name="Bayaran" fill="#7A1426" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        {/* 4. Analisis Baki Semasa */}
        <Panel className="p-5 lg:col-span-6">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-[#1D2433]">Analisis Baki Semasa</h2>
            <p className="text-xs text-[#6E778A]">Trend baki terkumpul Nota Minta sepanjang tahun</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E5EB" vertical={false} />
                <XAxis dataKey="bulan" tick={{ fontSize: 11, fill: '#525B6E' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#525B6E' }} axisLine={false} tickLine={false} width={60} />
                <Tooltip
                  formatter={(v) => formatRM(Number(v ?? 0))}
                  contentStyle={{ borderColor: '#E2E5EB', fontSize: 12, borderRadius: 6 }}
                />
                <Line
                  type="monotone"
                  dataKey="baki"
                  name="Baki Terkumpul"
                  stroke="#7A1426"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#7A1426' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        {/* 5. Perbandingan Peruntukan dengan Perbelanjaan */}
        <Panel className="p-5 lg:col-span-12">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-[#1D2433]">Perbandingan Peruntukan dengan Perbelanjaan</h2>
            <p className="text-xs text-[#6E778A]">Mengikut kod akaun kumpulan wang sekolah</p>
          </div>
          <div className="h-64 w-full">
            {comparisonData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#6E778A]">
                Tiada rekod perbandingan bagi tahun {fiscalYear}.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E5EB" vertical={false} />
                  <XAxis dataKey="kod" tick={{ fontSize: 11, fill: '#525B6E' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#525B6E' }} axisLine={false} tickLine={false} width={65} />
                  <Tooltip
                    formatter={(v) => formatRM(Number(v ?? 0))}
                    contentStyle={{ borderColor: '#E2E5EB', fontSize: 12, borderRadius: 6 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="peruntukan" name="Peruntukan" fill="#334155" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="perbelanjaan" name="Perbelanjaan" fill="#7A1426" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Panel>
      </section>

      {/* C. Recent Activity Feeds */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5" aria-label="Aktiviti Terkini">
        {/* Transaksi Kewangan Terkini */}
        <Panel className="overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E5EB] flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1D2433]">Transaksi Kewangan Terkini</h2>
            {PERMISSIONS.allowedRoutes(user.role).includes('buku-tunai') && (
              <button
                type="button"
                onClick={() => onNavigate('buku-tunai')}
                className="text-xs font-semibold text-[#7A1426] inline-flex items-center gap-1 hover:underline cursor-pointer"
              >
                Lihat semua <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {yearBukuTunai.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-[#6E778A]">Tiada transaksi direkodkan.</div>
          ) : (
            <div className="divide-y divide-[#F1F3F6]">
              {[...yearBukuTunai].reverse().slice(0, 5).map((t) => (
                <div key={t.id} className="px-5 py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#1D2433] truncate">{t.butiran}</div>
                    <div className="text-[11px] text-[#6E778A] num mt-0.5">
                      {formatTarikhRingkas(t.tarikh)} · {t.noRujukan} · {t.kodAkaun}
                    </div>
                  </div>
                  <div
                    className={`num text-xs font-semibold shrink-0 ${
                      t.terimaan > 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {t.terimaan > 0 ? `+${formatRM(t.terimaan)}` : `-${formatRM(t.bayaran)}`}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        {/* Baucar Bayaran Terkini & Menunggu Pengesahan */}
        <Panel className="overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E5EB] flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1D2433]">
              Baucar Bayaran Terkini ({pendingVouchers.length} menunggu pengesahan)
            </h2>
            {PERMISSIONS.allowedRoutes(user.role).includes('baucar') && (
              <button
                type="button"
                onClick={() => onNavigate('baucar')}
                className="text-xs font-semibold text-[#7A1426] inline-flex items-center gap-1 hover:underline cursor-pointer"
              >
                Lihat semua <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {yearBaucar.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-[#6E778A]">Tiada baucar bayaran direkodkan.</div>
          ) : (
            <div className="divide-y divide-[#F1F3F6]">
              {yearBaucar.slice(0, 5).map((v) => (
                <div key={v.id} className="px-5 py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#1D2433] truncate">
                      {v.noBaucar} — {v.namaPenerima}
                    </div>
                    <div className="text-[11px] text-[#6E778A] mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span className="num">{formatTarikhRingkas(v.tarikh)}</span>
                      <span>·</span>
                      <StatusText label={VOUCHER_STATUS_META[v.status].label} tone={toneForVoucher(v.status)} />
                    </div>
                  </div>
                  <div className="num text-xs font-semibold text-[#1D2433] shrink-0">
                    {formatRM(v.jumlah)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        {/* Resit Terimaan Terkini */}
        <Panel className="overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E5EB] flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1D2433]">Resit Terimaan Terkini</h2>
            {PERMISSIONS.allowedRoutes(user.role).includes('resit') && (
              <button
                type="button"
                onClick={() => onNavigate('resit')}
                className="text-xs font-semibold text-[#7A1426] inline-flex items-center gap-1 hover:underline cursor-pointer"
              >
                Lihat semua <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {yearResit.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-[#6E778A]">Tiada resit terimaan direkodkan.</div>
          ) : (
            <div className="divide-y divide-[#F1F3F6]">
              {yearResit.slice(0, 5).map((r) => (
                <div key={r.id} className="px-5 py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#1D2433] truncate">
                      {r.noResit} — {r.namaPembayar}
                    </div>
                    <div className="text-[11px] text-[#6E778A] num mt-0.5">
                      {formatTarikhRingkas(r.tarikh)} · {r.kodAkaun}
                    </div>
                  </div>
                  <div className="num text-xs font-semibold text-[#15803D] shrink-0">
                    {formatRM(r.jumlah)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        {/* Notifikasi Sistem */}
        <Panel className="overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E5EB]">
            <h2 className="text-sm font-bold text-[#1D2433]">Notifikasi Sistem</h2>
          </div>
          {recentNotifs.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-[#6E778A]">
              Tiada notifikasi tindakan buat masa ini.
            </div>
          ) : (
            <div className="divide-y divide-[#F1F3F6]">
              {recentNotifs.map((n) => (
                <div key={n.id} className="px-5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1D2433]">{n.tajuk}</span>
                    <span className="num text-[11px] text-[#6E778A] shrink-0">
                      {formatTarikhRingkas(n.tarikh)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#525B6E] mt-0.5 leading-relaxed">{n.mesej}</p>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </section>
    </div>
  );
}
