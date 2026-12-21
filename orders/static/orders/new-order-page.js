(() => {
  const $ = selector => document.querySelector(selector), { api, toast } = window.SofaFlow;
  async function loadCustomers() {
    let url = "/api/customers/", customers = [];
    while (url) { const response = await api(url); if (!response.ok) return; const data = await response.json(); customers.push(...(data.results || data)); url = data.next; }
    const select = $("#order-customer");
    select.innerHTML = customers.length ? '<option value="">Choose a customer…</option>' + customers.map(c => `<option value="${c.id}">${window.SofaFlow.esc(c.name)} — ${window.SofaFlow.esc(c.phone)}</option>`).join("") : '<option value="">No customers yet — add a customer first</option>';
  }
  $("#order-form").addEventListener("submit", async event => {
    event.preventDefault(); const form = event.currentTarget, button = form.querySelector("button[type=submit]"); button.disabled = true; $("#order-message").textContent = "Saving order…";
    const payload = { customer:Number($("#order-customer").value), sofa_category:$("#sofa-category").value, customization:$("#customization").value.trim(), quantity:Number($("#order-quantity").value), total_price:$("#total-price").value, expected_delivery_date:$("#delivery-date").value || null };
    const response = await api("/api/orders/", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(payload) }); button.disabled = false;
    if (!response.ok) { $("#order-message").textContent = "Could not create the order. Check the required fields and your account role."; return; }
    const order = await response.json(); $("#order-message").textContent = `Order #SF${String(order.id).padStart(4,"0")} created successfully.`;
    form.reset(); $("#order-quantity").value = "1"; toast("New order saved to the order book.");
  });
  const date = $("#delivery-date"); date.min = new Date().toISOString().slice(0,10);
  loadCustomers();
})();
