(function () {
/* Monitoring Kinerja Toko J399 — kalkulasi, loader, dan gambar */

const TAHUN = 2026;
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BLN_P = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const TABS = ['toko', 'dept', 'team', 'input'];

/* ---------- format ---------- */
const idn = (n, min = 0, max = min) => n.toLocaleString('id-ID', { minimumFractionDigits: min, maximumFractionDigits: max });
const ada = (v) => v != null && isFinite(v);
const tanda = (v) => (v > 0 ? '+' : v < 0 ? '−' : '');
const pct = (v, d = 1) => (ada(v) ? idn(v * 100, d) + '%' : '—');
const spct = (v, d = 1) => (ada(v) ? tanda(v) + idn(Math.abs(v) * 100, d) + '%' : '—');
const poin = (v, d = 1) => (ada(v) ? tanda(v) + idn(Math.abs(v) * 100, d) + ' poin' : '—');
function rp(n) {
  if (!ada(n)) return '—';
  const a = Math.abs(n), s = n < 0 ? '−' : '';
  if (a >= 1e9) return s + 'Rp' + idn(a / 1e9, 2) + ' M';
  if (a >= 1e6) return s + 'Rp' + idn(a / 1e6, a >= 1e8 ? 0 : 2) + ' jt';
  return s + 'Rp' + idn(a);
}
const rpS = (n) => (ada(n) && n > 0 ? '+' : '') + rp(n);
const judul = (s) => String(s || '').toLowerCase().replace(/(^|[\s.(-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
const tgl = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); return m ? `${Number(m[3])} ${BLN[Number(m[2]) - 1]} ${m[1]}` : String(s || ''); };

/* ---------- DOM ---------- */
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'text') e.textContent = v; else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) e.append(c);
  return e;
}
const put = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter((c) => c != null && c !== false));
const mk = (src, field, where) => ({ 'data-source': src, 'data-field': field, 'data-where': where });
const mb = (b) => 'bulan_no=' + b;

/* ---------- status ---------- */
function status(p) {
  if (!ada(p)) return null;
  if (p >= 1) return { k: 'ok', t: 'Tercapai' };
  if (p >= 0.9) return { k: 'warn', t: 'Hampir tercapai' };
  return { k: 'bad', t: 'Di bawah target' };
}
const kelasPct = (p) => (p >= 1 ? 'ok' : p >= 0.9 ? 'warn' : 'bad');
const kelasPace = (v, pace) => (v >= pace ? 'ok' : v >= 0.7 * pace ? 'warn' : 'bad');

/* ---------- warna seri ---------- */
document.querySelectorAll('.jk-app').forEach((a) => {
  (dash.colors || []).slice(0, 4).forEach((c, i) => a.style.setProperty('--c' + i, c));
});

/* ============================================================
   KALKULASI (dibaca pembaca lewat Sources)
   ============================================================ */
dash.calc('kpi_bulanan', {
  title: 'KPI toko per bulan',
  description: 'Omzet ÷ target, FP ÷ target FP, Comser ÷ target Comser, karyawan capai ÷ total SMT, omzet ÷ luasan, dan deadstock, per bulan.',
  inputs: ['toko_bulanan'],
  fn: (toko) => {
    const rasio = (a, b) => (a == null || !b ? null : a / b);
    const hasil = toko.slice().sort((a, b) => a.bulan_no - b.bulan_no).map((r) => ({
      bulan_no: r.bulan_no,
      bulan: r.bulan,
      target: r.target,
      actual: r.actual,
      actual_ly: r.actual_ly,
      ach: rasio(r.actual, r.target),
      tumbuh: r.actual != null && r.actual_ly ? r.actual / r.actual_ly - 1 : null,
      target_fp: r.target_fp,
      actual_fp: r.actual_fp,
      fp_pct: rasio(r.actual_fp, r.target_fp),
      target_comser: r.target_comser,
      actual_comser: r.actual_comser,
      comser_pct: rasio(r.actual_comser, r.target_comser),
      smt_capai: r.smt_capai,
      smt_total: r.smt_total,
      tim_pct: rasio(r.smt_capai, r.smt_total),
      luasan: r.luasan,
      luasan_asumsi: r.luasan_asumsi,
      prod_space: r.actual != null && r.luasan ? r.actual / r.luasan : null,
      dead_stock: r.dead_stock,
      catatan: r.catatan
    }));
    let prevProd = null, prevDead = null, awalDead = null;
    hasil.forEach((r) => {
      r.prod_space_mom = prevProd != null && r.prod_space != null ? r.prod_space / prevProd - 1 : null;
      if (r.prod_space != null) prevProd = r.prod_space;
      if (r.dead_stock != null && awalDead == null) awalDead = r.dead_stock;
      r.dead_stock_delta = prevDead != null && r.dead_stock != null ? r.dead_stock - prevDead : null;
      r.dead_stock_vs_awal = awalDead != null && r.dead_stock != null ? r.dead_stock - awalDead : null;
      if (r.dead_stock != null) prevDead = r.dead_stock;
    });
    return hasil;
  }
});

dash.calc('dept_capai', {
  title: 'Capaian per Dept',
  description: 'Target, aktual, persen capaian, dan selisih tiap Dept per bulan. Dept tanpa target tidak dihitung.',
  inputs: ['dept_bulanan'],
  fn: (dept) => dept
    .filter((r) => r.target > 0 && r.actual != null)
    .map((r) => ({
      bulan_no: r.bulan_no, kode: r.kode, nama: r.nama, zona: r.zona, pic: r.pic,
      target: r.target, actual: r.actual, pct: r.actual / r.target, gap: r.actual - r.target
    }))
});

dash.calc('dept_ringkas', {
  title: 'Ringkasan Dept per bulan',
  description: 'Jumlah Dept yang mencapai target, total target dan aktual, serta Dept dengan gap terbesar dan persen terendah.',
  inputs: ['dept_bulanan'],
  fn: (dept) => {
    const per = {};
    dept.forEach((r) => {
      if (!(r.target > 0) || r.actual == null) return;
      (per[r.bulan_no] = per[r.bulan_no] || []).push(r);
    });
    return Object.keys(per).map((k) => {
      const rs = per[k];
      const tg = rs.reduce((s, r) => s + r.target, 0);
      const ac = rs.reduce((s, r) => s + r.actual, 0);
      const gap = rs.slice().sort((a, b) => (a.actual - a.target) - (b.actual - b.target))[0];
      const low = rs.slice().sort((a, b) => a.actual / a.target - b.actual / b.target)[0];
      return {
        bulan_no: Number(k), n: rs.length, capai: rs.filter((r) => r.actual >= r.target).length,
        target: tg, actual: ac, pct: tg ? ac / tg : null,
        gap_terbesar: gap.actual - gap.target, gap_terbesar_nama: gap.nama,
        terendah_nama: low.nama, terendah_pct: low.actual / low.target
      };
    });
  }
});

dash.calc('team_capai', {
  title: 'Capaian per sales (SMT)',
  description: 'ACV ÷ target pribadi, selisih terhadap pace hari berjalan (SMTD), dan mix Furniture.',
  inputs: ['team_smt'],
  fn: (tim) => tim.map((r) => {
    const p = r.target ? r.acv / r.target : null;
    return {
      nik: r.nik, nama: r.nama, target: r.target, acv: r.acv, pct: p, smtd: r.smtd,
      vs_pace: p == null ? null : p - r.smtd,
      furni_pct: r.target_furni ? r.acv_furni / r.target_furni : null,
      fp: r.fp, comser: r.comser, point_weekly: r.point_weekly
    };
  })
});

