/**
 * Ticket Desk — Google Sheets backend (Apps Script web app).
 * Data lives in this spreadsheet: tabs "Users", "Tickets", "Updates", "Sessions" (auto-created).
 * "Tickets" keeps the same first 21 columns as your Ticket Details register.
 * Photos are saved to the Drive folder "TicketDesk Photos".
 */
const TZ = 'Asia/Kolkata';
const H_USERS = ['User ID', 'Name', 'Role', 'Department', 'Shift', 'Phone', 'Active', 'Salt', 'Hash', 'Created'];
const H_TK = ['Ticket ID', 'Created Date/Time', 'User Name', 'User ID', 'Location', 'Department', 'Shift', 'Category', 'Priority', 'Issue Subject', 'Issue Description', 'Approve by', 'Approve date', 'Estimate Time', 'Estimate service amount', 'Status', 'Allocated Department', 'Assigned person', 'Allocated Date/Time', 'Actual Time', 'Resolution / Remarks',
  'Sub Location', 'Contact', 'Photo IDs', 'Assigned Emp ID', 'Admin Remark', 'createdAt(ms)', 'approvedAt(ms)', 'assignedAt(ms)', 'updatedAt(ms)'];
const H_UP = ['Update ID', 'Ticket ID', 'User ID', 'Update Date/Time', 'Status', 'Action Taken', 'Employee Remarks', 'By', 'Role', 'Photo ID', 'at(ms)'];
const H_SES = ['Token', 'User ID', 'Expires(ms)'];
const NUM_COLS = { Tickets: [14, 15, 20, 27, 28, 29, 30], Updates: [11], Sessions: [3] };
const WRITES = { register: 1, createStaff: 1, addTicket: 1, patchTicket: 1, patchUser: 1, login: 1 };
const PHOTO_URL = id => 'https://drive.google.com/thumbnail?id=' + id + '&sz=w1000';

function doGet() { return out_({ ok: true, app: 'Ticket Desk backend', hint: 'POST only' }); }
function setup() { ensure_(); seedDefaults_(); }   // run once from the editor to create tabs + grant permissions + default logins
function seedDefaults_() {
  const s = sh_('Users', H_USERS);
  [['USER01', 'User', 'employee', 'Production', 'A', 'user123'], ['TECH01', 'Technician', 'technician', 'Maintenance', 'General', 'tech123'], ['ADMIN01', 'Admin', 'admin', 'Admin', 'General', 'admin123']]
    .forEach(d => { if (!findRow_(s, 0, d[0])) addUser_({ empId: d[0], name: d[1], dept: d[3], shift: d[4], phone: '' }, d[5], d[2]); });
}

function doPost(e) {
  let res, lock;
  try {
    const req = JSON.parse(e.postData.contents);
    if (WRITES[req.action]) { lock = LockService.getScriptLock(); lock.waitLock(25000); }
    res = handle_(req);
  } catch (err) {
    res = err && err.auth ? { ok: false, auth: true, error: 'Session expired. Please login again' } : { ok: false, error: String((err && err.message) || err) };
  } finally { if (lock) { try { lock.releaseLock(); } catch (_) {} } }
  return out_(res);
}
const out_ = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);

/* ---------- sheets ---------- */
function ensure_() { sh_('Users', H_USERS); sh_('Tickets', H_TK); sh_('Updates', H_UP); sh_('Sessions', H_SES); }
function sh_(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(name);
  if (!s) {
    s = ss.insertSheet(name); s.appendRow(headers); s.setFrozenRows(1);
    s.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#0a74b9').setFontColor('#ffffff');
    s.getRange(2, 1, 1999, headers.length).setNumberFormat('@');          // keep IDs / dates as text
    (NUM_COLS[name] || []).forEach(c => s.getRange(2, c, 1999, 1).setNumberFormat('General'));
  }
  return s;
}
const rows_ = s => { const v = s.getDataRange().getValues(); return v.length > 1 ? v.slice(1) : []; };
const S_ = n => String(n == null ? '' : n);
const num_ = v => (v === '' || v == null) ? undefined : Number(v);
const fmt_ = ms => ms ? Utilities.formatDate(new Date(ms), TZ, 'dd-MM-yyyy HH:mm') : '';
function findRow_(s, col, val) { const v = s.getDataRange().getValues(); for (let i = 1; i < v.length; i++) if (S_(v[i][col]).toLowerCase() === S_(val).trim().toLowerCase()) return { n: i + 1, row: v[i] }; return null; }

