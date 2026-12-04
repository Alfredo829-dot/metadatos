'use strict';
/* Extracción de metadatos 100% local. Cada analyzer devuelve grupos [{id,title,icon,rows:[[k,v]]}] */
const MD = {};
MD.dec = new TextDecoder('utf-8', { fatal: false });

/* ---------- Tipo real por magic bytes ---------- */
MD.sniff = function (u8, name) {
  const s = (a, b) => String.fromCharCode(...u8.slice(a, b));
  const ext = (name.split('.').pop() || '').toLowerCase();
  const T = (kind, label, mime, exts) => ({ kind, label, mime, exts });
  if (u8[0] === 0xFF && u8[1] === 0xD8 && u8[2] === 0xFF) return T('image', 'JPEG', 'image/jpeg', ['jpg', 'jpeg', 'jpe', 'jfif']);
  if (s(1, 4) === 'PNG') return T('image', 'PNG', 'image/png', ['png']);
  if (s(0, 3) === 'GIF') return T('image', 'GIF', 'image/gif', ['gif']);
  if (s(0, 4) === 'RIFF' && s(8, 12) === 'WEBP') return T('image', 'WebP', 'image/webp', ['webp']);
  if (s(0, 4) === 'RIFF' && s(8, 12) === 'WAVE') return T('audio', 'WAV', 'audio/wav', ['wav']);
  if (s(0, 4) === 'RIFF' && s(8, 11) === 'AVI') return T('video', 'AVI', 'video/x-msvideo', ['avi']);
  if (s(4, 8) === 'ftyp') {
    const b = s(8, 12);
    if (/^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)/.test(b)) return T('image', 'HEIC/HEIF', 'image/heic', ['heic', 'heif', 'hif']);
    if (b === 'avif' || b === 'avis') return T('image', 'AVIF', 'image/avif', ['avif']);
    if (b === 'crx ') return T('image', 'Canon CR3 (RAW)', 'image/x-canon-cr3', ['cr3']);
    if (/^M4A|^M4B/.test(b)) return T('audio', 'M4A (AAC/ALAC)', 'audio/mp4', ['m4a', 'm4b']);
    if (b === 'qt  ') return T('video', 'MOV (QuickTime)', 'video/quicktime', ['mov']);
    if (b === '3gp4' || b.startsWith('3gp')) return T('video', '3GP', 'video/3gpp', ['3gp']);
    return T('video', 'MP4 (' + b.trim() + ')', 'video/mp4', ['mp4', 'm4v', 'mov', 'm4a']);
  }
  if (u8[0] === 0x1A && u8[1] === 0x45 && u8[2] === 0xDF && u8[3] === 0xA3) return T('video', 'Matroska / WebM', 'video/x-matroska', ['mkv', 'webm', 'mka']);
  if ((u8[0] === 0x49 && u8[1] === 0x49 && u8[2] === 0x2A && u8[3] === 0) || (u8[0] === 0x4D && u8[1] === 0x4D && u8[2] === 0 && u8[3] === 0x2A)) {
    if (u8[8] === 0x43 && u8[9] === 0x52) return T('image', 'Canon CR2 (RAW)', 'image/x-canon-cr2', ['cr2']);
    const raw = { nef: 'Nikon NEF (RAW)', arw: 'Sony ARW (RAW)', dng: 'Adobe DNG (RAW)', orf: 'Olympus ORF (RAW)', pef: 'Pentax PEF (RAW)', srw: 'Samsung SRW (RAW)', rw2: 'Panasonic RW2 (RAW)', nrw: 'Nikon NRW (RAW)', raf: 'Fuji RAF (RAW)' };
    if (raw[ext]) return T('image', raw[ext] + ' · base TIFF', 'image/tiff', [ext]);
    return T('image', 'TIFF', 'image/tiff', ['tif', 'tiff']);
  }
  if (s(0, 4) === 'IIRO' || s(0, 4) === 'IIRS') return T('image', 'Olympus ORF (RAW)', 'image/x-olympus-orf', ['orf']);
  if (s(0, 4) === 'IIU\0') return T('image', 'Panasonic RW2 (RAW)', 'image/x-panasonic-rw2', ['rw2']);
  if (s(0, 15) === 'FUJIFILMCCD-RAW') return T('image', 'Fuji RAF (RAW)', 'image/x-fuji-raf', ['raf']);
  if (s(0, 2) === 'BM') return T('image', 'BMP', 'image/bmp', ['bmp']);
  if (s(0, 4) === 'fLaC') return T('audio', 'FLAC', 'audio/flac', ['flac']);
  if (s(0, 4) === 'OggS') return T('audio', 'OGG', 'audio/ogg', ['ogg', 'oga', 'opus', 'ogv']);
  if (s(0, 3) === 'ID3' || (u8[0] === 0xFF && (u8[1] & 0xE0) === 0xE0)) return T('audio', 'MP3', 'audio/mpeg', ['mp3', 'mp2']);
  if (s(0, 4) === '%PDF') return T('pdf', 'PDF', 'application/pdf', ['pdf']);
  if (u8[0] === 0x50 && u8[1] === 0x4B && (u8[2] === 3 || u8[2] === 5)) return T('zip', 'ZIP (o docx/xlsx/pptx/odt/apk/jar)', 'application/zip', ['zip', 'docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp', 'apk', 'jar', 'epub']);
  if (u8[0] === 0xD0 && u8[1] === 0xCF && u8[2] === 0x11 && u8[3] === 0xE0) return T('ole', 'Microsoft Office antiguo / Outlook (OLE)', 'application/x-ole-storage', ['doc', 'xls', 'ppt', 'msg']);
  if (s(0, 4) === 'Rar!') return T('archive', 'RAR', 'application/vnd.rar', ['rar']);
  if (s(0, 2) === '7z') return T('archive', '7-Zip', 'application/x-7z-compressed', ['7z']);
  if (u8[0] === 0x1F && u8[1] === 0x8B) return T('archive', 'GZIP', 'application/gzip', ['gz', 'tgz']);
  if (s(0, 2) === 'MZ') return T('exe', 'Ejecutable Windows (EXE/DLL)', 'application/x-msdownload', ['exe', 'dll']);
  if (u8[0] === 0x7F && s(1, 4) === 'ELF') return T('exe', 'Ejecutable ELF', 'application/x-elf', ['elf', 'so']);
  if (s(0, 5) === '<?xml' || s(0, 5).toLowerCase() === '<svg ') return T('text', 'XML / SVG', 'text/xml', ['xml', 'svg']);
  const head = MD.dec.decode(u8.slice(0, 300));
  if (/^<!doctype html|^<html/i.test(head.trim())) return T('text', 'HTML', 'text/html', ['html', 'htm']);
  if (/^(Received|Return-Path|From|Delivered-To|MIME-Version|Message-ID|Date|Subject):/mi.test(head) && ext === 'eml') return T('eml', 'Correo (.eml)', 'message/rfc822', ['eml']);
  if (ext === 'eml' && /^[\w-]+: /m.test(head)) return T('eml', 'Correo (.eml)', 'message/rfc822', ['eml']);
  let printable = 0; for (const b of u8.slice(0, 512)) if (b === 9 || b === 10 || b === 13 || (b >= 32 && b < 127) || b >= 194) printable++;
  if (u8.length && printable / Math.min(u8.length, 512) > 0.97) return T('text', 'Texto plano', 'text/plain', ['txt', 'csv', 'json', 'md', 'log']);
  return T('unknown', 'Desconocido', 'application/octet-stream', []);
};

