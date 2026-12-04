'use strict';
/* Analizador de correos (.eml o encabezados pegados) + revisión de tus propias direcciones */
const EM = {};

EM.unfold = t => t.replace(/\r?\n[ \t]+/g, ' ');
EM.decodeWord = function (s) {
  return String(s || '').replace(/=\?([\w-]+)\?([bqBQ])\?([^?]*)\?=/g, (m, cs, enc, tx) => {
    try {
      let bytes;
      if (enc.toLowerCase() === 'b') bytes = Uint8Array.from(atob(tx), c => c.charCodeAt(0));
      else { tx = tx.replace(/_/g, ' '); bytes = Uint8Array.from(tx.replace(/=([0-9A-F]{2})/gi, (x, h) => String.fromCharCode(parseInt(h, 16))), c => c.charCodeAt(0)); }
      return new TextDecoder(cs).decode(bytes);
    } catch (e) { return m; }
  }).replace(/\?=\s+=\?/g, '');
};
EM.parseHeaders = function (raw) {
  const hs = []; const un = EM.unfold(raw.replace(/\r\n/g, '\n'));
  for (const line of un.split('\n')) { const m = /^([!-9;-~]+):\s?(.*)$/.exec(line); if (m) hs.push([m[1], m[2]]); }
  return hs;
};
EM.get = (hs, n) => hs.filter(h => h[0].toLowerCase() === n.toLowerCase()).map(h => h[1]);
EM.addr = function (v) {
  v = EM.decodeWord(v || ''); const m = /<([^>]+)>/.exec(v); const email = (m ? m[1] : (/[^\s<>"]+@[^\s<>"]+/.exec(v) || [''])[0]).trim().toLowerCase();
  const name = v.replace(/<[^>]*>/, '').replace(/^["'\s]+|["'\s]+$/g, '');
  return { raw: v, email, name, domain: email.includes('@') ? email.split('@').pop().replace(/[>;,\s]+$/, '') : '' };
};
EM.regDomain = d => { d = (d || '').toLowerCase().split('.'); if (d.length <= 2) return d.join('.'); const sl = ['co', 'com', 'org', 'net', 'gob', 'edu', 'gov', 'ac']; const t = d.slice(-2); return (sl.includes(t[0]) && t[1].length === 2) ? d.slice(-3).join('.') : t.join('.'); };
EM.isPrivateIp = ip => /^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.|::1|fe80:|fc|fd)/i.test(ip);
EM.ipsIn = s => { const out = []; for (const m of s.matchAll(/\b(\d{1,3}(?:\.\d{1,3}){3})\b/g)) if (m[1].split('.').every(x => +x < 256)) out.push(m[1]); for (const m of s.matchAll(/\b((?:[0-9a-f]{1,4}:){3,7}[0-9a-f]{1,4})\b/gi)) out.push(m[1]); return out; };
EM.parseReceived = function (v) {
  const dateStr = v.includes(';') ? v.slice(v.lastIndexOf(';') + 1).trim() : ''; const d = dateStr ? new Date(dateStr) : null;
  const from = (/\bfrom\s+(\S+)/i.exec(v) || [])[1], by = (/\bby\s+(\S+)/i.exec(v) || [])[1], withp = (/\bwith\s+(\S+)/i.exec(v) || [])[1];
  const ips = EM.ipsIn(v.split(';')[0]); const pub = ips.filter(i => !EM.isPrivateIp(i));
  return { raw: v, from, by, with: withp, date: d && !isNaN(d) ? d : null, dateStr, ips, pubIp: pub[0] || null, tls: /TLS|ESMTPS|ESMTPSA/i.test(v) };
};
EM.authResults = function (hs) {
  const out = { spf: null, dkim: null, dmarc: null, details: [] };
  const ar = EM.get(hs, 'Authentication-Results').concat(EM.get(hs, 'X-Microsoft-Antispam-Mailbox-Delivery') ? [] : []);
  for (const a of ar) {
    for (const k of ['spf', 'dkim', 'dmarc', 'arc']) { const m = new RegExp('\\b' + k + '=(\\w+)', 'i').exec(a); if (m && k !== 'arc' && !out[k]) out[k] = m[1].toLowerCase(); }
    for (const m of a.matchAll(/header\.(d|from|i)=([^\s;]+)/gi)) out.details.push(m[1] + '=' + m[2]);
    out.server = out.server || a.split(';')[0].trim();
  }
  const rs = EM.get(hs, 'Received-SPF')[0]; if (!out.spf && rs) { const m = /^\s*(\w+)/.exec(rs); if (m) out.spf = m[1].toLowerCase(); }
  const dk = EM.get(hs, 'DKIM-Signature').map(x => ({ d: (/\bd=([^;\s]+)/.exec(x) || [])[1], s: (/\bs=([^;\s]+)/.exec(x) || [])[1] }));
  out.dkimSigs = dk; return out;
};

/* MIME */
EM.decodeBody = function (part) {
  const enc = (part.headers['content-transfer-encoding'] || '').toLowerCase();
  const body = part.body;
  if (enc === 'base64') { try { return Uint8Array.from(atob(body.replace(/\s+/g, '')), c => c.charCodeAt(0)); } catch (e) { return new Uint8Array(); } }
  if (enc === 'quoted-printable') {
    const s = body.replace(/=\r?\n/g, ''); const out = []; for (let i = 0; i < s.length; i++) { if (s[i] === '=' && /[0-9A-F]{2}/i.test(s.substr(i + 1, 2))) { out.push(parseInt(s.substr(i + 1, 2), 16)); i += 2; } else out.push(s.charCodeAt(i) & 255); } return new Uint8Array(out);
  }
  return Uint8Array.from(body, c => c.charCodeAt(0) & 255);
};
EM.parsePart = function (raw) {
  raw = raw.replace(/\r\n/g, '\n'); const i = raw.indexOf('\n\n'); const head = i < 0 ? raw : raw.slice(0, i), body = i < 0 ? '' : raw.slice(i + 2);
  const headers = {}; for (const [k, v] of EM.parseHeaders(head)) if (!(k.toLowerCase() in headers)) headers[k.toLowerCase()] = v;
  return { headers, body, rawHead: head };
};
EM.walk = function (part, acc) {
  const ct = part.headers['content-type'] || 'text/plain'; const m = /boundary="?([^";]+)"?/i.exec(ct);
  if (/^multipart\//i.test(ct) && m) {
    const b = m[1]; const segs = part.body.split('--' + b); segs.slice(1).forEach(sg => { if (sg.startsWith('--')) return; EM.walk(EM.parsePart(sg.replace(/^\n/, '')), acc); });
    return;
  }
  const dispo = part.headers['content-disposition'] || ''; const fn = EM.decodeWord((/filename\*?="?([^";]+)"?/i.exec(dispo) || /name="?([^";]+)"?/i.exec(ct) || [])[1] || '');
  const bytes = EM.decodeBody(part);
  if (fn || /attachment/i.test(dispo) || (!/^text\//i.test(ct) && !/^message\/rfc822/i.test(ct))) acc.atts.push({ name: fn || '(sin nombre)', type: ct.split(';')[0].trim(), bytes, cid: part.headers['content-id'] });
  else if (/message\/rfc822/i.test(ct)) acc.atts.push({ name: fn || 'mensaje-adjunto.eml', type: 'message/rfc822', bytes });
  else { const cs = (/charset="?([\w-]+)/i.exec(ct) || [])[1] || 'utf-8'; let t; try { t = new TextDecoder(cs).decode(bytes); } catch (e) { t = new TextDecoder().decode(bytes); } if (/text\/html/i.test(ct)) acc.html += t; else acc.text += t; }
};

const DANGER_EXT = /\.(exe|scr|js|jse|vbs|vbe|wsf|bat|cmd|com|pif|lnk|iso|img|msi|jar|hta|ps1|reg|dll|apk|docm|xlsm|pptm|html?|svg|chm|one|rar|7z|ace)$/i;
const SHORTENERS = /^(bit\.ly|tinyurl\.com|t\.co|goo\.gl|ow\.ly|is\.gd|buff\.ly|cutt\.ly|rb\.gy|shorturl\.at|rebrand\.ly|tiny\.cc|wa\.me|lnkd\.in)$/i;
const URGENT = /(urgente|inmediat|suspend|bloquead|verifica|confirm|premio|ganaste|gratis|factura|pago pendiente|último aviso|ultimo aviso|cuenta .* (cerrad|limitad)|acción requerida|accion requerida|password|contraseña|security alert|alerta de seguridad|sorteo|herencia|bitcoin|crypto)/i;

EM.analyze = async function (rawText) {
  rawText = rawText.replace(/^\uFEFF/, '');
  const norm = rawText.replace(/\r\n/g, '\n'); const split = norm.indexOf('\n\n');
  const hasBody = /^[\w-]+:/m.test(norm.slice(0, 200)) && split > 0;
  const headRaw = hasBody ? norm.slice(0, split) : norm; const hs = EM.parseHeaders(headRaw);
  if (!hs.length) throw new Error('No encontré encabezados de correo. Pega el texto que empieza con «Received:», «From:» o similar.');
  const R = { headers: hs, flags: [], atts: [], links: [], hops: [], info: [] };
  const g = n => EM.get(hs, n)[0]; const flag = (lvl, txt) => R.flags.push({ lvl, txt });
  const from = EM.addr(g('From')), rp = EM.addr(g('Return-Path')), rt = EM.addr(g('Reply-To')), sender = EM.addr(g('Sender')), to = EM.addr(g('To'));
  const mid = (g('Message-ID') || '').replace(/[<>\s]/g, ''); const midDom = mid.includes('@') ? mid.split('@').pop().toLowerCase() : '';
  R.from = from; R.rp = rp; R.rt = rt; R.mid = mid; R.midDom = midDom;
  const info = R.info;
  info.push(['Asunto', EM.decodeWord(g('Subject') || '(sin asunto)')], ['De (From)', from.raw || '—'], ['Remitente real (From)', from.email || '—'], ['Return-Path (a dónde rebotan)', g('Return-Path') || '—'], ['Reply-To (a quién respondes)', g('Reply-To') ? EM.decodeWord(g('Reply-To')) : '(no tiene; responderías al From)'], ['Para', EM.decodeWord(g('To') || '—')], ['Fecha del correo', g('Date') || '—'], ['Message-ID', g('Message-ID') || '(falta)'], ['Dominio del Message-ID', midDom || '—'], ['Programa que lo envió', g('X-Mailer') || g('User-Agent') || g('X-Mailer-Info') || '—']);
  if (sender.email) info.push(['Sender', sender.raw]);
  // Mismatches
  const fd = EM.regDomain(from.domain);
  if (!from.email) flag('medio', 'No se pudo leer la dirección del remitente (From).');
  if (rt.email && EM.regDomain(rt.domain) !== fd) flag('alto', `Reply-To apunta a OTRO dominio (${rt.email}) distinto al remitente (${from.email}). Si respondes, tu respuesta va con otra persona. Muy típico de fraude.`);
  else if (rt.email && rt.email !== from.email) flag('bajo', `Reply-To (${rt.email}) es distinto al From, aunque del mismo dominio.`);
  if (rp.email && rp.domain && EM.regDomain(rp.domain) !== fd) flag('medio', `Return-Path (${rp.email}) es de otro dominio que el From (${from.domain}). Es normal en boletines/servicios masivos (Mailchimp, SendGrid…), pero sospechoso si dice ser tu banco.`);
  if (!mid) flag('medio', 'No tiene Message-ID: los servidores legítimos casi siempre lo ponen.');
  else if (midDom && EM.regDomain(midDom) !== fd && !/(mail|google|outlook|amazonses|sendgrid|mailchimp|mandrill|sparkpost|salesforce|hotmail|yahoo|icloud|protonmail)/i.test(midDom)) flag('bajo', `El dominio del Message-ID (${midDom}) no coincide con el remitente (${from.domain}).`);
  if (from.name && /[\w.+-]+@[\w-]+\.[\w.-]+/.test(from.name)) { const ne = from.name.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)[0].toLowerCase(); if (ne !== from.email) flag('alto', `El nombre que ves («${from.name}») parece un correo distinto al real (${from.email}). Truco para engañarte.`); }
  if (/xn--/.test(from.domain)) flag('alto', `El dominio del remitente usa caracteres internacionales (${from.domain}); puede imitar a una marca (homógrafo).`);
  const brands = ['paypal', 'amazon', 'bbva', 'banorte', 'santander', 'hsbc', 'citibanamex', 'banamex', 'mercadolibre', 'mercadopago', 'netflix', 'apple', 'microsoft', 'google', 'sat', 'imss', 'telcel', 'facebook', 'instagram', 'whatsapp', 'dhl', 'fedex', 'correos', 'coppel', 'liverpool'];
  const lowName = (from.name + ' ' + (g('Subject') || '')).toLowerCase(); for (const b of brands) if (new RegExp('\\b' + b + '\\b').test(lowName) && !from.domain.toLowerCase().includes(b)) { flag('alto', `Dice ser «${b}» pero el dominio real del remitente es ${from.domain}.`); break; }
  if (URGENT.test(EM.decodeWord(g('Subject') || '') + ' ' + from.name)) flag('bajo', 'El asunto usa lenguaje de urgencia/premio/pago (táctica típica de phishing).');
  // Auth
  const au = EM.authResults(hs); R.auth = au;
  const lbl = { pass: '✅ pasa', fail: '❌ FALLA', softfail: '⚠️ softfail', neutral: '➖ neutral', none: '➖ no hay', temperror: '⚠️ error temporal', permerror: '⚠️ error permanente', bestguesspass: '✅ probable' };
  info.push(['SPF', au.spf ? (lbl[au.spf] || au.spf) : 'No aparece en los encabezados'], ['DKIM', au.dkim ? (lbl[au.dkim] || au.dkim) : 'No aparece en los encabezados'], ['DMARC', au.dmarc ? (lbl[au.dmarc] || au.dmarc) : 'No aparece en los encabezados']);
  if (au.dkimSigs.length) info.push(['Firmas DKIM (dominio/selector)', au.dkimSigs.map(d => `${d.d}/${d.s}`).join(', ')]);
  if (au.server) info.push(['Servidor que verificó (Authentication-Results)', au.server]);
  for (const [k, n] of [['spf', 'SPF'], ['dkim', 'DKIM'], ['dmarc', 'DMARC']]) {
    if (['fail', 'softfail', 'permerror'].includes(au[k])) flag('alto', `${n} ${au[k] === 'fail' ? 'FALLÓ' : 'no pasó'}: el servidor no pudo comprobar que el correo viene realmente de ${from.domain || 'ese dominio'}.`);
    else if (!au[k]) flag('bajo', `Los encabezados no incluyen resultado de ${n} (pudo borrarse o el correo no se verificó).`);
  }
  if (au.dkimSigs.length && !au.dkimSigs.some(d => d.d && EM.regDomain(d.d) === fd)) flag('medio', `Ninguna firma DKIM es del dominio del remitente (${from.domain}): firmado por terceros (${au.dkimSigs.map(d => d.d).join(', ')}).`);
  // Received
  const rec = EM.get(hs, 'Received').map(EM.parseReceived).reverse(); R.hops = rec;
  let prev = null; rec.forEach((h, i) => { h.n = i + 1; if (h.date && prev && prev.date) h.delay = (h.date - prev.date) / 1000; if (h.date) prev = h; });
  const xo = (g('X-Originating-IP') || g('X-Sender-IP') || g('X-Source-IP') || '').replace(/[\[\]\s]/g, '');
  let origin = null; for (const h of rec) if (h.pubIp) { origin = { ip: h.pubIp, hop: h.n, from: h.from }; break; }
  if (xo && EM.ipsIn(xo)[0] && !EM.isPrivateIp(xo)) origin = { ip: EM.ipsIn(xo)[0], hop: 0, from: 'X-Originating-IP' };
  R.origin = origin;
  info.push(['IP de origen (estimada)', origin ? `${origin.ip} (${origin.hop ? 'salto #' + origin.hop : 'X-Originating-IP'})` : 'No se encontró IP pública']);
  const dd = rec.filter(h => h.delay != null).map(h => h.delay); if (dd.some(x => x > 3600)) flag('bajo', 'Hay un salto con más de 1 hora de retraso entre servidores.'); if (dd.some(x => x < -60)) flag('medio', 'Las fechas de los saltos están desordenadas (relojes mal puestos o encabezados falsificados).');
  const sent = g('Date') && new Date(g('Date')); const firstH = rec.find(h => h.date);
  if (sent && firstH && !isNaN(sent) && Math.abs(sent - firstH.date) > 36 * 3600e3) flag('medio', 'La fecha "Date" del correo difiere más de un día de la fecha del primer servidor: puede estar manipulada.');
  if (rec.length && !rec.some(h => h.tls)) flag('bajo', 'Ningún salto muestra cifrado TLS.');
  // Cuerpo + adjuntos
  if (hasBody) {
    const top = EM.parsePart(norm); const acc = { text: '', html: '', atts: [] }; EM.walk(top, acc); R.text = acc.text; R.html = acc.html; R.atts = acc.atts;
    const doc = acc.html ? new DOMParser().parseFromString(acc.html, 'text/html') : null; const links = [];
    if (doc) doc.querySelectorAll('a[href]').forEach(a => links.push({ href: a.getAttribute('href'), text: a.textContent.trim().slice(0, 80) }));
    (acc.text.match(/https?:\/\/[^\s<>"')]+/g) || []).forEach(u => links.push({ href: u, text: '' }));
    const seen = new Set(); R.links = links.filter(l => /^https?:/i.test(l.href) && !seen.has(l.href) && seen.add(l.href)).slice(0, 80);
    for (const l of R.links) {
      let u; try { u = new URL(l.href); } catch (e) { continue; } l.host = u.hostname;
      if (/^\d+\.\d+\.\d+\.\d+$/.test(u.hostname)) { l.bad = 'IP directa'; flag('alto', `Enlace a una IP directa: ${l.href.slice(0, 70)}`); }
      else if (SHORTENERS.test(u.hostname)) { l.bad = 'acortador'; }
      const tm = /([\w-]+\.)+[a-z]{2,}/i.exec(l.text || ''); if (tm && EM.regDomain(tm[0]) !== EM.regDomain(u.hostname)) { l.bad = 'texto ≠ destino'; flag('alto', `Un enlace dice «${l.text.slice(0, 40)}» pero lleva a ${u.hostname}.`); }
      if (u.protocol === 'http:') l.bad = l.bad || 'sin HTTPS';
    }
    if (R.links.some(l => SHORTENERS.test(l.host || ''))) flag('medio', 'Hay enlaces acortados (bit.ly, etc.): esconden el destino real.');
    if (acc.html && /<form[^>]*>/i.test(acc.html)) flag('medio', 'El correo trae un formulario dentro del HTML (puede pedir tu contraseña directo).');
    if (acc.html && /<img[^>]+(width|height)=["']?1["']?/i.test(acc.html)) flag('bajo', 'Tiene imagen de 1×1 pixel (rastreador que avisa cuando lo abres).');
    for (const a of R.atts) { if (DANGER_EXT.test(a.name)) flag('alto', `Adjunto potencialmente peligroso: ${a.name}`); if (/\.\w{2,4}\.(exe|scr|js|vbs|bat|cmd|lnk|html?)$/i.test(a.name)) flag('alto', `Doble extensión sospechosa: ${a.name}`); }
  }
  const hi = R.flags.filter(f => f.lvl === 'alto').length, me = R.flags.filter(f => f.lvl === 'medio').length;
  R.level = hi >= 2 ? 'alto' : hi === 1 ? (me ? 'alto' : 'medio') : me >= 2 ? 'medio' : 'bajo';
  R.score = hi * 3 + me * 2 + R.flags.filter(f => f.lvl === 'bajo').length;
  if (!R.flags.length) flag('ok', 'No se detectaron señales de alerta en los encabezados. Aun así, no hagas clic si no esperabas el correo.');
  return R;
};

EM.geoIp = async function (ip) {
  try { const r = await fetch('https://ipwho.is/' + encodeURIComponent(ip)); const j = await r.json(); if (j.success) return { src: 'ipwho.is', ip, country: j.country, region: j.region, city: j.city, lat: j.latitude, lon: j.longitude, isp: j.connection && (j.connection.isp || j.connection.org), asn: j.connection && j.connection.asn, tz: j.timezone && j.timezone.id }; } catch (e) { }
  try { const r = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/json/`); const j = await r.json(); if (!j.error) return { src: 'ipapi.co', ip, country: j.country_name, region: j.region, city: j.city, lat: j.latitude, lon: j.longitude, isp: j.org, asn: j.asn, tz: j.timezone }; } catch (e) { }
  try { const r = await fetch(`https://get.geojs.io/v1/ip/geo/${encodeURIComponent(ip)}.json`); const j = await r.json(); if (j.country) return { src: 'geojs.io', ip, country: j.country, region: j.region, city: j.city, lat: +j.latitude, lon: +j.longitude, isp: j.organization_name || j.organization, asn: j.asn, tz: j.timezone }; } catch (e) { }
  throw new Error('No se pudo consultar (sin internet, IP reservada/privada o los servicios gratis tienen límite de consultas; intenta en un rato).');
};

/* ---------- Revisa tus correos ---------- */
EM.doh = async function (name, type) {
  for (const u of [`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`, `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`]) {
    try { const r = await fetch(u, { headers: { accept: 'application/dns-json' } }); const j = await r.json(); return { status: j.Status, answers: (j.Answer || []).map(a => a.data.replace(/^"|"$/g, '').replace(/"\s*"/g, '')) }; } catch (e) { }
  }
  throw new Error('DNS sobre HTTPS no disponible');
};
EM.disposable = null;
EM.isDisposable = async function (domain) {
  if (!EM.disposable) { const r = await fetch('vendor/disposable.json'); EM.disposable = new Set(await r.json()); }
  const parts = domain.toLowerCase().split('.'); for (let i = 0; i < parts.length - 1; i++) if (EM.disposable.has(parts.slice(i).join('.'))) return parts.slice(i).join('.'); return null;
};
EM.FREE = new Set(['gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com', 'yahoo.com', 'yahoo.com.mx', 'icloud.com', 'me.com', 'proton.me', 'protonmail.com', 'aol.com', 'msn.com']);
EM.gravatar = async function (email) {
  const hash = await sha('SHA-256', new TextEncoder().encode(email.trim().toLowerCase()));
  const avatar = `https://gravatar.com/avatar/${hash}?d=404&s=160`;
  const has = await new Promise(res => { const im = new Image(); im.onload = () => res(true); im.onerror = () => res(false); im.src = avatar; });
  let profile = null; if (has) { try { const r = await fetch(`https://gravatar.com/${hash}.json`); if (r.ok) { const j = await r.json(); profile = j.entry && j.entry[0]; } } catch (e) { } }
  return { has, hash, avatar, profile, profileUrl: `https://gravatar.com/${hash}` };
};
EM.breach = async function (email) {
  const r = await fetch('https://api.xposedornot.com/v1/check-email/' + encodeURIComponent(email));
  if (r.status === 404) return { found: false, names: [] };
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json(); if (j.Error && /not found/i.test(j.Error)) return { found: false, names: [] };
  if (!Array.isArray(j.breaches)) throw new Error('respuesta inesperada');
  const names = j.breaches.flat(); return { found: names.length > 0, names };
};
EM.checkEmail = async function (email, onPart) {
  const out = { email }; const m = /^([^\s@]+)@([^\s@]+\.[^\s@]{2,})$/.exec(email); out.valid = !!m && email.length <= 254 && !/\.\./.test(email); out.domain = m ? m[2].toLowerCase() : '';
  onPart && onPart(out); if (!out.valid) return out;
  const d = out.domain;
  const [mx, txt, dm] = await Promise.allSettled([EM.doh(d, 'MX'), EM.doh(d, 'TXT'), EM.doh('_dmarc.' + d, 'TXT')]);
  out.mx = mx.status === 'fulfilled' ? mx.value.answers.map(a => a.trim() === '0 .' ? '0 . (MX nulo: este dominio NO recibe correo)' : a.replace(/\.$/, '')).sort((a, b) => parseInt(a) - parseInt(b)) : null; if (out.mx && out.mx.some(a => /MX nulo/.test(a))) out.nullmx = true; out.mxErr = mx.status === 'rejected';
  out.spf = txt.status === 'fulfilled' ? txt.value.answers.find(a => /^v=spf1/i.test(a)) || null : undefined;
  out.dmarc = dm.status === 'fulfilled' ? dm.value.answers.find(a => /^v=DMARC1/i.test(a)) || null : undefined;
  out.free = EM.FREE.has(d);
  try { out.disposable = await EM.isDisposable(d); } catch (e) { out.disposable = undefined; }
  onPart && onPart(out);
  try { out.gravatar = await EM.gravatar(email); } catch (e) { out.gravatar = null; }
  return out;
};
