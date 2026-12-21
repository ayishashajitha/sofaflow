(() => {
  const $ = selector => document.querySelector(selector), { api, toast, money, esc } = window.SofaFlow;
  const statuses = { pending:"Pending", in_progress:"In production", completed:"Ready for delivery", delivered:"Delivered" }, payments = { pending:"Pending", partial:"Partially paid", paid:"Paid" }, categories = { corner_sofa:"Corner sofa", l_shape_sofa:"L shape sofa", recliner:"Recliner", sofa_cum_bed:"Sofa cum bed", wooden_sofa:"Wooden sofa", sectional:"Sectional", sofa_bed:"Sofa bed", loveseat:"Loveseat", custom:"Custom design", other:"Other" };
  let next = null, previous = null, allCustomers = [], editingId = null, searchTimer, canDelete = false;
  const initial = new URLSearchParams(location.search);
  $("#order-search").value = initial.get("search") || "";
  $("#status-filter").value = initial.get("status") || "";
  $("#payment-filter").value = initial.get("payment_status") || "";
  $("#from-date").value = initial.get("date_from") || ""; $("#to-date").value = initial.get("date_to") || "";
  function render(rows) {
    if (!rows.length) return '<div class="empty-state">No orders match these filters.</div>';
    return `<table><thead><tr><th>Order</th><th>Customer / sofa</th><th>Order status</th><th>Payment</th><th>Delivery</th><th>Total</th><th>Actions</th></tr></thead><tbody>${rows.map(o => `<tr><td><span class="order-reference">#SF${String(o.id).padStart(4,"0")}</span><span class="cell-muted">${new Date(o.created_at).toLocaleDateString()}</span></td><td><span class="customer-name">${esc(o.customer_name)}</span><span class="cell-muted sofa-cell">${esc(categories[o.sofa_category] || o.sofa_category)} · Qty ${o.quantity}</span></td><td><select class="status-select" data-status="${o.order_status}" onchange="window.SofaFlowOrder.update(${o.id},'order_status',this.value)">${Object.entries(statuses).map(([value,label]) => `<option value="${value}" ${o.order_status === value ? "selected" : ""}>${label}</option>`).join("")}</select></td><td><select class="payment-select" data-status="${o.payment_status}" onchange="window.SofaFlowOrder.update(${o.id},'payment_status',this.value)">${Object.entries(payments).map(([value,label]) => `<option value="${value}" ${o.payment_status === value ? "selected" : ""}>${label}</option>`).join("")}</select></td><td>${esc(o.expected_delivery_date || "Not scheduled")}</td><td class="order-reference">${money.format(Number(o.total_price || 0))}</td><td><div class="table-actions"><button class="row-edit" type="button" data-edit-order="${o.id}">Edit</button>${canDelete ? `<button class="row-delete" type="button" data-delete-order="${o.id}">Delete</button>` : ""}</div></td></tr>`).join("")}</tbody></table>`;
  }
  async function load(url = null) {
    const params = new URLSearchParams();
    [["search","#order-search"],["status","#status-filter"],["payment_status","#payment-filter"],["date_from","#from-date"],["date_to","#to-date"]].forEach(([key, selector]) => { const value = $(selector).value.trim(); if (value) params.set(key, value); });
    const response = await api(url || `/api/orders/${params.size ? `?${params}` : ""}`); if (!response.ok) return;
    const data = await response.json(), rows = data.results || data; next = data.next; previous = data.previous;
    $("#orders-table").innerHTML = render(rows); $("#order-page-info").textContent = `${rows.length} orders on this page`;
    $("#orders-prev").disabled = !previous; $("#orders-next").disabled = !next;
  }
  async function customersForSelect() {
    let url = "/api/customers/"; allCustomers = [];
    while (url) { const response = await api(url); if (!response.ok) return; const data = await response.json(); allCustomers.push(...(data.results || data)); url = data.next; }
  }
  async function openEditor(id) {
    const response = await api(`/api/orders/${id}/`); if (!response.ok) return toast("Could not open that order.");
    const o = await response.json(); await customersForSelect(); editingId = id;
    $("#record-modal-title").textContent = `Edit order #SF${String(id).padStart(4,"0")}`;
    $("#record-modal-description").textContent = "Update the customer, order details, payment or delivery progress.";
    $("#record-modal-message").textContent = "";
    $("#record-modal-fields").innerHTML = `<label class="edit-label" for="edit-customer">Customer <em>*</em></label><select id="edit-customer" required>${allCustomers.map(c => `<option value="${c.id}" ${Number(c.id) === Number(o.customer) ? "selected" : ""}>${esc(c.name)} — ${esc(c.phone)}</option>`).join("")}</select><div class="form-row"><div><label class="edit-label" for="edit-category">Sofa type</label><select id="edit-category">${Object.entries(categories).map(([value,label]) => `<option value="${value}" ${o.sofa_category === value ? "selected" : ""}>${label}</option>`).join("")}</select></div><div><label class="edit-label" for="edit-quantity">Quantity</label><input id="edit-quantity" type="number" min="1" required value="${Number(o.quantity)}"></div></div><label class="edit-label" for="edit-notes">Specifications and notes</label><textarea id="edit-notes">${esc(o.customization || "")}</textarea><div class="form-row"><div><label class="edit-label" for="edit-price">Total price</label><input id="edit-price" type="number" min="0" step="0.01" required value="${Number(o.total_price)}"></div><div><label class="edit-label" for="edit-delivery">Expected delivery</label><input id="edit-delivery" type="date" value="${esc(o.expected_delivery_date || "")}"></div></div><div class="form-row"><div><label class="edit-label" for="edit-status">Order status</label><select id="edit-status">${Object.entries(statuses).map(([value,label]) => `<option value="${value}" ${o.order_status === value ? "selected" : ""}>${label}</option>`).join("")}</select></div><div><label class="edit-label" for="edit-payment">Payment status</label><select id="edit-payment">${Object.entries(payments).map(([value,label]) => `<option value="${value}" ${o.payment_status === value ? "selected" : ""}>${label}</option>`).join("")}</select></div></div>`;
    $("#record-modal").classList.add("open"); $("#record-modal").setAttribute("aria-hidden", "false");
  }
  async function update(id, field, value) {
    const response = await api(`/api/orders/${id}/`, { method:"PATCH", headers:{"Content-Type":"application/json"}, body:JSON.stringify({[field]:value}) });
    if (response.ok) { toast(`Order #SF${String(id).padStart(4,"0")} updated.`); load(); } else toast("Could not update this order.");
  }
  async function deleteOrder(id) {
    const reference = `#SF${String(id).padStart(4,"0")}`;
    if (!confirm(`Permanently delete order ${reference}? This cannot be undone.`)) return;
    const response = await api(`/api/orders/${id}/`, { method:"DELETE" });
    if (response.status === 204) { toast(`Order ${reference} deleted.`); load(); return; }
    const error = await response.json().catch(() => ({})); toast(error.detail || `Could not delete order ${reference}.`);
  }
  window.SofaFlowOrder = { update };
  $("#orders-table").addEventListener("click", event => { const remove = event.target.closest("[data-delete-order]"); if (remove) return deleteOrder(remove.dataset.deleteOrder); const button = event.target.closest("[data-edit-order]"); if (button) openEditor(button.dataset.editOrder); });
  $("#record-modal-form").addEventListener("submit", async event => {
    event.preventDefault(); const button = $("#record-modal-submit"); button.disabled = true;
    const payload = { customer:Number($("#edit-customer").value), sofa_category:$("#edit-category").value, quantity:Number($("#edit-quantity").value), customization:$("#edit-notes").value.trim(), total_price:$("#edit-price").value, expected_delivery_date:$("#edit-delivery").value || null, order_status:$("#edit-status").value, payment_status:$("#edit-payment").value };
    const response = await api(`/api/orders/${editingId}/`, { method:"PATCH", headers:{"Content-Type":"application/json"}, body:JSON.stringify(payload) }); button.disabled = false;
    if (!response.ok) { $("#record-modal-message").textContent = "Could not save. Check the fields and your account role."; return; }
    $("#record-modal-close").click(); toast("Order details saved."); load();
  });
  $("#order-search").addEventListener("input", () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => load(), 260); });
  ["status-filter","payment-filter","from-date","to-date"].forEach(id => $(`#${id}`).addEventListener("change", () => load()));
  $("#orders-prev").onclick = () => previous && load(previous); $("#orders-next").onclick = () => next && load(next);
  api("/api/account/").then(async response => { if (response.ok) canDelete = (await response.json()).can_delete === true; load(); });
})();
