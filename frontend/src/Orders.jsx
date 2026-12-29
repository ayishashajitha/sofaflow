import { useCallback, useEffect, useState } from 'react';

const statuses = { pending: 'Pending', in_progress: 'In production', completed: 'Ready for delivery', delivered: 'Delivered' };
const payments = { pending: 'Pending', partial: 'Partially paid', paid: 'Paid' };
const sofas = { corner_sofa: 'Corner sofa', l_shape_sofa: 'L shape sofa', recliner: 'Recliner', sofa_cum_bed: 'Sofa cum bed', wooden_sofa: 'Wooden sofa', sectional: 'Sectional', sofa_bed: 'Sofa bed', loveseat: 'Loveseat', custom: 'Custom design', other: 'Other' };

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [filters, setFilters] = useState({ search: '', status: '', payment_status: '', date_from: '', date_to: '' });
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [canDelete, setCanDelete] = useState(false);
  const [expanded, setExpanded] = useState({});
  const [draft, setDraft] = useState({});
  const [paymentDraft, setPaymentDraft] = useState({});
  const [editing, setEditing] = useState(null);
  const { api, toast, money } = window.SofaFlow;
  const preciseMoney = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 });

  const load = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page) });
    Object.entries(filters).forEach(([key, value]) => { if (value) params.set(key, value); });
    const response = await api(`/api/orders/?${params}`);
    if (!response.ok) return;
    const data = await response.json();
    setOrders(data.results || data);
    setPages(data.count ? Math.ceil(data.count / 10) : 1);
  }, [api, filters, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    Promise.all([api('/api/account/'), api('/api/customers/')]).then(async ([account, people]) => {
      if (account.ok) setCanDelete((await account.json()).can_delete);
      if (people.ok) { const data = await people.json(); setCustomers(data.results || data); }
    });
  }, [api]);

  async function updateOrder(id, values) {
    const response = await api(`/api/orders/${id}/`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) });
    if (response.ok) { toast('Order updated.'); load(); }
    else toast('Could not update this order.');
  }

  async function remove(order) {
    if (!confirm(`Permanently delete order #SF${String(order.id).padStart(4, '0')}? This cannot be undone.`)) return;
    const response = await api(`/api/orders/${order.id}/`, { method: 'DELETE' });
    if (response.status === 204) { toast('Order deleted.'); load(); }
    else toast('Could not delete this order.');
  }

  async function recordPayment(order) {
    const amount = Number(draft[order.id]);
    if (!(amount > 0) || amount > Number(order.balance_due)) { toast('Enter an amount within the balance due.'); return; }
    const type = Number(order.amount_paid) > 0 ? 'balance' : 'advance';
    const response = await api(`/api/orders/${order.id}/payments/`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ payment_type: type, amount: amount.toFixed(2), idempotency_key: crypto.randomUUID() }) });
    if (!response.ok) { const error = await response.json().catch(() => ({})); toast(error.amount?.[0] || error.payment_type?.[0] || error.detail || 'Could not record payment.'); return; }
    setDraft(old => ({ ...old, [order.id]: '' })); toast('Payment recorded.'); load();
  }

  async function saveEdit(event) {
    event.preventDefault();
    const response = await api(`/api/orders/${editing.id}/`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customer: Number(editing.customer), sofa_category: editing.sofa_category, quantity: Number(editing.quantity), customization: editing.customization, total_price: editing.total_price, expected_delivery_date: editing.expected_delivery_date || null, order_status: editing.order_status }) });
    if (!response.ok) { toast('Could not save. Check the order details.'); return; }
    setEditing(null); toast('Order details saved.'); load();
  }

  function changePaymentStatus(order, value) {
    if (value === 'pending' && Number(order.amount_paid) > 0) {
      toast('Recorded payments cannot be changed back to Pending.');
      return;
    }
    setPaymentDraft(old => ({ ...old, [order.id]: value }));
    setExpanded(old => ({ ...old, [order.id]: value !== 'pending' }));
    if (value === 'paid') setDraft(old => ({ ...old, [order.id]: String(order.balance_due) }));
    else if (value === 'pending') setDraft(old => ({ ...old, [order.id]: '' }));
  }

  return <>
    <section className="page-intro"><div><div className="eyebrow">STORE OPERATIONS</div><h1>Order book</h1><p>Search, filter and update orders as work progresses.</p></div><a className="button button-sage" href="/new-order/">＋&nbsp; Create order</a></section>
    <article className="surface orderbook-panel"><div className="filters"><label className="filter-search"><span>⌕</span><input placeholder="Search customer, sofa type or notes…" value={filters.search} onChange={e => { setFilters({ ...filters, search: e.target.value }); setPage(1); }} /></label><select aria-label="Filter by order status" value={filters.status} onChange={e => { setFilters({ ...filters, status: e.target.value }); setPage(1); }}><option value="">All statuses</option>{Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select><select aria-label="Filter by payment status" value={filters.payment_status} onChange={e => { setFilters({ ...filters, payment_status: e.target.value }); setPage(1); }}><option value="">All payments</option>{Object.entries(payments).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select><div className="date-filter"><label>From</label><input type="date" value={filters.date_from} onChange={e => setFilters({ ...filters, date_from: e.target.value })} /><label>To</label><input type="date" value={filters.date_to} onChange={e => setFilters({ ...filters, date_to: e.target.value })} /></div></div>
      <div className="table-scroll"><table><thead><tr><th>Order</th><th>Customer / sofa</th><th>Order status</th><th>Payment</th><th>Delivery</th><th>Total</th><th>Actions</th></tr></thead><tbody>{orders.map(order => <ReactOrderRow key={order.id} order={order} expanded={!!expanded[order.id]} paymentStatus={paymentDraft[order.id] || order.payment_status} onExpand={() => setExpanded(old => ({ ...old, [order.id]: !old[order.id] }))} onStatus={value => updateOrder(order.id, { order_status: value })} onPaymentStatus={value => changePaymentStatus(order, value)} onEdit={() => setEditing({ ...order })} onDelete={() => remove(order)} canDelete={canDelete} amount={draft[order.id] || ''} onAmount={value => setDraft(old => ({ ...old, [order.id]: value }))} onRecord={() => recordPayment(order)} money={money} preciseMoney={preciseMoney} />)}</tbody></table></div>
      <div className="table-footer"><span>{orders.length} orders on this page</span><div className="pager"><button disabled={page <= 1} onClick={() => setPage(page - 1)}>←</button><button disabled={page >= pages} onClick={() => setPage(page + 1)}>→</button></div></div>
    </article><div className="page-note"><span className="note-mark">✦</span><div><strong>Keep the order moving</strong><p>Update the status or payment in the table, or edit an order for full details.</p></div></div>
    {editing && <div className="modal-backdrop open" onClick={() => setEditing(null)}><section className="history-modal edit-modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setEditing(null)}>×</button><div className="eyebrow">UPDATE STORE RECORD</div><h2>Edit order</h2><form onSubmit={saveEdit}><label>Customer <em>*</em></label><select required value={editing.customer} onChange={e => setEditing({ ...editing, customer: e.target.value })}>{customers.map(c => <option key={c.id} value={c.id}>{c.name} — {c.phone}</option>)}</select><div className="form-row"><div><label>Sofa type</label><select value={editing.sofa_category} onChange={e => setEditing({ ...editing, sofa_category: e.target.value })}>{Object.entries(sofas).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></div><div><label>Quantity</label><input type="number" min="1" required value={editing.quantity} onChange={e => setEditing({ ...editing, quantity: e.target.value })} /></div></div><label>Specifications and notes</label><textarea value={editing.customization || ''} onChange={e => setEditing({ ...editing, customization: e.target.value })} /><div className="form-row"><div><label>Total price</label><input type="number" min={editing.amount_paid || 0} step="0.01" required value={editing.total_price} onChange={e => setEditing({ ...editing, total_price: e.target.value })} /></div><div><label>Expected delivery</label><input type="date" value={editing.expected_delivery_date || ''} onChange={e => setEditing({ ...editing, expected_delivery_date: e.target.value })} /></div></div><label>Order status</label><select value={editing.order_status} onChange={e => setEditing({ ...editing, order_status: e.target.value })}>{Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select><button className="button button-dark submit-button">Save changes <span>→</span></button></form></section></div>}
  </>;
}

function ReactOrderRow({ order, expanded, paymentStatus, onExpand, onStatus, onPaymentStatus, onEdit, onDelete, canDelete, amount, onAmount, onRecord, money, preciseMoney }) {
  const due = Number(order.balance_due || 0);
  const received = Number(order.amount_paid || 0);
  const advance = Number(order.advance_paid || 0);
  return <>
    <tr><td><span className="order-reference">#SF{String(order.id).padStart(4, '0')}</span><span className="cell-muted">{new Date(order.created_at).toLocaleDateString()}</span></td><td><span className="customer-name">{order.customer_name}</span><span className="cell-muted sofa-cell">{sofas[order.sofa_category] || order.sofa_category} · Qty {order.quantity}</span></td><td><select className="status-select" value={order.order_status} onChange={e => onStatus(e.target.value)}>{Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></td><td><select className="payment-select" value={paymentStatus} onChange={e => onPaymentStatus(e.target.value)}>{Object.entries(payments).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select><small className="payment-due-hint">{money.format(due)} Due</small><button className="payment-details-button" type="button" onClick={onExpand}>{expanded ? 'Hide Payment' : 'Manage Payment'}</button></td><td>{order.expected_delivery_date || 'Not scheduled'}</td><td className="order-reference">{money.format(Number(order.total_price || 0))}</td><td><div className="table-actions"><button className="row-edit" onClick={onEdit}>Edit</button>{canDelete && <button className="row-delete" onClick={onDelete}>Delete</button>}</div></td></tr>
    {expanded && <tr className="inline-payment-row"><td colSpan="7"><div className="inline-payment-panel"><div className="inline-payment-heading"><strong>Payment breakdown</strong><span>Order #SF{String(order.id).padStart(4, '0')}</span></div><div className="inline-payment-grid"><div><label>Total amount</label><strong>{preciseMoney.format(Number(order.total_price))}</strong></div><div><label>Advance</label><strong>{preciseMoney.format(advance)}</strong></div><div><label>Balance due</label><strong>{preciseMoney.format(due)}</strong></div>{due > 0 && <div><label>{received ? 'Balance payment' : 'Advance payment'}</label><input type="number" min="0.01" max={due} step="0.01" value={amount} onChange={e => onAmount(e.target.value)} placeholder="Enter amount received" /></div>}{due > 0 ? <button className="button button-dark" type="button" onClick={onRecord}>Record payment</button> : <span className="inline-paid">Paid in full</span>}</div></div></td></tr>}
  </>;
}


