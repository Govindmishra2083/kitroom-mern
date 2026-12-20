import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { Asset } from './models.js';
import { requireManager } from './auth.js';
import { parse, Problem } from './errors.js';
import { asset, edit, checkout, revision } from '../shared/validation.js';
import { HISTORY_LIMIT, today } from '../shared/desk.js';

const missing = () => new Problem(404, 'Equipment not found.');
const scope = req => ({ owner: req.manager._id, _id: req.params.id });
const changed = 'This item has changed. Refresh and try again.';
const loanKey = z.uuidv4();
const returnBody = z.strictObject({});

async function checkMatch(req, result, message = changed) {
  if (result) return result;
  if (!await Asset.exists(scope(req))) throw missing();
  throw new Problem(409, message);
}

export const assets = Router();
assets.use(requireManager);
assets.param('id', (_req, _res, next, id) => {
  if (!/^[a-f\d]{24}$/i.test(id)) throw new Problem(400, 'Invalid equipment ID.');
  next();
});

assets.get('/', async (req, res) => {
  res.json(await Asset.find({ owner: req.manager._id }).sort({ tag: 1 }));
});

assets.post('/', async (req, res) => {
  const fields = parse(asset, req.body);
  res.status(201).json(await Asset.create({ ...fields, owner: req.manager._id }));
});

assets.get('/:id', async (req, res) => {
  const item = await Asset.findOne(scope(req));
  if (!item) throw missing();
  res.json(item);
});

assets.put('/:id', async (req, res) => {
  const { revision: expected, ...fields } = parse(edit, req.body);
  const updated = await Asset.findOneAndUpdate(
    { ...scope(req), revision: expected },
    { $set: fields, $inc: { revision: 1 } }, { returnDocument: 'after', runValidators: true },
  );
  res.json(await checkMatch(req, updated));
});

assets.delete('/:id', async (req, res) => {
  const expected = parse(revision, req.body);
  const removed = await Asset.findOneAndDelete({ ...scope(req), ...expected, loan: null });
  await checkMatch(req, removed, 'Return the item first, or refresh if it has changed.');
  res.status(204).end();
});

assets.post('/:id/loans', async (req, res) => {
  const now = new Date();
  const { revision: expected, ...values } = parse(checkout(today(now)), req.body);
  const loan = { ...values, loanId: randomUUID(), checkedOutAt: now };
  // Only one request can match this revision while the item is on the shelf.
  const updated = await Asset.findOneAndUpdate(
    { ...scope(req), revision: expected, loan: null },
    { $set: { loan }, $inc: { revision: 1 } }, { returnDocument: 'after', runValidators: true },
  );
  res.json(await checkMatch(req, updated, 'This item is out or has changed. Refresh before checking it out.'));
});

assets.post('/:id/loans/:loanId/return', async (req, res) => {
  const loanId = req.params.loanId.toLowerCase();
  if (!loanKey.safeParse(loanId).success) throw new Problem(400, 'Invalid loan ID.');
  parse(returnBody, req.body);
  // A single pipeline stage reads the stored loan before clearing it. A late
  // retry can never close a different loan, even for the same borrower.
  const updated = await Asset.findOneAndUpdate(
    { ...scope(req), 'loan.loanId': loanId },
    [{ $set: {
      history: { $slice: [{ $concatArrays: [
        [{ $mergeObjects: ['$loan', { returnedAt: '$$NOW' }] }], '$history',
      ] }, HISTORY_LIMIT] },
      loan: null,
      revision: { $add: ['$revision', 1] },
    } }],
    { returnDocument: 'after', updatePipeline: true },
  );
  if (updated) return res.json(updated);
  const item = await Asset.findOne(scope(req));
  if (!item) throw missing();
  if (item.history.some(entry => entry.loanId === loanId)) return res.json(item);
  throw new Problem(409, 'This loan is no longer active. Refresh the inventory.');
});
