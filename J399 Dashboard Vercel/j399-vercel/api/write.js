'use strict';
/* POST /api/write  { ops: [ { op: 'set'|'update'|'delete', path: 'data/team/<jenis>/<id>', data } ] }
   Hanya dengan kunci editor (EDIT_PASSWORD). Jawaban: { hasil: [ { ok: true } | { ok: false, code } ] } */
const L = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return L.kirim(res, 405, { error: 'metode_tidak_didukung' });
  const h = L.hak(req);
  if (!h.edit) {
    if (h.kunciSalah) await L.tidur(600);
    return L.kirim(res, h.editDisetel ? 401 : 403, { error: h.editDisetel ? 'sandi_salah' : 'edit_belum_diaktifkan' });
  }
  if (!L.konfigRedis()) return L.kirim(res, 503, { error: 'tidak_ada_penyimpanan' });

  let body;
  try { body = await L.bacaBody(req); } catch (e) { return L.kirim(res, e.kode || 400, { error: e.message }); }
  const ops = Array.isArray(body.ops) ? body.ops : [];
  if (!ops.length || ops.length > 200) return L.kirim(res, 400, { error: 'jumlah_op_tidak_valid' });

  const hasil = new Array(ops.length);
  const target = [];
  ops.forEach((o, i) => {
    const m = L.POLA_PATH.exec(String((o && o.path) || ''));
    if (!m || !['set', 'update', 'delete'].includes(o.op)) { hasil[i] = { ok: false, code: 'invalid_argument' }; return; }
    if (o.op !== 'delete') {
      const g = L.cekDoc(o.data);
      if (g) { hasil[i] = { ok: false, code: 'invalid_argument', pesan: g }; return; }
    }
    target.push({ i, n: m[1], id: m[2], op: o.op, data: o.data });
  });

  try {
    /* dokumen lama, hanya untuk op "update" */
    const lama = new Map();
    const perlu = [...new Set(target.filter((t) => t.op === 'update').map((t) => t.n + '|' + t.id))];
    if (perlu.length) {
      const r = await L.pipeline(perlu.map((k) => { const [n, id] = k.split('|'); return ['HGET', L.kunci(n), id]; }));
      perlu.forEach((k, j) => { if (r[j]) { try { lama.set(k, JSON.parse(r[j])); } catch (e) { /* dianggap tidak ada */ } } });
    }
    /* terapkan berurutan; "lama" menjadi lapisan perubahan dalam satu permintaan */
    const cmd = [], idx = [];
    for (const t of target) {
      const k = t.n + '|' + t.id;
      if (t.op === 'delete') { lama.delete(k); cmd.push(['HDEL', L.kunci(t.n), t.id]); }
      else if (t.op === 'set') { lama.set(k, t.data); cmd.push(['HSET', L.kunci(t.n), t.id, JSON.stringify(t.data)]); }
      else {
        if (!lama.has(k)) { hasil[t.i] = { ok: false, code: 'invalid_argument', pesan: 'dokumen_belum_ada' }; continue; }
        const gab = Object.assign({}, lama.get(k), t.data);
        lama.set(k, gab);
        cmd.push(['HSET', L.kunci(t.n), t.id, JSON.stringify(gab)]);
      }
      idx.push(t.i);
    }
    if (cmd.length) await L.pipeline(cmd);
    idx.forEach((i) => { hasil[i] = { ok: true }; });
  } catch (e) {
    return L.kirim(res, 503, { error: 'penyimpanan_gagal', detail: String(e.message || e).slice(0, 160) });
  }
  return L.kirim(res, 200, { hasil });
};
