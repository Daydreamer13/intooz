/* app.js: lựa chọn của khách, tin nhắn đặt hàng, đổi ngôn ngữ */
(function () {
  'use strict';
  const $ = (i) => document.getElementById(i), SHOP = window.CUA_HANG;

  const MAU = [
    { id: 'hong', hex: '#F2789F', vi: 'Hồng', en: 'Pink', phu: ['#C9155B', '#FFD23F', '#FFF1B8'], chi: 'trang', bong: '#FFF3DD' },
    { id: 'vang', hex: '#FFC21A', vi: 'Vàng nghệ', en: 'Yellow', phu: ['#E3263D', '#FFF3DD', '#F2789F'], chi: 'do', bong: '#F2789F', sang: 1 },
    { id: 'xanhbien', hex: '#1E56B8', vi: 'Xanh biển', en: 'Ocean blue', phu: ['#FF7B4D', '#FFE27A', '#8ED8E8'], chi: 'trang', bong: '#8ED8E8' },
    { id: 'xanhtroi', hex: '#4FB4E6', vi: 'Xanh trời', en: 'Sky blue', phu: ['#FFFDF6', '#FFC21A', '#F79AC0'], chi: 'trang', bong: '#FFFDF6' },
    { id: 'tim', hex: '#7A5CC8', vi: 'Tím', en: 'Purple', phu: ['#FFFDF6', '#FFC21A', '#F79AC0'], chi: 'vang', bong: '#E9C9F5' },
    { id: 'kem', hex: '#F6E8C8', vi: 'Kem', en: 'Cream', phu: ['#F2698B', '#FFC21A', '#8ED8E8'], chi: 'do', bong: '#F79AC0', sang: 1 }
  ];
  const CHI = [
    { id: 'do', hex: '#C9155B', vi: 'Đỏ hồng', en: 'Raspberry' },
    { id: 'trang', hex: '#FFFDF6', vi: 'Trắng', en: 'White', sang: 1 },
    { id: 'vang', hex: '#FFD23F', vi: 'Vàng', en: 'Yellow', sang: 1 },
    { id: 'xanhla', hex: '#2F8F46', vi: 'Xanh lá', en: 'Green' },
    { id: 'xanh', hex: '#1E56B8', vi: 'Xanh biển', en: 'Blue' }
  ];
  const CHUDE = [{ id: 'vuon', vi: 'Vườn hoa', en: 'Garden' }, { id: 'bien', vi: 'Đại dương', en: 'Ocean' }, { id: 'troi', vi: 'Bầu trời', en: 'Sky' }, { id: 'sinhnhat', vi: 'Sinh nhật', en: 'Birthday' }];
  const DANG = [{ id: 'nhon', vi: 'Chóp nhọn', en: 'Pointed' }, { id: 'may', vi: 'Chóp tròn', en: 'Rounded' }];
  const CHOP = [{ id: 'pompom', vi: 'Pompom', en: 'Pompoms' }, { id: 'cuom', vi: 'Hạt cườm', en: 'Beads' }, { id: 'tron', vi: 'Để trơn', en: 'Plain' }];
  const MON = { huyHieu: { vi: 'Huy hiệu tên', en: 'Name badge' }, duaPhep: { vi: 'Đũa phép', en: 'Star wand' }, charm: { vi: 'Charm cờ', en: 'Pennant charm' }, keoNhung: { vi: 'Kẹo nhung', en: 'Velvet candy' } };

  const KHOA = 'intooz-mau-1';
  const st = { ten: 'An', tuoi: 4, mau: 'hong', chude: 'vuon', dang: 'nhon', chi: 'trang', chop: 'pompom', mon: [], ngay: '', ghichu: '', nn: 'vi', chiTay: false };
  const OK = { mau: MAU, chude: CHUDE, dang: DANG, chi: CHI, chop: CHOP };
  function nap(d) {
    if (!d || typeof d !== 'object') return;
    for (const k in OK) if (OK[k].some((o) => o.id === d[k])) st[k] = d[k];
    if (typeof d.ten === 'string') st.ten = d.ten.slice(0, 12);
    if (d.tuoi >= 1 && d.tuoi <= 12) st.tuoi = +d.tuoi;
    if (Array.isArray(d.mon)) st.mon = d.mon.filter((m) => MON[m]);
    if (/^\d{4}-\d\d-\d\d$/.test(d.ngay || '')) st.ngay = d.ngay;
    if (typeof d.ghichu === 'string') st.ghichu = d.ghichu.slice(0, 160);
    if (d.nn === 'en') st.nn = 'en'; st.chiTay = !!d.chiTay;
  }
  try { nap(JSON.parse(localStorage.getItem(KHOA))); } catch (e) { /* không có bộ nhớ thì thôi */ }
  nap(window.claude && window.claude.hot && window.claude.hot.data);
  const luu = () => { try { localStorage.setItem(KHOA, JSON.stringify(st)); } catch (e) { /* bỏ qua */ } if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => st); };

  const en = () => st.nn === 'en', L = (o) => (en() ? o.en : o.vi), tim = (a, id) => a.find((o) => o.id === id);
  // Giá điền số (450000) thì tự thành 450.000đ; điền chữ ('từ 450.000đ') thì giữ nguyên
  const GIA = (g) => (typeof g === 'number' && g > 0 ? String(Math.round(g)).replace(/\B(?=(\d{3})+$)/g, '.') + 'đ' : g || (en() ? 'Price on reply' : 'Báo giá khi chốt mẫu'));

  /* ---------- Vẽ các ô chọn ---------- */
  function oChon(box, name, list, swatch) {
    const b = $(box); b.textContent = '';
    for (const o of list) {
      const l = document.createElement('label'), i = document.createElement('input'), s = document.createElement(swatch ? 'i' : 'span');
      i.type = 'radio'; i.name = name; i.value = o.id; i.id = name + '-' + o.id; i.checked = st[name] === o.id;
      if (swatch) { i.setAttribute('aria-label', L(o)); l.title = L(o); s.style.setProperty('--c', o.hex); if (o.sang) l.className = 'sang'; } else s.textContent = L(o);
      l.append(i, s); b.append(l);
    }
  }
  function veOChon() { oChon('o-mau', 'mau', MAU, true); oChon('o-chi', 'chi', CHI, true); oChon('o-chude', 'chude', CHUDE); oChon('o-dang', 'dang', DANG); oChon('o-chop', 'chop', CHOP); }

  /* ---------- Cảnh 3D ---------- */
  let stage = null, shelf = null;
  function chiTiet() { const m = tim(MAU, st.mau); return { ten: st.ten.trim(), tuoi: st.tuoi, mau: m.hex, phu: m.phu, bong: m.bong, chude: st.chude, dang: st.dang, chop: st.chop, chi: tim(CHI, st.chi).hex }; }
  function chup() { if (stage) stage.photo($('anhmau'), '#DE2239'); }
  function veHuyHieu() { if (shelf) shelf.put('huyhieu', $('p-huyhieu'), { ten: st.ten.trim() }); }
  function veVuongMien(how) {
    $('dp-ten').textContent = st.ten.trim(); $('dp-ten').setAttribute('fill', tim(CHI, st.chi).hex); $('dp-than').setAttribute('fill', tim(MAU, st.mau).hex);
    if (stage) stage.set(chiTiet(), how);
    clearTimeout(veVuongMien.h); veVuongMien.h = setTimeout(chup, how === 'spin' ? 1150 : 60);
  }

  /* ---------- Chữ phụ thuộc lựa chọn ---------- */
  function tinNhan() {
    const be = st.tuoi < 3, ten = st.ten.trim(), E = en(), o = [];
    o.push(E ? 'Hi INTO OZ, I would like to order a crown:' : 'Chào INTO OZ, mình muốn đặt vương miện:');
    o.push((E ? 'Name: ' : 'Tên thêu: ') + (ten || (E ? '(no name)' : '(không thêu tên)')) + (E ? ', age ' + st.tuoi : ', bé ' + st.tuoi + ' tuổi'));
    o.push((E ? 'Felt: ' : 'Nỉ: ') + L(tim(MAU, st.mau)) + (E ? ', thread: ' : ', chỉ: ') + L(tim(CHI, st.chi)));
    o.push((E ? 'Theme: ' : 'Chủ đề: ') + L(tim(CHUDE, st.chude)) + ', ' + L(tim(DANG, st.dang)).toLowerCase() + ', ' + (be ? (E ? 'embroidery only (under 3)' : 'chỉ thêu, không đính hạt (dưới 3 tuổi)') : L(tim(CHOP, st.chop)).toLowerCase()));
    if (st.mon.length) o.push((E ? 'Also: ' : 'Thêm: ') + st.mon.map((m) => L(MON[m])).join(', '));
    if (st.ngay) o.push((E ? 'Needed by: ' : 'Cần trước: ') + st.ngay.split('-').reverse().join('/'));
    if (st.ghichu.trim()) o.push((E ? 'Note: ' : 'Dặn thêm: ') + st.ghichu.trim());
    return o.join('\n');
  }
  function chu() {
    $('tin').value = tinNhan(); $('antoan').hidden = st.tuoi >= 3;
    const ten = st.ten.trim();
    $('tomtat').textContent = [en() ? (ten ? ten + "'s crown" : 'A crown with no name') : ten ? 'Vương miện của ' + ten : 'Vương miện không thêu tên', (en() ? '' : 'nỉ ') + L(tim(MAU, st.mau)).toLowerCase() + (en() ? ' felt' : ''), (en() ? '' : 'chủ đề ') + L(tim(CHUDE, st.chude)).toLowerCase() + (en() ? ' theme' : '')].join(', ');
    $('gia-vm').textContent = GIA(SHOP.gia.vuongMien);
    document.querySelectorAll('[data-gia]').forEach((e) => (e.textContent = GIA(SHOP.gia[e.dataset.gia])));
    document.querySelectorAll('.them-don').forEach((b) => { const on = st.mon.includes(b.dataset.mon); b.setAttribute('aria-pressed', on); b.textContent = on ? (en() ? 'Added' : 'Đã thêm vào đơn') : en() ? 'Add to order' : 'Thêm vào đơn'; });
    luu();
  }
  function dich() {
    document.documentElement.lang = st.nn;
    document.querySelectorAll('[data-en]').forEach((e) => { if (e.dataset.vi === undefined) e.dataset.vi = e.textContent; e.textContent = en() ? e.dataset.en : e.dataset.vi; });
    document.querySelectorAll('[data-en-ph]').forEach((e) => { if (!e.dataset.viPh) e.dataset.viPh = e.placeholder; e.placeholder = en() ? e.dataset.enPh : e.dataset.viPh; });
    $('ngonngu').textContent = en() ? 'VI' : 'EN'; $('ngonngu').setAttribute('aria-label', en() ? 'Chuyển sang tiếng Việt' : 'Switch to English');
    $('bao').textContent = ''; veOChon(); chu();
  }

  /* ---------- Sự kiện ---------- */
  const sTuoi = $('tuoi'); for (let i = 1; i <= 12; i++) sTuoi.add(new Option(i, i));
  const dien = () => { $('ten').value = st.ten; sTuoi.value = st.tuoi; $('ngay').value = st.ngay; $('ghichu').value = st.ghichu; };
  dien();
  { const d = new Date(); $('ngay').min = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); }
  let hen = 0;
  $('ten').addEventListener('input', (e) => { st.ten = e.target.value.normalize('NFC').replace(/\s+/g, ' '); chu(); clearTimeout(hen); hen = setTimeout(() => { veVuongMien('sew'); veHuyHieu(); }, 420); });
  sTuoi.addEventListener('change', () => { const cu = st.tuoi; st.tuoi = +sTuoi.value; chu(); if (st.chude === 'sinhnhat' || cu < 3 !== st.tuoi < 3) veVuongMien('spin'); });
  $('banmay').addEventListener('change', (e) => {
    const n = e.target.name; if (!OK[n]) return; st[n] = e.target.value;
    if (n === 'chi') st.chiTay = true;
    if (n === 'mau' && (!st.chiTay || st.chi === st.mau)) { st.chi = tim(MAU, st.mau).chi; const r = $('chi-' + st.chi); if (r) r.checked = true; }
    chu(); veVuongMien(n === 'chi' ? 'sew' : 'spin');
  });
  $('banmay').addEventListener('submit', (e) => { e.preventDefault(); $('ten').blur(); });
  $('ngay').addEventListener('input', (e) => { st.ngay = e.target.value; chu(); });
  $('ghichu').addEventListener('input', (e) => { st.ghichu = e.target.value; chu(); });
  document.querySelectorAll('.them-don').forEach((b) => b.addEventListener('click', () => { const m = b.dataset.mon; st.mon = st.mon.includes(m) ? st.mon.filter((x) => x !== m) : st.mon.concat(m); chu(); }));
  $('ngonngu').addEventListener('click', () => { st.nn = en() ? 'vi' : 'en'; dich(); });
  $('vuongmien').addEventListener('keydown', (e) => { if (!stage) return; if (e.key === 'ArrowLeft') { stage.turn(-0.6); e.preventDefault(); } if (e.key === 'ArrowRight') { stage.turn(0.6); e.preventDefault(); } });
  $('vuongmien').addEventListener('pointerdown', () => $('meo').classList.add('an'), { once: true });

  const zalo = 'https://zalo.me/' + SHOP.zalo, ig = 'https://www.instagram.com/' + SHOP.instagram + '/';
  $('nut-zalo').href = $('f-zalo').href = zalo; $('nut-ig').href = 'https://ig.me/m/' + SHOP.instagram;
  document.querySelectorAll('[data-ig]').forEach((a) => (a.href = ig));
  $('f-zalo').textContent = 'Zalo ' + SHOP.dienThoai; $('f-ig').textContent = '@' + SHOP.instagram;
  for (const id of ['nut-zalo', 'nut-ig']) $(id).addEventListener('click', () => {
    const t = $('tin'), xong = () => ($('bao').textContent = en() ? 'Copied. Paste it into the chat.' : 'Đã chép. Dán vào khung chat là gửi được.'), hong = () => { t.focus(); t.select(); $('bao').textContent = en() ? 'Could not copy. The message is selected, copy it by hand.' : 'Chưa chép được. Tin nhắn đang được bôi đen, ba mẹ chép tay giúp nhé.'; };
    // Chép kiểu cũ trước: chạy ngay trong cú bấm, được cả trong trình duyệt của app Instagram và Zalo
    const tam = document.createElement('textarea'); let duoc = false;
    tam.value = t.value; tam.readOnly = true; tam.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
    document.body.appendChild(tam); tam.focus({ preventScroll: true }); tam.setSelectionRange(0, tam.value.length);
    try { duoc = document.execCommand('copy'); } catch (e) { duoc = false; }
    tam.remove();
    if (duoc) return xong();
    try { navigator.clipboard.writeText(t.value).then(xong, hong); } catch (e) { hong(); }
  });

  /* ---------- Khởi động ---------- */
  dich();
  const hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready((d) => { if (!d || !d.ten && !d.mau) return; nap(d); dien(); dich(); if (stage) { veVuongMien(); veHuyHieu(); } });
  const phong = Promise.all([document.fonts.load('170px "Playwrite VN"', 'AnNguyệt'), document.fonts.load('800 88px "Sansita Swashed"', 'ANẤĐỊ4')]);
  Promise.race([phong, new Promise((r) => setTimeout(r, 3500))]).catch(() => {}).then(() => {
    try {
      if (!window.Felt || !window.Felt.ok) throw new Error('no three');
      stage = window.Felt.stage($('vuongmien'), { onSewn: chup });
      shelf = window.Felt.shelf(); window.Felt.dang = stage;
    } catch (e) { console.error(e); stage = shelf = null; document.documentElement.classList.add('khong-3d'); return; }
    veVuongMien('sew');
    let k = ['huyhieu', 'duaphep', 'charm', 'keonhung'];
    const tiep = () => { const id = k.shift(); if (!id) return; shelf.put(id, $('p-' + id), { ten: st.ten.trim() }); setTimeout(tiep, 60); };
    setTimeout(tiep, 120);
  });
})();
