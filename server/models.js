import mongoose from 'mongoose';
import { CATEGORIES } from '../shared/desk.js';

const { Schema, model } = mongoose;
const owner = { type: Schema.Types.ObjectId, ref: 'Manager', required: true };

export const Manager = model('Manager', new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true, select: false },
}));

// Only a hash of the opaque browser cookie is persisted.
export const Session = model('Session', new Schema({
  _id: String,
  owner,
  expiresAt: { type: Date, required: true, expires: 0 },
}));

const loan = new Schema({
  loanId: { type: String, required: true },
  borrower: { type: String, required: true },
  dueDate: { type: String, required: true },
  checkedOutAt: { type: Date, required: true },
  returnedAt: Date,
  note: { type: String, default: '' },
}, { _id: false });

const equipment = new Schema({
  owner,
  tag: { type: String, required: true, uppercase: true, trim: true },
  name: { type: String, required: true },
  location: { type: String, required: true },
  category: { type: String, enum: CATEGORIES, required: true },
  loan: { type: loan, default: null },
  history: [loan],
  revision: { type: Number, default: 0 },
}, {
  versionKey: false,
  toJSON: { transform(_doc, value) {
    value.id = value._id;
    delete value._id;
    delete value.owner;
    return value;
  } },
});
equipment.index({ owner: 1, tag: 1 }, { unique: true });
export const Asset = model('Asset', equipment);

export async function initializeDatabase(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([Manager.init(), Session.init(), Asset.init()]);
}
