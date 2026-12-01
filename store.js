// Data layer: Firebase (real) or localStorage (demo mode when config.js is not filled).
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, doc, getDoc, setDoc, updateDoc, collection, query, where, onSnapshot, runTransaction, arrayUnion, writeBatch } from 'firebase/firestore';

const cfg = window.FIREBASE_CONFIG || {};
const SURL = (window.SHEET_URL || '').trim();
export const MODE = SURL ? 'sheet' : (!cfg.apiKey || /^PASTE/i.test(cfg.apiKey)) ? 'demo' : 'firebase';
export const DEMO = MODE === 'demo';
const mail = id => String(id).trim().toLowerCase().replace(/[^a-z0-9._-]/g, '') + '@ticketdesk.app';
const pad = (n, l = 2) => String(n).padStart(l, '0');
const mkId = n => { const d = new Date(); return `TKT-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(n, 4)}`; };

function friendly(e) {
  const c = e && e.code || '';
  if (/invalid-credential|user-not-found|wrong-password|invalid-email/.test(c)) return new Error('User ID or password is wrong');
  if (/email-already-in-use/.test(c)) return new Error('This User ID is already registered');
  if (/weak-password/.test(c)) return new Error('Password must be at least 6 characters');
  if (/network/.test(c)) return new Error('No internet connection');
  if (/permission-denied/.test(c)) return new Error('Not allowed (permission denied)');
  if (/too-many-requests/.test(c)) return new Error('Too many attempts. Try again later');
  return e instanceof Error ? e : new Error(String(e));
}

/* ---------------- Firebase ---------------- */
let auth, db, busy = false;
const fb = {
  init(cb) {
    const app = initializeApp(cfg);
    auth = getAuth(app);
    db = initializeFirestore(app, { localCache: persistentLocalCache(), experimentalAutoDetectLongPolling: true });
    onAuthStateChanged(auth, async u => {
      if (busy) return;
      if (!u) return cb(null);
      try {
        const s = await getDoc(doc(db, 'users', u.uid));
        if (!s.exists() || s.data().active === false) { await signOut(auth); return cb(null); }
        cb({ uid: u.uid, ...s.data() });
      } catch (e) { cb(null); }
    });
  },
  async login(empId, pw) {
    busy = true;
    try {
      const c = await signInWithEmailAndPassword(auth, mail(empId), pw);
      const s = await getDoc(doc(db, 'users', c.user.uid));
      if (!s.exists()) { await signOut(auth); throw new Error('Profile not found. Contact admin'); }
      if (s.data().active === false) { await signOut(auth); throw new Error('This account is deactivated'); }
      return { uid: c.user.uid, ...s.data() };
    } catch (e) { throw friendly(e); } finally { busy = false; }
  },
  async register(p, pw, asAdmin) {
    busy = true;
    let cred;
    try {
      cred = await createUserWithEmailAndPassword(auth, mail(p.empId), pw);
      const prof = { ...p, role: asAdmin ? 'admin' : 'employee', active: true, createdAt: Date.now() };
      if (asAdmin) {
        const b = writeBatch(db);
        b.set(doc(db, 'meta', 'adminLock'), { uid: cred.user.uid });
        b.set(doc(db, 'users', cred.user.uid), prof);
        await b.commit();
      } else await setDoc(doc(db, 'users', cred.user.uid), prof);
      return { uid: cred.user.uid, ...prof };
    } catch (e) {
      if (cred) { try { await cred.user.delete(); } catch (_) {} }
      if (asAdmin && /permission/.test(e.code || '')) throw new Error('An admin already exists. Ask the admin to create your account');
      throw friendly(e);
    } finally { busy = false; }
  },
  async createStaff(p, pw) {
    const sapp = initializeApp(cfg, 'sec' + Date.now());
    try {
      const sa = getAuth(sapp);
      const c = await createUserWithEmailAndPassword(sa, mail(p.empId), pw);
      await signOut(sa);
      await setDoc(doc(db, 'users', c.user.uid), { ...p, active: true, createdAt: Date.now() });
    } catch (e) { throw friendly(e); } finally { deleteApp(sapp).catch(() => {}); }
  },
  logout() { return signOut(auth); },
  subTickets(u, cb) {
    const col = collection(db, 'tickets');
    const q = u.role === 'admin' ? col : query(col, where(u.role === 'technician' ? 'assignedUid' : 'uid', '==', u.uid));
    return onSnapshot(q, s => cb(s.docs.map(d => d.data())), e => console.error(e));
  },
  subUsers(cb) { return onSnapshot(collection(db, 'users'), s => cb(s.docs.map(d => ({ uid: d.id, ...d.data() }))), e => console.error(e)); },
  async addTicket(t) {
    try {
      const n = await runTransaction(db, async tx => {
        const r = doc(db, 'meta', 'counter'); const s = await tx.get(r);
        const v = (s.exists() ? s.data().n : 0) + 1; tx.set(r, { n: v }); return v;
      });
      const id = mkId(n); await setDoc(doc(db, 'tickets', id), { ...t, id }); return id;
    } catch (e) { throw friendly(e); }
  },
  async patchTicket(id, patch, entry) {
    try { await updateDoc(doc(db, 'tickets', id), { ...patch, updatedAt: Date.now(), ...(entry ? { updates: arrayUnion(entry) } : {}) }); }
    catch (e) { throw friendly(e); }
  },
  async patchUser(uid, patch) { try { await updateDoc(doc(db, 'users', uid), patch); } catch (e) { throw friendly(e); } }
};