/* ---------- users / sessions ---------- */
const sha_ = s => Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s));
const userObj_ = r => ({ uid: S_(r[0]), empId: S_(r[0]), name: S_(r[1]), role: S_(r[2]), dept: S_(r[3]), shift: S_(r[4]), phone: S_(r[5]), active: S_(r[6]) !== 'No', createdAt: Date.now() });
function newSession_(empId) {
  const t = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, '');
  sh_('Sessions', H_SES).appendRow([t, empId, Date.now() + 30 * 864e5]);
  CacheService.getScriptCache().put('s_' + t, empId, 21600); return t;
}
function auth_(token) {
  if (!token) throw { auth: 1 };
  const c = CacheService.getScriptCache(); let empId = c.get('s_' + token);
  if (!empId) { const r = findRow_(sh_('Sessions', H_SES), 0, token); if (!r || Number(r.row[2]) < Date.now()) throw { auth: 1 }; empId = S_(r.row[1]); c.put('s_' + token, empId, 21600); }
  const u = findRow_(sh_('Users', H_USERS), 0, empId);
  if (!u || S_(u.row[6]) === 'No') throw { auth: 1 };
  return userObj_(u.row);
}
function addUser_(p, pw, role) {
  const empId = S_(p.empId).trim(), name = S_(p.name).trim();
  if (!empId || !name) throw new Error('Enter name and User ID');
  if (S_(pw).length < 6) throw new Error('Password must be at least 6 characters');
  const s = sh_('Users', H_USERS);
  if (findRow_(s, 0, empId)) throw new Error('This User ID is already registered');
  const salt = Utilities.getUuid();
  s.appendRow([empId, name, role, S_(p.dept), S_(p.shift), S_(p.phone), 'Yes', salt, sha_(salt + pw), fmt_(Date.now())]);
  return { uid: empId, empId, name, role, dept: S_(p.dept), shift: S_(p.shift), phone: S_(p.phone), active: true };
}

/* ---------- tickets ---------- */
function tkObj_(r) {
  const ids = S_(r[23]) ? S_(r[23]).split(',') : [];
  return { id: S_(r[0]), uid: S_(r[3]), empName: S_(r[2]), empId: S_(r[3]), location: S_(r[4]), dept: S_(r[5]), shift: S_(r[6]), category: S_(r[7]), priority: S_(r[8]), subject: S_(r[9]), desc: S_(r[10]),
    approvedBy: S_(r[11]), estHours: num_(r[13]), estAmount: num_(r[14]), status: S_(r[15]), allocDept: S_(r[16]), assignedName: S_(r[17]), actualHours: num_(r[19]), resolution: S_(r[20]),
    subLocation: S_(r[21]), contact: S_(r[22]), photoIds: ids, assignedUid: S_(r[24]), adminRemark: S_(r[25]), createdAt: num_(r[26]), approvedAt: num_(r[27]), assignedAt: num_(r[28]), updatedAt: num_(r[29]) };
}
function tkRow_(t) {
  const n = v => v === undefined || v === null ? '' : v;
  return [t.id, fmt_(t.createdAt), t.empName, t.empId, t.location || '', t.dept || '', t.shift || '', t.category || '', t.priority || '', t.subject || '', t.desc || '', t.approvedBy || '', fmt_(t.approvedAt), n(t.estHours), n(t.estAmount), t.status, t.allocDept || '', t.assignedName || '', fmt_(t.assignedAt), n(t.actualHours), t.resolution || '',
    t.subLocation || '', t.contact || '', (t.photoIds || []).join(','), t.assignedUid || '', t.adminRemark || '', n(t.createdAt), n(t.approvedAt), n(t.assignedAt), n(t.updatedAt)];
}
function clientTicket_(t, ups) {
  const o = Object.assign({}, t); o.photos = (t.photoIds || []).map(PHOTO_URL); delete o.photoIds;
  o.updates = (ups || []).map(u => { const e = { at: Number(u[10]), by: S_(u[7]), role: S_(u[8]), status: S_(u[4]), action: S_(u[5]) }; if (S_(u[6])) e.remarks = S_(u[6]); if (S_(u[9])) e.photo = PHOTO_URL(S_(u[9])); return e; });
  Object.keys(o).forEach(k => o[k] === undefined && delete o[k]); return o;
}
function savePhoto_(dataUrl, name) {
  const m = /^data:(image\/[a-z+.-]+);base64,(.+)$/i.exec(S_(dataUrl)); if (!m) return '';
  const it = DriveApp.getFoldersByName('TicketDesk Photos');
  const folder = it.hasNext() ? it.next() : DriveApp.createFolder('TicketDesk Photos');
  const f = folder.createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], name + '.jpg'));
  f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); return f.getId();
}
const PICK = (o, keys) => keys.reduce((a, k) => (o[k] !== undefined && (a[k] = o[k]), a), {});

