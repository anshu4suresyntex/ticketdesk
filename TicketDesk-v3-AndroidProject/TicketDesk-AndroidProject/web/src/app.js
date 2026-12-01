import { store, DEMO, MODE } from './store.js';

const PRIORITY = ['Low', 'Medium', 'High', 'Critical'];
const CATEGORY = ['Admin', 'Civil', 'Plumbing', 'PC/System', 'Network/Communication', 'Electrical', 'Mechanical', 'Maintenance', 'Other'];
const DEPT = ['Automation', 'Electrical', 'Mechanical', 'IT', 'Production', 'Civil', 'Maintenance', 'Admin', 'Other'];
const SHIFT = ['A', 'B', 'C', 'General'];
const CAT2DEPT = { 'Admin': 'Admin', 'Civil': 'Civil', 'Plumbing': 'Maintenance', 'PC/System': 'IT', 'Network/Communication': 'IT', 'Electrical': 'Electrical', 'Mechanical': 'Mechanical', 'Maintenance': 'Maintenance' };
const STATUSES = ['New', 'Under Review', 'Assigned', 'In Progress', 'On Hold', 'Resolved', 'Closed', 'Rejected'];
const ROLE_TITLE = { employee: 'User', technician: 'Technician', admin: 'Admin' };
const BAR = { employee: '#0a74b9', technician: '#0f8a6d', admin: '#2f3e8f' };

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const fd = t => { const d = new Date(t); return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`; };
const ft = t => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const fdt = t => t ? `${fd(t)} ${ft(t)}` : '—';
const $ = s => document.querySelector(s);
const grp = s => s === 'In Progress' ? 'progress' : ['Resolved', 'Closed', 'Rejected'].includes(s) ? 'done' : 'pending';
const PRW = { Critical: 0, High: 1, Medium: 2, Low: 3 };

const IC = {
  home: '<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>', list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20a7 7 0 0 1 14 0M16 4.5a3.5 3.5 0 0 1 0 7M22 20a7 7 0 0 0-4-6.3"/>', chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>', back: '<path d="M15 6l-6 6 6 6"/>',
  cam: '<path d="M4 8h3l2-3h6l2 3h3v12H4z"/><circle cx="12" cy="13" r="3.5"/>', out: '<path d="M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4M16 8l4 4-4 4M20 12H9"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', file: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5"/>',
  tick: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>'
};
const ic = (n, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${IC[n]}</svg>`;

const S = { user: null, tickets: [], users: [], route: { n: 'login', p: {} }, stack: [], loginRole: 'employee', tabs: {}, form: {}, q: '', err: '', toast: '', viewer: null, busy: false, dirty: false, photoTarget: 'ticket', period: 'all' };
let unsubT = null, unsubU = null, toastT = null;

/* ---------- helpers ---------- */
const find = id => S.tickets.find(t => t.id === id);
const F = n => esc(S.form[n] ?? '');
const V = n => { const e = $(`#app [name="${n}"]`); return e ? e.value : (S.form[n] ?? ''); };
const chip = s => `<span class="chip s-${esc(s).replace(/ /g, "-")}">${esc(s)}</span>`;
const prc = p => `<span class="pr pr-${esc(p)}">${esc(p)}</span>`;
const opts = (arr, cur) => arr.map(x => { const [v, l] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(v)}"${String(cur) === String(v) ? ' selected' : ''}>${esc(l)}</option>`; }).join('');
const inp = (n, label, o = {}) => `<label class="fld"><span>${label}</span><input name="${n}" type="${o.type || 'text'}" value="${F(n)}" placeholder="${o.ph || ''}" autocomplete="off" ${o.attrs || ''}></label>`;
const pw = (n, label) => `<label class="fld"><span>${label}</span><div class="pw"><input name="${n}" type="password" value="${F(n)}" autocomplete="off"><button type="button" data-act="eye">${ic('eye', 20)}</button></div></label>`;
const sel = (n, label, list, def, o = {}) => `<label class="fld"><span>${label}</span><select name="${n}">${o.blank ? '<option value="">Select…</option>' : ''}${opts(list, S.form[n] ?? def)}</select></label>`;
const area = (n, label, ph = '') => `<label class="fld"><span>${label}</span><textarea name="${n}" placeholder="${ph}">${F(n)}</textarea></label>`;
const kv = (k, v) => `<div class="kv"><span>${k}</span><b>${v === '' || v == null ? '—' : v}</b></div>`;
const photos = (arr, del) => `<div class="ph">${(arr || []).map((p, i) => `<div class="th"><img src="${p}" data-act="view" data-i="${i}" data-src="${del || ''}">${del ? `<button data-act="delPhoto" data-i="${i}" data-w="${del}">${ic('x', 12)}</button>` : ''}</div>`).join('')}${del && (arr || []).length < 3 ? `<button class="add" data-act="pick" data-w="${del}">${ic('cam', 22)}<br>Add photo</button>` : ''}</div>`;
const toast = m => { S.toast = m; render(); clearTimeout(toastT); toastT = setTimeout(() => { S.toast = ''; render(); }, 2600); };
const tab = (k, d) => S.tabs[k] || d;
const counts = list => list.reduce((a, t) => (a[grp(t.status)]++, a), { pending: 0, progress: 0, done: 0 });
const matchQ = t => { const q = S.q.trim().toLowerCase(); return !q || [t.id, t.subject, t.empName, t.empId, t.category, t.assignedName].some(x => String(x || '').toLowerCase().includes(q)); };

/* ---------- navigation ---------- */
function go(n, p = {}, replace) {
  if (!replace) S.stack.push(S.route);
  S.route = { n, p }; S.form = {}; S.q = ''; S.err = ''; render(); window.scrollTo(0, 0);
}
const ROOTS = ['home', 'tickets', 'jobs', 'team', 'reports', 'account'];
function root(n) { S.stack = []; S.route = { n, p: {} }; S.form = {}; S.q = ''; S.err = ''; render(); window.scrollTo(0, 0); }
function back() {
  if (S.viewer) { S.viewer = null; render(); return true; }
  if (S.stack.length) { S.route = S.stack.pop(); S.form = {}; S.q = ''; S.err = ''; render(); return true; }
  if (S.user && S.route.n !== 'home') { root('home'); return true; }
  return false;
}
window.__back = back;

/* ---------- sessions ---------- */
function startSession(u) {
  S.user = u; S.stack = []; S.route = { n: 'home', p: {} }; S.form = {}; S.err = '';
  unsubT && unsubT(); unsubU && unsubU();
  unsubT = store.subTickets(u, list => { S.tickets = list.sort((a, b) => b.createdAt - a.createdAt); refresh(); });
  if (u.role === 'admin') unsubU = store.subUsers(list => { S.users = list; refresh(); });
  setBar(BAR[u.role]); render(); window.scrollTo(0, 0);
}
async function endSession() {
  unsubT && unsubT(); unsubU && unsubU(); unsubT = unsubU = null;
  await store.logout(); S.user = null; S.tickets = []; S.users = []; S.stack = []; S.route = { n: 'login', p: {} }; S.form = {}; setBar(BAR[S.loginRole]); render();
}
function refresh() { if (typing()) S.dirty = true; else render(); }
const typing = () => { const a = document.activeElement; return a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.closest('#app'); };
function setBar(c) { try { window.AndroidBridge && AndroidBridge.setStatusBar(c); } catch (_) {} }
async function run(fn, okMsg) {
  S.busy = true; render();
  try { await fn(); S.busy = false; if (okMsg) toast(okMsg); else render(); return true; }
  catch (e) { S.busy = false; S.err = e.message || String(e); render(); if (!/^(auth|login|register)/.test(S.route.n)) toast(S.err); return false; }
}

/* ---------- views: auth ---------- */
function logoSvg() { return ic('tick', 34); }
function vLogin() {
  return `<div class="auth"><div class="ahead"><div class="logo">${logoSvg()}</div><h1>Ticket Desk</h1><p>Maintenance ticketing</p></div>
  <div class="acard"><h2>Login</h2><p>Sign in with your User ID and password</p>${S.err ? `<div class="err">${esc(S.err)}</div>` : ''}
  ${inp('empId', 'User ID', { attrs: 'autocapitalize="characters" inputmode="text"' })}${pw('pass', 'Password')}
  <button class="btn" data-act="login">Login</button>
  ${MODE === 'firebase' ? '<div style="text-align:center;margin-top:6px"><button class="link" data-act="adminSetup">First-time admin setup</button></div>' : ''}</div>
  <div class="abottom"><p>New user?</p><button class="btn out" data-act="goRegister">Create Account</button></div></div>`;
}
function vRegister() {
  const adm = S.route.p.admin;
  return `<div class="auth"><div class="top" style="background:none"><button class="ib" data-act="back">${ic('back')}</button><h3>${adm ? 'Admin Setup' : 'Create Account'}</h3><span class="ib"></span></div>
  <div class="acard" style="margin-top:4px">${adm ? '<p>One-time setup: the first admin account. Works only if no admin exists yet.</p>' : '<p>Create your User account.</p>'}
  ${S.err ? `<div class="err">${esc(S.err)}</div>` : ''}${inp('name', 'Full name')}${inp('empId', 'User ID', { attrs: 'autocapitalize="characters"' })}
  ${sel('dept', 'Department', DEPT, 'Production')}${adm ? '' : sel('shift', 'Shift', SHIFT, 'A')}${inp('phone', 'Contact / Extension', { type: 'tel' })}
  ${pw('pass', 'Password (min 6)')}${pw('pass2', 'Confirm password')}<button class="btn" data-act="register">${adm ? 'Create Admin Account' : 'Create Account'}</button></div>
  <div class="abottom"><p>Already have an account?</p><button class="btn out" data-act="back">Back to Login</button></div></div>`;
}

/* ---------- views: shared ---------- */
const topBar = (title, back = true) => `<div class="top">${back ? `<button class="ib" data-act="back">${ic('back')}</button>` : '<span class="ib"></span>'}<h3>${esc(title)}</h3><span class="ib"></span></div>`;
const sumCard = (title, items) => `<div class="stitle">${title}</div><div class="scard">${items.map(([n, l, c, go]) => `<div class="sc" ${go ? `data-act="${go[0]}" data-to="${go[1]}" data-tab="${go[2] || ''}"` : ''}><b style="color:${c}">${n}</b><small>${l}</small></div>`).join('<i></i>')}</div>`;
const navBar = items => `<div class="nav">${items.map(([k, l, i]) => `<button class="${S.route.n === k ? 'on' : ''}" data-act="root" data-to="${k}">${ic(i)}<span>${l}</span></button>`).join('')}</div>`;
const emptyBox = m => `<div class="empty">${m}</div>`;

function tCard(t, role) {
  const l2 = role === 'technician' ? `<div class="who">${esc(t.empName)}<small>${esc(t.category)} · ${t.subLocation ? esc(t.subLocation) : esc(t.location)}</small></div>`
    : role === 'admin' ? `<div class="who">${esc(t.empName)} <small>${esc(t.empId)} · ${esc(t.category)}</small><small>${t.assignedName ? 'Assigned: ' + esc(t.assignedName) : 'Not assigned'}</small></div>`
      : `<div class="who">${t.assignedName ? esc(t.assignedName) : 'Not assigned yet'}<small>${esc(t.category)}</small></div>`;
  return `<div class="tc" data-act="open" data-id="${t.id}"><div class="r"><b>${esc(t.subject)}</b><span class="sm" style="white-space:nowrap">${fd(t.createdAt)}</span></div>
  <div class="r sm"><span>Ticket ID: ${t.id}</span><span>${ft(t.createdAt)}</span></div><hr>
  <div class="r">${l2}<div style="text-align:right">${chip(t.status)}${role !== 'employee' ? `<div style="margin-top:4px">${prc(t.priority)}</div>` : ''}</div></div>
  <button class="ghost" data-act="open" data-id="${t.id}">DETAIL</button></div>`;
}
const listOf = (items, role) => items.length ? items.map(t => tCard(t, role)).join('') : emptyBox('No tickets here');
const searchBox = () => `<div class="search">${ic('search', 18)}<input name="q" value="${esc(S.q)}" placeholder="Search ticket…"></div>`;

/* ---------- views: employee ---------- */
const EMP_NAV = [['home', 'Home', 'home'], ['tickets', 'My Tickets', 'list'], ['account', 'Account', 'user']];
const fab = () => `<button class="fab" data-act="go" data-to="new">${ic('plus', 26)}</button>`;
function vEmpHome() {
  const c = counts(S.tickets), u = S.user;
  return `<div class="top tall"><div class="hello"><div>Hello, <b>${esc(u.name)}</b><small>${esc(u.empId)} · ${esc(u.dept || '')}</small></div></div>
  ${sumCard('My Ticket Summary', [[c.pending, 'Pending', 'var(--or)', ['tabgo', 'tickets', 'pending']], [c.progress, 'In Progress', 'var(--gr)', ['tabgo', 'tickets', 'progress']], [c.done, 'Closed', 'var(--bl)', ['tabgo', 'tickets', 'done']]])}</div>
  <div class="sheet"><div class="sh"><h4>Recent Tickets</h4><button class="link" data-act="root" data-to="tickets">View all</button></div>
  ${listOf(S.tickets.slice(0, 4), 'employee')}<button class="btn" style="margin-top:4px" data-act="go" data-to="new">+ Raise New Ticket</button></div>${fab()}${navBar(EMP_NAV)}`;
}
function vEmpTickets() {
  const t = tab('emp', 'pending'), c = counts(S.tickets);
  const T = [['pending', 'Pending'], ['progress', 'In Progress'], ['done', 'Closed']];
  return `${topBar('My Tickets', false)}<div class="sheet" style="margin-top:0;border-radius:0"><div class="tabs">${T.map(([k, l]) => `<button class="${t === k ? 'on' : ''}" data-act="tab" data-k="emp" data-v="${k}">${l}${c[k] ? `<em>${c[k]}</em>` : ''}</button>`).join('')}</div>
  ${searchBox()}<div id="list">${listOf(S.tickets.filter(x => grp(x.status) === t && matchQ(x)), 'employee')}</div></div>${fab()}${navBar(EMP_NAV)}`;
}
function vNew() {
  const u = S.user, ph = S.form.photos || [];
  return `${topBar('Raise Ticket')}<div class="body"><div class="box"><div class="kv"><span>Raising as</span><b>${esc(u.name)} · ${esc(u.empId)}</b></div></div>
  <div class="box">${sel('category', 'Issue category', CATEGORY, 'Electrical')}${sel('priority', 'Priority', PRIORITY, 'Medium')}${inp('subject', 'Issue subject', { ph: 'e.g. Motor tripping' })}
  ${area('desc', 'Issue description / problem', 'Describe the problem…')}${inp('subLocation', 'Sub location', { ph: 'e.g. Mill No. 4' })}${inp('contact', 'Contact / Extension', { type: 'tel' })}${sel('shift', 'Shift', SHIFT, u.shift || 'A')}
  <div class="fld"><span>Photos (optional, max 3)</span>${photos(ph, 'ticket')}</div>
  ${S.err ? `<div class="err">${esc(S.err)}</div>` : ''}<button class="btn" data-act="submitTicket">Submit Ticket</button></div></div>`;
}
function vEmpDetail(t) {
  const tl = (t.updates || []).filter(x => x.role !== 'admin' || /assigned|rejected|closed/i.test(x.action || ''));
  return `${topBar('Ticket Details')}<div class="body"><div class="box"><div class="r" style="display:flex;justify-content:space-between;align-items:center"><b>${esc(t.id)}</b>${chip(t.status)}</div>
  <h4 style="margin-top:10px;font-size:16px">${esc(t.subject)}</h4>${kv('Category', esc(t.category))}${kv('Priority', prc(t.priority))}${kv('Location', esc([t.location, t.subLocation].filter(Boolean).join(' · ')))}
  ${kv('Raised on', fdt(t.createdAt))}${kv('Assigned to', t.assignedName ? esc(t.assignedName) : 'Not assigned yet')}</div>
  <div class="box"><h4>Description</h4><div class="desc">${esc(t.desc)}</div>${(t.photos || []).length ? photos(t.photos) : ''}</div>
  ${t.status === 'Rejected' && t.adminRemark ? `<div class="box"><h4>Reason</h4><div class="desc">${esc(t.adminRemark)}</div></div>` : ''}
  ${t.resolution ? `<div class="box"><h4>Resolution</h4><div class="desc">${esc(t.resolution)}</div></div>` : ''}
  <div class="box"><h4>Progress</h4><div class="tl"><div><b>Ticket raised</b><small>${fdt(t.createdAt)}</small></div>${tl.map(x => `<div><b>${esc(x.status)}</b>${x.action ? ' — ' + esc(x.action) : ''}<small>${fdt(x.at)}</small></div>`).join('')}</div></div></div>`;
}

/* ---------- views: technician ---------- */
const TEC_NAV = [['home', 'Home', 'home'], ['jobs', 'My Jobs', 'wrench'], ['account', 'Account', 'user']];
const sortJobs = a => [...a].sort((x, y) => (PRW[x.priority] - PRW[y.priority]) || (x.createdAt - y.createdAt));
function vTecHome() {
  const L = S.tickets, a = L.filter(t => ['Assigned', 'On Hold'].includes(t.status)).length, p = L.filter(t => t.status === 'In Progress').length, d = L.filter(t => ['Resolved', 'Closed'].includes(t.status)).length;
  return `<div class="top tall"><div class="hello"><div>Hello, <b>${esc(S.user.name)}</b><small>Technician · ${esc(S.user.empId)}${S.user.dept ? ' · ' + esc(S.user.dept) : ''}</small></div></div>
  ${sumCard('My Job Summary', [[a, 'To Do', 'var(--or)', ['tabgo', 'jobs', 'todo']], [p, 'In Progress', 'var(--gr)', ['tabgo', 'jobs', 'progress']], [d, 'Completed', 'var(--bl)', ['tabgo', 'jobs', 'done']]])}</div>
  <div class="sheet"><div class="sh"><h4>Jobs needing action</h4></div>${listOf(sortJobs(L.filter(t => ['Assigned', 'In Progress', 'On Hold'].includes(t.status))).slice(0, 6), 'technician')}</div>${navBar(TEC_NAV)}`;
}
const jobGrp = s => ['Assigned', 'On Hold'].includes(s) ? 'todo' : s === 'In Progress' ? 'progress' : 'done';
function vTecJobs() {
  const t = tab('tec', 'todo'), T = [['todo', 'To Do'], ['progress', 'In Progress'], ['done', 'Completed']];
  return `${topBar('My Jobs', false)}<div class="sheet" style="margin-top:0;border-radius:0"><div class="tabs">${T.map(([k, l]) => `<button class="${t === k ? 'on' : ''}" data-act="tab" data-k="tec" data-v="${k}">${l}<em>${S.tickets.filter(x => jobGrp(x.status) === k).length}</em></button>`).join('')}</div>
  ${searchBox()}<div id="list">${listOf(sortJobs(S.tickets.filter(x => jobGrp(x.status) === t && matchQ(x))), 'technician')}</div></div>${navBar(TEC_NAV)}`;
}
function timeline(t) { return `<div class="box"><h4>History</h4><div class="tl"><div><b>Ticket raised</b> by ${esc(t.empName)}<small>${fdt(t.createdAt)}</small></div>${(t.updates || []).map(x => `<div><b>${esc(x.status)}</b> · ${esc(x.by)}${x.action ? '<br>' + esc(x.action) : ''}${x.remarks ? '<br><i>' + esc(x.remarks) + '</i>' : ''}${x.photo ? `<br><img src="${x.photo}" data-act="viewimg" style="width:64px;height:64px;border-radius:8px;object-fit:cover;margin-top:4px">` : ''}<small>${fdt(x.at)}</small></div>`).join('')}</div></div>`; }
function vTecDetail(t) {
  const open = ['Assigned', 'In Progress', 'On Hold'].includes(t.status), wp = S.form.work ? [S.form.work] : [];
  return `${topBar('Job Details')}<div class="body"><div class="box"><div style="display:flex;justify-content:space-between;align-items:center"><b>${esc(t.id)}</b>${chip(t.status)}</div>
  <h4 style="margin-top:10px;font-size:16px">${esc(t.subject)}</h4>${kv('Priority', prc(t.priority))}${kv('Category', esc(t.category))}${kv('Location', esc([t.location, t.subLocation].filter(Boolean).join(' · ')))}
  ${kv('Raised by', esc(t.empName) + ' (' + esc(t.empId) + ')')}${kv('Contact', esc(t.contact))}${kv('Assigned on', fdt(t.assignedAt))}${kv('Estimated time', t.estHours ? t.estHours + ' hrs' : '')}</div>
  <div class="box"><h4>Problem</h4><div class="desc">${esc(t.desc)}</div>${(t.photos || []).length ? photos(t.photos) : ''}</div>
  ${open ? `<div class="box"><h4>Update job</h4>${sel('status', 'Status', ['In Progress', 'On Hold', 'Resolved'], t.status === 'Assigned' ? 'In Progress' : t.status)}${area('action', 'Action taken', 'What did you do?')}${inp('remarks', 'Remarks (optional)')}${inp('hours', 'Actual time spent (hrs)', { type: 'number', attrs: 'step="0.5" min="0" inputmode="decimal"' })}
  <div class="fld"><span>Work photo (optional)</span><div class="ph">${wp.map(p => `<div class="th"><img src="${p}"><button data-act="delPhoto" data-w="work">${ic('x', 12)}</button></div>`).join('')}${wp.length ? '' : `<button class="add" data-act="pick" data-w="work">${ic('cam', 22)}<br>Add photo</button>`}</div></div>
  ${S.err ? `<div class="err">${esc(S.err)}</div>` : ''}<button class="btn gr" data-act="saveUpdate" data-id="${t.id}">Save Update</button></div>` : (t.resolution ? `<div class="box"><h4>Resolution</h4><div class="desc">${esc(t.resolution)}</div></div>` : '')}
  ${timeline(t)}</div>`;
}

/* ---------- views: admin ---------- */
const ADM_NAV = [['home', 'Dashboard', 'home'], ['tickets', 'Tickets', 'list'], ['team', 'Team', 'users'], ['reports', 'Reports', 'chart'], ['account', 'Account', 'user']];
const bars = (map, total) => Object.entries(map).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="bar"><div><span>${esc(k)}</span><b>${v}</b></div><i style="width:${Math.max(3, v / total * 100)}%"></i></div>`).join('') || emptyBox('No data');
function vAdmHome() {
  const L = S.tickets, c = n => L.filter(t => t.status === n).length, t = tab('adm', 'action');
  const act = L.filter(x => ['New', 'Under Review', 'Resolved'].includes(x.status));
  const openL = L.filter(x => grp(x.status) !== 'done'), by = k => openL.reduce((m, x) => (m[x[k]] = (m[x[k]] || 0) + 1, m), {});
  return `<div class="top tall"><div class="hello"><div>Hello, <b>${esc(S.user.name)}</b><small>Admin Dashboard</small></div></div>
  ${sumCard('Ticket Summary', [[c('New') + c('Under Review'), 'To Approve', 'var(--or)', ['tabgo', 'tickets', 'New']], [c('In Progress') + c('Assigned') + c('On Hold'), 'Running', 'var(--gr)', ['tabgo', 'tickets', 'Assigned']], [c('Closed') + c('Resolved') + c('Rejected'), 'Done', 'var(--bl)', ['tabgo', 'tickets', 'Closed']]])}
  ${sumCard('Attention', [[openL.filter(x => x.priority === 'Critical').length, 'Critical open', 'var(--rd)'], [L.filter(x => !x.assignedUid && grp(x.status) !== 'done').length, 'Unassigned', 'var(--or)'], [c('Resolved'), 'To close', 'var(--gr)']])}</div>
  <div class="sheet"><div class="tabs"><button class="${t === 'action' ? 'on' : ''}" data-act="tab" data-k="adm" data-v="action">Needs Action<em>${act.length}</em></button><button class="${t === 'insight' ? 'on' : ''}" data-act="tab" data-k="adm" data-v="insight">Insights</button></div>
  ${t === 'action' ? listOf(act, 'admin') : `<h4>Open by category</h4>${bars(by('category'), openL.length || 1)}<h4 style="margin-top:14px">Open by priority</h4>${bars(by('priority'), openL.length || 1)}<h4 style="margin-top:14px">Open by technician</h4>${bars(openL.reduce((m, x) => (m[x.assignedName || 'Unassigned'] = (m[x.assignedName || 'Unassigned'] || 0) + 1, m), {}), openL.length || 1)}`}</div>${navBar(ADM_NAV)}`;
}
function vAdmTickets() {
  const t = tab('admf', 'All'), T = ['All', ...STATUSES], f = S.tickets.filter(x => (t === 'All' || x.status === t) && matchQ(x));
  return `${topBar('All Tickets', false)}<div class="sheet" style="margin-top:0;border-radius:0"><div class="tabs">${T.map(k => `<button class="${t === k ? 'on' : ''}" data-act="tab" data-k="admf" data-v="${k}">${k}</button>`).join('')}</div>${searchBox()}<div id="list">${listOf(f, 'admin')}</div></div>${navBar(ADM_NAV)}`;
}
const techs = () => S.users.filter(u => u.role === 'technician' && u.active !== false);
function techOpts(t) { return techs().map(u => [u.uid, `${u.name} (${u.dept || '—'}) · ${S.tickets.filter(x => x.assignedUid === u.uid && grp(x.status) !== 'done').length} open`]); }
function vAdmDetail(t) {
  const st = t.status; let panel = '';
  if (['New', 'Under Review'].includes(st)) panel = `<div class="box"><h4>Approve &amp; assign</h4>${sel('priority', 'Priority', PRIORITY, t.priority)}${sel('allocDept', 'Allocated department', DEPT, CAT2DEPT[t.category] || 'Maintenance')}
    ${techs().length ? sel('tech', 'Assign technician', techOpts(t), '', { blank: true }) : '<div class="err">No technician yet. Add one in Team tab.</div>'}
    <div class="two">${inp('estHours', 'Estimate (hrs)', { type: 'number', attrs: 'min="0" step="0.5" inputmode="decimal"' })}${inp('estAmount', 'Est. amount (₹)', { type: 'number', attrs: 'min="0" inputmode="numeric"' })}</div>
    ${inp('adminRemark', 'Remark (required for reject)')}${S.err ? `<div class="err">${esc(S.err)}</div>` : ''}<button class="btn gr" data-act="approve" data-id="${t.id}">Approve &amp; Assign</button>
    ${st === 'New' ? `<button class="btn out" data-act="review" data-id="${t.id}">Mark Under Review</button>` : ''}<button class="btn red" data-act="reject" data-id="${t.id}">Reject Ticket</button></div>`;
  else if (['Assigned', 'In Progress', 'On Hold'].includes(st)) panel = `<div class="box"><h4>Reassign</h4>${sel('tech', 'Technician', techOpts(t), t.assignedUid)}<button class="btn out" data-act="reassign" data-id="${t.id}">Reassign Technician</button></div>`;
  else if (st === 'Resolved') panel = `<div class="box"><h4>Resolved by technician</h4><button class="btn gr" data-act="closeT" data-id="${t.id}">Close Ticket</button><button class="btn out" data-act="reopen" data-id="${t.id}">Reopen (send back)</button></div>`;
  return `${topBar('Ticket Details')}<div class="body"><div class="box"><div style="display:flex;justify-content:space-between;align-items:center"><b>${esc(t.id)}</b>${chip(st)}</div><h4 style="margin-top:10px;font-size:16px">${esc(t.subject)}</h4>
  ${kv('Raised by', esc(t.empName) + ' (' + esc(t.empId) + ')')}${kv('Dept / Shift', esc((t.dept || '—') + ' / ' + (t.shift || '—')))}${kv('Contact', esc(t.contact))}${kv('Category', esc(t.category))}${kv('Priority', prc(t.priority))}${kv('Location', esc([t.location, t.subLocation].filter(Boolean).join(' · ')))}${kv('Created', fdt(t.createdAt))}</div>
  <div class="box"><h4>Problem</h4><div class="desc">${esc(t.desc)}</div>${(t.photos || []).length ? photos(t.photos) : ''}</div>
  ${t.assignedName ? `<div class="box"><h4>Assignment</h4>${kv('Approved by', esc(t.approvedBy))}${kv('Approved on', fdt(t.approvedAt))}${kv('Allocated dept', esc(t.allocDept))}${kv('Assigned to', esc(t.assignedName))}${kv('Estimate', (t.estHours || 0) + ' hrs · ₹' + (t.estAmount || 0))}${kv('Actual time', t.actualHours != null ? t.actualHours + ' hrs' : '')}${kv('Resolution', esc(t.resolution))}</div>` : ''}
  ${t.adminRemark ? `<div class="box"><h4>Admin remark</h4><div class="desc">${esc(t.adminRemark)}</div></div>` : ''}${panel}${timeline(t)}</div>`;
}
function vTeam() {
  const t = tab('team', 'tech'), L = S.users.filter(u => t === 'tech' ? u.role !== 'employee' : u.role === 'employee');
  return `${topBar('Team', false)}<div class="sheet" style="margin-top:0;border-radius:0"><div class="tabs"><button class="${t === 'tech' ? 'on' : ''}" data-act="tab" data-k="team" data-v="tech">Technicians &amp; Admins</button><button class="${t === 'emp' ? 'on' : ''}" data-act="tab" data-k="team" data-v="emp">Users</button></div>
  ${t === 'tech' ? '<button class="btn sm" data-act="go" data-to="addStaff" style="margin-bottom:8px">+ Add Technician / Admin</button>' : ''}
  ${L.length ? L.map(u => `<div class="urow"><div class="av">${esc((u.name || '?')[0].toUpperCase())}</div><div><b>${esc(u.name)}</b><small>${esc(u.empId)} · ${ROLE_TITLE[u.role]} · ${esc(u.dept || '—')}</small>${u.role === 'technician' ? `<small>${S.tickets.filter(x => x.assignedUid === u.uid && grp(x.status) !== 'done').length} open jobs</small>` : ''}</div>
  ${u.uid === S.user.uid ? '<small>You</small>' : `<button class="sw ${u.active === false ? 'off' : ''}" data-act="toggleUser" data-id="${u.uid}">${u.active === false ? 'Inactive' : 'Active'}</button>`}</div>`).join('') : emptyBox('No users')}</div>${navBar(ADM_NAV)}`;
}
function vAddStaff() {
  return `${topBar('Add Team Member')}<div class="body"><div class="box">${S.err ? `<div class="err">${esc(S.err)}</div>` : ''}${sel('role', 'Role', [['technician', 'Technician'], ['admin', 'Admin']], 'technician')}${inp('name', 'Full name')}${inp('empId', 'User ID', { attrs: 'autocapitalize="characters"' })}${sel('dept', 'Department / skill', DEPT, 'Maintenance')}${inp('phone', 'Contact', { type: 'tel' })}${pw('pass', 'Password (min 6)')}<button class="btn" data-act="addStaff">Create Account</button></div></div>`;
}
const inPeriod = t => { if (S.period === 'all') return true; const d = Date.now() - t.createdAt; return d < (S.period === 'week' ? 7 : 30) * 864e5; };
function vReports() {
  const L = S.tickets.filter(inPeriod), dep = {};
  L.forEach(t => { const k = t.allocDept || t.dept || 'Other'; const r = dep[k] || (dep[k] = { n: 0, done: 0, h: 0, hn: 0, a: 0 }); r.n++; if (['Resolved', 'Closed'].includes(t.status)) r.done++; if (t.actualHours != null) { r.h += +t.actualHours; r.hn++; } r.a += +t.estAmount || 0; });
  return `${topBar('Reports', false)}<div class="body"><div class="box">${sel('period', 'Period', [['all', 'All time'], ['month', 'Last 30 days'], ['week', 'Last 7 days']], S.period)}
  <div class="two"><div class="kv" style="display:block"><span>Total tickets</span><br><b style="font-size:22px">${L.length}</b></div><div class="kv" style="display:block"><span>Resolved / Closed</span><br><b style="font-size:22px">${L.filter(t => ['Resolved', 'Closed'].includes(t.status)).length}</b></div></div></div>
  <div class="box"><h4>By department</h4><table><tr><th>Dept</th><th>Tickets</th><th>Done</th><th>Avg hrs</th><th>Est ₹</th></tr>${Object.entries(dep).map(([k, r]) => `<tr><td>${esc(k)}</td><td>${r.n}</td><td>${r.done}</td><td>${r.hn ? (r.h / r.hn).toFixed(1) : '—'}</td><td>${r.a}</td></tr>`).join('') || '<tr><td colspan="5">No data</td></tr>'}</table></div>
  <div class="box"><h4>By status</h4>${bars(L.reduce((m, t) => (m[t.status] = (m[t.status] || 0) + 1, m), {}), L.length || 1)}</div>
  <div style="padding:0 16px"><button class="btn" data-act="export">${ic('file', 18)} Export CSV (Ticket register)</button></div></div>${navBar(ADM_NAV)}`;
}

/* ---------- account + router ---------- */
function vAccount(nav) {
  const u = S.user;
  return `${topBar('Account', false)}<div class="body"><div class="box" style="text-align:center"><div class="av" style="width:64px;height:64px;font-size:26px;margin:0 auto 8px">${esc((u.name || '?')[0].toUpperCase())}</div><h3>${esc(u.name)}</h3><small>${ROLE_TITLE[u.role]}</small></div>
  <div class="box">${kv('User ID', esc(u.empId))}${kv('Department', esc(u.dept))}${u.role === 'employee' ? kv('Shift', esc(u.shift)) : ''}${kv('Contact', esc(u.phone))}${kv('Storage', { demo: 'This phone only', sheet: 'Google Sheet', firebase: 'Firebase' }[MODE])}</div>
  <div style="padding:0 16px"><button class="btn out" data-act="logout">${ic('out', 18)} Logout</button></div><p class="mu" style="text-align:center;font-size:12px">Ticket Desk v2.0</p></div>${navBar(nav)}`;
}
function vApp() {
  const { n, p } = S.route, r = S.user.role, t = p.id ? find(p.id) : null;
  if (n === 'detail') { if (!t) return `${topBar('Ticket')}${emptyBox('Ticket not found')}`; return r === 'admin' ? vAdmDetail(t) : r === 'technician' ? vTecDetail(t) : vEmpDetail(t); }
  if (r === 'employee') return n === 'tickets' ? vEmpTickets() : n === 'new' ? vNew() : n === 'account' ? vAccount(EMP_NAV) : vEmpHome();
  if (r === 'technician') return n === 'jobs' ? vTecJobs() : n === 'account' ? vAccount(TEC_NAV) : vTecHome();
  return n === 'tickets' ? vAdmTickets() : n === 'team' ? vTeam() : n === 'addStaff' ? vAddStaff() : n === 'reports' ? vReports() : n === 'account' ? vAccount(ADM_NAV) : vAdmHome();
}
function render() {
  document.body.className = 'r-' + (S.user ? S.user.role : S.loginRole) + (document.body.classList.contains('kb') ? ' kb' : '');
  const main = S.user ? vApp() : S.route.n === 'register' ? vRegister() : vLogin();
  $('#app').innerHTML = main + (S.toast ? `<div class="toast">${esc(S.toast)}</div>` : '') + (S.viewer ? `<div class="viewer" data-act="closeViewer"><img src="${S.viewer}"></div>` : '') + (S.busy ? '<div class="busy"><i></i></div>' : '');
  S.dirty = false;
}

/* ---------- actions ---------- */
const entry = (status, action, remarks, photo) => { const e = { at: Date.now(), by: S.user.name, role: S.user.role, status, action: action || '' }; if (remarks) e.remarks = remarks; if (photo) e.photo = photo; return e; };
function compress(file, max = 900, q = .6) {
  return new Promise((res, rej) => { const img = new Image(), u = URL.createObjectURL(file); img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)), w = Math.round(img.width * k), h = Math.round(img.height * k), c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', q)); }; img.onerror = () => rej(new Error('Could not read image')); img.src = u; });
}
const A = {
  role(d) { S.loginRole = d.r; S.err = ''; S.form = {}; setBar(BAR[d.r]); render(); },
  eye(d, el) { const i = el.parentElement.querySelector('input'); i.type = i.type === 'password' ? 'text' : 'password'; },
  goRegister() { S.stack.push(S.route); S.route = { n: 'register', p: {} }; S.form = {}; S.err = ''; render(); },
  adminSetup() { S.stack.push(S.route); S.route = { n: 'register', p: { admin: true } }; S.form = {}; S.err = ''; render(); },
  back() { if (!back()) return; },
  async login() {
    const id = V('empId').trim(), pass = V('pass'); S.form.empId = id; S.err = '';
    if (!id || !pass) { S.err = 'Enter User ID and password'; return render(); }
    S.busy = true; render();
    try { const u = await store.login(id, pass); S.busy = false; startSession(u); }
    catch (e) { S.busy = false; S.err = e.message; render(); }
  },
  async register() {
    const adm = S.route.p.admin, p = { name: V('name').trim(), empId: V('empId').trim(), dept: V('dept'), phone: V('phone').trim() }; if (!adm) p.shift = V('shift');
    const a = V('pass'), b = V('pass2'); S.err = '';
    if (!p.name || !p.empId) S.err = 'Enter name and User ID'; else if (a.length < 6) S.err = 'Password must be at least 6 characters'; else if (a !== b) S.err = 'Passwords do not match';
    if (S.err) return render();
    S.busy = true; render();
    try { const u = await store.register(p, a, adm); S.busy = false; startSession(u); } catch (e) { S.busy = false; S.err = e.message; render(); }
  },
  logout() { endSession(); },
  root(d) { root(d.to); }, go(d) { go(d.to); },
  tabgo(d) { S.tabs[{ tickets: S.user.role === 'admin' ? 'admf' : 'emp', jobs: 'tec' }[d.to]] = d.tab; root(d.to); },
  tab(d) { S.tabs[d.k] = d.v; S.q = ''; render(); },
  open(d) { go('detail', { id: d.id }); },
  pick(d) { S.photoTarget = d.w; $('#file').click(); },
  delPhoto(d) { if (d.w === 'work') delete S.form.work; else (S.form.photos || []).splice(+d.i, 1); render(); },
  view(d, el) { S.viewer = el.src; render(); }, viewimg(d, el) { S.viewer = el.src; render(); }, closeViewer() { S.viewer = null; render(); },
  async submitTicket() {
    const subject = V('subject').trim(), desc = V('desc').trim(), u = S.user; S.err = '';
    if (!subject || !desc) { S.err = 'Please enter subject and description'; return render(); }
    const t = { uid: u.uid, empName: u.name, empId: u.empId, location: '', subLocation: V('subLocation').trim(), contact: V('contact').trim() || u.phone || '', dept: u.dept || '', shift: V('shift'), category: V('category'), priority: V('priority'), subject, desc, photos: S.form.photos || [], status: 'New', createdAt: Date.now(), updatedAt: Date.now(), updates: [] };
    if (await run(() => store.addTicket(t))) { S.stack = []; root('tickets'); S.tabs.emp = 'pending'; toast('Ticket submitted'); }
  },
  async saveUpdate(d) {
    const t = find(d.id), status = V('status'), action = V('action').trim(), remarks = V('remarks').trim(), hrs = V('hours'); S.err = '';
    if (!action) { S.err = 'Please describe the action taken'; return render(); }
    const patch = { status }; if (hrs !== '') patch.actualHours = +hrs; if (status === 'Resolved') patch.resolution = action;
    if (await run(() => store.patchTicket(t.id, patch, entry(status, action, remarks, S.form.work)))) { back(); toast('Update saved'); }
  },
  async approve(d) {
    const t = find(d.id), tech = S.users.find(u => u.uid === V('tech')); S.err = '';
    if (!tech) { S.err = 'Select a technician'; return render(); }
    const now = Date.now(), patch = { status: 'Assigned', priority: V('priority'), allocDept: V('allocDept'), approvedBy: S.user.name, approvedAt: now, estHours: +V('estHours') || 0, estAmount: +V('estAmount') || 0, assignedUid: tech.uid, assignedName: tech.name, assignedAt: now, adminRemark: V('adminRemark').trim() };
    if (await run(() => store.patchTicket(t.id, patch, entry('Assigned', 'Approved and assigned to ' + tech.name, patch.adminRemark)))) { back(); toast('Assigned to ' + tech.name); }
  },
  async review(d) { if (await run(() => store.patchTicket(d.id, { status: 'Under Review' }, entry('Under Review', 'Under review')))) toast('Marked under review'); },
  async reject(d) { const r = V('adminRemark').trim(); S.err = ''; if (!r) { S.err = 'Enter a remark to reject'; return render(); } if (await run(() => store.patchTicket(d.id, { status: 'Rejected', adminRemark: r }, entry('Rejected', 'Rejected: ' + r)))) { back(); toast('Ticket rejected'); } },
  async reassign(d) { const tech = S.users.find(u => u.uid === V('tech')); if (!tech) return; if (await run(() => store.patchTicket(d.id, { assignedUid: tech.uid, assignedName: tech.name, assignedAt: Date.now(), status: 'Assigned' }, entry('Assigned', 'Reassigned to ' + tech.name)))) toast('Reassigned to ' + tech.name); },
  async closeT(d) { if (await run(() => store.patchTicket(d.id, { status: 'Closed' }, entry('Closed', 'Ticket closed')))) { back(); toast('Ticket closed'); } },
  async reopen(d) { if (await run(() => store.patchTicket(d.id, { status: 'In Progress' }, entry('In Progress', 'Reopened by admin')))) toast('Sent back to technician'); },
  async addStaff() {
    const p = { role: V('role'), name: V('name').trim(), empId: V('empId').trim(), dept: V('dept'), phone: V('phone').trim(), shift: 'General' }, pass = V('pass'); S.err = '';
    if (!p.name || !p.empId) { S.err = 'Enter name and User ID'; return render(); } if (pass.length < 6) { S.err = 'Password must be at least 6 characters'; return render(); }
    if (await run(() => store.createStaff(p, pass))) { back(); toast(p.name + ' added'); }
  },
  async toggleUser(d) { const u = S.users.find(x => x.uid === d.id); await run(() => store.patchUser(u.uid, { active: u.active === false }), u.active === false ? 'Activated' : 'Deactivated'); },
  export() {
    const H = ['Ticket ID', 'Created Date/Time', 'User Name', 'User ID', 'Location', 'Department', 'Shift', 'Category', 'Priority', 'Issue Subject', 'Issue Description', 'Approve by', 'Approve date', 'Estimate Time', 'Estimate service amount', 'Status', 'Allocated Department', 'Assigned person', 'Allocated Date/Time', 'Actual Time', 'Resolution / Remarks'];
    const row = t => [t.id, fdt(t.createdAt), t.empName, t.empId, t.location, t.dept, t.shift, t.category, t.priority, t.subject, t.desc, t.approvedBy, t.approvedAt ? fdt(t.approvedAt) : '', t.estHours, t.estAmount, t.status, t.allocDept, t.assignedName, t.assignedAt ? fdt(t.assignedAt) : '', t.actualHours, t.resolution];
    const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`, csv = '\ufeff' + [H, ...S.tickets.filter(inPeriod).map(row)].map(r => r.map(q).join(',')).join('\r\n'), name = `ticket-register-${fd(Date.now())}.csv`;
    if (window.AndroidBridge && AndroidBridge.shareFile) AndroidBridge.shareFile(name, 'text/csv', csv);
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = name; a.click(); }
  }
};
document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (!el || !A[el.dataset.act]) return; A[el.dataset.act](el.dataset, el, e); });
document.addEventListener('input', e => {
  const n = e.target.name; if (!n) return; S.form[n] = e.target.value;
  if (n === 'q') { S.q = e.target.value; const l = $('#list'); if (l) { const r = S.user.role, rt = S.route.n; l.innerHTML = rt === 'tickets' && r === 'admin' ? (() => { const t = tab('admf', 'All'); return listOf(S.tickets.filter(x => (t === 'All' || x.status === t) && matchQ(x)), 'admin'); })() : rt === 'jobs' ? listOf(sortJobs(S.tickets.filter(x => jobGrp(x.status) === tab('tec', 'todo') && matchQ(x))), 'technician') : listOf(S.tickets.filter(x => grp(x.status) === tab('emp', 'pending') && matchQ(x)), 'employee'); } }
});
document.addEventListener('change', e => { const n = e.target.name; if (n === 'period') { S.period = e.target.value; render(); } else if (n) S.form[n] = e.target.value; });
document.addEventListener('focusout', () => setTimeout(() => { if (S.dirty && !typing()) render(); }, 150));
$('#file').addEventListener('change', async e => {
  const files = [...e.target.files]; e.target.value = ''; if (!files.length) return;
  try {
    if (S.photoTarget === 'work') S.form.work = await compress(files[0], 800, .55);
    else { S.form.photos = S.form.photos || []; for (const f of files) if (S.form.photos.length < 3) S.form.photos.push(await compress(f)); }
    render();
  } catch (err) { toast(err.message); }
});
window.addEventListener('resize', (() => { let h = window.innerHeight; return () => { document.body.classList.toggle('kb', window.innerHeight < h - 150); if (window.innerHeight > h) h = window.innerHeight; }; })());

store.init(u => { if (u) startSession(u); else { S.user = null; setBar(BAR[S.loginRole]); render(); } });
render();
