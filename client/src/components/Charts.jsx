// Hand-drawn SVG charts (no chart library). Colours come from the validated palette in lib/calc.js.
import { useEffect, useRef, useState } from 'react';
import { BAD, GOOD } from '../lib/calc.js';
import { MONTHS, monthLabel } from '../lib/dates.js';
import { axisFmt, kgAxis, kgf, money, tipFmt } from '../lib/format.js';

function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

function niceNum(x) {
  const e = Math.floor(Math.log10(x));
  const f = x / 10 ** e;
  const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nf * 10 ** e;
}
function niceScale(min, max) {
  let hi = max;
  if (hi <= min) hi = min + 1;
  const step = niceNum((hi - min) / 4);
  const lo = Math.floor(min / step + 1e-9) * step;
  hi = Math.ceil(hi / step - 1e-9) * step;
  if (hi === lo) hi = lo + step;
  return { lo, hi, step };
}
// A bar with rounded data-end and a square base.
function colPath(x, w, y0, y1, r, roundTop, roundBot) {
  const h = y1 - y0;
  if (h <= 0.4) return '';
  const rr = Math.min(r, h / 2, w / 2);
  const tr = roundTop ? rr : 0;
  const br = roundBot ? rr : 0;
  return `M${x},${y0 + tr}${tr ? `a${tr},${tr} 0 0 1 ${tr},${-tr}` : ''}h${w - 2 * tr}${tr ? `a${tr},${tr} 0 0 1 ${tr},${tr}` : ''}` +
    `v${h - tr - br}${br ? `a${br},${br} 0 0 1 ${-br},${br}` : ''}h${-(w - 2 * br)}${br ? `a${br},${br} 0 0 1 ${-br},${-br}` : ''}z`;
}

/*
  keys    month keys like "2026-12"
  series  [{ name, color, values }]   one value per key
  stacked stack the series on top of each other
  signed  single series: green above zero, red below
  unit    'money' (default) or 'kg'
*/
export function ColumnChart({ keys, series, stacked = false, signed = false, unit = 'money', legend, aria }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const isKg = unit === 'kg';
  const fAxis = isKg ? kgAxis : axisFmt;
  const fLab = isKg ? kgAxis : tipFmt;
  const fTip = isKg ? (v) => `${kgf(v)} kg` : money;

  const n = keys.length;
  const totals = keys.map((_, i) => (stacked
    ? series.reduce((t, se) => t + Math.max(0, se.values[i] || 0), 0)
    : series[0].values[i] || 0));
  const any = totals.some((v) => v !== 0);

  const W = Math.max(260, Math.round(width || 320));
  const H = 250;
  const ml = 48;
  const mr = 8;
  const mt = 22;
  const mb = 40;
  const iw = W - ml - mr;
  const ih = H - mt - mb;

  let content = <p className="empty">Nothing recorded for these months yet.</p>;
  if (any) {
    const sc = niceScale(Math.min(0, ...totals), Math.max(0, ...totals));
    const Y = (v) => mt + ((sc.hi - v) / (sc.hi - sc.lo)) * ih;
    const band = iw / n;
    const bw = Math.min(24, band * 0.6);
    const cnt = Math.round((sc.hi - sc.lo) / sc.step);
    const stepL = band < 34 ? 2 : 1;
    const labelAt = new Set();
    if (n <= 6) {
      keys.forEach((_, i) => labelAt.add(i));
    } else {
      let mx = 0;
      let mn = 0;
      totals.forEach((t, i) => { if (t > totals[mx]) mx = i; if (t < totals[mn]) mn = i; });
      labelAt.add(mx); labelAt.add(mn); labelAt.add(n - 1);
    }
    const ticks = Array.from({ length: cnt + 1 }, (_, k) => sc.lo + k * sc.step);
    const tipY = [];

    const cols = keys.map((key, i) => {
      const cx = ml + band * i + band / 2;
      const x = cx - bw / 2;
      const tv = totals[i];
      const parts = [];
      let topY;
      if (stacked) {
        let cum = 0;
        let last = -1;
        series.forEach((se, k) => { if ((se.values[i] || 0) > 0) last = k; });
        series.forEach((se, k) => {
          const v = Math.max(0, se.values[i] || 0);
          if (!v) return;
          const yt = Y(cum + v);
          const yb = Y(cum) - (cum > 0 ? 2 : 0);
          parts.push(<path key={se.name} d={colPath(x, bw, yt, yb, 4, k === last, false)} fill={se.color} />);
          cum += v;
        });
        topY = Y(tv);
      } else {
        const fill = signed ? (tv >= 0 ? GOOD : BAD) : series[0].color;
        parts.push(tv >= 0
          ? <path key="b" d={colPath(x, bw, Y(tv), Y(0), 4, true, false)} fill={fill} />
          : <path key="b" d={colPath(x, bw, Y(0), Y(tv), 4, false, true)} fill={fill} />);
        topY = Math.min(Y(tv), Y(0));
      }
      tipY[i] = topY;
      const mi = Number(key.slice(5, 7)) - 1;
      return (
        <g key={key}>
          {parts}
          {labelAt.has(i) && tv !== 0 && (
            <text className="vl" x={cx} y={tv >= 0 ? topY - 6 : Y(tv) + 14} textAnchor="middle">{fLab(tv)}</text>
          )}
          {(n - 1 - i) % stepL === 0 && (
            <>
              <text className="ax" x={cx} y={H - 24} textAnchor="middle">{MONTHS[mi]}</text>
              {(mi === 0 || i === 0) && <text className="ax" x={cx} y={H - 10} textAnchor="middle">{key.slice(0, 4)}</text>}
            </>
          )}
          <rect
            x={ml + band * i} y={mt} width={band} height={ih} fill="transparent"
            onPointerEnter={() => setHover(i)} onPointerMove={() => setHover(i)} onPointerDown={() => setHover(i)}
          />
        </g>
      );
    });

    let tooltip = null;
    if (hover !== null && hover < n) {
      const cx = ml + band * hover + band / 2;
      tooltip = (
        <div className="tip" style={{ left: Math.min(Math.max(cx, 80), W - 80), top: tipY[hover], transform: 'translate(-50%, -100%) translateY(-8px)' }}>
          <b>{monthLabel(keys[hover])}</b>
          {stacked ? (
            <>
              {series.filter((se) => (se.values[hover] || 0) > 0).map((se) => (
                <div className="r" key={se.name}><span><i style={{ background: se.color }} />{se.name}</span><span>{fTip(se.values[hover])}</span></div>
              ))}
              <div className="r"><span>Total</span><span>{fTip(totals[hover])}</span></div>
            </>
          ) : (
            <div className="r"><span>{series[0].name}</span><span>{fTip(totals[hover])}</span></div>
          )}
        </div>
      );
    }

    content = (
      <>
        {legend && (
          <div className="legend">
            {legend.map((l) => <span key={l.name}><i style={{ background: l.color }} />{l.name}</span>)}
          </div>
        )}
        <svg role="img" aria-label={aria} viewBox={`0 0 ${W} ${H}`} width={W} height={H} onPointerLeave={() => setHover(null)}>
          <g className="grid">
            {ticks.map((v) => <line key={v} x1={ml} x2={W - mr} y1={Y(v)} y2={Y(v)} className={Math.abs(v) < 1e-9 ? 'zero' : undefined} />)}
          </g>
          {ticks.map((v) => <text key={`t${v}`} className="ax" x={ml - 6} y={Y(v) + 4} textAnchor="end">{fAxis(v)}</text>)}
          {cols}
        </svg>
        {tooltip}
      </>
    );
  }
  return <div className="chart" ref={ref}>{content}</div>;
}

