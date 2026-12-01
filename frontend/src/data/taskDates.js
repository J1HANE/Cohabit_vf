export function parseTaskDueDate(value) {
  if (!value) return null;

  // The API sends a calendar date. Parse it at local midnight.
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}
