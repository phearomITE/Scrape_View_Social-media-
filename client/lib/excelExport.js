// Styled Chip Mong FoodBev Excel (.xlsx) exporter using ExcelJS
// Dynamically imported so initial dashboard bundle stays fast.

const DAY_PALETTE = [
  '334155', // slate navy
  'C2591A', // burnt orange
  '4D7C2B', // olive green
  'B58900', // amber gold
  '1D6FA5', // ocean blue
  '059669'  // emerald
];

const PLATFORMS = [
  { id: 'facebook', label: 'FB' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'youtube', label: 'YouTube' }
];

const PLATFORM_BADGE_STYLES = {
  tiktok: { fill: 'CCFBF1', font: '0F766E', label: 'TikTok' },
  youtube: { fill: 'FEE2E2', font: 'B91C1C', label: 'YouTube' },
  facebook: { fill: 'DBEAFE', font: '1D4ED8', label: 'Facebook' }
};

const THIN_BORDER = {
  top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
};

const HEADER_BORDER = {
  top: { style: 'thin', color: { argb: 'FFFFFFFF' } },
  left: { style: 'thin', color: { argb: 'FFFFFFFF' } },
  bottom: { style: 'thin', color: { argb: 'FFFFFFFF' } },
  right: { style: 'thin', color: { argb: 'FFFFFFFF' } }
};

const TOTAL_BORDER = {
  top: { style: 'medium', color: { argb: 'FF2F5A27' } },
  left: { style: 'thin', color: { argb: 'FF94A3B8' } },
  bottom: { style: 'medium', color: { argb: 'FF2F5A27' } },
  right: { style: 'thin', color: { argb: 'FF94A3B8' } }
};

export async function loadExcelJS() {
  const mod = await import('exceljs');
  if (mod?.Workbook) return mod;
  if (mod?.default?.Workbook) return mod.default;
  if (typeof window !== 'undefined' && window.ExcelJS?.Workbook) return window.ExcelJS;
  return mod.default || mod;
}

function downloadWorkbookBuffer(buffer, filename) {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function solidFill(hex) {
  return {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: `FF${hex.replace('#', '').toUpperCase()}` }
  };
}

