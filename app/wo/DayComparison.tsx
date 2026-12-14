import { useMemo, useState } from "react";
import type { DayRecord } from "./archive";
import { compareDays } from "./review";

export default function DayComparison({ days, current, onSelect }: {
  days: DayRecord[];
  current: string;
  onSelect: (date: string) => void;
}) {
  const [offset, setOffset] = useState(0);
  const [range, setRange] = useState(7);
  const { metrics, maxima, rows } = useMemo(() => compareDays(days.slice(0, range)), [days, range]);
  const pageSize = 6;
  const columns = metrics.slice(offset, offset + pageSize);
  if (!rows.length) return null;
  return (
    <section className="wo-comparison">
      <div className="wo-section-heading">
        <h2>多日对照</h2>
        <label>记录范围
          <select value={range} onChange={event => { setRange(Number(event.target.value)); setOffset(0); }}>
            {[7, 30, 365].map(n => <option key={n} value={n}>最近 {n} 个记录日</option>)}
          </select>
        </label>
      </div>
      <p>点日期回看当天。每列色条按该列最大值缩放，缺失指标标为未知。表中只列出已载入的记录日。</p>
      {metrics.length > pageSize && <div className="wo-column-nav">
        <button type="button" disabled={!offset} onClick={() => setOffset(offset - pageSize)}>上一组指标</button>
        <span role="status">{offset + 1} – {offset + columns.length} / {metrics.length}</span>
        <button type="button" disabled={offset + pageSize >= metrics.length} onClick={() => setOffset(offset + pageSize)}>下一组指标</button>
      </div>}
      <div className="wo-table-scroll" tabIndex={0} role="region" aria-label="多日指标对照">
        <table>
          <thead>
            <tr>
              <th scope="col">日期</th>
              <th scope="col">片段</th>
              {columns.map(([id, item]) => <th scope="col" key={id}>{item.label}{item.unit && `（${item.unit}）`}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.date}>
                <th scope="row">
                  <button type="button" aria-current={row.date === current ? "date" : undefined} onClick={() => onSelect(row.date)}>
                    {row.date}
                  </button>
                </th>
                <td>{row.count}</td>
                {columns.map(([id]) => {
                  const value = row.values.get(id);
                  const peak = maxima.get(id) || 1;
                  return <td key={id}>{value == null ? "未知" : (
                    <span className="wo-bar">{value.toLocaleString("zh-CN")}
                      <i aria-hidden="true" style={{ width: `${value / peak * 100}%` }} />
                    </span>
                  )}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
