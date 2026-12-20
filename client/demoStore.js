import { today, addDays, HISTORY_LIMIT } from '../shared/desk.js';

export const demoManager = { name: 'Riya Patel' };

// Fixture adapter for the standalone demo only. A reload starts a fresh desk.
export function makeDemo() {
  const day = today();
  const at = offset => addDays(day, offset) + 'T06:00:00.000Z';
  let id = 0;
  const borrowed = (borrower, due, note = '') => ({
    loanId: 'loan-' + ++id, borrower, dueDate: addDays(day, due), checkedOutAt: at(due - 5), note,
  });
  const entries = [
    ['Mirrorless Camera', 'Camera', 'Cabinet A1'],
    ['Studio Headphones', 'Audio', 'Audio shelf', borrowed('Dev Shah', 1, 'Includes cable and pouch')],
    ['Carbon Tripod', 'Support', 'Rack 02', borrowed('Meera Rao', -2)],
    ['50 mm Prime Lens', 'Lens', 'Cabinet A2'],
    ['Octagon Softbox', 'Lighting', 'Rack 01'],
    ['Zoom Lens 24–70 mm', 'Lens', 'Cabinet A3', borrowed('Leah Das', 0)],
    ['Field Recording Kit', 'Other', 'Audio shelf'],
    ['Pocket Camera', 'Camera', 'Cabinet B1', borrowed('Kabir Roy', 3)],
  ];
  const items = entries.map(([name, category, location, loan = null], i) => ({
    id: String(++id), name, category, location, tag: 'KR-00' + (i + 1), revision: 0, loan, history: [],
  }));
  items[0].history.push({ ...borrowed('Arun Gill', -1), returnedAt: at(-1) });
  items[2].history.push({ ...borrowed('Rhea Jain', -10), returnedAt: at(-11) });

  return async function demo(path, { method = 'GET', body } = {}) {
    if (method === 'GET') return structuredClone(items);
    const [, , key, loans, loanId] = path.split('/');
    if (body.tag && items.some(row => row.tag === body.tag && row.id !== key)) {
      throw Object.assign(new Error('This asset tag is already in use.'), {
        status: 409, fields: { tag: 'Choose a different tag.' },
      });
    }
    if (!key) {
      const item = { ...body, id: String(++id), loan: null, history: [], revision: 0 };
      items.push(item);
      return structuredClone(item);
    }
    const index = items.findIndex(row => row.id === key);
    const item = items[index];
    if (!item || (loanId ? item.loan?.loanId !== loanId : body.revision !== item.revision)) {
      throw Object.assign(new Error('This item has changed.'), { status: 409 });
    }
    if (method === 'DELETE' && !item.loan) {
      items.splice(index, 1);
      return;
    }
    if (loans && loanId) {
      item.history.unshift({ ...item.loan, returnedAt: new Date().toISOString() });
      item.history = item.history.slice(0, HISTORY_LIMIT);
      item.loan = null;
    } else if (loans && !item.loan) {
      const { borrower, dueDate, note } = body;
      item.loan = { borrower, dueDate, note, checkedOutAt: new Date().toISOString(), loanId: 'loan-' + ++id };
    } else if (method === 'PUT') {
      Object.assign(item, body);
    } else throw new Error('Return the item first.');
    item.revision++;
    return structuredClone(item);
  };
}