function formatDateYmd(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function computeErDecimal(post) {
  const views = Number(post.views || 0);
  if (views <= 0) return 0;
  const eng = Number(post.likes || 0) + Number(post.comments || 0) + Number(post.shares || 0);
  return eng / views;
}

/**
 * Adds a fully color-formatted Monthly Daily Matrix sheet to an existing workbook.
 */
function buildMonthlyMatrixSheet(
  wb,
  { sheetName = 'Monthly Daily Matrix', rows, totals, daysInMonth, monthLabel, metricLabel }
) {
  const ws = wb.addWorksheet(sheetName, {
    views: [{ state: 'frozen', xSplit: 5, ySplit: 4 }]
  });

  const totalCols = 5 + daysInMonth.length * 3;
  const todayStr = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });

  // Row 1: Chip Mong Title Banner
  ws.mergeCells(1, 1, 1, Math.min(totalCols, 17));
  const titleCell = ws.getCell(1, 1);
  titleCell.value = `CHIP MONG FoodBev — Monthly Daily Tracker · ${monthLabel} (${metricLabel})`;
  titleCell.font = { name: 'Calibri', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = solidFill('1F4E23');
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 28;
  for (let c = 1; c <= totalCols; c++) {
    ws.getCell(1, c).fill = solidFill('1F4E23');
  }

  // Row 2: Subtitle Bar
  ws.mergeCells(2, 1, 2, Math.min(totalCols, 17));
  const subCell = ws.getCell(2, 1);
  subCell.value = `Auto-grouped by Page Name × Date Post (MTD + Days 1–${daysInMonth.length} across FB, TikTok & YouTube) · Exported ${todayStr}`;
  subCell.font = { name: 'Calibri', size: 9.5, italic: true, color: { argb: 'FF006837' } };
  subCell.fill = solidFill('ECFDF5');
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(2).height = 19;
  for (let c = 1; c <= totalCols; c++) {
    ws.getCell(2, c).fill = solidFill('ECFDF5');
  }

  // Row 3 & Row 4: Dual-row Colored Header
  ws.getRow(3).height = 22;
  ws.getRow(4).height = 20;

  // No (merged A3:A4)
  ws.mergeCells(3, 1, 4, 1);
  const noHdr = ws.getCell(3, 1);
  noHdr.value = 'No';
  noHdr.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
  noHdr.fill = solidFill('2F5A27');
  noHdr.alignment = { vertical: 'middle', horizontal: 'center' };
  noHdr.border = HEADER_BORDER;
  ws.getCell(4, 1).border = HEADER_BORDER;

  // Page Name (merged B3:B4)
  ws.mergeCells(3, 2, 4, 2);
  const pageHdr = ws.getCell(3, 2);
  pageHdr.value = 'Page Name';
  pageHdr.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
  pageHdr.fill = solidFill('2F5A27');
  pageHdr.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  pageHdr.border = HEADER_BORDER;
  ws.getCell(4, 2).border = HEADER_BORDER;

  // MTD (merged C3:E3)
  ws.mergeCells(3, 3, 3, 5);
  const mtdHdr = ws.getCell(3, 3);
  mtdHdr.value = 'MTD';
  mtdHdr.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
  mtdHdr.fill = solidFill('24471E');
  mtdHdr.alignment = { vertical: 'middle', horizontal: 'center' };
  for (let c = 3; c <= 5; c++) {
    ws.getCell(3, c).fill = solidFill('24471E');
    ws.getCell(3, c).border = HEADER_BORDER;
  }

  // MTD sub-headers (C4:E4)
  PLATFORMS.forEach((pl, pIdx) => {
    const cell = ws.getCell(4, 3 + pIdx);
    cell.value = pl.label;
    cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = solidFill('2C5525');
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = HEADER_BORDER;
  });

  // Day 1..31 headers & sub-headers
  daysInMonth.forEach((day, idx) => {
    const startCol = 6 + idx * 3;
    const hex = DAY_PALETTE[idx % DAY_PALETTE.length];

    ws.mergeCells(3, startCol, 3, startCol + 2);
    const dayCell = ws.getCell(3, startCol);
    dayCell.value = day;
    dayCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    dayCell.alignment = { vertical: 'middle', horizontal: 'center' };

    for (let offset = 0; offset < 3; offset++) {
      const topC = ws.getCell(3, startCol + offset);
      topC.fill = solidFill(hex);
      topC.border = HEADER_BORDER;

      const subC = ws.getCell(4, startCol + offset);
      subC.value = PLATFORMS[offset].label;
      subC.font = { name: 'Calibri', size: 9, bold: true, color: { argb: 'FFFFFFFF' } };
      subC.fill = solidFill(hex);
      subC.alignment = { vertical: 'middle', horizontal: 'center' };
      subC.border = HEADER_BORDER;
    }
  });

  // Data Rows
  rows.forEach((row, rIdx) => {
    const excelRowNum = 5 + rIdx;
    const isStripe = rIdx % 2 === 1;
    const rowBg = isStripe ? 'F8FAFC' : 'FFFFFF';
    const mtdBg = isStripe ? 'E2F7EC' : 'ECFDF5';
    const r = ws.getRow(excelRowNum);
    r.height = 20;

    // No
    const cNo = r.getCell(1);
    cNo.value = rIdx + 1;
    cNo.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF64748B' } };
    cNo.fill = solidFill(rowBg);
    cNo.alignment = { vertical: 'middle', horizontal: 'center' };
    cNo.border = THIN_BORDER;

    // Page Name
    const cName = r.getCell(2);
    cName.value = row.name;
    cName.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    cName.fill = solidFill(rowBg);
    cName.alignment = { vertical: 'middle', horizontal: 'left' };
    cName.border = THIN_BORDER;

    // MTD FB / TikTok / YouTube
    PLATFORMS.forEach((pl, pIdx) => {
      const val = Number(row.mtd?.[pl.id] || 0);
      const cell = r.getCell(3 + pIdx);
      cell.value = val;
      cell.numFmt = '#,##0';
      cell.font = {
        name: 'Calibri',
        size: 10,
        bold: val > 0,
        color: { argb: val > 0 ? 'FF008037' : 'FF94A3B8' }
      };
      cell.fill = solidFill(mtdBg);
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
      cell.border = THIN_BORDER;
    });

    // Days 1..31
    daysInMonth.forEach((day, dIdx) => {
      const startCol = 6 + dIdx * 3;
      const dObj = row.days?.[day] || { facebook: 0, tiktok: 0, youtube: 0 };
      PLATFORMS.forEach((pl, pIdx) => {
        const val = Number(dObj[pl.id] || 0);
        const cell = r.getCell(startCol + pIdx);
        if (val > 0) {
          cell.value = val;
          cell.numFmt = '#,##0';
        } else {
          cell.value = null;
        }
        cell.font = {
          name: 'Calibri',
          size: 10,
          bold: val > 0,
          color: { argb: val > 0 ? 'FF0F172A' : 'FFCBD5E1' }
        };
        cell.fill = solidFill(rowBg);
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
        cell.border = THIN_BORDER;
      });
    });
  });

  // Grand Total Footer Row
  const totRowNum = 5 + rows.length;
  const totRow = ws.getRow(totRowNum);
  totRow.height = 24;

  const cSigma = totRow.getCell(1);
  cSigma.value = 'Σ';
  cSigma.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF0F172A' } };
  cSigma.fill = solidFill('E2E8F0');
  cSigma.alignment = { vertical: 'middle', horizontal: 'center' };
  cSigma.border = TOTAL_BORDER;

  const cGrand = totRow.getCell(2);
  cGrand.value = 'GRAND TOTAL';
  cGrand.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF0F172A' } };
  cGrand.fill = solidFill('E2E8F0');
  cGrand.alignment = { vertical: 'middle', horizontal: 'left' };
  cGrand.border = TOTAL_BORDER;

  PLATFORMS.forEach((pl, pIdx) => {
    const cell = totRow.getCell(3 + pIdx);
    cell.value = Number(totals.mtd?.[pl.id] || 0);
    cell.numFmt = '#,##0';
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF006837' } };
    cell.fill = solidFill('BBF7D0');
    cell.alignment = { vertical: 'middle', horizontal: 'right' };
    cell.border = TOTAL_BORDER;
  });

  daysInMonth.forEach((day, dIdx) => {
    const startCol = 6 + dIdx * 3;
    const dObj = totals.days?.[day] || { facebook: 0, tiktok: 0, youtube: 0 };
    PLATFORMS.forEach((pl, pIdx) => {
      const val = Number(dObj[pl.id] || 0);
      const cell = totRow.getCell(startCol + pIdx);
      if (val > 0) {
        cell.value = val;
        cell.numFmt = '#,##0';
      } else {
        cell.value = null;
      }
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
      cell.fill = solidFill('F1F5F9');
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
      cell.border = TOTAL_BORDER;
    });
  });

  // Column widths
  ws.getColumn(1).width = 6;
  const maxNameLen = rows.reduce((m, r) => Math.max(m, String(r.name || '').length), 14);
  ws.getColumn(2).width = Math.min(36, Math.max(22, maxNameLen + 4));
  for (let c = 3; c <= 5; c++) {
    ws.getColumn(c).width = 12;
  }
  for (let c = 6; c <= totalCols; c++) {
    ws.getColumn(c).width = 10.5;
  }

  return ws;
}

