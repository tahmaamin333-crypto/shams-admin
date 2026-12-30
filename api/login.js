// GitHub device flow: step 1 - ask GitHub for a user code.
const { seal } = require('../lib/auth');

module.exports = async (req, res) => {
  const id = process.env.GH_CLIENT_ID;
  if (!id) { res.status(500).send('missing_client_id'); return; }
  const r = await fetch('https://github.com/login/device/code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify({ client_id: id, scope: 'public_repo' })
  });
  const j = await r.json().catch(() => ({}));
  if (!j.device_code || !j.user_code) { res.status(502).send('github_error'); return; }
  const dev = seal({ dc: j.device_code, exp: Date.now() + 15 * 60 * 1000 });
  res.setHeader('Set-Cookie', 'shams_dev=' + encodeURIComponent(dev) + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=900');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>دخول لوحة التحكم</title>
<style>body{font-family:"Segoe UI",Tahoma,Arial,sans-serif;background:#f4f7fb;color:#16233a;margin:0;padding:24px;text-align:center}
.c{max-width:420px;margin:20px auto;background:#fff;border-radius:16px;padding:22px}
.code{font-size:30px;letter-spacing:6px;direction:ltr;font-weight:700;background:#eef2f8;border-radius:12px;padding:14px;margin:14px 0}
a.b{display:inline-block;background:#1f7a3d;color:#fff;text-decoration:none;padding:12px 18px;border-radius:10px;margin-top:6px}
.m{color:#5b6b82;font-size:13px;line-height:1.8}</style></head><body>
<div class="c"><h2>دخول بحساب جيت هاب</h2>
<p class="m">١) اضغط الزرار وانسخ الكود ده على جيت هاب:<br><span class="code">${j.user_code}</span>
٢) وافق على الصلاحية.<br>الصفحة دي هتفتح لوحدها أول ما توافق.</p>
<a class="b" href="${j.verification_uri}" target="_blank" rel="noopener">افتح جيت هاب</a>
<p class="m" id="s" style="margin-top:14px">مستني الموافقة…</p></div>
<script>
var t=0,iv=setInterval(function(){
  t++; if(t>90){clearInterval(iv);document.getElementById('s').textContent='انتهت المدة. ارجع واضغط دخول تاني.';return;}
  fetch('/api/poll',{method:'POST',credentials:'same-origin'}).then(function(r){return r.json()}).then(function(j){
    if(j.ok){clearInterval(iv);document.getElementById('s').textContent='تم الدخول…';location.replace('/');}
    else if(j.error==='not_allowed'){clearInterval(iv);document.getElementById('s').textContent='الحساب ده مش مسموح له.';}
  }).catch(function(){});
},5000);
</script></body></html>`);
};
