const STYLE_DARK_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF09090B' } };
const STYLE_SUB_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF18181B' } };
const STYLE_ALT_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF4F4F5' } };
const STYLE_BORDER = {
  top: { style: 'thin', color: { argb: 'FFD4D4D8' } },
  left: { style: 'thin', color: { argb: 'FFD4D4D8' } },
  bottom: { style: 'thin', color: { argb: 'FFD4D4D8' } },
  right: { style: 'thin', color: { argb: 'FFD4D4D8' } },
};

const safeExcelCell = (val) => {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') return val;
  const s = String(val);
  if (/^[=+\-@\t\r]/.test(s) && !/^-\d+(\.\d+)?$/.test(s)) return `'${s}`;
  return s;
};

/**
 * Generates a styled Excel (.xlsx) workbook using lazy-loaded ExcelJS
 * (replaces vulnerable `xlsx@0.18.5`) and triggers a client download.
 */
export async function downloadStyledExcel({ fileName = 'HNU_Export.xlsx', sheets = [], isRTL = false }) {
  const ExcelMod = await import('exceljs');
  const ExcelJS = ExcelMod.default || ExcelMod;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'HNU University Portal';
  wb.created = new Date();

  for (const sheet of sheets) {
    const cleanName = String(sheet.name || 'Sheet')
      .replace(/[\\/*?:[\]]/g, '')
      .slice(0, 31) || 'Sheet';
    const ws = wb.addWorksheet(cleanName, {
      views: [{ rightToLeft: Boolean(isRTL) }],
    });

    const rows = Array.isArray(sheet.rows) ? sheet.rows : [];
    const headerRowIdx = sheet.headerRowIndex ?? 0;

    rows.forEach((rawRow, rIdx) => {
      const safeRow = (rawRow || []).map(safeExcelCell);
      const r = ws.addRow(safeRow);

      if (sheet.bannerRowIndex !== undefined && rIdx === sheet.bannerRowIndex) {
        r.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
        r.fill = STYLE_DARK_FILL;
        r.height = 22;
      } else if (rIdx === headerRowIdx) {
        r.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        r.fill = STYLE_SUB_FILL;
        r.height = 20;
        r.eachCell((cell) => {
          cell.border = STYLE_BORDER;
          cell.alignment = { vertical: 'middle' };
        });
      } else if (safeRow.length > 0 && rIdx > headerRowIdx) {
        if ((rIdx - headerRowIdx) % 2 === 0) {
          r.eachCell((cell) => { cell.fill = STYLE_ALT_FILL; });
        }
        r.eachCell((cell) => {
          cell.border = STYLE_BORDER;
          cell.alignment = { vertical: 'middle', wrapText: true };
        });
      }
    });

    if (Array.isArray(sheet.colWidths)) {
      sheet.colWidths.forEach((w, idx) => {
        ws.getColumn(idx + 1).width = w;
      });
    } else if (rows.length > 0) {
      const maxCols = Math.max(...rows.map((r) => (r ? r.length : 0)));
      for (let c = 0; c < maxCols; c++) {
        let maxLen = 12;
        for (let r = 0; r < Math.min(rows.length, 250); r++) {
          const len = String(rows[r]?.[c] ?? '').length;
          if (len > maxLen) maxLen = len;
        }
        ws.getColumn(c + 1).width = Math.min(44, maxLen + 2);
      }
    }
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
