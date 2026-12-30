const crypto = require('crypto');

const SECRET = process.env.COOKIE_SECRET || '';
const LOGIN = (process.env.ALLOWED_LOGIN || 'tahmaamin333-crypto').toLowerCase();
const OWNER = process.env.REPO_OWNER || 'tahmaamin333-crypto';
const REPO = process.env.REPO_NAME || 'shams-elnile';
const BRANCH = process.env.BRANCH || 'main';
const FILE = process.env.FILE_PATH || 'products.json';

function key() {
  return crypto.createHash('sha256').update(SECRET).digest();
}

function seal(obj) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString('base64url');
}

function open(v) {
  if (!v) return null;
  try {
    const b = Buffer.from(v, 'base64url');
    const iv = b.subarray(0, 12), tag = b.subarray(12, 28), enc = b.subarray(28);
    const d = crypto.createDecipheriv('aes-256-gcm', key(), iv);
    d.setAuthTag(tag);
    const out = JSON.parse(Buffer.concat([d.update(enc), d.final()]).toString('utf8'));
    if (!out || !out.exp || out.exp < Date.now()) return null;
    return out;
  } catch (e) { return null; }
}

function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

function session(req) {
  const s = open(readCookie(req, 'shams_sess'));
  if (!s || !s.token || String(s.login || '').toLowerCase() !== LOGIN) return null;
  return s;
}

function setSession(res, sess) {
  const val = seal(sess);
  res.setHeader('Set-Cookie',
    'shams_sess=' + encodeURIComponent(val) + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' +
    Math.floor((sess.exp - Date.now()) / 1000));
}

function clearSession(res) {
  res.setHeader('Set-Cookie', 'shams_sess=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
}

async function gh(path, token, opts) {
  const r = await fetch('https://api.github.com' + path, Object.assign({
    headers: {
      'Authorization': 'Bearer ' + token,
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'shams-admin'
    }
  }, opts || {}));
  const text = await r.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch (e) { json = { raw: text }; }
  return { ok: r.ok, status: r.status, json };
}

module.exports = { seal, open, session, setSession, clearSession, readCookie, gh, LOGIN, OWNER, REPO, BRANCH, FILE };
