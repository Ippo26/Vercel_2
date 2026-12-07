'use strict';
/* Redis tiruan yang menjawab format REST Upstash (POST /pipeline) untuk perintah yang dipakai dashboard.
   Hanya untuk uji lokal; tidak dipakai di Vercel. */
const http = require('http');

function buat(token) {
  const hashes = new Map(), strings = new Map();
  const log = [];
  const jalan = (c) => {
    const [op, key, ...a] = c.map((x) => (typeof x === 'string' ? x : String(x)));
    log.push(op);
    switch (op.toUpperCase()) {
      case 'EXISTS': return strings.has(key) || hashes.has(key) ? 1 : 0;
      case 'SET': strings.set(key, a[0]); return 'OK';
      case 'HSETNX': { const h = hashes.get(key) || new Map(); hashes.set(key, h); if (h.has(a[0])) return 0; h.set(a[0], a[1]); return 1; }
      case 'HSET': { const h = hashes.get(key) || new Map(); hashes.set(key, h); let n = 0; for (let i = 0; i < a.length; i += 2) { if (!h.has(a[i])) n++; h.set(a[i], a[i + 1]); } return n; }
      case 'HGET': { const h = hashes.get(key); return h && h.has(a[0]) ? h.get(a[0]) : null; }
      case 'HDEL': { const h = hashes.get(key); return h && h.delete(a[0]) ? 1 : 0; }
      case 'HGETALL': { const h = hashes.get(key); const out = []; if (h) for (const [k, v] of h) out.push(k, v); return out; }
      default: throw new Error('ERR unknown command ' + op);
    }
  };
  const server = http.createServer((req, res) => {
    if (req.headers.authorization !== 'Bearer ' + token) { res.statusCode = 401; return res.end('{"error":"Unauthorized"}'); }
    if (req.method !== 'POST' || req.url !== '/pipeline') { res.statusCode = 404; return res.end('{}'); }
    const parts = [];
    req.on('data', (p) => parts.push(p));
    req.on('end', () => {
      let cmds;
      try { cmds = JSON.parse(Buffer.concat(parts).toString()); } catch (e) { res.statusCode = 400; return res.end('{"error":"bad json"}'); }
      const out = cmds.map((c) => { try { return { result: jalan(c) }; } catch (e) { return { error: e.message }; } });
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(out));
    });
  });
  return { server, hashes, strings, log };
}
module.exports = { buat };
