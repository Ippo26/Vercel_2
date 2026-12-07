'use strict';
/* Pustaka bersama untuk fungsi API.
   Penyimpanan: Redis lewat REST (Upstash, dipasang dari Vercel Marketplace), tanpa paket npm.
   Satu hash per jenis data: j399:toko_bulanan, j399:dept_bulanan, j399:team_smt (field = id dokumen, isi = JSON). */

const crypto = require('crypto');
const SEED = require('./_seed.json');

const NAMA_DATA = ['toko_bulanan', 'dept_bulanan', 'team_smt'];
const PREFIX = (process.env.J399_PREFIX || 'j399').replace(/[^A-Za-z0-9_-]/g, '') || 'j399';
const kunci = (n) => `${PREFIX}:${n}`;
const KUNCI_SEED = `${PREFIX}:seeded`;

const env = (...nama) => { for (const n of nama) if (process.env[n]) return process.env[n]; return ''; };
const NAMA_URL = ['UPSTASH_REDIS_REST_URL', 'KV_REST_API_URL', 'REDIS_REST_URL'];
const NAMA_TOKEN = ['UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_TOKEN', 'REDIS_REST_TOKEN'];

function konfigRedis() {
  const url = env(...NAMA_URL), token = env(...NAMA_TOKEN);
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ''), token };
}

class GalatRedis extends Error {}

async function pipeline(perintah) {
  const c = konfigRedis();
  if (!c) throw new GalatRedis('redis_belum_terhubung');
  let r;
  try {
    r = await fetch(c.url + '/pipeline', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + c.token, 'Content-Type': 'application/json' },
      body: JSON.stringify(perintah)
    });
  } catch (e) { throw new GalatRedis('redis_tidak_terjangkau'); }
  if (!r.ok) throw new GalatRedis('redis_http_' + r.status);
  const j = await r.json();
  if (!Array.isArray(j)) throw new GalatRedis('redis_jawaban_aneh');
  return j.map((x) => { if (x && x.error) throw new GalatRedis('redis: ' + x.error); return x ? x.result : null; });
}

/* HGETALL dari REST berupa larik datar [field, nilai, ...]; terima juga objek. */
function hashKeObjek(hasil) {
  const out = {};
  if (Array.isArray(hasil)) {
    for (let i = 0; i + 1 < hasil.length; i += 2) { try { out[hasil[i]] = JSON.parse(hasil[i + 1]); } catch (e) { /* abaikan baris rusak */ } }
  } else if (hasil && typeof hasil === 'object') {
    for (const [k, v] of Object.entries(hasil)) { try { out[k] = typeof v === 'string' ? JSON.parse(v) : v; } catch (e) { /* abaikan */ } }
  }
  return out;
}

/* Isi awal dari _seed.json. HSETNX: tidak pernah menimpa data yang sudah ada. Hanya jalan sekali (penanda j399:seeded). */
async function isiAwal() {
  const cmd = [];
  for (const n of NAMA_DATA) for (const [id, doc] of Object.entries(SEED[n] || {})) cmd.push(['HSETNX', kunci(n), id, JSON.stringify(doc)]);
  cmd.push(['SET', KUNCI_SEED, new Date().toISOString()]);
  await pipeline(cmd);
}

async function bacaSemua() {
  const ambil = () => pipeline([['EXISTS', KUNCI_SEED], ...NAMA_DATA.map((n) => ['HGETALL', kunci(n)])]);
  let r = await ambil();
  if (!r[0]) { await isiAwal(); r = await ambil(); }
  const docs = {};
  NAMA_DATA.forEach((n, i) => { docs[n] = hashKeObjek(r[i + 1]); });
  return docs;
}

function bacaSeed() {
  const docs = {};
  for (const n of NAMA_DATA) docs[n] = JSON.parse(JSON.stringify(SEED[n] || {}));
  return docs;
}

/* ---------- sandi ---------- */
const hash = (s) => crypto.createHash('sha256').update(String(s), 'utf8').digest();
function samaAman(a, b) { return !!a && !!b && crypto.timingSafeEqual(hash(a), hash(b)); }

const tidur = (ms) => new Promise((r) => setTimeout(r, ms));

/* Hak akses dari kunci yang dikirim peramban (header x-key). */
function hak(req) {
  const k = String(req.headers['x-key'] || '').slice(0, 200);
  const sandiEdit = process.env.EDIT_PASSWORD || '';
  const sandiLihat = process.env.VIEW_PASSWORD || '';
  const edit = samaAman(k, sandiEdit);
  const lihat = !sandiLihat || edit || samaAman(k, sandiLihat);
  return { kunci: k, edit, lihat, perluLihat: !!sandiLihat, editDisetel: !!sandiEdit, kunciSalah: !!k && !edit && !(sandiLihat && samaAman(k, sandiLihat)) };
}

/* ---------- HTTP ---------- */
function kirim(res, kode, obj) {
  res.statusCode = kode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(obj));
}

async function bacaBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  let teks = '';
  if (typeof req.body === 'string') teks = req.body;
  else if (Buffer.isBuffer(req.body)) teks = req.body.toString('utf8');
  else {
    const potongan = [];
    let total = 0;
    for await (const p of req) { total += p.length; if (total > 1.5e6) throw Object.assign(new Error('terlalu_besar'), { kode: 413 }); potongan.push(p); }
    teks = Buffer.concat(potongan).toString('utf8');
  }
  try { return JSON.parse(teks || '{}'); } catch (e) { throw Object.assign(new Error('json_rusak'), { kode: 400 }); }
}

/* ---------- validasi tulis ---------- */
const POLA_PATH = /^data\/team\/(toko_bulanan|dept_bulanan|team_smt)\/([A-Za-z0-9_.-]{1,64})$/;
const POLA_KUNCI_DOC = /^[A-Za-z0-9_]{1,40}$/;
function cekDoc(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return 'isi harus objek';
  const ks = Object.keys(d);
  if (ks.length > 40) return 'terlalu banyak kolom';
  for (const k of ks) {
    if (!POLA_KUNCI_DOC.test(k) || k === 'id' || k === '__proto__') return 'nama kolom tidak valid: ' + k;
    const v = d[k];
    if (v === null || typeof v === 'boolean') continue;
    if (typeof v === 'number') { if (!Number.isFinite(v)) return 'angka tidak valid: ' + k; continue; }
    if (typeof v === 'string') { if (v.length > 600) return 'teks terlalu panjang: ' + k; continue; }
    return 'jenis nilai tidak didukung: ' + k;
  }
  return null;
}

module.exports = { NAMA_DATA, SEED, kunci, konfigRedis, NAMA_URL, NAMA_TOKEN, pipeline, bacaSemua, bacaSeed, hak, kirim, bacaBody, tidur, POLA_PATH, cekDoc, GalatRedis };
