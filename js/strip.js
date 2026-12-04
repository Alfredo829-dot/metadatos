'use strict';
/* Limpieza de metadatos. Todo local. */
const ST = {};
ST.u8 = async f => new Uint8Array(await f.arrayBuffer());

/* JPEG sin pérdida: quita EXIF, XMP, IPTC, comentarios, miniaturas, MPF y datos pegados al final. */
ST.jpeg = async function (file, opt) {
  const u8 = await ST.u8(file); if (u8[0] !== 0xFF || u8[1] !== 0xD8) throw new Error('No es JPEG válido');
  const out = [u8.subarray(0, 2)]; let p = 2, removed = [];
  let orientation = 1;
  if (opt.keepOrientation) { try { await loadScript('vendor/exifr.full.umd.js'); orientation = (await exifr.orientation(file)) || 1; } catch (e) { } }
  const keepIcc = opt.keepIcc;
  let inserted = false;
  const orientSeg = () => { // APP1 Exif mínimo solo con Orientation
    const t = new Uint8Array([0x45, 0x78, 0x69, 0x66, 0, 0, 0x4D, 0x4D, 0, 0x2A, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0, 0, 0, 0, 0]);
    const len = t.length + 2; return new Uint8Array([0xFF, 0xE1, len >> 8, len & 255, ...t]);
  };
  while (p < u8.length) {
    if (u8[p] !== 0xFF) throw new Error('JPEG con estructura rara en byte ' + p);
    const m = u8[p + 1];
    if (m === 0xFF) { p++; continue; }
    if (m === 0xDA) { // inicio de escaneo: copiar hasta EOI
      if (orientation > 1 && !inserted) { out.splice(out.length > 1 && out[1][1] === 0xE0 ? 2 : 1, 0, orientSeg()); inserted = true; }
      const end = await MD.jpegEnd(file); const e = end || u8.length;
      out.push(u8.subarray(p, e)); if (e < u8.length) removed.push(`${u8.length - e} B de datos extra al final`);
      break;
    }
    const len = (u8[p + 2] << 8) | u8[p + 3]; const seg = u8.subarray(p, p + 2 + len);
    let keep = true;
    if (m === 0xE0) keep = true; // JFIF
    else if (m === 0xE1) { keep = false; removed.push(String.fromCharCode(...u8.slice(p + 4, p + 10)).startsWith('Exif') ? 'EXIF' : 'XMP'); }
    else if (m === 0xE2) { const id = String.fromCharCode(...u8.slice(p + 4, p + 15)); keep = keepIcc && id.startsWith('ICC_PROFILE'); if (!keep) removed.push(id.startsWith('ICC') ? 'ICC' : 'MPF'); }
    else if (m === 0xED) { keep = false; removed.push('IPTC/Photoshop'); }
    else if (m === 0xFE) { keep = false; removed.push('Comentario'); }
    else if (m >= 0xE3 && m <= 0xEF && m !== 0xEE) { keep = false; removed.push('APP' + (m - 0xE0)); }
    if (keep) out.push(seg);
    p += 2 + len;
  }
  const blob = new Blob(out, { type: 'image/jpeg' });
  return { blob, note: `Sin pérdida de calidad (los píxeles no se tocan). Quitado: ${[...new Set(removed)].join(', ') || 'nada'}${orientation > 1 ? '. Se conservó solo la orientación (' + orientation + ') para que no salga girada.' : '.'}` };
};

ST.png = async function (file) {
  const u8 = await ST.u8(file); const dv = new DataView(u8.buffer); const out = [u8.subarray(0, 8)]; let p = 8; const rm = [];
  const kill = new Set(['tEXt', 'iTXt', 'zTXt', 'eXIf', 'tIME', 'iCCP_x']);
  while (p + 8 <= u8.length) {
    const len = dv.getUint32(p), t = String.fromCharCode(...u8.slice(p + 4, p + 8)); const end = p + 12 + len;
    if (!kill.has(t)) out.push(u8.subarray(p, end)); else rm.push(t);
    p = end; if (t === 'IEND') break;
  }
  return { blob: new Blob(out, { type: 'image/png' }), note: `Sin pérdida. Chunks quitados: ${[...new Set(rm)].join(', ') || 'ninguno'}.` };
};