dash.calc('team_ringkas', {
  title: 'Ringkasan team',
  description: 'Jumlah sales, yang sudah mencapai 100% target, yang di atas pace, serta total ACV dan target.',
  inputs: ['team_smt'],
  fn: (tim) => {
    const tg = tim.reduce((s, r) => s + r.target, 0);
    const ac = tim.reduce((s, r) => s + r.acv, 0);
    return [{
      n: tim.length,
      capai: tim.filter((r) => r.acv >= r.target).length,
      atas_pace: tim.filter((r) => r.acv / r.target >= r.smtd).length,
      target: tg, acv: ac, pct: tg ? ac / tg : null,
      smtd: tim.length ? tim[0].smtd : null,
      periode: tim.map((r) => r.periode).filter(Boolean).sort().pop() || null
    }];
  }
});

/* ---------- loader master dari Google Sheet ---------- */
dash.loader('master_dept', { description: 'Baris pertama tab menjadi nama kolom; baris tanpa kode dibuang.', fn: ({ answer }) => {
  const v = (answer && answer.values) || [];
  if (!v.length) return [];
  const kop = v[0].map((k) => String(k).trim());
  return v.slice(1).filter((r) => r[0]).map((r) => Object.fromEntries(kop.map((k, i) => [k, r[i] == null ? null : String(r[i]).trim()])));
} });
dash.loader('master_smt', { description: 'Baris pertama tab menjadi nama kolom; baris tanpa NIK dibuang.', fn: ({ answer }) => {
  const v = (answer && answer.values) || [];
  if (!v.length) return [];
  const kop = v[0].map((k) => String(k).trim());
  return v.slice(1).filter((r) => r[0]).map((r) => Object.fromEntries(kop.map((k, i) => [k, r[i] == null ? null : String(r[i]).trim()])));
} });

/* ============================================================
   STATE: tab dan periode
   ============================================================ */
const tabAktif = () => (TABS.includes(dash.params().tampil) ? dash.params().tampil : 'toko');
function bulanAktif(kpi) {
  const m = Number(dash.params().bulan);
  const isi = kpi.filter((r) => r.actual != null).map((r) => r.bulan_no);
  if (isi.includes(m)) return m;
  return isi.length ? Math.max(...isi) : m || 11;
}
function terapkanTab() {
  const t = tabAktif();
  document.querySelectorAll('.jk-view').forEach((v) => { v.hidden = v.dataset.view !== t; });
  document.querySelectorAll('.jk-tab').forEach((b) => {
    const on = b.dataset.tab === t;
    b.setAttribute('aria-selected', on ? 'true' : 'false');
    b.tabIndex = on ? 0 : -1;
  });
  document.querySelectorAll('#jk-periode').forEach((p) => { p.hidden = t === 'team' || t === 'input'; });
}
document.querySelectorAll('.jk-tab').forEach((b) => b.addEventListener('click', () => {
  dash.setParams({ tampil: b.dataset.tab });
  dash.setLink(b.dataset.tab);
}));
{
  const h0 = (location.hash || '').slice(1);
  if (TABS.includes(h0)) dash.setParams({ tampil: h0 });
}
dash.onData(terapkanTab);
window.addEventListener('beforeprint', () => document.querySelectorAll('.jk-view').forEach((v) => { v.hidden = v.dataset.view === 'input'; }));
window.addEventListener('afterprint', terapkanTab);

/* ============================================================
   UTIL GAMBAR
   ============================================================ */
function ready(el, ids) {
  const ds = ids.map((i) => dash.data(i));
  if (ds.every((d) => d.status === 'ok')) { el.classList.remove('dash-skeleton'); return ds.map((d) => d.data); }
  if (ds.some((d) => d.status === 'loading')) return null;
  el.classList.remove('dash-skeleton');
  const teks = ds.some((d) => d.status === 'error') ? 'Data tidak termuat.' : '—';
  if (el.tagName === 'TBODY') el.replaceChildren(h('tr', null, h('td', { colspan: 12, text: teks })));
  else el.replaceChildren(teks);
  return null;
}
const baris = (rows, b) => rows.find((r) => r.bulan_no === b);
function terakhir(rows, field, b) {
  for (let i = b; i >= 1; i--) { const r = baris(rows, i); if (r && ada(r[field])) return r; }
  return null;
}
function tooltip() {
  const el = h('div', { class: 'jk-tip', role: 'status', hidden: true });
  return {
    el,
    tampil(host, evt, baris2) {
      el.replaceChildren(...baris2.map((t, i) => h('div', { class: i === 0 ? 'jk-tip-h' : '' }, t)));
      el.hidden = false;
      const r = host.getBoundingClientRect();
      const w = el.offsetWidth;
      let x = evt.clientX - r.left + 14;
      if (x + w > r.width) x = Math.max(0, evt.clientX - r.left - w - 14);
      el.style.left = x + 'px';
      el.style.top = Math.max(0, evt.clientY - r.top + 14) + 'px';
    },
    sembunyi() { el.hidden = true; }
  };
}
function dasar(el, tinggi, m) {
  const w = Math.max(260, el.clientWidth || 320);
  const svg = d3.create('svg').attr('class', 'jk-svg').attr('viewBox', `0 0 ${w} ${tinggi}`).attr('width', w).attr('height', tinggi).attr('role', 'img');
  return { svg, w, iw: w - m.l - m.r, ih: tinggi - m.t - m.b, g: svg.append('g').attr('transform', `translate(${m.l},${m.t})`) };
}
function sumbuX(g, x, ih, b) {
  const ax = g.append('g').attr('transform', `translate(0,${ih})`).call(d3.axisBottom(x).tickSize(0).tickPadding(6).tickFormat((d) => BLN[d - 1]));
  ax.selectAll('text').attr('class', (d) => (d === b ? 'jk-pilih' : null));
}
function sumbuY(g, y, iw, fmt, n = 5) {
  g.append('g').attr('class', 'jk-gridg').call(d3.axisLeft(y).ticks(n).tickSize(-iw).tickPadding(8).tickFormat(fmt));
}
function pasangTip(el, svgSel, g, x, ih, rows, b, isiTip, bisaPilih) {
  const tip = tooltip();
  const lebar = x.step ? x.step() : (x.range()[1] / Math.max(1, rows.length));
  const pos = (d) => (x.bandwidth ? x(d.bulan_no) + x.bandwidth() / 2 : x(d.bulan_no));
  g.append('g').selectAll('rect').data(rows).join('rect')
    .attr('class', 'jk-hit').attr('x', (d) => pos(d) - lebar / 2).attr('width', lebar).attr('y', 0).attr('height', ih)
    .attr('tabindex', 0).attr('role', 'button').attr('aria-label', (d) => BLN_P[d.bulan_no - 1])
    .on('pointermove', (e, d) => tip.tampil(el, e, isiTip(d)))
    .on('pointerleave', () => tip.sembunyi())
    .on('focus', (e, d) => { const r = e.target.getBoundingClientRect(); tip.tampil(el, { clientX: r.left + r.width / 2, clientY: r.top }, isiTip(d)); })
    .on('blur', () => tip.sembunyi())
    .on('click', (e, d) => { if (bisaPilih(d)) dash.setParams({ bulan: d.bulan_no }); });
  return tip;
}

