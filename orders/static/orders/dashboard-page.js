(() => {
  const $ = selector => document.querySelector(selector), { api, money, esc } = window.SofaFlow;
  const states = { pending:"Pending", in_progress:"In production", completed:"Ready", delivered:"Delivered" };
  const sofas = { corner_sofa:"Corner sofa", l_shape_sofa:"L shape sofa", recliner:"Recliner", sofa_cum_bed:"Sofa cum bed", wooden_sofa:"Wooden sofa", sectional:"Sectional", sofa_bed:"Sofa bed", loveseat:"Loveseat", custom:"Custom design", other:"Other" };
  async function load() {
    const summaryResponse = await api("/api/dashboard/summary/");
    if (summaryResponse.ok) {
      const d = await summaryResponse.json(), s = d.orders_by_status;
      $("#count-orders").textContent = d.orders; $("#count-progress").textContent = s.in_progress; $("#count-ready").textContent = s.completed;
      $("#count-revenue").textContent = money.format(Number(d.paid_revenue || 0));
    }
    const ordersResponse = await api("/api/orders/"); if (!ordersResponse.ok) return;
    const data = await ordersResponse.json(), rows = (data.results || data).slice(0, 5);
    $("#recent-orders").innerHTML = rows.length ? `<table><thead><tr><th>Order ID</th><th>Customer</th><th>Sofa Type</th><th>Status</th><th>Delivery Date</th><th>Total Amount</th></tr></thead><tbody>${rows.map(o => `<tr><td><span class="order-reference">#SF${String(o.id).padStart(4,"0")}</span><span class="cell-muted">${new Date(o.created_at).toLocaleDateString()}</span></td><td><span class="customer-name">${esc(o.customer_name)}</span></td><td><span class="customer-name">${esc(sofas[o.sofa_category] || o.sofa_category)}</span><span class="cell-muted">Qty ${o.quantity}</span></td><td><span class="status-badge" data-status="${esc(o.order_status)}">${states[o.order_status] || esc(o.order_status)}</span></td><td>${o.expected_delivery_date ? new Date(`${o.expected_delivery_date}T00:00:00`).toLocaleDateString() : "Not scheduled"}</td><td class="order-reference">${money.format(Number(o.total_price || 0))}</td></tr>`).join("")}</tbody></table>` : '<div class="empty-state">No orders yet. Create the first order to get started.</div>';
  }
  load();
})();