/**
 * Exports the Monthly Daily Tracker matrix as a color-formatted .xlsx workbook.
 */
export async function exportMonthlyTrackerExcel({
  rows = [],
  totals = { mtd: { facebook: 0, tiktok: 0, youtube: 0 }, days: {} },
  daysInMonth = [],
  monthKey = '',
  monthLabel = '',
  metric = 'views',
  metricLabel = 'Views'
}) {
  const ExcelJS = await loadExcelJS();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Chip Mong FoodBev Social Intelligence';
  wb.created = new Date();

  buildMonthlyMatrixSheet(wb, {
    sheetName: `Monthly Tracker ${monthKey}`.slice(0, 31),
    rows,
    totals,
    daysInMonth,
    monthLabel,
    metricLabel
  });

  const buffer = await wb.xlsx.writeBuffer();
  downloadWorkbookBuffer(buffer, `monthly_daily_tracker_${monthKey}_${metric}.xlsx`);
}

/**
 * Exports the full Dashboard Report as a 3-sheet color-formatted .xlsx workbook:
 *  1. Tracked Posts (exact Link Extractor table with platform badge colors + totals)
 *  2. Page Summary (grouped by Name Page across FB / TikTok / YouTube)
 *  3. Monthly Daily Matrix (MTD + Days 1–31 color template)
 */
