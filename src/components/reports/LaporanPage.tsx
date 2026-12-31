import React, { useMemo, useState } from 'react';
import { Printer, FileDown, FileSpreadsheet, Search } from 'lucide-react';
import { PortalDatabase, TransactionType } from '../../types/finance';
import { BULAN_MELAYU_PENUH, KOD_AKAUN_LIST } from '../../utils/constants';
import { formatRM, formatTarikhRingkas, getUnitLabel } from '../../utils/format';
import { exportGenericReportPDF, exportToExcel } from '../../services/exports';
import {
  Button,
  EmptyState,
  inputCls,
  OfficialPrintHeader,
  PageHeader,
  Panel,
} from '../ui/Primitives';

type ReportType =
  | 'buku-tunai'
  | 'terimaan'
  | 'bayaran'
  | 'bulanan'
  | 'tahunan'
  | 'baki-peruntukan'
  | 'kod-akaun'
  | 'panitia-unit';

const REPORT_LIST: Array<{ id: ReportType; label: string }> = [
  { id: 'buku-tunai', label: 'Laporan Nota Minta' },
  { id: 'terimaan', label: 'Laporan Terimaan' },
  { id: 'bayaran', label: 'Laporan Bayaran' },
  { id: 'bulanan', label: 'Perbelanjaan Bulanan' },
  { id: 'tahunan', label: 'Perbelanjaan Tahunan' },
  { id: 'baki-peruntukan', label: 'Baki Peruntukan' },
  { id: 'kod-akaun', label: 'Mengikut Kod Akaun' },
  { id: 'panitia-unit', label: 'Mengikut Panitia & Unit' },
];