/* ---------- label, satuan, tabel angka ---------- */
const mil = (v) => idn(v / 1e9, 1);   /* Rp miliar, 1 desimal */
const jut = (v) => idn(v / 1e6, 1);   /* Rp juta, 1 desimal */
function satuan(pl, m, teks) {
  pl.append('text').attr('class', 'jk-unit').attr('x', -m.l + 2).attr('y', -m.t + 10).attr('text-anchor', 'start').text(teks);
}
const tbBuka = new Set();
function tabelAngka(id, kolom, rows, ket) {
  const d = h('details', { class: 'jk-detail' },
    h('summary', null, 'Lihat semua angka'),
    ket ? h('p', { class: 'jk-note' }, ket) : null,
    h('div', { class: 'jk-scroll' }, h('table', { class: 'jk-tbl' },
      h('thead', null, h('tr', null, kolom.map((k) => h('th', { class: k.n ? 'n' : null }, k.t)))),
      h('tbody', null, rows.map((r) => h('tr', null, kolom.map((k) => h('td', { class: k.n ? 'n' : null }, k.f(r)))))))));
  if (tbBuka.has(id)) d.open = true;
  d.addEventListener('toggle', () => { if (d.open) tbBuka.add(id); else tbBuka.delete(id); });
  return d;
}

/* sparkline + keterangan tertinggi dan terendah */
function spark(rows, field, pilih, ref, fmt) {
  const w = 112, ht = 32, p = 4;
  const svg = d3.create('svg').attr('class', 'jk-spark').attr('viewBox', `0 0 ${w} ${ht}`).attr('width', w).attr('height', ht)
    .attr('role', 'img').attr('aria-label', 'Tren bulanan Januari sampai Desember');
  const isi = rows.filter((r) => ada(r[field]));
  if (isi.length < 2) return svg.node();
  const kap = (() => {
    const hi2 = isi.reduce((a, c) => (c[field] > a[field] ? c : a)), lo2 = isi.reduce((a, c) => (c[field] < a[field] ? c : a));
    const f = fmt || ((v) => pct(v, 0));
    return h('small', { class: 'jk-sparkcap' },
      h('span', null, `Maks ${f(hi2[field])} (${BLN[hi2.bulan_no - 1]})`),
      h('span', null, `Min ${f(lo2[field])} (${BLN[lo2.bulan_no - 1]})`),
      ref != null ? h('span', null, 'Putus-putus = 100%') : null);
  })();
  const lo = d3.min(isi, (r) => r[field]), hi = d3.max(isi, (r) => r[field]);
  const a = ref != null ? Math.min(lo, ref) : lo, z = ref != null ? Math.max(hi, ref) : hi;
  const x = d3.scaleLinear([1, 12], [p, w - p]);
  const y = d3.scaleLinear([a, z === a ? a + 1 : z], [ht - p, p]);
  if (ref != null) svg.append('line').attr('class', 'jk-spark-r').attr('x1', p).attr('x2', w - p).attr('y1', y(ref)).attr('y2', y(ref));
  const gar = d3.line().defined((r) => ada(r[field])).x((r) => x(r.bulan_no)).y((r) => y(r[field]));
  svg.append('path').attr('class', 'jk-spark-l').attr('d', gar(rows));
  const t = rows.find((r) => r.bulan_no === pilih);
  if (t && ada(t[field])) svg.append('circle').attr('class', 'jk-spark-d').attr('r', 4).attr('cx', x(t.bulan_no)).attr('cy', y(t[field]));
  return h('div', { class: 'jk-sparkwrap' }, svg.node(), kap);
}

/* ============================================================
   FILTER PERIODE + KALIMAT PEMBUKA
   ============================================================ */
dash.draw('bulan', (sel) => {
  const g = dash.data('kpi_bulanan');
  if (g.status !== 'ok') return;
  const aktif = g.data.filter((r) => r.actual != null);
  sel.replaceChildren(...aktif.map((r) => new Option(`${BLN_P[r.bulan_no - 1]} ${TAHUN}`, String(r.bulan_no))));
  sel.value = String(bulanAktif(g.data));
  sel.onchange = () => dash.setParams({ bulan: Number(sel.value) });
});

dash.draw('lead', (el) => {
  const t = tabAktif();
  if (t === 'toko') {
    const g = ready(el, ['kpi_bulanan']); if (!g) return;
    const b = bulanAktif(g[0]), r = baris(g[0], b); if (!r) return;
    const w = mb(b);
    put(el,
      `${BLN_P[b - 1]} ${TAHUN}: omzet `, h('b', mk('kpi_bulanan', 'actual', w), rp(r.actual)),
      ', ', h('b', mk('kpi_bulanan', 'ach', w), pct(r.ach)), ' dari target',
      ada(r.tumbuh) ? [' dan ', h('b', mk('kpi_bulanan', 'tumbuh', w), spct(r.tumbuh)), ` dibanding ${TAHUN - 1}`] : null,
      '.',
      ada(r.fp_pct) ? [' Furniture Protection ', h('b', mk('kpi_bulanan', 'fp_pct', w), pct(r.fp_pct)), ' dari target'] : null,
      ada(r.comser_pct) ? [ada(r.fp_pct) ? ', Comser ' : ' Comser ', h('b', mk('kpi_bulanan', 'comser_pct', w), pct(r.comser_pct)), ' dari target'] : null,
      ada(r.fp_pct) || ada(r.comser_pct) ? '.' : null,
      r.catatan ? [' ', h('span', Object.assign({ class: 'jk-muted' }, mk('kpi_bulanan', 'catatan', w)), r.catatan + '.')] : null
    );
  } else if (t === 'dept') {
    const g = ready(el, ['dept_ringkas', 'kpi_bulanan']); if (!g) return;
    const b = bulanAktif(g[1]), r = baris(g[0], b);
    if (!r) { el.replaceChildren(`Belum ada data Dept untuk ${BLN_P[b - 1]} ${TAHUN}.`); return; }
    const w = mb(b);
    put(el,
      `${BLN_P[b - 1]} ${TAHUN}: `, h('b', mk('dept_ringkas', 'capai', w), String(r.capai)), ' dari ',
      h('b', mk('dept_ringkas', 'n', w), String(r.n)), ' Dept mencapai target. Gap terbesar di ',
      h('span', mk('dept_ringkas', 'gap_terbesar_nama', w), r.gap_terbesar_nama), ' (',
      h('b', mk('dept_ringkas', 'gap_terbesar', w), rp(r.gap_terbesar)), ').'
    );
  } else if (t === 'team') {
    const g = ready(el, ['team_ringkas']); if (!g) return;
    const r = g[0][0]; if (!r) { el.replaceChildren('Belum ada data team. Isi lewat tab Input Data.'); return; }
    const tm = (field, teks) => h('b', { 'data-source': 'team_ringkas', 'data-row': 0, 'data-field': field }, teks);
    put(el,
      'Pace hari berjalan ', tm('smtd', pct(r.smtd, 0)), ': ',
      tm('capai', String(r.capai)), ' dari ', tm('n', String(r.n)), ' sales sudah 100% target, ',
      tm('atas_pace', String(r.atas_pace)), ' di atas pace. ACV ', tm('acv', rp(r.acv)), ' = ', tm('pct', pct(r.pct)),
      ' dari target ', tm('target', rp(r.target)), '.',
      r.periode ? [' Data per ', tm('periode', tgl(r.periode)), '.'] : null
    );
  } else {
    const g = ready(el, ['toko_bulanan', 'dept_bulanan', 'team_smt']); if (!g) return;
    put(el,
      'Tersimpan di dashboard: ', h('b', null, String(g[0].length)), ' bulan data toko, ',
      h('b', null, String(g[1].length)), ' baris Dept, ', h('b', null, String(g[2].length)), ' sales. ',
      'Ubah satu per satu lewat formulir, atau unggah CSV bila datanya banyak.'
    );
  }
});

