// Signs people in, loads the board and starts app.js.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-app.js';
import {
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, signOut
} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, collection, onSnapshot,
  setDoc, updateDoc, deleteDoc, deleteField, writeBatch, waitForPendingWrites, terminate, clearIndexedDbPersistence
} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-firestore.js';

const cfg = window.GLUMO_CONFIG || { firebase: {} };
const box = document.querySelector('#entry');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const $ = s => box.querySelector(s);
try { document.documentElement.dataset.th = localStorage.getItem('glumoTheme') || 'grey'; } catch (e) {}

let auth, db, user = null, started = false, stopSelf = () => {};

// ---------- screens before the board ----------

const screen = html => { box.innerHTML = `<div class="ent"><h1>GLUMO</h1>${html}<div role="alert"></div></div>`; };
const problem = t => { const a = $('[role=alert]'); if (a) a.textContent = t; };
const wait = t => screen(`<p role="status">${esc(t)}</p>`);
const outBtn = '<button class="txt" type="button" data-out>Sign out</button>';
const ERRORS = {
  'auth/invalid-credential': 'That email and password do not match.',
  'auth/user-not-found': 'That email and password do not match.',
  'auth/wrong-password': 'That email and password do not match.',
  'auth/email-already-in-use': 'There is already an account for this email. Sign in instead, or reset the password.',
  'auth/weak-password': 'Use a longer password.',
  'auth/password-does-not-meet-requirements': 'That password does not meet the requirements. Use a longer one.',
  'auth/invalid-email': 'Check the email address.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this page and try again.',
  'auth/unauthorized-domain': 'This web address is not allowed yet. Add it in Firebase under Authentication, Settings, Authorized domains.',
  'auth/operation-not-allowed': 'This way of signing in is not switched on in Firebase yet.'
};
const explain = e => ERRORS[e?.code] || ('Something went wrong: ' + (e?.message || e));
async function run(button, job) {
  problem(''); button.disabled = true;
  try { await job(); } catch (e) { if (!/popup-closed|cancelled-popup/.test(e?.code || '')) problem(explain(e)); }
  button.disabled = false;
}

function signInScreen(create = false) {
  screen(`<h2>${create ? 'Create your account' : 'Sign in to the studio board'}</h2>
    <button data-google type="button">Continue with Google</button>
    <div class="or">or use your email</div>
    <form><label>Email<input name="email" type="email" autocomplete="email" required></label>
    <label>Password<input name="password" type="password" autocomplete="${create ? 'new-password' : 'current-password'}" minlength="${create ? 8 : 1}" required></label>
    <button class="main">${create ? 'Create account' : 'Sign in'}</button></form>
    <div class="row2"><button class="txt" type="button" data-swap>${create ? 'I already have an account' : 'Create an account'}</button>${create ? '' : '<button class="txt" type="button" data-reset>Forgot password</button>'}</div>`);
  $('[data-google]').onclick = e => run(e.target, () => signInWithPopup(auth, new GoogleAuthProvider()));
  $('[data-swap]').onclick = () => signInScreen(!create);
  $('form').onsubmit = e => {
    e.preventDefault();
    const { email, password } = Object.fromEntries(new FormData(e.target));
    run($('form button'), async () => {
      if (!create) return void await signInWithEmailAndPassword(auth, email.trim(), password);
      const c = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await sendEmailVerification(c.user);
    });
  };
  const reset = $('[data-reset]');
  if (reset) reset.onclick = () => run(reset, async () => {
    const email = $('[name=email]').value.trim();
    if (!email) { $('[name=email]').focus(); return problem('Enter your email first, then select Forgot password again.'); }
    await sendPasswordResetEmail(auth, email);
    problem('If that account exists, a reset email is on its way.');
  });
}

function verifyScreen() {
  screen(`<h2>Confirm your email</h2><p>We sent a link to <b>${esc(user.email)}</b>. Open it, then come back here. Check your spam folder too.</p>
    <button class="main" type="button" data-done>I have confirmed it</button>
    <div class="row2"><button class="txt" type="button" data-again>Send the email again</button>${outBtn}</div>`);
  $('[data-done]').onclick = e => run(e.target, async () => {
    await user.reload();
    if (!user.emailVerified) return problem('Not confirmed yet. Open the link in the email first.');
    await user.getIdToken(true);
    enter();
  });
  $('[data-again]').onclick = e => run(e.target, async () => { await sendEmailVerification(user); problem('Sent.'); });
}

const okName = n => /^[^/_.][^/]{0,29}$/.test(n);
const isAdmin = () => user.emailVerified && (user.email || '').toLowerCase() === (cfg.adminEmail || '').trim().toLowerCase();