export function LaporanPage({
  db,
  fiscalYear,
  logoDataUrl,
  onToast,
}: {
  db: PortalDatabase;
  fiscalYear: number;
  logoDataUrl: string | null;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}) {
  const [reportType, setReportType] = useState<ReportType>('buku-tunai');
  const [search, setSearch] = useState('');
  const [selectedMonth, setSelectedMonth] = useState<number>(-1);

  const yearTx = useMemo(
    () =>
      db.bukuTunai
        .filter((b) => b.tahun === fiscalYear)
        .filter((b) => {
          if (selectedMonth < 0) return true;
          return new Date(`${b.tarikh}T00:00:00`).getMonth() === selectedMonth;
        })
        .sort((a, b) => a.tarikh.localeCompare(b.tarikh)),
    [db.bukuTunai, fiscalYear, selectedMonth]
  );

  const yearPer = useMemo(
    () => db.peruntukan.filter((p) => p.tahun === fiscalYear),
    [db.peruntukan, fiscalYear]
  );

  const reportData = useMemo((): {
    title: string;
    headers: string[];
    rows: Array<Array<string | number>>;
    numericCols: number[];
  } => {
    const q = search.trim().toLowerCase();
    const filterRow = (row: Array<string | number>) =>
      !q || row.join(' ').toLowerCase().includes(q);

    if (reportType === 'buku-tunai') {
      let run = 0;
      const rows = yearTx
        .map((t) => {
          run = Number((run + t.terimaan - t.bayaran).toFixed(2));
          return [
            formatTarikhRingkas(t.tarikh),
            t.butiran,
            t.noRujukan || '-',
            t.terimaan > 0 ? formatRM(t.terimaan) : '-',
            t.bayaran > 0 ? formatRM(t.bayaran) : '-',
            formatRM(run),
          ];
        })
        .filter(filterRow);
      return {
        title: 'Laporan Nota Minta',
        headers: ['TARIKH', 'PERKARA', 'NO. SIRI NOTA MINTA', 'DEBIT (RM)', 'KREDIT (RM)', 'BAKI (RM)'],
        rows,
        numericCols: [3, 4, 5],
      };
    }

    if (reportType === 'terimaan') {
      const rows = yearTx
        .filter((t) => t.jenis === TransactionType.TERIMAAN)
        .map((t) => [
          formatTarikhRingkas(t.tarikh),
          t.noRujukan,
          t.butiran,
          t.kodAkaun,
          t.kaedahPembayaran || '-',
          formatRM(t.terimaan),
        ])
        .filter(filterRow);
      return {
        title: 'Laporan Terimaan',
        headers: ['Tarikh', 'No. Rujukan', 'Butiran', 'Kod Akaun', 'Kaedah', 'Jumlah Terimaan'],
        rows,
        numericCols: [5],
      };
    }

    if (reportType === 'bayaran') {
      const rows = yearTx
        .filter((t) => t.jenis === TransactionType.BAYARAN)
        .map((t) => [
          formatTarikhRingkas(t.tarikh),
          t.noRujukan,
          t.butiran,
          t.kodAkaun,
          getUnitLabel(t.unitType, t.panitiaId),
          formatRM(t.bayaran),
        ])
        .filter(filterRow);
      return {
        title: 'Laporan Bayaran',
        headers: ['Tarikh', 'No. Rujukan', 'Butiran', 'Kod Akaun', 'Unit / Panitia', 'Jumlah Bayaran'],
        rows,
        numericCols: [5],
      };
    }

    if (reportType === 'bulanan') {
      const rows = BULAN_MELAYU_PENUH.map((bulan, idx) => {
        const list = db.bukuTunai.filter(
          (t) => t.tahun === fiscalYear && new Date(`${t.tarikh}T00:00:00`).getMonth() === idx
        );
        const terimaan = list.reduce((s, t) => s + t.terimaan, 0);
        const bayaran = list.reduce((s, t) => s + t.bayaran, 0);
        return [bulan, String(list.length), formatRM(terimaan), formatRM(bayaran), formatRM(terimaan - bayaran)];
      }).filter(filterRow);
      return {
        title: 'Laporan Perbelanjaan Bulanan',
        headers: ['Bulan', 'Bil. Transaksi', 'Terimaan', 'Bayaran', 'Aliran Bersih'],
        rows,
        numericCols: [1, 2, 3, 4],
      };
    }

    if (reportType === 'tahunan') {
      const years = Array.from(new Set([...db.peruntukan.map((p) => p.tahun), ...db.bukuTunai.map((t) => t.tahun)])).sort();
      const rows = years
        .map((yr) => {
          const per = db.peruntukan.filter((p) => p.tahun === yr).reduce((s, p) => s + p.jumlahDiterima, 0);
          const ter = db.bukuTunai.filter((t) => t.tahun === yr).reduce((s, t) => s + t.terimaan, 0);
          const bay = db.bukuTunai.filter((t) => t.tahun === yr).reduce((s, t) => s + t.bayaran, 0);
          return [String(yr), formatRM(per), formatRM(ter), formatRM(bay), formatRM(per - bay)];
        })
        .filter(filterRow);
      return {
        title: 'Laporan Perbelanjaan Tahunan',
        headers: ['Tahun Kewangan', 'Jumlah Peruntukan', 'Jumlah Terimaan', 'Jumlah Bayaran', 'Baki Peruntukan'],
        rows,
        numericCols: [1, 2, 3, 4],
      };
    }

    if (reportType === 'baki-peruntukan') {
      const rows = yearPer
        .map((p) => {
          const spent = db.bukuTunai
            .filter((t) => t.tahun === fiscalYear && t.peruntukanId === p.id && t.bayaran > 0)
            .reduce((s, t) => s + t.bayaran, 0);
          return [
            p.kodPeruntukan,
            p.jenis,
            getUnitLabel(p.unitType, p.panitiaId),
            formatRM(p.jumlahDiterima),
            formatRM(spent),
            formatRM(p.jumlahDiterima - spent),
          ];
        })
        .filter(filterRow);
      return {
        title: 'Laporan Baki Peruntukan',
        headers: ['Kod Peruntukan', 'Jenis', 'Unit / Panitia', 'Diterima', 'Dibelanjakan', 'Baki'],
        rows,
        numericCols: [3, 4, 5],
      };
    }

    if (reportType === 'kod-akaun') {
      const rows = KOD_AKAUN_LIST.map((k) => {
        const per = yearPer.filter((p) => p.kodAkaun === k.kod).reduce((s, p) => s + p.jumlahDiterima, 0);
        const ter = yearTx.filter((t) => t.kodAkaun === k.kod).reduce((s, t) => s + t.terimaan, 0);
        const bay = yearTx.filter((t) => t.kodAkaun === k.kod).reduce((s, t) => s + t.bayaran, 0);
        return [k.kod, k.nama, formatRM(per), formatRM(ter), formatRM(bay), formatRM(per - bay)];
      })
        .filter((r) => filterRow(r));
      return {
        title: 'Laporan Mengikut Kod Akaun',
        headers: ['Kod Akaun', 'Nama Akaun', 'Peruntukan', 'Terimaan', 'Bayaran', 'Baki Peruntukan'],
        rows,
        numericCols: [2, 3, 4, 5],
      };
    }

    // panitia-unit
    const map = new Map<string, { per: number; bay: number; bil: number }>();
    for (const p of yearPer) {
      const lbl = getUnitLabel(p.unitType, p.panitiaId);
      const curr = map.get(lbl) || { per: 0, bay: 0, bil: 0 };
      curr.per += p.jumlahDiterima;
      map.set(lbl, curr);
    }
    for (const t of yearTx) {
      const lbl = getUnitLabel(t.unitType, t.panitiaId);
      const curr = map.get(lbl) || { per: 0, bay: 0, bil: 0 };
      curr.bay += t.bayaran;
      curr.bil += 1;
      map.set(lbl, curr);
    }
    const rows = Array.from(map.entries())
      .map(([lbl, d]) => [lbl, String(d.bil), formatRM(d.per), formatRM(d.bay), formatRM(d.per - d.bay)])
      .filter(filterRow);
    return {
      title: 'Laporan Mengikut Panitia dan Unit',
      headers: ['Panitia / Unit', 'Bil. Transaksi', 'Peruntukan', 'Perbelanjaan', 'Baki'],
      rows,
      numericCols: [1, 2, 3, 4],
    };
  }, [reportType, yearTx, yearPer, db.bukuTunai, db.peruntukan, fiscalYear, search]);

  const handlePDF = () => {
    exportGenericReportPDF(
      reportData.title,
      `Tahun Kewangan ${fiscalYear}${selectedMonth >= 0 ? ` · Bulan: ${BULAN_MELAYU_PENUH[selectedMonth]}` : ''}`,
      reportData.headers,
      reportData.rows,
      db.schoolProfile,
      logoDataUrl,
      reportData.title.replace(/\s+/g, '_')
    );
    onToast('success', 'Laporan PDF berjaya dimuat turun.');
  };

  const handleExcel = () => {
    const objs = reportData.rows.map((r) => {
      const obj: Record<string, string | number> = {};
      reportData.headers.forEach((h, i) => {
        obj[h] = r[i];
      });
      return obj;
    });
    exportToExcel(reportData.title, objs, reportData.title.replace(/\s+/g, '_'));
    onToast('success', 'Laporan Excel berjaya dieksport.');
  };

  return (
    <div className="space-y-6">
      <div className="print-only">
        <OfficialPrintHeader
          profile={db.schoolProfile}
          logoDataUrl={logoDataUrl}
          documentTitle={reportData.title}
          referenceText={`Tahun Kewangan ${fiscalYear}`}
        />
      </div>

      <PageHeader
        title="Laporan Kewangan"
        description={`Penjanaan 8 laporan rasmi sekolah berdasarkan data sebenar tahun kewangan ${fiscalYear}.`}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" /> Cetak
            </Button>
            <Button variant="secondary" size="sm" onClick={handlePDF}>
              <FileDown className="w-3.5 h-3.5" /> PDF
            </Button>
            <Button variant="secondary" size="sm" onClick={handleExcel}>
              <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap gap-1.5 no-print">
        {REPORT_LIST.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setReportType(r.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium border whitespace-nowrap cursor-pointer ${
              reportType === r.id
                ? 'bg-[#7A1426] text-white border-[#7A1426]'
                : 'bg-white text-[#525B6E] border-[#E2E5EB] hover:bg-[#F9FAFB]'
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      <Panel className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E5EB] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#6E778A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tapis baris laporan..."
              className={`${inputCls} pl-9`}
            />
          </div>
          {['buku-tunai', 'terimaan', 'bayaran', 'kod-akaun', 'panitia-unit'].includes(reportType) && (
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="rounded-md border border-[#CBD1DC] bg-white px-3 py-2 text-xs text-[#1D2433]"
            >
              <option value={-1}>Semua Bulan</option>
              {BULAN_MELAYU_PENUH.map((b, i) => (
                <option key={b} value={i}>{b}</option>
              ))}
            </select>
          )}
        </div>

        {reportData.rows.length === 0 ? (
          <EmptyState
            title="Tiada data bagi laporan ini"
            description="Pastikan transaksi atau peruntukan telah direkodkan bagi tahun kewangan yang dipilih."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F9FAFB] border-b border-[#E2E5EB] text-[#525B6E]">
                <tr>
                  {reportData.headers.map((h, idx) => (
                    <th
                      key={h}
                      className={`px-4 py-3 font-semibold ${
                        reportData.numericCols.includes(idx) ? 'text-right' : 'text-left'
                      }`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3F6]">
                {reportData.rows.map((r, rIdx) => (
                  <tr key={rIdx} className="hover:bg-[#F9FAFB]">
                    {r.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`px-4 py-3 ${
                          reportData.numericCols.includes(cIdx)
                            ? 'text-right num font-medium text-[#1D2433] whitespace-nowrap'
                            : 'text-[#1D2433]'
                        }`}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
