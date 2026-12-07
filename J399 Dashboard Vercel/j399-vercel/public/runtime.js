/* Runtime mandiri untuk Monitoring Kinerja Toko J399.
   Menyediakan objek `dash` (data, kalkulasi, gambar ulang, parameter) dan `claude.use(...)` (db, user, downloads)
   yang dipakai app.js dan input.js, tetapi datanya dibaca dan ditulis lewat /api/data dan /api/write. */
(function () {
  'use strict';

  var DS = ['toko_bulanan', 'dept_bulanan', 'team_smt'];
  var POLA_PATH = /^data\/team\/(toko_bulanan|dept_bulanan|team_smt)\/([A-Za-z0-9_.-]{1,64})$/;
  var KUNCI = 'j399_kunci';
  var TERANG = ['#3b6ea5', '#d98b3a', '#5a9a6a', '#8b6bb0'];
  var GELAP = ['#6fa3dc', '#e8a55a', '#6cc08a', '#b494d6'];

  var store = { toko_bulanan: new Map(), dept_bulanan: new Map(), team_smt: new Map() };
  var master = { master_dept: [], master_smt: [] };
  var muat = 'loading';              /* loading | ok | error | gerbang */
  var info = { edit: false, editDisetel: false, perluLihat: false, penyimpanan: 'seed' };
  var terakhirMuat = 0;
  var calcs = {}, draws = {}, onData = [];
  var P = { bulan: 0, tampil: 'toko', masuk: 'toko' };

  /* ---------- kunci (kata sandi) di peramban ---------- */
  function kunciTersimpan() { try { return localStorage.getItem(KUNCI) || ''; } catch (e) { return ''; } }
  function simpanKunci(k) { try { if (k) localStorage.setItem(KUNCI, k); else localStorage.removeItem(KUNCI); } catch (e) { /* abaikan */ } }
  function header(extra) {
    var h = Object.assign({}, extra || {}), k = kunciTersimpan();
    if (k) h['x-key'] = k;
    return h;
  }

  /* ---------- warna mengikuti tema sistem ---------- */
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  var gelap = function () { return !!(mq && mq.matches); };
  function terapkanWarna() {
    var w = gelap() ? GELAP : TERANG;
    document.querySelectorAll('.jk-app').forEach(function (a) { w.forEach(function (c, i) { a.style.setProperty('--c' + i, c); }); });
  }

  /* ---------- baris data ---------- */
  function salin(o) { var c = {}; for (var k in o) c[k] = o[k]; return c; }
  function rowsOf(nama) {
    return Array.from(store[nama].entries())
      .sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; })
      .slice(0, 1000)
      .map(function (e) { var r = salin(e[1]); r.id = e[0]; return r; });
  }

  /* ---------- gambar ulang ---------- */
  function coba(nama, fn, el) { try { fn(el); } catch (e) { if (window.console) console.error('gambar ' + nama + ':', e); } }
  function gambar(nama) {
    document.querySelectorAll('[data-draw="' + nama + '"]').forEach(function (el) {
      if (el.closest('[hidden]')) return;
      if (draws[nama]) coba(nama, draws[nama], el);
    });
  }
  function run() {
    onData.forEach(function (f) { try { f(); } catch (e) { if (window.console) console.error(e); } });
    document.querySelectorAll('[data-draw]').forEach(function (el) {
      if (el.closest('[hidden]')) return;
      var fn = draws[el.getAttribute('data-draw')];
      if (fn) coba(el.getAttribute('data-draw'), fn, el);
    });
  }

  window.dash = {
    get colors() { return gelap() ? GELAP : TERANG; },
    params: function () { return P; },
    setParams: function (o) { Object.assign(P, o); run(); },
    setLink: function (t) { try { history.replaceState(null, '', '#' + t); } catch (e) { /* abaikan */ } },
    calc: function (id, o) { calcs[id] = o; },
    loader: function () { /* master dibaca dari /api/data */ },
    draw: function (nama, fn) { if (fn) { draws[nama] = fn; return; } gambar(nama); },
    onData: function (f) { onData.push(f); },
    data: function (id) {
      if (store[id]) {
        if (muat === 'error') return { status: 'error', data: [] };
        if (muat !== 'ok') return { status: 'loading', data: [] };
        return { status: 'ok', data: rowsOf(id) };
      }
      if (id === 'master_dept' || id === 'master_smt') {
        if (muat === 'error') return { status: 'error', data: [] };
        if (muat !== 'ok') return { status: 'loading', data: [] };
        return { status: 'ok', data: master[id].map(salin) };
      }
      var c = calcs[id];
      if (c) {
        var ins = c.inputs.map(function (i) { return window.dash.data(i); });
        var buruk = ins.filter(function (d) { return d.status !== 'ok'; })[0];
        if (buruk) return { status: buruk.status, data: [] };
        return { status: 'ok', data: c.fn.apply(null, ins.map(function (d) { return d.data; })) };
      }
      return { status: 'error', data: [] };
    }
  };

  /* ---------- memuat data ---------- */
  var elGerbang = null, elGalat = null;

  function pasangData(j) {
    DS.forEach(function (n) {
      store[n].clear();
      var d = (j.docs && j.docs[n]) || {};
      Object.keys(d).forEach(function (id) { store[n].set(id, d[id]); });
    });
    master.master_dept = Array.isArray(j.master_dept) ? j.master_dept : [];
    master.master_smt = Array.isArray(j.master_smt) ? j.master_smt : [];
    info = { edit: !!j.edit, editDisetel: !!j.editDisetel, perluLihat: !!j.perluLihat, penyimpanan: j.penyimpanan || 'seed' };
  }

  /* segar = pembaruan diam-diam: bila gagal, data yang sudah tampil dipertahankan */
  function muatData(segar) {
    return fetch('/api/data', { headers: header(), cache: 'no-store' }).then(function (r) {
      if (r.status === 401) { muat = 'gerbang'; return null; }
      if (!r.ok) throw new Error('http_' + r.status);
      return r.json();
    }).then(function (j) {
      if (j) { pasangData(j); muat = 'ok'; terakhirMuat = Date.now(); }
    }).catch(function () { if (!segar) muat = 'error'; });
  }

  var pronto = muatData();

  /* ---------- gerbang kata sandi lihat ---------- */
  function tampilGerbang() {
    if (elGerbang) return;
    elGerbang = document.createElement('div');
    elGerbang.className = 'jk-gerbang';
    elGerbang.innerHTML = '<form class="jk-gerbang-kartu" novalidate>' +
      '<h2>Dashboard ini dilindungi kata sandi</h2>' +
      '<p>Masukkan kata sandi untuk melihat datanya.</p>' +
      '<label class="jk-fld"><span>Kata sandi</span><input class="jk-input" type="password" name="sandi" autocomplete="current-password" required></label>' +
      '<button type="submit" class="jk-btn jk-btn-main">Masuk</button>' +
      '<p class="jk-pesan jk-pesan-err" role="alert" hidden></p></form>';
    document.body.appendChild(elGerbang);
    var f = elGerbang.querySelector('form'), inp = f.elements.sandi, pes = f.querySelector('.jk-pesan');
    inp.focus();
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var k = inp.value;
      if (!k) return;
      simpanKunci(k);
      pes.hidden = true;
      muatData().then(function () {
        if (muat === 'gerbang') { simpanKunci(''); pes.textContent = 'Kata sandi salah.'; pes.hidden = false; inp.select(); return; }
        if (muat === 'error') { pes.textContent = 'Server tidak bisa dihubungi. Coba lagi sebentar lagi.'; pes.hidden = false; return; }
        location.reload();   /* muat ulang agar hak simpan dihitung ulang dengan kunci baru */
      });
    });
  }

  /* ---------- banner galat muat ---------- */
  function tampilGalat() {
    if (elGalat) return;
    elGalat = document.createElement('div');
    elGalat.className = 'jk-galatmuat';
    elGalat.setAttribute('role', 'alert');
    elGalat.innerHTML = '<span>Data tidak bisa dimuat dari server.</span> <button type="button" class="jk-btn jk-btn-kecil">Coba lagi</button>';
    document.body.appendChild(elGalat);
    elGalat.querySelector('button').addEventListener('click', function () {
      elGalat.remove(); elGalat = null; muat = 'loading'; run();
      muatData().then(sesudahMuat);
    });
  }

  function sesudahMuat() {
    if (muat === 'gerbang') tampilGerbang();
    else if (muat === 'error') tampilGalat();
    perbaruiLogin();
    run();
  }

  /* ---------- masuk sebagai editor (di tab Input Data) ---------- */
  function perbaruiLogin() {
    var form = document.getElementById('jk-login'), aktif = document.getElementById('jk-editor-aktif'), st = document.getElementById('jk-edit-status');
    if (!form || !aktif || !st) return;
    var teks = '';
    if (muat !== 'ok') { form.hidden = true; aktif.hidden = true; st.hidden = true; return; }
    if (info.penyimpanan !== 'redis') teks = 'Penyimpanan (Redis) belum terhubung ke proyek Vercel ini, jadi data hanya bisa dilihat. Lihat README bagian "Pasang Redis".';
    else if (!info.editDisetel) teks = 'Penyimpanan belum diaktifkan: variabel EDIT_PASSWORD belum diisi di Vercel. Lihat README.';
    st.textContent = teks; st.hidden = !teks;
    var bisaMasuk = info.penyimpanan === 'redis' && info.editDisetel;
    form.hidden = !bisaMasuk || info.edit;
    aktif.hidden = !info.edit;
  }

  function pasangLogin() {
    var form = document.getElementById('jk-login'), keluar = document.getElementById('jk-keluar');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var inp = form.elements.sandi, pes = document.getElementById('jk-login-pesan');
        var k = inp.value; if (!k) return;
        var lama = kunciTersimpan();
        simpanKunci(k);
        pes.hidden = true;
        fetch('/api/session', { headers: header(), cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
          if (j && j.edit) { location.reload(); return; }
          simpanKunci(lama);
          pes.textContent = j && j.lihat && j.perluLihat ? 'Kata sandi ini hanya untuk melihat, bukan kata sandi editor.' : 'Kata sandi editor salah.';
          pes.hidden = false; inp.select();
        }).catch(function () {
          simpanKunci(lama);
          pes.textContent = 'Server tidak bisa dihubungi. Coba lagi sebentar lagi.'; pes.hidden = false;
        });
      });
    }
    if (keluar) keluar.addEventListener('click', function () { simpanKunci(''); location.reload(); });
  }

  /* ---------- claude.use(...) ---------- */
  function galat(code) { var e = new Error(code); e.code = code; return e; }

  function kirimTulis(ops) {
    return fetch('/api/write', { method: 'POST', headers: header({ 'Content-Type': 'application/json' }), body: JSON.stringify({ ops: ops }) })
      .catch(function () { throw galat('unavailable'); })
      .then(function (r) {
        if (r.status === 401 || r.status === 403) throw galat('invalid_argument');
        return r.json().catch(function () { return null; }).then(function (j) {
          if (!r.ok || !j || !Array.isArray(j.hasil)) throw galat('unavailable');
          return j.hasil;
        });
      });
  }

  function tulis(op, path, data) {
    var m = POLA_PATH.exec(String(path));
    if (!m) return Promise.reject(galat('invalid_argument'));
    var nama = m[1], id = m[2];
    if (op === 'update' && !store[nama].has(id)) return Promise.reject(galat('invalid_argument'));
    if (data) { for (var k in data) if (data[k] === undefined) return Promise.reject(galat('invalid_argument')); }
    var o = { op: op, path: path };
    if (data) o.data = JSON.parse(JSON.stringify(data));
    return kirimTulis([o]).then(function (hs) {
      var h = hs[0];
      if (!h || !h.ok) throw galat((h && h.code) || 'unavailable');
      if (op === 'delete') store[nama].delete(id);
      else if (op === 'set') store[nama].set(id, salin(o.data));
      else store[nama].set(id, Object.assign({}, store[nama].get(id), o.data));
      run();
    });
  }

  var db = { doc: function (path) { return {
    set: function (d) { return tulis('set', path, d); },
    update: function (d) { return tulis('update', path, d); },
    delete: function () { return tulis('delete', path); }
  }; } };

  var unduhan = { save: function (a) {
    return new Promise(function (ok, gagal) {
      try {
        var blob = new Blob([a.data], { type: 'text/csv;charset=utf-8' });
        var u = URL.createObjectURL(blob), el = document.createElement('a');
        el.href = u; el.download = a.filename; el.style.display = 'none';
        document.body.appendChild(el); el.click(); el.remove();
        setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
        ok();
      } catch (e) { gagal(galat('unavailable')); }
    });
  } };

  window.claude = { use: function (n) {
    if (n === 'db') return Promise.resolve(db);
    if (n === 'user') return Promise.resolve({ can: function () { return pronto.then(function () { return muat === 'ok' ? !!info.edit : null; }); } });
    if (n === 'downloads') return Promise.resolve(unduhan);
    return Promise.resolve(null);
  } };

  /* ---------- siklus hidup ---------- */
  window.addEventListener('load', function () {
    terapkanWarna();
    pasangLogin();
    pronto.then(sesudahMuat);
  });
  if (mq && mq.addEventListener) mq.addEventListener('change', function () { terapkanWarna(); run(); });

  var tunda = 0;
  window.addEventListener('resize', function () { clearTimeout(tunda); tunda = setTimeout(run, 160); });

  /* kembali ke tab ini setelah lama: ambil data terbaru supaya tidak basi */
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible' || muat !== 'ok' || Date.now() - terakhirMuat < 60000) return;
    muatData(true).then(function () { if (muat === 'ok') run(); else sesudahMuat(); });
  });

  window.__j399 = { run: run, state: function () { return { muat: muat, info: info }; } };
})();
