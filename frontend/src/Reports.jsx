import { useEffect, useState } from 'react';

const colors = ['#89966A', '#D9AD70', '#C87952', '#C8B8A8'];
const states = ['in_progress', 'completed', 'delivered', 'pending'];
const labels = { pending: 'Pending', in_progress: 'In production', completed: 'Ready for delivery', delivered: 'Delivered' };

export default function Reports() {
  const [data, setData] = useState(null);
  const { api, toast, money } = window.SofaFlow;
  useEffect(() => { api('/api/dashboard/summary/').then(async response => { if (response.ok) setData(await response.json()); }); }, [api]);
  async function exportOrders() {
    let url = '/api/orders/', rows = [];
    while (url) {
      const response = await api(url);
      if (!response.ok) return toast('Could not prepare the order report.');
      const page = await response.json(); rows.push(...(page.results || page)); url = page.next;
    }
    const quote = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const csv = ['Order,Customer,Phone,Sofa type,Quantity,Order status,Payment status,Delivery date,Total price', ...rows.map(o => [o.id, o.customer_name, o.customer_phone, o.sofa_category, o.quantity, labels[o.order_status], o.payment_status, o.expected_delivery_date, o.total_price].map(quote).join(','))].join('\r\n');
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); link.download = 'sofaflow-orders.csv'; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1000); toast('Your order report is ready.');
  }
  const counts = data?.orders_by_status || {};
  const points = data?.weekly_orders || [];
  const max = Math.max(4, ...points.map(p => Number(p.count)));
  const coords = points.map((p, i) => ({ x: points.length < 2 ? 350 : 12 + i * 676 / (points.length - 1), y: 158 - Number(p.count) / max * 134 }));
  const path = coords.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' ');
  const total = Math.max(1, Number(data?.orders || 0)); let start = 0;
  const donut = states.map((key, i) => { const from = start; start += Number(counts[key] || 0) / total * 100; return `${colors[i]} ${from}% ${start}%`; }).join(',');
  return <><section className="page-intro"><div><div className="eyebrow">A CLEARER VIEW OF THE BUSINESS</div><h1>Reports</h1><p>Review order activity, delivery progress and collected revenue.</p></div><button className="button button-dark" onClick={exportOrders}>↓&nbsp; Export order report</button></section><section className="metrics report-metrics"><Metric tone="metric-warm" icon="▤" label="Total orders" value={data?.orders ?? '—'} hint="All orders in the system" /><Metric tone="metric-sage" icon="♙" label="Customers" value={data?.customers ?? '—'} hint="Customer records" /><Metric tone="metric-gold" icon="₹" label="Paid revenue" value={money.format(Number(data?.paid_revenue || 0))} hint="Payments actually received" /><Metric tone="metric-cream" icon="◷" label="Payment follow-ups" value={data?.orders_awaiting_payment ?? '—'} hint="Pending or partial payments" /></section><section className="analytics-grid report-analytics"><article className="surface chart-panel"><div className="section-head"><div><div className="eyebrow">ORDER ACTIVITY</div><h2>Orders overview</h2><p className="subtext">New orders received over the last seven days</p></div><span className="period-pill">Last 7 days</span></div><div className="chart-wrap"><div className="chart-y"><span>6</span><span>4</span><span>2</span><span>0</span></div><svg viewBox="0 0 700 190" preserveAspectRatio="none" role="img" aria-label="Orders over the last seven days"><defs><linearGradient id="report-chart-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#89966A" stopOpacity=".27" /><stop offset="1" stopColor="#89966A" stopOpacity="0" /></linearGradient></defs><path className="chart-gridline" d="M0 20H700M0 70H700M0 120H700M0 170H700" /><path d={coords.length ? `${path} L${coords.at(-1).x},170 L${coords[0].x},170 Z` : ''} fill="url(#report-chart-fill)" /><path className="chart-line" d={path} />{coords.map((point, i) => <circle className="chart-dot" key={i} cx={point.x} cy={point.y} r="4"><title>{points[i].count} orders</title></circle>)}</svg></div><div className="chart-x">{points.map(p => <span key={p.date}>{new Intl.DateTimeFormat('en', { weekday: 'short' }).format(new Date(`${p.date}T12:00:00`))}</span>)}</div></article><article className="surface status-panel"><div className="section-head"><div><div className="eyebrow">CURRENT WORKLOAD</div><h2>Order status</h2></div><a href="/orders/" className="mini-link">Open orders →</a></div><div className="status-content"><div className="donut" style={{ background: `conic-gradient(${donut || '#e7ded5 0 100%'})` }}><div><strong>{data?.orders ?? '—'}</strong><span>Orders</span></div></div><div className="status-legend">{[['in_progress', 'In production', 'dot-progress'], ['completed', 'Ready', 'dot-ready'], ['delivered', 'Delivered', 'dot-delivered'], ['pending', 'Pending', 'dot-pending']].map(([key, label, dot]) => <div key={key}><i className={`legend-dot ${dot}`} /><span>{label}</span><strong>{counts[key] ?? 0}</strong></div>)}</div></div></article></section><div className="report-footnote"><span>ⓘ</span><p>Paid revenue totals recorded receipts, including advance and balance payments.</p></div></>;
}

function Metric({ tone, icon, label, value, hint }) {
  return <article className={`metric-card ${tone}`}><div className="metric-top"><span className={`metric-icon icon-${tone.replace('metric-', '')}`}>{icon}</span><span className="metric-label">{label}</span></div><strong>{value}</strong><small>{hint}</small></article>;
}
