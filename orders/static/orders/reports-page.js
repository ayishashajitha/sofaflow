(() => {
  const $ = selector => document.querySelector(selector), { api, toast, money, esc } = window.SofaFlow;
  const colors = ["#89966A", "#D9AD70", "#C87952", "#C8B8A8"], stateNames = ["in_progress","completed","delivered","pending"], statusLabels = { pending:"Pending", in_progress:"In production", completed:"Ready for delivery", delivered:"Delivered" }, paymentLabels = { pending:"Pending", partial:"Partial", paid:"Paid" };
  function draw(points) {
    const max = Math.max(4, ...points.map(p => Number(p.count))), w = 700, h = 170, pad = 12;
    const coords = points.map((p,i) => ({ x:points.length < 2 ? w/2 : pad + i*(w-pad*2)/(points.length-1), y:h-pad-(Number(p.count)/max)*(h-pad*2) }));
    const line = coords.map((p,i) => `${i ? "L" : "M"}${p.x},${p.y}`).join(" ");
    $("#report-chart-line").setAttribute("d", line);
    $("#report-chart-area").setAttribute("d", coords.length ? `${line} L${coords.at(-1).x},${h} L${coords[0].x},${h} Z` : "");
    $("#report-chart-dots").innerHTML = coords.map((p,i) => `<circle class="chart-dot" cx="${p.x}" cy="${p.y}" r="4"><title>${points[i].count} orders</title></circle>`).join("");
    $("#report-chart-labels").innerHTML = points.map(p => `<span>${new Intl.DateTimeFormat("en", { weekday:"short" }).format(new Date(`${p.date}T12:00:00`))}</span>`).join("");
  }
  async function load() {
    const response = await api("/api/dashboard/summary/"); if (!response.ok) return;
    const d = await response.json(), s = d.orders_by_status;
    $("#report-orders").textContent = d.orders; $("#report-customers").textContent = d.customers;
    $("#report-revenue").textContent = money.format(Number(d.paid_revenue || 0)); $("#report-followups").textContent = d.orders_awaiting_payment;
    $("#report-donut-total").textContent = d.orders;
    [["report-progress",s.in_progress],["report-ready",s.completed],["report-delivered",s.delivered],["report-pending",s.pending]].forEach(([id,value]) => { $(`#${id}`).textContent = value; });
    const total = Math.max(1, Number(d.orders)); let stop = 0;
    const gradient = stateNames.map((name,index) => { const start = stop; stop += Number(s[name] || 0) / total * 100; return `${colors[index]} ${start}% ${stop}%`; }).join(",");
    $("#report-donut").style.background = `conic-gradient(${gradient || "#e7ded5 0 100%"})`;
    draw(d.weekly_orders || []);
  }
  async function exportOrders() {
    let url = "/api/orders/", rows = [];
    while (url) { const response = await api(url); if (!response.ok) return toast("Could not prepare the order report."); const data = await response.json(); rows.push(...(data.results || data)); url = data.next; }
    const quote = value => `"${String(value ?? "").replaceAll('"','""')}"`;
    const csv = ["Order,Customer,Phone,Sofa type,Quantity,Order status,Payment status,Delivery date,Total price", ...rows.map(o => [o.id,o.customer_name,o.customer_phone,o.sofa_category,o.quantity,statusLabels[o.order_status],paymentLabels[o.payment_status],o.expected_delivery_date,o.total_price].map(quote).join(","))].join("\r\n");
    const link = document.createElement("a"); link.href = URL.createObjectURL(new Blob([csv], { type:"text/csv;charset=utf-8" })); link.download = "sofaflow-orders.csv"; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1000); toast("Your order report is ready.");
  }
  $("#export-orders").addEventListener("click", exportOrders); load();
})();