function profileScreen() {
  screen(`<h2>Create your profile</h2><p>${isAdmin() ? 'You are the admin of this board.' : 'The admin approves new members before they can see the board.'}</p>
    <form><label>Your name<input name="name" maxlength="30" autocomplete="name" value="${esc((user.displayName || '').slice(0, 30))}" required></label>
    <label>Photo (optional)<input name="photo" type="file" accept="image/*"></label>
    <button class="main">${isAdmin() ? 'Open the board' : 'Ask to join'}</button></form>${outBtn}`);
  $('form').onsubmit = e => {
    e.preventDefault();
    const name = $('[name=name]').value.trim(), file = $('[name=photo]').files[0];
    if (!okName(name)) return problem('Use 1 to 30 characters, without a slash.');
    run($('form button'), async () => {
      const pic = file ? await avatar(file) : '';
      const b = writeBatch(db);
      b.set(doc(db, 'members', user.uid), { name, pic, role: isAdmin() ? 'admin' : 'member', mode: isAdmin() ? 'edit' : 'pending', add: true, board: true });
      b.set(doc(db, 'names', name.toLowerCase()), { uid: user.uid });
      b.set(doc(db, 'emails', user.uid), { email: user.email });
      try { await b.commit(); } catch (err) {
        if (err.code === 'permission-denied') return problem('That name is already taken. Choose another one.');
        throw err;
      }
    });
  };
}

async function avatar(file) {
  const im = await createImageBitmap(file), c = document.createElement('canvas'), s = Math.min(im.width, im.height);
  c.width = c.height = 160;
  c.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 160, 160);
  return c.toDataURL('image/webp', .85);
}

function waitingScreen(m) {
  if (m.mode === 'removed') {
    const asked = m.rejoinReq > (m.rejoinDismissed || 0);
    screen(`<h2>Your access was removed</h2><p>${asked ? 'Your request to rejoin was sent. This page opens the board as soon as the admin approves it.' : m.rejoinDismissed ? 'The admin declined your last request. You can ask again.' : 'You can ask the admin to let you back in.'}</p>
      ${asked ? '' : '<button class="main" type="button" data-rejoin>Ask to rejoin</button>'}${outBtn}`);
    const b = $('[data-rejoin]');
    if (b) b.onclick = () => run(b, () => updateDoc(doc(db, 'members', user.uid), { rejoinReq: Date.now() }));
  } else {
    screen(`<h2>Waiting for approval</h2><p>Hi <b>${esc(m.name)}</b>. The admin has to approve you first. This page opens the board by itself when that happens.</p>${outBtn}`);
  }
}

// ---------- the board ----------

const SHARED = ['nodes', 'refs', 'notes', 'arrows', 'off', 'tf', 'meta', 'reqs', 'config'];
const COLLECTIONS = () => user && isAdmin() ? [...SHARED, 'trash', 'reviews'] : SHARED;