/* ============================================================
   RAPOR KPI
   ============================================================ */
const lamaTag = (r, b) => (r.bulan_no !== b ? h('span', { class: 'jk-pill jk-lama' }, 'data terakhir: ' + BLN[r.bulan_no - 1]) : null);
const sp = (field, r, teks) => h('span', mk('kpi_bulanan', field, mb(r.bulan_no)), teks);

const KPI_TARGET = {
  omzet: {
    f: 'ach',
    meta: (r) => [sp('actual', r, rp(r.actual)), ' dari target ', sp('target', r, rp(r.target)),
      ada(r.tumbuh) ? [' · ', sp('tumbuh', r, spct(r.tumbuh)), ` vs ${TAHUN - 1}`] : null]
  },
  fp: {
    f: 'fp_pct',
    meta: (r) => [sp('actual_fp', r, idn(r.actual_fp)), ' qty dari target ', sp('target_fp', r, idn(r.target_fp)), ' qty']
  },
  comser: {
    f: 'comser_pct',
    meta: (r) => [sp('actual_comser', r, rp(r.actual_comser)), ' dari target ', sp('target_comser', r, rp(r.target_comser))]
  },
  tim: {
    f: 'tim_pct',
    meta: (r) => [sp('smt_capai', r, idn(r.smt_capai)), ' dari ', sp('smt_total', r, idn(r.smt_total)), ' karyawan SMT capai target']
  }
};

Object.entries(KPI_TARGET).forEach(([nama, spec]) => {
  dash.draw('kpi-' + nama, (el) => {
    const g = ready(el, ['kpi_bulanan']); if (!g) return;
    const rows = g[0], b = bulanAktif(rows), r = terakhir(rows, spec.f, b);
    if (!r) { el.replaceChildren(h('span', { class: 'jk-fail' }, 'Belum ada data.')); return; }
    const p = r[spec.f], s = status(p), maks = 1.25;
    el.replaceChildren(
      h('div', { class: 'jk-val' },
        h('span', Object.assign({ class: 'jk-big' }, mk('kpi_bulanan', spec.f, mb(r.bulan_no))), pct(p)),
        h('span', { class: 'jk-pill jk-' + s.k }, s.t)),
      h('div', { class: 'jk-mid' },
        h('div', { class: 'jk-track jk-' + s.k },
          h('i', { class: 'jk-fill', style: 'width:' + (Math.min(p, maks) / maks) * 100 + '%' }),
          h('b', { class: 'jk-t100', style: 'left:' + (100 / maks) + '%' })),
        h('p', { class: 'jk-meta' }, spec.meta(r), lamaTag(r, b)),
        (nama === 'fp' || nama === 'comser') && r.catatan ? h('p', { class: 'jk-meta' }, r.catatan + '.') : null),
      h('div', { class: 'jk-sparkbox' }, spark(rows, spec.f, r.bulan_no, 1))
    );
  });
});

dash.draw('kpi-ruang', (el) => {
  const g = ready(el, ['kpi_bulanan']); if (!g) return;
  const rows = g[0], b = bulanAktif(rows), r = terakhir(rows, 'prod_space', b);
  if (!r) { el.replaceChildren(h('span', { class: 'jk-fail' }, 'Belum ada data.')); return; }
  const naik = ada(r.prod_space_mom) ? r.prod_space_mom >= 0 : null;
  el.replaceChildren(
    h('div', { class: 'jk-val' },
      h('span', Object.assign({ class: 'jk-big' }, mk('kpi_bulanan', 'prod_space', mb(r.bulan_no))), 'Rp' + idn(r.prod_space / 1e6, 2) + ' jt'),
      naik == null ? null : h('span', { class: 'jk-pill jk-' + (naik ? 'ok' : 'warn') }, naik ? 'Naik dari bulan lalu' : 'Turun dari bulan lalu')),
    h('div', { class: 'jk-mid' },
      h('p', { class: 'jk-meta' }, 'per m², omzet ', sp('actual', r, rp(r.actual)), ' ÷ luasan ', sp('luasan', r, idn(r.luasan, 2)), ' m²',
        ada(r.prod_space_mom) ? [' · ', sp('prod_space_mom', r, spct(r.prod_space_mom)), ' vs bulan lalu'] : null, lamaTag(r, b)),
      r.luasan_asumsi ? h('p', { class: 'jk-meta' }, 'Luasan bulan ini belum terisi di sumber; memakai angka bulan sebelumnya.') : null),
    h('div', { class: 'jk-sparkbox' }, spark(rows, 'prod_space', r.bulan_no, null, (v) => jut(v) + ' jt'))
  );
});

dash.draw('kpi-dead', (el) => {
  const g = ready(el, ['kpi_bulanan']); if (!g) return;
  const rows = g[0], b = bulanAktif(rows), r = terakhir(rows, 'dead_stock', b);
  if (!r) { el.replaceChildren(h('span', { class: 'jk-fail' }, 'Belum ada data.')); return; }
  const awal = rows.find((x) => ada(x.dead_stock));
  const d = r.dead_stock_delta;
  const kls = !ada(d) || d === 0 ? null : d > 0 ? 'bad' : 'ok';
  el.replaceChildren(
    h('div', { class: 'jk-val' },
      h('span', Object.assign({ class: 'jk-big' }, mk('kpi_bulanan', 'dead_stock', mb(r.bulan_no))), pct(r.dead_stock)),
      kls ? h('span', { class: 'jk-pill jk-' + kls }, d > 0 ? 'Naik dari bulan lalu' : 'Turun dari bulan lalu') : null),
    h('div', { class: 'jk-mid' },
      h('p', { class: 'jk-meta' },
        ada(d) ? [sp('dead_stock_delta', r, poin(d)), ' vs bulan lalu'] : null,
        ada(r.dead_stock_vs_awal) && awal && awal.bulan_no !== r.bulan_no ? [ada(d) ? ' · ' : null, sp('dead_stock_vs_awal', r, poin(r.dead_stock_vs_awal)), ' vs ' + BLN[awal.bulan_no - 1]] : null,
        lamaTag(r, b))),
    h('div', { class: 'jk-sparkbox' }, spark(rows, 'dead_stock', r.bulan_no, null, (v) => pct(v, 1)))
  );
});

/* ============================================================
   GRAFIK TOKO
   ============================================================ */
