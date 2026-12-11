// Shared helpers used by every page.
const API = {
  token: () => localStorage.getItem('tsr_token'),
  setSession(token, user) {
    localStorage.setItem('tsr_token', token);
    localStorage.setItem('tsr_user', JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem('tsr_token');
    localStorage.removeItem('tsr_user');
  },
  user() {
    try { return JSON.parse(localStorage.getItem('tsr_user')); } catch { return null; }
  },
};

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (API.token()) headers.Authorization = `Bearer ${API.token()}`;
  const res = await fetch(`/api${path}`, { ...options, headers, body: options.body ? JSON.stringify(options.body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) { API.clear(); if (!location.pathname.endsWith('index.html') && location.pathname !== '/') location.href = '/'; }
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

function requireLogin(adminOnly = false) {
  const user = API.user();
  if (!API.token() || !user) { location.href = '/'; return null; }
  if (adminOnly && user.role !== 'admin') { location.href = '/dashboard.html'; return null; }
  return user;
}

function renderNav(user) {
  const nav = document.getElementById('nav');
  if (!nav) return;
  const links = [
    ['dashboard.html', 'Dashboard'], ['alerts.html', 'Alert Settings'], ['plans.html', 'Travel Plans'],
    ['notifications.html', 'Notifications'],
  ];
  if (user.role === 'admin') links.push(['admin.html', 'Admin Panel']);
  nav.innerHTML = links.map(([href, label]) => `<a href="${href}">${label}</a>`).join('') +
    `<a href="#" id="logout">Logout (${escapeHtml(user.name)})</a>`;
  document.getElementById('logout').onclick = (e) => { e.preventDefault(); API.clear(); location.href = '/'; };
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function levelBadge(level) {
  return `<span class="badge ${escapeHtml(level)}">${escapeHtml(level)}</span>`;
}
