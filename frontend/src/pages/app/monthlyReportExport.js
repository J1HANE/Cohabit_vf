import { EXPENSE_CATEGORIES } from './expenseCategories';

function csvCell(value) {
  let text = String(value ?? '');
  if (/^\s*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function createMonthlyReportCsv(report, householdName) {
  const rows = [
    ['Cohabit monthly expense report', '', ''],
    ['Household', householdName || 'Household', ''],
    ['Reporting month', report.period.slice(0, 7), ''],
    ['Total spending', Number(report.total).toFixed(2), 'MAD'],
    ['Number of expenses', report.expenseCount, ''],
    ['', '', ''],
    ['Category', 'Amount', 'Currency'],
    ...report.categories.map((entry) => [
      EXPENSE_CATEGORIES[entry.category] || entry.category,
      Number(entry.amount).toFixed(2),
      'MAD',
    ]),
    ['', '', ''],
    ['Report note', 'This report preserves the amounts recorded when it was generated.', ''],
  ];

  // A UTF-8 BOM preserves names and other accented text when opening the CSV in Excel.
  return '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