/* ---------- router ---------- */
function handle_(req) {
  ensure_();
  const a = req.action;
  if (a === 'login') {
    const r = findRow_(sh_('Users', H_USERS), 0, req.empId);
    if (!r || sha_(S_(r.row[7]) + S_(req.pw)) !== S_(r.row[8])) throw new Error('User ID or password is wrong');
    if (S_(r.row[6]) === 'No') throw new Error('This account is deactivated');
    return { ok: true, token: newSession_(S_(r.row[0])), user: userObj_(r.row) };
  }
  if (a === 'register') {
    const asAdmin = !!req.asAdmin, s = sh_('Users', H_USERS);
    if (asAdmin && rows_(s).some(r => S_(r[2]) === 'admin')) throw new Error('An admin already exists. Ask the admin to create your account');
    const u = addUser_(req.profile || {}, req.pw, asAdmin ? 'admin' : 'employee');
    return { ok: true, token: newSession_(u.empId), user: u };
  }
  const me = auth_(req.token);
  if (a === 'me') return { ok: true, user: me };
  if (a === 'logout') { const c = CacheService.getScriptCache(); c.remove('s_' + req.token); const s = sh_('Sessions', H_SES), r = findRow_(s, 0, req.token); if (r) s.deleteRow(r.n); return { ok: true }; }
  if (a === 'tickets') {
    const ups = {}; rows_(sh_('Updates', H_UP)).forEach(u => (ups[S_(u[1])] = ups[S_(u[1])] || []).push(u));
    const list = rows_(sh_('Tickets', H_TK)).filter(r => S_(r[0])).map(tkObj_)
      .filter(t => me.role === 'admin' || (me.role === 'technician' ? t.assignedUid === me.empId : t.empId === me.empId));
    return { ok: true, tickets: list.map(t => clientTicket_(t, (ups[t.id] || []).sort((x, y) => Number(x[10]) - Number(y[10])))) };
  }
  if (a === 'users') { if (me.role !== 'admin') throw new Error('Not allowed'); return { ok: true, users: rows_(sh_('Users', H_USERS)).map(userObj_) }; }
  if (a === 'createStaff') {
    if (me.role !== 'admin') throw new Error('Not allowed');
    const p = req.profile || {}; if (['technician', 'admin'].indexOf(p.role) < 0) throw new Error('Invalid role');
    addUser_(p, req.pw, p.role); return { ok: true };
  }
  if (a === 'patchUser') {
    if (me.role !== 'admin') throw new Error('Not allowed');
    const s = sh_('Users', H_USERS), r = findRow_(s, 0, req.uid); if (!r) throw new Error('User not found');
    if (req.patch && req.patch.active !== undefined) s.getRange(r.n, 7).setValue(req.patch.active ? 'Yes' : 'No');
    return { ok: true };
  }
  if (a === 'addTicket') {
    const t = req.ticket || {}, subject = S_(t.subject).trim(), desc = S_(t.desc).trim();
    if (!subject || !desc) throw new Error('Please enter subject and description');
    const props = PropertiesService.getScriptProperties(), n = (Number(props.getProperty('counter')) || 0) + 1; props.setProperty('counter', String(n));
    const id = 'TKT-' + Utilities.formatDate(new Date(), TZ, 'yyyyMMdd') + '-' + ('0000' + n).slice(-4), now = Date.now();
    const ids = (t.photos || []).slice(0, 3).map((p, i) => savePhoto_(p, id + '_' + (i + 1))).filter(Boolean);
    const rec = Object.assign(PICK(t, ['subLocation', 'contact', 'shift', 'category', 'priority']), { id, empName: me.name, empId: me.empId, location: '', dept: me.dept, subject: subject.slice(0, 200), desc: desc.slice(0, 5000), status: 'New', photoIds: ids, createdAt: now, updatedAt: now });
    sh_('Tickets', H_TK).appendRow(tkRow_(rec)); return { ok: true, id };
  }
  if (a === 'patchTicket') {
    const s = sh_('Tickets', H_TK), r = findRow_(s, 0, req.id); if (!r) throw new Error('Ticket not found');
    const t = tkObj_(r.row), p = req.patch || {}, e = req.entry;
    let allowed;
    if (me.role === 'admin') allowed = ['status', 'priority', 'allocDept', 'approvedBy', 'approvedAt', 'estHours', 'estAmount', 'assignedUid', 'assignedName', 'assignedAt', 'adminRemark'];
    else if (me.role === 'technician' && t.assignedUid === me.empId) { allowed = ['status', 'actualHours', 'resolution']; if (p.status && ['In Progress', 'On Hold', 'Resolved'].indexOf(p.status) < 0) throw new Error('Not allowed'); }
    else throw new Error('Not allowed');
    Object.keys(p).forEach(k => { if (allowed.indexOf(k) < 0) throw new Error('Not allowed: ' + k); });
    Object.assign(t, p, { updatedAt: Date.now() });
    s.getRange(r.n, 1, 1, H_TK.length).setValues([tkRow_(t)]);
    if (e) {
      const now = Date.now(), pid = e.photo ? savePhoto_(e.photo, 'upd_' + req.id + '_' + now) : '';
      sh_('Updates', H_UP).appendRow(['UPD-' + Utilities.formatDate(new Date(now), TZ, 'yyyyMMddHHmmss'), req.id, me.empId, fmt_(now), S_(e.status), S_(e.action).slice(0, 2000), S_(e.remarks).slice(0, 1000), me.name, me.role, pid, now]);
    }
    return { ok: true };
  }
  throw new Error('Unknown action');
}
