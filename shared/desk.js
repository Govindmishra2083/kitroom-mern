// All calendars in this club follow the same day, even on a travelling member's laptop.
export const ZONE = 'Asia/Kolkata';
export const HISTORY_LIMIT = 25;
export const CATEGORIES = ['Camera', 'Lens', 'Audio', 'Lighting', 'Support', 'Other'];

const dayParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
});
const readable = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONE, day: 'numeric', month: 'short', year: 'numeric',
});

export function today(now = new Date()) {
  const { year, month, day } = Object.fromEntries(dayParts.formatToParts(now).map(p => [p.type, p.value]));
  return [year, month, day].join('-');
}

export function addDays(date, amount) {
  const value = new Date(date + 'T00:00:00Z');
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
}

export const formatDate = value => readable.format(new Date(value));

export function stateOf(item, day) {
  if (!item.loan) return 'available';
  return item.loan.dueDate < day ? 'overdue' : 'out';
}

export function dueLabel(due, day) {
  if (due === day) return 'Due today';
  if (due === addDays(day, 1)) return 'Due tomorrow';
  const distance = Math.round((Date.parse(day) - Date.parse(due)) / 86400000);
  if (distance > 0) return distance + (distance === 1 ? ' day late' : ' days late');
  return 'Due ' + formatDate(due);
}

export function filterGear(items, { search, status, category, sort }, day) {
  const term = search.trim().toLowerCase();
  return items.filter(item => {
    if (status !== 'all' && stateOf(item, day) !== status) return false;
    if (category && item.category !== category) return false;
    return [item.tag, item.name, item.location, item.loan?.borrower].some(
      part => part?.toLowerCase().includes(term)
    );
  }).sort((a, b) => {
    if (sort === 'due') {
      const diff = (a.loan?.dueDate ?? 'z').localeCompare(b.loan?.dueDate ?? 'z');
      if (diff) return diff;
    }
    if (sort === 'name') return a.name.localeCompare(b.name) || a.tag.localeCompare(b.tag);
    return a.tag.localeCompare(b.tag, 'en', { numeric: true });
  });
}