dash.draw('chart-omzet', (el) => {
  const g = ready(el, ['kpi_bulanan']); if (!g) return;
  const rows = g[0], b = bulanAktif(rows);
  const m = { t: 24, r: 6, b: 24, l: 34 };
  const { svg, iw, ih, g: pl } = dasar(el, 266, m);
  svg.attr('aria-label', 'Omzet aktual per bulan dibanding target dan tahun lalu');
  satuan(pl, m, 'Rp miliar');
  const maks = d3.max(rows, (r) => Math.max(r.actual || 0, r.target || 0, r.actual_ly || 0)) * 1.06;
  const x = d3.scaleBand(rows.map((r) => r.bulan_no), [0, iw]).padding(0.28);
  const y = d3.scaleLinear([0, maks], [ih, 0]).nice();
  sumbuY(pl, y, iw, (d) => idn(d / 1e9, 0, 1));
  const pilih = rows.find((r) => r.bulan_no === b);
  if (pilih) pl.append('rect').attr('class', 'jk-band').attr('x', x(b) - 4).attr('width', x.bandwidth() + 8).attr('y', 0).attr('height', ih);
  sumbuX(pl, x, ih, b);
  pl.append('g').selectAll('rect').data(rows.filter((r) => ada(r.actual))).join('rect')
    .attr('x', (r) => x(r.bulan_no)).attr('width', x.bandwidth()).attr('y', (r) => y(r.actual)).attr('height', (r) => ih - y(r.actual))
    .style('fill', (r) => (r.actual >= r.target ? dash.colors[0] : 'var(--cds-chart-status-critical, var(--color-bad))'));
  pl.append('g').selectAll('line').data(rows.filter((r) => ada(r.target))).join('line')
    .attr('class', 'jk-tgt').attr('x1', (r) => x(r.bulan_no) - 3).attr('x2', (r) => x(r.bulan_no) + x.bandwidth() + 3)
    .attr('y1', (r) => y(r.target)).attr('y2', (r) => y(r.target));
  const gar = d3.line().defined((r) => ada(r.actual_ly)).x((r) => x(r.bulan_no) + x.bandwidth() / 2).y((r) => y(r.actual_ly));
  pl.append('path').attr('d', gar(rows)).style('fill', 'none').style('stroke', dash.colors[1]).style('stroke-width', 1.75).style('stroke-dasharray', '2 3');
  pl.append('g').selectAll('circle').data(rows.filter((r) => ada(r.actual_ly))).join('circle')
    .attr('r', 2.5).attr('cx', (r) => x(r.bulan_no) + x.bandwidth() / 2).attr('cy', (r) => y(r.actual_ly)).style('fill', dash.colors[1]);
  /* label: nilai aktual (Rp miliar) di atas batang */
  pl.append('g').selectAll('text').data(rows.filter((r) => ada(r.actual))).join('text').attr('class', 'jk-val').attr('text-anchor', 'middle')
    .attr('x', (r) => x(r.bulan_no) + x.bandwidth() / 2)
    .attr('y', (r) => {
      /* tepat di atas batang; hanya naik ke atas garis target bila garis itu menimpa label (dalam 16 px di atas batang) */
      const yb = y(r.actual), yt = ada(r.target) ? y(r.target) : null;
      return (yt != null && yt < yb && yt > yb - 16 ? yt : yb) - 6;
    })
    .text((r) => mil(r.actual));
  const tip = pasangTip(el, svg, pl, x, ih, rows, b,
    (r) => [`${BLN_P[r.bulan_no - 1]} ${TAHUN}`, 'Aktual: ' + rp(r.actual), 'Target: ' + rp(r.target), 'Capaian: ' + pct(r.ach), `Aktual ${TAHUN - 1}: ` + rp(r.actual_ly)],
    (r) => ada(r.actual));
  const tb = tabelAngka('omzet', [
    { t: 'Bulan', f: (r) => BLN_P[r.bulan_no - 1] },
    { t: 'Aktual', n: 1, f: (r) => rp(r.actual) }, { t: 'Target', n: 1, f: (r) => rp(r.target) },
    { t: 'Capaian', n: 1, f: (r) => pct(r.ach) }, { t: `Aktual ${TAHUN - 1}`, n: 1, f: (r) => rp(r.actual_ly) }
  ], rows.filter((r) => ada(r.actual) || ada(r.target)));
  el.replaceChildren(svg.node(), tip.el, tb);
});

dash.draw('chart-capai', (el) => {
  const g = ready(el, ['kpi_bulanan']); if (!g) return;
  const rows = g[0], b = bulanAktif(rows);
  const seri = [{ f: 'ach', n: 'Omzet' }, { f: 'fp_pct', n: 'Furniture Protection' }, { f: 'comser_pct', n: 'Comser' }];
  const m = { t: 24, r: 58, b: 24, l: 40 };
  const { svg, iw, ih, g: pl } = dasar(el, 266, m);
  svg.attr('aria-label', 'Persen pencapaian target per bulan untuk omzet, Furniture Protection dan Comser');
  satuan(pl, m, '% dari target');
  const semua = rows.flatMap((r) => seri.map((s) => r[s.f])).filter(ada);
  const lo = Math.min(0.8, d3.min(semua)), hi = Math.max(1.1, d3.max(semua));
  const x = d3.scalePoint(rows.map((r) => r.bulan_no), [0, iw]).padding(0.5);
  const y = d3.scaleLinear([lo - 0.04, hi + 0.04], [ih, 0]).nice();
  sumbuY(pl, y, iw, (d) => pct(d, 0));
  pl.append('line').attr('class', 'jk-ref').attr('x1', 0).attr('x2', iw).attr('y1', y(1)).attr('y2', y(1));
  pl.append('line').attr('class', 'jk-guide').attr('x1', x(b)).attr('x2', x(b)).attr('y1', 0).attr('y2', ih);
  sumbuX(pl, x, ih, b);
  seri.forEach((s, i) => {
    const gar = d3.line().defined((r) => ada(r[s.f])).x((r) => x(r.bulan_no)).y((r) => y(r[s.f]));
    pl.append('path').attr('d', gar(rows)).style('fill', 'none').style('stroke', dash.colors[i]).style('stroke-width', 2);
    pl.append('g').selectAll('circle').data(rows.filter((r) => ada(r[s.f]))).join('circle')
      .attr('r', 3).attr('cx', (r) => x(r.bulan_no)).attr('cy', (r) => y(r[s.f])).style('fill', dash.colors[i]);
  });
  /* label di kanan: nilai bulan terpilih untuk tiap seri, titik warna = warna garis, tidak saling menimpa */
  const pt = rows.find((r) => r.bulan_no === b);
  if (pt) {
    pl.append('text').attr('class', 'jk-unit').attr('x', iw + 6).attr('y', -6).attr('text-anchor', 'start').text(BLN[b - 1]);
    const it = seri.map((s, i) => ({ i, v: pt[s.f], y: ada(pt[s.f]) ? y(pt[s.f]) : null })).filter((d) => d.y != null).sort((a, c) => a.y - c.y);
    for (let k = 1; k < it.length; k++) if (it[k].y - it[k - 1].y < 14) it[k].y = it[k - 1].y + 14;
    it.forEach((d) => {
      pl.append('circle').attr('r', 3.5).attr('cx', iw + 10).attr('cy', d.y).style('fill', dash.colors[d.i]);
      pl.append('text').attr('class', 'jk-val').attr('x', iw + 17).attr('y', d.y).attr('dy', '0.35em').text(pct(d.v, 0));
    });
  }
  const tip = pasangTip(el, svg, pl, x, ih, rows, b,
    (r) => [`${BLN_P[r.bulan_no - 1]} ${TAHUN}`, ...seri.map((s) => `${s.n}: ${pct(r[s.f])}`)],
    (r) => ada(r.actual));
  const tb = tabelAngka('capai', [{ t: 'Bulan', f: (r) => BLN_P[r.bulan_no - 1] }, ...seri.map((s) => ({ t: s.n, n: 1, f: (r) => pct(r[s.f]) }))],
    rows.filter((r) => seri.some((s) => ada(r[s.f]))));
  el.replaceChildren(svg.node(), tip.el, tb);
});

