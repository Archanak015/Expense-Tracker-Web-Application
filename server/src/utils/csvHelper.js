/**
 * Shared CSV parsing and serialization helpers for Income/Expense import & export and monthly reports.
 */

function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  // Mitigate spreadsheet CSV formula injection on export
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

function serializeCsv(headers, rows) {
  const headerLine = headers.map((h) => escapeCsvCell(h.label || h.key)).join(',');
  const bodyLines = rows.map((row) =>
    headers
      .map((h) => escapeCsvCell(typeof h.value === 'function' ? h.value(row) : row[h.key]))
      .join(',')
  );
  return [headerLine, ...bodyLines].join('\n');
}

function parseCsvLine(line) {
  const cells = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseCsvText(csvText) {
  if (typeof csvText !== 'string' || !csvText.trim()) {
    return [];
  }

  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((line) => line.trim().length > 0);

  if (lines.length < 2) {
    return [];
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const rows = [];

  for (let i = 1; i < lines.length; i += 1) {
    const values = parseCsvLine(lines[i]);
    const record = {};
    headers.forEach((header, idx) => {
      record[header] = values[idx] !== undefined ? values[idx] : '';
    });
    rows.push(record);
  }

  return rows;
}

function normalizeTags(input) {
  if (Array.isArray(input)) {
    return [...new Set(input.map((t) => String(t).trim()).filter(Boolean))].slice(0, 10);
  }
  if (typeof input === 'string' && input.trim()) {
    return [
      ...new Set(
        input
          .split(/[,;|]/)
          .map((t) => t.trim())
          .filter(Boolean)
      ),
    ].slice(0, 10);
  }
  return [];
}

module.exports = {
  escapeCsvCell,
  serializeCsv,
  parseCsvLine,
  parseCsvText,
  normalizeTags,
};
