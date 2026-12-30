import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  BaucarBayaran,
  BukuTunaiEntry,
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
  const startY = drawPdfHeader(doc, profile, 'Buku Tunai Digital', subtitle, logoDataUrl);

  const totalTerimaan = entries.reduce((acc, e) => acc + e.terimaan, 0);
  const totalBayaran = entries.reduce((acc, e) => acc + e.bayaran, 0);
  const bakiAkhir = entries.length > 0 ? entries[entries.length - 1].bakiTerkumpul : 0;

  autoTable(doc, {
    startY,
    head: [[
      'Tarikh',
      'No. Rujukan',
      'Butiran Transaksi',
      'Kod Akaun',
      'Unit / Panitia',
      'Terimaan (RM)',
      'Bayaran (RM)',
      'Baki (RM)',
    ]],
    body: entries.map((e) => [
      formatTarikhRingkas(e.tarikh),
      e.noRujukan,
      e.butiran,
      e.kodAkaun,
      getUnitLabel(e.unitType, e.panitiaId),
      e.terimaan > 0 ? formatNumber(e.terimaan) : '-',
      e.bayaran > 0 ? formatNumber(e.bayaran) : '-',
      formatNumber(e.bakiTerkumpul),
    ]),
    foot: [[
      '', '', 'JUMLAH KESELURUHAN', '', '',
      formatNumber(totalTerimaan),
      formatNumber(totalBayaran),
      formatNumber(bakiAkhir),
    ]],
    styles: { fontSize: 8, cellPadding: 2.5, textColor: [29, 36, 51] },
    headStyles: { fillColor: [122, 20, 38], textColor: [255, 255, 255], fontStyle: 'bold' },
    footStyles: { fillColor: [241, 243, 246], textColor: [29, 36, 51], fontStyle: 'bold' },
    columnStyles: {
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
    },
    margin: { left: 14, right: 14 },
  });

  doc.save(`Buku_Tunai_SK_Bahang_${new Date().toISOString().slice(0, 10)}.pdf`);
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
