(() => {
  const $ = (selector) => document.querySelector(selector);
  const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
  let access = localStorage.getItem("sofaflow_access") || "";
  let customersNext = null, customersPrev = null, ordersNext = null, ordersPrev = null;
  let allCustomers = null, searchTimer, toastTimer, editingRecord = null;
  const toast = $("#toast"), notice = $("#notification-button");
  const statusLabels = { pending: "Pending", in_progress: "In production", completed: "Ready", delivered: "Delivered" };
  const paymentLabels = { pending: "Pending", partial: "Partial", paid: "Paid" };

  function esc(value) { return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch])); }
  function showToast(text) { toast.textContent = text; toast.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("show"), 2800); }
  function syncAccount() {
    const signedIn = Boolean(access);
    [$("#account"), $("#top-account")].forEach(button => {
      if (!button) return;
      button.title = signedIn ? "Sign out" : "Staff sign in";
      button.onclick = () => {
        if (!signedIn) { location.href = "/login/"; return; }
        localStorage.removeItem("sofaflow_access"); localStorage.removeItem("sofaflow_refresh"); location.href = "/login/";
      };
    });
  }
  async function api(url, options = {}) {
    const send = () => fetch(url, { ...options, headers: { ...(options.headers || {}), ...(access ? { Authorization: `Bearer ${access}` } : {}) } });
    let response = await send();
    if (response.status === 401) {
      const refresh = localStorage.getItem("sofaflow_refresh");
      if (refresh) {
        const refreshed = await fetch("/api/auth/token/refresh/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refresh }) });
        if (refreshed.ok) { access = (await refreshed.json()).access; localStorage.setItem("sofaflow_access", access); response = await send(); }
        else { localStorage.removeItem("sofaflow_access"); localStorage.removeItem("sofaflow_refresh"); access = ""; syncAccount(); location.href = "/login/"; }
      } else { location.href = "/login/"; }
    }
    if (response.status === 403) showToast("This account needs the Staff or Admin role.");
    return response;
  }
  const jsonOptions = { headers: { "Content-Type": "application/json" } };

  function setDate() {
    const now = new Date();
    $("#today-label").textContent = new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(now);
  }
  function drawChart(points = []) {
    const max = Math.max(4, ...points.map(p => p.count));
    const width = 700, height = 170, inset = 12;
    const coords = points.map((p, index) => ({ x: points.length < 2 ? width / 2 : inset + index * (width - inset * 2) / (points.length - 1), y: height - inset - ((p.count / max) * (height - inset * 2)) }));
    const line = coords.map((p, i) => `${i ? "L" : "M"}${p.x},${p.y}`).join(" ");
    $("#chart-line").setAttribute("d", line);
    $("#chart-area").setAttribute("d", coords.length ? `${line} L${coords.at(-1).x},${height} L${coords[0].x},${height} Z` : "");
    $("#chart-dots").innerHTML = coords.map((p, i) => `<circle class="chart-dot" cx="${p.x}" cy="${p.y}" r="4"><title>${points[i].count} orders</title></circle>`).join("");
    $("#chart-labels").innerHTML = points.map(p => `<span>${new Intl.DateTimeFormat("en", { weekday: "short" }).format(new Date(`${p.date}T12:00:00`))}</span>`).join("");
  }
  async function loadSummary() {
    const response = await api("/api/dashboard/summary/"); if (!response.ok) return;
    const data = await response.json(), counts = data.orders_by_status;
    $("#count-orders").textContent = data.orders;
    $("#customer-total").textContent = `${data.customers} ${data.customers === 1 ? "customer" : "customers"}`;
    $("#nav-order-count").textContent = data.orders;
    $("#count-progress").textContent = counts.in_progress;
    $("#count-ready").textContent = counts.completed;
    $("#count-revenue").textContent = money.format(Number(data.paid_revenue || 0));
    $("#donut-total").textContent = data.orders;
    $("#legend-progress").textContent = counts.in_progress;
    $("#legend-ready").textContent = counts.completed;
    $("#legend-delivered").textContent = counts.delivered;
    $("#legend-pending").textContent = counts.pending;
    $("#payment-followup").textContent = data.orders_awaiting_payment;
    const total = Math.max(1, Number(data.orders));
    const parts = [counts.in_progress, counts.completed, counts.delivered, counts.pending].map(Number);
    const colors = ["#89966A", "#D9AD70", "#C87952", "#C8B8A8"];
    let stop = 0;
    const gradient = parts.map((value, i) => { const start = stop; stop += value / total * 100; return `${colors[i]} ${start}% ${stop}%`; }).join(",");
    $("#status-donut").style.background = `conic-gradient(${gradient || "#e7ded5 0 100%"})`;
    drawChart(data.weekly_orders || []);
  }
  async function loadAllCustomers() {
    if (allCustomers) return;
    let url = "/api/customers/"; allCustomers = [];
    while (url) { const response = await api(url); if (!response.ok) break; const data = await response.json(); allCustomers.push(...(data.results || data)); url = data.next; }
    const select = $("#order-customer"), selected = select.value;
    select.innerHTML = '<option value="">Choose a customer…</option>' + allCustomers.map(c => `<option value="${c.id}">${esc(c.name)} — ${esc(c.phone)}</option>`).join("");
    if (selected) select.value = selected;
  }
  async function loadCustomers(url = null) {
    const query = new URLSearchParams(), search = $("#customer-search").value.trim(); if (search) query.set("search", search);
    const response = await api(url || `/api/customers/${query.size ? `?${query}` : ""}`); if (!response.ok) return;
    const data = await response.json(), rows = data.results || data; customersNext = data.next; customersPrev = data.previous;
    $("#customers-list").innerHTML = rows.length ? `<table class="customer-table"><thead><tr><th>Customer</th><th>Contact details</th><th>Orders</th><th>Actions</th></tr></thead><tbody>${rows.map(c => `<tr><td><span class="customer-name">${esc(c.name)}</span><span class="cell-muted">Added ${new Date(c.created_at).toLocaleDateString()}</span></td><td class="customer-contact">${esc(c.phone)}${c.email ? `<span class="cell-muted">${esc(c.email)}</span>` : ""}</td><td><span class="customer-orders">${Number(c.orders_count || 0)} orders</span></td><td><div class="table-actions"><a class="history" href="#" data-history="${c.id}">History</a><button class="row-edit" type="button" data-edit-customer="${c.id}">Edit</button></div></td></tr>`).join("")}</tbody></table>` : '<div class="empty-state">No customers found. Add your first customer below.</div>';
    $("#customers-prev").disabled = !customersPrev; $("#customers-next").disabled = !customersNext;
    if (!url && allCustomers === null) loadAllCustomers();
  }
  function orderRows(rows, editable) {
    if (!rows.length) return '<div class="empty-state">No orders match these filters. Create an order to get started.</div>';
    const columns = editable ? "<th>Order</th><th>Customer / sofa</th><th>Order status</th><th>Payment</th><th>Delivery</th><th>Total</th><th></th>" : "<th>Order</th><th>Customer / sofa</th><th>Status</th><th>Delivery</th><th>Total</th>";
    return `<table><thead><tr>${columns}</tr></thead><tbody>${rows.map(o => {
      const status = editable ? `<select class="status-select" data-status="${o.order_status}" onchange="window.SofaFlow.updateOrder(${o.id},'order_status',this.value)">${Object.entries(statusLabels).map(([value,label]) => `<option value="${value}" ${o.order_status === value ? "selected" : ""}>${label}</option>`).join("")}</select>` : `<span class="status-select" data-status="${o.order_status}">${statusLabels[o.order_status] || esc(o.order_status)}</span>`;
      const payment = `<select class="payment-select" data-status="${o.payment_status}" onchange="window.SofaFlow.updateOrder(${o.id},'payment_status',this.value)">${Object.entries(paymentLabels).map(([value,label]) => `<option value="${value}" ${o.payment_status === value ? "selected" : ""}>${label}</option>`).join("")}</select>`;
      return `<tr><td><span class="order-reference">#SF${String(o.id).padStart(4,"0")}</span><span class="cell-muted">${new Date(o.created_at).toLocaleDateString()}</span></td><td><span class="customer-name">${esc(o.customer_name)}</span><span class="cell-muted sofa-cell">${esc(o.sofa_category.replaceAll("_"," "))} · Qty ${o.quantity}</span></td><td>${status}</td>${editable ? `<td>${payment}</td>` : ""}<td>${esc(o.expected_delivery_date || "Not scheduled")}</td><td class="order-reference">${money.format(Number(o.total_price || 0))}</td>${editable ? `<td><button class="row-edit" type="button" data-edit-order="${o.id}">Edit details</button></td>` : ""}</tr>`;
    }).join("")}</tbody></table>`;
  }
  async function loadOrders(url = null) {
    const query = new URLSearchParams(), search = $("#order-search").value.trim(), status = $("#status-filter").value, payment = $("#payment-filter").value;
    const from = $("#from-date").value, to = $("#to-date").value;
    if (search) query.set("search", search); if (status) query.set("status", status); if (payment) query.set("payment_status", payment); if (from) query.set("date_from", from); if (to) query.set("date_to", to);
    const response = await api(url || `/api/orders/${query.size ? `?${query}` : ""}`); if (!response.ok) return;
    const data = await response.json(), rows = data.results || data; ordersNext = data.next; ordersPrev = data.previous;
    $("#orders-list-all").innerHTML = orderRows(rows, true);
    $("#order-page-info").textContent = `${rows.length} orders on this page`;
    $("#orders-prev").disabled = !ordersPrev; $("#orders-next").disabled = !ordersNext;
  }
  async function loadRecentOrders() {
    const response = await api("/api/orders/"); if (!response.ok) return;
    const data = await response.json(); $("#orders-list").innerHTML = orderRows((data.results || data).slice(0, 4), false);
  }
  async function updateOrder(id, field, value) {
    const response = await api(`/api/orders/${id}/`, { method: "PATCH", ...jsonOptions, body: JSON.stringify({ [field]: value }) });
    if (response.ok) { showToast(`Order #SF${String(id).padStart(4,"0")} updated.`); loadSummary(); loadOrders(); loadRecentOrders(); }
    else showToast("Could not update this order. Please try again.");
  }
  async function showHistory(id) {
    const [ordersResponse, customerResponse] = await Promise.all([api(`/api/customers/${id}/orders/`), api(`/api/customers/${id}/`)]);
    if (!ordersResponse.ok || !customerResponse.ok) return;
    const orders = await ordersResponse.json(), customer = await customerResponse.json();
    $("#history-title").textContent = `${customer.name} · Order history`;
    $("#history-content").innerHTML = orders.length ? orders.map(o => `<div class="history-item"><div><strong>#SF${String(o.id).padStart(4,"0")} · ${esc(o.sofa_category.replaceAll("_"," "))}</strong><small>${statusLabels[o.order_status] || esc(o.order_status)} · ${esc(o.expected_delivery_date || "No delivery date")}</small></div><span class="history-price">${money.format(Number(o.total_price || 0))}</span></div>`).join("") : '<div class="empty-state">No orders have been created for this customer yet.</div>';
    $("#history-modal").classList.add("open"); $("#history-modal").setAttribute("aria-hidden", "false");
  }
  async function openEditor(type, id) {
    const response = await api(`/api/${type === "customer" ? "customers" : "orders"}/${id}/`);
    if (!response.ok) return showToast("Could not load this record for editing.");
    const record = await response.json();
    if (type === "order") await loadAllCustomers();
    editingRecord = { type, id };
    $("#edit-title").textContent = type === "customer" ? "Edit customer" : `Edit order #SF${String(id).padStart(4,"0")}`;
    $("#edit-description").textContent = type === "customer" ? "Keep the customer’s contact information up to date." : "Update the order details, payment and delivery progress.";
    $("#edit-message").textContent = "";
    if (type === "customer") {
      $("#edit-fields").innerHTML = `<label class="edit-label" for="edit-name">Full name <em>*</em></label><input id="edit-name" maxlength="120" required value="${esc(record.name)}"><div class="form-row"><div><label class="edit-label" for="edit-phone">Phone <em>*</em></label><input id="edit-phone" required value="${esc(record.phone)}"></div><div><label class="edit-label" for="edit-email">Email</label><input id="edit-email" type="email" value="${esc(record.email || "")}"></div></div><label class="edit-label" for="edit-address">Address <em>*</em></label><textarea id="edit-address" required>${esc(record.address)}</textarea>`;
    } else {
      const customerOptions = allCustomers.map(c => `<option value="${c.id}" ${Number(record.customer) === Number(c.id) ? "selected" : ""}>${esc(c.name)} — ${esc(c.phone)}</option>`).join("");
      const categories = { sectional:"Sectional", sofa_bed:"Sofa bed", recliner:"Recliner", loveseat:"Loveseat", custom:"Custom design" };
      $("#edit-fields").innerHTML = `<label class="edit-label" for="edit-order-customer">Customer <em>*</em></label><select id="edit-order-customer" required>${customerOptions}</select><div class="form-row"><div><label class="edit-label" for="edit-category">Sofa type <em>*</em></label><select id="edit-category">${Object.entries(categories).map(([value,label]) => `<option value="${value}" ${record.sofa_category === value ? "selected" : ""}>${label}</option>`).join("")}</select></div><div><label class="edit-label" for="edit-quantity">Quantity <em>*</em></label><input id="edit-quantity" type="number" min="1" required value="${Number(record.quantity)}"></div></div><label class="edit-label" for="edit-customization">Specifications and notes</label><textarea id="edit-customization">${esc(record.customization || "")}</textarea><div class="form-row"><div><label class="edit-label" for="edit-price">Total price <em>*</em></label><div class="input-prefix"><span>₹</span><input id="edit-price" type="number" min="0" step="0.01" required value="${Number(record.total_price)}"></div></div><div><label class="edit-label" for="edit-delivery">Expected delivery</label><input id="edit-delivery" type="date" value="${esc(record.expected_delivery_date || "")}"></div></div><div class="form-row"><div><label class="edit-label" for="edit-status">Order status</label><select id="edit-status">${Object.entries(statusLabels).map(([value,label]) => `<option value="${value}" ${record.order_status === value ? "selected" : ""}>${label}</option>`).join("")}</select></div><div><label class="edit-label" for="edit-payment">Payment status</label><select id="edit-payment">${Object.entries(paymentLabels).map(([value,label]) => `<option value="${value}" ${record.payment_status === value ? "selected" : ""}>${label}</option>`).join("")}</select></div></div>`;
    }
    $("#edit-modal").classList.add("open"); $("#edit-modal").setAttribute("aria-hidden", "false");
    setTimeout(() => $("#edit-fields input, #edit-fields select, #edit-fields textarea")?.focus(), 60);
  }
  function closeEditor() { $("#edit-modal").classList.remove("open"); $("#edit-modal").setAttribute("aria-hidden", "true"); editingRecord = null; }
  function downloadReport() {
    api("/api/orders/?page_size=100").then(async response => {
      if (!response.ok) return showToast("Could not prepare the order report.");
      let data = await response.json(), rows = [...(data.results || data)], next = data.next;
      while (next) { const page = await api(next); if (!page.ok) break; const content = await page.json(); rows.push(...(content.results || content)); next = content.next; }
      const quote = value => `"${String(value ?? "").replaceAll('"','""')}"`;
      const csv = ["Order,Customer,Phone,Sofa type,Quantity,Order status,Payment status,Delivery date,Total price", ...rows.map(o => [o.id,o.customer_name,o.customer_phone,o.sofa_category,o.quantity,statusLabels[o.order_status],paymentLabels[o.payment_status],o.expected_delivery_date,o.total_price].map(quote).join(","))].join("\r\n");
      const link = document.createElement("a"); link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); link.download = "sofaflow-orders.csv"; link.click(); URL.revokeObjectURL(link.href); showToast("Your order report is ready.");
    });
  }
  window.SofaFlow = { updateOrder };
  syncAccount(); setDate();
  $("#customers-list").addEventListener("click", event => {
    const edit = event.target.closest("[data-edit-customer]"); if (edit) return openEditor("customer", edit.dataset.editCustomer);
    const link = event.target.closest("[data-history]"); if (link) { event.preventDefault(); showHistory(link.dataset.history); }
  });
  $("#orders-list-all").addEventListener("click", event => { const edit = event.target.closest("[data-edit-order]"); if (edit) openEditor("order", edit.dataset.editOrder); });
  $("#edit-record-form").addEventListener("submit", async event => {
    event.preventDefault(); if (!editingRecord) return;
    const { type, id } = editingRecord, button = $("#edit-submit"); button.disabled = true; $("#edit-message").textContent = "Saving changes…";
    let payload;
    if (type === "customer") payload = { name: $("#edit-name").value.trim(), phone: $("#edit-phone").value.trim(), email: $("#edit-email").value.trim(), address: $("#edit-address").value.trim() };
    else payload = { customer: Number($("#edit-order-customer").value), sofa_category: $("#edit-category").value, quantity: Number($("#edit-quantity").value), customization: $("#edit-customization").value.trim(), total_price: $("#edit-price").value, expected_delivery_date: $("#edit-delivery").value || null, order_status: $("#edit-status").value, payment_status: $("#edit-payment").value };
    const response = await api(`/api/${type === "customer" ? "customers" : "orders"}/${id}/`, { method: "PATCH", ...jsonOptions, body: JSON.stringify(payload) });
    button.disabled = false;
    if (!response.ok) { $("#edit-message").textContent = "Could not save changes. Check the fields and your account role."; return; }
    closeEditor(); showToast(type === "customer" ? "Customer details updated." : `Order #SF${String(id).padStart(4,"0")} updated.`);
    if (type === "customer") { allCustomers = null; loadCustomers(); loadSummary(); }
    else { loadOrders(); loadRecentOrders(); loadSummary(); }
  });
  $("#edit-close").onclick = closeEditor;
  $("#edit-modal").addEventListener("click", event => { if (event.target === $("#edit-modal")) closeEditor(); });
  $("#customer-form").addEventListener("submit", async event => {
    event.preventDefault(); const form = event.currentTarget;
    const payload = { name: $("#customer-name").value.trim(), phone: $("#customer-phone").value.trim(), email: $("#customer-email").value.trim(), address: $("#customer-address").value.trim() };
    const response = await api("/api/customers/", { method: "POST", ...jsonOptions, body: JSON.stringify(payload) });
    $("#customer-message").textContent = response.ok ? "Customer saved successfully." : "Could not save customer. Check the details and your account role.";
    if (response.ok) { form.reset(); allCustomers = null; showToast("Customer added to your directory."); loadCustomers(); loadSummary(); }
  });
  $("#order-form").addEventListener("submit", async event => {
    event.preventDefault(); const form = event.currentTarget;
    const payload = { customer: Number($("#order-customer").value), sofa_category: $("#sofa-category").value, customization: $("#customization").value.trim(), quantity: Number($("#order-quantity").value), total_price: $("#total-price").value, expected_delivery_date: $("#delivery-date").value || null };
    const response = await api("/api/orders/", { method: "POST", ...jsonOptions, body: JSON.stringify(payload) });
    $("#order-message").textContent = response.ok ? "Order created successfully." : "Could not create order. Check the required fields and your account role.";
    if (response.ok) { form.reset(); $("#order-quantity").value = "1"; showToast("Your new order is in the order book."); loadOrders(); loadRecentOrders(); loadSummary(); }
  });
  $("#customer-search").addEventListener("input", () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => loadCustomers(), 280); });
  $("#order-search").addEventListener("input", () => { $("#global-search").value = $("#order-search").value; clearTimeout(searchTimer); searchTimer = setTimeout(() => loadOrders(), 280); });
  $("#global-search").addEventListener("input", () => { $("#order-search").value = $("#global-search").value; clearTimeout(searchTimer); searchTimer = setTimeout(() => loadOrders(), 280); });
  ["status-filter", "payment-filter", "from-date", "to-date"].forEach(id => $(`#${id}`).addEventListener("change", () => loadOrders()));
  $("#customers-prev").onclick = () => customersPrev && loadCustomers(customersPrev); $("#customers-next").onclick = () => customersNext && loadCustomers(customersNext);
  $("#orders-prev").onclick = () => ordersPrev && loadOrders(ordersPrev); $("#orders-next").onclick = () => ordersNext && loadOrders(ordersNext);
  $("#history-close").onclick = () => { $("#history-modal").classList.remove("open"); $("#history-modal").setAttribute("aria-hidden", "true"); };
  $("#history-modal").addEventListener("click", event => { if (event.target === $("#history-modal")) $("#history-close").click(); });
  notice.onclick = () => showToast(`${$("#payment-followup").textContent} orders have a balance or payment pending.`);
  $("#export-orders").addEventListener("click", downloadReport);
  const closeMobileMenu = () => { $("#sidebar").classList.remove("open"); $("#nav-backdrop").classList.remove("open"); };
  $("#mobile-menu").onclick = () => { $("#sidebar").classList.toggle("open"); $("#nav-backdrop").classList.toggle("open"); };
  $("#nav-backdrop").onclick = closeMobileMenu;
  document.querySelectorAll(".nav-link").forEach(link => link.addEventListener("click", () => { document.querySelectorAll(".nav-link").forEach(item => item.classList.remove("active")); link.classList.add("active"); closeMobileMenu(); }));
  if (!access) { location.replace("/login/"); return; }
  loadSummary(); loadCustomers(); loadOrders(); loadRecentOrders();
})();
