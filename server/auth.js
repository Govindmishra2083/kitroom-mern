import { randomBytes, createHash } from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { parse as cookies } from 'cookie';
import { Manager, Session } from './models.js';
import { Problem, parse } from './errors.js';
import { login, registration } from '../shared/validation.js';

const WEEK = 7 * 24 * 60 * 60 * 1000;
const digest = token => createHash('sha256').update(token).digest('hex');
const cookieName = 'kitroom_session';
const options = () => ({
  httpOnly: true, sameSite: 'lax', path: '/api', secure: process.env.SECURE_COOKIE === 'true',
});
const tokenOf = req => cookies(req.headers.cookie || '')[cookieName];
const profile = user => ({ id: user.id, name: user.name, email: user.email });

async function signIn(user, req, res, status) {
  const token = randomBytes(32).toString('hex');
  const old = tokenOf(req);
  if (old) await Session.deleteOne({ _id: digest(old) });
  await Session.create({ _id: digest(token), owner: user._id, expiresAt: new Date(Date.now() + WEEK) });
  res.cookie(cookieName, token, { ...options(), maxAge: WEEK });
  res.status(status).json(profile(user));
}

export async function requireManager(req, _res, next) {
  const token = tokenOf(req);
  const session = token && await Session.findOne({
    _id: digest(token), expiresAt: { $gt: new Date() },
  }).populate('owner');
  if (!session?.owner) throw new Problem(401, 'Please sign in again.');
  req.manager = session.owner;
  next();
}

export const auth = Router();
auth.post('/register', async (req, res) => {
  const { name, email, password } = parse(registration, req.body);
  const user = await Manager.create({ name, email, passwordHash: await bcrypt.hash(password, 10) });
  await signIn(user, req, res, 201);
});
auth.post('/login', async (req, res) => {
  const { email, password } = parse(login, req.body);
  const user = await Manager.findOne({ email }).select('+passwordHash');
  if (!user || !await bcrypt.compare(password, user.passwordHash)) {
    throw new Problem(401, 'Email or password is incorrect.');
  }
  await signIn(user, req, res, 200);
});
auth.post('/logout', async (req, res) => {
  const token = tokenOf(req);
  if (token) await Session.deleteOne({ _id: digest(token) });
  res.clearCookie(cookieName, options()).status(204).end();
});
auth.get('/me', requireManager, (req, res) => res.json(profile(req.manager)));
