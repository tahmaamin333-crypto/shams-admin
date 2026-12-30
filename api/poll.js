// GitHub device flow: step 2 - poll for the token, verify identity, set session.
const { open, readCookie, setSession, LOGIN } = require('../lib/auth');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ error: 'method' }); return; }
  const dev = open(readCookie(req, 'shams_dev'));
  if (!dev || !dev.dc) { res.status(400).json({ error: 'no_device_code' }); return; }
  const r = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify({
      client_id: process.env.GH_CLIENT_ID,
      device_code: dev.dc,
      grant_type: 'urn:ietf:params:oauth:grant-type:device_code'
    })
  });
  const j = await r.json().catch(() => ({}));
  if (j.error === 'authorization_pending' || j.error === 'slow_down') { res.status(200).json({ pending: true }); return; }
  if (!j.access_token) { res.status(200).json({ error: j.error || 'no_token' }); return; }
  const token = j.access_token;
  const ur = await fetch('https://api.github.com/user', {
    headers: { 'Authorization': 'Bearer ' + token, 'Accept': 'application/vnd.github+json', 'User-Agent': 'shams-admin' }
  });
  const u = await ur.json().catch(() => ({}));
  const login = String(u.login || '').toLowerCase();
  if (login !== LOGIN) { res.status(403).json({ error: 'not_allowed' }); return; }
  setSession(res, { login, token, exp: Date.now() + 30 * 24 * 3600 * 1000 });
  res.setHeader('Set-Cookie', [
    'shams_dev=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0',
    res.getHeader('Set-Cookie')
  ]);
  res.status(200).json({ ok: true, login });
};