/* ---------- utilidades de filas ---------- */
MD.val = function (v) {
  if (v == null) return '';
  if (v instanceof Date) return v.toISOString();
  if (v instanceof Uint8Array || (v && v.buffer instanceof ArrayBuffer && v.byteLength != null)) return `[${v.byteLength} bytes] ` + asciiOf(new Uint8Array(v.buffer || v, v.byteOffset || 0, Math.min(v.byteLength, 60)), 60);
  if (Array.isArray(v)) return v.every(x => typeof x !== 'object' || x == null) ? v.join(', ') : JSON.stringify(v);
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
};
MD.flat = function (obj, prefix = '', out = [], depth = 0) {
  if (obj == null) return out;
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? prefix + '.' + k : k;
    if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date) && !(v instanceof Uint8Array) && !ArrayBuffer.isView(v) && depth < 4) MD.flat(v, key, out, depth + 1);
    else out.push([key, MD.val(v)]);
  }
  return out;
};
MD.fixDate = function (s) { // "D:20240131120000+00'00'" -> ISO-like
  const m = /^D:(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?(Z|[+-]\d{2}'?\d{2}'?)?/.exec(s || '');
  if (!m) return s; const tz = m[7] ? m[7].replace(/'/g, '').replace(/^(\d{2})(\d{2})$/, '$1:$2') : '';
  return `${m[1]}-${m[2] || '01'}-${m[3] || '01'} ${m[4] || '00'}:${m[5] || '00'}:${m[6] || '00'} ${tz === 'Z' ? 'UTC' : tz}`.trim();
};

/* ---------- hashes + hex ---------- */
MD.hashes = async function (file) {
  const rows = [];
  await loadScript('vendor/spark-md5.min.js');
  const spark = new SparkMD5.ArrayBuffer(); const CH = 4 * 1024 * 1024;
  for (let o = 0; o < file.size; o += CH) spark.append(await file.slice(o, o + CH).arrayBuffer());
  rows.push(['MD5', spark.end()]);
  if (file.size <= 150 * 1024 * 1024 && crypto.subtle) {
    const buf = await file.arrayBuffer();
    rows.push(['SHA-1', await sha('SHA-1', buf)], ['SHA-256', await sha('SHA-256', buf)]);
  } else rows.push(['SHA-1 / SHA-256', 'Omitidos: archivo mayor a 150 MB (para no tronar la memoria del cel)']);
  return rows;
};

/* ---------- imágenes ---------- */
MD.EXIFR_OPTS = { tiff: true, exif: true, gps: true, interop: true, ifd1: true, makerNote: true, userComment: true, xmp: true, iptc: true, icc: true, jfif: true, ihdr: true, multiSegment: true, mergeOutput: false, sanitize: false, reviveValues: false, translateKeys: true, translateValues: true };
MD.SEG_TITLES = { ifd0: ['EXIF · Imagen principal', '📷'], exif: ['EXIF · Datos de la foto', '📷'], gps: ['GPS', '📍'], interop: ['EXIF · Interoperabilidad', '🔧'], ifd1: ['EXIF · Miniatura (IFD1)', '🖼️'], xmp: ['XMP', '🏷️'], iptc: ['IPTC', '📰'], icc: ['Perfil de color ICC', '🎨'], jfif: ['JFIF', '🧾'], ihdr: ['Cabecera PNG', '🧾'], makerNote: ['MakerNote (fabricante)', '🏭'], tiff: ['TIFF', '📷'] };

MD.pngChunks = async function (file) {
  const u8 = new Uint8Array(await file.slice(0, Math.min(file.size, 8 * 1024 * 1024)).arrayBuffer());
  const dv = new DataView(u8.buffer); const rows = []; let p = 8;
  while (p + 8 <= u8.length) {
    const len = dv.getUint32(p), type = String.fromCharCode(...u8.slice(p + 4, p + 8)); const d = u8.subarray(p + 8, p + 8 + len);
    if (type === 'tEXt') { const i = d.indexOf(0); rows.push([MD.dec.decode(d.slice(0, i)), MD.dec.decode(d.slice(i + 1))]); }
    else if (type === 'iTXt') { const i = d.indexOf(0); const k = MD.dec.decode(d.slice(0, i)); if (d[i + 1] === 0) { let q = i + 3; q = d.indexOf(0, q) + 1; q = d.indexOf(0, q) + 1; rows.push([k, MD.dec.decode(d.slice(q)).slice(0, 3000)]); } else rows.push([k, '[comprimido]']); }
    else if (type === 'zTXt') { const i = d.indexOf(0); rows.push([MD.dec.decode(d.slice(0, i)), '[texto comprimido]']); }
    else if (type === 'eXIf') rows.push(['Chunk eXIf', `${len} bytes (EXIF dentro del PNG)`]);
    else if (type === 'tIME') rows.push(['tIME (última modificación)', `${dv.getUint16(p + 8)}-${d[2]}-${d[3]} ${d[4]}:${d[5]}:${d[6]}`]);
    else if (type === 'pHYs') rows.push(['pHYs', `${dv.getUint32(p + 8)}×${dv.getUint32(p + 12)} px/unidad`]);
    if (type === 'IEND') break; p += 12 + len;
  }
  return rows;
};

MD.imageDims = function (file) {
  return new Promise(res => {
    const url = URL.createObjectURL(file); const im = new Image();
    im.onload = () => { res([im.naturalWidth, im.naturalHeight]); URL.revokeObjectURL(url); };
    im.onerror = () => { res(null); URL.revokeObjectURL(url); }; im.src = url;
  });
};

MD.xmpRows = function (xml) {
  const d = new DOMParser().parseFromString(xml, 'application/xml'); const rows = []; if (d.querySelector('parsererror')) return rows;
  const walk = el => {
    for (const a of el.attributes) if (!/^(xmlns|xml:|rdf:about)/.test(a.name) && a.value) rows.push([a.name.replace(/^[\w]+:/, ''), a.value]);
    for (const c of el.children) { if (c.localName === 'li' || c.localName === 'Seq' || c.localName === 'Bag' || c.localName === 'Alt' || c.localName === 'Description' || c.localName === 'RDF' || c.localName === 'xmpmeta') { if (c.localName === 'li' && !c.children.length && c.textContent.trim()) rows.push([(el.parentElement ? el.parentElement.localName : '') + '[]', c.textContent.trim()]); walk(c); } else if (!c.children.length) { if (c.textContent.trim()) rows.push([c.localName, c.textContent.trim()]); } else walk(c); }
  };
  walk(d.documentElement); return rows;
};
MD.webpParts = async function (file) { // RIFF: EXIF + XMP + ICCP
  const u8 = new Uint8Array(await file.arrayBuffer()); const dv = new DataView(u8.buffer); const o = { chunks: [] }; let p = 12;
  while (p + 8 <= u8.length) { const t = String.fromCharCode(...u8.slice(p, p + 4)); const len = dv.getUint32(p + 4, true); const d = u8.subarray(p + 8, p + 8 + len); o.chunks.push(`${t.trim()} (${len} B)`); if (t === 'EXIF') { o.exif = d[0] === 0x45 && d[1] === 0x78 ? d.subarray(6) : d; } if (t === 'XMP ') o.xmp = new TextDecoder().decode(d); if (t === 'ICCP') o.icc = len; if (t === 'ANIM') o.anim = true; p += 8 + len + (len & 1); }
  return o;
};
MD.analyzeImage = async function (file, E) {
  await loadScript('vendor/exifr.full.umd.js');
  const orig = file; let wp = null;
  if (E.sniff.label === 'WebP') { wp = await MD.webpParts(file); file = new Blob([wp.exif || new Uint8Array(0)]); }
  const groups = []; let seg = null;
  if (wp) groups.push({ id: 'webp', title: 'WebP (estructura)', icon: '🧾', rows: [['Chunks', wp.chunks.join(', ')], ['Animado', wp.anim ? 'Sí' : 'No'], ['Perfil ICC', wp.icc ? wp.icc + ' bytes' : 'No']] });
  try { if (!wp || wp.exif) seg = await exifr.parse(file, MD.EXIFR_OPTS); } catch (e) { E.notes.push('exifr: ' + e.message); }
  if (seg) for (const [k, v] of Object.entries(seg)) {
    if (v == null || typeof v !== 'object') continue;
    const [title, icon] = MD.SEG_TITLES[k] || [k, '🏷️']; let rows = MD.flat(v);
    if (k === 'ifd0' || k === 'exif') rows = rows.filter(r => r[0] !== 'MakerNote');
    if (rows.length) groups.push({ id: k, title, icon, rows });
    if (k === 'exif' && v.MakerNote) {
      const mn = v.MakerNote; const u8 = mn instanceof Uint8Array ? mn : new Uint8Array(mn.buffer || mn);
      const strs = (asciiOf(u8, 4000).match(/[ -~]{5,}/g) || []).slice(0, 12);
      groups.push({ id: 'makernote', title: MD.SEG_TITLES.makerNote[0], icon: '🏭', rows: [['Tamaño', u8.length + ' bytes'], ['Textos legibles dentro', strs.join(' | ') || '(ninguno)'], ['Nota', 'Se detecta y se muestra el texto legible. El decodificado completo de MakerNotes (propietario de cada marca) no está incluido.']] });
    }
  }
  if (wp && wp.xmp) { const xr = MD.xmpRows(wp.xmp); if (xr.length) groups.push({ id: 'xmp', title: 'XMP', icon: '🏷️', rows: xr }); E.facts.xmpPeople = /RegionList|Regions/.test(wp.xmp); }
  const flatAll = seg ? Object.fromEntries(Object.values(seg).filter(x => x && typeof x === 'object').flatMap(o => Object.entries(o))) : {};
  if (wp && wp.xmp) { const t = (/CreatorTool[^>]*>([^<]+)</.exec(wp.xmp) || [])[1]; if (t) flatAll.Software = flatAll.Software || t; }
  E.facts.exif = flatAll;
  try { const ex = await MD.extraExif(file); if (ex.length) { const g0 = groups.find(g => g.id === 'exif'); const have = new Set(g0 ? g0.rows.map(r => r[0]) : []); const vals = new Set(Object.values(flatAll).map(String)); const add = ex.filter(r => !have.has(r[0]) && r[1] && !vals.has(String(r[1]))); if (add.length) { if (g0) g0.rows.push(...add); else groups.push({ id: 'exif', title: MD.SEG_TITLES.exif[0], icon: '📷', rows: add }); } ex.forEach(r => { if (r[1]) flatAll[r[0]] = r[1]; }); } } catch (e) { }
  try { const g = await exifr.gps(file); if (g && isFinite(g.latitude) && isFinite(g.longitude)) { E.gps = { lat: g.latitude, lon: g.longitude, alt: seg && seg.gps && seg.gps.GPSAltitude }; } } catch (e) { }
  if (flatAll.Make || flatAll.Model) E.facts.device = [flatAll.Make, flatAll.Model].filter(Boolean).join(' ');
  E.facts.software = flatAll.Software || (seg && seg.xmp && (seg.xmp.CreatorTool || seg.xmp.creatortool));
  const _sv = new Set(); E.facts.serials = ['BodySerialNumber', 'SerialNumber', 'LensSerialNumber', 'InternalSerialNumber', 'ImageUniqueID', 'CameraSerialNumber'].filter(k => flatAll[k] && !_sv.has(String(flatAll[k])) && _sv.add(String(flatAll[k]))).map(k => `${k}: ${flatAll[k]}`);
  E.facts.owner = flatAll.OwnerName || flatAll.CameraOwnerName || flatAll.Artist || null;
  E.facts.date = flatAll.DateTimeOriginal || flatAll.CreateDate || flatAll.DateTime || null;
  E.facts.xmpPeople = E.facts.xmpPeople || !!(seg && seg.xmp && (seg.xmp.RegionInfo || seg.xmp.Regions || JSON.stringify(seg.xmp).includes('RegionList')));
  E.facts.exifBytes = Object.keys(flatAll).length;
  file = orig;
  if (/\.png$/i.test(file.name) || E.sniff.label === 'PNG') { const r = await MD.pngChunks(file); if (r.length) groups.push({ id: 'pngtxt', title: 'PNG · textos y chunks', icon: '🧾', rows: r }); }
  try { const t = await exifr.thumbnail(file); if (t && t.byteLength) { E.thumb = new Blob([t], { type: 'image/jpeg' }); E.facts.hasThumb = true; } } catch (e) { }
  const d = await MD.imageDims(file); if (d) { E.dims = d; groups.unshift({ id: 'dim', title: 'Imagen (según el navegador)', icon: '🖼️', rows: [['Ancho × alto', `${d[0]} × ${d[1]} px`], ['Megapíxeles', (d[0] * d[1] / 1e6).toFixed(2) + ' MP']] }); }
  else if (!E.thumb) E.notes.push('El navegador no puede mostrar este formato (HEIC/RAW/TIFF suelen no verse en Chrome), pero sí se leen sus metadatos.');
  // trailing data en JPEG (foto en movimiento)
  if (E.sniff.label === 'JPEG') {
    const end = await MD.jpegEnd(file); if (end && end < file.size - 16) { E.facts.trailing = file.size - end; groups.push({ id: 'trail', title: 'Datos extra al final del JPEG', icon: '🎞️', rows: [['Bytes después del fin de la imagen', fmtBytes(file.size - end) + ` (${file.size - end} B)`], ['Qué puede ser', 'Video de «foto en movimiento», segunda imagen (MPF/HDR) u otros datos ocultos.']] }); }
  }
  return groups;
};
MD.extraExif = async function (file) { // etiquetas EXIF que exifr no traduce (serie, lente, dueño)
  const u8 = new Uint8Array(await file.slice(0, 262144).arrayBuffer()); let p = -1;
  for (let i = 0; i < u8.length - 12; i++) if (u8[i] === 0x45 && u8[i + 1] === 0x78 && u8[i + 2] === 0x69 && u8[i + 3] === 0x66 && u8[i + 4] === 0 && u8[i + 5] === 0) { p = i + 6; break; }
  if (p < 0) return [];
  const le = u8[p] === 0x49; const dv = new DataView(u8.buffer, u8.byteOffset + p); const g16 = o => dv.getUint16(o, le), g32 = o => dv.getUint32(o, le);
  const names = { 0xA430: 'CameraOwnerName', 0xA431: 'BodySerialNumber', 0xA433: 'LensMake', 0xA434: 'LensModel', 0xA435: 'LensSerialNumber', 0xA420: 'ImageUniqueID', 0x9286: null };
  const rows = []; try {
    const ifd0 = g32(4); let exifPtr = 0; const n0 = g16(ifd0); for (let i = 0; i < n0; i++) { const e = ifd0 + 2 + i * 12; if (g16(e) === 0x8769) exifPtr = g32(e + 8); }
    if (!exifPtr) return rows; const n = g16(exifPtr);
    for (let i = 0; i < n; i++) { const e = exifPtr + 2 + i * 12, tag = g16(e), type = g16(e + 2), cnt = g32(e + 4); if (names[tag] && type === 2) { const off = cnt > 4 ? g32(e + 8) : e + 8; rows.push([names[tag], new TextDecoder().decode(u8.subarray(p + off, p + off + cnt)).replace(/\0+$/, '')]); } }
  } catch (e) { }
  return rows;
};
MD.jpegEnd = async function (file) { // posición después del primer EOI real
  const u8 = new Uint8Array(await file.arrayBuffer()); let p = 2;
  while (p < u8.length) {
    if (u8[p] !== 0xFF) { p++; continue; }
    const m = u8[p + 1];
    if (m === 0xD9) return p + 2;
    if (m === 0xFF) { p++; continue; }
    if (m === 0xDA) { // scan: buscar siguiente marcador no-RST
      const l = (u8[p + 2] << 8) | u8[p + 3]; p += 2 + l;
      while (p < u8.length) { if (u8[p] === 0xFF && u8[p + 1] !== 0 && !(u8[p + 1] >= 0xD0 && u8[p + 1] <= 0xD7) && u8[p + 1] !== 0xFF) break; p++; }
      continue;
    }
    if ((m >= 0xD0 && m <= 0xD8) || m === 0x01 || m === 0) { p += 2; continue; }
    p += 2 + ((u8[p + 2] << 8) | u8[p + 3]);
  }
  return null;
};

/* ---------- audio ---------- */
MD.analyzeAudio = async function (file, E) {
  await loadScript('vendor/music-metadata.min.js');
  const groups = [];
  try {
    const m = await MusicMetadata.parseBlob(file, { duration: true, skipCovers: false });
    const f = m.format, c = m.common;
    groups.push({ id: 'aud', title: 'Audio (formato)', icon: '🎧', rows: [['Contenedor', f.container], ['Códec', f.codec], ['Perfil', f.codecProfile], ['Duración', f.duration ? fmtDur(f.duration) + ` (${f.duration.toFixed(2)} s)` : null], ['Bitrate', f.bitrate ? Math.round(f.bitrate / 1000) + ' kbps' : null], ['Tasa de bits', f.codecProfile === 'CBR' ? 'CBR' : null], ['Frecuencia de muestreo', f.sampleRate ? f.sampleRate + ' Hz' : null], ['Canales', f.numberOfChannels], ['Bits por muestra', f.bitsPerSample], ['Sin pérdida', f.lossless == null ? null : f.lossless ? 'Sí' : 'No'], ['Tipos de etiqueta', (f.tagTypes || []).join(', ')]].filter(r => r[1] != null && r[1] !== '') });
    const crow = [];
    for (const [k, v] of Object.entries(c)) { if (k === 'picture' || v == null) continue; crow.push([k, MD.val(v)]); }
    if (crow.length) groups.push({ id: 'tags', title: 'Etiquetas (título, artista, álbum…)', icon: '🏷️', rows: crow });
    for (const [type, tags] of Object.entries(m.native || {})) groups.push({ id: 'nat-' + type, title: 'Etiquetas nativas · ' + type, icon: '🏷️', rows: tags.map(t => [t.id, typeof t.value === 'object' && t.value && t.value.data ? `[binario ${t.value.data.length} B]` + (t.value.description ? ' ' + t.value.description : '') : MD.val(t.value)]) });
    if (c.picture && c.picture.length) {
      const p = c.picture[0]; E.cover = new Blob([p.data], { type: p.format || 'image/jpeg' });
      groups.push({ id: 'cover', title: 'Portada incrustada', icon: '🖼️', rows: [['Formato', p.format], ['Tamaño', fmtBytes(p.data.length)], ['Tipo', p.type || '—']] });
    }
    E.facts.audioTags = m.native ? Object.values(m.native).flat().map(t => t.id) : [];
    E.facts.encodedby = c.encodedby || (c.encodersettings) || null;
    E.facts.audioComment = c.comment && c.comment.length ? c.comment.join(' ') : null;
    E.facts.audioArtist = c.artist || null;
    E.facts.durationS = f.duration;
  } catch (e) { E.notes.push('music-metadata: ' + e.message); await MD.analyzeMediaInfo(file, E, groups); }
  return groups;
};

/* ---------- video / mediainfo ---------- */
MD.mediaInfo = null;
MD.getMI = async function () {
  if (!MD.mediaInfo) {
    await loadScript('vendor/mediainfo.min.js');
    MD.mediaInfo = await MediaInfo.mediaInfoFactory({ format: 'object', full: true, locateFile: () => 'vendor/MediaInfoModule.wasm' });
  }
  return MD.mediaInfo;
};
MD.parseISO6709 = function (s) {
  const h = /(\d+(?:\.\d+)?)°\s*([NS])[ ,]+(\d+(?:\.\d+)?)°\s*([EW])/.exec(s || '');
  if (h) return { lat: parseFloat(h[1]) * (h[2] === 'S' ? -1 : 1), lon: parseFloat(h[3]) * (h[4] === 'W' ? -1 : 1) };
  const m = /([+-]\d{1,2}(?:\.\d+)?)([+-]\d{1,3}(?:\.\d+)?)([+-]\d+(?:\.\d+)?)?\/?/.exec(s || '');
  if (!m) return null; const lat = parseFloat(m[1]), lon = parseFloat(m[2]);
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180 || (lat === 0 && lon === 0)) return null;
  return { lat, lon, alt: m[3] ? parseFloat(m[3]) : undefined };
};
MD.analyzeMediaInfo = async function (file, E, groups) {
  const mi = await MD.getMI(); mi.reset();
  const r = await mi.analyzeData(file.size, (size, off) => file.slice(off, off + size).arrayBuffer().then(b => new Uint8Array(b)));
  const tracks = (r && r.media && r.media.track) || [];
  const skip = new Set(['@type', '@typeorder', 'extra', 'StreamOrder', 'ID', 'UniqueID', 'Count', 'StreamCount', 'StreamKindID', 'StreamKindPos', 'FileExtension_Invalid', 'Format_Settings_CABAC', 'CompleteName', 'FolderName', 'FileNameExtension', 'FileName']);
  const names = { General: ['General (contenedor)', '🎬'], Video: ['Video', '🎞️'], Audio: ['Audio', '🔊'], Text: ['Subtítulos', '💬'], Image: ['Imagen', '🖼️'], Menu: ['Capítulos', '📑'], Other: ['Otro', '🧩'] };
  const counts = {};
  for (const t of tracks) {
    const type = t['@type']; counts[type] = (counts[type] || 0) + 1;
    const rows = []; for (const [k, v] of Object.entries(t)) { if (skip.has(k) || v == null || v === '') continue; rows.push([k, MD.val(v)]); }
    if (t.extra) for (const [k, v] of Object.entries(t.extra)) rows.push(['extra.' + k, MD.val(v)]);
    const [title, icon] = names[type] || [type, '🧩'];
    groups.push({ id: 'mi-' + type + counts[type], title: title + (counts[type] > 1 || tracks.filter(x => x['@type'] === type).length > 1 ? ' #' + counts[type] : ''), icon, rows });
    if (type === 'General') {
      E.facts.durationS = parseFloat(t.Duration);
      E.facts.encodedDate = t.Encoded_Date || t.Tagged_Date || t.Recorded_Date;
      E.facts.software = E.facts.software || t.Encoded_Application || t.Writing_Application || t.Encoded_Library;
      const cand = [t.Recorded_Location, t.extra && (t.extra.xyz || t.extra['com.apple.quicktime.location.ISO6709'] || t.extra.location), t.extra && t.extra['com.android.version']].filter(Boolean);
      E.facts.mvDevice = t.extra && (t.extra['com.apple.quicktime.model'] || t.extra['com.apple.quicktime.make'] || t.extra['com.android.manufacturer'] || t.extra['com.android.model']);
      for (const c of cand) { const g = MD.parseISO6709(String(c)); if (g) { E.gps = g; break; } }
    }
    if (type === 'Video' && !E.dims) E.dims = [+t.Width, +t.Height];
  }
  return groups;
};
MD.videoFrame = function (file) {
  return new Promise(res => {
    const v = document.createElement('video'); v.muted = true; v.preload = 'metadata'; v.playsInline = true; const url = URL.createObjectURL(file);
    const done = x => { URL.revokeObjectURL(url); res(x); }; const to = setTimeout(() => done(null), 6000);
    v.onloadedmetadata = () => { v.currentTime = Math.min(1, (v.duration || 2) / 3); };
    v.onseeked = () => { try { const c = document.createElement('canvas'); const s = Math.min(1, 480 / v.videoWidth); c.width = v.videoWidth * s; c.height = v.videoHeight * s; c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); clearTimeout(to); c.toBlob(b => done({ blob: b, w: v.videoWidth, h: v.videoHeight, dur: v.duration }), 'image/jpeg', 0.7); } catch (e) { done(null); } };
    v.onerror = () => { clearTimeout(to); done(null); }; v.src = url;
  });
};
MD.analyzeVideo = async function (file, E) {
  const groups = [];
  try { await MD.analyzeMediaInfo(file, E, groups); } catch (e) { E.notes.push('mediainfo: ' + e.message); }
  const fr = await MD.videoFrame(file);
  if (fr) { E.frame = fr.blob; if (!groups.length) groups.push({ id: 'html5', title: 'Video (según el navegador)', icon: '🎞️', rows: [['Resolución', `${fr.w} × ${fr.h}`], ['Duración', fmtDur(fr.dur)]] }); }
  // GPS por exifr no aplica; buscar ©xyz crudo si mediainfo no lo dio
  if (!E.gps) { const g = await MD.scanMp4Gps(file); if (g) E.gps = g; }
  return groups;
};
MD.scanMp4Gps = async function (file) {
  if (file.size > 400 * 1024 * 1024) return null;
  const parts = [file.slice(0, 2e6), file.slice(Math.max(0, file.size - 2e6))];
  for (const p of parts) { const s = new TextDecoder('latin1').decode(new Uint8Array(await p.arrayBuffer())); const m = /[+-]\d{1,2}\.\d{2,}[+-]\d{1,3}\.\d{2,}(?:[+-]\d+(?:\.\d+)?)?\//.exec(s); if (m) { const g = MD.parseISO6709(m[0]); if (g) return g; } }
  return null;
};

/* ---------- PDF ---------- */
MD.analyzePdf = async function (file, E) {
  const groups = [];
  const buf = new Uint8Array(await file.arrayBuffer());
  const txt = new TextDecoder('latin1').decode(buf.length > 40e6 ? buf.subarray(0, 40e6) : buf);
  const eofs = (txt.match(/%%EOF/g) || []).length;
  const flags = ['/JavaScript', '/JS', '/OpenAction', '/Launch', '/EmbeddedFile', '/AcroForm', '/Encrypt', '/URI'].filter(k => txt.includes(k));
  const pdfjs = await import('../vendor/pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('vendor/pdfjs/pdf.worker.min.mjs', document.baseURI).href;
  const task = pdfjs.getDocument({ data: buf.slice(), isEvalSupported: false }); const doc = await task.promise;
  const md = await doc.getMetadata().catch(() => ({}));
  const info = md.info || {};
  const ir = [];
  for (const k of ['Title', 'Author', 'Subject', 'Keywords', 'Creator', 'Producer']) if (info[k]) ir.push([k === 'Creator' ? 'Creator (programa que lo creó)' : k === 'Producer' ? 'Producer (programa que lo exportó)' : k, info[k]]);
  for (const k of ['CreationDate', 'ModDate']) if (info[k]) ir.push([k, MD.fixDate(info[k])]);
  ir.push(['Páginas', doc.numPages], ['Versión PDF', info.PDFFormatVersion || '—'], ['Formularios (AcroForm)', info.IsAcroFormPresent ? 'Sí' : 'No'], ['XFA', info.IsXFAPresent ? 'Sí' : 'No'], ['Cifrado', flags.includes('/Encrypt') ? 'Sí' : 'No'], ['Veces que se guardó (%%EOF)', eofs + (eofs > 1 ? ' → hay versiones anteriores del contenido dentro del archivo' : '')]);
  for (const [k, v] of Object.entries(info.Custom || {})) ir.push(['Personalizado · ' + k, MD.val(v)]);
  if (flags.length) ir.push(['Marcas internas', flags.join(' ') + (flags.some(f => ['/JavaScript', '/JS', '/Launch', '/OpenAction'].includes(f)) ? ' ⚠ puede ejecutar acciones' : '')]);
  groups.push({ id: 'pdfinfo', title: 'Documento PDF', icon: '📄', rows: ir });
  if (md.metadata) { try { const all = md.metadata.getAll(); const rows = MD.flat(all); if (rows.length) groups.push({ id: 'xmp', title: 'XMP del PDF', icon: '🏷️', rows }); } catch (e) { } }
  E.facts.pdf = { author: info.Author, creator: info.Creator, producer: info.Producer, created: info.CreationDate, mod: info.ModDate, eofs, js: flags.some(f => ['/JavaScript', '/JS', '/Launch'].includes(f)), pages: doc.numPages };
  try { const pg = await doc.getPage(1); const vp = pg.getViewport({ scale: 0.5 }); const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), canvas: c, viewport: vp }).promise; E.frame = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.7)); } catch (e) { }
  try { task.destroy(); } catch (e) { }
  return groups;
};