async function start(me) {
  started = true;
  wait('Loading the board…');
  const live = {}, hooks = {};
  const fail = e => { if (e.code === 'permission-denied') return; console.error(e); problem('The board could not be loaded: ' + e.message); };
  const late = setTimeout(() => problem(navigator.onLine ? 'This takes longer than usual…' : 'You are offline. The board opens when you are connected again.'), 8000);

  // Start only with data the server has confirmed. An empty browser can then never overwrite the board.
  const watch = (ref, read) => new Promise(done => {
    let ready = false;
    const stop = onSnapshot(ref, { includeMetadataChanges: true }, s => {
      if (ready || s.metadata.fromCache) return;
      ready = true; read(s, true); done();
      onSnapshot(ref, n => read(n, false), fail); // read() ignores what it already knows
      stop();
    }, fail);
  });
  const share = list => {
    list.forEach(({ p, x }) => { if (x) live[p] = x; else delete live[p]; });
    if (hooks.docs && list.length) hooks.docs(list);
  };
  const members = {}, presence = {}, emails = {};
  // The first confirmed snapshot lists only what differs from the browser's cache, so read all of it.
  const changes = (s, first) => first ? s.docs.map(d => ({ type: 'added', doc: d })) : s.docChanges();
  const mirror = (into, name) => (s, first) => {
    changes(s, first).forEach(c => { if (c.type === 'removed') delete into[c.doc.id]; else into[c.doc.id] = c.doc.data(); });
    tell(name);
  };
  const tell = name => {
    if (!hooks[name]) return;
    if (name === 'members') hooks.members(Object.entries(members).map(([uid, m]) => ({ ...m, uid })));
    if (name === 'presence') hooks.presence(Object.values(presence));
    if (name === 'emails') hooks.emails(Object.fromEntries(Object.entries(emails).map(([k, v]) => [k, v.email])));
  };
  await Promise.all([
    ...COLLECTIONS().map(c => watch(collection(db, c), (s, first) => share(changes(s, first).map(d => ({ p: c + '/' + d.doc.id, x: d.type === 'removed' ? null : d.doc.data() }))))),
    watch(doc(db, 'private', user.uid), s => share([{ p: 'private/' + user.uid, x: s.exists() ? s.data() : null }])),
    watch(collection(db, 'members'), mirror(members, 'members')),
    watch(collection(db, 'presence'), mirror(presence, 'presence')),
    ...(isAdmin() ? [watch(collection(db, 'emails'), mirror(emails, 'emails'))] : [])
  ]);
  clearTimeout(late);

  const at = p => { const i = p.indexOf('/'); return doc(db, p.slice(0, i), p.slice(i + 1)); };
  window.GLUMO = {
    me, uid: user.uid, okName, hasDrive: !!cfg.driveUrl,
    first: () => live,
    connect(h) { Object.assign(hooks, h); ['members', 'presence', 'emails'].forEach(tell); h.self(me); selfHook = h.self; },
    async write(kind, p, data, gone = []) {
      if (kind === 'delete') return deleteDoc(at(p));
      if (kind === 'set') return setDoc(at(p), data);
      return updateDoc(at(p), { ...data, ...Object.fromEntries(gone.map(k => [k, deleteField()])) });
    },
    member: (uid, patch) => updateDoc(doc(db, 'members', uid), patch),
    async saveProfile(name, pic) {
      const mine = members[user.uid], b = writeBatch(db), was = mine.name.toLowerCase(), now = name.toLowerCase();
      const patch = { name, pic };
      if (mine.name !== name) patch.oldNames = [...new Set([...(mine.oldNames || []), mine.name])].slice(-5);
      b.update(doc(db, 'members', user.uid), patch);
      if (was !== now) { b.set(doc(db, 'names', now), { uid: user.uid }); b.delete(doc(db, 'names', was)); }
      await b.commit();
    },
    async forget(uid, name) {
      const b = writeBatch(db);
      b.delete(doc(db, 'members', uid)); b.delete(doc(db, 'names', name.toLowerCase()));
      b.delete(doc(db, 'emails', uid)); b.delete(doc(db, 'presence', uid));
      await b.commit();
    },
    live: info => setDoc(doc(db, 'presence', user.uid), info),
    async drive(action, data = {}) {
      const r = await fetch(cfg.driveUrl, { method: 'POST', body: JSON.stringify({ ...data, action, token: await user.getIdToken() }) });
      const j = await r.json();
      if (j.error) throw new Error(j.error);
      return j;
    },
    signOut: leave
  };
  const s = document.createElement('script');
  s.src = 'app.js';
  s.onerror = () => problem('The app could not be loaded. Reload the page.');
  document.body.append(s);
}
let selfHook = null;

async function leave() {
  // Give unsent changes a moment, then remove the board from this computer
  if (db && started) await Promise.race([waitForPendingWrites(db), new Promise(r => setTimeout(r, 4000))]);
  stopSelf();
  await signOut(auth);
  try { await terminate(db); await clearIndexedDbPersistence(db); } catch (e) {}
  try { indexedDB.deleteDatabase('glumoOnlineImg'); } catch (e) {}
  location.reload();
}
box.addEventListener('click', e => { if (e.target.closest('[data-out]')) leave(); });

function enter() {
  if (!user.emailVerified) return verifyScreen();
  wait('Signing you in…');
  stopSelf();
  let mode = '';
  stopSelf = onSnapshot(doc(db, 'members', user.uid), { includeMetadataChanges: true }, s => {
    if (s.metadata.fromCache || s.metadata.hasPendingWrites) return;
    const m = s.exists() ? s.data() : null;
    if (started) {
      if (!m || !['edit', 'view'].includes(m.mode)) return location.reload();
      if (m.mode !== mode && selfHook) selfHook(m);
      mode = m.mode;
      return;
    }
    if (!m) return profileScreen();
    if (isAdmin() && m.role !== 'admin') return void updateDoc(doc(db, 'members', user.uid), { role: 'admin', mode: 'edit' }).catch(e => problem(explain(e)));
    mode = m.mode;
    if (['edit', 'view'].includes(mode)) start(m); else waitingScreen(m);
  }, e => { if (!started) { screen(outBtn); problem(e.code === 'permission-denied' ? 'The database refused access. Check that firestore.rules is published.' : explain(e)); } });
}

if (!cfg.firebase?.apiKey) {
  screen('<h2>Not set up yet</h2><p>Fill in <b>config.js</b> first. SETUP.md explains each step.</p>');
} else {
  const app = initializeApp(cfg.firebase);
  auth = getAuth(app);
  db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  onAuthStateChanged(auth, u => {
    if (started && u?.uid !== user?.uid) return location.reload();
    if (started) return;
    user = u;
    if (u) enter(); else signInScreen();
  });
}
