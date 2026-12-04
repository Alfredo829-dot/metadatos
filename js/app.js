'use strict';
const S = { entries: [], cmp: new Set() };
const KIND_ICON = { image: '🖼️', video: '🎞️', audio: '🎵', pdf: '📄', zip: '🗜️', text: '📝', eml: '✉️', ole: '📑', exe: '⚙️', archive: '🗜️', unknown: '❓' };

/* ---------- pestañas ---------- */
function showTab(t) {
  $$('.tab').forEach(x => x.classList.toggle('on', x.id === 'tab-' + t));
  $$('.bar button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  scrollTo({ top: 0 }); if (t === 'dev' && !DEVS.loaded) { DEVS.loaded = true; readDevice(false); } if (location.hash !== '#' + t) history.replaceState(null, '', '#' + t);
}
$$('.bar button').forEach(b => b.onclick = () => showTab(b.dataset.tab));
const updNet = () => { $('#net').classList.toggle('off', !navigator.onLine); $('#net').title = navigator.onLine ? 'En línea' : 'Sin internet (los mapas y búsquedas en línea no funcionan)'; };
addEventListener('online', updNet); addEventListener('offline', updNet); updNet();

/* ---------- render de grupos / filas ---------- */
function renderGroups(groups, openN = 3) {
  const wrap = h('div');
  groups.forEach((g, i) => {
    const d = h('details', { class: 'grp', 'data-title': g.title.toLowerCase() }); if (i < openN) d.open = true;
    d.append(h('summary', null, g.icon + ' ' + g.title, ' ', h('span', { class: 'n' }, `(${g.rows.length})`)));
    if (g.pre) { d.append(h('pre', { class: 'hex' }, g.rows[0][1])); }
    else for (const [k, v] of g.rows) {
      const val = String(v ?? ''); const shown = val.length > 3000 ? val.slice(0, 3000) + '… (recortado en pantalla; el export lleva todo)' : val;
      const r = h('button', { class: 'row', type: 'button', title: 'Toca para copiar el valor', onclick: () => copyText(val), 'data-q': (k + ' ' + val).toLowerCase() }, h('span', { class: 'k' }, k), h('span', { class: 'v' }, shown));
      d.append(r);
    }
    wrap.append(d);
  });
  return wrap;
}
function riskBox(E) {
  const lv = E.level || 'bajo'; const box = h('div', { class: 'risk ' + lv });
  box.append(h('b', null, lv === 'alto' ? '🔴 Riesgo de privacidad ALTO' : lv === 'medio' ? '🟠 Riesgo de privacidad MEDIO' : '🟢 Riesgo de privacidad BAJO'));
  const ul = h('ul'); E.risks.forEach(r => ul.append(h('li', null, r.icon + ' ' + r.txt))); box.append(ul); return box;
}

/* ---------- mapa ---------- */
let leafletReady = null;
async function mapFor(container, gps) {
  if (!leafletReady) leafletReady = (async () => { loadCss('vendor/leaflet/leaflet.css'); await loadScript('vendor/leaflet/leaflet.js'); L.Icon.Default.imagePath = 'vendor/leaflet/images/'; })();
  try {
    await leafletReady; const m = L.map(container, { attributionControl: true, zoomControl: true }).setView([gps.lat, gps.lon], 15);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m);
    L.marker([gps.lat, gps.lon]).addTo(m); setTimeout(() => m.invalidateSize(), 300); return m;
  } catch (e) { container.textContent = 'No se pudo cargar el mapa (¿sin internet?). Coordenadas: ' + gps.lat + ', ' + gps.lon; }
}
function gpsBlock(E) {
  const g = E.gps; const box = h('div', { class: 'gpsbox' }); const mp = h('div', { class: 'map' });
  const gm = `https://www.google.com/maps?q=${g.lat},${g.lon}`, osm = `https://www.openstreetmap.org/?mlat=${g.lat}&mlon=${g.lon}#map=16/${g.lat}/${g.lon}`;
  const addr = h('div', { class: 'addr', hidden: true });
  box.append(h('b', null, `📍 ${g.lat.toFixed(6)}, ${g.lon.toFixed(6)}`), mp,
    h('div', { class: 'btnrow tight' },
      h('a', { class: 'btn sm', href: gm, target: '_blank', rel: 'noopener' }, '🗺️ Google Maps'), h('a', { class: 'btn sm', href: osm, target: '_blank', rel: 'noopener' }, '🌍 OpenStreetMap'),
      h('button', { class: 'btn sm', onclick: () => copyText(`${g.lat}, ${g.lon}`) }, 'Copiar coords'),
      h('button', { class: 'btn sm', onclick: async ev => { const b = ev.target; b.disabled = true; addr.hidden = false; addr.textContent = 'Consultando Nominatim (OpenStreetMap)…'; try { const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=es&lat=${g.lat}&lon=${g.lon}`); const j = await r.json(); addr.textContent = '🏠 ' + (j.display_name || 'Sin dirección para ese punto'); E.address = j.display_name; } catch (e) { addr.textContent = 'No se pudo obtener la dirección (sin internet o servicio ocupado).'; } setTimeout(() => b.disabled = false, 1500); } }, '🏠 Dirección (opcional)')),
    addr, h('p', { class: 'hint' }, 'El mapa y la dirección piden datos a OpenStreetMap; la dirección solo se consulta si tocas el botón (se le mandan las coordenadas).'));
  mapFor(mp, g); return box;
}

/* ---------- tarjeta de archivo ---------- */
function renderEntry(E, compact) {
  const card = h('article', { class: 'card' + (compact ? ' compact' : ''), id: 'c-' + E.id });
  const th = h('div', { class: 'thumb' }, KIND_ICON[E.sniff.kind] || '📁');
  const pv = E.sniff.kind === 'image' && !/HEIC|TIFF|RAW|CR2|CR3|RAF|ORF|RW2/.test(E.sniff.label) ? E.file : (E.frame || E.cover || E.thumb);
  if (pv) { const im = h('img', { class: 'thumb', alt: '' }); im.src = URL.createObjectURL(pv); im.onerror = () => { if (E.thumb && im.dataset.t !== '1') { im.dataset.t = '1'; im.src = URL.createObjectURL(E.thumb); } else im.replaceWith(h('div', { class: 'thumb' }, KIND_ICON[E.sniff.kind])); }; th.replaceWith(im); card.append(h('div', { class: 'chead' }, im, headMeta(E))); } else card.append(h('div', { class: 'chead' }, th, headMeta(E)));
  const body = h('div', { class: 'cbody' }); card.append(body);
  body.append(riskBox(E));
  if (E.notes.length) body.append(h('div', { class: 'note' }, 'ℹ️ ' + E.notes.join(' · ')));
  if (E.gps) body.append(gpsBlock(E));
  if (E.cover) { const im = h('img', { class: 'cover', alt: 'Portada', style: 'max-height:200px' }); im.src = URL.createObjectURL(E.cover); body.append(im); }
  if (E.thumb && E.sniff.kind === 'image') { const im = h('img', { class: 'cover', alt: 'Miniatura incrustada', style: 'max-height:140px' }); im.src = URL.createObjectURL(E.thumb); body.append(h('details', { class: 'grp' }, h('summary', null, '🖼️ Miniatura incrustada en el archivo'), h('div', { style: 'padding:10px' }, im, h('div', { class: 'btnrow tight' }, h('button', { class: 'btn sm', onclick: () => downloadBlob(E.thumb, E.name + '_miniatura.jpg') }, '⬇️ Descargar miniatura'))))); }
  body.append(renderGroups(E.groups, compact ? 1 : 3));
  if (!compact) { body.append(stripBox(E)); body.append(h('div', { class: 'btnrow tight' },
    h('label', { class: 'opt' }, h('input', { type: 'checkbox', onchange: ev => { ev.target.checked ? S.cmp.add(E.id) : S.cmp.delete(E.id); updCmp(); } }), 'Comparar'),
    h('button', { class: 'btn sm', onclick: () => exportEntries([E], 'json') }, 'JSON'), h('button', { class: 'btn sm', onclick: () => exportEntries([E], 'csv') }, 'CSV'), h('button', { class: 'btn sm', onclick: () => exportEntries([E], 'txt') }, 'TXT'), h('button', { class: 'btn sm', onclick: () => copyText(reportTxt([E])) }, '📋 Copiar reporte'))); }
  return card;
}
function headMeta(E) {
  const m = h('div', { class: 'cmeta' }, h('b', null, E.name), h('small', null, `${fmtBytes(E.size)} · ${E.sniff.label}${E.dims ? ' · ' + E.dims[0] + '×' + E.dims[1] : ''}`));
  m.append(h('div', null, h('span', { class: 'badge b-' + (E.level === 'alto' ? 'alto' : E.level === 'medio' ? 'medio' : 'ok') }, 'Riesgo ' + E.level), E.gps ? h('span', { class: 'badge b-alto' }, '📍 GPS') : null, E.mismatch ? h('span', { class: 'badge b-alto' }, '⚠ extensión falsa') : null));
  return m;
}

/* ---------- limpieza ---------- */
function stripBox(E) {
  const opts = ST.available(E); const d = h('details', { class: 'grp' }); d.append(h('summary', null, '🧹 Limpiar / borrar metadatos'));
  const box = h('div', { class: 'strip' }); d.append(box);
  if (!opts.length) { box.append(h('p', { class: 'hint' }, 'Para este tipo de archivo (' + E.sniff.label + ') todavía no hay limpieza en esta versión. Disponible: JPEG/PNG/WebP (sin pérdida), cualquier imagen decodificable (re-exportar), MP3, MP4/MOV (solo GPS), docx/xlsx/pptx/odt.')); return d; }
  let sel = (opts.find(o => o.rec) || opts[0]).id;
  box.append(h('div', null, ...opts.map(o => h('label', { class: 'opt' }, h('input', { type: 'radio', name: 'm-' + E.id, checked: o.id === sel, onchange: () => sel = o.id }), o.label + (o.rec ? ' (recomendado)' : '')))));
  const ko = h('input', { type: 'checkbox', checked: true }), ki = h('input', { type: 'checkbox' });
  if (E.sniff.label === 'JPEG') box.append(h('label', { class: 'opt' }, ko, 'Conservar solo la orientación (evita que salga girada)'), h('label', { class: 'opt' }, ki, 'Conservar perfil de color ICC'));
  const out = h('div'); const btn = h('button', { class: 'btn pri wide', onclick: async () => {
    btn.disabled = true; out.innerHTML = ''; out.append(h('div', { class: 'res' }, h('span', { class: 'spin' }), 'Limpiando…'));
    try {
      const r = await ST.run(sel, E, { keepOrientation: ko.checked, keepIcc: ki.checked }); const f = new File([r.blob], r.name, { type: r.blob.type });
      const E2 = await MD.analyze(f); E.cleaned = { file: f, E2, note: r.note };
      const left = E2.groups.filter(g => ['ifd0', 'exif', 'gps', 'xmp', 'iptc', 'core', 'app', 'tags', 'pdfinfo'].includes(g.id)).reduce((a, g) => a + g.rows.length, 0);
      out.innerHTML = ''; out.append(h('div', { class: 'res' }, h('b', null, '✅ Listo: ' + r.name), h('br'), r.note, h('br'), `Tamaño: ${fmtBytes(E.size)} → ${fmtBytes(f.size)}.`, h('br'), `Verificación (re-analizado): GPS ${E2.gps ? '❌ TODAVÍA hay GPS' : '✓ ya no hay'} · campos de metadatos que quedan: ${left}.`), h('div', { class: 'btnrow' }, h('button', { class: 'btn pri', onclick: () => downloadBlob(f, r.name) }, '⬇️ Descargar archivo limpio'), h('button', { class: 'btn', onclick: () => addFiles([f]) }, '🔎 Ver el limpio')));
      downloadBlob(f, r.name);
    } catch (e) { out.innerHTML = ''; out.append(h('div', { class: 'res err' }, '❌ ' + (e.message || e))); }
    btn.disabled = false; } }, '🧹 Limpiar y descargar');
  box.append(btn, out, h('p', { class: 'hint' }, 'El original no se modifica: se crea una copia nueva «_limpio».')); return d;
}

/* ---------- exportar ---------- */
function entryObj(E) { const g = {}; E.groups.forEach(x => { g[x.title] = x.pre ? undefined : Object.fromEntries(x.rows.map(r => [r[0], r[1]])); }); return { archivo: E.name, bytes: E.size, tipo_real: E.sniff.label, riesgo: E.level, gps: E.gps || null, direccion: E.address || null, privacidad: E.risks.map(r => r.txt), campos: g }; }
function reportTxt(list) { return list.map(E => `=== ${E.name} (${fmtBytes(E.size)}, ${E.sniff.label}) ===\nRIESGO: ${E.level.toUpperCase()}\n${E.risks.map(r => '- ' + r.txt).join('\n')}\n${E.gps ? `GPS: ${E.gps.lat}, ${E.gps.lon}  https://www.google.com/maps?q=${E.gps.lat},${E.gps.lon}\n` : ''}\n` + E.groups.filter(g => !g.pre).map(g => `[${g.title}]\n` + g.rows.map(r => `  ${r[0]}: ${r[1]}`).join('\n')).join('\n\n')).join('\n\n\n'); }
function exportEntries(list, fmt) {
  const base = list.length === 1 ? list[0].name.replace(/\.[^.]+$/, '') : 'metadatos'; 
  if (fmt === 'json') downloadBlob(new Blob([JSON.stringify(list.map(entryObj), null, 2)], { type: 'application/json' }), base + '.json');
  else if (fmt === 'csv') { const rows = [['archivo', 'grupo', 'campo', 'valor']]; list.forEach(E => E.groups.forEach(g => { if (!g.pre) g.rows.forEach(r => rows.push([E.name, g.title, r[0], r[1]])); })); downloadBlob(new Blob(['\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\n')], { type: 'text/csv' }), base + '.csv'); }
  else downloadBlob(new Blob([reportTxt(list)], { type: 'text/plain' }), base + '.txt');
}
$$('[data-exp]').forEach(b => b.onclick = () => S.entries.length && exportEntries(S.entries, b.dataset.exp));

/* ---------- comparar ---------- */
function updCmp() { const n = S.cmp.size; const b = $('#cmpbtn'); b.hidden = n < 2; b.textContent = `⚖️ Comparar (${n})`; }
function openSheet(title, node) { $('#sheettitle').textContent = title; $('#sheetbody').replaceChildren(node); $('#sheet').hidden = false; }
$('#sheetclose').onclick = () => $('#sheet').hidden = true;
$('#cmpbtn').onclick = () => {
  const [a, b] = [...S.cmp].slice(0, 2).map(id => S.entries.find(e => e.id === id)); const ma = {}, mb = {};
  const fill = (E, m) => E.groups.forEach(g => { if (!g.pre) g.rows.forEach(r => m[g.title + ' › ' + r[0]] = r[1]); }); fill(a, ma); fill(b, mb);
  const keys = [...new Set([...Object.keys(ma), ...Object.keys(mb)])]; let only = false; const wrap = h('div');
  const list = h('div'); const tog = h('label', { class: 'opt' }, h('input', { type: 'checkbox', onchange: e => { only = e.target.checked; draw(); } }), 'Mostrar solo diferencias');
  const draw = () => { list.innerHTML = ''; let n = 0; for (const k of keys) { const x = ma[k], y = mb[k], diff = x !== y; if (only && !diff) continue; n++; list.append(h('div', { class: 'cmp' }, h('div', { class: 'k' }, k), h('div', { class: 'pair' + (diff ? ' diff' : '') }, h('div', null, x ?? '—'), h('div', null, y ?? '—')))); } if (!n) list.append(h('p', null, 'Sin diferencias.')); };
  wrap.append(h('div', { class: 'pair cmp', style: 'display:grid;grid-template-columns:1fr 1fr;gap:6px;font-weight:700;word-break:break-all' }, h('div', null, 'A: ' + a.name), h('div', null, 'B: ' + b.name)), tog, list); draw(); openSheet('Comparar archivos', wrap);
};

/* ---------- agregar archivos ---------- */
async function addFiles(files) {
  files = [...files]; if (!files.length) return; $('#empty').hidden = true; $('#toolbar').hidden = false;
  for (const f of files) {
    const ph = h('div', { class: 'card' }, h('div', { class: 'chead' }, h('div', { class: 'thumb' }, '⏳'), h('div', { class: 'cmeta' }, h('b', null, f.name), h('small', { id: 'st-' + f.name }, h('span', { class: 'spin' }), 'Analizando… ' + fmtBytes(f.size))))); $('#results').prepend(ph);
    try {
      const E = await MD.analyze(f, step => { ph.querySelector('small').lastChild.textContent = step; });
      S.entries.unshift(E); const card = renderEntry(E); ph.replaceWith(card); window.__last = E;
      if (/\.(eml)$/i.test(f.name)) card.querySelector('.cbody').prepend(h('button', { class: 'btn wide', onclick: async () => { showTab('mail'); $('#hdrin').value = await f.text(); $('#hdrgo').click(); } }, '✉️ Analizar como correo (encabezados, SPF/DKIM, adjuntos)'));
    } catch (e) { console.error(e); ph.replaceWith(h('div', { class: 'card' }, h('div', { class: 'cbody' }, h('div', { class: 'res err' }, `❌ No pude leer «${f.name}»: ${e.message || e}`)))); }
  }
}
const pick = id => $(id).addEventListener('change', e => { addFiles(e.target.files); e.target.value = ''; });
['#file', '#cam', '#camv'].forEach(pick);
const drop = $('#drop');
['dragenter', 'dragover'].forEach(t => addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach(t => addEventListener(t, e => { e.preventDefault(); drop.classList.remove('over'); }));
addEventListener('drop', e => { if (e.dataTransfer && e.dataTransfer.files.length) { showTab('files'); addFiles(e.dataTransfer.files); } });
$('#clear').onclick = () => { S.entries = []; S.cmp.clear(); updCmp(); $('#results').innerHTML = ''; $('#toolbar').hidden = true; $('#empty').hidden = false; };
$('#expand').onclick = () => $$('#results .grp').forEach(d => d.open = true);
$('#collapse').onclick = () => $$('#results .grp').forEach(d => d.open = false);
$('#q').addEventListener('input', e => {
  const q = e.target.value.trim().toLowerCase();
  $$('#results .grp[data-title]').forEach(g => { let any = false; $$('.row', g).forEach(r => { const m = !q || r.dataset.q.includes(q); r.classList.toggle('hide', !m); any = any || m; }); g.classList.toggle('hide', !!q && !any && !g.dataset.title.includes(q)); if (q && any) g.open = true; });
});

/* ---------- por URL ---------- */
$('#urlgo').onclick = async () => {
  const u = $('#urlin').value.trim(), msg = $('#urlmsg'); if (!/^https?:\/\//i.test(u)) { msg.textContent = 'Pon una dirección que empiece con https://'; return; }
  msg.innerHTML = '<span class="spin"></span>Descargando la imagen en tu navegador…';
  try {
    const r = await fetch(u, { mode: 'cors' }); if (!r.ok) throw new Error('HTTP ' + r.status); const b = await r.blob(); if (b.size > 80 * 1024 * 1024) throw new Error('Muy grande');
    const name = decodeURIComponent((new URL(u).pathname.split('/').pop() || 'imagen')).slice(0, 80) || 'imagen'; msg.textContent = '✅ Descargada (' + fmtBytes(b.size) + '). Resultado abajo.';
    addFiles([new File([b], name, { type: b.type, lastModified: Date.parse(r.headers.get('last-modified')) || Date.now() })]);
  } catch (e) { msg.innerHTML = '❌ No se pudo leer esa URL desde el navegador. Casi seguro el sitio no permite CORS (o la imagen no es pública). <b>Solución:</b> mantén presionada la imagen > Descargar imagen, y súbela en «Archivos». Detalle técnico: ' + esc(e.message); }
};

/* =================== CORREO =================== */
const SAMPLE = `Delivered-To: yo@gmail.com
Received: by 2002:a05:6a10:1234:0:0:0:0 with SMTP id abc123csp1234567ejc;
        Thu, 3 Dec 2026 09:15:42 -0800 (PST)
Received: from mail-sor-f41.google.com (mail-sor-f41.google.com. [209.85.220.41])
        by mx.google.com with SMTPS id 41be03b00d2f7-bd7c1234567sor789012pgb.50.2026.12.03.09.15.41
        for <yo@gmail.com> (Google Transport Security);
        Thu, 03 Dec 2026 09:15:41 -0800 (PST)
Received: from srv-mailer.example-promo.top (srv-mailer.example-promo.top [185.220.101.45])
        by mail-sor-f41.google.com with ESMTP id z9sor1234;
        Thu, 03 Dec 2026 09:03:10 -0800 (PST)
Received: from [10.0.0.5] (unknown [10.0.0.5]) by srv-mailer.example-promo.top with ESMTP; Thu, 03 Dec 2026 17:03:02 +0000
ARC-Authentication-Results: i=1; mx.google.com; spf=fail
Authentication-Results: mx.google.com;
       dkim=fail header.i=@example-promo.top header.s=k1;
       spf=softfail (google.com: domain of transitioning soporte@example-promo.top does not designate 185.220.101.45 as permitted sender) smtp.mailfrom=soporte@example-promo.top;
       dmarc=fail (p=NONE sp=NONE dis=NONE) header.from=banco-seguro.mx
Return-Path: <soporte@example-promo.top>
X-Originating-IP: [185.220.101.45]
Message-ID: <20261203170302.A1B2C3@srv-mailer.example-promo.top>
From: "BBVA Seguridad" <alertas@banco-seguro.mx>
Reply-To: cobranza-urgente@gmail-verificacion.com
To: yo@gmail.com
Subject: =?UTF-8?B?VXJnZW50ZTogdHUgY3VlbnRhIHNlcsOhIHN1c3BlbmRpZGE=?=
Date: Thu, 03 Dec 2026 17:03:00 +0000
MIME-Version: 1.0
Content-Type: multipart/mixed; boundary="XXBOUNDARYXX"

--XXBOUNDARYXX
Content-Type: text/html; charset=utf-8
Content-Transfer-Encoding: 7bit

<p>Estimado cliente, verifica tu cuenta: <a href="http://185.220.101.45/login">https://www.bbva.mx/acceso</a> o <a href="https://bit.ly/3xyz">aquí</a>.</p><img src="http://t.example-promo.top/p.gif" width="1" height="1">
--XXBOUNDARYXX
Content-Type: text/plain; name="factura.pdf.exe"
Content-Disposition: attachment; filename="factura.pdf.exe"
Content-Transfer-Encoding: base64

TVqQAAMAAAAEAAAA//8AALgAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=
--XXBOUNDARYXX--
`;
let lastMail = null;
function chip(label, v) { const cls = v === 'pass' ? 'pass' : (['fail', 'softfail', 'permerror'].includes(v) ? 'fail' : 'none'); return h('span', { class: 'chip ' + cls }, label + ': ' + (v || 'sin dato')); }
async function runMail(text) {
  const out = $('#mailres'); out.innerHTML = ''; out.append(h('p', null, h('span', { class: 'spin' }), 'Analizando…'));
  let R; try { R = await EM.analyze(text); } catch (e) { out.innerHTML = ''; out.append(h('div', { class: 'res err' }, '❌ ' + e.message)); return; }
  lastMail = R; out.innerHTML = '';
  const lv = R.level; const card = h('div', { class: 'card' }); const body = h('div', { class: 'cbody' }); card.append(h('div', { class: 'chead' }, h('div', { class: 'thumb' }, lv === 'alto' ? '🚨' : lv === 'medio' ? '⚠️' : '✅'), h('div', { class: 'cmeta' }, h('b', null, EM.decodeWord(EM.get(R.headers, 'Subject')[0] || '(sin asunto)')), h('small', null, `De ${R.from.email || '?'} · ${R.hops.length} saltos`), h('div', null, h('span', { class: 'badge b-' + (lv === 'bajo' ? 'ok' : lv) }, lv === 'alto' ? 'Parece PHISHING / peligroso' : lv === 'medio' ? 'Sospechoso, ten cuidado' : 'Sin señales fuertes'))))); card.append(body);
  const fl = h('div', { class: 'risk ' + (lv === 'bajo' ? 'ok' : lv) }); fl.append(h('b', null, '🚩 Señales encontradas')); const ul = h('ul'); R.flags.forEach(f => ul.append(h('li', null, ({ alto: '🔴', medio: '🟠', bajo: '🟡', ok: '✅' })[f.lvl] + ' ' + f.txt))); fl.append(ul); body.append(fl);
  body.append(h('div', { class: 'chips' }, chip('SPF', R.auth.spf), chip('DKIM', R.auth.dkim), chip('DMARC', R.auth.dmarc)));
  body.append(renderGroups([{ id: 'mail-info', title: 'Datos del correo', icon: '📋', rows: R.info }], 1));
  // Saltos
  const hops = h('details', { class: 'grp', open: true }, h('summary', null, `🛰️ Ruta del correo (Received) · ${R.hops.length} saltos`));
  const hw = h('div', { style: 'padding:10px 10px 4px' }); R.hops.forEach(x => hw.append(h('div', { class: 'hop' }, h('b', null, `#${x.n} `), `${x.from || '?'} → ${x.by || '?'}`, h('small', null, (x.date ? x.date.toLocaleString('es-MX', { hour12: false }) + ' (hora de tu cel)' : x.dateStr || 'sin fecha') + (x.delay != null ? ` · +${x.delay >= 0 ? Math.round(x.delay) + ' s' : 'RELOJ ATRASADO ' + Math.round(x.delay) + ' s'}` : '')), h('small', null, [x.with && 'protocolo ' + x.with, x.tls ? '🔒 TLS' : '', x.ips.length ? 'IPs: ' + x.ips.join(', ') : ''].filter(Boolean).join(' · '))))); if (!R.hops.length) hw.append(h('p', { class: 'hint' }, 'No hay encabezados Received.')); hops.append(hw); body.append(hops);
  // Origen IP
  if (R.origin) { const geo = h('div', { class: 'addr' }, `IP de origen estimada: ${R.origin.ip}`); const gb = h('button', { class: 'btn', onclick: async ev => { ev.target.disabled = true; geo.textContent = 'Consultando ubicación de ' + R.origin.ip + '…'; try { const g = await EM.geoIp(R.origin.ip); R.geo = g; geo.innerHTML = ''; geo.append(`🌍 ${[g.city, g.region, g.country].filter(Boolean).join(', ')} · ${g.isp || ''} ${g.asn ? '(AS' + g.asn + ')' : ''} · vía ${g.src}`, g.lat != null ? h('div', null, h('a', { href: `https://www.google.com/maps?q=${g.lat},${g.lon}`, target: '_blank', rel: 'noopener' }, 'Ver en mapa (aprox.)')) : ''); } catch (e) { geo.textContent = '❌ ' + e.message; ev.target.disabled = false; } } }, '🌍 Ubicar esa IP (consulta gratis)'); body.append(geo, gb, h('p', { class: 'hint' }, 'La ubicación de una IP es aproximada (suele ser la ciudad del proveedor, no la casa del remitente) y solo se consulta si tocas el botón.')); }
  // Links
  if (R.links.length) body.append(renderGroups([{ id: 'links', title: `Enlaces dentro del correo (${R.links.length})`, icon: '🔗', rows: R.links.map(l => [(l.bad ? '⚠ ' + l.bad + ' · ' : '') + (l.text || '(sin texto)'), l.href]) }], 1));
  // Adjuntos
  if (R.atts.length) { const wrap = h('div'); wrap.append(h('h3', null, `📎 Adjuntos (${R.atts.length})`)); const holder = h('div'); wrap.append(holder); body.append(wrap);
    (async () => { for (const a of R.atts) { try { const f = new File([a.bytes], a.name, { type: a.type }); const E = await MD.analyze(f); holder.append(renderEntry(E, true)); } catch (e) { holder.append(h('div', { class: 'res err' }, `Adjunto ${a.name}: ${e.message}`)); } } })(); }
  body.append(h('details', { class: 'grp' }, h('summary', null, '🗒️ Todos los encabezados (crudos)'), h('pre', { class: 'hex' }, R.headers.map(x => x[0] + ': ' + x[1]).join('\n'))));
  body.append(h('div', { class: 'btnrow' }, h('button', { class: 'btn', onclick: () => downloadBlob(new Blob([JSON.stringify({ info: Object.fromEntries(R.info), nivel: R.level, banderas: R.flags, saltos: R.hops.map(x => ({ n: x.n, de: x.from, por: x.by, fecha: x.date && x.date.toISOString(), retraso_s: x.delay, ips: x.ips })), origen: R.origin, geo: R.geo || null, enlaces: R.links, adjuntos: R.atts.map(a => ({ nombre: a.name, tipo: a.type, bytes: a.bytes.length })) }, null, 2)], { type: 'application/json' }), 'correo-analisis.json') }, 'Exportar JSON'), h('button', { class: 'btn', onclick: () => downloadBlob(new Blob([`ANÁLISIS DE CORREO — nivel ${R.level.toUpperCase()}\n\n` + R.flags.map(f => `[${f.lvl}] ${f.txt}`).join('\n') + '\n\n' + R.info.map(r => `${r[0]}: ${r[1]}`).join('\n')], { type: 'text/plain' }), 'correo-analisis.txt') }, 'Exportar TXT')));
  out.append(card); window.__mail = R;
}
$('#hdrgo').onclick = () => runMail($('#hdrin').value);
$('#emlsample').onclick = () => { $('#hdrin').value = SAMPLE; runMail(SAMPLE); };
$('#emlfile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (/\.msg$/i.test(f.name)) { $('#mailres').replaceChildren(h('div', { class: 'res err' }, '❌ Los .msg de Outlook (formato binario) aún no se pueden leer aquí. Solución: en Outlook abre el correo > Archivo > Guardar como > «.eml» (o «Ver origen del mensaje» y pega los encabezados arriba).')); return; } const t = await f.text(); $('#hdrin').value = t.length > 400000 ? t.slice(0, 400000) : t; runMail(t); };

/* ---------- Revisa tus correos ---------- */
const MINE = { res: [] };
function parseMails(t) { return [...new Set(t.split(/[\s,;]+/).map(x => x.trim().toLowerCase()).filter(Boolean))].slice(0, 10); }
function interpSpf(s) { if (s === undefined) return ['none', 'No se pudo consultar']; if (!s) return ['fail', 'No tiene registro SPF (cualquiera podría falsificar este dominio con más facilidad)']; if (/-all\b/.test(s)) return ['pass', 'SPF estricto (-all): bien']; if (/~all\b/.test(s)) return ['none', 'SPF suave (~all): aceptable']; return ['fail', 'SPF débil (?all/+all)']; }
function interpDmarc(s) { if (s === undefined) return ['none', 'No se pudo consultar']; if (!s) return ['fail', 'Sin DMARC: el dominio no pide rechazar falsificaciones']; const p = (/\bp=(\w+)/i.exec(s) || [])[1]; return p === 'reject' ? ['pass', 'DMARC p=reject: protegido'] : p === 'quarantine' ? ['pass', 'DMARC p=quarantine: protegido'] : ['none', 'DMARC p=none: solo observa, no bloquea']; }
function mineCard(r) {
  const c = h('div', { class: 'card', id: 'm-' + btoa(unescape(encodeURIComponent(r.email))).replace(/=/g, '') }); const body = h('div', { class: 'cbody' });
  c.append(h('div', { class: 'chead' }, h('div', { class: 'thumb' }, r.valid ? '📧' : '❌'), h('div', { class: 'cmeta' }, h('b', null, r.email), h('small', null, r.valid ? 'Formato válido · dominio ' + r.domain : 'Formato NO válido'))), body);
  if (!r.valid) return c;
  const rows = [];
  rows.push(['Servidores de correo (MX)', r.mxErr ? 'No se pudo consultar DNS' : r.mx && r.mx.length ? r.mx.join('\n') : '❌ El dominio NO tiene MX: no puede recibir correo']);
  const [sc, st] = interpSpf(r.spf), [dc, dt] = interpDmarc(r.dmarc); body.append(h('div', { class: 'chips' }, h('span', { class: 'chip ' + (r.mx && r.mx.length && !r.nullmx ? 'pass' : 'fail') }, 'MX: ' + (r.mx && r.mx.length && !r.nullmx ? 'sí' : 'no')), h('span', { class: 'chip ' + sc }, 'SPF'), h('span', { class: 'chip ' + dc }, 'DMARC'), h('span', { class: 'chip ' + (r.disposable ? 'fail' : 'pass') }, r.disposable ? 'Desechable ⚠' : 'No desechable')));
  rows.push(['SPF', (r.spf || '(ninguno)') + '\n→ ' + st], ['DMARC', (r.dmarc || '(ninguno)') + '\n→ ' + dt], ['¿Dominio de correo desechable?', r.disposable ? `SÍ: ${r.disposable} está en la lista de correos temporales` : r.disposable === null ? 'No está en la lista (121 mil dominios desechables conocidos)' : 'No se pudo comprobar'], ['Tipo de proveedor', r.free ? 'Proveedor gratuito/público conocido' : 'Dominio propio u otro proveedor']);
  body.append(renderGroups([{ id: 'dns', title: 'DNS y dominio', icon: '🌐', rows }], 1));
  const gv = h('div'); if (r.gravatar) { const g = r.gravatar; if (g.has) { const im = h('img', { class: 'avatar', alt: 'Gravatar' }); im.src = g.avatar; gv.append(h('div', { style: 'display:flex;gap:12px;align-items:center' }, im, h('div', null, h('b', null, '✅ Tiene Gravatar'), g.profile && g.profile.displayName ? h('div', null, 'Nombre público: ' + g.profile.displayName) : '', g.profile && g.profile.aboutMe ? h('div', { class: 'hint' }, g.profile.aboutMe.slice(0, 140)) : '', h('a', { href: g.profileUrl, target: '_blank', rel: 'noopener' }, 'Ver perfil público')))); gv.append(h('p', { class: 'hint' }, 'Cualquiera que conozca tu correo puede ver esta foto/nombre. Si no quieres, quítalos en gravatar.com.')); } else gv.append(h('p', null, '➖ No tiene Gravatar (bien para tu privacidad).')); gv.append(h('p', { class: 'hint' }, 'Hash SHA-256 usado: ' + g.hash.slice(0, 16) + '… (solo se mandó el hash, no el correo).')); } else gv.append(h('p', { class: 'hint' }, 'Gravatar: no se pudo consultar.'));
  body.append(h('h3', null, '🧑 Gravatar'), gv);
  const br = h('div', { class: 'addr', id: 'br-' + r.email }, r.breach ? '' : 'Filtraciones: aún no consultado. Al tocar el botón, ESTE correo se envía a XposedOrNot (servicio gratuito de terceros).'); if (r.breach) fillBreach(br, r.breach);
  const bb = h('button', { class: 'btn', onclick: async ev => { ev.target.disabled = true; await mineBreach(r, br); ev.target.disabled = false; } }, '🔓 Revisar filtraciones');
  body.append(h('h3', null, '🔓 Filtraciones de datos'), br, bb, h('div', { class: 'btnrow tight' }, h('a', { class: 'btn sm', href: 'https://haveibeenpwned.com/', target: '_blank', rel: 'noopener', onclick: () => copyText(r.email) }, 'Have I Been Pwned (copia tu correo)'), h('a', { class: 'btn sm', href: 'https://xposedornot.com/', target: '_blank', rel: 'noopener' }, 'XposedOrNot'))); return c;
}
function fillBreach(el, b) { el.innerHTML = ''; if (b.error) { el.textContent = '❌ ' + b.error + ' Usa los botones de abajo para revisar a mano.'; return; } if (!b.found) el.textContent = '✅ No aparece en las filtraciones conocidas por XposedOrNot.'; else { el.append(h('b', null, `⚠️ Aparece en ${b.names.length} filtración(es):`), h('div', null, b.names.join(', ')), h('p', { class: 'hint' }, 'Qué hacer: cambia la contraseña en esos servicios (y en cualquier sitio donde la repitas), activa verificación en 2 pasos y usa un gestor de contraseñas.')); } }
async function mineBreach(r, el) { el.textContent = 'Consultando XposedOrNot…'; try { r.breach = await EM.breach(r.email); } catch (e) { r.breach = { error: 'No se pudo consultar (' + (e.message || 'red') + '; puede ser límite de consultas del servicio, intenta en un minuto).' }; } fillBreach(el, r.breach); }
$('#minego').onclick = async () => {
  const list = parseMails($('#mine').value); const out = $('#mineres'); out.innerHTML = ''; MINE.res = []; if (!list.length) { out.append(h('p', { class: 'hint' }, 'Escribe al menos un correo.')); return; }
  if ($('#remember').checked) localStorage.setItem('md_mails', list.join('\n')); 
  for (const e of list) { const ph = h('div', { class: 'card' }, h('div', { class: 'cbody' }, h('span', { class: 'spin' }), 'Revisando ' + e + '…')); out.append(ph); const r = await EM.checkEmail(e); MINE.res.push(r); const c = mineCard(r); ph.replaceWith(c); }
};
$('#minebreach').onclick = async () => { if (!MINE.res.length) { toast('Primero toca «Revisar»'); return; } if (!confirm('Esto enviará tus correos a XposedOrNot (servicio gratuito de terceros) para buscar filtraciones. ¿Continuar?')) return; for (const r of MINE.res.filter(x => x.valid)) { const el = document.getElementById('br-' + r.email); if (el) { await mineBreach(r, el); await new Promise(z => setTimeout(z, 800)); } } };
$('#mineclear').onclick = () => { localStorage.removeItem('md_mails'); $('#mine').value = ''; $('#mineres').innerHTML = ''; MINE.res = []; toast('Borrado de este cel ✓'); };
$('#remember').addEventListener('change', e => { if (!e.target.checked) localStorage.removeItem('md_mails'); });
try { const sv = localStorage.getItem('md_mails'); if (sv) { $('#mine').value = sv; $('#remember').checked = true; } } catch (e) { }
$$('[data-mexp]').forEach(b => b.onclick = () => { if (!MINE.res.length) return toast('Primero revisa tus correos'); const slim = MINE.res.map(r => ({ correo: r.email, valido: r.valid, dominio: r.domain, mx: r.mx, spf: r.spf, dmarc: r.dmarc, desechable: r.disposable || false, gravatar: r.gravatar && r.gravatar.has, filtraciones: r.breach && (r.breach.error || r.breach.names) })); downloadBlob(b.dataset.mexp === 'json' ? new Blob([JSON.stringify(slim, null, 2)], { type: 'application/json' }) : new Blob([slim.map(s => Object.entries(s).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' | ') : v}`).join('\n')).join('\n\n')], { type: 'text/plain' }), 'mis-correos.' + b.dataset.mexp); });

/* =================== DISPOSITIVOS =================== */
const DEVS = { groups: [], loaded: false };
$('#prov').append(...DV.providers.map(p => h('div', { class: 'provider' }, h('h3', null, p.icon + ' ' + p.name), ...p.links.map(l => h('a', { class: 'linkbtn', href: l[1], target: '_blank', rel: 'noopener noreferrer' }, h('span', null, l[0]), h('span', null, '↗'))), h('p', { class: 'hint' }, '💡 ' + p.tip))));
$('#guide').append(...DV.guide.map(t => h('li', null, t)));
async function readDevice(ip) { const out = $('#devres'); if (!ip) out.innerHTML = ''; const prev = DEVS.groups.find(g => g.id === 'ip'); const g = await DV.collect(ip); if (!ip && prev) g.push(prev); DEVS.groups = g; out.replaceChildren(renderGroups(g, 3)); window.__dev = g; }
$('#devread').onclick = () => readDevice(false); $('#devip').onclick = async () => { $('#devres').prepend(h('p', null, h('span', { class: 'spin' }), 'Consultando IP…')); await readDevice(true); };
const devTxt = () => DEVS.groups.map(g => `[${g.title}]\n` + g.rows.map(r => `  ${r[0]}: ${r[1]}`).join('\n')).join('\n\n');
$$('[data-dexp]').forEach(b => b.onclick = () => { if (!DEVS.groups.length) return; const k = b.dataset.dexp; if (k === 'copy') copyText(devTxt()); else if (k === 'json') downloadBlob(new Blob([JSON.stringify(Object.fromEntries(DEVS.groups.map(g => [g.title, Object.fromEntries(g.rows)])), null, 2)], { type: 'application/json' }), 'este-dispositivo.json'); else downloadBlob(new Blob([devTxt()], { type: 'text/plain' }), 'este-dispositivo.txt'); });

/* =================== TU CARA =================== */
const FACE = { bmp: null, file: null, box: null, blob: null };
$('#engines').append(...FC.engines.map(e => h('div', { class: 'provider' }, h('h3', null, e.name + (e.free ? ' · gratis' : ' · resultados borrosos gratis, completo de pago')), h('p', { class: 'hint' }, e.how), h('div', { class: 'btnrow tight' }, h('a', { class: 'btn pri sm', href: e.url, target: '_blank', rel: 'noopener noreferrer' }, 'Abrir ' + e.name + ' ↗')))));
async function faceLoad(f) {
  if (!f) return; FACE.file = f; $('#faceui').hidden = false; $('#faceout').hidden = true;
  const im = $('#faceimg'); im.src = URL.createObjectURL(f); await new Promise(r => { im.onload = r; im.onerror = r; });
  FACE.bmp = await createImageBitmap(f).catch(() => null);
  if (!FACE.bmp) { $('#facehint').textContent = 'Este navegador no puede mostrar este formato de imagen (¿HEIC?). Prueba con una foto JPG/PNG.'; return; }
  setBox(0.2, 0.2, 0.6, 0.6, true); $('#facehint').textContent = 'Mueve el cuadro sobre tu cara (arrastra) y cambia su tamaño con el círculo de la esquina.';
  $('#faceauto').hidden = !('FaceDetector' in window);
  const E = await MD.analyze(f); $('#faceMeta').replaceChildren(renderEntry(E, true));
}
function stage() { return $('#facestage').getBoundingClientRect(); }
function setBox(x, y, w, h_, rel) { const r = stage(); const b = $('#cropbox'); if (rel) { x *= r.width; y *= r.height; w *= r.width; h_ *= r.height; } w = Math.max(40, Math.min(w, r.width)); h_ = Math.max(40, Math.min(h_, r.height)); x = Math.max(0, Math.min(x, r.width - w)); y = Math.max(0, Math.min(y, r.height - h_)); Object.assign(b.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h_ + 'px' }); }
function dragger(el, fn) { el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); el.setPointerCapture(e.pointerId); const b = $('#cropbox'); const st = { x: e.clientX, y: e.clientY, l: b.offsetLeft, t: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight }; const mv = ev => fn(ev.clientX - st.x, ev.clientY - st.y, st); const up = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); }; el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); }); }
dragger($('#cropbox'), (dx, dy, s) => setBox(s.l + dx, s.t + dy, s.w, s.h));
dragger($('#crophandle'), (dx, dy, s) => setBox(s.l, s.t, s.w + dx, s.h + dy));
$('#facefile').onchange = e => { faceLoad(e.target.files[0]); e.target.value = ''; }; $('#facecam').onchange = e => { faceLoad(e.target.files[0]); e.target.value = ''; };
$('#facefull').onclick = () => setBox(0, 0, 9999, 9999, false);
$('#faceauto').onclick = async () => { const bs = await FC.detect(FACE.bmp); if (!bs || !bs.length) { toast('No detecté cara; ajusta el cuadro a mano'); return; } const b = bs[0], r = stage(), k = r.width / FACE.bmp.width, pad = 0.35; setBox((b.x - b.width * pad) * k, (b.y - b.height * pad) * k, b.width * (1 + 2 * pad) * k, b.height * (1 + 2 * pad) * k); toast('Cara detectada en tu cel ✓'); };
$('#facecrop').onclick = async () => {
  if (!FACE.bmp) return; const r = stage(), b = $('#cropbox'), k = FACE.bmp.width / r.width; const sx = b.offsetLeft * k, sy = b.offsetTop * k, sw = b.offsetWidth * k, sh = b.offsetHeight * k;
  const c = $('#facecanvas'); const sc = Math.min(1, 1200 / Math.max(sw, sh)); c.width = Math.round(sw * sc); c.height = Math.round(sh * sc); c.getContext('2d').drawImage(FACE.bmp, sx, sy, sw, sh, 0, 0, c.width, c.height);
  FACE.blob = await new Promise(r => c.toBlob(r, 'image/png')); $('#faceout').hidden = false; $('#faceout').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
};
const faceFile = () => new File([FACE.blob], 'mi-cara-recorte.png', { type: 'image/png' });
$('#facedl').onclick = () => FACE.blob && downloadBlob(FACE.blob, 'mi-cara-recorte.png');
$('#faceshare').onclick = async () => { if (!FACE.blob) return; const f = faceFile(); try { if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: 'Mi foto' }); else { downloadBlob(FACE.blob, f.name); toast('Tu navegador no puede compartir archivos; se descargó'); } } catch (e) { if (e.name !== 'AbortError') toast('No se pudo compartir'); } };
$('#facecopy').onclick = async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': FACE.blob })]); toast('Imagen copiada ✓ (pégala en el buscador)'); } catch (e) { toast('No se pudo copiar la imagen; usa Descargar'); } };

/* ---------- arranque / PWA ---------- */
const hash = location.hash.slice(1); if (['files', 'mail', 'dev', 'face'].includes(hash)) showTab(hash);
if ('serviceWorker' in navigator && location.protocol !== 'file:') addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
