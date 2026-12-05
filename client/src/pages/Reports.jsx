import { useMemo, useState } from 'react';
import { useStore } from '../store.jsx';
import { BAD, CATS, GOOD, blank, monthRange, weekStats } from '../lib/calc.js';
import { addDays, mondayOf, monthFull, monthLabel, weekLabel } from '../lib/dates.js';
import { kgf, money, r2 } from '../lib/format.js';
import { ColumnChart, Donut } from '../components/Charts.jsx';

function Row({ label, hint, value, net }) {
  return (
    <div className={`row${net ? ' net' : ''}`}>
      <dt>{label}{hint ? <small>{hint}</small> : null}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Weekly() {
  const { raw, model, week, setWeek, actions } = useStore();
  const st = weekStats(model, week);
  const wk = raw.weekAccounts[week] || {};
  const minus = '− ';
  return (
    <div className="view">
      <div className="toolbar">
        <div className="weekbar">
          <div className="label"><b>{weekLabel(week)}</b><span>Monday to Sunday</span></div>
          <button className="btn" type="button" aria-label="Previous week" onClick={() => setWeek(addDays(week, -7))}>&larr;</button>
          <input className="input" type="date" aria-label="Pick any date in the week" style={{ width: 'auto' }} value={week}
            onChange={(e) => e.target.value && setWeek(mondayOf(e.target.value))} />
          <button className="btn" type="button" aria-label="Next week" onClick={() => setWeek(addDays(week, 7))}>&rarr;</button>
        </div>
      </div>
      <p className="lead">Enter the factory rate and any extra costs for the week. Wages, machine costs and medicines are picked up from the other pages.</p>
      <div className="weekacct">
        <div className="panel">
          <div className="fields">
            <div className="field"><label htmlFor="wRate">Factory rate (&#8377;/kg)</label>
              <input id="wRate" type="number" min="0" step="any" inputMode="decimal" placeholder="e.g. 22" value={wk.rate || ''} onChange={(e) => actions.setWeekField(week, 'rate', e.target.value)} /></div>
            <div className="field"><label htmlFor="wExtra">Extra labour (&#8377;)</label>
              <input id="wExtra" type="number" min="0" step="any" inputMode="decimal" placeholder="0" value={wk.extra || ''} onChange={(e) => actions.setWeekField(week, 'extra', e.target.value)} /></div>
            <div className="field"><label htmlFor="wOther">Other costs (&#8377;)</label>
              <input id="wOther" type="number" min="0" step="any" inputMode="decimal" placeholder="0" value={wk.other || ''} onChange={(e) => actions.setWeekField(week, 'other', e.target.value)} /></div>
          </div>
          <p>Extra labour covers workers hired outside the register. Other costs can be transport, repairs or anything else for the week.</p>
        </div>
        <dl className="stmt">
          <Row label="Leaf plucked by hand" hint="From the Register page" value={`${kgf(st.kg)} kg`} />
          <Row label="Leaf cut by machine" hint="From the Machines page" value={`${kgf(st.machKg)} kg`} />
          <Row label="Leaf income" hint={`${kgf(r2(st.kg + st.machKg))} kg × ${st.rate ? `₹${st.rate}` : 'no rate set'}`} value={money(st.income)} />
          <Row label="Labourer wages" hint="From the Register page" value={minus + money(st.wages)} />
          <Row label="Machine costs" hint="Fuel, operator and upkeep" value={minus + money(st.mach)} />
          <Row label="Medicines" hint="From the Medicines page" value={minus + money(st.med)} />
          <Row label="Extra labour" value={minus + money(st.extra)} />
          <Row label="Other costs" value={minus + money(st.other)} />
          <Row net label={st.net < 0 ? 'Net loss for the week' : 'Net profit for the week'} value={<span className={st.net < 0 ? 'neg' : 'pos'}>{money(st.net)}</span>} />
        </dl>
      </div>
    </div>
  );
}

function Monthly() {
  const { model } = useStore();
  const [range, setRange] = useState(6);
  const [picked, setPicked] = useState(null);
  const { keys, M } = useMemo(() => monthRange(model, range), [model, range]);
  const sel = picked && keys.includes(picked) ? picked : keys[keys.length - 1];
  const m = M[sel] || blank();
  const T = blank();
  keys.forEach((k) => {
    const x = M[k] || blank();
    ['kg', 'machKg', 'income', 'wages', 'mach', 'med', 'extra', 'other', 'spend', 'profit'].forEach((f) => { T[f] += x[f]; });
  });

  return (
    <div className="view">
      <div className="toolbar">
        <div>
          <h2>Monthly reports</h2>
          <p className="lead">Income, expenditure and profit for each month. Weekly costs are spread evenly over the days of the week.</p>
        </div>
        <div className="actions">
          <div className="seg" role="group" aria-label="Months shown">
            <button type="button" aria-pressed={range === 6} onClick={() => setRange(6)}>6 months</button>
            <button type="button" aria-pressed={range === 12} onClick={() => setRange(12)}>12 months</button>
          </div>
          <div className="field">
            <label htmlFor="repMonth" style={{ position: 'absolute', left: '-9999px' }}>Month for breakdown</label>
            <select id="repMonth" value={sel} onChange={(e) => setPicked(e.target.value)}>
              {keys.slice().reverse().map((k) => <option key={k} value={k}>{monthFull(k)}</option>)}
            </select>
          </div>
        </div>
      </div>

      <section className="tiles">
        <div className="tile"><div className="k">Leaf income</div><div className="v money">{money(m.income)}</div></div>
        <div className="tile"><div className="k">Expenditure</div><div className="v money">{money(m.spend)}</div></div>
        <div className="tile"><div className="k">{m.profit < 0 ? 'Loss' : 'Profit'}</div><div className={`v money ${m.profit < 0 ? 'neg' : 'pos'}`}>{money(m.profit)}</div></div>
        <div className="tile"><div className="k">Leaf sent</div><div className="v money">{kgf(r2(m.kg + m.machKg))} kg</div></div>
      </section>

      <div className="charts">
        <section className="card">
          <h3>Profit each month</h3>
          <p className="sub">Leaf income minus all expenditure, in rupees</p>
          <ColumnChart
            keys={keys} signed
            legend={[{ name: 'Profit', color: GOOD }, { name: 'Loss', color: BAD }]}
            series={[{ name: 'Profit', color: GOOD, values: keys.map((k) => (M[k] || blank()).profit) }]}
            aria={`Profit for each of the last ${keys.length} months`}
          />
        </section>
        <section className="card">
          <h3>Expenditure each month</h3>
          <p className="sub">Wages, machines, medicines, extra labour and other costs, in rupees</p>
          <ColumnChart
            keys={keys} stacked
            legend={CATS.map((c) => ({ name: c.name, color: c.color }))}
            series={CATS.map((c) => ({ name: c.name, color: c.color, values: keys.map((k) => (M[k] || blank())[c.k]) }))}
            aria={`Expenditure by category for each of the last ${keys.length} months`}
          />
        </section>
      </div>
      <section className="card">
        <h3>Where the money went in {monthFull(sel)}</h3>
        <p className="sub">Share of the selected month&apos;s expenditure</p>
        <Donut items={CATS.map((c) => ({ label: c.name, value: m[c.k], color: c.color }))} centerKey="spent" />
      </section>

      <div className="table-wrap">
        <table className="rep">
          <thead>
            <tr><th>Month</th><th>Leaf sent</th><th>Income</th><th>Wages</th><th>Machines</th><th>Medicines</th><th>Extra labour</th><th>Other</th><th>Expenditure</th><th>Profit</th></tr>
          </thead>
          <tbody>
            {keys.slice().reverse().map((k) => {
              const x = M[k] || blank();
              return (
                <tr key={k}>
                  <td>{monthLabel(k)}</td><td>{kgf(r2(x.kg + x.machKg))} kg</td><td>{money(x.income)}</td><td>{money(x.wages)}</td><td>{money(x.mach)}</td>
                  <td>{money(x.med)}</td><td>{money(x.extra)}</td><td>{money(x.other)}</td><td>{money(x.spend)}</td>
                  <td className={`pay${x.profit < 0 ? ' loss' : ''}`}>{money(x.profit)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td>Total</td><td>{kgf(r2(T.kg + T.machKg))} kg</td><td>{money(r2(T.income))}</td><td>{money(r2(T.wages))}</td><td>{money(r2(T.mach))}</td>
              <td>{money(r2(T.med))}</td><td>{money(r2(T.extra))}</td><td>{money(r2(T.other))}</td><td>{money(r2(T.spend))}</td>
              <td className={`pay${T.profit < 0 ? ' loss' : ''}`}>{money(r2(T.profit))}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="note">A week without a factory rate counts as no income. Enter the rate under Weekly accounts.</p>
    </div>
  );
}

export default function Reports() {
  const [tab, setTab] = useState('week');
  return (
    <section className="view">
      <div className="toolbar">
        <div className="seg" role="group" aria-label="Report type">
          <button type="button" aria-pressed={tab === 'week'} onClick={() => setTab('week')}>Weekly accounts</button>
          <button type="button" aria-pressed={tab === 'month'} onClick={() => setTab('month')}>Monthly overview</button>
        </div>
      </div>
      {tab === 'week' ? <Weekly /> : <Monthly />}
    </section>
  );
}
