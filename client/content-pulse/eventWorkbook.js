import { loadExcelJS } from '../lib/excelExport.js';

const HEADERS = {
  zone: ['ZONE'],
  brands: ['BRAND', 'BRANDS'],
  category: ['CATEGORY'],
  event: ['PROGRAM / PROJECT', 'PROGRAM/PROJECT', 'EVENT NAME', 'EVENT', 'PROGRAM', 'PROJECT'],
  location: ['LOCATION'],
  status: ['STATUS'],
  startDate: ['START', 'START DATE'],
  endDate: ['END', 'END DATE'],
  remark: ['REMARK', 'REMARKS', 'NOTES']
};
const REQUIRED = ['brands', 'category', 'event', 'startDate', 'endDate'];
const STATUSES = {
  confirm: 'confirmed', confirmed: 'confirmed',
  scheduled: 'scheduled', tbc: 'tentative', tentative: 'tentative',
  cancel: 'cancelled', cancelled: 'cancelled', canceled: 'cancelled',
  delay: 'delayed', delayed: 'delayed', postponed: 'delayed'
};
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_ROWS = 2000;

function cellValue(cell) {
  const value = cell.value;
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    if ('result' in value) return value.result;
    if (Array.isArray(value.richText)) return value.richText.map(part => part.text).join('');
    if (typeof value.text === 'string') return value.text;
    return '';
  }
  return value;
}

function parseDate(value, date1904) {
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value.toISOString().slice(0, 10) : '';
  if (typeof value === 'number' && value >= 1 && value <= 2958465) {
    return new Date(Date.UTC(1899, 11, 30) + (Math.floor(value) + (date1904 ? 1462 : 0)) * 86400000)
      .toISOString().slice(0, 10);
  }
  const raw = String(value ?? '').trim();
  const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const dayFirst = raw.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  const parts = iso ? [iso[1], iso[2], iso[3]] : dayFirst ? [dayFirst[3], dayFirst[2], dayFirst[1]] : null;
  if (!parts) return '';
  const date = parts.map(part => part.padStart(2, '0')).join('-');
  const timestamp = Date.parse(date + 'T00:00:00Z');
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === date ? date : '';
}

export async function readEventWorkbook(buffer) {
  if (!(buffer instanceof ArrayBuffer) || !buffer.byteLength || buffer.byteLength > MAX_BYTES) {
    throw new Error('Choose an Excel .xlsx file up to 10 MB.');
  }
  const ExcelJS = await loadExcelJS();
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer);
  } catch {
    throw new Error('This file could not be opened. Save it as an Excel .xlsx workbook and try again.');
  }
  const rows = [];
  let matched = false;
  for (const sheet of workbook.worksheets.filter(item => item.state === 'visible')) {
    let columns;
    sheet.eachRow((row, rowNumber) => {
      if (!columns) {
        const candidate = {};
        row.eachCell((cell, index) => {
          const label = String(cellValue(cell) ?? '').trim().replace(/\s+/g, ' ').toUpperCase();
          const field = Object.keys(HEADERS).find(key => HEADERS[key].includes(label));
          if (field) candidate[field] = index;
        });
        if (REQUIRED.every(field => candidate[field])) {
          columns = candidate;
          matched = true;
        }
        return;
      }
      const read = field => columns[field] ? cellValue(row.getCell(columns[field])) : '';
      const text = field => String(read(field) ?? '').trim();
      const event = text('event');
      const brands = text('brands');
      if (/^week\s*\d+$/i.test(event) || (!event && !brands && !text('category'))) return;
      if (rows.length >= MAX_ROWS) throw new Error('Split the workbook into files of 2,000 event rows or fewer.');

      const statusText = text('status');
      const startDate = parseDate(read('startDate'), workbook.properties.date1904);
      const endDate = parseDate(read('endDate'), workbook.properties.date1904);
      const statusKey = statusText.toLowerCase() || 'scheduled';
      const status = Object.hasOwn(STATUSES, statusKey) ? STATUSES[statusKey] : '';
      const category = text('category');
      const error = !event || !brands || !category
        ? 'Program / Project, Brand and Category are required.'
        : category.toLowerCase() === 'all' ? 'Use a category name other than All.'
        : !startDate || !endDate || endDate < startDate
          ? 'Enter valid start and end dates in chronological order.'
          : !status ? 'Unknown status: ' + statusText : '';
      rows.push({
        reference: sheet.name + ' · ' + rowNumber,
        event, brands, category, location: text('location'),
        zone: text('zone'), remark: text('remark'), status, startDate, endDate, error
      });
    });
  }
  if (!matched) throw new Error('No event table found. Include Brand, Category, Program / Project, Start and End headers.');
  if (!rows.length) throw new Error('No event rows found below the headers.');
  return rows;
}