ST.webp = async function (file) {
  const u8 = await ST.u8(file); const dv = new DataView(u8.buffer); const chunks = []; let p = 12; const rm = [];
  let hasVp8x = false;
  while (p + 8 <= u8.length) {
    const t = String.fromCharCode(...u8.slice(p, p + 4)); const len = dv.getUint32(p + 4, true); const tot = 8 + len + (len & 1);
    if (t === 'EXIF' || t === 'XMP ') rm.push(t.trim()); else { let c = u8.slice(p, Math.min(p + tot, u8.length)); if (t === 'VP8X') { hasVp8x = true; c[8] &= ~(0x08 | 0x04); } chunks.push(c); }
    p += tot;
  }
  let total = 4; chunks.forEach(c => total += c.length);
  const head = new Uint8Array(12); head.set([0x52, 0x49, 0x46, 0x46]); new DataView(head.buffer).setUint32(4, total, true); head.set([0x57, 0x45, 0x42, 0x50], 8);
  return { blob: new Blob([head, ...chunks], { type: 'image/webp' }), note: `Sin pérdida. Quitado: ${rm.join(', ') || 'nada'}.` };
};

ST.mp3 = async function (file) {
  const u8 = await ST.u8(file); let s = 0, e = u8.length; const rm = [];
  if (String.fromCharCode(...u8.slice(0, 3)) === 'ID3') { const sz = (u8[6] << 21) | (u8[7] << 14) | (u8[8] << 7) | u8[9]; s = 10 + sz + ((u8[5] & 0x10) ? 10 : 0); rm.push('ID3v2'); }
  if (e - 128 >= 0 && String.fromCharCode(...u8.slice(e - 128, e - 125)) === 'TAG') { e -= 128; rm.push('ID3v1'); }
  return { blob: new Blob([u8.subarray(s, e)], { type: 'audio/mpeg' }), note: `Sin pérdida (el audio no se toca). Quitado: ${rm.join(', ') || 'nada'} (incluye portada y artista).` };
};

/* MP4/MOV: en el mismo lugar, sin recodificar. Pone ceros en coordenadas GPS y renombra ©xyz a free. */
ST.mp4 = async function (file) {
  const rd = async (o, n) => new Uint8Array(await file.slice(o, o + n).arrayBuffer()); let pos = 0, moov = null;
  while (pos + 8 <= file.size) {
    const hd = await rd(pos, 16); const dv = new DataView(hd.buffer); let size = dv.getUint32(0); const type = String.fromCharCode(...hd.slice(4, 8));
    if (size === 1) size = Number(dv.getBigUint64(8)); else if (size === 0) size = file.size - pos;
    if (type === 'moov') { moov = [pos, pos + size]; break; } if (size < 8) break; pos += size;
  }
  if (!moov) throw new Error('No encontré el bloque moov (¿es MP4/MOV?)');
  const m = await rd(moov[0], moov[1] - moov[0]); let n = 0;
  for (let i = 4; i + 4 <= m.length; i++) if (m[i] === 0xA9 && m[i + 1] === 0x78 && m[i + 2] === 0x79 && m[i + 3] === 0x7A) { m[i] = 0x66; m[i + 1] = 0x72; m[i + 2] = 0x65; m[i + 3] = 0x65; n++; }
  for (let i = 4; i + 4 <= m.length; i++) if (m[i] === 0x6C && m[i + 1] === 0x6F && m[i + 2] === 0x63 && m[i + 3] === 0x69 && m[i - 1] >= 0x1B && m[i - 1] < 0x80 && m[i - 2] === 0 && m[i - 3] === 0) { m[i] = 0x66; m[i + 1] = 0x72; m[i + 2] = 0x65; m[i + 3] = 0x65; n++; } // 3GPP 'loci'
  const txt = new TextDecoder('latin1').decode(m); const re = /[+-]\d{1,2}\.\d{2,}[+-]\d{1,3}\.\d{2,}(?:[+-]\d+(?:\.\d+)?)?\/?/g; let r;
  while ((r = re.exec(txt))) { for (let j = 0; j < r[0].length; j++) { const c = m[r.index + j]; if (c >= 0x31 && c <= 0x39) m[r.index + j] = 0x30; } n++; }
  return { blob: new Blob([file.slice(0, moov[0]), m, file.slice(moov[1])], { type: file.type || 'video/mp4' }), note: `Sin recodificar (misma calidad y tamaño). Coordenadas GPS borradas: ${n} lugar(es). Ojo: fecha, modelo y otros datos del video NO se quitan en esta versión.` };
};

