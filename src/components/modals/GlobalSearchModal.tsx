import React, { useMemo, useState, useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { PageRoute, PortalDatabase, UserAccount } from '../../types/finance';
import { PERMISSIONS } from '../../utils/constants';
import { formatRM, formatTarikhRingkas } from '../../utils/format';

export function GlobalSearchModal({
  open,
  onClose,
  db,
  user,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  db: PortalDatabase;
  user: UserAccount;
  onNavigate: (r: PageRoute) => void;
}) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const allowed = PERMISSIONS.allowedRoutes(user.role);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery('');
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const items: Array<{
      id: string;
      kategori: string;
      tajuk: string;
      meta: string;
      route: PageRoute;
    }> = [];

    if (allowed.includes('peruntukan')) {
      db.peruntukan
        .filter((p) => `${p.kodPeruntukan} ${p.jenis} ${p.kodAkaun} ${p.catatan || ''}`.toLowerCase().includes(q))
        .slice(0, 5)
        .forEach((p) => {
          items.push({
            id: `p-${p.id}`,
            kategori: 'Peruntukan',
            tajuk: `${p.kodPeruntukan} — ${p.jenis}`,
            meta: `${formatRM(p.jumlahDiterima)} · ${formatTarikhRingkas(p.tarikhPenerimaan)}`,
            route: 'peruntukan',
          });
        });
    }

    if (allowed.includes('buku-tunai')) {
      db.bukuTunai
        .filter((b) => `${b.noRujukan} ${b.butiran} ${b.kodAkaun}`.toLowerCase().includes(q))
        .slice(0, 6)
        .forEach((b) => {
          items.push({
            id: `bt-${b.id}`,
            kategori: 'Buku Tunai',
            tajuk: `${b.noRujukan} — ${b.butiran}`,
            meta: `${formatRM(b.terimaan > 0 ? b.terimaan : b.bayaran)} · ${formatTarikhRingkas(b.tarikh)}`,
            route: 'buku-tunai',
          });
        });
    }

    if (allowed.includes('baucar')) {
      db.baucar
        .filter((v) => `${v.noBaucar} ${v.namaPenerima} ${v.tujuan} ${v.kodAkaun}`.toLowerCase().includes(q))
        .slice(0, 5)
        .forEach((v) => {
          items.push({
            id: `v-${v.id}`,
            kategori: 'Baucar Bayaran',
            tajuk: `${v.noBaucar} — ${v.namaPenerima}`,
            meta: `${formatRM(v.jumlah)} · ${v.status}`,
            route: 'baucar',
          });
        });
    }

    if (allowed.includes('resit')) {
      db.resit
        .filter((r) => `${r.noResit} ${r.namaPembayar} ${r.tujuan}`.toLowerCase().includes(q))
        .slice(0, 5)
        .forEach((r) => {
          items.push({
            id: `r-${r.id}`,
            kategori: 'Resit Terimaan',
            tajuk: `${r.noResit} — ${r.namaPembayar}`,
            meta: `${formatRM(r.jumlah)} · ${formatTarikhRingkas(r.tarikh)}`,
            route: 'resit',
          });
        });
    }

    if (allowed.includes('dokumen')) {
      db.dokumen
        .filter((d) => `${d.tajuk} ${d.kategori} ${d.noRujukan || ''}`.toLowerCase().includes(q))
        .slice(0, 5)
        .forEach((d) => {
          items.push({
            id: `d-${d.id}`,
            kategori: 'Dokumen',
            tajuk: d.tajuk,
            meta: `${d.kategori} · ${formatTarikhRingkas(d.tarikhDokumen)}`,
            route: 'dokumen',
          });
        });
    }

    if (allowed.includes('panitia') || allowed.includes('unit-khas')) {
      db.permohonan
        .filter((pm) => `${pm.noRujukan} ${pm.tajuk} ${pm.tujuan}`.toLowerCase().includes(q))
        .slice(0, 5)
        .forEach((pm) => {
          items.push({
            id: `pm-${pm.id}`,
            kategori: 'Permohonan',
            tajuk: `${pm.noRujukan} — ${pm.tajuk}`,
            meta: `${formatRM(pm.anggaranKos)} · ${pm.status}`,
            route: pm.unitType === 'PANITIA' ? 'panitia' : 'unit-khas',
          });
        });
    }

    if (allowed.includes('audit')) {
      db.teguranAudit
        .filter((a) => `${a.noRujukan} ${a.tajuk} ${a.butiranTeguran}`.toLowerCase().includes(q))
        .slice(0, 4)
        .forEach((a) => {
          items.push({
            id: `a-${a.id}`,
            kategori: 'Teguran Audit',
            tajuk: `${a.noRujukan} — ${a.tajuk}`,
            meta: a.status,
            route: 'audit',
          });
        });
    }

    return items;
  }, [query, db, allowed]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-start justify-center pt-[10vh] px-4 no-print"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white border border-[#E2E5EB] rounded-lg shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#E2E5EB]">
          <Search className="w-4 h-4 text-[#6E778A] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari no. baucar, resit, transaksi, dokumen, panitia atau teguran audit..."
            className="flex-1 text-sm text-[#1D2433] placeholder:text-[#8A93A5] outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#6E778A] hover:text-[#1D2433] cursor-pointer"
            aria-label="Tutup carian"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-[#F1F3F6]">
          {query.trim().length < 2 ? (
            <div className="px-4 py-8 text-center text-xs text-[#6E778A]">
              Taip sekurang-kurangnya 2 aksara untuk mencari merentas semua modul portal.
            </div>
          ) : results.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-[#6E778A]">
              Tiada rekod ditemui untuk "{query}".
            </div>
          ) : (
            results.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  onNavigate(r.route);
                  onClose();
                }}
                className="w-full px-4 py-3 text-left hover:bg-[#FCF4F5] flex items-center justify-between gap-4 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#7A1426]">{r.kategori}</div>
                  <div className="text-sm font-medium text-[#1D2433] truncate">{r.tajuk}</div>
                </div>
                <span className="num text-xs text-[#525B6E] shrink-0">{r.meta}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
