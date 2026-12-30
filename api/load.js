const { session, gh, OWNER, REPO, FILE, BRANCH } = require('../lib/auth');

module.exports = async (req, res) => {
  const s = session(req);
  if (!s) { res.status(401).json({ error: 'unauthorized' }); return; }
  const r = await gh('/repos/' + OWNER + '/' + REPO + '/contents/' + FILE + '?ref=' + BRANCH, s.token);
  if (!r.ok || !r.json || !r.json.content) {
    res.status(502).json({ error: 'github_read_failed', status: r.status }); return;
  }
  const text = Buffer.from(r.json.content, 'base64').toString('utf8');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ login: s.login, sha: r.json.sha, content: text });
};
