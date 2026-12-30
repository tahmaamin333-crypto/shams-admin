const { setSession, readCookie, LOGIN } = require('../lib/auth');

module.exports = async (req, res) => {
  const url = new URL(req.url, 'https://x');
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const cookieState = readCookie(req, 'shams_state');
  if (!code || !state || !cookieState || state !== cookieState) {
    res.status(400).send('bad state'); return;
  }
  const body = new URLSearchParams({
    client_id: process.env.GH_CLIENT_ID,
    client_secret: process.env.GH_CLIENT_SECRET,
    code
  });
  const tr = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },
    body
  });
  const tj = await tr.json().catch(() => ({}));
  const token = tj.access_token;
  if (!token) { res.status(401).send('no token'); return; }

  const ur = await fetch('https://api.github.com/user', {
    headers: { 'Authorization': 'Bearer ' + token, 'Accept': 'application/vnd.github+json', 'User-Agent': 'shams-admin' }
  });
  const user = await ur.json().catch(() => ({}));
  const login = String(user.login || '').toLowerCase();
  if (login !== LOGIN) {
    res.status(403).send('not allowed');
    return;
  }
  setSession(res, { login, token, exp: Date.now() + 30 * 24 * 3600 * 1000 });
  res.writeHead(302, { Location: '/' });
  res.end();
};
