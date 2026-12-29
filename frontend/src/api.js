export function setupSofaFlow() {
  let access = localStorage.getItem('sofaflow_access') || '';
  let toastTimer;
  const toast = text => {
    const element = document.getElementById('toast');
    if (!element) return;
    element.textContent = text;
    element.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => element.classList.remove('show'), 2800);
  };
  const api = async (url, options = {}) => {
    const send = () => fetch(url, { ...options, headers: { ...(options.headers || {}), ...(access ? { Authorization: `Bearer ${access}` } : {}) } });
    let response = await send();
    if (response.status === 401) {
      const refresh = localStorage.getItem('sofaflow_refresh');
      if (!refresh) { location.href = '/login/'; return response; }
      const refreshed = await fetch('/api/auth/token/refresh/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh }) });
      if (!refreshed.ok) { localStorage.removeItem('sofaflow_access'); localStorage.removeItem('sofaflow_refresh'); location.href = '/login/'; return response; }
      access = (await refreshed.json()).access;
      localStorage.setItem('sofaflow_access', access);
      response = await send();
    }
    if (response.status === 403) toast('This account needs the Staff or Admin role.');
    return response;
  };
  const signOut = () => { localStorage.removeItem('sofaflow_access'); localStorage.removeItem('sofaflow_refresh'); location.href = '/login/'; };
  window.SofaFlow = { api, toast, signOut, money: new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }), esc: value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])) };
  return Boolean(access);
}