const MIN_CORE = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"></cp:coreProperties>';
const MIN_APP = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"></Properties>';
const MIN_CUS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties"></Properties>';
ST.office = async function (file) {
  await loadScript('vendor/jszip.min.js'); const zip = await JSZip.loadAsync(file); const rm = [];
  if (zip.file('docProps/core.xml')) { zip.file('docProps/core.xml', MIN_CORE); rm.push('autor y fechas'); }
  if (zip.file('docProps/app.xml')) { zip.file('docProps/app.xml', MIN_APP); rm.push('empresa/programa/tiempo de edición'); }
  if (zip.file('docProps/custom.xml')) { zip.file('docProps/custom.xml', MIN_CUS); rm.push('propiedades personalizadas'); }
  const th = Object.keys(zip.files).filter(n => /^docProps\/thumbnail\./i.test(n));
  if (th.length && zip.file('_rels/.rels')) { let x = await zip.file('_rels/.rels').async('string'); x = x.replace(/<Relationship [^>]*thumbnail[^>]*\/>/gi, ''); zip.file('_rels/.rels', x); th.forEach(n => zip.remove(n)); rm.push('miniatura'); }
  if (zip.file('meta.xml')) { zip.file('meta.xml', '<?xml version="1.0" encoding="UTF-8"?><office:document-meta xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" office:version="1.2"><office:meta/></office:document-meta>'); rm.push('meta.xml'); }
  let au = 0;
  for (const n of Object.keys(zip.files).filter(n => /^word\/(document|comments)\.xml$/.test(n))) { let x = await zip.file(n).async('string'); const y = x.replace(/ w:author="[^"]*"/g, () => { au++; return ' w:author="Anónimo"'; }); if (y !== x) zip.file(n, y); }
  if (au) rm.push(`${au} nombre(s) de autor en cambios/comentarios`);
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: file.type || undefined });
  return { blob, note: `Reescrito el archivo sin: ${rm.join(', ') || 'nada que quitar'}. El contenido (texto/hojas) no cambia.` };
};

/* Re-exportar con canvas: quita TODO (EXIF, ICC, etc.). Pierde un poco de calidad en JPEG/WebP. */
ST.canvas = async function (file, fmt = 'image/jpeg', q = 0.95) {
  const bmp = await createImageBitmap(file).catch(() => { throw new Error('Este navegador no puede decodificar este formato (HEIC/RAW/TIFF suelen fallar en Chrome). Prueba con la limpieza sin pérdida o convierte la imagen primero.'); });
  const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; const x = c.getContext('2d');
  if (fmt === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
  x.drawImage(bmp, 0, 0); const blob = await new Promise(r => c.toBlob(r, fmt, q));
  return { blob, note: `Re-exportado desde cero con canvas (${fmt.split('/')[1].toUpperCase()}${fmt === 'image/png' ? '' : ' calidad ' + Math.round(q * 100) + '%'}). No queda NINGÚN metadato; la orientación ya viene aplicada a los píxeles.` };
};

ST.available = function (E) {
  const L = E.sniff.label, o = [];
  if (L === 'JPEG') o.push({ id: 'jpeg', label: 'Limpiar sin pérdida (JPEG)', rec: true });
  if (L === 'PNG') o.push({ id: 'png', label: 'Limpiar sin pérdida (PNG)', rec: true });
  if (L === 'WebP') o.push({ id: 'webp', label: 'Limpiar sin pérdida (WebP)', rec: true });
  if (E.sniff.kind === 'audio' && L === 'MP3') o.push({ id: 'mp3', label: 'Quitar ID3 y portada (MP3)', rec: true });
  if (/^(MP4|MOV)/.test(L)) o.push({ id: 'mp4', label: 'Borrar GPS del video (sin recodificar)', rec: true });
  if (E.officeKind && /Word|Excel|PowerPoint|OpenDocument/.test(E.officeKind)) o.push({ id: 'office', label: 'Quitar autor/empresa/fechas del documento', rec: true });
  if (E.sniff.kind === 'image') o.push({ id: 'canvas', label: 'Re-exportar limpia (canvas, JPEG)', rec: !o.length });
  return o;
};
ST.run = async function (id, E, opt = {}) {
  const f = E.file;
  const r = id === 'jpeg' ? await ST.jpeg(f, { keepOrientation: opt.keepOrientation !== false, keepIcc: !!opt.keepIcc }) : id === 'png' ? await ST.png(f) : id === 'webp' ? await ST.webp(f) : id === 'mp3' ? await ST.mp3(f) : id === 'mp4' ? await ST.mp4(f) : id === 'office' ? await ST.office(f) : await ST.canvas(f, 'image/jpeg', 0.95);
  const ext = id === 'canvas' ? 'jpg' : (f.name.split('.').pop() || 'bin'); const base = f.name.replace(/\.[^.]+$/, '');
  r.name = `${base}_limpio.${ext}`; return r;
};
