import { before, after, beforeEach, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import mongoose from 'mongoose';
import { createApp } from '../server/app.js';
import { Asset, Manager, Session, initializeDatabase } from '../server/models.js';
import { HISTORY_LIMIT, today, addDays } from '../shared/desk.js';

const app = createApp();
const profile = { name: 'Nia', email: 'nia@example.org', password: 'sample-password' };
const camera = { name: 'Pocket camera', tag: 'CM-01', location: 'A1', category: 'Camera' };
const base = '/api/assets';
const write = (agent, method, path, values = {}) =>
  agent[method](path).set('X-Kitroom', '1').send(values);
const register = (agent, data = profile) => write(agent, 'post', '/api/auth/register', data);
const create = (agent, tag = camera.tag) => write(agent, 'post', base, { ...camera, tag });
const pathOf = item => base + '/' + item.id;
const checkout = (agent, item, borrower = 'Raj') => write(agent, 'post', pathOf(item) + '/loans',
  { borrower, revision: item.revision, dueDate: addDays(today(), 2) });
const close = (agent, item, id = item.loan.loanId) =>
  write(agent, 'post', pathOf(item) + '/loans/' + id + '/return');

let db, desk;
// An explicitly chosen local mongod avoids the binary download on offline desks.
// Never point integration tests at the application's database or use MONGO_URI.
const port = process.env.KITROOM_TEST_PORT;
const testName = 'kitroom_test_' + randomUUID();
before(async () => {
  if (port) {
    assert.match(port, /^[1-9][0-9]{0,4}$/);
    await initializeDatabase('mongodb://127.0.0.1:' + port + '/' + testName);
  } else {
    db = await MongoMemoryServer.create();
    await initializeDatabase(db.getUri(testName));
  }
  assert.equal(mongoose.connection.name, testName);
});
after(async () => {
  try {
    if (port && mongoose.connection.name === testName && mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
    }
  } finally {
    await mongoose.disconnect();
    await db?.stop();
  }
});
beforeEach(async () => {
  await Promise.all([Asset.deleteMany({}), Session.deleteMany({}), Manager.deleteMany({})]);
  desk = request.agent(app);
  await register(desk).expect(201);
});

it('hashes passwords, keeps credentials out of responses and restores the session', async () => {
  const { body } = await desk.get('/api/auth/me').expect(200);
  assert.deepEqual(Object.keys(body).sort(), ['email', 'id', 'name']);
  const record = await Manager.findById(body.id).select('+passwordHash');
  assert.notEqual(record.passwordHash, profile.password);
  assert.equal(await Session.countDocuments(), 1);
  await register(request.agent(app), { ...profile, email: ' NIA@EXAMPLE.ORG ' }).expect(409);
});

it('revokes sessions on logout and accepts only correct credentials', async () => {
  await write(desk, 'post', '/api/auth/logout').expect(204);
  await desk.get(base).expect(401);
  assert.equal(await Session.countDocuments(), 0);
  const { email, password } = profile;
  await write(desk, 'post', '/api/auth/login', { email, password: 'not-mine' }).expect(401);
  await write(desk, 'post', '/api/auth/login', { email, password }).expect(200)
    .expect('set-cookie', /HttpOnly/i);
  await desk.get(base).expect(200);
});

it('rejects expired sessions even before the TTL index has cleaned them up', async () => {
  await Session.updateMany({}, { expiresAt: new Date(0) });
  await desk.get(base).expect(401);
});

it('rejects unknown input fields, blank names and forged ownership', async () => {
  for (const bad of [{ owner: 'someone' }, { loan: {} }, { history: [] }, { name: '  ' }, { category: 'x' }]) {
    await write(desk, 'post', base, { ...camera, ...bad }).expect(400);
  }
  assert.equal(await Asset.countDocuments(), 0);
});

it('handles missing headers, malformed JSON, invalid ids and unknown routes', async () => {
  await desk.post(base).send(camera).expect(403);
  await desk.post(base).set('X-Kitroom', '1').type('json').send('{').expect(400);
  await desk.get(base + '/bad').expect(400);
  await desk.get('/api/missing').expect(404).expect('Content-Type', /json/);
  await request(app).get(base).expect(401);
});

it('rejects oversized JSON before creating equipment', async () => {
  const response = await write(desk, 'post', base, { ...camera, name: 'x'.repeat(13 * 1024) })
    .expect(413).expect('Content-Type', /json/);
  assert.equal(response.body.error.message, 'Request too large.');
  assert.equal(await Asset.countDocuments(), 0);
});

it('supports create, edit and delete with a revision check', async () => {
  const { body: item } = await create(desk).expect(201);
  const url = pathOf(item);
  const edit = { ...camera, location: 'Shelf C', revision: 0 };
  await write(desk, 'put', url, edit).expect(200);
  await write(desk, 'put', url, edit).expect(409);
  await write(desk, 'delete', url, { revision: 0 }).expect(409);
  const { body: stored } = await desk.get(url).expect(200);
  assert.equal(stored.location, 'Shelf C');
  assert.equal(stored.revision, 1);
  await write(desk, 'delete', url, { revision: 1 }).expect(204);
  await desk.get(url).expect(404);
});

it('enforces the normalized tag index for simultaneous creates and edits', async () => {
  const responses = await Promise.all([create(desk), create(desk, ' cm-01 ')]);
  assert.deepEqual(responses.map(r => r.status).sort(), [201, 409]);
  const { body } = await create(desk, 'CM-02').expect(201);
  await write(desk, 'put', pathOf(body), { ...camera, revision: 0 }).expect(409);
});

it('isolates every item operation while allowing two managers to use the same tag', async () => {
  const other = request.agent(app);
  await register(other, { ...profile, email: 'other@example.org' }).expect(201);
  const { body: own } = await create(desk).expect(201);
  await create(other).expect(201);
  const { body: checked } = await checkout(desk, own).expect(200);
  const path = pathOf(own);
  assert.equal((await other.get(base)).body.length, 1);
  await other.get(path).expect(404);
  await write(other, 'put', path, { ...camera, revision: 1 }).expect(404);
  await write(other, 'delete', path, { revision: 1 }).expect(404);
  await checkout(other, checked).expect(404);
  await close(other, checked).expect(404);
  assert.deepEqual((await desk.get(path)).body, checked);
});

it('rejects past or malformed deadlines and permits today', async () => {
  const { body } = await create(desk);
  const url = pathOf(body) + '/loans';
  for (const dueDate of [addDays(today(), -1), '2027-02-29', '01/10/2035', today() + 'T00:00:00Z']) {
    const res = await write(desk, 'post', url, { borrower: 'Lee', dueDate, revision: 0 }).expect(400);
    assert.ok(res.body.error.fields.dueDate);
  }
  await write(desk, 'post', url, { borrower: 'Lee', dueDate: today(), revision: 0 }).expect(200);
});

it('admits one winner for every pair of competing checkouts', async () => {
  for (let i = 0; i < 50; i++) {
    const { body: item } = await create(desk, 'RACE-' + i).expect(201);
    const results = await Promise.all([checkout(desk, item, 'Lee'), checkout(desk, item, 'Sam')]);
    assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
    const stored = await Asset.findById(item.id);
    assert.equal(stored.loan.borrower, results.find(r => r.status === 200).body.loan.borrower);
    assert.equal(stored.history.length, 0);
  }
});

it('prevents a stale return from closing a new loan and blocks deleting loaned gear', async () => {
  const item = (await create(desk)).body;
  const first = (await checkout(desk, item)).body;
  await write(desk, 'delete', pathOf(item), { revision: 1 }).expect(409);
  const returned = (await close(desk, first).expect(200)).body;
  await checkout(desk, item, 'Delayed request').expect(409);
  const second = (await checkout(desk, returned, 'Gia').expect(200)).body;
  const replay = (await close(desk, first).expect(200)).body;
  assert.deepEqual(replay, second);
  assert.equal(replay.history[0].loanId, first.loan.loanId);
  assert.equal(replay.history.length, 1);
  await close(desk, second, randomUUID()).expect(409);
  assert.equal((await desk.get(pathOf(item))).body.loan.borrower, 'Gia');
});

it('archives one copy when a return is submitted twice at once', async () => {
  const item = (await create(desk)).body;
  const loaned = (await checkout(desk, item)).body;
  await Promise.all([close(desk, loaned).expect(200), close(desk, loaned).expect(200)]);
  const saved = (await desk.get(pathOf(item))).body;
  assert.equal(saved.history.length, 1);
  assert.equal(saved.loan, null);
  assert.equal(saved.revision, 2);
  assert.ok(saved.history[0].returnedAt);
});

it('distinguishes a malformed loan ID from an unknown loan', async () => {
  const item = (await create(desk)).body;
  await close(desk, item, '-'.repeat(36)).expect(400);
  await close(desk, item, randomUUID()).expect(409);
});

it('rejects client-supplied return details without closing the loan', async () => {
  const item = (await create(desk)).body;
  const active = (await checkout(desk, item).expect(200)).body;
  const url = pathOf(active) + '/loans/' + active.loan.loanId + '/return';
  const forged = { returnedAt: '2000-01-01T00:00:00Z', borrower: 'Other borrower' };
  await write(desk, 'post', url, forged).expect(400);
  assert.deepEqual((await desk.get(pathOf(item))).body, active);
  const { body } = await close(desk, active).expect(200);
  assert.equal(body.history[0].borrower, active.loan.borrower);
  assert.notEqual(body.history[0].returnedAt, forged.returnedAt);
});

it('keeps only the newest returns in reverse chronological order', async () => {
  let item = (await create(desk)).body;
  let oldest;
  for (let i = 0; i < HISTORY_LIMIT + 2; i++) {
    const active = (await checkout(desk, item, 'Member ' + i).expect(200)).body;
    oldest ??= active;
    item = (await close(desk, active).expect(200)).body;
  }
  assert.equal(item.history.length, HISTORY_LIMIT);
  assert.equal(item.history[0].borrower, 'Member ' + (HISTORY_LIMIT + 1));
  assert.equal(item.history.at(-1).borrower, 'Member 2');
  await close(desk, oldest).expect(409);
  assert.deepEqual((await desk.get(pathOf(item))).body, item);
});
