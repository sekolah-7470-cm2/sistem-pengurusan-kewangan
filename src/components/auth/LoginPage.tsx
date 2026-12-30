import React, { useState } from 'react';
import { Eye, EyeOff, Lock, User, ExternalLink, Upload } from 'lucide-react';
import { SchoolProfile, UserAccount } from '../../types/finance';
import { ROLE_LABELS } from '../../utils/constants';
import { SchoolLogo } from '../ui/SchoolLogo';
import { Button, Field, inputCls } from '../ui/Primitives';

export function LoginPage({
  profile,
  logoDataUrl,
  users,
  onLogin,
  onUploadLogo,
}: {
  profile: SchoolProfile;
  logoDataUrl: string | null;
  users: UserAccount[];
  onLogin: (username: string, password: string) => Promise<string | null>;
  onUploadLogo: (file: File) => Promise<void>;
}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showQuickRoles, setShowQuickRoles] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password) {
      setError('Sila masukkan ID Pengguna dan Kata Laluan.');
      return;
    }
    setLoading(true);
    try {
      const msg = await onLogin(username.trim(), password);
      if (msg) setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await onUploadLogo(file);
    e.target.value = '';
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col lg:flex-row">
      {/* Left Maroon Identity Panel */}
      <div className="lg:w-[46%] xl:w-[44%] bg-[#7A1426] text-white px-8 py-12 lg:px-14 lg:py-16 flex flex-col justify-between relative overflow-hidden">
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.07]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 18% 20%, #ffffff 0%, transparent 45%), radial-gradient(circle at 85% 80%, #ffffff 0%, transparent 40%)',
          }}
        />
        <div className="relative z-10">
          <div className="flex items-center gap-4">
            <SchoolLogo logoDataUrl={logoDataUrl} size="xl" variant="dark" />
            <div>
              <p className="text-xs font-medium tracking-wider text-white/80">
                Kementerian Pendidikan Malaysia
              </p>
              <p className="text-sm font-semibold text-white/95 mt-0.5">
                {profile.kodSekolah} · Penampang, Sabah
              </p>
            </div>
          </div>

          <div className="mt-10 lg:mt-14 max-w-md">
            <h1 className="text-3xl lg:text-4xl font-bold tracking-tight leading-[1.15] text-balance">
              PORTAL KEWANGAN
              <br />
              SEKOLAH KEBANGSAAN BAHANG
            </h1>
            <p className="mt-4 text-base font-medium tracking-wide text-white/90">
              Moto: {profile.moto}
            </p>
            <p className="mt-6 text-sm leading-relaxed text-white/80">
              Sistem pengurusan kewangan digital rasmi bagi peruntukan KWK & SUWA,
              buku tunai, baucar bayaran, resit terimaan, panitia, unit khas,
              dokumen dan audit sekolah.
            </p>
          </div>
        </div>

        <div className="relative z-10 mt-12 pt-6 border-t border-white/15 text-xs text-white/80 space-y-1">
          <p className="font-semibold text-white">{profile.nama}</p>
          <p>{profile.alamat}</p>
          <p>
            Telefon: {profile.telefon} · E-mel: {profile.emel}
          </p>
          <a
            href={profile.lamanWeb}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-white/95 underline underline-offset-4 hover:text-white pt-1"
          >
            Laman Rasmi SK Bahang <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Right Login Form Panel */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 lg:px-14">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-[#1D2433] tracking-tight">
              Log Masuk Pengguna
            </h2>
            <p className="mt-1.5 text-sm text-[#525B6E]">
              Masukkan ID pengguna dan kata laluan mengikut peranan jawatan anda.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="bg-white border border-[#E2E5EB] rounded-lg p-6 sm:p-7 space-y-5"
          >
            <Field label="ID Pengguna" required>
              <div className="relative">
                <User className="w-4 h-4 text-[#6E778A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="cth. gurubesar / ptkewangan"
                  className={`${inputCls} pl-9`}
                />
              </div>
            </Field>

            <Field label="Kata Laluan" required>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#6E778A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata laluan"
                  className={`${inputCls} pl-9 pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6E778A] hover:text-[#1D2433] p-1 cursor-pointer"
                  aria-label={showPass ? 'Sembunyi kata laluan' : 'Papar kata laluan'}
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </Field>

            {error && (
              <div className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3 py-2.5">
                {error}
              </div>
            )}

            <Button type="submit" disabled={loading} className="w-full py-2.5">
              {loading ? 'Mengesahkan...' : 'Log Masuk ke Portal'}
            </Button>
          </form>

          {/* Optional logo upload notice when official emblem not yet uploaded */}
          {!logoDataUrl && (
            <div className="mt-4 flex items-center justify-between gap-3 px-4 py-3 bg-white border border-[#E2E5EB] rounded-lg text-xs text-[#525B6E]">
              <span>Belum memuat naik logo rasmi SK Bahang?</span>
              <label className="inline-flex items-center gap-1.5 font-semibold text-[#7A1426] hover:underline cursor-pointer whitespace-nowrap shrink-0">
                <Upload className="w-3.5 h-3.5" />
                Muat Naik
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  onChange={handleLogoFile}
                  className="hidden"
                />
              </label>
            </div>
          )}

          {/* Quick Role Reference (Clearly Labeled Initial Accounts) */}
          <div className="mt-5">
            <button
              type="button"
              onClick={() => setShowQuickRoles((v) => !v)}
              className="text-xs font-medium text-[#7A1426] hover:underline cursor-pointer"
            >
              {showQuickRoles
                ? 'Sembunyikan senarai ID akaun asas (9 peranan RBAC)'
                : 'Lihat senarai ID akaun asas (9 peranan RBAC)'}
            </button>

            {showQuickRoles && (
              <div className="mt-2.5 bg-white border border-[#E2E5EB] rounded-lg overflow-hidden">
                <div className="px-3.5 py-2 bg-[#F9FAFB] border-b border-[#E2E5EB] text-[11px] text-[#525B6E]">
                  Kata laluan awal: <span className="num font-semibold text-[#1D2433]">skb2026</span> (sila tukar selepas log masuk). Klik untuk isi automatik.
                </div>
                <div className="divide-y divide-[#F1F3F6] max-h-60 overflow-y-auto">
                  {users
                    .filter((u) => u.active)
                    .map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          setUsername(u.username);
                          setPassword('skb2026');
                          setError(null);
                        }}
                        className="w-full px-3.5 py-2 text-left hover:bg-[#FCF4F5] transition-colors flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#1D2433] truncate">
                            {ROLE_LABELS[u.role]}
                          </div>
                          <div className="text-[11px] text-[#6E778A] truncate">
                            {u.panitiaId ? `Panitia ${u.panitiaId}` : u.unitId || u.jawatan}
                          </div>
                        </div>
                        <span className="num text-[11px] text-[#7A1426] shrink-0">
                          {u.username}
                        </span>
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