/* ---------- Office / ZIP ---------- */
MD.xmlRows = function (xml, map) {
  const d = new DOMParser().parseFromString(xml, 'application/xml'); const rows = []; if (d.querySelector('parsererror')) return rows;
  for (const el of d.documentElement.children) { const n = el.localName; const t = el.textContent.trim(); if (t === '') continue; rows.push([(map && map[n]) ? map[n] + ' (' + n + ')' : n, t]); }
  return rows;
};
MD.CORE = { creator: 'Autor', lastModifiedBy: 'Última modificación por', created: 'Creado', modified: 'Modificado', revision: 'Revisión', lastPrinted: 'Última impresión', title: 'Título', subject: 'Asunto', keywords: 'Palabras clave', description: 'Comentarios', category: 'Categoría', contentStatus: 'Estado', language: 'Idioma' };
MD.APP = { Application: 'Programa', AppVersion: 'Versión del programa', Company: 'Empresa', Manager: 'Gerente', TotalTime: 'Tiempo total de edición (min)', Pages: 'Páginas', Words: 'Palabras', Characters: 'Caracteres', Lines: 'Líneas', Paragraphs: 'Párrafos', Template: 'Plantilla', DocSecurity: 'Seguridad', Slides: 'Diapositivas', Notes: 'Notas', HiddenSlides: 'Diapositivas ocultas', HyperlinkBase: 'Base de hipervínculos', ScaleCrop: 'ScaleCrop', LinksUpToDate: 'Vínculos al día' };
MD.analyzeZipLike = async function (file, E) {
  await loadScript('vendor/jszip.min.js');
  const zip = await JSZip.loadAsync(file); const names = Object.keys(zip.files); const groups = [];
  const ct = zip.file('[Content_Types].xml') ? await zip.file('[Content_Types].xml').async('string') : '';
  let kind = null;
  if (/wordprocessingml/.test(ct) && zip.file('word/document.xml')) kind = 'Word (.docx)';
  else if (/spreadsheetml/.test(ct)) kind = 'Excel (.xlsx)'; else if (/presentationml/.test(ct)) kind = 'PowerPoint (.pptx)';
  else if (zip.file('mimetype')) { const mt = await zip.file('mimetype').async('string'); kind = 'OpenDocument (' + mt.trim() + ')'; }
  else if (zip.file('AndroidManifest.xml')) kind = 'APK de Android'; else if (zip.file('META-INF/MANIFEST.MF')) kind = 'JAR / Java';
  E.officeKind = kind;
  if (kind && /Word|Excel|PowerPoint/.test(kind)) {
    const core = zip.file('docProps/core.xml'), app = zip.file('docProps/app.xml'), cus = zip.file('docProps/custom.xml');
    const cr = core ? MD.xmlRows(await core.async('string'), MD.CORE) : []; const ar = app ? MD.xmlRows(await app.async('string'), MD.APP) : [];
    groups.push({ id: 'core', title: 'Propiedades del documento (core.xml)', icon: '👤', rows: [['Tipo', kind], ...cr] });
    if (ar.length) groups.push({ id: 'app', title: 'Aplicación (app.xml)', icon: '🧩', rows: ar.filter(r => r[1].length < 600) });
    if (cus) { const rr = []; const d = new DOMParser().parseFromString(await cus.async('string'), 'application/xml'); for (const p of d.getElementsByTagName('property')) rr.push([p.getAttribute('name'), p.textContent.trim()]); if (rr.length) groups.push({ id: 'cus', title: 'Propiedades personalizadas', icon: '🏷️', rows: rr }); }
    const o = {}; cr.forEach(([k, v]) => { o[k.replace(/ \(.*/, '')] = v; }); ar.forEach(([k, v]) => { o[k.replace(/ \(.*/, '')] = v; });
    const flag = [];
    let trk = false, authors = new Set();
    for (const n of names.filter(n => /^word\/(document|comments)\.xml$/.test(n))) { const x = await zip.file(n).async('string'); if (/<w:(ins|del) /.test(x)) trk = true; for (const m of x.matchAll(/w:author="([^"]*)"/g)) authors.add(m[1]); }
    const media = names.filter(n => /\/media\//.test(n)); const hasComments = names.some(n => /comments/i.test(n) && /\.xml$/.test(n));
    flag.push(['Imágenes/medios incrustados', media.length], ['Comentarios', hasComments ? 'Sí' : 'No'], ['Cambios con control de cambios', trk ? 'Sí' : 'No'], ['Autores en cambios/comentarios', [...authors].join(', ') || '—'], ['Macros (vbaProject)', names.some(n => /vbaProject/.test(n)) ? 'Sí ⚠' : 'No'], ['Miniatura incluida', names.some(n => /thumbnail/i.test(n)) ? 'Sí' : 'No']);
    groups.push({ id: 'doccontent', title: 'Contenido oculto', icon: '🔎', rows: flag });
    E.facts.doc = { author: o['Autor'], lastBy: o['Última modificación por'], company: o['Empresa'], app: o['Programa'], created: o['Creado'], modified: o['Modificado'], revision: o['Revisión'], editMin: o['Tiempo total de edición (min)'], trk, authors: [...authors], comments: hasComments, macros: names.some(n => /vbaProject/.test(n)), template: o['Plantilla'] };
  } else if (kind && /OpenDocument/.test(kind) && zip.file('meta.xml')) {
    const d = new DOMParser().parseFromString(await zip.file('meta.xml').async('string'), 'application/xml'); const rows = [];
    const meta = d.getElementsByTagName('office:meta')[0]; if (meta) for (const el of meta.children) { const t = el.textContent.trim(); if (t) rows.push([el.nodeName, t]); else if (el.attributes.length) rows.push([el.nodeName, [...el.attributes].map(a => a.name + '=' + a.value).join(' ')]); }
    groups.push({ id: 'odf', title: 'Propiedades OpenDocument (meta.xml)', icon: '👤', rows });
    const g = k => (rows.find(r => r[0] === k) || [])[1];
    E.facts.doc = { author: g('dc:creator') || g('meta:initial-creator'), lastBy: g('dc:creator'), app: g('meta:generator'), created: g('meta:creation-date'), modified: g('dc:date') };
  }
  const entries = names.filter(n => !zip.files[n].dir);
  const lim = entries.slice(0, 400);
  groups.push({ id: 'zip', title: `Contenido del ZIP (${entries.length} archivos${entries.length > 400 ? ', mostrando 400' : ''})`, icon: '🗜️', rows: lim.map(n => { const z = zip.files[n]; const sz = z._data && z._data.uncompressedSize; const cs = z._data && z._data.compressedSize; return [n, `${fmtBytes(sz)}${cs != null ? ' (comprimido ' + fmtBytes(cs) + ')' : ''} · ${z.date ? z.date.toISOString().slice(0, 19).replace('T', ' ') : ''}${z.comment ? ' · ' + z.comment : ''}`]; }) });
  E.zip = zip; return groups;
};

/* ---------- texto / HTML ---------- */
MD.analyzeText = async function (file, E) {
  const t = await file.slice(0, 200000).text(); const rows = [['Líneas (primeros 200 KB)', t.split('\n').length], ['Saltos de línea', /\r\n/.test(t) ? 'Windows (CRLF)' : 'Unix (LF)'], ['BOM UTF-8', t.charCodeAt(0) === 0xFEFF ? 'Sí' : 'No']];
  const mails = [...new Set(t.match(/[\w.+-]+@[\w-]+\.[\w.-]+/g) || [])].slice(0, 20); if (mails.length) rows.push(['Correos dentro del texto', mails.join(', ')]);
  const ips = [...new Set(t.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g) || [])].slice(0, 20); if (ips.length) rows.push(['IPs dentro del texto', ips.join(', ')]);
  return [{ id: 'txt', title: 'Texto', icon: '📝', rows }];
};

/* ---------- análisis principal ---------- */
MD.analyze = async function (file, onStep) {
  const head = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  const sn = MD.sniff(head, file.name);
  const E = { id: Math.random().toString(36).slice(2, 8), file, name: file.name, size: file.size, sniff: sn, groups: [], facts: {}, notes: [], gps: null, thumb: null, cover: null, frame: null, dims: null };
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const extOk = !sn.exts.length || sn.exts.includes(ext) || sn.kind === 'text' || sn.kind === 'unknown';
  E.mismatch = !extOk;
  const gen = [['Nombre', file.name], ['Tamaño', `${fmtBytes(file.size)} (${file.size.toLocaleString('es-MX')} bytes)`], ['Tipo según el navegador (MIME)', file.type || '(vacío)'], ['Tipo REAL (magic bytes)', `${sn.label}  ·  ${sn.mime}`], ['Extensión', ext ? '.' + ext : '(sin extensión)'], ['¿Coincide extensión con contenido?', E.mismatch ? `⚠ NO coincide: el archivo dice .${ext} pero por dentro es ${sn.label}` : 'Sí'], ['Última modificación (la que reporta el cel/PC)', file.lastModified ? new Date(file.lastModified).toLocaleString('es-MX', { hour12: false }) + ' · ' + new Date(file.lastModified).toISOString() : '—'], ['Primeros bytes (hex)', [...head.slice(0, 16)].map(b => b.toString(16).padStart(2, '0')).join(' ')]];
  const extra = [];
  const run = async (label, fn) => { try { onStep && onStep(label); const g = await fn(); if (g) E.groups.push(...g); } catch (e) { console.warn(label, e); E.notes.push(label + ': ' + (e.message || e)); } };
  if (sn.kind === 'image') await run('Leyendo EXIF/IPTC/XMP…', () => MD.analyzeImage(file, E));
  else if (sn.kind === 'audio') { await run('Leyendo etiquetas de audio…', () => MD.analyzeAudio(file, E)); if (/M4A/.test(sn.label)) { /* gps rara vez */ } }
  else if (sn.kind === 'video') await run('Leyendo video (MediaInfo)…', () => MD.analyzeVideo(file, E));
  else if (sn.kind === 'pdf') await run('Leyendo PDF…', () => MD.analyzePdf(file, E));
  else if (sn.kind === 'zip') await run('Abriendo ZIP / Office…', () => MD.analyzeZipLike(file, E));
  else if (sn.kind === 'text' || sn.kind === 'eml') await run('Leyendo texto…', () => MD.analyzeText(file, E));
  else if (sn.kind === 'ole') extra.push(['Nota', 'Formato Office antiguo/Outlook (.doc/.xls/.ppt/.msg): se detecta el tipo, pero sus propiedades internas no se leen en esta versión. Guárdalo como .docx/.xlsx/.pptx o .eml para analizarlo.']);
  else if (sn.kind === 'unknown' || sn.kind === 'exe' || sn.kind === 'archive') { try { const mi = []; await MD.analyzeMediaInfo(file, E, mi); if (mi.length > 1) E.groups.push(...mi); } catch (e) { } }
  E.groups.unshift({ id: 'gen', title: 'Información general del archivo', icon: '📁', rows: [...gen, ...extra] });
  await run('Calculando hashes…', async () => [{ id: 'hash', title: 'Hashes (huella digital)', icon: '🔐', rows: await MD.hashes(file) }]);
  const hx = new Uint8Array(await file.slice(0, 256).arrayBuffer());
  E.hex = hexDump(hx, 256);
  E.groups.push({ id: 'hex', title: 'Vista hexadecimal (primeros 256 bytes)', icon: '🧬', rows: [['hex', E.hex]], pre: true });
  E.groups = E.groups.filter(g => g.rows && g.rows.length);
  E.risks = MD.risks(E);
  return E;
};

/* ---------- resumen de privacidad en español ---------- */
MD.risks = function (E) {
  const f = E.facts, k = { image: 'foto', video: 'video', audio: 'audio', pdf: 'PDF', zip: 'documento', text: 'archivo', eml: 'correo' }[E.sniff.kind] || 'archivo';
  const esta = (k === 'foto' || k === 'PDF' || k === 'correo') ? 'Esta' : 'Este'; const R = [];
  const add = (lvl, icon, txt) => R.push({ lvl, icon, txt });
  if (E.gps) add('alto', '📍', `${esta === 'Esta' ? 'Esta' : 'Este'} ${k} revela DÓNDE se hizo: ${E.gps.lat.toFixed(5)}, ${E.gps.lon.toFixed(5)}${E.gps.alt != null && isFinite(E.gps.alt) ? ' (altitud ' + Math.round(E.gps.alt) + ' m)' : ''}. Cualquiera que reciba el archivo original puede ver el lugar en un mapa.`);
  if (f.device) add('medio', '📱', `Revela tu modelo de cel/cámara: ${f.device}.`);
  if (f.mvDevice) add('medio', '📱', `Revela el dispositivo que grabó: ${f.mvDevice}.`);
  if (f.serials && f.serials.length) add('alto', '🔢', `Incluye número(s) de serie (${f.serials.join('; ')}). Sirve para rastrear la cámara y vincular fotos tuyas entre sí.`);
  if (f.owner) add('alto', '🪪', `Incluye un nombre de dueño/autor: «${f.owner}».`);
  if (f.date || f.encodedDate) add('medio', '🕒', `Muestra fecha y hora exactas: ${f.date || f.encodedDate}.`);
  if (f.software) add('bajo', '🛠️', `Muestra el programa usado: ${String(f.software).slice(0, 80)}.`);
  if (f.hasThumb) add('medio', '🖼️', 'Trae una miniatura incrustada: aunque recortes o tapes la foto, la miniatura puede conservar la imagen original completa.');
  if (f.xmpPeople) add('medio', '🙂', 'Trae regiones/caras o etiquetas de personas en el XMP.');
  if (f.trailing) add('alto', '🎞️', `Tiene ${fmtBytes(f.trailing)} de datos escondidos después de la imagen (puede ser el video de una foto en movimiento).`);
  if (E.mismatch) add('alto', '⚠️', `La extensión no coincide con el contenido real (${E.sniff.label}). Es una técnica común para disfrazar archivos peligrosos.`);
  if (f.doc) {
    const d = f.doc; if (d.author) add('alto', '👤', `Revela que lo escribió «${d.author}»${d.lastBy && d.lastBy !== d.author ? ' y lo guardó por última vez «' + d.lastBy + '»' : ''}.`);
    if (d.company) add('alto', '🏢', `Revela la empresa/organización: «${d.company}».`);
    if (d.app) add('bajo', '🛠️', `Creado con ${d.app}.`);
    if (d.created || d.modified) add('medio', '🕒', `Fechas internas: creado ${d.created || '—'}, modificado ${d.modified || '—'}${d.editMin ? ', ' + d.editMin + ' min de edición' : ''}.`);
    if (d.trk) add('alto', '✏️', 'Tiene cambios con control de cambios: se puede ver texto borrado y quién lo editó.');
    if (d.comments) add('medio', '💬', 'Tiene comentarios incrustados.');
    if (d.macros) add('alto', '⚠️', 'Contiene macros (VBA): pueden ejecutar código. Ábrelo solo si confías.');
  }
  if (f.pdf) {
    const p = f.pdf; if (p.author) add('alto', '👤', `El PDF revela autor: «${p.author}».`);
    if (p.creator || p.producer) add('bajo', '🛠️', `Hecho con ${[p.creator, p.producer].filter(Boolean).join(' / ')}.`);
    if (p.created || p.mod) add('medio', '🕒', `Fechas: creado ${MD.fixDate(p.created) || '—'}, modificado ${MD.fixDate(p.mod) || '—'}.`);
    if (p.eofs > 1) add('medio', '🗂️', `Se guardó ${p.eofs} veces: puede contener versiones anteriores (texto que creías borrado).`);
    if (p.js) add('alto', '⚠️', 'Tiene JavaScript/acciones automáticas dentro. Sospechoso si no esperabas eso.');
  }
  if (f.audioComment) add('bajo', '💬', 'Trae comentarios en las etiquetas.');
  if (f.encodedby) add('bajo', '🛠️', `Codificado por: ${f.encodedby}.`);
  if (E.cover) add('bajo', '🖼️', 'Trae portada incrustada (puede ser una foto tuya).');
  const lvls = R.map(r => r.lvl); E.level = lvls.includes('alto') ? 'alto' : lvls.includes('medio') ? 'medio' : 'bajo';
  if (!R.length) add('ok', '✅', `No se encontraron datos sensibles obvios en ${esta.toLowerCase()} ${k}.`);
  else if (E.level === 'bajo') add('ok', '✅', 'Riesgo bajo: solo datos técnicos poco sensibles.');
  return R;
};
