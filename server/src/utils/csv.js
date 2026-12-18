// CSV with protection against spreadsheet formula injection (=, +, -, @ at the start of a cell).
export function toCsv(rows, columns) {
  const esc = (val) => {
    if (val === null || val === undefined) return '';
    let s = val instanceof Date ? val.toISOString() : String(val);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = columns.map((c) => esc(c.label)).join(',');
  const lines = rows.map((r) => columns.map((c) => esc(c.value(r))).join(','));
  return [header, ...lines].join('\r\n');
}
