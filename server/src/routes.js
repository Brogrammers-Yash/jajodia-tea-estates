import { Router } from 'express';
import mongoose from 'mongoose';
import { Settings, Worker, Pluck, WeekAccount, Medicine, Machine } from './models.js';

const router = Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

class BadRequest extends Error {}
const bad = (msg) => new BadRequest(msg);

function num(v, fallback = 0) {
  if (v === '' || v === null || v === undefined) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) throw bad('Numbers must be zero or more');
  return n;
}
function checkId(id) {
  if (!mongoose.isValidObjectId(id)) throw bad('Invalid id');
  return id;
}
function checkDate(d) {
  if (typeof d !== 'string' || !DATE.test(d)) throw bad('Date must look like 2026-12-01');
  return d;
}
// Turn a lean Mongo document into the shape the website uses: _id becomes id.
function out(doc) {
  const { _id, __v, createdAt, updatedAt, ...rest } = doc;
  return { id: String(_id), ...rest };
}

async function getSettings() {
  const s = await Settings.findOneAndUpdate({ key: 'main' }, { $setOnInsert: { key: 'main' } }, { upsert: true, new: true, setDefaultsOnInsert: true }).lean();
  return { rate: s.rate, thr: s.thr, bonus: s.bonus };
}

// Everything the website needs in one request.
router.get('/data', wrap(async (req, res) => {
  const [settings, workers, plucks, weekAccounts, medicines, machines] = await Promise.all([
    getSettings(),
    Worker.find().sort({ createdAt: 1, _id: 1 }).lean(),
    Pluck.find().select('worker date kg').lean(),
    WeekAccount.find().lean(),
    Medicine.find().sort({ date: -1 }).lean(),
    Machine.find().sort({ date: -1 }).lean(),
  ]);
  res.json({
    settings,
    workers: workers.map((w) => ({ id: String(w._id), name: w.name })),
    plucks: plucks.map((p) => ({ worker: String(p.worker), date: p.date, kg: p.kg })),
    weekAccounts: weekAccounts.map((w) => ({ week: w.week, rate: w.rate, extra: w.extra, other: w.other })),
    medicines: medicines.map(out),
    machines: machines.map(out),
  });
}));

router.put('/settings', wrap(async (req, res) => {
  const b = req.body || {};
  const update = { rate: num(b.rate), thr: num(b.thr), bonus: num(b.bonus) };
  await Settings.findOneAndUpdate({ key: 'main' }, { $set: update }, { upsert: true, setDefaultsOnInsert: true });
  res.json(update);
}));

// Labourers
router.post('/workers', wrap(async (req, res) => {
  const w = await Worker.create({ name: String((req.body && req.body.name) || '') });
  res.status(201).json({ id: String(w._id), name: w.name });
}));
router.patch('/workers/:id', wrap(async (req, res) => {
  const w = await Worker.findByIdAndUpdate(checkId(req.params.id), { name: String((req.body && req.body.name) || '').trim() }, { new: true });
  if (!w) return res.status(404).json({ error: 'Labourer not found' });
  res.json({ id: String(w._id), name: w.name });
}));
router.delete('/workers/:id', wrap(async (req, res) => {
  const id = checkId(req.params.id);
  await Pluck.deleteMany({ worker: id });
  await Worker.findByIdAndDelete(id);
  res.status(204).end();
}));

// Daily kg for one labourer. A blank kg means absent, so the record is removed.
router.put('/plucks', wrap(async (req, res) => {
  const b = req.body || {};
  const worker = checkId(b.worker);
  const date = checkDate(b.date);
  if (b.kg === null || b.kg === '' || b.kg === undefined) {
    await Pluck.deleteOne({ worker, date });
    return res.json({ worker, date, kg: null });
  }
  const kg = num(b.kg);
  await Pluck.findOneAndUpdate({ worker, date }, { $set: { kg } }, { upsert: true, setDefaultsOnInsert: true });
  res.json({ worker, date, kg });
}));

// Weekly factory rate, extra labour and other costs. :week is the Monday of the week.
router.put('/week-accounts/:week', wrap(async (req, res) => {
  const week = checkDate(req.params.week);
  const b = req.body || {};
  const update = { rate: num(b.rate), extra: num(b.extra), other: num(b.other) };
  await WeekAccount.findOneAndUpdate({ week }, { $set: update }, { upsert: true, setDefaultsOnInsert: true });
  res.json({ week, ...update });
}));

// Medicines
router.post('/medicines', wrap(async (req, res) => {
  const b = req.body || {};
  const doc = await Medicine.create({
    date: checkDate(b.date),
    name: String(b.name || ''),
    type: b.type,
    qty: String(b.qty || ''),
    cost: num(b.cost),
    note: String(b.note || ''),
  });
  res.status(201).json(out(doc.toObject()));
}));
router.delete('/medicines/:id', wrap(async (req, res) => {
  await Medicine.findByIdAndDelete(checkId(req.params.id));
  res.status(204).end();
}));

// Machine harvesting
router.post('/machines', wrap(async (req, res) => {
  const b = req.body || {};
  const doc = await Machine.create({
    date: checkDate(b.date),
    machine: String(b.machine || ''),
    area: String(b.area || ''),
    kg: num(b.kg),
    hours: b.hours === '' || b.hours === null || b.hours === undefined ? null : num(b.hours),
    fuel: num(b.fuel),
    operator: num(b.operator),
    upkeep: num(b.upkeep),
  });
  res.status(201).json(out(doc.toObject()));
}));
router.delete('/machines/:id', wrap(async (req, res) => {
  await Machine.findByIdAndDelete(checkId(req.params.id));
  res.status(204).end();
}));

// Error handler for the routes above.
// eslint-disable-next-line no-unused-vars
router.use((err, req, res, next) => {
  if (err instanceof BadRequest) return res.status(400).json({ error: err.message });
  if (err.name === 'ValidationError' || err.name === 'CastError') return res.status(400).json({ error: err.message });
  if (err.code === 11000) return res.status(409).json({ error: 'That record already exists' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
});

export default router;
