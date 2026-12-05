import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store.jsx';
import { calcWorker, EMPTY_WEEK, weekStats } from '../lib/calc.js';
import { DAYS, MONTHS, addDays, mondayOf, parseISO, todayISO, weekLabel } from '../lib/dates.js';
import { kgf, money, r2 } from '../lib/format.js';
import RemoveButton from '../components/RemoveButton.jsx';

export default function Register() {
  const { raw, model, week, setWeek, actions, say } = useStore();
  const [focusId, setFocusId] = useState(null);
  const s = model.settings;
  const today = todayISO();

  const rows = useMemo(() => model.workers.map((w) => {
    const vals = (model.weeks[week] && model.weeks[week][w.id]) || EMPTY_WEEK;
    return { w, vals, c: calcWorker(model, vals) };
  }), [model, week]);

  const totals = useMemo(() => {
    const T = { kg: 0, days: 0, base: 0, bonus: 0, total: 0, bonusKg: 0 };
    const D = [0, 0, 0, 0, 0, 0, 0];
    let top = { kg: 0, name: '' };
    rows.forEach(({ w, c }) => {
      T.kg += c.kg; T.days += c.days; T.base += c.base; T.bonus += c.bonus; T.total += c.total; T.bonusKg += c.bonusKg;
      c.per.forEach((v, i) => { if (v !== null) D[i] += v; });
      if (c.kg > top.kg) top = { kg: c.kg, name: w.name || 'Unnamed' };
    });
    T.bonus = r2(T.bonus); T.total = r2(T.total);
    return { T, D, top };
  }, [rows]);
  const { T, D, top } = totals;

  useEffect(() => {
    if (!focusId) return;
    const el = document.querySelector(`tr[data-id="${focusId}"] input.nm`);
    if (el) el.focus();
    setFocusId(null);
  }, [focusId]);

  async function addWorker() {
    const id = await actions.addWorker();
    if (id) setFocusId(id);
  }

  function onKeyDown(e) {
    if (e.key !== 'Enter' || !e.target.classList.contains('kg')) return;
    e.preventDefault();
    const next = e.target.closest('tr').nextElementSibling;
    const input = next && next.querySelector(`input.kg[data-d="${e.target.dataset.d}"]`);
    if (input) input.focus();
  }

  function copySummary() {
    const st = weekStats(model, week);
    const lines = [`Jajodia Tea Estates, week ${weekLabel(week)}`];
    rows.forEach(({ w, c }) => lines.push(`${w.name || 'Unnamed'}: ${kgf(c.kg)} kg, ${c.days} days, ${money(c.total)}`));
    lines.push(`Total wages payable: ${money(T.total)}`);
    lines.push(`Leaf income: ${money(st.income)} (${kgf(r2(st.kg + st.machKg))} kg at ₹${st.rate}, of which ${kgf(st.machKg)} kg by machine)`);
    lines.push(`Machine costs: ${money(st.mach)}, medicines: ${money(st.med)}, extra labour: ${money(st.extra)}, other: ${money(st.other)}`);
    lines.push(`${st.net < 0 ? 'Net loss' : 'Net profit'}: ${money(st.net)}`);
    navigator.clipboard.writeText(lines.join('\n')).then(() => say('Summary copied'), () => say('Copy is blocked in this browser'));
  }

  return (
    <section className="view roomy">
      <div className="toolbar">
        <div className="weekbar">
          <div className="label"><b>{weekLabel(week)}</b><span>Monday to Sunday</span></div>
          <button className="btn" type="button" aria-label="Previous week" onClick={() => setWeek(addDays(week, -7))}>&larr;</button>
          <input className="input" type="date" aria-label="Pick any date in the week" style={{ width: 'auto' }} value={week}
            onChange={(e) => e.target.value && setWeek(mondayOf(e.target.value))} />
          <button className="btn" type="button" aria-label="Next week" onClick={() => setWeek(addDays(week, 7))}>&rarr;</button>
        </div>
        <div className="actions">
          <button className="btn" type="button" onClick={copySummary}>Copy week summary</button>
        </div>
      </div>

      <section className="total" aria-live="polite">
        <div>
          <div className="k">Total wages payable this week</div>
          <div className="v">{money(T.total)}</div>
        </div>
        <div className="split">Day wages {money(T.base)} + bonus {money(T.bonus)}</div>
      </section>

      <section className="tiles">
        <div className="tile"><div className="k">Labourers</div><div className="v">{rows.length}</div></div>
        <div className="tile"><div className="k">Days worked</div><div className="v">{T.days}</div></div>
        <div className="tile"><div className="k">Hand-plucked</div><div className="v">{kgf(T.kg)} kg</div></div>
        <div className="tile"><div className="k">Bonus kg</div><div className="v">{kgf(T.bonusKg)} kg</div></div>
        <div className="tile"><div className="k">Top plucker</div><div className="v sm">{top.kg > 0 ? `${top.name} · ${kgf(top.kg)} kg` : '-'}</div></div>
      </section>

      <section className="panel">
        <h2>Wage rules</h2>
        <div className="fields">
          <div className="field"><label htmlFor="sRate">Daily wage (&#8377;)</label>
            <input id="sRate" type="number" min="0" step="any" inputMode="decimal" value={raw.settings.rate} onChange={(e) => actions.setSetting('rate', e.target.value)} /></div>
          <div className="field"><label htmlFor="sThr">Bonus starts above (kg/day)</label>
            <input id="sThr" type="number" min="0" step="any" inputMode="decimal" value={raw.settings.thr} onChange={(e) => actions.setSetting('thr', e.target.value)} /></div>
          <div className="field"><label htmlFor="sBonus">Bonus per extra kg (&#8377;)</label>
            <input id="sBonus" type="number" min="0" step="any" inputMode="decimal" value={raw.settings.bonus} onChange={(e) => actions.setSetting('bonus', e.target.value)} /></div>
        </div>
        <p>&#8377;{s.rate} for every day present, plus &#8377;{s.bonus} for each kg picked above {s.thr} kg on that day.</p>
      </section>

      <section style={{ display: 'grid', gap: '0.75rem' }}>
        <div className="toolbar">
          <h2>Plucking register (kg per day)</h2>
          <button className="btn primary" type="button" onClick={addWorker}>Add labourer</button>
        </div>
        <div className="table-wrap cards">
          <table className="reg">
            <thead>
              <tr>
                <th className="name">Labourer</th>
                {DAYS.map((d, i) => {
                  const date = addDays(week, i);
                  const dt = parseISO(date);
                  return (
                    <th key={d} className={date === today ? 'today' : undefined}>
                      <span className="dn">{d}</span>{dt.getDate()} {MONTHS[dt.getMonth()]}
                    </th>
                  );
                })}
                <th>Total kg</th><th>Days</th><th>Day wages</th><th>Bonus</th><th>Payable</th><th />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ w, vals, c }) => (
                <tr key={w.id} data-id={w.id}>
                  <td className="name">
                    <input className="nm" type="text" value={w.name} placeholder="Labourer name" aria-label="Labourer name" autoComplete="off"
                      onChange={(e) => actions.renameWorker(w.id, e.target.value)} />
                  </td>
                  {vals.map((v, i) => {
                    const date = addDays(week, i);
                    return (
                      <td key={date} className={date === today ? 'today' : undefined} data-label={`${DAYS[i]} ${parseISO(date).getDate()}`}>
                        <input className={`kg${c.per[i] !== null && c.per[i] > s.thr ? ' over' : ''}`} type="number" inputMode="decimal" min="0" step="any"
                          data-d={i} value={v} aria-label={`${w.name || 'Labourer'} ${DAYS[i]} kg`}
                          onFocus={(e) => e.target.select()} onKeyDown={onKeyDown}
                          onChange={(e) => actions.setCell(w.id, date, e.target.value)} />
                      </td>
                    );
                  })}
                  <td className="num" data-f="kg" data-label="Total kg">{kgf(c.kg)}</td>
                  <td className="num" data-f="days" data-label="Days">{c.days}</td>
                  <td className="num" data-f="base" data-label="Day wages">{money(c.base)}</td>
                  <td className="num bonus" data-f="bonus" data-label="Bonus">{money(c.bonus)}</td>
                  <td className="num pay" data-f="total" data-label="Payable">{money(c.total)}</td>
                  <td className="act"><RemoveButton label="Remove labourer" onConfirm={() => actions.deleteWorker(w.id)} /></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td className="name">Week total</td>
                {D.map((v, i) => <td key={i}>{kgf(v)}</td>)}
                <td className="num">{kgf(T.kg)}</td>
                <td className="num">{T.days}</td>
                <td className="num">{money(T.base)}</td>
                <td className="num bonus">{money(T.bonus)}</td>
                <td className="num pay">{money(T.total)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="note">Leave a day empty when the labourer is absent. Enter 0 if present but nothing was plucked. Shaded days earned a bonus. Press Enter to jump to the same day for the next labourer.</p>
      </section>

      <p className="note">The factory rate, extra costs and profit for each week are under <a href="#reports">Reports</a>. Leaf cut by machine is recorded under <a href="#machines">Machines</a>.</p>
    </section>
  );
}
