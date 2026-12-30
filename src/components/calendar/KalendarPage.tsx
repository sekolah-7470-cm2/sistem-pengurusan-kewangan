import React, { useMemo, useState } from 'react';
import { Plus, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { KalendarEvent, PortalDatabase, UserAccount } from '../../types/finance';
import { BULAN_MELAYU_PENUH, PERMISSIONS } from '../../utils/constants';
import { formatTarikhRingkas, genId, todayISO } from '../../utils/format';
import { Button, Field, inputCls, Modal, PageHeader, Panel, selectCls } from '../ui/Primitives';

export function KalendarPage({
  db,
  user,
  fiscalYear,
  onSaveEvent,
  onDeleteEvent,
  onToast,
}: {
  db: PortalDatabase;
  user: UserAccount;
  fiscalYear: number;
  onSaveEvent: (ev: KalendarEvent) => void;
  onDeleteEvent: (id: string) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}) {
  const canManage = PERMISSIONS.canManageFinance(user.role);
  const [month, setMonth] = useState(new Date().getMonth());
  const [modalOpen, setModalOpen] = useState(false);

  const [tarikh, setTarikh] = useState(todayISO());
  const [tajuk, setTajuk] = useState('');
  const [jenis, setJenis] = useState<KalendarEvent['jenis']>('TARIKH_AKHIR');
  const [catatan, setCatatan] = useState('');

  // Combine custom calendar events with actual voucher & receipt dates
  const items = useMemo(() => {
    const combined: Array<{
      id: string;
      tarikh: string;
      tajuk: string;
      label: string;
      tone: string;
      deletable: boolean;
    }> = [];

    for (const ev of db.kalendar.filter((e) => e.tahun === fiscalYear)) {
      combined.push({
        id: ev.id,
        tarikh: ev.tarikh,
        tajuk: ev.tajuk,
        label: ev.jenis.replace('_', ' '),
        tone: 'text-[#7A1426]',
        deletable: canManage,
      });
    }
    for (const v of db.baucar.filter((x) => x.tahun === fiscalYear)) {
      combined.push({
        id: `v-${v.id}`,
        tarikh: v.tarikh,
        tajuk: `${v.noBaucar} — ${v.namaPenerima}`,
        label: 'Baucar',
        tone: 'text-[#B45309]',
        deletable: false,
      });
    }
    for (const r of db.resit.filter((x) => x.tahun === fiscalYear)) {
      combined.push({
        id: `r-${r.id}`,
        tarikh: r.tarikh,
        tajuk: `${r.noResit} — ${r.namaPembayar}`,
        label: 'Resit',
        tone: 'text-[#15803D]',
        deletable: false,
      });
    }
    return combined.sort((a, b) => a.tarikh.localeCompare(b.tarikh));
  }, [db.kalendar, db.baucar, db.resit, fiscalYear, canManage]);

  const monthItems = useMemo(
    () =>
      items.filter((i) => {
        const d = new Date(`${i.tarikh}T00:00:00`);
        return d.getFullYear() === fiscalYear && d.getMonth() === month;
      }),
    [items, fiscalYear, month]
  );

  const firstDay = new Date(fiscalYear, month, 1).getDay();
  const daysInMonth = new Date(fiscalYear, month + 1, 0).getDate();
  const cells = Array.from({ length: firstDay + daysInMonth }, (_, idx) =>
    idx < firstDay ? null : idx - firstDay + 1
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tajuk.trim()) {
      onToast('error', 'Sila masukkan tajuk acara / tarikh akhir.');
      return;
    }
    onSaveEvent({
      id: genId('kal'),
      tahun: fiscalYear,
      tarikh,
      tajuk: tajuk.trim(),
      jenis,
      catatan: catatan.trim() || undefined,
      createdBy: user.name,
      createdAt: new Date().toISOString(),
    });
    setModalOpen(false);
    setTajuk('');
    setCatatan('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kalendar Kewangan"
        description={`Jadual tarikh akhir, mesyuarat JPKA, baucar dan resit bagi tahun kewangan ${fiscalYear}.`}
        actions={
          canManage ? (
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" /> Tambah Acara
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Panel className="lg:col-span-8 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#1D2433]">
              {BULAN_MELAYU_PENUH[month]} {fiscalYear}
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setMonth((m) => (m === 0 ? 11 : m - 1))}
                className="p-1.5 rounded hover:bg-[#F1F3F6] cursor-pointer"
                aria-label="Bulan sebelum"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setMonth((m) => (m === 11 ? 0 : m + 1))}
                className="p-1.5 rounded hover:bg-[#F1F3F6] cursor-pointer"
                aria-label="Bulan seterusnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#525B6E] mb-1">
            {['Ahd', 'Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab'].map((d) => (
              <div key={d} className="py-1">{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {cells.map((day, idx) => {
              if (!day) return <div key={idx} className="h-20 rounded bg-[#F9FAFB]" />;
              const iso = `${fiscalYear}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const dayEvents = items.filter((i) => i.tarikh === iso);
              return (
                <div
                  key={idx}
                  className="h-20 p-1.5 border border-[#E2E5EB] rounded bg-white flex flex-col overflow-hidden"
                >
                  <span className="num text-[11px] font-semibold text-[#1D2433]">{day}</span>
                  <div className="mt-0.5 space-y-0.5 overflow-hidden">
                    {dayEvents.slice(0, 2).map((ev) => (
                      <div key={ev.id} className={`text-[10px] truncate font-medium ${ev.tone}`}>
                        {ev.tajuk}
                      </div>
                    ))}
                    {dayEvents.length > 2 && (
                      <div className="text-[10px] text-[#6E778A]">+{dayEvents.length - 2} lagi</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel className="lg:col-span-4 overflow-hidden h-fit">
          <div className="px-5 py-4 border-b border-[#E2E5EB]">
            <h3 className="text-sm font-bold text-[#1D2433]">
              Agenda {BULAN_MELAYU_PENUH[month]} ({monthItems.length})
            </h3>
          </div>
          {monthItems.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-[#6E778A]">
              Tiada aktiviti atau rekod pada bulan ini.
            </div>
          ) : (
            <div className="divide-y divide-[#F1F3F6] max-h-[420px] overflow-y-auto">
              {monthItems.map((it) => (
                <div key={it.id} className="px-5 py-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] flex items-center gap-1.5">
                      <span className="num text-[#6E778A]">{formatTarikhRingkas(it.tarikh)}</span>
                      <span>·</span>
                      <span className={`font-semibold ${it.tone}`}>{it.label}</span>
                    </div>
                    <div className="text-xs font-medium text-[#1D2433] mt-0.5">{it.tajuk}</div>
                  </div>
                  {it.deletable && (
                    <button
                      type="button"
                      onClick={() => onDeleteEvent(it.id)}
                      className="text-[#6E778A] hover:text-[#B91C1C] p-1 cursor-pointer"
                      aria-label="Padam acara"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Tambah Acara Kalendar Kewangan"
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit" form="form-kalendar">Simpan</Button>
          </>
        }
      >
        <form id="form-kalendar" onSubmit={handleSubmit} className="space-y-4">
          <Field label="Tarikh" required>
            <input type="date" value={tarikh} onChange={(e) => setTarikh(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Jenis" required>
            <select value={jenis} onChange={(e) => setJenis(e.target.value as KalendarEvent['jenis'])} className={selectCls}>
              <option value="TARIKH_AKHIR">Tarikh Akhir</option>
              <option value="MESYUARAT">Mesyuarat JPKA</option>
              <option value="AUDIT">Audit / Pemantauan</option>
              <option value="PERUNTUKAN">Penerimaan Peruntukan</option>
              <option value="LAIN">Lain-lain</option>
            </select>
          </Field>
          <Field label="Tajuk Acara" required>
            <input type="text" value={tajuk} onChange={(e) => setTajuk(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Catatan">
            <textarea rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} className={inputCls} />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
