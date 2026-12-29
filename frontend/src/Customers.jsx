import { useCallback, useEffect, useState } from 'react';

const orderStates = { pending: 'Pending', in_progress: 'In production', completed: 'Ready for delivery', delivered: 'Delivered' };
const blankCustomer = { name: '', phone: '', email: '', address: '' };

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState(new URLSearchParams(location.search).get('search') || '');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [canDelete, setCanDelete] = useState(false);
  const [form, setForm] = useState(blankCustomer);
  const [message, setMessage] = useState('');
  const [history, setHistory] = useState(null);
  const [editing, setEditing] = useState(null);
  const { api, toast, money } = window.SofaFlow;

  const load = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page) });
    if (search.trim()) params.set('search', search.trim());
    const response = await api(`/api/customers/?${params}`);
    if (!response.ok) return;
    const data = await response.json();
    setCustomers(data.results || data);
    setPages(data.count ? Math.ceil(data.count / 10) : 1);
  }, [api, page, search]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { api('/api/account/').then(async r => { if (r.ok) setCanDelete((await r.json()).can_delete); }); }, [api]);

  async function addCustomer(event) {
    event.preventDefault();
    const response = await api('/api/customers/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (!response.ok) { setMessage('Could not save customer. Please check the details.'); return; }
    setForm(blankCustomer); setMessage('Customer saved successfully.'); toast('Customer added.'); setPage(1); load();
  }

  async function showHistory(customer) {
    const response = await api(`/api/customers/${customer.id}/orders/`);
    if (response.ok) setHistory({ customer, orders: await response.json() });
  }

  async function saveEdit(event) {
    event.preventDefault();
    const response = await api(`/api/customers/${editing.id}/`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(editing) });
    if (!response.ok) { toast('Could not save customer details.'); return; }
    setEditing(null); toast('Customer details saved.'); load();
  }

  async function deleteCustomer(customer) {
    if (customer.orders_count || !confirm(`Permanently delete ${customer.name}?`)) return;
    const response = await api(`/api/customers/${customer.id}/`, { method: 'DELETE' });
    if (response.status === 204) { toast('Customer deleted.'); load(); }
    else { const error = await response.json().catch(() => ({})); toast(error.detail || 'Could not delete customer.'); }
  }

  return <>
    <section className="page-intro"><div><div className="eyebrow">PEOPLE FIRST</div><h1>Customers</h1><p>Keep contact details and order history close at hand.</p></div><a className="button button-sage" href="#add-customer">＋&nbsp; Add customer</a></section>
    <article className="surface customer-panel"><div className="customer-toolbar"><label className="filter-search"><span>⌕</span><input value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} placeholder="Search by name, phone or email…" /></label><span className="quiet">{customers.length} customers on this page</span></div><div className="table-scroll">{customers.length ? <table className="customer-table"><thead><tr><th>Customer</th><th>Contact details</th><th>Orders</th><th>Actions</th></tr></thead><tbody>{customers.map(customer => <tr key={customer.id}><td><span className="customer-name">{customer.name}</span><span className="cell-muted">Added {new Date(customer.created_at).toLocaleDateString()}</span></td><td className="customer-contact">{customer.phone}{customer.email && <span className="cell-muted">{customer.email}</span>}</td><td><span className="customer-orders">{customer.orders_count || 0} orders</span></td><td><div className="table-actions"><button className="history history-button" onClick={() => showHistory(customer)}>History</button><button className="row-edit" onClick={() => setEditing({ ...customer })}>Edit</button>{canDelete && <button className="row-delete" disabled={!!customer.orders_count} title={customer.orders_count ? 'Delete this customer’s orders first.' : ''} onClick={() => deleteCustomer(customer)}>Delete</button>}</div></td></tr>)}</tbody></table> : <div className="empty-state">No customers found. Add your first customer below.</div>}</div><div className="table-footer"><span>Customer directory</span><div className="pager"><button disabled={page <= 1} onClick={() => setPage(page - 1)}>←</button><button disabled={page >= pages} onClick={() => setPage(page + 1)}>→</button></div></div></article>
    <section className="section-divider" id="add-customer"><div><div className="eyebrow">CUSTOMER RECORD</div><h2>Add a customer</h2><p className="subtext">Save their details for current and future orders.</p></div></section>
    <form className="surface form-panel standalone-form" onSubmit={addCustomer}><div className="form-grid"><div><label>Full name <em>*</em></label><input required maxLength="120" placeholder="e.g. Riya Nair" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /><label>Phone <em>*</em></label><input required placeholder="Phone number" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /><label>Email</label><input type="email" placeholder="name@example.com" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div><div><label>Address <em>*</em></label><textarea required placeholder="Street, area, city and PIN code" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} /><p className="form-tip">Contact details are available to authorised store staff.</p></div></div><div className="form-submit-row"><button className="button button-sage">Save customer <span>→</span></button><p className="message" role="status">{message}</p></div></form>
    {editing && <div className="modal-backdrop open" onClick={() => setEditing(null)}><section className="history-modal edit-modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setEditing(null)}>×</button><div className="eyebrow">UPDATE STORE RECORD</div><h2>Edit customer</h2><p className="subtext">Keep this customer’s contact details up to date.</p><form onSubmit={saveEdit}><label>Full name <em>*</em></label><input required value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} /><div className="form-row"><div><label>Phone <em>*</em></label><input required value={editing.phone} onChange={e => setEditing({ ...editing, phone: e.target.value })} /></div><div><label>Email</label><input type="email" value={editing.email || ''} onChange={e => setEditing({ ...editing, email: e.target.value })} /></div></div><label>Address <em>*</em></label><textarea required value={editing.address} onChange={e => setEditing({ ...editing, address: e.target.value })} /><button className="button button-dark submit-button">Save changes <span>→</span></button></form></section></div>}
    {history && <div className="modal-backdrop open" onClick={() => setHistory(null)}><section className="history-modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setHistory(null)}>×</button><div className="eyebrow">CUSTOMER ACCOUNT</div><h2>{history.customer.name} · Order history</h2>{history.orders.length ? history.orders.map(order => <div className="history-item" key={order.id}><div><strong>#{`SF${String(order.id).padStart(4, '0')}`} · {order.sofa_category.replaceAll('_', ' ')}</strong><small>{orderStates[order.order_status] || order.order_status} · {order.expected_delivery_date || 'No delivery date'}</small></div><span className="history-price">{money.format(Number(order.total_price || 0))}</span></div>) : <div className="empty-state">No orders have been created for this customer yet.</div>}</section></div>}
  </>;
}

