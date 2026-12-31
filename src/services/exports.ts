import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  BaucarBayaran,
  BukuTunaiEntry,
  NotaMintaRecord,
  ResitTerimaan,
  SchoolProfile,
} from '../types/finance';
import {
  formatNumber,
  formatRM,
  formatTarikh,
  formatTarikhRingkas,
  getUnitLabel,
  numberToMalayWords,
} from '../utils/format';

function drawPdfHeader(
  doc: jsPDF,
  profile: SchoolProfile,
  title: string,
  subtitle?: string,
  logoDataUrl?: string | null
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  // Maroon top band
  doc.setFillColor(122, 20, 38);
  doc.rect(0, 0, pageWidth, 6, 'F');

  let textStartX = 14;
  if (logoDataUrl && logoDataUrl.startsWith('data:image/')) {
    try {
      const fmt = logoDataUrl.includes('image/png') ? 'PNG' : 'JPEG';
      doc.addImage(logoDataUrl, fmt, 14, 11, 18, 18);
      textStartX = 36;
    } catch {
      // skip if image format unsupported
    }
  }

  doc.setTextColor(122, 20, 38);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(profile.nama, textStartX, 17);

  doc.setTextColor(65, 72, 86);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(profile.alamat, textStartX, 22);
  doc.text(`Tel: ${profile.telefon}  |  E-mel: ${profile.emel}  |  Moto: ${profile.moto}`, textStartX, 26.5);

  doc.setDrawColor(203, 209, 220);
  doc.setLineWidth(0.4);
  doc.line(14, 32, pageWidth - 14, 32);

  doc.setTextColor(29, 36, 51);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text(title.toUpperCase(), 14, 40);

  if (subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(82, 91, 110);
    doc.text(subtitle, 14, 45);
    return 50;
  }
  return 46;
}

