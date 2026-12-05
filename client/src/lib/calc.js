// All wage and accounts maths lives here, with no React in it.
//
// "model" is the data shaped for calculation:
//   settings  { rate, thr, bonus }                 numbers
//   workers   [{ id, name }]
//   weeks     { 'YYYY-MM-DD' (Monday): { workerId: [7 values, Monday to Sunday, '' = absent] } }
//   wk        { 'YYYY-MM-DD' (Monday): { rate, extra, other } }
//   meds      [{ id, date, name, type, qty, cost, note }]
//   machines  [{ id, date, machine, area, kg, hours, fuel, operator, upkeep }]
import { addDays, addMonths, dayIndex, mondayOf, todayISO } from './dates.js';
import { num, r2 } from './format.js';

export const TYPES = ['Pesticide', 'Fungicide', 'Weedicide', 'Fertiliser', 'Worker first-aid', 'Other'];
export const TCOL = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17'];
export const CATS = [
  { k: 'wages', name: 'Labourer wages', color: '#257de0' },
  { k: 'med', name: 'Medicines', color: '#f47230' },
  { k: 'extra', name: 'Extra labour', color: '#00b894' },
  { k: 'other', name: 'Other costs', color: '#f2a600' },
  { k: 'mach', name: 'Machine costs', color: '#ee7fac' },
];
export const MTYPES = [
  { k: 'fuel', name: 'Fuel', color: '#257de0' },
  { k: 'operator', name: 'Operator', color: '#f47230' },
  { k: 'upkeep', name: 'Maintenance or rental', color: '#00b894' },
];
export const GOOD = '#008a17';
export const BAD = '#dc3c3d';
export const EMPTY_WEEK = ['', '', '', '', '', '', ''];

// Builds the calculation model from what the server sends.
// raw.plucks is a map of "workerId|date" to the kg typed for that day.
export function buildModel(raw) {
  const weeks = {};
  Object.keys(raw.plucks).forEach((key) => {
    const [worker, date] = key.split('|');
    const mon = mondayOf(date);
    const byWorker = weeks[mon] || (weeks[mon] = {});
    const days = byWorker[worker] || (byWorker[worker] = EMPTY_WEEK.slice());
    days[dayIndex(date)] = raw.plucks[key];
  });
  return {
    settings: { rate: num(raw.settings.rate) || 0, thr: num(raw.settings.thr) || 0, bonus: num(raw.settings.bonus) || 0 },
    workers: raw.workers,
    weeks,
    wk: raw.weekAccounts,
    meds: raw.meds,
    machines: raw.machines,
  };
}

// Wages for one labourer for one week.
export function calcWorker(model, vals) {
  const s = model.settings;
  let days = 0;
  let kg = 0;
  let bonusKg = 0;
  let bonus = 0;
  const per = [];
  vals.forEach((v, i) => {
    const n = num(v);
    per[i] = n;
    if (n === null) return;
    days += 1;
    kg += n;
    const extra = Math.max(0, n - s.thr);
    bonusKg += extra;
    bonus += r2(extra * s.bonus);
  });
  const base = days * s.rate;
  return { days, kg, bonusKg, base, bonus: r2(bonus), total: r2(base + bonus), per };
}

export const machCost = (e) => (num(e.fuel) || 0) + (num(e.operator) || 0) + (num(e.upkeep) || 0);
const weekRate = (model, mon) => {
  const w = model.wk[mon];
  return w ? num(w.rate) || 0 : 0;
};

