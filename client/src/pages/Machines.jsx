import { useMemo, useState } from 'react';
import { useStore } from '../store.jsx';
import { MTYPES, machCost, monthRange, monthly, blank } from '../lib/calc.js';
import { fmtDate, monthFull, todayISO } from '../lib/dates.js';
import { kgf, money, num, r2 } from '../lib/format.js';
import { ColumnChart, Donut } from '../components/Charts.jsx';
import RemoveButton from '../components/RemoveButton.jsx';

const EMPTY = { machine: '', area: '', kg: '', hours: '', fuel: '', operator: '', upkeep: '' };

export default function Machines() {
  const { model, actions, say } = useStore();
  const cur = todayISO().slice(0, 7);
  const [sel, setSel] = useState(cur);
  const [date, setDate] = useState(todayISO());
  const [form, setForm] = useState(EMPTY);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const months = useMemo(() => {
    const keys = new Set([cur]);
    if (sel !== 'all') keys.add(sel);
    model.machines.forEach((e) => { if (e.date) keys.add(e.date.slice(0, 7)); });
    return [...keys].sort().reverse();
  }, [model.machines, sel, cur]);

  const list = useMemo(() => model.machines
    .filter((e) => sel === 'all' || (e.date || '').slice(0, 7) === sel)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)), [model.machines, sel]);

  const stats = useMemo(() => {
    const ct = { fuel: 0, operator: 0, upkeep: 0 };
    let kg = 0;
    let hrs = 0;
    list.forEach((e) => {
      kg += num(e.kg) || 0; hrs += num(e.hours) || 0;
      ct.fuel += num(e.fuel) || 0; ct.operator += num(e.operator) || 0; ct.upkeep += num(e.upkeep) || 0;
    });
    const M = monthly(model);
    let hand = 0;
    let wages = 0;
    Object.keys(M).forEach((k) => { if (sel === 'all' || k === sel) { hand += M[k].kg; wages += M[k].wages; } });
    return { ct, kg: r2(kg), hrs: r2(hrs), cost: r2(ct.fuel + ct.operator + ct.upkeep), hand, wages };
  }, [list, model, sel]);

  const rg = useMemo(() => monthRange(model, 6), [model]);
  const names = useMemo(() => [...new Set(model.machines.map((e) => e.machine))].sort(), [model.machines]);
  const scope = sel === 'all' ? 'all time' : monthFull(sel);
  const { ct, kg, hrs, cost, hand, wages } = stats;

  async function submit(e) {
    e.preventDefault();
    const machine = form.machine.trim();
    const kgNum = num(form.kg);
    if (!date) return say('Pick a date');
    if (!machine) return say('Enter the machine name');
    if (kgNum === null) return say('Enter the kg of leaf cut');
    const ok = await actions.addMachine({
      date, machine, area: form.area.trim(), kg: kgNum, hours: form.hours === '' ? null : num(form.hours),
      fuel: num(form.fuel) || 0, operator: num(form.operator) || 0, upkeep: num(form.upkeep) || 0,
    });
    if (ok) {
      if (sel !== 'all') setSel(date.slice(0, 7));
      setForm((f) => ({ ...EMPTY, machine: f.machine }));
    }
    return undefined;
  }

  return (
    <section className="view">
      <div className="toolbar">
        <div>
          <h2>Machine harvesting</h2>
          <p className="lead">Record days when leaves were cut by machine. The kg count towards leaf income and the costs go into expenditure.</p>
        </div>
        <div className="field" style={{ minWidth: '12rem' }}>
          <label htmlFor="macMonth">Show</label>
          <select id="macMonth" value={sel} onChange={(e) => setSel(e.target.value)}>
            <option value="all">All time</option>
            {months.map((k) => <option key={k} value={k}>{monthFull(k)}</option>)}
          </select>
        </div>
      </div>

      <form className="form" autoComplete="off" onSubmit={submit}>
        <div className="fields">
          <div className="field"><label htmlFor="gDate">Date</label><input id="gDate" type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <div className="field"><label htmlFor="gMachine">Machine</label><input id="gMachine" type="text" list="macNames" placeholder="e.g. Harvester 1" value={form.machine} onChange={set('machine')} /></div>
          <div className="field"><label htmlFor="gArea">Section (optional)</label><input id="gArea" type="text" placeholder="e.g. Block A" value={form.area} onChange={set('area')} /></div>
          <div className="field"><label htmlFor="gKg">Leaf cut (kg)</label><input id="gKg" type="number" min="0" step="any" inputMode="decimal" placeholder="0" value={form.kg} onChange={set('kg')} /></div>
          <div className="field"><label htmlFor="gHours">Hours run</label><input id="gHours" type="number" min="0" step="any" inputMode="decimal" placeholder="0" value={form.hours} onChange={set('hours')} /></div>
          <div className="field"><label htmlFor="gFuel">Fuel (&#8377;)</label><input id="gFuel" type="number" min="0" step="any" inputMode="decimal" placeholder="0" value={form.fuel} onChange={set('fuel')} /></div>
          <div className="field"><label htmlFor="gOperator">Operator (&#8377;)</label><input id="gOperator" type="number" min="0" step="any" inputMode="decimal" placeholder="0" value={form.operator} onChange={set('operator')} /></div>
          <div className="field"><label htmlFor="gUpkeep">Maintenance or rental (&#8377;)</label><input id="gUpkeep" type="number" min="0" step="any" inputMode="decimal" placeholder="0" value={form.upkeep} onChange={set('upkeep')} /></div>
        </div>
        <datalist id="macNames">{names.map((n) => <option key={n} value={n} />)}</datalist>
        <div className="actions"><button className="btn primary" type="submit">Add machine entry</button></div>
      </form>

      <section className="tiles">
        <div className="tile"><div className="k">Leaf cut &middot; {scope}</div><div className="v money">{kgf(kg)} kg</div></div>
        <div className="tile"><div className="k">Machine costs</div><div className="v money">{money(cost)}</div></div>
        <div className="tile"><div className="k">Machine cost per kg</div><div className="v money">{kg > 0 ? money(r2(cost / kg)) : '-'}</div></div>
        <div className="tile"><div className="k">Hand wages per kg</div><div className="v money">{hand > 0 ? money(r2(wages / hand)) : '-'}</div></div>
        <div className="tile"><div className="k">Share of all leaf</div><div className="v money">{hand + kg > 0 ? `${Math.round((kg / (hand + kg)) * 100)}%` : '-'}</div></div>
      </section>

      <div className="charts">
        <section className="card">
          <h3>Leaf by method each month</h3>
          <p className="sub">Kg plucked by hand and cut by machine</p>
          <ColumnChart
            keys={rg.keys} stacked unit="kg"
            legend={[{ name: 'Hand-plucked', color: '#257de0' }, { name: 'Machine-cut', color: '#f47230' }]}
            series={[
              { name: 'Hand-plucked', color: '#257de0', values: rg.keys.map((k) => (rg.M[k] || blank()).kg) },
              { name: 'Machine-cut', color: '#f47230', values: rg.keys.map((k) => (rg.M[k] || blank()).machKg) },
            ]}
            aria={`Kg of leaf plucked by hand and cut by machine for each of the last ${rg.keys.length} months`}
          />
        </section>
        <section className="card">
          <h3>Machine costs by type</h3>
          <p className="sub">{scope.charAt(0).toUpperCase() + scope.slice(1)}, in rupees</p>
          <Donut items={MTYPES.map((t) => ({ label: t.name, value: r2(ct[t.k]), color: t.color }))} centerKey="machine costs" />
        </section>
      </div>

      <div className="table-wrap cards">
        <table className="med mac">
          <thead>
            <tr><th className="l">Machine</th><th className="l">Date</th><th>Leaf cut</th><th>Hours</th><th>Fuel</th><th>Operator</th><th>Maintenance</th><th>Total cost</th><th>Per kg</th><th /></tr>
          </thead>
          <tbody>
            {list.length ? list.map((e) => {
              const c = machCost(e);
              const k = num(e.kg) || 0;
              return (
                <tr key={e.id}>
                  <td className="l mname">{e.machine}{e.area ? <small>{e.area}</small> : null}</td>
                  <td className="l" data-label="Date">{fmtDate(e.date)}</td>
                  <td className="r" data-label="Leaf cut">{kgf(k)} kg</td>
                  <td className="r" data-label="Hours">{num(e.hours) === null ? '-' : kgf(num(e.hours))}</td>
                  <td className="r" data-label="Fuel">{money(num(e.fuel) || 0)}</td>
                  <td className="r" data-label="Operator">{money(num(e.operator) || 0)}</td>
                  <td className="r" data-label="Maintenance">{money(num(e.upkeep) || 0)}</td>
                  <td className="r" data-label="Total cost">{money(r2(c))}</td>
                  <td className="r" data-label="Per kg">{k > 0 ? money(r2(c / k)) : '-'}</td>
                  <td className="act"><RemoveButton onConfirm={() => actions.deleteMachine(e.id)} /></td>
                </tr>
              );
            }) : (
              <tr><td className="l" colSpan={10} style={{ textAlign: 'center', color: 'var(--muted)', whiteSpace: 'normal' }}>No machine entries for {scope}. Add the first one above.</td></tr>
            )}
          </tbody>
          {list.length > 0 && (
            <tfoot>
              <tr>
                <td className="l" colSpan={2}>Total</td><td>{kgf(kg)} kg</td><td>{kgf(hrs)}</td><td>{money(r2(ct.fuel))}</td>
                <td>{money(r2(ct.operator))}</td><td>{money(r2(ct.upkeep))}</td><td>{money(cost)}</td><td>{kg > 0 ? money(r2(cost / kg)) : '-'}</td><td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </section>
  );
}