dash.draw('chart-ruang', (el) => {
  const g = ready(el, ['kpi_bulanan']); if (!g) return;
  const rows = g[0], b = bulanAktif(rows);
  const m = { t: 24, r: 6, b: 24, l: 34 };
  const { svg, iw, ih, g: pl } = dasar(el, 236, m);
  svg.attr('aria-label', 'Produktivitas space, omzet per meter persegi, per bulan');
  satuan(pl, m, 'Rp juta per m²');
  const x = d3.scaleBand(rows.map((r) => r.bulan_no), [0, iw]).padding(0.28);
  const y = d3.scaleLinear([0, d3.max(rows, (r) => r.prod_space || 0) * 1.06], [ih, 0]).nice();
  sumbuY(pl, y, iw, (d) => idn(d / 1e6, 0, 1), 4);
  if (rows.find((r) => r.bulan_no === b)) pl.append('rect').attr('class', 'jk-band').attr('x', x(b) - 4).attr('width', x.bandwidth() + 8).attr('y', 0).attr('height', ih);
  sumbuX(pl, x, ih, b);
  pl.append('g').selectAll('rect').data(rows.filter((r) => ada(r.prod_space))).join('rect')
    .attr('x', (r) => x(r.bulan_no)).attr('width', x.bandwidth()).attr('y', (r) => y(r.prod_space)).attr('height', (r) => ih - y(r.prod_space))
    .style('fill', dash.colors[0]).style('opacity', (r) => (r.luasan_asumsi ? 0.5 : 1));
  pl.append('g').selectAll('text').data(rows.filter((r) => ada(r.prod_space))).join('text').attr('class', 'jk-val').attr('text-anchor', 'middle')
    .attr('x', (r) => x(r.bulan_no) + x.bandwidth() / 2).attr('y', (r) => y(r.prod_space) - 6).text((r) => jut(r.prod_space));
  const tip = pasangTip(el, svg, pl, x, ih, rows, b,
    (r) => [`${BLN_P[r.bulan_no - 1]} ${TAHUN}`, 'Omzet ÷ luasan: Rp' + idn((r.prod_space || 0) / 1e6, 2) + ' jt per m²', r.luasan_asumsi ? 'Luasan diasumsikan' : 'Luasan ' + idn(r.luasan, 2) + ' m²'],
    (r) => ada(r.prod_space));
  const tb = tabelAngka('ruang', [
    { t: 'Bulan', f: (r) => BLN_P[r.bulan_no - 1] },
    { t: 'Omzet', n: 1, f: (r) => rp(r.actual) },
    { t: 'Luasan (m²)', n: 1, f: (r) => (ada(r.luasan) ? idn(r.luasan, 2) + (r.luasan_asumsi ? ' *' : '') : '—') },
    { t: 'Omzet per m²', n: 1, f: (r) => (ada(r.prod_space) ? 'Rp' + idn(r.prod_space / 1e6, 2) + ' jt' : '—') }
  ], rows.filter((r) => ada(r.prod_space)), '* luasan diasumsikan sama dengan bulan sebelumnya.');
  el.replaceChildren(svg.node(), tip.el, tb);
});

dash.draw('chart-dead', (el) => {
  const g = ready(el, ['kpi_bulanan']); if (!g) return;
  const rows = g[0], b = bulanAktif(rows);
  const isi = rows.filter((r) => ada(r.dead_stock));
  if (!isi.length) { el.replaceChildren('Belum ada data deadstock.'); return; }
  const m = { t: 28, r: 14, b: 24, l: 40 };
  const { svg, iw, ih, g: pl } = dasar(el, 236, m);
  svg.attr('aria-label', 'Persentase deadstock per bulan');
  satuan(pl, m, '% deadstock');
  const x = d3.scalePoint(rows.map((r) => r.bulan_no), [0, iw]).padding(0.5);
  const y = d3.scaleLinear([d3.min(isi, (r) => r.dead_stock) - 0.02, d3.max(isi, (r) => r.dead_stock) + 0.02], [ih, 0]).nice();
  sumbuY(pl, y, iw, (d) => pct(d, 0), 4);
  sumbuX(pl, x, ih, b);
  const gar = d3.line().defined((r) => ada(r.dead_stock)).x((r) => x(r.bulan_no)).y((r) => y(r.dead_stock));
  pl.append('path').attr('d', gar(rows)).style('fill', 'none').style('stroke', dash.colors[0]).style('stroke-width', 2);
  pl.append('g').selectAll('circle').data(isi).join('circle').attr('r', 3).attr('cx', (r) => x(r.bulan_no)).attr('cy', (r) => y(r.dead_stock)).style('fill', dash.colors[0]);
  /* label di setiap titik; tanpa tanda % bila jarak antar bulan sempit (satuan sudah di kiri atas) */
  const sempit = x.step() < 38;
  /* label menghindari garis dan label lain: coba beberapa posisi, pakai yang pertama tidak bertabrakan */
  const poli = [];
  for (let i = 0; i < isi.length - 1; i++) {
    const p0 = isi[i], p1 = isi[i + 1];
    for (let k = 0; k <= 12; k++) poli.push([x(p0.bulan_no) + ((x(p1.bulan_no) - x(p0.bulan_no)) * k) / 12, y(p0.dead_stock) + ((y(p1.dead_stock) - y(p0.dead_stock)) * k) / 12]);
  }
  const dipakai = [];
  const kena = (k) => poli.some(([px, py]) => px > k.x0 && px < k.x1 && py > k.y0 && py < k.y1) || dipakai.some((o) => k.x0 < o.x1 && k.x1 > o.x0 && k.y0 < o.y1 && k.y1 > o.y0);
  const teksDead = (r) => (sempit ? idn(r.dead_stock * 100, 1) : pct(r.dead_stock));
  const letak = isi.map((r) => {
    const px = x(r.bulan_no), py = y(r.dead_stock), tw = teksDead(r).length * 6.3;
    const cand = [
      { a: 'middle', x: px, y: py - 8, x0: px - tw / 2, x1: px + tw / 2 },
      { a: 'middle', x: px, y: py + 17, x0: px - tw / 2, x1: px + tw / 2 },
      { a: 'end', x: px - 5, y: py - 8, x0: px - 5 - tw, x1: px - 5 },
      { a: 'start', x: px + 5, y: py - 8, x0: px + 5, x1: px + 5 + tw },
      { a: 'end', x: px - 5, y: py + 15, x0: px - 5 - tw, x1: px - 5 },
      { a: 'start', x: px + 5, y: py + 15, x0: px + 5, x1: px + 5 + tw }
    ].map((c) => Object.assign(c, { y0: c.y - 10, y1: c.y + 2 }));
    const pilihC = cand.find((c) => !kena(c)) || cand[0];
    dipakai.push(pilihC);
    return pilihC;
  });
  pl.append('g').selectAll('text').data(isi).join('text').attr('class', 'jk-val')
    .attr('text-anchor', (r, i) => letak[i].a).attr('x', (r, i) => letak[i].x).attr('y', (r, i) => letak[i].y)
    .text(teksDead);
  const tip = pasangTip(el, svg, pl, x, ih, rows, b,
    (r) => [`${BLN_P[r.bulan_no - 1]} ${TAHUN}`, 'Deadstock: ' + pct(r.dead_stock), ada(r.dead_stock_delta) ? 'Vs bulan lalu: ' + poin(r.dead_stock_delta) : 'Belum ada data bulan ini'],
    () => false);
  const tb = tabelAngka('dead', [
    { t: 'Bulan', f: (r) => BLN_P[r.bulan_no - 1] },
    { t: 'Deadstock', n: 1, f: (r) => pct(r.dead_stock) },
    { t: 'Vs bulan lalu', n: 1, f: (r) => (ada(r.dead_stock_delta) ? poin(r.dead_stock_delta) : '—') }
  ], isi);
  el.replaceChildren(svg.node(), tip.el, tb);
});

/* ============================================================
   BATANG HORIZONTAL (Dept dan Team)
   ============================================================ */