// Everything for one week (Monday date).
export function weekStats(model, mon) {
  const s = model.settings;
  const W = model.weeks[mon] || {};
  const wk = model.wk[mon] || {};
  const rate = num(wk.rate) || 0;
  const extra = num(wk.extra) || 0;
  const other = num(wk.other) || 0;
  const dayKg = [0, 0, 0, 0, 0, 0, 0];
  const dayWage = [0, 0, 0, 0, 0, 0, 0];
  let kg = 0;
  let wages = 0;
  Object.keys(W).forEach((id) => {
    (W[id] || []).forEach((v, i) => {
      const n = num(v);
      if (n === null) return;
      const w = s.rate + r2(Math.max(0, n - s.thr) * s.bonus);
      kg += n; wages += w; dayKg[i] += n; dayWage[i] += w;
    });
  });
  const from = mon;
  const to = addDays(mon, 6);
  let med = 0;
  let machKg = 0;
  let mach = 0;
  model.meds.forEach((m) => { if (m.date >= from && m.date <= to) med += num(m.cost) || 0; });
  model.machines.forEach((e) => {
    if (e.date >= from && e.date <= to) { machKg += num(e.kg) || 0; mach += machCost(e); }
  });
  kg = r2(kg); wages = r2(wages); med = r2(med); machKg = r2(machKg); mach = r2(mach);
  const income = r2((kg + machKg) * rate);
  return { rate, kg, machKg, mach, wages, med, extra, other, income, dayKg, dayWage, net: r2(income - wages - mach - med - extra - other) };
}

export const blank = () => ({
  kg: 0, machKg: 0, income: 0, wages: 0, mach: 0, med: 0, extra: 0, other: 0, spend: 0, profit: 0,
  types: {}, mtypes: { fuel: 0, operator: 0, upkeep: 0 },
});

// Totals for every calendar month. Weekly costs are spread evenly over the seven days.
export function monthly(model) {
  const M = {};
  const slot = (k) => M[k] || (M[k] = blank());
  const mons = {};
  Object.keys(model.weeks).forEach((k) => { mons[k] = 1; });
  Object.keys(model.wk).forEach((k) => { mons[k] = 1; });
  Object.keys(mons).forEach((mon) => {
    const st = weekStats(model, mon);
    for (let i = 0; i < 7; i++) {
      const m = slot(addDays(mon, i).slice(0, 7));
      m.kg += st.dayKg[i]; m.wages += st.dayWage[i]; m.income += st.dayKg[i] * st.rate;
      m.extra += st.extra / 7; m.other += st.other / 7;
    }
  });
  model.meds.forEach((e) => {
    const c = num(e.cost);
    if (c === null || !e.date) return;
    const m = slot(e.date.slice(0, 7));
    const t = TYPES.indexOf(e.type) < 0 ? 'Other' : e.type;
    m.med += c; m.types[t] = (m.types[t] || 0) + c;
  });
  model.machines.forEach((e) => {
    if (!e.date) return;
    const m = slot(e.date.slice(0, 7));
    const kg = num(e.kg) || 0;
    m.machKg += kg; m.income += kg * weekRate(model, mondayOf(e.date)); m.mach += machCost(e);
    m.mtypes.fuel += num(e.fuel) || 0; m.mtypes.operator += num(e.operator) || 0; m.mtypes.upkeep += num(e.upkeep) || 0;
  });
  Object.keys(M).forEach((k) => {
    const m = M[k];
    ['kg', 'machKg', 'income', 'wages', 'mach', 'med', 'extra', 'other'].forEach((f) => { m[f] = r2(m[f]); });
    ['fuel', 'operator', 'upkeep'].forEach((f) => { m.mtypes[f] = r2(m.mtypes[f]); });
    m.spend = r2(m.wages + m.mach + m.med + m.extra + m.other);
    m.profit = r2(m.income - m.spend);
  });
  return M;
}

const hasData = (m) => m && (m.kg > 0 || m.machKg > 0 || m.income > 0 || m.spend > 0);

// The last n months, starting no earlier than the first month that has data.
export function monthRange(model, n) {
  const M = monthly(model);
  const keys = Object.keys(M).filter((k) => hasData(M[k])).sort();
  const cur = todayISO().slice(0, 7);
  const end = keys.length && keys[keys.length - 1] > cur ? keys[keys.length - 1] : cur;
  let start = addMonths(end, -(n - 1));
  if (keys.length && keys[0] > start) start = keys[0];
  if (start > end) start = end;
  const out = [];
  for (let k = start; k <= end; k = addMonths(k, 1)) out.push(k);
  return { keys: out, M };
}
