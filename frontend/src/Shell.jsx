import { useEffect } from 'react';

export default function Shell() {
  useEffect(() => {
    const $ = selector => document.querySelector(selector);
    const signOut = window.SofaFlow.signOut;
    const today = $('#today-label');
    if (today) today.textContent = new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date());
    const path = location.pathname;
    document.querySelectorAll('.nav-link').forEach(link => {
      const active = link.dataset.route === path;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      link.addEventListener('click', () => { $('#sidebar')?.classList.remove('open'); $('#nav-backdrop')?.classList.remove('open'); });
    });
    const closeMenu = () => { $('#sidebar')?.classList.remove('open'); $('#nav-backdrop')?.classList.remove('open'); };
    $('#mobile-menu')?.addEventListener('click', () => { $('#sidebar')?.classList.toggle('open'); $('#nav-backdrop')?.classList.toggle('open'); });
    $('#nav-backdrop')?.addEventListener('click', closeMenu);
    $('#account')?.addEventListener('click', signOut);
    $('#top-account')?.addEventListener('click', signOut);
    $('#global-search')?.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); const query = event.currentTarget.value.trim(); if (query) location.href = `/orders/?search=${encodeURIComponent(query)}`; } });
    const shortcuts = event => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); $('#global-search')?.focus(); } };
    document.addEventListener('keydown', shortcuts);
    $('#record-modal-close')?.addEventListener('click', () => { $('#record-modal')?.classList.remove('open'); $('#record-modal')?.setAttribute('aria-hidden', 'true'); });
    $('#record-modal')?.addEventListener('click', event => { if (event.target === $('#record-modal')) $('#record-modal-close')?.click(); });
    $('#history-close')?.addEventListener('click', () => { $('#history-modal')?.classList.remove('open'); $('#history-modal')?.setAttribute('aria-hidden', 'true'); });
    $('#history-modal')?.addEventListener('click', event => { if (event.target === $('#history-modal')) $('#history-close')?.click(); });
    window.SofaFlow.api('/api/account/').then(async response => {
      if (!response.ok) return;
      const account = await response.json();
      const username = account.username || 'Store team';
      const initial = username.slice(0, 1).toUpperCase();
      if ($('#sidebar-username')) $('#sidebar-username').textContent = username;
      if ($('#sidebar-role')) $('#sidebar-role').textContent = account.role === 'Admin' ? 'Administrator' : 'Staff account';
      if ($('#top-username')) $('#top-username').textContent = username;
      if ($('#sidebar-avatar')) $('#sidebar-avatar').textContent = initial;
      if ($('#top-avatar')) $('#top-avatar').textContent = initial;
      if ($('#role-pill')) { $('#role-pill').textContent = account.role; $('#role-pill').classList.add(account.role === 'Admin' ? 'role-admin' : 'role-staff'); }
      document.body.dataset.role = account.role.toLowerCase();
      const count = await window.SofaFlow.api('/api/dashboard/summary/');
      if (count.ok && $('#nav-order-count')) $('#nav-order-count').textContent = (await count.json()).orders;
    });
  }, []);
  return null;
}
