'use strict';
/* Server lokal untuk mencoba dashboard tanpa Vercel:  node dev-server.js
   - Menyajikan folder public/ dan fungsi di api/ (sama seperti di Vercel).
   - Memakai Redis tiruan di memori, jadi data kembali ke isi awal setiap server dimulai ulang.
   - Kata sandi uji: EDIT_PASSWORD=edit123 (ubah lewat variabel lingkungan bila perlu). Tanpa VIEW_PASSWORD. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { buat } = require('./tests/mock-redis');

const PORT = Number(process.env.PORT || 3000);
const TOKEN = 'token-lokal';
const redis = buat(TOKEN);
redis.server.listen(0, '127.0.0.1', () => {
  process.env.UPSTASH_REDIS_REST_URL = 'http://127.0.0.1:' + redis.server.address().port;
  process.env.UPSTASH_REDIS_REST_TOKEN = TOKEN;
  if (!process.env.EDIT_PASSWORD) process.env.EDIT_PASSWORD = 'edit123';
  mulai();
});

const JENIS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml' };
function mulai() {
  http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x');
    const api = /^\/api\/([a-z]+)$/.exec(u.pathname);
    if (api && fs.existsSync(path.join(__dirname, 'api', api[1] + '.js')) && !api[1].startsWith('_')) {
      try { return await require('./api/' + api[1] + '.js')(req, res); }
      catch (e) { res.statusCode = 500; return res.end('galat: ' + e.message); }
    }
    let f = u.pathname === '/' ? '/index.html' : u.pathname;
    f = path.normalize(path.join(__dirname, 'public', f));
    if (!f.startsWith(path.join(__dirname, 'public')) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end('tidak ada'); }
    res.setHeader('Content-Type', JENIS[path.extname(f)] || 'application/octet-stream');
    fs.createReadStream(f).pipe(res);
  }).listen(PORT, () => console.log(`Dashboard lokal: http://localhost:${PORT}  (kata sandi editor uji: ${process.env.EDIT_PASSWORD})`));
}