export function exportBukuTunaiPDF(
  entries: Array<BukuTunaiEntry & { bakiTerkumpul: number }>,
  profile: SchoolProfile,
  subtitle: string,
  logoDataUrl?: string | null
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const startY = drawPdfHeader(doc, profile, 'Nota Minta — Rekod Perbelanjaan', subtitle, logoDataUrl);

  const totalDebit = entries.reduce((acc, e) => acc + e.terimaan, 0);
  const totalKredit = entries.reduce((acc, e) => acc + e.bayaran, 0);
  const bakiAkhir = entries.length > 0 ? entries[entries.length - 1].bakiTerkumpul : 0;

  autoTable(doc, {
    startY,
    head: [[
      'TARIKH',
      'PERKARA',
      'NO. SIRI NOTA MINTA',
      'DEBIT (RM)',
      'KREDIT (RM)',
      'BAKI (RM)',
    ]],
    body: entries.map((e) => [
      formatTarikhRingkas(e.tarikh),
      e.butiran,
      e.noRujukan || '-',
      e.terimaan > 0 ? formatNumber(e.terimaan) : '-',
      e.bayaran > 0 ? formatNumber(e.bayaran) : '-',
      formatNumber(e.bakiTerkumpul),
    ]),
    foot: [[
      '', 'JUMLAH KESELURUHAN', '',
      formatNumber(totalDebit),
      formatNumber(totalKredit),
      formatNumber(bakiAkhir),
    ]],
    styles: { fontSize: 8.5, cellPadding: 2.8, textColor: [29, 36, 51] },
    headStyles: { fillColor: [122, 20, 38], textColor: [255, 255, 255], fontStyle: 'bold' },
    footStyles: { fillColor: [241, 243, 246], textColor: [29, 36, 51], fontStyle: 'bold' },
    columnStyles: {
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
    },
    margin: { left: 14, right: 14 },
  });

  doc.save(`Nota_Minta_SK_Bahang_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportBaucarPDF(
  baucar: BaucarBayaran,
  profile: SchoolProfile,
  logoDataUrl?: string | null
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const startY = drawPdfHeader(
    doc,
    profile,
    'Baucar Bayaran Rasmi',
    `No. Baucar: ${baucar.noBaucar}  |  Tarikh: ${formatTarikh(baucar.tarikh)}  |  Status: ${baucar.status}`,
    logoDataUrl
  );

  doc.setFontSize(9);
  doc.setTextColor(29, 36, 51);
  const rows: Array<[string, string]> = [
    ['Dibayar Kepada', baucar.namaPenerima],
    ['No. KP / Pendaftaran', baucar.noKpDaftar || '-'],
    ['Unit / Panitia', getUnitLabel(baucar.unitType, baucar.panitiaId)],
    ['Kod Akaun', baucar.kodAkaun],
    ['Kaedah Pembayaran', baucar.kaedahPembayaran],
    ['Maklumat Bank', baucar.namaBank ? `${baucar.namaBank} (${baucar.noAkaunBank || '-'})` : '-'],
    ['Tujuan Bayaran', baucar.tujuan],
  ];

  autoTable(doc, {
    startY,
    body: rows,
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2.8, textColor: [29, 36, 51] },
    columnStyles: {
      0: { cellWidth: 48, fontStyle: 'bold', fillColor: [246, 247, 249] },
    },
    margin: { left: 14, right: 14 },
  });

  const nextY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || startY + 52;

  autoTable(doc, {
    startY: nextY + 6,
    head: [['Bil', 'Butiran Perbelanjaan', 'Kuantiti', 'Harga Seunit (RM)', 'Jumlah (RM)']],
    body: baucar.items.map((item, idx) => [
      String(idx + 1),
      item.butiran,
      String(item.kuantiti),
      formatNumber(item.hargaSeunit),
      formatNumber(item.jumlah),
    ]),
    foot: [['', 'JUMLAH BAYARAN (RM)', '', '', formatNumber(baucar.jumlah)]],
    styles: { fontSize: 8.5, cellPadding: 2.8 },
    headStyles: { fillColor: [122, 20, 38], textColor: [255, 255, 255] },
    footStyles: { fillColor: [241, 243, 246], textColor: [29, 36, 51], fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      2: { cellWidth: 22, halign: 'right' },
      3: { cellWidth: 34, halign: 'right' },
      4: { cellWidth: 32, halign: 'right' },
    },
    margin: { left: 14, right: 14 },
  });

  const afterItemsY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || nextY + 40;
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'italic');
  doc.text(`Perkataan: ${numberToMalayWords(baucar.jumlah)}`, 14, afterItemsY + 8);

  const sigY = afterItemsY + 26;
  doc.setFont('helvetica', 'bold');
  doc.text('Disediakan oleh:', 14, sigY);
  doc.text('Disemak oleh:', 78, sigY);
  doc.text('Diluluskan oleh:', 142, sigY);

  doc.setFont('helvetica', 'normal');
  doc.text('_______________________', 14, sigY + 14);
  doc.text('_______________________', 78, sigY + 14);
  doc.text('_______________________', 142, sigY + 14);

  doc.text(baucar.disediakanOleh || '-', 14, sigY + 19);
  doc.text(baucar.disemakOleh || '-', 78, sigY + 19);
  doc.text(baucar.diluluskanOleh || '-', 142, sigY + 19);

  doc.save(`Baucar_${baucar.noBaucar.replace(/\//g, '_')}.pdf`);
}

export function exportResitPDF(
  resit: ResitTerimaan,
  profile: SchoolProfile,
  logoDataUrl?: string | null
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });
  const startY = drawPdfHeader(
    doc,
    profile,
    'Resit Terimaan Rasmi',
    `No. Resit: ${resit.noResit}  |  Tarikh: ${formatTarikh(resit.tarikh)}`,
    logoDataUrl
  );

  autoTable(doc, {
    startY,
    body: [
      ['Diterima Daripada', resit.namaPembayar],
      ['No. KP / Pendaftaran', resit.noKpDaftar || '-'],
      ['Tujuan Pembayaran', resit.tujuan],
      ['Kod Akaun', resit.kodAkaun],
      ['Kaedah Pembayaran', resit.kaedahPembayaran],
      ['Jumlah Diterima', formatRM(resit.jumlah)],
      ['Dalam Perkataan', numberToMalayWords(resit.jumlah)],
      ['Catatan', resit.catatan || '-'],
    ],
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 3 },
    columnStyles: {
      0: { cellWidth: 42, fontStyle: 'bold', fillColor: [246, 247, 249] },
    },
    margin: { left: 14, right: 14 },
  });

  const endY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || startY + 75;
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.text('Diterima oleh,', 14, endY + 18);
  doc.setFont('helvetica', 'normal');
  doc.text('_______________________', 14, endY + 31);
  doc.text(resit.namaPenerima, 14, endY + 36);
  doc.text(profile.nama, 14, endY + 41);

  doc.save(`Resit_${resit.noResit.replace(/\//g, '_')}.pdf`);
}