function hbar(el, items, o) {
  const w = Math.max(280, el.clientWidth || 320);
  const rowH = 24;
  const kiri = Math.min(Math.round(w * 0.4), 190);
  const m = { t: 24, r: 50, b: 6, l: kiri };
  const ih = items.length * rowH;
  const svg = d3.create('svg').attr('class', 'jk-svg').attr('viewBox', `0 0 ${w} ${m.t + ih + m.b}`).attr('width', w).attr('height', m.t + ih + m.b)
    .attr('role', 'img').attr('aria-label', o.aria);
  const pl = svg.append('g').attr('transform', `translate(${m.l},${m.t})`);
  const iw = w - m.l - m.r;
  const y = d3.scaleBand(items.map((d) => d.id), [0, ih]).padding(0.26);
  const x = d3.scaleLinear([0, o.xmax], [0, iw]);
  const maksCh = Math.max(6, Math.floor((kiri - 12) / 7.7));
  if (o.satuan) pl.append('text').attr('class', 'jk-unit').attr('x', -m.l + 2).attr('y', -9).attr('text-anchor', 'start').text(o.satuan);
  (o.refs || []).forEach((r) => {
    pl.append('line').attr('class', r.cls).attr('x1', x(r.v)).attr('x2', x(r.v)).attr('y1', -4).attr('y2', ih);
    pl.append('text').attr('x', x(r.v)).attr('y', -9).attr('text-anchor', 'middle').text(r.label);
  });
  const tip = tooltip();
  const baris2 = pl.append('g').selectAll('g').data(items).join('g').attr('transform', (d) => `translate(0,${y(d.id)})`);
  baris2.append('rect').attr('class', (d) => 'jk-f-' + d.k).attr('x', 0).attr('y', 0).attr('height', y.bandwidth()).attr('width', (d) => Math.max(1, x(Math.min(d.v, o.xmax))));
  baris2.append('text').attr('class', 'jk-lab').attr('x', -8).attr('y', y.bandwidth() / 2).attr('dy', '0.35em').attr('text-anchor', 'end')
    .text((d) => (d.label.length > maksCh ? d.label.slice(0, maksCh - 1) + '…' : d.label));
  baris2.append('text').attr('class', 'jk-val').attr('x', iw + 8).attr('y', y.bandwidth() / 2).attr('dy', '0.35em').text((d) => pct(d.v, 0));
  baris2.append('rect').attr('class', 'jk-hit').attr('x', -m.l).attr('y', -2).attr('width', w).attr('height', y.step()).style('cursor', 'default')
    .on('pointermove', (e, d) => tip.tampil(el, e, o.tip(d)))
    .on('pointerleave', () => tip.sembunyi());
  el.replaceChildren(svg.node(), tip.el);
}

/* ============================================================
   DEPT
   ============================================================ */
const dataDept = (g, b) => g[0].filter((r) => r.bulan_no === b);

dash.draw('dept-bar', (el) => {
  const g = ready(el, ['dept_capai', 'kpi_bulanan']); if (!g) return;
  const b = bulanAktif(g[1]);
  const rows = dataDept(g, b).slice().sort((a, c) => c.pct - a.pct);
  if (!rows.length) { el.replaceChildren(`Belum ada data Dept untuk ${BLN_P[b - 1]} ${TAHUN}.`); return; }
  hbar(el, rows.map((r) => ({ id: r.kode, label: r.nama, v: r.pct, k: kelasPct(r.pct), r })), {
    xmax: Math.min(2, Math.max(1.2, d3.max(rows, (r) => r.pct) * 1.05)),
    refs: [{ v: 1, cls: 'jk-ref', label: '100%' }],
    satuan: '% dari target',
    aria: `Persen pencapaian target tiap Dept, ${BLN_P[b - 1]} ${TAHUN}`,
    tip: (d) => [d.r.nama + ' (' + d.r.kode + ')', 'Capaian: ' + pct(d.r.pct), 'Aktual: ' + rp(d.r.actual), 'Target: ' + rp(d.r.target), 'Gap: ' + rpS(d.r.gap)]
  });
});

function ringkasDept(nama, isi) {
  dash.draw(nama, (el) => {
    const g = ready(el, ['dept_ringkas', 'kpi_bulanan']); if (!g) return;
    const b = bulanAktif(g[1]), r = baris(g[0], b);
    if (!r) { el.replaceChildren('—'); return; }
    el.replaceChildren(...isi(r, mb(b)));
  });
}
ringkasDept('dept-capai', (r, w) => [h('span', mk('dept_ringkas', 'capai', w), String(r.capai)), ' dari ', h('span', mk('dept_ringkas', 'n', w), String(r.n))]);
ringkasDept('dept-pct', (r, w) => [h('span', mk('dept_ringkas', 'pct', w), pct(r.pct))]);
ringkasDept('dept-aktual', (r, w) => [h('span', mk('dept_ringkas', 'actual', w), rp(r.actual)), h('small', null, 'dari target ', h('span', mk('dept_ringkas', 'target', w), rp(r.target)))]);
ringkasDept('dept-gap', (r, w) => [h('span', mk('dept_ringkas', 'gap_terbesar', w), rp(r.gap_terbesar)), h('small', mk('dept_ringkas', 'gap_terbesar_nama', w), r.gap_terbesar_nama)]);

dash.draw('dept-body', (tb) => {
  const g = ready(tb, ['dept_capai', 'kpi_bulanan']); if (!g) return;
  const b = bulanAktif(g[1]);
  const rows = dataDept(g, b).slice().sort((a, c) => a.gap - c.gap);
  if (!rows.length) { tb.replaceChildren(h('tr', null, h('td', { colspan: 8, text: `Belum ada data Dept untuk ${BLN_P[b - 1]} ${TAHUN}.` }))); return; }
  tb.replaceChildren(...rows.map((r) => h('tr', { 'data-key': `${r.bulan_no},${r.kode}` },
    h('td', null, r.kode), h('td', null, r.nama), h('td', null, r.zona || '—'), h('td', null, r.pic || '—'),
    h('td', { class: 'n' }, rp(r.target)), h('td', { class: 'n' }, rp(r.actual)),
    h('td', { class: 'n jk-st jk-' + kelasPct(r.pct) }, pct(r.pct)), h('td', { class: 'n' }, rpS(r.gap)))));
});

dash.draw('dept-master', (el) => {
  const g = ready(el, ['dept_capai', 'kpi_bulanan']); if (!g) return;
  const mst = dash.data('master_dept');
  if (mst.status !== 'ok') {
    el.classList.remove('dash-skeleton');
    el.replaceChildren(mst.status === 'loading' ? '—' : 'Daftar master Dept belum termuat.');
    return;
  }
  const b = bulanAktif(g[1]);
  const ada2 = new Set(dataDept(g, b).map((r) => r.kode));
  const kodeMaster = new Set(mst.data.map((r) => r.DEPT));
  const tanpaData = mst.data.filter((r) => !ada2.has(r.DEPT)).map((r) => `${r['NAME DEPT']} (${r.DEPT})`);
  const tanpaMaster = dataDept(g, b).filter((r) => !kodeMaster.has(r.kode)).map((r) => `${r.nama} (${r.kode})`);
  el.replaceChildren(
    'Dicocokkan dengan salinan tab Dept dari Google Sheet "Project Claude" (per 7 Desember 2026). ',
    tanpaData.length ? 'Ada di master tapi belum ada datanya bulan ini: ' + tanpaData.join(', ') + '. ' : 'Semua Dept di master punya data bulan ini. ',
    tanpaMaster.length ? 'Ada datanya tapi belum ada di master: ' + tanpaMaster.join(', ') + '.' : ''
  );
});

/* ============================================================
   TEAM
   ============================================================ */
