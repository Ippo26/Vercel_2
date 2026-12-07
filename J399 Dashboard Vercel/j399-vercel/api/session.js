'use strict';
/* GET /api/session : memeriksa kunci (header x-key) tanpa mengirim data. Dipakai untuk masuk sebagai editor. */
const L = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'GET') return L.kirim(res, 405, { error: 'metode_tidak_didukung' });
  const h = L.hak(req);
  if (h.kunciSalah) await L.tidur(600);
  const c = L.konfigRedis();
  return L.kirim(res, 200, {
    perluLihat: h.perluLihat,
    editDisetel: h.editDisetel,
    lihat: h.lihat,
    edit: h.edit && !!c,
    penyimpanan: c ? 'redis' : 'seed'
  });
};
