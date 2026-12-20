import { describe, expect, it } from 'vitest';
import { today, stateOf, addDays, filterGear, dueLabel } from '../shared/desk.js';
import { asset, checkout, registration } from '../shared/validation.js';

const day = '2028-02-28';
const camera = { tag: 'KR-02', category: 'Camera', name: 'Z (Mark II)', location: 'Shelf 1' };
const loan = { revision: 0, borrower: 'Mira', dueDate: day };

describe('calendar and inventory', () => {
  it('switches days at midnight in Kolkata, independent of the machine clock', () => {
    expect(today(new Date('2028-02-28T18:29:59.999Z'))).toBe(day);
    expect(today(new Date('2028-02-28T18:30:00Z'))).toBe('2028-02-29');
  });
  it('includes leap day and handles a year boundary', () => {
    expect(addDays(day, 2)).toBe('2028-03-01');
    expect(addDays('2027-12-31', 1)).toBe('2028-01-01');
  });
  it('keeps a loan current until its due day has finished', () => {
    expect(stateOf(camera, day)).toBe('available');
    expect(stateOf({ loan }, day)).toBe('out');
    expect(stateOf({ loan }, addDays(day, 1))).toBe('overdue');
    expect(dueLabel(day, day)).toBe('Due today');
    expect(dueLabel(day, addDays(day, 1))).toBe('1 day late');
  });
  it('treats punctuation literally and combines the filters', () => {
    const match = { ...camera, loan };
    const query = { search: ' (maRK ', category: 'Camera', status: 'out' };
    expect(filterGear([camera, match], query, day)).toEqual([match]);
    expect(filterGear([match], { ...query, search: 'mira' }, day)).toEqual([match]);
    expect(filterGear([match], { ...query, search: '.*' }, day)).toEqual([]);
  });
  it('sorts upcoming dates before available items without mutating input', () => {
    const input = [camera, { ...camera, loan }];
    expect(filterGear(input, { sort: 'due', status: 'all', search: '' }, day)[0].loan).toBe(loan);
    expect(input[0]).toBe(camera);
  });
});

describe('input boundaries', () => {
  it('normalizes tags before comparing them', () => {
    expect(asset.parse({ ...camera, tag: ' kr-42 ' }).tag).toBe('KR-42');
    expect(asset.safeParse({ ...camera, tag: '  ' }).success).toBe(false);
  });
  it('rejects impossible days, past days and blank borrowers', () => {
    for (const change of [{ dueDate: '2028-02-30' }, { dueDate: '2028-02-27' }, { borrower: '  ' }]) {
      expect(checkout(day).safeParse({ ...loan, ...change }).success).toBe(false);
    }
    expect(checkout(day).safeParse(loan).success).toBe(true);
  });
  it('enforces the note limit and rejects fields belonging to the server', () => {
    expect(checkout(day).safeParse({ ...loan, note: 'a'.repeat(250) }).success).toBe(true);
    expect(checkout(day).safeParse({ ...loan, note: 'a'.repeat(251) }).success).toBe(false);
    expect(asset.safeParse({ ...camera, owner: 'other' }).success).toBe(false);
  });
  it('rejects multibyte passwords that bcrypt would truncate', () => {
    expect(registration.safeParse({ name: 'Lee', email: 'lee@example.com', password: '界'.repeat(25) }).success).toBe(false);
  });
});
