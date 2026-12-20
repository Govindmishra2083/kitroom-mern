import { z } from 'zod';
import { CATEGORIES } from './desk.js';

const text = (label, limit) => z.string().trim().min(1, label + ' is required').max(limit, 'Use at most ' + limit + ' characters');
const email = text('Email', 180).toLowerCase().pipe(z.email('Enter a valid email address'));
const password = z.string().min(8, 'Use at least 8 characters')
  .refine(value => new TextEncoder().encode(value).length <= 72, 'Password exceeds 72 bytes');
export const login = z.strictObject({ email, password });
export const registration = login.extend({ name: text('Name', 60) });
export const asset = z.strictObject({
  name: text('Equipment name', 80),
  tag: text('Asset tag', 20).toUpperCase().regex(/^[A-Z0-9][A-Z0-9-]*$/, 'Use letters, numbers and hyphens'),
  category: z.enum(CATEGORIES),
  location: text('Storage location', 60),
});
export const revision = z.strictObject({ revision: z.number().int().nonnegative() });
export const edit = asset.extend(revision.shape);
export const checkout = day => revision.extend({
  borrower: text('Borrower', 70),
  dueDate: z.iso.date('Choose a valid date').refine(value => value >= day, 'Choose today or later'),
  note: z.string().trim().max(250, 'Use at most 250 characters').default(''),
});

export function fieldErrors(error) {
  const fields = {};
  for (const issue of error.issues) {
    const key = issue.path[0] ?? 'form';
    fields[key] ??= issue.message;
  }
  return fields;
}
