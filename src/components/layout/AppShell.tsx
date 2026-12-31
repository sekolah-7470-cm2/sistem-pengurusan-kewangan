import React, { useState, useRef, useEffect } from 'react';
import {
  LayoutDashboard,
  Wallet,
  BookOpenCheck,
  FileSignature,
  ReceiptText,
  BarChart3,
  GraduationCap,
  Building2,
  FolderArchive,
  ShieldCheck,
  CalendarDays,
  Users,
  Search,
  Bell,
  LogOut,
  Menu,
  X,
  ChevronDown,
} from 'lucide-react';
import {
  NotifikasiItem,
  PageRoute,
  SchoolProfile,
  UserAccount,
} from '../../types/finance';
import { FISCAL_YEARS, PERMISSIONS, ROLE_LABELS } from '../../utils/constants';
import { formatTarikhRingkas } from '../../utils/format';
import { SchoolLogo } from '../ui/SchoolLogo';

const NAV_ITEMS: Array<{
  route: PageRoute;
  label: string;
  section: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { route: 'dashboard', label: 'Dashboard Utama', section: 'Utama', icon: LayoutDashboard },
  { route: 'peruntukan', label: 'Maklumat Peruntukan', section: 'Pengurusan Kewangan', icon: Wallet },
  { route: 'buku-tunai', label: 'Nota Minta', section: 'Pengurusan Kewangan', icon: BookOpenCheck },
  { route: 'baucar', label: 'Baucar Bayaran', section: 'Pengurusan Kewangan', icon: FileSignature },
  { route: 'resit', label: 'Resit Terimaan', section: 'Pengurusan Kewangan', icon: ReceiptText },
  { route: 'laporan', label: 'Laporan Kewangan', section: 'Pengurusan Kewangan', icon: BarChart3 },
  { route: 'panitia', label: 'Pengurusan Panitia', section: 'Panitia & Unit', icon: GraduationCap },
  { route: 'unit-khas', label: 'Unit Khas', section: 'Panitia & Unit', icon: Building2 },
  { route: 'dokumen', label: 'Dokumen Kewangan', section: 'Arkib & Kawalan', icon: FolderArchive },
  { route: 'audit', label: 'Audit & Pemantauan', section: 'Arkib & Kawalan', icon: ShieldCheck },
  { route: 'kalendar', label: 'Kalendar Kewangan', section: 'Arkib & Kawalan', icon: CalendarDays },
  { route: 'pengguna', label: 'Pengguna & Tetapan', section: 'Sistem', icon: Users },
];