export function exportGenericReportPDF(
  title: string,
  subtitle: string,
  headers: string[],
  rows: Array<Array<string | number>>,
  profile: SchoolProfile,
  logoDataUrl?: string | null,
  filename = 'Laporan_Kewangan_SK_Bahang'
) {
  const doc = new jsPDF({ orientation: headers.length > 6 ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const startY = drawPdfHeader(doc, profile, title, subtitle, logoDataUrl);

  autoTable(doc, {
    startY,
    head: [headers],
    body: rows,
    styles: { fontSize: 8, cellPadding: 2.5, textColor: [29, 36, 51] },
    headStyles: { fillColor: [122, 20, 38], textColor: [255, 255, 255], fontStyle: 'bold' },
    margin: { left: 14, right: 14 },
  });

  doc.save(`${filename}_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportToExcel(
  sheetName: string,
  rows: Array<Record<string, string | number>>,
  filename: string
) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, `${filename}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function hasLampiranPesananSekolah(rec: Pick<NotaMintaRecord, 'items'>): boolean {
  return rec.items.filter((i) => i.perihalBarang.trim() !== '').length > 5;
}

export function getPembekalShortName(namaSyarikatDipilih: string): string {
  const raw = (namaSyarikatDipilih || '').trim();
  if (!raw) return '-';
  return raw.split(',')[0].trim().toUpperCase();
}

export function getShortSchoolName(nama: string): string {
  return nama.toUpperCase().replace(/^SEKOLAH KEBANGSAAN\s+/, 'SK ').trim();
}

function drawPesananSekolahPage(
  doc: jsPDF,
  rec: NotaMintaRecord,
  profile: SchoolProfile
) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;
  const filledItems = rec.items.filter((i) => i.perihalBarang.trim() !== '');

  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('PESANAN SEKOLAH (LAMPIRAN)', marginX, 18);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  const tarikhLabel = rec.tarikhPesanan ? formatTarikhRingkas(rec.tarikhPesanan) : '';
  const noPesananLabel = (rec.noPesanan || '').trim();
  const pembekalLabel = getPembekalShortName(rec.namaSyarikatDipilih);

  doc.text('TARIKH', marginX, 27);
  doc.text(tarikhLabel ? `:  ${tarikhLabel}` : ':', marginX + 34, 27);

  doc.text('NO PESANAN', marginX, 32.5);
  doc.text(noPesananLabel ? `:  ${noPesananLabel}` : ':', marginX + 34, 32.5);

  doc.text('PEMBEKAL', marginX, 38);
  doc.setFont('helvetica', 'bold');
  doc.text(pembekalLabel, pageWidth * 0.56, 38);

  autoTable(doc, {
    startY: 44,
    head: [
      [
        { content: 'BIL', rowSpan: 2, styles: { halign: 'center', valign: 'middle' } },
        { content: 'PERIHAL', rowSpan: 2, styles: { halign: 'center', valign: 'middle' } },
        { content: 'KUANTITI', rowSpan: 2, colSpan: 2, styles: { halign: 'center', valign: 'middle' } },
        { content: 'HARGA SEUNIT\nDAN DISKAUN', styles: { halign: 'center', valign: 'middle' } },
        { content: 'HARGA BERSIH', rowSpan: 2, styles: { halign: 'center', valign: 'middle' } },
      ],
      [
        { content: 'RM', styles: { halign: 'center', valign: 'middle' } },
      ],
    ],
    body: filledItems.map((it, idx) => [
      String(idx + 1),
      it.perihalBarang.toUpperCase(),
      String(it.kuantiti),
      (it.unit || 'UNIT').toUpperCase(),
      formatNumber(it.hargaUnit),
      formatNumber(it.anggaranHarga),
    ]),
    foot: [
      [
        { content: 'JUMLAH KESELURUHAN', colSpan: 5, styles: { halign: 'center', fontStyle: 'bold' } },
        { content: formatNumber(rec.jumlahKeseluruhan), styles: { halign: 'right', fontStyle: 'bold' } },
      ],
    ],
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      cellPadding: 2.6,
      textColor: [0, 0, 0],
      lineColor: [0, 0, 0],
      lineWidth: 0.25,
    },
    headStyles: {
      fillColor: [255, 255, 255],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      lineColor: [0, 0, 0],
      lineWidth: 0.25,
    },
    footStyles: {
      fillColor: [255, 255, 255],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      lineColor: [0, 0, 0],
      lineWidth: 0.25,
    },
    columnStyles: {
      0: { cellWidth: 11, halign: 'center' },
      2: { cellWidth: 16, halign: 'center' },
      3: { cellWidth: 18, halign: 'center' },
      4: { cellWidth: 30, halign: 'right' },
      5: { cellWidth: 28, halign: 'right' },
    },
    margin: { left: marginX, right: marginX },
  });

  const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 120;
  const sigY = finalY + 10;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('DISAHKAN OLEH', marginX, sigY);

  doc.setFont('helvetica', 'normal');
  doc.text('________________________________', marginX, sigY + 20);

  doc.setFont('helvetica', 'bold');
  doc.text(`(${rec.namaPelulus.toUpperCase()})`, marginX, sigY + 25.5);
  doc.text(rec.jawatanPelulus.toUpperCase(), marginX, sigY + 30.5);
  doc.text(getShortSchoolName(profile.nama), marginX, sigY + 35.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(90, 96, 110);
  doc.text(`Rujukan Nota Minta: ${rec.rujukanKami}`, marginX, doc.internal.pageSize.getHeight() - 10);
}

export function exportPesananSekolahPDF(
  rec: NotaMintaRecord,
  profile: SchoolProfile
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  drawPesananSekolahPage(doc, rec, profile);
  doc.save(`Pesanan_Sekolah_Lampiran_${rec.rujukanKami.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
}

export function exportNotaMintaPDF(
  rec: NotaMintaRecord,
  profile: SchoolProfile,
  logoDataUrl?: string | null
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const hasLampiran = hasLampiranPesananSekolah(rec);
  const startY = drawPdfHeader(
    doc,
    profile,
    'Nota Minta',
    `Rujukan kami: ${rec.rujukanKami}  |  Tarikh: ${formatTarikhRingkas(rec.tarikh)}`,
    logoDataUrl
  );

  doc.setFontSize(8);
  doc.setFont('helvetica', 'bolditalic');
  doc.setTextColor(82, 91, 110);
  doc.text('UNTUK KEGUNAAN PEJABAT', pageWidth - 14, startY - 4, { align: 'right' });

  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(`NAMA SYARIKAT DIPILIH :  ${(rec.namaSyarikatDipilih || '-').toUpperCase()}`, 14, startY + 2);

  doc.text(`KEPADA :  ${rec.kepada.toUpperCase()}`, 14, startY + 9);
  doc.text(`DARIPADA :  ${rec.daripada.toUpperCase()}`, 14, startY + 14.5);

  doc.setFont('helvetica', 'normal');
  doc.text(`Permohonan Mendapatkan Bekalan Peralatan Bagi Tahun ${rec.tajukTahun}`, 14, startY + 22);
  doc.text(
    'Berhubung dengan perkara di atas diharap tuan dapat meluluskan permohonan mendapatkan bekalan seperti berikut :-',
    14,
    startY + 27.5
  );

  autoTable(doc, {
    startY: startY + 32,
    head: [[
      'Bil',
      'Perihal Barang',
      'Kuantiti',
      'Harga/Unit',
      'Anggaran Harga',
      'Tarikh Diperlukan',
      'Catatan oleh / Guru Besar',
    ]],
    body: rec.items.map((it, idx) => [
      String(idx + 1),
      it.perihalBarang.toUpperCase(),
      String(it.kuantiti),
      formatNumber(it.hargaUnit),
      formatNumber(it.anggaranHarga),
      it.tarikhDiperlukan ? formatTarikhRingkas(it.tarikhDiperlukan) : '',
      it.catatanPengurus || '',
    ]),
    foot: [[
      '', 'JUMLAH KESELURUHAN', '', '', formatNumber(rec.jumlahKeseluruhan), '', '',
    ]],
    styles: { fontSize: 7.5, cellPadding: 2.2, textColor: [0, 0, 0], lineColor: [0, 0, 0], lineWidth: 0.2 },
    headStyles: { fillColor: [241, 243, 246], textColor: [0, 0, 0], fontStyle: 'bold' },
    footStyles: { fillColor: [241, 243, 246], textColor: [0, 0, 0], fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      2: { cellWidth: 16, halign: 'center' },
      3: { cellWidth: 21, halign: 'right' },
      4: { cellWidth: 23, halign: 'right' },
      5: { cellWidth: 22, halign: 'center' },
      6: { cellWidth: 31 },
    },
    margin: { left: 14, right: 14 },
  });

  const afterY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || startY + 90;
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`PERUNTUKAN DIKENAKAN :  ${rec.peruntukanDikenakan.toUpperCase()}`, 14, afterY + 8);
  doc.text('BAKI PERUNTUKAN SEMASA', 14, afterY + 15);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `RM ${formatNumber(rec.bakiTerkini)} (Baki Terkini)  -  RM ${formatNumber(rec.jumlahKeseluruhan)} (perbelanjaan)  =  RM ${formatNumber(rec.bakiSelepas)}`,
    14,
    afterY + 20.5
  );
  if (hasLampiran) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(122, 20, 38);
    doc.text(
      '* Nota: Bilangan item melebihi 5 — Sila rujuk Halaman 2 (PESANAN SEKOLAH - LAMPIRAN).',
      14,
      afterY + 26.5
    );
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(8.5);
  }
  doc.setFont('helvetica', 'bold');
  doc.text('Sekian dan terima kasih.', 14, afterY + (hasLampiran ? 33 : 28));

  const sigY = afterY + (hasLampiran ? 44 : 39);
  doc.text('Yang Benar', 14, sigY);
  const approvalTitle =
    rec.status === 'DILULUSKAN'
      ? 'Permohonan di atas diluluskan'
      : rec.status === 'TIDAK_DILULUSKAN'
        ? 'Permohonan di atas Tidak Diluluskan'
        : 'Permohonan di atas diluluskan / Tidak Diluluskan';
  doc.text(approvalTitle, 108, sigY);

  doc.setFont('helvetica', 'normal');
  doc.text('_____________________________', 14, sigY + 14);
  doc.text('_____________________________', 108, sigY + 14);

  doc.setFont('helvetica', 'bold');
  doc.text(`(${rec.namaPemohon.toUpperCase()})`, 14, sigY + 19.5);
  doc.text(`(${rec.namaPelulus.toUpperCase()})`, 108, sigY + 19.5);

  doc.setFont('helvetica', 'normal');
  doc.text(rec.jawatanPemohon.toUpperCase(), 14, sigY + 24);
  doc.setFont('helvetica', 'bold');
  doc.text(rec.jawatanPelulus.toUpperCase(), 108, sigY + 24);

  doc.setFont('helvetica', 'normal');
  doc.text(`TARIKH : ${formatTarikhRingkas(rec.tarikhPemohon)}`, 14, sigY + 28.5);
  doc.text(`TARIKH : ${rec.tarikhPelulus ? formatTarikhRingkas(rec.tarikhPelulus) : ''}`, 108, sigY + 28.5);

  if (hasLampiran) {
    doc.addPage();
    drawPesananSekolahPage(doc, rec, profile);
  }

  doc.save(`Nota_Minta_${rec.rujukanKami.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
}
