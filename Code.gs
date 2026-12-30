/**
 * Glumo image server.
 *
 * It runs as you, the folder's owner, so the Drive folder stays private and
 * is never shared with anyone. Every request must carry a Firebase login.
 * The server asks Firestore for that person's profile, and Firestore refuses
 * a fake or expired login. Only approved people get any further.
 */
const PROJECT_ID = 'glumo-83ebc';

const MAX_IMAGE = 11 * 1024 * 1024; // characters of base64, about 8 MB
const KEEP_BACKUPS = 30;

/** Run this once by hand. It creates the private folder and prints its link. */
function setup() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('images')) {
    const root = DriveApp.createFolder('Glumo studio board');
    props.setProperty('images', root.createFolder('images').getId());
    props.setProperty('backups', root.createFolder('backups').getId());
  }
  const images = DriveApp.getFolderById(props.getProperty('images'));
  console.log('Ready. Your private folder: ' + images.getParents().next().getUrl());
}

function doGet() {
  return reply_({ ok: true, message: 'Glumo image server is running.' });
}

function doPost(e) {
  try {
    const q = JSON.parse(e.postData.contents);
    const who = person_(q.token);
    const admin = who.role === 'admin';
    const editor = admin || who.mode === 'edit';
    if (!editor && who.mode !== 'view') throw new Error('No access');

    if (q.action === 'get') return reply_(getImages_(q));
    if (q.action === 'put' && editor) return reply_(putImage_(q));
    if (q.action === 'clean' && admin) return reply_(clean_(q));
    if (q.action === 'backup' && admin) return reply_(backup_(q));
    if (q.action === 'backups' && admin) return reply_({ names: backupFiles_().map(f => f.getName()) });
    if (q.action === 'backupGet' && admin) return reply_(backupGet_(q));
    throw new Error('Not allowed');
  } catch (err) {
    return reply_({ error: String((err && err.message) || err) });
  }
}

/** Who is asking? Firestore checks the login's signature, age and project. */
function person_(token) {
  if (typeof token !== 'string' || token.length > 5000 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) throw new Error('Not signed in');
  const cache = CacheService.getScriptCache();
  const key = Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token));
  const hit = cache.get(key);
  if (hit) return JSON.parse(hit);

  let part = token.split('.')[1];
  while (part.length % 4) part += '=';
  const uid = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(part)).getDataAsString()).sub;
  if (!/^\w+$/.test(uid || '')) throw new Error('Not signed in');

  const res = UrlFetchApp.fetch(
    'https://firestore.googleapis.com/v1/projects/' + PROJECT_ID + '/databases/(default)/documents/members/' + uid,
    { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true }
  );
  if (res.getResponseCode() !== 200) throw new Error('Not signed in');
  const f = JSON.parse(res.getContentText()).fields || {};
  const who = {
    role: f.role ? f.role.stringValue : '',
    mode: f.mode ? f.mode.stringValue : ''
  };
  cache.put(key, JSON.stringify(who), 120); // a removed member loses access within two minutes
  return who;
}

function folder_(name) {
  const id = PropertiesService.getScriptProperties().getProperty(name);
  if (!id) throw new Error('Run setup() in the script editor first');
  return DriveApp.getFolderById(id);
}

function find_(folder, name) {
  const it = folder.getFilesByName(name);
  return it.hasNext() ? it.next() : null;
}

function getImages_(q) {
  const folder = folder_('images'), files = {};
  (Array.isArray(q.ids) ? q.ids : []).slice(0, 8).forEach(id => {
    if (!/^\w+$/.test(id)) return;
    const file = find_(folder, id);
    if (!file) return;
    const blob = file.getBlob();
    files[id] = 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
  });
  return { files: files };
}

function putImage_(q) {
  if (!/^\w{1,40}$/.test(q.id || '')) throw new Error('Bad image name');
  if (typeof q.data !== 'string' || q.data.length > MAX_IMAGE) throw new Error('Image is too large');
  const m = q.data.match(/^data:(image\/(?:webp|png|jpeg|gif));base64,/);
  if (!m) throw new Error('Not an image');
  const folder = folder_('images');
  if (!find_(folder, q.id)) { // never overwrite somebody's image
    folder.createFile(Utilities.newBlob(Utilities.base64Decode(q.data.slice(m[0].length)), m[1], q.id));
  }
  return { ok: true };
}

/** Moves images the board no longer uses to Drive's trash (kept there for 30 days). */
function clean_(q) {
  if (!Array.isArray(q.used)) throw new Error('Missing list');
  const used = new Set(q.used), old = Date.now() - 864e5, it = folder_('images').getFiles();
  let removed = 0;
  while (it.hasNext()) {
    const f = it.next();
    if (!used.has(f.getName()) && f.getDateCreated().getTime() < old) { f.setTrashed(true); removed++; }
  }
  return { removed: removed };
}

function backupFiles_() {
  const it = folder_('backups').getFiles(), list = [];
  while (it.hasNext()) list.push(it.next());
  return list.sort((a, b) => b.getName().localeCompare(a.getName()));
}

function backup_(q) {
  if (typeof q.data !== 'string') throw new Error('Missing data');
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), q.daily ? 'yyyy-MM-dd' : 'yyyy-MM-dd HH-mm-ss');
  const name = 'board ' + stamp + '.json';
  if (!find_(folder_('backups'), name)) folder_('backups').createFile(name, q.data, 'application/json');
  backupFiles_().slice(KEEP_BACKUPS).forEach(f => f.setTrashed(true));
  return { name: name };
}

function backupGet_(q) {
  const file = /^board [\d -]+\.json$/.test(q.name || '') && find_(folder_('backups'), q.name);
  if (!file) throw new Error('Backup not found');
  return { data: file.getBlob().getDataAsString() };
}

function reply_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