export function AppShell({
  profile,
  logoDataUrl,
  user,
  route,
  onNavigate,
  fiscalYear,
  onFiscalYearChange,
  notifikasi,
  onMarkAllRead,
  onOpenSearch,
  onLogout,
  children,
}: {
  profile: SchoolProfile;
  logoDataUrl: string | null;
  user: UserAccount;
  route: PageRoute;
  onNavigate: (r: PageRoute) => void;
  fiscalYear: number;
  onFiscalYearChange: (y: number) => void;
  notifikasi: NotifikasiItem[];
  onMarkAllRead: () => void;
  onOpenSearch: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const allowed = PERMISSIONS.allowedRoutes(user.role);
  const visibleItems = NAV_ITEMS.filter((item) => allowed.includes(item.route));
  const sections = Array.from(new Set(visibleItems.map((i) => i.section)));

  const relevantNotifs = notifikasi.filter(
    (n) => !n.targetRoles || n.targetRoles.includes(user.role)
  );
  const unreadCount = relevantNotifs.filter((n) => !n.dibaca).length;

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const currentNav = NAV_ITEMS.find((n) => n.route === route);

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#540D1B] text-white w-64">
      <div className="px-5 py-5 border-b border-white/10 flex items-center gap-3">
        <SchoolLogo logoDataUrl={logoDataUrl} size="md" variant="dark" />
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-medium text-white/70 tracking-wide truncate">
            PORTAL KEWANGAN
          </div>
          <div className="text-sm font-bold text-white leading-tight truncate">
            SK Bahang
          </div>
          <div className="text-[11px] text-white/75 truncate">{profile.moto}</div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1 text-white/80 hover:text-white cursor-pointer"
          aria-label="Tutup menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Menu Utama">
        {sections.map((section) => (
          <div key={section}>
            <div className="px-3 mb-1.5 text-[11px] font-medium text-white/55">
              {section}
            </div>
            <div className="space-y-0.5">
              {visibleItems
                .filter((i) => i.section === section)
                .map((item) => {
                  const Icon = item.icon;
                  const active = route === item.route;
                  return (
                    <button
                      key={item.route}
                      type="button"
                      onClick={() => {
                        onNavigate(item.route);
                        setSidebarOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-white text-[#540D1B]'
                          : 'text-white/85 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-white/10 text-[11px] text-white/65 space-y-0.5">
        <div className="font-medium text-white/90 truncate">{profile.kodSekolah} · Penampang</div>
        <div className="truncate">Tel: {profile.telefon}</div>
        <button
          type="button"
          onClick={onLogout}
          className="mt-2.5 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-white/10 hover:bg-white/20 text-white text-xs font-medium transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Log Keluar
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F6F7F9]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen no-print">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{SidebarContent}</div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E2E5EB] px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-md text-[#1D2433] hover:bg-[#F1F3F6] cursor-pointer"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:block min-w-0">
              <div className="text-xs text-[#6E778A] truncate">
                {profile.nama} · {currentNav?.label || 'Dashboard'}
              </div>
            </div>
            <div className="sm:hidden text-sm font-bold text-[#7A1426] truncate">
              SK Bahang
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Global Search Trigger */}
            <button
              type="button"
              onClick={onOpenSearch}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-[#E2E5EB] bg-[#F6F7F9] hover:bg-[#F1F3F6] text-xs text-[#525B6E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="Carian global"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Cari rekod...</span>
            </button>

            {/* Fiscal Year Filter */}
            <select
              value={fiscalYear}
              onChange={(e) => onFiscalYearChange(Number(e.target.value))}
              aria-label="Tahun Kewangan"
              className="num px-2.5 py-1.5 rounded-md border border-[#E2E5EB] bg-white text-xs font-semibold text-[#1D2433] cursor-pointer"
            >
              {FISCAL_YEARS.map((y) => (
                <option key={y} value={y}>
                  Tahun {y}
                </option>
              ))}
            </select>

            {/* Notifications */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative p-2 rounded-md text-[#525B6E] hover:bg-[#F1F3F6] hover:text-[#1D2433] cursor-pointer"
                aria-label="Notifikasi"
              >
                <Bell className="w-4.5 h-4.5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#7A1426] text-white text-[10px] font-bold flex items-center justify-center num">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-[#E2E5EB] rounded-lg shadow-lg z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#E2E5EB] flex items-center justify-between">
                    <span className="text-xs font-bold text-[#1D2433]">
                      Notifikasi ({unreadCount} belum dibaca)
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={onMarkAllRead}
                        className="text-[11px] font-semibold text-[#7A1426] hover:underline cursor-pointer"
                      >
                        Tanda semua dibaca
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#F1F3F6]">
                    {relevantNotifs.length === 0 ? (
                      <div className="px-4 py-8 text-center text-xs text-[#6E778A]">
                        Tiada notifikasi sistem buat masa ini.
                      </div>
                    ) : (
                      relevantNotifs.slice(0, 10).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (n.pautan && allowed.includes(n.pautan)) {
                              onNavigate(n.pautan);
                            }
                            setNotifOpen(false);
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-[#F9FAFB] cursor-pointer ${
                            !n.dibaca ? 'bg-[#FCF4F5]/60' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-semibold text-[#1D2433]">
                              {n.tajuk}
                            </span>
                            <span className="num text-[10px] text-[#6E778A] shrink-0">
                              {formatTarikhRingkas(n.tarikh)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#525B6E] leading-relaxed">
                            {n.mesej}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                className="flex items-center gap-2 pl-2 pr-1.5 py-1 rounded-md hover:bg-[#F1F3F6] transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 rounded-md bg-[#7A1426] text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {user.name
                    .split(' ')
                    .slice(0, 2)
                    .map((s) => s[0])
                    .join('')
                    .toUpperCase()}
                </div>
                <div className="hidden md:block text-left min-w-0 max-w-[160px]">
                  <div className="text-xs font-semibold text-[#1D2433] truncate">
                    {user.name}
                  </div>
                  <div className="text-[11px] text-[#6E778A] truncate">
                    {ROLE_LABELS[user.role]}
                  </div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-[#6E778A] hidden md:block" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white border border-[#E2E5EB] rounded-lg shadow-lg z-40 py-1.5">
                  <div className="px-3.5 py-2 border-b border-[#E2E5EB]">
                    <div className="text-xs font-bold text-[#1D2433] truncate">{user.name}</div>
                    <div className="text-[11px] text-[#525B6E] truncate">{ROLE_LABELS[user.role]}</div>
                    <div className="text-[11px] text-[#6E778A] num truncate">{user.username}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('pengguna');
                      setProfileOpen(false);
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs text-[#1D2433] hover:bg-[#F1F3F6] cursor-pointer"
                  >
                    Tetapan Profil & Kata Laluan
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onLogout();
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    Log Keluar
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        {/* Quiet School Footer */}
        <footer className="px-6 py-4 border-t border-[#E2E5EB] bg-white text-xs text-[#6E778A] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 no-print">
          <span>
            {profile.nama} ({profile.kodSekolah}) · {profile.alamat}
          </span>
          <span>Moto: {profile.moto}</span>
        </footer>
      </div>
    </div>
  );
}
