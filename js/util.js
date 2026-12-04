'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function fmtBytes(n) {
  if (n == null || isNaN(n)) return '—';
  const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return (i ? n.toFixed(n >= 100 ? 0 : 1) : n) + ' ' + u[i];
}
function fmtDur(s) {
  if (!isFinite(s)) return '—';
  s = Math.round(s); const m = Math.floor(s / 60), x = s % 60, hh = Math.floor(m / 60);
  return (hh ? hh + ':' + String(m % 60).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0');
}
let toastT;
function toast(msg) {
  let t = $('#toast');
  if (!t) { t = h('div', { id: 'toast', role: 'status' }); document.body.append(t); }
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200);
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('Copiado ✓'); }
  catch (e) {
    const ta = h('textarea', { style: 'position:fixed;opacity:0' }); ta.value = text; document.body.append(ta);
    ta.select(); try { document.execCommand('copy'); toast('Copiado ✓'); } catch (_) { toast('No se pudo copiar'); } ta.remove();
  }
}
function downloadBlob(blob, name) {
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
const loaded = {};
function loadScript(src) {
  if (!loaded[src]) loaded[src] = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('No cargó ' + src)); document.head.append(s);
  });
  return loaded[src];
}
function loadCss(href) { document.head.append(h('link', { rel: 'stylesheet', href })); }
async function sha(algo, buf) {
  const d = await crypto.subtle.digest(algo, buf);
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function csvCell(v) { v = String(v ?? ''); return /[",\n\r;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
function asciiOf(u8, max = 120) {
  let s = ''; for (let i = 0; i < Math.min(u8.length, max); i++) { const c = u8[i]; s += c >= 32 && c < 127 ? String.fromCharCode(c) : '.'; }
  return s;
}
function hexDump(u8, n = 256) {
  const out = [];
  for (let i = 0; i < Math.min(u8.length, n); i += 16) {
    const row = u8.slice(i, i + 16);
    out.push(i.toString(16).padStart(6, '0') + '  ' + [...row].map(b => b.toString(16).padStart(2, '0')).join(' ').padEnd(47) + '  ' + asciiOf(row, 16));
  }
  return out.join('\n');
}
