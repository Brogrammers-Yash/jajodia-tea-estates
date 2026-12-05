// Optional example data so you can see the charts straight away.
//   npm run seed          adds example data (only if the database is empty)
//   npm run seed:reset    deletes everything, then adds example data
//   npm run wipe          deletes everything (use this before real records start)
import 'dotenv/config';
import mongoose from 'mongoose';
import { Settings, Worker, Pluck, WeekAccount, Medicine, Machine } from './models.js';

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const mondayOf = (s) => { const d = parse(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function wipe() {
  await Promise.all([Settings, Worker, Pluck, WeekAccount, Medicine, Machine].map((m) => m.deleteMany({})));
}

async function seed() {
  const today = iso(new Date());
  const thisMon = mondayOf(today);
  const R = rng(7);
  await Settings.create({ key: 'main', rate: 160, thr: 25, bonus: 2.5 });

  const people = [['Sunita Oraon', 27], ['Ramesh Munda', 24], ['Anita Tirkey', 34], ['Binod Kharia', 21], ['Mohan Lakra', 28]];
  const workers = [];
  for (const [name, base] of people) workers.push({ doc: await Worker.create({ name }), base });

  const plucks = [];
  const weeks = [];
  for (let b = 0; b <= 14; b++) {
    const mon = addDays(thisMon, -7 * b);
    const factor = 0.75 + 0.25 * (b / 14);
    for (const w of workers) {
      for (let d = 0; d < 7; d++) {
        const date = addDays(mon, d);
        if (d === 6 || date > today || R() < 0.07) continue;
        const kg = Math.max(8, Math.round((w.base * factor + (R() - 0.5) * 9) * 2) / 2);
        plucks.push({ worker: w.doc._id, date, kg });
      }
    }
    weeks.push({
      week: mon,
      rate: 20 + Math.round(R() * 6) / 2,
      extra: b % 3 === 1 ? 600 : b % 5 === 2 ? 450 : 0,
      other: b % 4 === 2 ? 250 : 0,
    });
  }
  await Pluck.insertMany(plucks);
  await WeekAccount.insertMany(weeks);

  const now = new Date();
  const at = (back, day) => iso(new Date(now.getFullYear(), now.getMonth() - back, day));
  await Medicine.insertMany([
    [3, 6, 'Imidacloprid 17.8 SL', 'Pesticide', '5 L', 2850], [3, 14, 'NPK 20:10:10', 'Fertiliser', '12 bags', 5400],
    [3, 22, 'First-aid kit refill', 'Worker first-aid', '1 kit', 650], [2, 5, 'Hexaconazole 5 EC', 'Fungicide', '8 L', 3200],
    [2, 13, 'Quinalphos 25 EC', 'Pesticide', '6 L', 2400], [2, 24, 'Glyphosate 41 SL', 'Weedicide', '10 L', 3900],
    [1, 4, 'NPK 20:10:10', 'Fertiliser', '10 bags', 4500], [1, 11, 'Copper oxychloride', 'Fungicide', '15 kg', 2700],
    [1, 19, 'Paracetamol and ORS', 'Worker first-aid', '1 box', 480], [1, 27, 'Imidacloprid 17.8 SL', 'Pesticide', '4 L', 2280],
    [0, 1, 'Zinc sulphate', 'Fertiliser', '20 kg', 1350],
  ].map(([back, day, name, type, qty, cost]) => ({ date: at(back, day), name, type, qty, cost })));

  await Machine.insertMany([
    [3, 8, 'Harvester 1', 'Block A', 620, 5.5, 900, 450, 0], [3, 19, 'Harvester 1', 'Block C', 540, 5, 820, 450, 350],
    [2, 7, 'Harvester 1', 'Block A', 710, 6, 1020, 450, 0], [2, 16, 'Harvester 2', 'Block B', 480, 4.5, 700, 400, 0],
    [2, 26, 'Harvester 1', 'Block C', 590, 5, 860, 450, 1200], [1, 6, 'Harvester 2', 'Block B', 520, 5, 760, 400, 0],
    [1, 15, 'Harvester 1', 'Block A', 450, 4, 640, 450, 0], [1, 25, 'Harvester 2', 'Block D', 380, 3.5, 540, 400, 300],
    [0, 1, 'Harvester 1', 'Block A', 260, 2.5, 380, 450, 0],
  ].map(([back, day, machine, area, kg, hours, fuel, operator, upkeep]) => ({ date: at(back, day), machine, area, kg, hours, fuel, operator, upkeep })));
}

const args = process.argv.slice(2);
await mongoose.connect(process.env.MONGODB_URI);
if (args.includes('--wipe')) {
  await wipe();
  console.log('All records deleted.');
} else {
  if (args.includes('--reset')) await wipe();
  if (await Worker.countDocuments()) {
    console.log('The database already has records, so nothing was added. Use "npm run seed:reset" to replace them with examples.');
  } else {
    await seed();
    console.log('Example data added.');
  }
}
await mongoose.disconnect();