function ringkasTeam(nama, isi) {
  dash.draw(nama, (el) => {
    const g = ready(el, ['team_ringkas']); if (!g) return;
    const r = g[0][0]; if (!r) { el.replaceChildren('—'); return; }
    const w = { 'data-row': 0 };
    const f = (field, teks) => h('span', Object.assign({ 'data-source': 'team_ringkas', 'data-field': field }, w), teks);
    el.replaceChildren(...isi(r, f));
  });
}
ringkasTeam('team-n', (r, f) => [f('n', String(r.n))]);
ringkasTeam('team-capai', (r, f) => [f('capai', String(r.capai)), ' dari ', String(r.n)]);
ringkasTeam('team-atas', (r, f) => [f('atas_pace', String(r.atas_pace)), ' dari ', String(r.n)]);
ringkasTeam('team-acv', (r, f) => [f('pct', pct(r.pct)), h('small', null, f('acv', rp(r.acv)), ' dari ', f('target', rp(r.target)))]);

dash.draw('team-bar', (el) => {
  const g = ready(el, ['team_capai']); if (!g) return;
  const rows = g[0].filter((r) => ada(r.pct)).slice().sort((a, c) => c.pct - a.pct);
  if (!rows.length) { el.replaceChildren('Belum ada data.'); return; }
  const pace = rows[0].smtd;
  hbar(el, rows.map((r) => ({ id: r.nik, label: judul(r.nama), v: r.pct, k: kelasPace(r.pct, pace), r })), {
    xmax: Math.max(1.05, d3.max(rows, (r) => r.pct) * 1.1),
    refs: [{ v: pace, cls: 'jk-pace', label: 'Pace ' + pct(pace, 0) }, { v: 1, cls: 'jk-ref', label: '100%' }],
    satuan: '% dari target',
    aria: 'Persen pencapaian target per sales dibanding pace hari berjalan',
    tip: (d) => [judul(d.r.nama) + ' (' + d.r.nik + ')', 'Capaian: ' + pct(d.r.pct), 'ACV: ' + rp(d.r.acv) + ' dari ' + rp(d.r.target), 'Vs pace: ' + poin(d.r.vs_pace)]
  });
});

dash.draw('team-trend', (el) => {
  const g = ready(el, ['kpi_bulanan']); if (!g) return;
  const rows = g[0];
  const m = { t: 30, r: 6, b: 24, l: 40 };
  const { svg, iw, ih, g: pl } = dasar(el, 236, m);
  svg.attr('aria-label', 'Persen karyawan SMT yang mencapai target, per bulan');
  satuan(pl, m, '% karyawan capai target');
  const x = d3.scaleBand(rows.map((r) => r.bulan_no), [0, iw]).padding(0.28);
  const y = d3.scaleLinear([0, 1.1], [ih, 0]);
  sumbuY(pl, y, iw, (d) => pct(d, 0), 4);
  pl.append('line').attr('class', 'jk-ref').attr('x1', 0).attr('x2', iw).attr('y1', y(1)).attr('y2', y(1));
  sumbuX(pl, x, ih, 0);
  const isi = rows.filter((r) => ada(r.tim_pct));
  pl.append('g').selectAll('rect').data(isi).join('rect')
    .attr('class', (r) => 'jk-f-' + kelasPct(r.tim_pct)).attr('x', (r) => x(r.bulan_no)).attr('width', x.bandwidth())
    .attr('y', (r) => y(Math.min(r.tim_pct, 1))).attr('height', (r) => ih - y(Math.min(r.tim_pct, 1)));
  pl.append('g').selectAll('text').data(isi).join('text').attr('class', 'jk-val').attr('text-anchor', 'middle')
    .attr('x', (r) => x(r.bulan_no) + x.bandwidth() / 2).attr('y', (r) => y(Math.min(r.tim_pct, 1)) - 5)
    .text((r) => (x.bandwidth() >= 34 ? `${r.smt_capai}/${r.smt_total}` : String(r.smt_capai)));
  const tip = pasangTip(el, svg, pl, x, ih, rows, 0,
    (r) => [`${BLN_P[r.bulan_no - 1]} ${TAHUN}`, ada(r.tim_pct) ? `${r.smt_capai} dari ${r.smt_total} karyawan capai target (${pct(r.tim_pct)})` : 'Belum ada data'],
    () => false);
  const tb = tabelAngka('trend', [
    { t: 'Bulan', f: (r) => BLN_P[r.bulan_no - 1] },
    { t: 'Capai target', n: 1, f: (r) => idn(r.smt_capai) },
    { t: 'Total SMT', n: 1, f: (r) => idn(r.smt_total) },
    { t: 'Persen', n: 1, f: (r) => pct(r.tim_pct) }
  ], isi);
  el.replaceChildren(svg.node(), tip.el, tb);
});

dash.draw('team-body', (tb) => {
  const g = ready(tb, ['team_capai']); if (!g) return;
  const rows = g[0].slice().sort((a, c) => (c.pct || 0) - (a.pct || 0));
  const pace = rows.length ? rows[0].smtd : 0;
  tb.replaceChildren(...rows.map((r) => h('tr', { 'data-key': r.nik },
    h('td', null, judul(r.nama)), h('td', null, r.nik),
    h('td', { class: 'n' }, rp(r.target)), h('td', { class: 'n' }, rp(r.acv)),
    h('td', { class: 'n jk-st jk-' + kelasPace(r.pct, pace) }, pct(r.pct)),
    h('td', { class: 'n' }, poin(r.vs_pace)),
    h('td', { class: 'n' }, ada(r.fp) ? idn(r.fp) : '—'), h('td', { class: 'n' }, ada(r.comser) ? rp(r.comser) : '—'),
    h('td', { class: 'n' }, ada(r.point_weekly) ? idn(r.point_weekly) : '—'))));
});

dash.draw('team-master', (el) => {
  const g = ready(el, ['team_capai']); if (!g) return;
  const mst = dash.data('master_smt');
  if (mst.status !== 'ok') {
    el.classList.remove('dash-skeleton');
    el.replaceChildren(mst.status === 'loading' ? '—' : 'Daftar master SMT belum termuat.');
    return;
  }
  const nikData = new Set(g[0].map((r) => r.nik));
  const nikMaster = new Set(mst.data.map((r) => r.NIK));
  const tanpaData = mst.data.filter((r) => !nikData.has(r.NIK)).map((r) => `${judul(r.NAMA)} (${r.NIK})`);
  const tanpaMaster = g[0].filter((r) => !nikMaster.has(r.nik)).map((r) => `${judul(r.nama)} (${r.nik})`);
  const namaBeda = [];
  g[0].forEach((r) => {
    const m = mst.data.find((x) => x.NIK === r.nik);
    if (m && String(m.NAMA).trim().toLowerCase() !== String(r.nama).trim().toLowerCase()) namaBeda.push(`${judul(r.nama)} di data, ${judul(m.NAMA)} di roster (${r.nik})`);
  });
  el.replaceChildren(
    'Dicocokkan dengan salinan tab SMT dari Google Sheet "Project Claude" (per 7 Desember 2026). ',
    tanpaData.length ? 'Ada di roster tapi belum punya data capaian: ' + tanpaData.join(', ') + '. ' : 'Semua orang di roster punya data capaian. ',
    tanpaMaster.length ? 'Ada datanya tapi tidak ada di roster: ' + tanpaMaster.join(', ') + '. ' : '',
    namaBeda.length ? 'Ejaan nama berbeda: ' + namaBeda.join('; ') + '.' : ''
  );
});

/* dipakai input.js */
window.JK = { h, put, idn, ada, rp, pct, tgl, BLN, BLN_P, TAHUN, ready, bulanAktif, judul };

})();
