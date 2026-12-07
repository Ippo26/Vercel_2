'use strict';
/* GET /api/data : semua data tersimpan + daftar master. Dilindungi VIEW_PASSWORD bila diset. */
const L = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'GET') return L.kirim(res, 405, { error: 'metode_tidak_didukung' });
  const h = L.hak(req);
  if (!h.lihat) {
    if (h.kunciSalah) await L.tidur(600);
    return L.kirim(res, 401, { error: 'perlu_sandi', perluLihat: true });
  }
  let docs, penyimpanan = 'redis', catatan = null;
  if (!L.konfigRedis()) { docs = L.bacaSeed(); penyimpanan = 'seed'; catatan = 'redis_belum_terhubung'; }
  else {
    try { docs = await L.bacaSemua(); }
    catch (e) { return L.kirim(res, 503, { error: 'penyimpanan_gagal', detail: String(e.message || e).slice(0, 160) }); }
  }
  return L.kirim(res, 200, {
    penyimpanan, catatan,
    edit: h.edit && penyimpanan === 'redis',
    editDisetel: h.editDisetel,
    perluLihat: h.perluLihat,
    docs,
    master_dept: L.SEED.master_dept || [],
    master_smt: L.SEED.master_smt || []
  });
};
