import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api.js';
import { buildModel } from './lib/calc.js';
import { mondayOf, todayISO } from './lib/dates.js';
import { num } from './lib/format.js';

const StoreContext = createContext(null);
export const useStore = () => useContext(StoreContext);

const pluckKey = (worker, date) => `${worker}|${date}`;

// Turns the server response into the shape kept in React state.
// Numbers typed by the user are kept as strings so that "25." can be typed on the way to "25.5".
function fromServer(d) {
  const plucks = {};
  d.plucks.forEach((p) => { plucks[pluckKey(p.worker, p.date)] = String(p.kg); });
  const weekAccounts = {};
  d.weekAccounts.forEach((w) => {
    weekAccounts[w.week] = { rate: w.rate ? String(w.rate) : '', extra: w.extra ? String(w.extra) : '', other: w.other ? String(w.other) : '' };
  });
  const text = (v) => (v === null || v === undefined ? '' : String(v));
  return {
    settings: { rate: String(d.settings.rate), thr: String(d.settings.thr), bonus: String(d.settings.bonus) },
    workers: d.workers,
    plucks,
    weekAccounts,
    meds: d.medicines.map((m) => ({ ...m, cost: text(m.cost) })),
    machines: d.machines.map((m) => ({
      ...m, kg: text(m.kg), hours: text(m.hours), fuel: text(m.fuel), operator: text(m.operator), upkeep: text(m.upkeep),
    })),
  };
}

export function StoreProvider({ children }) {
  const [raw, setRaw] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [toast, setToast] = useState('');
  const [week, setWeek] = useState(() => mondayOf(todayISO()));
  const rawRef = useRef(null);
  rawRef.current = raw;
  const timers = useRef({});
  const toastTimer = useRef(null);

  const say = useCallback((msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2200);
  }, []);

  const load = useCallback(() => {
    setLoadError('');
    api.getData().then((d) => setRaw(fromServer(d))).catch((e) => setLoadError(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  const model = useMemo(() => (raw ? buildModel(raw) : null), [raw]);

  // Saves a moment after the last keystroke, always sending the newest value.
  const later = useCallback((key, fn, ms = 500) => {
    clearTimeout(timers.current[key]);
    timers.current[key] = setTimeout(async () => {
      try {
        await fn();
        say('Saved');
      } catch (e) {
        say(`Could not save: ${e.message}`);
      }
    }, ms);
  }, [say]);

  const attempt = useCallback(async (fn) => {
    try {
      return await fn();
    } catch (e) {
      say(e.message);
      return null;
    }
  }, [say]);

  const actions = useMemo(() => ({
    setSetting(key, value) {
      setRaw((r) => ({ ...r, settings: { ...r.settings, [key]: value } }));
      later('settings', () => {
        const s = rawRef.current.settings;
        return api.putSettings({ rate: num(s.rate) || 0, thr: num(s.thr) || 0, bonus: num(s.bonus) || 0 });
      });
    },

    setCell(worker, date, value) {
      const key = pluckKey(worker, date);
      setRaw((r) => {
        const plucks = { ...r.plucks };
        if (value === '') delete plucks[key]; else plucks[key] = value;
        return { ...r, plucks };
      });
      later(`p:${key}`, () => {
        const v = rawRef.current.plucks[key];
        return api.putPluck(worker, date, v === undefined ? null : num(v));
      }, 450);
    },

    async addWorker() {
      const w = await attempt(() => api.createWorker(''));
      if (!w) return null;
      setRaw((r) => ({ ...r, workers: [...r.workers, { id: w.id, name: w.name }] }));
      return w.id;
    },
    renameWorker(id, name) {
      setRaw((r) => ({ ...r, workers: r.workers.map((w) => (w.id === id ? { ...w, name } : w)) }));
      later(`w:${id}`, () => {
        const w = rawRef.current.workers.find((x) => x.id === id);
        return api.renameWorker(id, w ? w.name : name);
      });
    },
    async deleteWorker(id) {
      const done = await attempt(async () => { await api.deleteWorker(id); return true; });
      if (!done) return;
      setRaw((r) => {
        const plucks = {};
        Object.keys(r.plucks).forEach((k) => { if (!k.startsWith(`${id}|`)) plucks[k] = r.plucks[k]; });
        return { ...r, workers: r.workers.filter((w) => w.id !== id), plucks };
      });
    },

    setWeekField(weekKey, field, value) {
      setRaw((r) => ({
        ...r,
        weekAccounts: { ...r.weekAccounts, [weekKey]: { rate: '', extra: '', other: '', ...r.weekAccounts[weekKey], [field]: value } },
      }));
      later(`wk:${weekKey}`, () => {
        const w = rawRef.current.weekAccounts[weekKey] || {};
        return api.putWeek(weekKey, { rate: num(w.rate) || 0, extra: num(w.extra) || 0, other: num(w.other) || 0 });
      });
    },

    async addMedicine(entry) {
      const saved = await attempt(() => api.createMedicine(entry));
      if (!saved) return false;
      setRaw((r) => ({ ...r, meds: [...r.meds, { ...saved, cost: String(saved.cost) }] }));
      say('Medicine added');
      return true;
    },
    async deleteMedicine(id) {
      const done = await attempt(async () => { await api.deleteMedicine(id); return true; });
      if (done) setRaw((r) => ({ ...r, meds: r.meds.filter((m) => m.id !== id) }));
    },

    async addMachine(entry) {
      const saved = await attempt(() => api.createMachine(entry));
      if (!saved) return false;
      const text = (v) => (v === null || v === undefined ? '' : String(v));
      setRaw((r) => ({
        ...r,
        machines: [...r.machines, { ...saved, kg: text(saved.kg), hours: text(saved.hours), fuel: text(saved.fuel), operator: text(saved.operator), upkeep: text(saved.upkeep) }],
      }));
      say('Machine entry added');
      return true;
    },
    async deleteMachine(id) {
      const done = await attempt(async () => { await api.deleteMachine(id); return true; });
      if (done) setRaw((r) => ({ ...r, machines: r.machines.filter((m) => m.id !== id) }));
    },
  }), [later, attempt, say]);

  const value = { raw, model, week, setWeek, actions, say, toast, loadError, reload: load };
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