export async function exportDashboardExcel({ posts = [], filterLabel = 'All Platforms' }) {
  const ExcelJS = await loadExcelJS();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Chip Mong FoodBev Social Intelligence';
  wb.created = new Date();

  const dateStamp = new Date().toISOString().slice(0, 10);
  const todayStr = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });

  // --- SHEET 1: TRACKED POSTS ---
  const wsPosts = wb.addWorksheet('Tracked Posts', {
    views: [{ state: 'frozen', xSplit: 0, ySplit: 3 }]
  });

  const totalViews = posts.reduce((s, p) => s + Number(p.views || 0), 0);
  const totalLikes = posts.reduce((s, p) => s + Number(p.likes || 0), 0);
  const totalComments = posts.reduce((s, p) => s + Number(p.comments || 0), 0);
  const totalShares = posts.reduce((s, p) => s + Number(p.shares || 0), 0);
  const totalSaves = posts.reduce((s, p) => s + Number(p.saves || 0), 0);
  const totalEng = totalLikes + totalComments + totalShares;
  const weightedEr = totalViews > 0 ? totalEng / totalViews : 0;

  // Row 1: Title Banner
  wsPosts.mergeCells('A1:N1');
  const pTitle = wsPosts.getCell('A1');
  pTitle.value = `CHIP MONG FoodBev — Social Intelligence Report (${filterLabel})`;
  pTitle.font = { name: 'Calibri', size: 13.5, bold: true, color: { argb: 'FFFFFFFF' } };
  pTitle.fill = solidFill('1F4E23');
  pTitle.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  wsPosts.getRow(1).height = 30;

  // Row 2: KPI Strip
  wsPosts.mergeCells('A2:N2');
  const pSub = wsPosts.getCell('A2');
  pSub.value = `Posts: ${posts.length}   |   Total Views: ${totalViews.toLocaleString()}   |   Total Reactions: ${totalLikes.toLocaleString()}   |   Comments: ${totalComments.toLocaleString()}   |   Shares: ${totalShares.toLocaleString()}   |   Weighted ER: ${(weightedEr * 100).toFixed(2)}%   |   Exported: ${todayStr}`;
  pSub.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF006837' } };
  pSub.fill = solidFill('ECFDF5');
  pSub.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  wsPosts.getRow(2).height = 21;

  // Row 3: Column Headers
  const headers = [
    'No',
    'Platform',
    'Type',
    'Name Page',
    'Date Post',
    'Caption / Title',
    'Views',
    'Reactions',
    'Comments',
    'Shares',
    'Saves',
    'ER %',
    'Updated',
    'Post URL'
  ];
  const hdrRow = wsPosts.getRow(3);
  hdrRow.height = 24;
  headers.forEach((h, i) => {
    const cell = hdrRow.getCell(i + 1);
    cell.value = h;
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = solidFill('2F5A27');
    cell.alignment = {
      vertical: 'middle',
      horizontal: i >= 6 && i <= 11 ? 'right' : i === 0 || i === 1 || i === 4 || i === 12 ? 'center' : 'left'
    };
    cell.border = HEADER_BORDER;
  });

  // Data Rows
  posts.forEach((p, idx) => {
    const r = wsPosts.getRow(4 + idx);
    r.height = 21;
    const isStripe = idx % 2 === 1;
    const rowBg = isStripe ? 'F8FAFC' : 'FFFFFF';
    const platKey = String(p.platform || '').toLowerCase();
    const badge = PLATFORM_BADGE_STYLES[platKey] || {
      fill: 'E2E8F0',
      font: '334155',
      label: String(p.platform || 'Other').toUpperCase()
    };
    const erDec = computeErDecimal(p);

    const values = [
      idx + 1,
      badge.label,
      p.contentType || 'Video',
      p.creator || 'Unknown',
      formatDateYmd(p.postedAt),
      String(p.caption || '').replace(/\s+/g, ' ').slice(0, 180),
      Number(p.views || 0),
      Number(p.likes || 0),
      Number(p.comments || 0),
      Number(p.shares || 0),
      Number(p.saves || 0),
      erDec,
      formatDateYmd(p.scrapedAt),
      p.url || ''
    ];

    values.forEach((val, cIdx) => {
      const cell = r.getCell(cIdx + 1);
      if (cIdx === 13 && val) {
        cell.value = { text: val, hyperlink: val };
        cell.font = { name: 'Calibri', size: 9.5, color: { argb: 'FF1D4ED8' }, underline: true };
      } else {
        cell.value = val;
        cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF0F172A' } };
      }

      cell.fill = solidFill(rowBg);
      cell.border = THIN_BORDER;

      if (cIdx === 0) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF64748B' } };
      } else if (cIdx === 1) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.fill = solidFill(badge.fill);
        cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: `FF${badge.font}` } };
      } else if (cIdx === 2) {
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
        cell.font = { name: 'Calibri', size: 9.5, color: { argb: 'FF475569' } };
      } else if (cIdx === 3) {
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
      } else if (cIdx === 4 || cIdx === 12) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.font = { name: 'Calibri', size: 9.5, color: { argb: 'FF475569' } };
      } else if (cIdx >= 6 && cIdx <= 10) {
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
        cell.numFmt = '#,##0';
        cell.font = {
          name: 'Calibri',
          size: 10,
          bold: cIdx === 6 && Number(val) > 0,
          color: { argb: Number(val) > 0 ? 'FF0F172A' : 'FF94A3B8' }
        };
      } else if (cIdx === 11) {
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
        cell.numFmt = '0.00%';
        const erColor = erDec >= 0.03 ? 'FF008037' : erDec >= 0.01 ? 'FFB45309' : 'FF64748B';
        cell.font = { name: 'Calibri', size: 10, bold: erDec >= 0.01, color: { argb: erColor } };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
      }
    });
  });

  // Grand Total Row
  const totIdx = 4 + posts.length;
  const pTot = wsPosts.getRow(totIdx);
  pTot.height = 24;
  const totVals = [
    'Σ',
    'TOTAL',
    `${posts.length} posts`,
    'GRAND TOTAL',
    '',
    '',
    totalViews,
    totalLikes,
    totalComments,
    totalShares,
    totalSaves,
    weightedEr,
    '',
    ''
  ];
  totVals.forEach((val, cIdx) => {
    const cell = pTot.getCell(cIdx + 1);
    cell.value = val;
    cell.fill = solidFill(cIdx >= 6 && cIdx <= 11 ? 'BBF7D0' : 'E2E8F0');
    cell.border = TOTAL_BORDER;
    cell.font = {
      name: 'Calibri',
      size: 10.5,
      bold: true,
      color: { argb: cIdx >= 6 && cIdx <= 11 ? 'FF006837' : 'FF0F172A' }
    };
    if (cIdx >= 6 && cIdx <= 10) {
      cell.numFmt = '#,##0';
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
    } else if (cIdx === 11) {
      cell.numFmt = '0.00%';
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
    } else if (cIdx === 0 || cIdx === 1) {
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    } else {
      cell.alignment = { vertical: 'middle', horizontal: 'left' };
    }
  });

  wsPosts.autoFilter = { from: 'A3', to: 'N3' };
  const colWidths = [6, 12, 13, 24, 13, 42, 14, 13, 12, 12, 11, 10, 13, 42];
  colWidths.forEach((w, i) => {
    wsPosts.getColumn(i + 1).width = w;
  });

  // --- SHEET 2: PAGE SUMMARY ---
  const wsPages = wb.addWorksheet('Page Summary', {
    views: [{ state: 'frozen', xSplit: 0, ySplit: 3 }]
  });

  const pageMap = new Map();
  for (const p of posts) {
    const name = String(p.creator || 'Unknown').trim() || 'Unknown';
    if (!pageMap.has(name)) {
      pageMap.set(name, {
        name,
        posts: 0,
        fb: 0,
        tt: 0,
        yt: 0,
        views: 0,
        likes: 0,
        comments: 0,
        shares: 0,
        saves: 0
      });
    }
    const g = pageMap.get(name);
    g.posts += 1;
    const pl = String(p.platform || '').toLowerCase();
    if (pl === 'facebook') g.fb += 1;
    else if (pl === 'tiktok') g.tt += 1;
    else if (pl === 'youtube') g.yt += 1;
    g.views += Number(p.views || 0);
    g.likes += Number(p.likes || 0);
    g.comments += Number(p.comments || 0);
    g.shares += Number(p.shares || 0);
    g.saves += Number(p.saves || 0);
  }
  const pageList = Array.from(pageMap.values()).sort((a, b) => b.views - a.views);

  wsPages.mergeCells('A1:L1');
  const sTitle = wsPages.getCell('A1');
  sTitle.value = 'CHIP MONG FoodBev — Page Name Performance Summary';
  sTitle.font = { name: 'Calibri', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
  sTitle.fill = solidFill('1F4E23');
  sTitle.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  wsPages.getRow(1).height = 28;

  wsPages.mergeCells('A2:L2');
  const sSub = wsPages.getCell('A2');
  sSub.value = `${pageList.length} Tracked Pages · Ranked by Total Views · Exported ${todayStr}`;
  sSub.font = { name: 'Calibri', size: 9.5, italic: true, color: { argb: 'FF006837' } };
  sSub.fill = solidFill('ECFDF5');
  sSub.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  wsPages.getRow(2).height = 19;

  const pageHeaders = [
    'No',
    'Page Name',
    'Posts',
    'FB',
    'TikTok',
    'YouTube',
    'Total Views',
    'Reactions',
    'Comments',
    'Shares',
    'Saves',
    'Weighted ER %'
  ];
  const pHdr = wsPages.getRow(3);
  pHdr.height = 23;
  pageHeaders.forEach((h, i) => {
    const cell = pHdr.getCell(i + 1);
    cell.value = h;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = solidFill('2F5A27');
    cell.alignment = { vertical: 'middle', horizontal: i >= 2 ? 'right' : i === 0 ? 'center' : 'left' };
    cell.border = HEADER_BORDER;
  });

  pageList.forEach((g, idx) => {
    const r = wsPages.getRow(4 + idx);
    r.height = 20;
    const rowBg = idx % 2 === 1 ? 'F8FAFC' : 'FFFFFF';
    const er = g.views > 0 ? (g.likes + g.comments + g.shares) / g.views : 0;
    const vals = [idx + 1, g.name, g.posts, g.fb, g.tt, g.yt, g.views, g.likes, g.comments, g.shares, g.saves, er];
    vals.forEach((v, cIdx) => {
      const cell = r.getCell(cIdx + 1);
      cell.value = v;
      cell.fill = solidFill(rowBg);
      cell.border = THIN_BORDER;
      cell.font = {
        name: 'Calibri',
        size: 10,
        bold: cIdx === 1 || cIdx === 6,
        color: { argb: cIdx === 0 ? 'FF64748B' : 'FF0F172A' }
      };
      if (cIdx === 0) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else if (cIdx === 1) {
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
      } else if (cIdx === 11) {
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
        cell.numFmt = '0.00%';
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF008037' } };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
        cell.numFmt = '#,##0';
      }
    });
  });

  const pTotRow = wsPages.getRow(4 + pageList.length);
  pTotRow.height = 24;
  const pTotVals = [
    'Σ',
    'GRAND TOTAL',
    posts.length,
    pageList.reduce((s, g) => s + g.fb, 0),
    pageList.reduce((s, g) => s + g.tt, 0),
    pageList.reduce((s, g) => s + g.yt, 0),
    totalViews,
    totalLikes,
    totalComments,
    totalShares,
    totalSaves,
    weightedEr
  ];
  pTotVals.forEach((v, cIdx) => {
    const cell = pTotRow.getCell(cIdx + 1);
    cell.value = v;
    cell.fill = solidFill(cIdx >= 6 ? 'BBF7D0' : 'E2E8F0');
    cell.border = TOTAL_BORDER;
    cell.font = {
      name: 'Calibri',
      size: 10.5,
      bold: true,
      color: { argb: cIdx >= 6 ? 'FF006837' : 'FF0F172A' }
    };
    if (cIdx === 0) cell.alignment = { vertical: 'middle', horizontal: 'center' };
    else if (cIdx === 1) cell.alignment = { vertical: 'middle', horizontal: 'left' };
    else if (cIdx === 11) {
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
      cell.numFmt = '0.00%';
    } else {
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
      cell.numFmt = '#,##0';
    }
  });

  const pageColWidths = [6, 26, 9, 8, 9, 10, 15, 13, 12, 11, 11, 14];
  pageColWidths.forEach((w, i) => {
    wsPages.getColumn(i + 1).width = w;
  });

  // --- SHEET 3: MONTHLY DAILY MATRIX (Latest Month) ---
  const validDates = posts
    .map((p) => new Date(p.postedAt || p.scrapedAt))
    .filter((d) => !Number.isNaN(d.getTime()))
    .sort((a, b) => b.getTime() - a.getTime());
  const refDate = validDates[0] || new Date();
  const yearNum = refDate.getFullYear();
  const monthNum = refDate.getMonth() + 1;
  const daysCount = new Date(yearNum, monthNum, 0).getDate();
  const daysInMonth = Array.from({ length: daysCount }, (_, i) => i + 1);
  const monthLabel = new Date(yearNum, monthNum - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric'
  });

  const mPageMap = new Map();
  for (const p of posts) {
    const name = String(p.creator || 'Unknown').trim() || 'Unknown';
    if (!mPageMap.has(name)) {
      mPageMap.set(name, { name, mtd: { facebook: 0, tiktok: 0, youtube: 0 }, days: {} });
    }
    const d = new Date(p.postedAt || p.scrapedAt);
    if (Number.isNaN(d.getTime())) continue;
    if (d.getFullYear() !== yearNum || d.getMonth() + 1 !== monthNum) continue;
    const plat = String(p.platform || '').toLowerCase();
    if (!['facebook', 'tiktok', 'youtube'].includes(plat)) continue;
    const day = d.getDate();
    const val = Number(p.views || 0);
    const entry = mPageMap.get(name);
    entry.mtd[plat] += val;
    if (!entry.days[day]) entry.days[day] = { facebook: 0, tiktok: 0, youtube: 0 };
    entry.days[day][plat] += val;
  }

  const mRows = Array.from(mPageMap.values()).sort(
    (a, b) =>
      b.mtd.facebook + b.mtd.tiktok + b.mtd.youtube - (a.mtd.facebook + a.mtd.tiktok + a.mtd.youtube) ||
      a.name.localeCompare(b.name)
  );
  const mTotals = { mtd: { facebook: 0, tiktok: 0, youtube: 0 }, days: {} };
  for (const r of mRows) {
    for (const pl of PLATFORMS) mTotals.mtd[pl.id] += r.mtd[pl.id];
    for (const dayStr of Object.keys(r.days)) {
      const day = Number(dayStr);
      if (!mTotals.days[day]) mTotals.days[day] = { facebook: 0, tiktok: 0, youtube: 0 };
      for (const pl of PLATFORMS) mTotals.days[day][pl.id] += r.days[day][pl.id];
    }
  }

  buildMonthlyMatrixSheet(wb, {
    sheetName: 'Monthly Daily Matrix',
    rows: mRows,
    totals: mTotals,
    daysInMonth,
    monthLabel,
    metricLabel: 'Views'
  });

  const buffer = await wb.xlsx.writeBuffer();
  downloadWorkbookBuffer(buffer, `ChipMong_Social_Intelligence_${dateStamp}.xlsx`);
}

