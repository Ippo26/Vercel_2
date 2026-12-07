(function () {
/* Input Data: formulir, impor CSV dan ekspor CSV.
   Data disimpan di data/team/<nama> lewat db; hanya editor yang bisa menulis, semua pembaca bisa melihat. */
(() => {
  const JK = window.JK;
  if (!JK) return;
  const { h, put, idn, ada, rp, pct, tgl, BLN, BLN_P, TAHUN, ready, bulanAktif, judul } = JK;
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const MM = (n) => String(n).padStart(2, '0');
  const SUB = ['toko', 'dept', 'team'];

  /* ---------- keadaan halaman (bukan data) ---------- */
  const st = {
    bolehTulis: null, // true, false, atau null bila belum diketahui
    pesan: null, // {untuk, jenis, teks}
    impor: { toko: null, dept: null, team: null }, // {hasil, tahap: 'siap' | 'simpan' | 'selesai', n}
    deptBulan: null,
    hapus: null, // 'dept:<id>' atau 'team:<id>' yang menunggu konfirmasi
    awal: { toko: false, dept: false, team: false },
    sibuk: false
  };

  /* ============================================================
     PENGURAI NILAI (format Indonesia dan Inggris)
     ============================================================ */
  function angka(s, uang) {
    let t = String(s).trim().replace(/^rp\.?\s*/i, '').replace(/%$/, '').replace(/\s+/g, '');
    if (!/^[+-]?[\d.,]+$/.test(t) || !/\d/.test(t)) return NaN;
    const neg = t[0] === '-';
    t = t.replace(/^[+-]/, '');
    const nK = (t.match(/,/g) || []).length;
    const nT = (t.match(/\./g) || []).length;
    let v;
    if (nK && nT) {
      const dec = t.lastIndexOf(',') > t.lastIndexOf('.') ? ',' : '.';
      const rib = dec === ',' ? '.' : ',';
      if ((t.split(dec).length - 1) > 1) return NaN;
      const [a, b] = t.split(dec);
      if (!new RegExp('^\\d{1,3}(\\' + rib + '\\d{3})*$').test(a)) return NaN;
      v = a.split(rib).join('') + '.' + b;
    } else if (nK) {
      if (nK > 1) { if (!/^\d{1,3}(,\d{3})+$/.test(t)) return NaN; v = t.replace(/,/g, ''); }
      else if (uang && /^\d{1,3},\d{3}$/.test(t)) v = t.replace(',', '');
      else v = t.replace(',', '.');
    } else if (nT) {
      if (nT > 1 || /^\d{1,3}\.\d{3}$/.test(t)) { if (!/^\d{1,3}(\.\d{3})+$/.test(t)) return NaN; v = t.replace(/\./g, ''); }
      else v = t;
    } else v = t;
    const n = Number(v);
    return Number.isFinite(n) ? (neg ? -n : n) : NaN;
  }

  const NAMA_BLN = {
    jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2, mar: 3, maret: 3, march: 3, apr: 4, april: 4,
    mei: 5, may: 5, jun: 6, juni: 6, june: 6, jul: 7, juli: 7, july: 7, agu: 8, agt: 8, agustus: 8, aug: 8, august: 8,
    sep: 9, sept: 9, september: 9, okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, november: 11, des: 12, desember: 12, dec: 12, december: 12
  };
  const adaTgl = (y, m, d) => { const x = new Date(Date.UTC(y, m - 1, d)); return x.getUTCFullYear() === y && x.getUTCMonth() === m - 1 && x.getUTCDate() === d; };

  const AT = {
    int(s) {
      const n = angka(s, true);
      if (!Number.isFinite(n)) return { err: 'bukan angka' };
      if (n < 0) return { err: 'tidak boleh negatif' };
      if (!Number.isInteger(n)) return { err: 'harus bilangan bulat' };
      return { v: n };
    },
    num(s) {
      const n = angka(s);
      if (!Number.isFinite(n)) return { err: 'bukan angka' };
      if (n < 0) return { err: 'tidak boleh negatif' };
      return { v: n };
    },
    pct(s) {
      const n = angka(s);
      if (!Number.isFinite(n)) return { err: 'bukan angka' };
      if (n < 0 || n > 100) return { err: 'harus antara 0 dan 100 (persen)' };
      return { v: Number((n / 100).toFixed(6)) };
    },
    bool(s) {
      const t = s.trim().toLowerCase();
      if (['ya', 'y', 'true', '1', 'yes'].includes(t)) return { v: true };
      if (['tidak', 't', 'n', 'false', '0', 'no'].includes(t)) return { v: false };
      return { err: 'isi ya atau tidak' };
    },
    teks(s) {
      const t = s.trim().replace(/\s+/g, ' ');
      return t.length > 200 ? { err: 'terlalu panjang (maksimal 200 huruf)' } : { v: t };
    },
    kode(s) {
      const t = s.trim().toUpperCase();
      return /^[A-Z0-9][A-Z0-9_.-]{0,19}$/.test(t) ? { v: t } : { err: 'kode hanya boleh huruf, angka, titik, minus dan garis bawah' };
    },
    nik(s) {
      const t = s.trim();
      return /^[A-Za-z0-9]{3,20}$/.test(t) ? { v: t } : { err: 'NIK hanya boleh huruf dan angka (3–20 karakter)' };
    },
    tgl(s) {
      const t = s.trim();
      let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
      let y, mo, d;
      if (m) { y = Number(m[1]); mo = Number(m[2]); d = Number(m[3]); }
      else if ((m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(t))) { d = Number(m[1]); mo = Number(m[2]); y = Number(m[3]); }
      else return { err: 'tanggal tidak dikenali (pakai 2026-12-31 atau 31/12/2026)' };
      return adaTgl(y, mo, d) ? { v: `${y}-${MM(mo)}-${MM(d)}` } : { err: 'tanggal tidak ada di kalender' };
    }
  };
  AT.rp = (s) => {
    const n = angka(s, true);
    if (!Number.isFinite(n)) return { err: 'bukan angka' };
    return n < 0 ? { err: 'tidak boleh negatif' } : { v: n };
  };
  AT.bulan = function (s) {
    const t = s.trim().toLowerCase().replace(/\.$/, '');
    let y = null, n = null, m;
    if ((m = /^(\d{4})[-/](\d{1,2})$/.exec(t))) { y = Number(m[1]); n = Number(m[2]); }
    else if ((m = /^(\d{1,2})[-/](\d{4})$/.exec(t))) { n = Number(m[1]); y = Number(m[2]); }
    else if (/^\d{1,2}$/.test(t)) n = Number(t);
    else if (NAMA_BLN[t]) n = NAMA_BLN[t];
    else return { err: 'bulan tidak dikenali (pakai 1–12 atau nama bulan)' };
    if (y != null && y !== TAHUN) return { err: `tahun ${y} bukan ${TAHUN}` };
    return n >= 1 && n <= 12 ? { v: n } : { err: 'bulan harus 1 sampai 12' };
  };

  /* ============================================================
     DEFINISI TIGA JENIS DATA
     ============================================================ */
  const JENIS = {
    toko: {
      ds: 'toko_bulanan', path: 'data/team/toko_bulanan', berkas: 'J399_toko_bulanan', nama: 'Toko per bulan',
      id: (d) => `${TAHUN}-${MM(d.bulan_no)}`,
      kolom: [
        { k: 'bulan', t: 'bulan', label: 'Bulan', simpan: 'bulan_no', wajib: true, alias: ['bulan_no', 'periode', 'month'] },
        { k: 'target', t: 'rp', label: 'Target omzet', alias: ['target_omzet'] },
        { k: 'actual', t: 'rp', label: 'Omzet aktual', alias: ['aktual', 'omzet', 'omzet_aktual'] },
        { k: 'actual_ly', t: 'rp', label: 'Omzet tahun lalu', alias: ['aktual_ly', 'omzet_ly', 'omzet_tahun_lalu'] },
        { k: 'target_fp', t: 'int', label: 'Target FP (qty)', alias: ['target_furniture_protection'] },
        { k: 'actual_fp', t: 'int', label: 'FP terjual (qty)', alias: ['fp', 'fp_aktual', 'aktual_fp'] },
        { k: 'target_comser', t: 'rp', label: 'Target Comser' },
        { k: 'actual_comser', t: 'rp', label: 'Comser aktual', alias: ['comser', 'aktual_comser', 'comser_aktual'] },
        { k: 'smt_capai', t: 'int', label: 'Karyawan capai target', alias: ['karyawan_capai', 'capai_target'] },
        { k: 'smt_total', t: 'int', label: 'Total karyawan SMT', alias: ['total_smt', 'total_karyawan'] },
        { k: 'luasan', t: 'num', label: 'Luasan store (m²)', alias: ['luasan_m2', 'luas'] },
        { k: 'luasan_asumsi', t: 'bool', label: 'Luasan perkiraan', alias: ['luasan_perkiraan'] },
        { k: 'dead_stock_pct', t: 'pct', label: 'Deadstock (%)', simpan: 'dead_stock', alias: ['deadstock', 'deadstock_pct', 'dead_stock_persen'] },
        { k: 'catatan', t: 'teks', label: 'Catatan', alias: ['keterangan', 'note'] }
      ],
      urut: (rows) => rows.slice().sort((a, b) => a.bulan_no - b.bulan_no)
    },
    dept: {
      ds: 'dept_bulanan', path: 'data/team/dept_bulanan', berkas: 'J399_dept_bulanan', nama: 'Dept per bulan',
      id: (d) => `${TAHUN}-${MM(d.bulan_no)}_${d.kode}`,
      kolom: [
        { k: 'bulan', t: 'bulan', label: 'Bulan', simpan: 'bulan_no', wajib: true, alias: ['bulan_no', 'periode', 'month'] },
        { k: 'kode', t: 'kode', label: 'Kode Dept', wajib: true, alias: ['dept', 'kode_dept'] },
        { k: 'nama', t: 'teks', label: 'Nama Dept', alias: ['name_dept', 'nama_dept'] },
        { k: 'zona', t: 'teks', label: 'Zona' },
        { k: 'pic', t: 'teks', label: 'PIC' },
        { k: 'target', t: 'rp', label: 'Target' },
        { k: 'actual', t: 'rp', label: 'Aktual', alias: ['aktual', 'omzet'] }
      ],
      baruWajib: ['nama', 'target', 'actual'],
      urut: (rows) => rows.slice().sort((a, b) => (a.bulan_no - b.bulan_no) || String(a.kode).localeCompare(String(b.kode)))
    },
    team: {
      ds: 'team_smt', path: 'data/team/team_smt', berkas: 'J399_team_smt', nama: 'Team (SMT)',
      id: (d) => d.nik,
      kolom: [
        { k: 'nik', t: 'nik', label: 'NIK', wajib: true },
        { k: 'nama', t: 'teks', label: 'Nama' },
        { k: 'target', t: 'rp', label: 'Target pribadi' },
        { k: 'acv', t: 'rp', label: 'ACV', alias: ['aktual', 'actual'] },
        { k: 'smtd_pct', t: 'pct', label: 'Pace hari berjalan (%)', simpan: 'smtd', alias: ['smtd', 'pace'] },
        { k: 'target_furni', t: 'rp', label: 'Target Furniture' },
        { k: 'acv_furni', t: 'rp', label: 'ACV Furniture' },
        { k: 'target_acc', t: 'rp', label: 'Target Accessories', alias: ['target_acs'] },
        { k: 'acv_acc', t: 'rp', label: 'ACV Accessories', alias: ['acv_acs'] },
        { k: 'fp', t: 'int', label: 'FP (qty)' },
        { k: 'comser', t: 'rp', label: 'Comser' },
        { k: 'inhome', t: 'int', label: 'Inhome' },
        { k: 'point_weekly', t: 'num', label: 'Poin mingguan', alias: ['poin_mingguan', 'point'] },
        { k: 'periode', t: 'tgl', label: 'Tanggal data', alias: ['tanggal', 'tanggal_data', 'per_tanggal'] }
      ],
      baruWajib: ['nama', 'target', 'acv', 'smtd_pct'],
      urut: (rows) => rows.slice().sort((a, b) => String(a.nama).localeCompare(String(b.nama)))
    }
  };
  Object.values(JENIS).forEach((sp) => sp.kolom.forEach((c) => { c.db = c.simpan || c.k; }));

  const norm = (s) => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  function petaKolom(sp) {
    const m = {};
    sp.kolom.forEach((c) => [c.k, c.db, ...(c.alias || [])].forEach((a) => { if (!(norm(a) in m)) m[norm(a)] = c; }));
    return m;
  }

  /* ============================================================
     CSV: baca dan tulis
     ============================================================ */
  function bacaCSV(teks) {
    const t = String(teks).replace(/^﻿/, '');
    const baris1 = t.split(/\r?\n/).find((l) => l.trim()) || '';
    const hit = (d) => { let n = 0, q = false; for (const c of baris1) { if (c === '"') q = !q; else if (!q && c === d) n++; } return n; };
    const pilih = [';', '\t', ','].map((d) => [d, hit(d)]).sort((a, b) => b[1] - a[1])[0];
    const d = pilih[1] ? pilih[0] : ',';
    const rows = [];
    let r = [], f = '', q = false, no = 1;
    const akhir = () => { r.push(f); f = ''; if (r.some((c) => c.trim() !== '')) rows.push({ no, sel: r }); r = []; no++; };
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === d) { r.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; akhir(); }
      else f += c;
    }
    if (f !== '' || r.length) akhir();
    return { delim: d, rows };
  }

  const angkaKeTeks = (n, sep) => { const s = String(Number(Number(n).toFixed(6))); return sep === ';' ? s.replace('.', ',') : s; };
  function selCsv(kol, v, sep) {
    if (v == null) return '';
    let s;
    if (kol.t === 'bool') s = v ? 'ya' : 'tidak';
    else if (kol.t === 'pct') s = angkaKeTeks(v * 100, sep);
    else if (typeof v === 'number') s = angkaKeTeks(v, sep);
    else s = String(v);
    return s.includes(sep) || /["\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function buatCSV(sp, rows, sep) {
    const kop = sp.kolom.map((c) => c.k).join(sep);
    const isi = rows.map((r) => sp.kolom.map((c) => selCsv(c, r[c.db], sep)).join(sep));
    return [kop, ...isi].join('\r\n') + '\r\n';
  }

  /* ============================================================
     OLAH ISI CSV MENJADI BARIS SIAP SIMPAN
     ============================================================ */
  function olahCSV(jenis, teks, tersimpan) {
    const sp = JENIS[jenis];
    const hasil = { rows: [], errors: [], warns: [], baru: 0, ubah: 0, kolom: [] };
    const { delim, rows } = bacaCSV(teks);
    hasil.delim = delim;
    if (rows.length < 2) { hasil.errors.push('Isi tidak lengkap: butuh baris judul kolom dan minimal satu baris data.'); return hasil; }
    const peta = petaKolom(sp);
    const idx = [];
    rows[0].sel.forEach((jd, i) => {
      const c = peta[norm(jd)];
      if (c) { if (idx.some((x) => x.c === c)) hasil.warns.push(`Kolom "${jd.trim()}" muncul dua kali; yang pertama dipakai.`); else idx.push({ i, c }); }
      else if (jd.trim()) hasil.warns.push(`Kolom "${jd.trim()}" tidak dikenal dan diabaikan.`);
    });
    hasil.kolom = idx.map((x) => x.c);
    sp.kolom.filter((c) => c.wajib).forEach((c) => { if (!idx.some((x) => x.c === c)) hasil.errors.push(`Kolom "${c.k}" wajib ada di baris judul.`); });
    if (hasil.errors.length) return hasil;
    const ada = new Map(tersimpan.map((r) => [r.id, r]));
    const lihat = new Map();
    rows.slice(1).forEach((br) => {
      const d = {};
      const salah = [];
      idx.forEach(({ i, c }) => {
        const s = (br.sel[i] || '').trim();
        if (s === '') { if (c.wajib) salah.push(`kolom "${c.k}" kosong`); return; }
        const r = AT[c.t](s);
        if (r.err) salah.push(`kolom "${c.k}" (${s}): ${r.err}`); else d[c.db] = r.v;
      });
      if (salah.length) { salah.forEach((t) => hasil.errors.push(`Baris ${br.no}: ${t}.`)); return; }
      const id = sp.id(d);
      if (lihat.has(id)) { hasil.errors.push(`Baris ${br.no}: sama dengan baris ${lihat.get(id)} (${id}).`); return; }
      lihat.set(id, br.no);
      const lama = ada.get(id);
      let doc = d;
      if (!lama) {
        const butuh = (sp.baruWajib || []).filter((k) => {
          const c = sp.kolom.find((x) => x.k === k);
          return d[c.db] == null;
        });
        if (butuh.length) { hasil.errors.push(`Baris ${br.no}: data baru ${id} butuh kolom ${butuh.join(', ')}.`); return; }
        doc = Object.fromEntries(sp.kolom.map((c) => [c.db, null]));
        Object.assign(doc, d);
        if (jenis === 'toko') { doc.bulan = BLN[d.bulan_no - 1]; doc.luasan_asumsi = !!d.luasan_asumsi; }
      }
      const gab = Object.assign({}, lama || {}, d);
      if (jenis === 'toko' && gab.smt_capai != null && gab.smt_total != null && gab.smt_capai > gab.smt_total) {
        hasil.errors.push(`Baris ${br.no}: karyawan capai target (${gab.smt_capai}) lebih besar dari total SMT (${gab.smt_total}).`); return;
      }
      if (jenis === 'toko' && !lama) doc.bulan_no = d.bulan_no;
      hasil.rows.push({ no: br.no, id, doc, d, baru: !lama });
      if (lama) hasil.ubah++; else hasil.baru++;
    });
    if (!hasil.errors.length && !hasil.rows.length) hasil.errors.push('Tidak ada baris data yang bisa dibaca.');
    return hasil;
  }

  /* ============================================================
     MENULIS KE PENYIMPANAN
     ============================================================ */
  const KODE = (e) => (e && e.code) || 'unavailable';
  const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
  async function tulisDoc(db, path, id, data, mode) {
    const ref = db.doc(path + '/' + id);
    for (let i = 0; ; i++) {
      try {
        if (mode === 'merge') {
          try { await ref.update(data); }
          catch (e) { if (KODE(e) === 'invalid_argument') await ref.set(data); else throw e; }
        } else await ref.set(data);
        return;
      } catch (e) {
        const k = KODE(e);
        if ((k === 'unavailable' || k === 'resource_exhausted') && i < 3) { await tidur(500 * 2 ** i + Math.random() * 300); continue; }
        throw e;
      }
    }
  }
  async function jalankan(tugas, paralel, onMaju) {
    let i = 0, selesai = 0, gagal = null;
    const kerja = async () => {
      while (!gagal) {
        const j = i++;
        if (j >= tugas.length) return;
        try { await tugas[j](); selesai++; onMaju(selesai); } catch (e) { gagal = gagal || e; }
      }
    };
    await Promise.all(Array.from({ length: Math.min(paralel, tugas.length) }, kerja));
    if (gagal) { const e = gagal; e.selesai = selesai; throw e; }
    return selesai;
  }
  function teksGalat(e) {
    const k = KODE(e);
    if (k === 'invalid_argument') return 'Tidak tersimpan. Kata sandi editor belum dimasukkan atau salah, atau isiannya ditolak server. Masuk sebagai editor di bagian atas halaman ini lalu coba lagi.';
    if (k === 'quota_exceeded') return 'Tidak tersimpan: penyimpanan dashboard sudah penuh.';
    if (k === 'revoked' || k === 'not_granted' || k === 'capability_disabled' || k === 'capability_removed') return 'Tidak tersimpan: penyimpanan tidak tersedia.';
    return 'Tidak tersimpan: penyimpanan sedang tidak bisa dihubungi. Coba lagi sebentar lagi.';
  }
  const lapor = (untuk, jenis, teks) => { st.pesan = { untuk, jenis, teks }; dash.draw('in-pesan'); };
  async function ambilDb() {
    const db = await claude.use('db');
    if (!db) throw { code: 'not_granted' };
    return db;
  }

  /* ============================================================
     SUB-TAB (Toko, Dept, Team)
     ============================================================ */
  const masukAktif = () => (SUB.includes(dash.params().masuk) ? dash.params().masuk : 'toko');
  function terapkanMasuk() {
    const m = masukAktif();
    $$('.jk-sv').forEach((v) => { v.hidden = v.dataset.sv !== m; });
    $$('.jk-sub').forEach((b) => {
      const on = b.dataset.masuk === m;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
  }
  $$('.jk-sub').forEach((b) => b.addEventListener('click', () => dash.setParams({ masuk: b.dataset.masuk })));
  dash.onData(terapkanMasuk);

  /* ============================================================
     HAK MENYIMPAN
     ============================================================ */
  function terapkanTombol(jenis) {
    const imp = st.impor[jenis];
    $$(`[data-aksi="simpan-impor"][data-jenis="${jenis}"]`).forEach((b) => {
      b.disabled = !(imp && imp.tahap === 'siap' && !imp.hasil.errors.length && imp.hasil.rows.length && st.bolehTulis !== false && !st.sibuk);
    });
  }
  function terapkanHak() {
    const baca = st.bolehTulis === false;
    $$('[data-fs]').forEach((f) => { f.disabled = baca; });
    $$('#in-readonly').forEach((p) => { p.hidden = !baca; });
    SUB.forEach(terapkanTombol);
    ['in-toko-tabel', 'in-dept-tabel', 'in-team-tabel'].forEach((n) => dash.draw(n));
  }
  claude.use('user')
    .then((u) => (u ? u.can('data.write') : null))
    .catch(() => null)
    .then((v) => { st.bolehTulis = v; terapkanHak(); });

  /* ============================================================
     FORMULIR
     ============================================================ */
  const form = (jenis) => $$(`form[data-form="${jenis}"]`)[0];
  const tampil = (c, v) => {
    if (v == null) return '';
    if (c.t === 'pct') return String(Number((v * 100).toFixed(4))).replace('.', ',');
    if (c.t === 'teks' || c.t === 'tgl' || c.t === 'kode' || c.t === 'nik') return String(v);
    return String(v).replace('.', ',');
  };
  function isiForm(jenis, r) {
    const f = form(jenis); if (!f) return;
    JENIS[jenis].kolom.forEach((c) => {
      const el = f.elements[c.k]; if (!el) return;
      if (c.k === 'bulan') { if (r && r.bulan_no) el.value = String(r.bulan_no); return; }
      if (c.t === 'bool') el.checked = !!(r && r[c.db]);
      else el.value = r ? tampil(c, r[c.db]) : '';
    });
  }
  function bacaForm(jenis) {
    const sp = JENIS[jenis], f = form(jenis), salah = [], d = {};
    sp.kolom.forEach((c) => {
      const el = f.elements[c.k];
      if (c.t === 'bool') { d[c.db] = !!el.checked; return; }
      const s = String(el.value || '').trim();
      if (s === '') { d[c.db] = null; if (c.wajib) salah.push(`${c.label} wajib diisi.`); return; }
      const r = AT[c.t](s);
      if (r.err) salah.push(`${c.label}: ${r.err}.`); else d[c.db] = r.v;
    });
    (sp.baruWajib || []).forEach((k) => {
      const c = sp.kolom.find((x) => x.k === k);
      if (d[c.db] == null && !salah.some((t) => t.startsWith(c.label))) salah.push(`${c.label} wajib diisi.`);
    });
    if (jenis === 'toko') {
      if (d.smt_capai != null && d.smt_total != null && d.smt_capai > d.smt_total) salah.push('Karyawan capai target tidak boleh lebih besar dari total SMT.');
      d.bulan = BLN[(d.bulan_no || 1) - 1];
    }
    return { salah, d };
  }
  async function kirimForm(jenis) {
    const sp = JENIS[jenis];
    const { salah, d } = bacaForm(jenis);
    if (salah.length) { lapor(jenis, 'err', salah.join(' ')); return; }
    const id = sp.id(d);
    st.sibuk = true;
    try {
      const db = await ambilDb();
      await tulisDoc(db, sp.path, id, d, 'set');
      const label = jenis === 'toko' ? `${BLN_P[d.bulan_no - 1]} ${TAHUN}` : jenis === 'dept' ? `${d.nama || d.kode}, ${BLN_P[d.bulan_no - 1]}` : d.nama || d.nik;
      lapor(jenis, 'ok', `Tersimpan: ${label}.`);
    } catch (e) {
      lapor(jenis, 'err', teksGalat(e));
    } finally { st.sibuk = false; }
  }

  /* --- Toko --- */
  const rowsDari = (ds) => { const g = dash.data(ds); return g.status === 'ok' ? g.data : []; };
  const rowToko = (b) => rowsDari('toko_bulanan').find((r) => r.id === `${TAHUN}-${MM(b)}`) || null;
  function isiToko(b) {
    const f = form('toko'); if (!f) return;
    f.elements.bulan.value = String(b);
    isiForm('toko', rowToko(b));
  }
  /* --- Dept --- */
  function cariDept(dariKode) {
    const f = form('dept'); if (!f) return;
    const b = Number(f.elements.bulan.value);
    const kode = f.elements.kode.value.trim().toUpperCase();
    st.deptBulan = b;
    if (kode) {
      f.elements.kode.value = kode;
      const rows = rowsDari('dept_bulanan');
      const r = rows.find((x) => x.bulan_no === b && x.kode === kode);
      if (r) isiForm('dept', r);
      else {
        /* bulan atau kode baru: angka lama dikosongkan agar tidak ikut tersimpan ke bulan lain */
        f.elements.target.value = '';
        f.elements.actual.value = '';
        const lain = rows.filter((x) => x.kode === kode).sort((a, c) => c.bulan_no - a.bulan_no)[0];
        if (lain) ['nama', 'zona', 'pic'].forEach((k) => { f.elements[k].value = lain[k] || ''; });
        else if (dariKode === true) ['nama', 'zona', 'pic'].forEach((k) => { f.elements[k].value = ''; });
      }
    }
    dash.draw('in-dept-tabel');
  }
  /* --- Team --- */
  function cariTeam() {
    const f = form('team'); if (!f) return;
    const nik = f.elements.nik.value.trim();
    const r = rowsDari('team_smt').find((x) => x.nik === nik);
    if (r) isiForm('team', r);
    else JENIS.team.kolom.forEach((c) => { if (c.k !== 'nik') f.elements[c.k].value = ''; });
  }

  $$('form[data-form]').forEach((f) => {
    f.addEventListener('submit', (e) => { e.preventDefault(); kirimForm(f.dataset.form); });
  });
  { const f = form('toko'); if (f) f.elements.bulan.addEventListener('change', () => isiToko(Number(f.elements.bulan.value))); }
  { const f = form('dept'); if (f) { f.elements.bulan.addEventListener('change', () => cariDept(false)); f.elements.kode.addEventListener('change', () => cariDept(true)); } }
  { const f = form('team'); if (f) f.elements.nik.addEventListener('change', cariTeam); }
  $$('[data-aksi="kosongkan"]').forEach((b) => b.addEventListener('click', () => {
    const jenis = b.dataset.jenis, f = form(jenis); if (!f) return;
    const bulan = f.elements.bulan ? f.elements.bulan.value : null;
    f.reset();
    if (bulan) f.elements.bulan.value = bulan;
    if (jenis === 'dept') dash.draw('in-dept-tabel');
    if (f.elements[jenis === 'team' ? 'nik' : 'kode']) f.elements[jenis === 'team' ? 'nik' : 'kode'].focus();
  }));

  /* ============================================================
     GAMBAR: pesan, tabel tersimpan, pratinjau impor
     ============================================================ */
  dash.draw('in-pesan', (el) => {
    const p = st.pesan;
    if (!p || p.untuk !== el.dataset.untuk) { el.className = 'jk-pesan'; el.replaceChildren(); return; }
    el.className = 'jk-pesan jk-pesan-' + p.jenis;
    el.replaceChildren(p.teks);
  });

  const fmtSel = (c, v) => {
    if (v == null || v === '') return '—';
    if (c.t === 'bool') return v ? 'ya' : 'tidak';
    if (c.t === 'pct') return pct(v);
    if (c.t === 'rp') return rp(v);
    if (c.t === 'tgl') return tgl(v);
    if (c.t === 'bulan') return BLN[v - 1] || String(v);
    if (typeof v === 'number') return idn(v, 0, 2);
    return String(v);
  };

  const tombol = (teks, kls, aria) => h('button', { type: 'button', class: 'jk-btn jk-btn-kecil ' + (kls || ''), 'aria-label': aria || null }, teks);
  function dengan(btn, fn) { btn.addEventListener('click', fn); return btn; }

  function awalIsi(jenis, isi) {
    if (st.awal[jenis]) return;
    st.awal[jenis] = true;
    isi();
  }

  dash.draw('in-toko-tabel', (tb) => {
    const g = ready(tb, ['toko_bulanan']); if (!g) return;
    const rows = g[0];
    awalIsi('toko', () => { const b = Number(dash.params().bulan) || 11; isiToko(b); });
    tb.replaceChildren(...BLN.map((nm, i) => {
      const b = i + 1, r = rows.find((x) => x.bulan_no === b);
      const sel = (v, f) => h('td', { class: 'n' }, ada(v) ? f(v) : '—');
      const aksi = dengan(tombol('Ubah', '', `Ubah data ${BLN_P[i]}`), () => {
        isiToko(b);
        const f = form('toko'); if (f) { f.scrollIntoView({ block: 'center' }); f.elements.target.focus(); }
      });
      return h('tr', null,
        h('td', null, BLN_P[i]),
        sel(r && r.target, rp), sel(r && r.actual, rp),
        h('td', { class: 'n' }, r && ada(r.actual_fp) ? `${idn(r.actual_fp)}${ada(r.target_fp) ? ' / ' + idn(r.target_fp) : ''}` : '—'),
        h('td', { class: 'n' }, r && ada(r.smt_capai) ? `${idn(r.smt_capai)}${ada(r.smt_total) ? ' / ' + idn(r.smt_total) : ''}` : '—'),
        sel(r && r.dead_stock, (v) => pct(v)),
        h('td', { class: 'n' }, aksi));
    }));
  });

  function aksiHapus(jenis, r, untuk) {
    if (st.bolehTulis === false) return null;
    const kunci = jenis + ':' + r.id;
    if (st.hapus === kunci) {
      return h('span', { class: 'jk-konfirm' }, 'Hapus? ',
        dengan(tombol('Ya, hapus', 'jk-btn-bahaya'), async () => {
          st.hapus = null;
          try {
            const db = await ambilDb();
            await db.doc(`${JENIS[jenis].path}/${r.id}`).delete();
            lapor(jenis + '-tabel', 'ok', `Dihapus: ${untuk}.`);
          } catch (e) { lapor(jenis + '-tabel', 'err', teksGalat(e).replace('Tidak tersimpan', 'Tidak terhapus')); }
          dash.draw(jenis === 'dept' ? 'in-dept-tabel' : 'in-team-tabel');
        }),
        dengan(tombol('Batal'), () => { st.hapus = null; dash.draw(jenis === 'dept' ? 'in-dept-tabel' : 'in-team-tabel'); }));
    }
    return dengan(tombol('Hapus', '', `Hapus ${untuk}`), () => { st.hapus = kunci; dash.draw(jenis === 'dept' ? 'in-dept-tabel' : 'in-team-tabel'); });
  }

  dash.draw('in-dept-tabel', (tb) => {
    const g = ready(tb, ['dept_bulanan', 'kpi_bulanan']); if (!g) return;
    const f = form('dept');
    awalIsi('dept', () => {
      const b = bulanAktif(g[1]);
      st.deptBulan = b;
      if (f) f.elements.bulan.value = String(b);
    });
    const b = st.deptBulan || bulanAktif(g[1]);
    const rows = g[0].filter((r) => r.bulan_no === b).sort((a, c) => String(a.kode).localeCompare(String(c.kode)));
    if (!rows.length) { tb.replaceChildren(h('tr', null, h('td', { colspan: 8 }, `Belum ada data Dept untuk ${BLN_P[b - 1]} ${TAHUN}. Isi lewat formulir di atas atau impor CSV.`))); return; }
    tb.replaceChildren(...rows.map((r) => h('tr', null,
      h('td', null, r.kode), h('td', null, r.nama || '—'), h('td', null, r.zona || '—'), h('td', null, r.pic || '—'),
      h('td', { class: 'n' }, ada(r.target) ? rp(r.target) : '—'), h('td', { class: 'n' }, ada(r.actual) ? rp(r.actual) : '—'),
      h('td', { class: 'n jk-aksi-sel' },
        dengan(tombol('Ubah', '', `Ubah ${r.nama || r.kode}`), () => {
          isiForm('dept', r);
          if (f) { f.scrollIntoView({ block: 'center' }); f.elements.target.focus(); }
        }),
        aksiHapus('dept', r, `${r.nama || r.kode}, ${BLN_P[b - 1]}`)))));
  });

  dash.draw('in-team-tabel', (tb) => {
    const g = ready(tb, ['team_smt']); if (!g) return;
    const rows = g[0].slice().sort((a, c) => String(a.nama).localeCompare(String(c.nama)));
    if (!rows.length) { tb.replaceChildren(h('tr', null, h('td', { colspan: 7 }, 'Belum ada data team. Isi lewat formulir di atas atau impor CSV.'))); return; }
    const f = form('team');
    tb.replaceChildren(...rows.map((r) => h('tr', null,
      h('td', null, judul(r.nama)), h('td', null, r.nik),
      h('td', { class: 'n' }, ada(r.target) ? rp(r.target) : '—'), h('td', { class: 'n' }, ada(r.acv) ? rp(r.acv) : '—'),
      h('td', { class: 'n' }, ada(r.smtd) ? pct(r.smtd, 0) : '—'),
      h('td', null, r.periode ? tgl(r.periode) : '—'),
      h('td', { class: 'n jk-aksi-sel' },
        dengan(tombol('Ubah', '', `Ubah ${judul(r.nama)}`), () => {
          isiForm('team', r);
          if (f) { f.scrollIntoView({ block: 'center' }); f.elements.target.focus(); }
        }),
        aksiHapus('team', r, judul(r.nama))))));
  });

  dash.draw('in-pratinjau', (el) => {
    const jenis = el.dataset.untuk, imp = st.impor[jenis];
    if (!imp) { el.replaceChildren(); return; }
    const hs = imp.hasil, sp = JENIS[jenis];
    const kids = [];
    if (hs.errors.length) {
      kids.push(h('p', { class: 'jk-pesan jk-pesan-err' }, `${hs.errors.length} masalah ditemukan. Perbaiki file lalu periksa lagi. Belum ada yang disimpan.`));
      kids.push(h('ul', { class: 'jk-daftar' }, hs.errors.slice(0, 25).map((t) => h('li', null, t))));
      if (hs.errors.length > 25) kids.push(h('p', { class: 'jk-note' }, `…dan ${hs.errors.length - 25} masalah lain.`));
    } else if (imp.tahap === 'selesai') {
      kids.push(h('p', { class: 'jk-pesan jk-pesan-ok' }, `Selesai: ${hs.rows.length} baris tersimpan (${hs.baru} baru, ${hs.ubah} diperbarui).`));
    } else if (imp.tahap === 'simpan') {
      kids.push(h('p', { class: 'jk-pesan jk-pesan-info' }, `Menyimpan ${imp.n || 0} dari ${hs.rows.length} baris…`));
    } else {
      kids.push(h('p', { class: 'jk-pesan jk-pesan-ok' }, `${hs.rows.length} baris siap disimpan: ${hs.baru} baru, ${hs.ubah} memperbarui data yang ada. Hanya kolom yang terisi di file yang menimpa data lama.`));
    }
    if (hs.warns.length) kids.push(h('ul', { class: 'jk-daftar jk-daftar-kecil' }, hs.warns.slice(0, 8).map((t) => h('li', null, t))));
    if (hs.rows.length && !hs.errors.length) {
      const kol = hs.kolom;
      kids.push(h('div', { class: 'jk-scroll' }, h('table', { class: 'jk-tbl' },
        h('thead', null, h('tr', null, h('th', null, 'Baris'), kol.map((c) => h('th', { class: c.t === 'teks' || c.t === 'kode' || c.t === 'nik' || c.t === 'tgl' || c.t === 'bulan' ? '' : 'n' }, c.label)), h('th', null, 'Status'))),
        h('tbody', null, hs.rows.slice(0, 8).map((r) => h('tr', null,
          h('td', null, String(r.no)),
          kol.map((c) => h('td', { class: c.t === 'teks' || c.t === 'kode' || c.t === 'nik' || c.t === 'tgl' || c.t === 'bulan' ? '' : 'n' }, fmtSel(c, r.d[c.db]))),
          h('td', null, r.baru ? 'baru' : 'perbarui')))))));
      if (hs.rows.length > 8) kids.push(h('p', { class: 'jk-note' }, `Menampilkan 8 dari ${hs.rows.length} baris.`));
    }
    put(el, kids);
  });

  /* ============================================================
     IMPOR
     ============================================================ */
  const tempel = (jenis) => $$(`textarea[data-tempel="${jenis}"]`)[0];
  function periksa(jenis) {
    const ta = tempel(jenis);
    const teks = ta ? ta.value : '';
    if (!teks.trim()) { st.impor[jenis] = null; terapkanTombol(jenis); dash.draw('in-pratinjau'); lapor(jenis + '-csv', 'err', 'Pilih file CSV atau tempel isinya dulu.'); return; }
    const g = dash.data(JENIS[jenis].ds);
    if (g.status !== 'ok') { lapor(jenis + '-csv', 'err', 'Data tersimpan belum termuat. Coba lagi sebentar lagi.'); return; }
    st.impor[jenis] = { hasil: olahCSV(jenis, teks, g.data), tahap: 'siap', n: 0 };
    st.pesan = null;
    terapkanTombol(jenis);
    dash.draw('in-pratinjau');
    dash.draw('in-pesan');
  }
  async function simpanImpor(jenis) {
    const imp = st.impor[jenis], sp = JENIS[jenis];
    if (!imp || imp.tahap !== 'siap' || imp.hasil.errors.length || st.bolehTulis === false) return;
    st.sibuk = true; imp.tahap = 'simpan'; imp.n = 0; st.pesan = null;
    terapkanTombol(jenis); dash.draw('in-pratinjau'); dash.draw('in-pesan');
    try {
      const db = await ambilDb();
      const tugas = imp.hasil.rows.map((r) => () => tulisDoc(db, sp.path, r.id, r.doc, r.baru ? 'set' : 'merge'));
      await jalankan(tugas, 4, (n) => { imp.n = n; dash.draw('in-pratinjau'); });
      imp.tahap = 'selesai';
    } catch (e) {
      imp.tahap = 'siap';
      lapor(jenis + '-csv', 'err', teksGalat(e) + (e && e.selesai ? ` ${e.selesai} baris sempat tersimpan; periksa lagi lalu simpan ulang untuk melengkapi.` : ''));
    } finally {
      st.sibuk = false;
      terapkanTombol(jenis);
      dash.draw('in-pratinjau');
    }
  }
  async function bacaBerkas(file) {
    const buf = await file.arrayBuffer();
    let t = new TextDecoder('utf-8').decode(buf);
    if (t.includes('�')) t = new TextDecoder('windows-1252').decode(buf);
    return t;
  }
  $$('input[data-berkas]').forEach((inp) => inp.addEventListener('change', async () => {
    const jenis = inp.dataset.berkas, file = inp.files && inp.files[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) { lapor(jenis + '-csv', 'err', 'File terlalu besar (maksimal 4 MB). Pecah menjadi beberapa file.'); return; }
    try { const ta = tempel(jenis); if (ta) ta.value = await bacaBerkas(file); periksa(jenis); }
    catch (e) { lapor(jenis + '-csv', 'err', 'File tidak bisa dibaca.'); }
  }));
  $$('textarea[data-tempel]').forEach((ta) => ta.addEventListener('input', () => {
    const jenis = ta.dataset.tempel;
    if (st.impor[jenis] && st.impor[jenis].tahap !== 'simpan') { st.impor[jenis] = null; terapkanTombol(jenis); dash.draw('in-pratinjau'); }
  }));

  /* ============================================================
     EKSPOR
     ============================================================ */
  const pemisah = (jenis) => { const s = $$(`select[data-pemisah="${jenis}"]`)[0]; return s && s.value === ',' ? ',' : ';'; };
  const hariIni = () => { const d = new Date(); return `${d.getFullYear()}-${MM(d.getMonth() + 1)}-${MM(d.getDate())}`; };
  async function unduh(jenis, kosong) {
    const sp = JENIS[jenis];
    let rows = [];
    if (!kosong) {
      const g = dash.data(sp.ds);
      if (g.status !== 'ok') { lapor(jenis + '-csv', 'err', 'Data tersimpan belum termuat. Coba lagi sebentar lagi.'); return; }
      rows = sp.urut(g.data);
    }
    const csv = '﻿' + buatCSV(sp, rows, pemisah(jenis));
    const dl = await claude.use('downloads');
    if (!dl) { lapor(jenis + '-csv', 'err', 'Unduhan tidak tersedia di tampilan ini. Buka dashboard di browser atau di komputer.'); return; }
    try {
      await dl.save({ filename: sp.berkas + (kosong ? '_template' : '_' + hariIni()) + '.csv', data: csv });
      lapor(jenis + '-csv', 'ok', kosong ? 'Template CSV diunduh.' : `${rows.length} baris diunduh.`);
    } catch (e) {
      const k = KODE(e);
      lapor(jenis + '-csv', k === 'declined' ? 'info' : 'err', k === 'declined' ? 'Unduhan dibatalkan.' : k === 'host_unavailable' ? 'Aplikasi ini tidak bisa menyimpan file. Buka dashboard di browser atau di komputer.' : 'Unduhan gagal.');
    }
  }

  $$('[data-aksi]').forEach((b) => {
    const a = b.dataset.aksi, jenis = b.dataset.jenis;
    if (a === 'unduh') b.addEventListener('click', () => unduh(jenis, false));
    else if (a === 'template') b.addEventListener('click', () => unduh(jenis, true));
    else if (a === 'periksa') b.addEventListener('click', () => periksa(jenis));
    else if (a === 'simpan-impor') b.addEventListener('click', () => simpanImpor(jenis));
    else if (a === 'bersih') b.addEventListener('click', () => {
      const ta = tempel(jenis); if (ta) ta.value = '';
      $$(`input[data-berkas="${jenis}"]`).forEach((i) => { i.value = ''; });
      st.impor[jenis] = null; st.pesan = null;
      terapkanTombol(jenis); dash.draw('in-pratinjau'); dash.draw('in-pesan');
    });
  });
})();

})();
