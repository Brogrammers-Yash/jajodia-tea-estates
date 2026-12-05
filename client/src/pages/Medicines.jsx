import { useMemo, useState } from 'react';
import { useStore } from '../store.jsx';
import { TCOL, TYPES, blank, monthRange } from '../lib/calc.js';
import { fmtDate, monthFull, todayISO } from '../lib/dates.js';
import { money, num, r2, tipFmt } from '../lib/format.js';
import { ColumnChart, Donut } from '../components/Charts.jsx';
import RemoveButton from '../components/RemoveButton.jsx';

const typeOf = (t) => (TYPES.indexOf(t) < 0 ? 'Other' : t);

export default function Medicines() {
  const { model, actions, say } = useStore();
  const cur = todayISO().slice(0, 7);
  const [sel, setSel] = useState(cur);
  const [date, setDate] = useState(todayISO());
  const [type, setType] = useState('Pesticide');
  const [form, setForm] = useState({ name: '', qty: '', cost: '', note: '' });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const months = useMemo(() => {
    const keys = new Set([cur]);
    if (sel !== 'all') keys.add(sel);
    model.meds.forEach((m) => { if (m.date) keys.add(m.date.slice(0, 7)); });
    return [...keys].sort().reverse();
  }, [model.meds, sel, cur]);

  const list = useMemo(() => model.meds
    .filter((m) => sel === 'all' || (m.date || '').slice(0, 7) === sel)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)), [model.meds, sel]);

  const { total, byType, topT, topV } = useMemo(() => {
    const by = {};
    let t = 0;
    list.forEach((m) => { const c = num(m.cost) || 0; t += c; by[typeOf(m.type)] = (by[typeOf(m.type)] || 0) + c; });
    let tt = '';
    let tv = 0;
    Object.keys(by).forEach((k) => { if (by[k] > tv) { tv = by[k]; tt = k; } });
    return { total: r2(t), byType: by, topT: tt, topV: tv };
  }, [list]);

  const rg = useMemo(() => monthRange(model, 6), [model]);
  const names = useMemo(() => [...new Set(model.meds.map((m) => m.name))].sort(), [model.meds]);
  const scope = sel === 'all' ? 'all time' : monthFull(sel);

  async function submit(e) {
    e.preventDefault();
    const name = form.name.trim();
    const cost = num(form.cost);
    if (!date) return say('Pick a date');
    if (!name) return say('Enter the medicine name');
    if (cost === null) return say('Enter the cost');
    const ok = await actions.addMedicine({ date, name, type, qty: form.qty.trim(), cost, note: form.note.trim() });
    if (ok) {
      if (sel !== 'all') setSel(date.slice(0, 7));
      setForm({ name: '', qty: '', cost: '', note: '' });
    }
    return undefined;
  }

  return (
    <section className="view">
      <div className="toolbar">
        <div>
          <h2>Medicines and plant protection</h2>
          <p className="lead">Record what was bought, the type and the cost. Totals feed the weekly accounts and the reports.</p>
        </div>
        <div className="field" style={{ minWidth: '12rem' }}>
          <label htmlFor="medMonth">Show</label>
          <select id="medMonth" value={sel} onChange={(e) => setSel(e.target.value)}>
            <option value="all">All time</option>
            {months.map((k) => <option key={k} value={k}>{monthFull(k)}</option>)}
          </select>
        </div>
      </div>

      <form className="form" autoComplete="off" onSubmit={submit}>
        <div className="fields">
          <div className="field"><label htmlFor="fDate">Date</label><input id="fDate" type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <div className="field wide"><label htmlFor="fName">Medicine name</label><input id="fName" type="text" list="medNames" placeholder="e.g. Imidacloprid 17.8 SL" value={form.name} onChange={set('name')} /></div>
          <div className="field"><label htmlFor="fType">Type</label>
            <select id="fType" value={type} onChange={(e) => setType(e.target.value)}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
          <div className="field"><label htmlFor="fQty">Quantity</label><input id="fQty" type="text" placeholder="e.g. 5 L" value={form.qty} onChange={set('qty')} /></div>
          <div className="field"><label htmlFor="fCost">Cost (&#8377;)</label><input id="fCost" type="number" min="0" step="any" inputMode="decimal" placeholder="0" value={form.cost} onChange={set('cost')} /></div>
          <div className="field wide"><label htmlFor="fNote">Note (optional)</label><input id="fNote" type="text" placeholder="Section or purpose" value={form.note} onChange={set('note')} /></div>
        </div>
        <datalist id="medNames">{names.map((n) => <option key={n} value={n} />)}</datalist>
        <div className="actions"><button className="btn primary" type="submit">Add medicine</button></div>
      </form>

      <section className="tiles">
        <div className="tile"><div className="k">Spent &middot; {scope}</div><div className="v money">{money(total)}</div></div>
        <div className="tile"><div className="k">Entries</div><div className="v">{list.length}</div></div>
        <div className="tile"><div className="k">Biggest type</div><div className="v sm">{topT ? `${topT} · ${tipFmt(topV)}` : '-'}</div></div>
      </section>

      <div className="charts">
        <section className="card">
          <h3>Spend by medicine type</h3>
          <p className="sub">{scope.charAt(0).toUpperCase() + scope.slice(1)}, in rupees</p>
          <Donut items={TYPES.map((t, i) => ({ label: t, value: r2(byType[t] || 0), color: TCOL[i] }))} centerKey="spent" />
        </section>
        <section className="card">
          <h3>Monthly medicine spend</h3>
          <p className="sub">Amount spent each month, in rupees</p>
          <ColumnChart
            keys={rg.keys}
            series={[{ name: 'Medicines', color: '#f47230', values: rg.keys.map((k) => (rg.M[k] || blank()).med) }]}
            aria={`Medicine spend for each of the last ${rg.keys.length} months`}
          />
        </section>
      </div>

      <div className="table-wrap cards">
        <table className="med">
          <thead>
            <tr><th className="l">Medicine</th><th className="l">Date</th><th className="l">Type</th><th className="l">Quantity</th><th>Cost</th><th /></tr>
          </thead>
          <tbody>
            {list.length ? list.map((m) => {
              const ti = TYPES.indexOf(typeOf(m.type));
              return (
                <tr key={m.id}>
                  <td className="l mname">{m.name}{m.note ? <small>{m.note}</small> : null}</td>
                  <td className="l" data-label="Date">{fmtDate(m.date)}</td>
                  <td className="l" data-label="Type"><span className="chip" style={{ '--c': TCOL[ti] }}>{TYPES[ti]}</span></td>
                  <td className="l" data-label="Quantity">{m.qty || '-'}</td>
                  <td className="r" data-label="Cost">{money(num(m.cost) || 0)}</td>
                  <td className="act"><RemoveButton onConfirm={() => actions.deleteMedicine(m.id)} /></td>
                </tr>
              );
            }) : (
              <tr><td className="l" colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)', whiteSpace: 'normal' }}>No medicines recorded for {scope}. Add the first one above.</td></tr>
            )}
          </tbody>
          {list.length > 0 && <tfoot><tr><td className="l" colSpan={4}>Total</td><td>{money(total)}</td><td /></tr></tfoot>}
        </table>
      </div>
    </section>
  );
}