/**
 * Exports a Campaign Slide Report as a styled Excel (.xlsx) matching the Blue + Red template.
 */
export async function exportCampaignSlideExcel(report, totals) {
  const ExcelJS = await loadExcelJS();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Chip Mong FoodBev Social Intelligence';
  wb.created = new Date();

  const ws = wb.addWorksheet('Campaign Report', {
    views: [{ state: 'frozen', xSplit: 0, ySplit: 4 }]
  });

  const fullTitle = `${report.titleRed || ''} ${report.titleBlack || ''}`.trim() || 'Campaign Report';
  const cfg = report.config || {};
  const brandLabel = `${cfg.brandTop || 'CHIP MONG'} ${cfg.brandSub || 'FoodBev'}`.trim();

  // Row 1: Campaign Title Banner
  ws.mergeCells('A1:J1');
  const tCell = ws.getCell('A1');
  tCell.value = `${brandLabel} — ${fullTitle}`;
  tCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  tCell.fill = solidFill('1F4E23');
  tCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 30;

  // Row 2: Subtitle + KPI Summary
  ws.mergeCells('A2:J2');
  const sCell = ws.getCell('A2');
  sCell.value = `${report.subtitle || ''}   |   Posts: ${totals.totalPosts}   |   Budget: $${Number(totals.totalBudget || 0).toLocaleString()}   |   Views: ${Number(totals.totalViews || 0).toLocaleString()}   |   Eng: ${Number(totals.totalEng || 0).toLocaleString()}   |   ER: ${totals.engRate.toFixed(2)}%   |   Cost/1K: $${totals.costPer1k.toFixed(2)}`;
  sCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF006837' } };
  sCell.fill = solidFill('ECFDF5');
  sCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(2).height = 22;

  ws.getRow(3).height = 8;

  // Row 4: Exact Blue (#2B5EA7) + Red (#E11D2E) Header Row (respects custom edited headers)
  const headers = [
    { label: cfg.colNo || 'NO', color: '2B5EA7', align: 'center' },
    { label: cfg.colKol || 'KOL Name', color: '2B5EA7', align: 'left' },
    { label: cfg.colPlatform || 'Platform', color: '2B5EA7', align: 'center' },
    { label: cfg.colPosts || 'Total Post', color: '2B5EA7', align: 'center' },
    { label: cfg.colBudget || 'Total Budget', color: '2B5EA7', align: 'right' },
    { label: cfg.colViews || 'Total View', color: '2B5EA7', align: 'right' },
    { label: cfg.colEng || 'Total Eng', color: '2B5EA7', align: 'right' },
    { label: cfg.colEr || 'Eng Rate', color: 'E11D2E', align: 'center' },
    { label: cfg.colCpm || 'Cost / 1K View', color: 'E11D2E', align: 'right' },
    { label: cfg.colRemark || 'Remark', color: '2B5EA7', align: 'left' }
  ];
  const hdrRow = ws.getRow(4);
  hdrRow.height = 24;
  headers.forEach((h, i) => {
    const c = hdrRow.getCell(i + 1);
    c.value = h.label;
    c.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = solidFill(h.color);
    c.alignment = { vertical: 'middle', horizontal: h.align };
    c.border = HEADER_BORDER;
  });

  // Data Rows
  (report.rows || []).forEach((row, idx) => {
    const r = ws.getRow(5 + idx);
    r.height = 21;
    const bg = idx % 2 === 1 ? 'F8FAFC' : 'FFFFFF';
    const views = Number(row.views || 0);
    const eng = Number(row.eng || 0);
    const budget = Number(row.budget || 0);
    const erDec = views > 0 ? eng / views : 0;
    const cpm = views > 0 ? budget / (views / 1000) : 0;

    const vals = [
      idx + 1,
      row.kolName || '',
      row.platform || '',
      Number(row.posts || 0),
      budget,
      views,
      eng,
      erDec,
      cpm,
      row.remark || ''
    ];
    vals.forEach((v, cIdx) => {
      const c = r.getCell(cIdx + 1);
      c.value = v;
      c.fill = solidFill(bg);
      c.border = THIN_BORDER;
      c.font = { name: 'Calibri', size: 10, bold: cIdx === 1, color: { argb: 'FF0F172A' } };
      if (cIdx === 0 || cIdx === 3) {
        c.alignment = { vertical: 'middle', horizontal: 'center' };
      } else if (cIdx === 2) {
        c.alignment = { vertical: 'middle', horizontal: 'center' };
        const pl = String(v || '').toLowerCase();
        if (pl === 'tiktok') {
          c.fill = solidFill('CCFBF1');
          c.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF0F766E' } };
        } else if (pl === 'facebook') {
          c.fill = solidFill('DBEAFE');
          c.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF1D4ED8' } };
        } else if (pl === 'youtube') {
          c.fill = solidFill('FEE2E2');
          c.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FFB91C1C' } };
        }
      } else if (cIdx === 4) {
        c.alignment = { vertical: 'middle', horizontal: 'right' };
        c.numFmt = '$#,##0';
      } else if (cIdx === 5 || cIdx === 6) {
        c.alignment = { vertical: 'middle', horizontal: 'right' };
        c.numFmt = '#,##0';
      } else if (cIdx === 7) {
        c.alignment = { vertical: 'middle', horizontal: 'center' };
        c.numFmt = '0.00%';
        c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
      } else if (cIdx === 8) {
        c.alignment = { vertical: 'middle', horizontal: 'right' };
        c.numFmt = '$#,##0.00';
        c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
      } else {
        c.alignment = { vertical: 'middle', horizontal: 'left' };
      }
    });
  });

  // Grand Total Row (Blue + Red)
  const totRowNum = 5 + (report.rows || []).length;
  const totRow = ws.getRow(totRowNum);
  totRow.height = 25;
  ws.mergeCells(totRowNum, 1, totRowNum, 3);

  const totCells = [
    { col: 1, val: cfg.grandTotalLabel || 'Grand Total', color: '2B5EA7', align: 'center' },
    { col: 2, val: null, color: '2B5EA7', align: 'center' },
    { col: 3, val: null, color: '2B5EA7', align: 'center' },
    { col: 4, val: totals.totalPosts, color: '2B5EA7', align: 'center', fmt: '#,##0' },
    { col: 5, val: totals.totalBudget, color: '2B5EA7', align: 'right', fmt: '$#,##0' },
    { col: 6, val: totals.totalViews, color: '2B5EA7', align: 'right', fmt: '#,##0' },
    { col: 7, val: totals.totalEng, color: '2B5EA7', align: 'right', fmt: '#,##0' },
    { col: 8, val: totals.engRate / 100, color: 'E11D2E', align: 'center', fmt: '0.00%' },
    { col: 9, val: totals.costPer1k, color: 'E11D2E', align: 'right', fmt: '$#,##0.00' },
    { col: 10, val: '', color: '2B5EA7', align: 'left' }
  ];
  totCells.forEach((item) => {
    const c = totRow.getCell(item.col);
    if (item.val !== null) c.value = item.val;
    c.fill = solidFill(item.color);
    c.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
    c.alignment = { vertical: 'middle', horizontal: item.align };
    c.border = HEADER_BORDER;
    if (item.fmt) c.numFmt = item.fmt;
  });

  const widths = [6, 34, 14, 12, 14, 14, 13, 12, 15, 34];
  widths.forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });

  const safeName = fullTitle.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40) || 'Campaign_Report';
  const buffer = await wb.xlsx.writeBuffer();
  downloadWorkbookBuffer(buffer, `ChipMong_${safeName}.xlsx`);
}

