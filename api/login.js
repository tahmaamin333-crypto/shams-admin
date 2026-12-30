const crypto = require('crypto');

module.exports = async (req, res) => {
  const id = process.env.GH_CLIENT_ID;
  if (!id) { res.status(500).json({ error: 'missing_client_id' }); return; }
  const state = crypto.randomBytes(16).toString('base64url');
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const redirect = proto + '://' + host + '/api/callback';
  res.setHeader('Set-Cookie', 'shams_state=' + state + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600');
  const u = 'https://github.com/login/oauth/authorize?client_id=' + encodeURIComponent(id) +
    '&redirect_uri=' + encodeURIComponent(redirect) +
    '&scope=public_repo&state=' + encodeURIComponent(state) +
    '&allow_signup=false';
  res.writeHead(302, { Location: u });
  res.end();
};
