(() => {
  const $ = selector => document.querySelector(selector);
  let access = localStorage.getItem("sofaflow_access") || "";
  let toastTimer;
  const toast = text => { $("#toast").textContent = text; $("#toast").classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => $("#toast").classList.remove("show"), 2800); };
  const api = async (url, options = {}) => {
    const send = () => fetch(url, { ...options, headers: { ...(options.headers || {}), ...(access ? { Authorization: `Bearer ${access}` } : {}) } });
    let response = await send();
    if (response.status === 401) {
      const refresh = localStorage.getItem("sofaflow_refresh");
      if (!refresh) { location.href = "/login/"; return response; }
      const refreshed = await fetch("/api/auth/token/refresh/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refresh }) });
      if (!refreshed.ok) { localStorage.removeItem("sofaflow_access"); localStorage.removeItem("sofaflow_refresh"); location.href = "/login/"; return response; }
      access = (await refreshed.json()).access; localStorage.setItem("sofaflow_access", access); response = await send();
    }
    if (response.status === 403) toast("This account needs the Staff or Admin role.");
    return response;
  };
  const signOut = () => { localStorage.removeItem("sofaflow_access"); localStorage.removeItem("sofaflow_refresh"); location.href = "/login/"; };
  const now = new Date(); $("#today-label").textContent = new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(now);
  if (!access) { location.replace("/login/"); return; }
  [$("#account"), $("#top-account")].forEach(button => { button.onclick = signOut; });
  const path = location.pathname;
  document.querySelectorAll(".nav-link").forEach(link => {
    const active = link.dataset.route === path;
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page");
  });
  const closeMenu = () => { $("#sidebar").classList.remove("open"); $("#nav-backdrop").classList.remove("open"); };
  $("#mobile-menu").onclick = () => { $("#sidebar").classList.toggle("open"); $("#nav-backdrop").classList.toggle("open"); };
  $("#nav-backdrop").onclick = closeMenu;
  document.querySelectorAll(".nav-link").forEach(link => link.addEventListener("click", closeMenu));
  $("#global-search").addEventListener("keydown", event => { if (event.key === "Enter") { event.preventDefault(); const query = event.currentTarget.value.trim(); if (query) location.href = `/orders/?search=${encodeURIComponent(query)}`; } });
  document.addEventListener("keydown", event => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") { event.preventDefault(); $("#global-search").focus(); } });
  $("#record-modal-close").onclick = () => { $("#record-modal").classList.remove("open"); $("#record-modal").setAttribute("aria-hidden", "true"); };
  $("#record-modal").addEventListener("click", event => { if (event.target === $("#record-modal")) $("#record-modal-close").click(); });
  $("#history-close").onclick = () => { $("#history-modal").classList.remove("open"); $("#history-modal").setAttribute("aria-hidden", "true"); };
  $("#history-modal").addEventListener("click", event => { if (event.target === $("#history-modal")) $("#history-close").click(); });
  api("/api/account/").then(async response => {
    if (!response.ok) return;
    const account = await response.json();
    const adminOnlySettings = document.querySelector("#settings-user-management");
    const isAdmin = account.role === "Admin";
    if (adminOnlySettings) adminOnlySettings.hidden = !isAdmin;
    const username = account.username || "Store team", initial = username.slice(0, 1).toUpperCase();
    $("#sidebar-username").textContent = username; $("#sidebar-role").textContent = account.role === "Admin" ? "Administrator" : "Staff account";
    $("#top-username").textContent = username; $("#sidebar-avatar").textContent = initial; $("#top-avatar").textContent = initial;
    $("#role-pill").textContent = account.role; $("#role-pill").classList.add(account.role === "Admin" ? "role-admin" : "role-staff");
    $("#role-pill").title = account.role === "Admin" ? "Admin: can view, create, update and delete orders. Customers with orders are protected." : "Staff: can view, create and update records; deleting is restricted to Admins.";
    $("#role-pill").onclick = () => toast(account.role === "Admin" ? "Admin access: full order control. Customers with order history are protected from deletion." : "Staff access: view, create and update. Deleting is restricted to Admins.");
    document.body.dataset.role = account.role.toLowerCase();
    const count = await api("/api/dashboard/summary/"); if (count.ok) $("#nav-order-count").textContent = (await count.json()).orders;
  });
  window.SofaFlow = { api, toast, signOut, money: new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }), esc: value => String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch])) };
})();