/**
 * Exports the KOL Payment & Contract Report (Table 1 + 4-column Sign-Off + Table 2 Breakdown)
 * in the exact Deep Navy (#0A2463) + Bold Red (#E11D2E) Excel template.
 */
export async function exportKolPaymentExcel(report) {
  const ExcelJS = await loadExcelJS();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Chip Mong FoodBev Social Intelligence';
  wb.created = new Date();

  const ws = wb.addWorksheet('KOL Payment & Contract');
  const cfg = report.config || {};
  const rows = report.rows || [];
  const signoffs =
    Array.isArray(cfg.signoffs) && cfg.signoffs.length > 0
      ? cfg.signoffs
      : [
          { heading: 'Prepared By', name: '', role: 'Specialist, Brand' },
          { heading: 'Reviewed by', name: '', role: 'Sr, Specialist Marketing' },
          { heading: 'Verified By', name: '', role: 'Sr. Brand Manager' },
          { heading: 'Acknowledged by', name: '', role: 'Sr.Manager, BP&R' }
        ];
  const breakdownRows = Array.isArray(cfg.breakdownRows) ? cfg.breakdownRows : [];

  // TABLE 1 HEADER (Row 1)
  const t1Headers = [
    { label: 'KOL ID', color: '0A2463', align: 'center' },
    { label: 'KOL Name', color: '0A2463', align: 'left' },
    { label: 'Scope of work', color: '0A2463', align: 'left' },
    { label: 'Contract Start', color: '0A2463', align: 'center' },
    { label: 'Contract End', color: '0A2463', align: 'center' },
    { label: 'Contract Unit Cost', color: '0A2463', align: 'right' },
    { label: 'Total Budget', color: 'E11D2E', align: 'right' },
    { label: 'Total View', color: 'E11D2E', align: 'center' },
    { label: 'Total Engagement', color: 'E11D2E', align: 'center' },
    { label: 'Engagement Rate', color: 'E11D2E', align: 'center' },
    { label: 'Cost / 1K view', color: 'E11D2E', align: 'right' }
  ];
  const r1 = ws.getRow(1);
  r1.height = 24;
  t1Headers.forEach((h, i) => {
    const c = r1.getCell(i + 1);
    c.value = h.label;
    c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = solidFill(h.color);
    c.alignment = { vertical: 'middle', horizontal: h.align };
    c.border = HEADER_BORDER;
  });

  // TABLE 1 ROWS
  rows.forEach((row, idx) => {
    const r = ws.getRow(2 + idx);
    r.height = 54;
    const views = Number(row.views || 0);
    const eng = Number(row.eng || 0);
    const budget = Number(row.budget || 0);
    const unitCost = Number(row.unitCost || 0);
    const erDec = views > 0 ? eng / views : 0;
    const cpm = views > 0 ? budget / (views / 1000) : 0;
    const isNa = views === 0 && eng === 0 && budget > 0;

    const vals = [
      idx + 1,
      row.kolName || '',
      row.scopeOfWork || row.remark || '',
      row.contractStart || '',
      row.contractEnd || '',
      unitCost,
      budget,
      isNa ? 'N/A' : views,
      isNa ? 'N/A' : eng,
      isNa ? 'N/A' : erDec,
      isNa ? 'N/A' : cpm
    ];
    vals.forEach((v, cIdx) => {
      const c = r.getCell(cIdx + 1);
      c.value = v;
      c.border = THIN_BORDER;
      c.font = { name: 'Calibri', size: 9.5, bold: cIdx >= 6, color: { argb: 'FF0F172A' } };
      c.alignment = {
        vertical: 'middle',
        horizontal:
          cIdx === 0 || cIdx === 3 || cIdx === 4 || cIdx === 7 || cIdx === 8 || cIdx === 9
            ? 'center'
            : cIdx === 5 || cIdx === 6 || cIdx === 10
              ? 'right'
              : 'left',
        wrapText: cIdx === 2
      };
      if ((cIdx === 5 || cIdx === 6 || cIdx === 10) && typeof v === 'number') c.numFmt = '$#,##0.00';
      if ((cIdx === 7 || cIdx === 8) && typeof v === 'number') c.numFmt = '#,##0';
      if (cIdx === 9 && typeof v === 'number') c.numFmt = '0.00%';
    });
  });

  // SIGN-OFF BLOCK
  const signStart = 4 + rows.length;
  const signCols = [2, 4, 7, 10];
  signoffs.slice(0, 4).forEach((s, idx) => {
    const col = signCols[idx];
    const hCell = ws.getCell(signStart, col);
    hCell.value = s.heading || '';
    hCell.font = { name: 'Calibri', size: 10, color: { argb: 'FF475569' } };
    hCell.alignment = { horizontal: 'center' };

    const nCell = ws.getCell(signStart + 2, col);
    nCell.value = s.name || '';
    nCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    nCell.alignment = { horizontal: 'center' };

    const roleCell = ws.getCell(signStart + 3, col);
    roleCell.value = s.role || '';
    roleCell.font = { name: 'Calibri', size: 9.5, color: { argb: 'FF475569' } };
    roleCell.alignment = { horizontal: 'center' };
  });

  // TABLE 2: VIDEO / POST BREAKDOWN
  const t2Start = signStart + 6;
  const t2Headers = [
    { label: 'No', color: '0A2463' },
    { label: 'VDO Post Date', color: '0A2463' },
    { label: 'Content Topic', color: '0A2463' },
    { label: 'BUs', color: '0A2463' },
    { label: 'Brand', color: '0A2463' },
    { label: 'Unit cost', color: '0A2463' },
    { label: 'Facebook Views', color: '0A2463' },
    { label: 'FB Engagement', color: '0A2463' },
    { label: 'Engagement Rate', color: '0A2463' },
    { label: 'FB Link', color: '0A2463' },
    { label: 'TikTok Views', color: '0A2463' },
    { label: 'TikTok Engagement', color: '0A2463' },
    { label: 'Engagement Rate', color: '0A2463' },
    { label: 'TT Link', color: '0A2463' },
    { label: 'Total view as 1K view', color: 'E11D2E' },
    { label: 'Payment Due Date', color: '0A2463' },
    { label: 'Monthly QTY', color: '0A2463' },
    { label: 'Remark', color: '0A2463' },
    { label: 'Travel Fee', color: '0A2463' }
  ];
  const r2Hdr = ws.getRow(t2Start);
  r2Hdr.height = 26;
  t2Headers.forEach((h, i) => {
    const c = r2Hdr.getCell(i + 1);
    c.value = h.label;
    c.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = solidFill(h.color);
    c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    c.border = HEADER_BORDER;
  });

  breakdownRows.forEach((r, idx) => {
    const er = ws.getRow(t2Start + 1 + idx);
    er.height = 28;
    const fbV = Number(r.fbViews || 0);
    const fbE = Number(r.fbEng || 0);
    const fbEr = fbV > 0 ? fbE / fbV : 0;
    const ttV = Number(r.ttViews || 0);
    const ttE = Number(r.ttEng || 0);
    const ttEr = ttV > 0 ? ttE / ttV : 0;
    const total1k = Math.round((fbV + ttV) / 1000);

    const vals = [
      idx + 1,
      r.postDate || '',
      r.topic || '',
      r.bu || 'CMFB',
      r.brand || '',
      Number(r.unitCost || 0),
      fbV,
      fbE,
      fbEr,
      r.fbLink || '',
      ttV,
      ttE,
      ttEr,
      r.ttLink || '',
      total1k,
      r.paymentDue || '',
      r.monthlyQty || '',
      r.remark || '',
      Number(r.travelFee || 0)
    ];

    vals.forEach((v, cIdx) => {
      const c = er.getCell(cIdx + 1);
      if ((cIdx === 9 || cIdx === 13) && v) {
        c.value = { text: 'Link', hyperlink: v };
        c.font = { name: 'Calibri', size: 9.5, color: { argb: 'FF1D4ED8' }, underline: true };
      } else {
        c.value = v;
        c.font = { name: 'Calibri', size: 9.5, bold: cIdx === 14, color: { argb: 'FF0F172A' } };
      }
      c.border = THIN_BORDER;
      c.alignment = {
        vertical: 'middle',
        horizontal: cIdx === 2 || cIdx === 17 ? 'left' : cIdx === 5 || cIdx === 6 || cIdx === 7 || cIdx === 10 || cIdx === 11 || cIdx === 18 ? 'right' : 'center',
        wrapText: cIdx === 2
      };
      if (cIdx === 5 || cIdx === 18) c.numFmt = '$#,##0.00';
      if (cIdx === 6 || cIdx === 7 || cIdx === 10 || cIdx === 11 || cIdx === 14) c.numFmt = '#,##0';
      if (cIdx === 8 || cIdx === 12) c.numFmt = '0.00%';
    });
  });

  const colWidths = [7, 16, 36, 12, 16, 14, 14, 14, 13, 10, 14, 15, 13, 10, 15, 15, 11, 18, 13];
  colWidths.forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });

  const fullTitle = `${report.titleRed || ''} ${report.titleBlack || ''}`.trim() || 'KOL_Payment_Report';
  const safeName = fullTitle.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40) || 'KOL_Payment_Report';
  const buffer = await wb.xlsx.writeBuffer();
  downloadWorkbookBuffer(buffer, `ChipMong_${safeName}_Payment_Contract.xlsx`);
}