/* items: [{ label, value, color }] */
export function Donut({ items, centerKey }) {
  const wrapRef = useRef(null);
  const [tip, setTip] = useState(null);
  const list = items.filter((i) => i.value > 0);
  const total = list.reduce((t, i) => t + i.value, 0);
  if (!total) return <div className="chart"><p className="empty">No spending recorded for this period.</p></div>;

  const S = 190;
  const c = S / 2;
  const R = 88;
  const r = 56;
  const pt = (rad, a) => `${(c + rad * Math.cos(a)).toFixed(2)},${(c + rad * Math.sin(a)).toFixed(2)}`;
  let a0 = -Math.PI / 2;
  const shapes = list.map((it) => {
    const frac = it.value / total;
    const a1 = a0 + frac * 2 * Math.PI;
    const big = frac > 0.5 ? 1 : 0;
    const d = `M${pt(R, a0)}A${R},${R} 0 ${big} 1 ${pt(R, a1)}L${pt(r, a1)}A${r},${r} 0 ${big} 0 ${pt(r, a0)}Z`;
    a0 = a1;
    const text = `${it.label}: ${money(it.value)} (${Math.round(frac * 100)}%)`;
    const move = (e) => {
      const box = wrapRef.current.getBoundingClientRect();
      setTip({ text, x: e.clientX - box.left, y: e.clientY - box.top });
    };
    return list.length === 1
      ? <circle key={it.label} cx={c} cy={c} r={(R + r) / 2} fill="none" stroke={it.color} strokeWidth={R - r} onPointerMove={move} onPointerDown={move} />
      : <path key={it.label} d={d} fill={it.color} stroke="#fff" strokeWidth="2" strokeLinejoin="round" onPointerMove={move} onPointerDown={move} />;
  });

  return (
    <div className="chart" ref={wrapRef}>
      <div className="donut">
        <svg role="img" aria-label={`Share of ${centerKey} by category`} viewBox={`0 0 ${S} ${S}`} onPointerLeave={() => setTip(null)}>
          {shapes}
          <text className="center-v" x={c} y={c + 2} textAnchor="middle">{tipFmt(total)}</text>
          <text className="center-k" x={c} y={c + 18} textAnchor="middle">{centerKey}</text>
        </svg>
        <ul>
          {list.map((it) => (
            <li key={it.label}>
              <i style={{ background: it.color }} />
              <span>{it.label}</span>
              <b>{money(it.value)}</b>
              <span className="pct">{Math.round((it.value / total) * 100)}%</span>
            </li>
          ))}
        </ul>
      </div>
      {tip && <div className="tip" style={{ left: Math.min(tip.x, (wrapRef.current ? wrapRef.current.clientWidth : 300) - 90), top: tip.y, transform: 'translate(-50%, -100%) translateY(-8px)' }}>{tip.text}</div>}
    </div>
  );
}