/* ---------------- Demo (localStorage) ---------------- */
const KEY = 'td_local_v3', SKEY = 'td_local_session';
let D, subs = [];
function seed() {
  const now = Date.now(), mkU = (uid, empId, name, role, dept, pw) => ({ uid, empId, name, role, dept, shift: 'A', phone: '', active: true, pw, createdAt: now });
  // Built-in logins (one each). Change these IDs/passwords here.
  const users = [mkU('u1', 'USER01', 'User', 'employee', 'Production', 'user123'), mkU('t1', 'TECH01', 'Technician', 'technician', 'Maintenance', 'tech123'), mkU('a1', 'ADMIN01', 'Admin', 'admin', 'Admin', 'admin123')];
  return { users, tickets: [], counter: 0 };
}
const load = () => { if (!D) { try { D = JSON.parse(localStorage.getItem(KEY)); } catch (_) {} if (!D) D = seed(); } return D; };
const save = () => { localStorage.setItem(KEY, JSON.stringify(D)); subs.forEach(s => s.fire()); };
const strip = u => { const { pw, ...r } = u; return r; };
const demo = {
  init(cb) { load(); const id = localStorage.getItem(SKEY); const u = D.users.find(x => x.uid === id && x.active !== false); cb(u ? strip(u) : null); },
  async login(empId, pw) {
    load(); const u = D.users.find(x => x.empId.toLowerCase() === String(empId).trim().toLowerCase());
    if (!u || u.pw !== pw) throw new Error('User ID or password is wrong');
    if (u.active === false) throw new Error('This account is deactivated');
    localStorage.setItem(SKEY, u.uid); return strip(u);
  },
  async register(p, pw, asAdmin) {
    load(); if (asAdmin) throw new Error('Admin setup is not available in demo mode');
    if (D.users.some(x => x.empId.toLowerCase() === p.empId.toLowerCase())) throw new Error('This User ID is already registered');
    const u = { ...p, uid: 'u' + Date.now(), role: 'employee', active: true, pw, createdAt: Date.now() }; D.users.push(u); save();
    localStorage.setItem(SKEY, u.uid); return strip(u);
  },
  async createStaff(p, pw) {
    load(); if (D.users.some(x => x.empId.toLowerCase() === p.empId.toLowerCase())) throw new Error('This User ID is already registered');
    D.users.push({ ...p, uid: 'x' + Date.now(), active: true, pw, createdAt: Date.now() }); save();
  },
  async logout() { localStorage.removeItem(SKEY); },
  subTickets(u, cb) {
    const s = { fire: () => cb(load().tickets.filter(t => u.role === 'admin' || (u.role === 'technician' ? t.assignedUid === u.uid : t.uid === u.uid)).map(t => JSON.parse(JSON.stringify(t)))) };
    subs.push(s); s.fire(); return () => { subs = subs.filter(x => x !== s); };
  },
  subUsers(cb) { const s = { fire: () => cb(load().users.map(strip)) }; subs.push(s); s.fire(); return () => { subs = subs.filter(x => x !== s); }; },
  async addTicket(t) { load(); D.counter++; const id = mkId(D.counter); D.tickets.push({ ...t, id }); save(); return id; },
  async patchTicket(id, patch, entry) { load(); const t = D.tickets.find(x => x.id === id); Object.assign(t, patch, { updatedAt: Date.now() }); if (entry) t.updates = [...(t.updates || []), entry]; save(); },
  async patchUser(uid, patch) { load(); Object.assign(D.users.find(x => x.uid === uid), patch); save(); }
};


/* ---------------- Google Sheets (Apps Script web app) ---------------- */
const TK_KEY = 'ptd_token';
let token = '', polls = [], timer = null;
try { token = localStorage.getItem(TK_KEY) || ''; } catch (_) {}
const setTok = t => { token = t || ''; try { t ? localStorage.setItem(TK_KEY, t) : localStorage.removeItem(TK_KEY); } catch (_) {} };
async function call(action, data = {}) {
  let r, j;
  try { r = await fetch(SURL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, token, ...data }) }); }
  catch (e) { throw new Error('No internet connection'); }
  try { j = await r.json(); } catch (e) { throw new Error('Server error. Check the Apps Script deployment'); }
  if (!j.ok) { if (j.auth) setTok(''); throw new Error(j.error || 'Server error'); }
  return j;
}
const pollAll = () => Promise.all(polls.map(p => p()));
function addPoll(fn, cb) {
  let last = '';
  const f = () => fn().then(list => { const s = JSON.stringify(list); if (s !== last) { last = s; cb(list); } }).catch(() => {});
  polls.push(f); f();
  if (!timer) timer = setInterval(() => { if (!document.hidden) pollAll(); }, 8000);
  return () => { polls = polls.filter(x => x !== f); if (!polls.length) { clearInterval(timer); timer = null; } };
}
const sheet = {
  async init(cb) { if (!token) return cb(null); try { cb((await call('me')).user); } catch (e) { cb(null); } },
  async login(empId, pw) { const j = await call('login', { empId, pw }); setTok(j.token); return j.user; },
  async register(p, pw, asAdmin) { const j = await call('register', { profile: p, pw, asAdmin: !!asAdmin }); setTok(j.token); return j.user; },
  async createStaff(p, pw) { await call('createStaff', { profile: p, pw }); await pollAll(); },
  async logout() { try { await call('logout'); } catch (_) {} setTok(''); },
  subTickets(u, cb) { return addPoll(async () => (await call('tickets')).tickets, cb); },
  subUsers(cb) { return addPoll(async () => (await call('users')).users, cb); },
  async addTicket(t) { const j = await call('addTicket', { ticket: t }); await pollAll(); return j.id; },
  async patchTicket(id, patch, entry) { await call('patchTicket', { id, patch, entry }); await pollAll(); },
  async patchUser(uid, patch) { await call('patchUser', { uid, patch }); await pollAll(); }
};

export const store = MODE === 'sheet' ? sheet : MODE === 'demo' ? demo : fb;
