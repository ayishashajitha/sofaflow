(() => {
  const $ = selector => document.querySelector(selector), { api, toast, money, esc } = window.SofaFlow;
  const states = { pending:"Pending", in_progress:"In production", completed:"Ready", delivered:"Delivered" };
  let next = null, previous = null, searchTimer, editingId = null, canDelete = false;
  function render(rows) {
    if (!rows.length) return '<div class="empty-state">No customers found. Add your first customer below.</div>';
    return `<table class="customer-table"><thead><tr><th>Customer</th><th>Contact details</th><th>Orders</th><th>Actions</th></tr></thead><tbody>${rows.map(c => { const orderCount = Number(c.orders_count || 0); return `<tr><td><span class="customer-name">${esc(c.name)}</span><span class="cell-muted">Added ${new Date(c.created_at).toLocaleDateString()}</span></td><td class="customer-contact">${esc(c.phone)}${c.email ? `<span class="cell-muted">${esc(c.email)}</span>` : ""}</td><td><span class="customer-orders">${orderCount} orders</span></td><td><div class="table-actions"><button class="history history-button" type="button" data-history="${c.id}">History</button><button class="row-edit" type="button" data-edit-customer="${c.id}">Edit</button>${canDelete ? `<button class="row-delete" type="button" data-delete-customer="${c.id}" data-name="${esc(c.name)}" ${orderCount ? 'disabled title="Delete this customer’s orders first."' : ""}>Delete</button>` : ""}</div></td></tr>`; }).join("")}</tbody></table>`;
  }
  async function load(url = null) {
    const q = new URLSearchParams(), search = $("#customer-search").value.trim(); if (search) q.set("search", search);
    const response = await api(url || `/api/customers/${q.size ? `?${q}` : ""}`); if (!response.ok) return;
    const data = await response.json(), rows = data.results || data; next = data.next; previous = data.previous;
    $("#customers-table").innerHTML = render(rows); $("#customer-total").textContent = `${rows.length} customers on this page`;
    $("#customers-prev").disabled = !previous; $("#customers-next").disabled = !next;
  }
  async function openEditor(id) {
    const response = await api(`/api/customers/${id}/`); if (!response.ok) return toast("Could not open that customer.");
    const c = await response.json(); editingId = id; $("#record-modal-title").textContent = "Edit customer";
    $("#record-modal-description").textContent = "Keep this customer’s contact details up to date."; $("#record-modal-message").textContent = "";
    $("#record-modal-fields").innerHTML = `<label class="edit-label" for="edit-customer-name">Full name <em>*</em></label><input id="edit-customer-name" maxlength="120" required value="${esc(c.name)}"><div class="form-row"><div><label class="edit-label" for="edit-customer-phone">Phone <em>*</em></label><input id="edit-customer-phone" required value="${esc(c.phone)}"></div><div><label class="edit-label" for="edit-customer-email">Email</label><input id="edit-customer-email" type="email" value="${esc(c.email || "")}"></div></div><label class="edit-label" for="edit-customer-address">Address <em>*</em></label><textarea id="edit-customer-address" required>${esc(c.address)}</textarea>`;
    $("#record-modal").classList.add("open"); $("#record-modal").setAttribute("aria-hidden", "false");
  }
  async function showHistory(id) {
    const [ordersResponse, customerResponse] = await Promise.all([api(`/api/customers/${id}/orders/`), api(`/api/customers/${id}/`)]);
    if (!ordersResponse.ok || !customerResponse.ok) return;
    const orders = await ordersResponse.json(), customer = await customerResponse.json();
    $("#history-title").textContent = `${customer.name} · Order history`;
    $("#history-content").innerHTML = orders.length ? orders.map(o => `<div class="history-item"><div><strong>#SF${String(o.id).padStart(4,"0")} · ${esc(o.sofa_category.replaceAll("_"," "))}</strong><small>${states[o.order_status] || esc(o.order_status)} · ${esc(o.expected_delivery_date || "No delivery date")}</small></div><span class="history-price">${money.format(Number(o.total_price || 0))}</span></div>`).join("") : '<div class="empty-state">No orders have been created for this customer yet.</div>';
    $("#history-modal").classList.add("open"); $("#history-modal").setAttribute("aria-hidden", "false");
  }
  async function deleteCustomer(id, name) {
    if (!confirm(`Permanently delete ${name}? Customers with orders cannot be deleted.`)) return;
    const response = await api(`/api/customers/${id}/`, { method:"DELETE" });
    if (response.status === 204) { toast("Customer deleted."); load(); return; }
    const error = await response.json().catch(() => ({})); toast(error.detail || "Could not delete this customer.");
  }
  $("#customers-table").addEventListener("click", event => {
    const edit = event.target.closest("[data-edit-customer]"); if (edit) return openEditor(edit.dataset.editCustomer);
    const history = event.target.closest("[data-history]"); if (history) showHistory(history.dataset.history);
    const remove = event.target.closest("[data-delete-customer]"); if (remove) deleteCustomer(remove.dataset.deleteCustomer, remove.dataset.name);
  });
  $("#record-modal-form").addEventListener("submit", async event => {
    event.preventDefault(); const button = $("#record-modal-submit"); button.disabled = true;
    const payload = { name:$("#edit-customer-name").value.trim(), phone:$("#edit-customer-phone").value.trim(), email:$("#edit-customer-email").value.trim(), address:$("#edit-customer-address").value.trim() };
    const response = await api(`/api/customers/${editingId}/`, { method:"PATCH", headers:{"Content-Type":"application/json"}, body:JSON.stringify(payload) }); button.disabled = false;
    if (!response.ok) { $("#record-modal-message").textContent = "Could not save. Check the details and your account role."; return; }
    $("#record-modal-close").click(); toast("Customer details saved."); load();
  });
  $("#customer-form").addEventListener("submit", async event => {
    event.preventDefault(); const form = event.currentTarget, payload = { name:$("#customer-name").value.trim(), phone:$("#customer-phone").value.trim(), email:$("#customer-email").value.trim(), address:$("#customer-address").value.trim() };
    const response = await api("/api/customers/", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(payload) });
    $("#customer-message").textContent = response.ok ? "Customer saved successfully." : "Could not save customer. Check the details and your account role.";
    if (response.ok) { form.reset(); toast("Customer added to your directory."); load(); }
  });
  $("#customer-search").addEventListener("input", () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => load(), 260); });
  $("#customers-prev").onclick = () => previous && load(previous); $("#customers-next").onclick = () => next && load(next);
  api("/api/account/").then(async response => { if (response.ok) canDelete = (await response.json()).can_delete === true; load(); });
})();
