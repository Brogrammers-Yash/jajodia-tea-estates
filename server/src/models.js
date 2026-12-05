import mongoose from 'mongoose';

const { Schema, model } = mongoose;

export const MEDICINE_TYPES = ['Pesticide', 'Fungicide', 'Weedicide', 'Fertiliser', 'Worker first-aid', 'Other'];

const dateField = { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ };
const money = { type: Number, default: 0, min: 0 };

// One document holding the wage rules (daily wage, bonus threshold, bonus rate).
const settingsSchema = new Schema({
  key: { type: String, default: 'main', unique: true },
  rate: { ...money, default: 160 },
  thr: { ...money, default: 25 },
  bonus: { ...money, default: 2.5 },
});

const workerSchema = new Schema({ name: { type: String, default: '', trim: true } }, { timestamps: true });

// One document per labourer per day they were present. A missing document means absent.
const pluckSchema = new Schema({
  worker: { type: Schema.Types.ObjectId, ref: 'Worker', required: true },
  date: dateField,
  kg: { type: Number, required: true, min: 0 },
});
pluckSchema.index({ worker: 1, date: 1 }, { unique: true });
pluckSchema.index({ date: 1 });

// Weekly figures keyed by the Monday of the week.
const weekAccountSchema = new Schema({
  week: { ...dateField, unique: true },
  rate: money, // factory rate in rupees per kg
  extra: money, // extra labour for the week
  other: money, // other costs for the week
});

const medicineSchema = new Schema({
  date: dateField,
  name: { type: String, required: true, trim: true },
  type: { type: String, enum: MEDICINE_TYPES, default: 'Other' },
  qty: { type: String, default: '', trim: true },
  cost: { ...money, required: true },
  note: { type: String, default: '', trim: true },
});
medicineSchema.index({ date: 1 });

const machineSchema = new Schema({
  date: dateField,
  machine: { type: String, required: true, trim: true },
  area: { type: String, default: '', trim: true },
  kg: { ...money, required: true },
  hours: { type: Number, default: null, min: 0 },
  fuel: money,
  operator: money,
  upkeep: money,
});
machineSchema.index({ date: 1 });

export const Settings = model('Settings', settingsSchema);
export const Worker = model('Worker', workerSchema);
export const Pluck = model('Pluck', pluckSchema);
export const WeekAccount = model('WeekAccount', weekAccountSchema);
export const Medicine = model('Medicine', medicineSchema);
export const Machine = model('Machine', machineSchema);
