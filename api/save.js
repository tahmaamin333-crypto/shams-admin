const { session, gh, OWNER, REPO, FILE, BRANCH } = require('../lib/auth');

function valid(text) {
  let d;
  try { d = JSON.parse(text); } catch (e) { return 'bad_json'; }
  if (!d || !Array.isArray(d.products)) return 'no_products';
  if (d.products.length < 1 || d.products.length > 500) return 'bad_count';
  for (const p of d.products) {
    if (typeof p.id !== 'string' || !p.id) return 'bad_id';
    if (!(p.price === null || (Number.isInteger(p.price) && p.price >= 0))) return 'bad_price:' + p.id;
    if (typeof p.name !== 'string' || !p.name) return 'bad_name:' + p.id;
  }
  return null;
}

module.exports = async (req, res) => {
  const s = session(req);
  if (!s) { res.status(401).json({ error: 'unauthorized' }); return; }
  if (req.method !== 'POST') { res.status(405).json({ error: 'method' }); return; }

  let raw = '';
  await new Promise((resolve, reject) => {
    let n = 0;
    req.on('data', (c) => { n += c.length; if (n > 2 * 1024 * 1024) { reject(new Error('too_large')); req.destroy(); } else raw += c; });
    req.on('end', resolve);
    req.on('error', reject);
  }).catch(() => { raw = ''; });
  if (!raw) { res.status(400).json({ error: 'empty' }); return; }

  let payload;
  try { payload = JSON.parse(raw); } catch (e) { res.status(400).json({ error: 'bad_body' }); return; }
  const text = typeof payload.content === 'string' ? payload.content : '';
  const bad = valid(text);
  if (bad) { res.status(400).json({ error: bad }); return; }

  const cur = await gh('/repos/' + OWNER + '/' + REPO + '/contents/' + FILE + '?ref=' + BRANCH, s.token);
  if (!cur.ok) { res.status(502).json({ error: 'github_read_failed', status: cur.status }); return; }

  const put = await gh('/repos/' + OWNER + '/' + REPO + '/contents/' + FILE, s.token, {
    method: 'PUT',
    headers: {
      'Authorization': 'Bearer ' + s.token,
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'shams-admin',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      message: 'تحديث أسعار من لوحة التحكم',
      content: Buffer.from(text, 'utf8').toString('base64'),
      sha: cur.json.sha,
      branch: BRANCH
    })
  });
  if (!put.ok) { res.status(502).json({ error: 'github_write_failed', status: put.status, detail: put.json }); return; }
  res.status(200).json({
    ok: true,
    commit: put.json.commit && put.json.commit.sha,
    url: put.json.commit && put.json.commit.html_url
  });
};
