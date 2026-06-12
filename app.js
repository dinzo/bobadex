/* ============================================================
   Bobadex — gotta sip 'em all 🧋
   A tiny, private log of every boba you sip.
   No accounts, no servers: everything lives on this device.
   ============================================================ */
'use strict';

/* ---------------- tiny helpers ---------------- */
const $  = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

const uid = () => (crypto.randomUUID
  ? crypto.randomUUID()
  : 'id-' + Math.random().toString(36).slice(2) + '-' + Date.now());

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function parseISO(iso) {
  const [y, m, d] = String(iso || todayISO()).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}
function fmtDay(iso) {
  const d = parseISO(iso);
  const now = new Date();
  const startOf = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(now) - startOf(d)) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  const opts = { month: 'short', day: 'numeric' };
  if (d.getFullYear() !== now.getFullYear()) opts.year = 'numeric';
  return d.toLocaleDateString('en-US', opts);
}
function monthLabel(iso) {
  return parseISO(iso + '-01').toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function lerpHex(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

/* ---------------- constants ---------------- */
const APP_VERSION = '1.1.0';

const ICE_LEVELS = ['No ice', 'Less ice', 'Regular ice', 'Extra ice'];
const SIZES = ['Small', 'Medium', 'Large'];

const TOPPINGS = [
  { name: 'Boba',         emoji: '⚫' },
  { name: 'Mini boba',    emoji: '🟤' },
  { name: 'Crystal boba', emoji: '🫧' },
  { name: 'Pudding',      emoji: '🍮' },
  { name: 'Grass jelly',  emoji: '🍃' },
  { name: 'Aloe',         emoji: '🌵' },
  { name: 'Red bean',     emoji: '🫘' },
  { name: 'Taro balls',   emoji: '💜' },
  { name: 'Sago',         emoji: '⚪' },
  { name: 'Cheese foam',  emoji: '☁️' },
];

const DRINK_IDEAS = [
  'Classic milk tea', 'Taro milk tea', 'Brown sugar boba milk',
  'Jasmine green tea', 'Matcha latte', 'Oolong milk tea',
  'Thai tea', 'Mango green tea', 'Wintermelon tea', 'Strawberry milk',
];

const RATINGS = {
  loved: { face: '😍', word: 'Loved it' },
  okay:  { face: '🙂', word: 'Just fine' },
  nope:  { face: '😕', word: 'Not for me' },
};

const AVATAR_COLORS = ['#A07BD8', '#E2647F', '#56987A', '#D89B3D', '#5E8FC9', '#C96F5E', '#8B72C9', '#3FA6A0'];

const DRINK_EMOJI = [
  [/taro|ube/i, '💜'], [/matcha/i, '🍵'], [/strawberry/i, '🍓'], [/mango/i, '🥭'],
  [/peach/i, '🍑'], [/lychee/i, '🩷'], [/passion ?fruit/i, '🍹'], [/thai/i, '🧡'],
  [/coffee|latte|mocha|espresso|dirty/i, '☕'], [/lemon|yuzu|citrus/i, '🍋'],
  [/winter ?melon/i, '🍈'], [/honeydew|melon/i, '🍈'], [/coconut/i, '🥥'],
  [/chocolate|cocoa/i, '🍫'], [/grape/i, '🍇'], [/watermelon/i, '🍉'],
  [/banana/i, '🍌'], [/avocado/i, '🥑'], [/sesame/i, '🖤'], [/brown sugar|tiger/i, '🐯'],
  [/slush|smoothie|frost/i, '🍧'], [/jasmine|green tea|oolong/i, '🍃'], [/fruit/i, '🍊'],
];

function drinkEmoji(name) {
  for (const [re, e] of DRINK_EMOJI) if (re.test(name || '')) return e;
  return '🧋';
}
function avatarColor(name) {
  let h = 0;
  for (const ch of String(name || '')) h = (h * 31 + ch.codePointAt(0)) % 9973;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

/* ---------------- storage ---------------- */
const KEY = 'bobadex-v1';
const BAK = 'bobadex-v1-bak';
const BAK_DATE = 'bobadex-v1-bak-date';

function defaultState() {
  return { version: 1, name: '', shops: [], checkins: [], customToppings: [], hintDismissed: false };
}

let state = loadState();

function loadState() {
  // 'boba-diary-*' are this app's pre-rename keys; read them as a fallback
  for (const key of [KEY, BAK, 'boba-diary-v1', 'boba-diary-v1-bak']) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.shops) && Array.isArray(parsed.checkins)) {
        return { ...defaultState(), ...parsed };
      }
    } catch { /* try the next one */ }
  }
  return defaultState();
}

function saveState() {
  try {
    // once a day, stash yesterday's data as a fallback copy before overwriting
    const today = todayISO();
    if (localStorage.getItem(BAK_DATE) !== today) {
      const current = localStorage.getItem(KEY);
      if (current) localStorage.setItem(BAK, current);
      localStorage.setItem(BAK_DATE, today);
    }
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    toast('Hmm, saving failed — storage may be full 😢');
  }
}

/* ---------------- photo storage (IndexedDB) ----------------
   Photos are too big for localStorage, so they live in IndexedDB,
   keyed by the sip's id. The sip record just carries `photo: true`. */
let _dbPromise;
function photoStore(mode) {
  _dbPromise ??= new Promise((res, rej) => {
    const req = indexedDB.open('bobadex', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('photos');
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
  return _dbPromise.then((db) => db.transaction('photos', mode).objectStore('photos'));
}
const idbReq = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const photoDB = {
  async put(id, blob) { return idbReq((await photoStore('readwrite')).put(blob, id)); },
  async get(id)       { return idbReq((await photoStore('readonly')).get(id)); },
  async del(id)       { return idbReq((await photoStore('readwrite')).delete(id)); },
  async clear()       { return idbReq((await photoStore('readwrite')).clear()); },
};

const photoURLs = new Map(); // checkin id -> object URL (session cache)
async function photoURL(id) {
  if (photoURLs.has(id)) return photoURLs.get(id);
  try {
    const blob = await photoDB.get(id);
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    photoURLs.set(id, url);
    return url;
  } catch { return null; }
}
function dropPhotoURL(id) {
  const url = photoURLs.get(id);
  if (url) { URL.revokeObjectURL(url); photoURLs.delete(id); }
}
function dropAllPhotoURLs() {
  for (const url of photoURLs.values()) URL.revokeObjectURL(url);
  photoURLs.clear();
}
async function deletePhoto(id) {
  dropPhotoURL(id);
  try { await photoDB.del(id); } catch { /* photo cleanup is best-effort */ }
}

/* shrink a photo so storage & backups stay small (~150-300 KB each) */
async function shrinkImage(file, maxSide = 1280) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.82));
    return blob || file;
  } catch {
    return file; // worst case: store the original
  } finally {
    URL.revokeObjectURL(url);
  }
}

const blobToDataURL = (blob) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(r.result);
  r.onerror = () => rej(r.error);
  r.readAsDataURL(blob);
});

/* full-screen photo viewer (polaroid style) */
async function showPhoto(id, caption = '') {
  const url = await photoURL(id);
  if (!url) { toast("Hmm, that photo seems to be missing 😢"); return; }
  const dlg = $('#dlg');
  dlg.innerHTML = `
    <div class="dlg-card dlg-photo">
      <img src="${url}" alt="${esc(caption || 'Sip photo')}">
      ${caption ? `<p class="ph-caption">${esc(caption)}</p>` : ''}
      <button type="button" class="btn btn-soft" data-close>Close</button>
    </div>`;
  $('[data-close]', dlg).addEventListener('click', () => dlg.close());
  dlg.onclick = (e) => { if (e.target === dlg) dlg.close(); }; // tap outside to close
  dlg.showModal();
}

/* fill in <img> tags for any photo thumbnails in a rendered view */
function hydratePhotos(root) {
  $$('[data-photo]', root).forEach(async (btn) => {
    const url = await photoURL(btn.dataset.photo);
    const img = $('img', btn);
    if (!url || !img) {
      const fallback = document.createElement('div');
      fallback.className = 'sip-emoji';
      fallback.setAttribute('aria-hidden', 'true');
      fallback.textContent = '🧋';
      btn.replaceWith(fallback);
      return;
    }
    img.src = url;
    btn.addEventListener('click', () => showPhoto(btn.dataset.photo, btn.dataset.alt || ''));
  });
}

/* ---------------- location helpers ---------------- */
const hasPin = (s) => typeof s.lat === 'number' && typeof s.lng === 'number';

function distMiles(a, b) {
  const R = 3958.8, toR = (x) => (x * Math.PI) / 180;
  const dLat = toR(b.lat - a.lat), dLng = toR(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const fmtDist = (mi) => (mi < 0.1 ? 'right here!' : mi < 10 ? `${mi.toFixed(1)} mi` : `${Math.round(mi)} mi`);

function getPosition() {
  return new Promise((res, rej) => {
    if (!navigator.geolocation) { rej(new Error('no geolocation')); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => res({ lat: p.coords.latitude, lng: p.coords.longitude }),
      rej,
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  });
}

/* Leaflet loads lazily, only when the map tab is opened */
let _leafletPromise;
function loadLeaflet() {
  _leafletPromise ??= new Promise((res, rej) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'vendor/leaflet/leaflet.css';
    document.head.append(css);
    const s = document.createElement('script');
    s.src = 'vendor/leaflet/leaflet.js';
    s.onload = () => res(window.L);
    s.onerror = () => { _leafletPromise = null; rej(new Error('leaflet failed to load')); };
    document.head.append(s);
  });
  return _leafletPromise;
}

/* ---------------- derived data ---------------- */
const getShop = (id) => state.shops.find((s) => s.id === id);

function sortedCheckins(list) {
  return [...list].sort((a, b) =>
    (b.date || '').localeCompare(a.date || '') ||
    (b.createdAt || '').localeCompare(a.createdAt || ''));
}
const checkinsForShop = (shopId) => sortedCheckins(state.checkins.filter((c) => c.shopId === shopId));
const gotoOrder = (shopId) => checkinsForShop(shopId).find((c) => c.rating === 'loved') || null;

function specsLine(c, { withShop = false } = {}) {
  const parts = [];
  if (withShop) {
    const s = getShop(c.shopId);
    if (s) parts.push(s.name);
  }
  parts.push(`${c.sweetness}% sweet`);
  if (c.ice) parts.push(c.ice.toLowerCase());
  if (c.size) parts.push(c.size.toLowerCase());
  if (c.toppings?.length) parts.push(c.toppings.join(' + ').toLowerCase());
  return parts.join(' · ');
}

/* ---------------- the cup 🧋 (live SVG) ---------------- */
function teaColors(sweetness) {
  const c0 = ['#F6EBD9', '#EDD9BC'], c50 = ['#E7BE8C', '#D9A368'], c100 = ['#CE9450', '#B5763A'];
  const t = Math.max(0, Math.min(100, sweetness));
  if (t <= 50) return [lerpHex(c0[0], c50[0], t / 50), lerpHex(c0[1], c50[1], t / 50)];
  return [lerpHex(c50[0], c100[0], (t - 50) / 50), lerpHex(c50[1], c100[1], (t - 50) / 50)];
}

function hasTopping(draft, re) {
  return (draft.toppings || []).some((t) => re.test(t));
}

function cupSVG(draft, { id = 'cup' } = {}) {
  const [top, bot] = teaColors(draft.sweetness);
  return `
  <svg id="${id}" viewBox="0 0 220 280" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="${id}-tea" x1="0" y1="0" x2="0" y2="1">
        <stop class="tea-top" offset="0" stop-color="${top}"/>
        <stop class="tea-bot" offset="1" stop-color="${bot}"/>
      </linearGradient>
      <clipPath id="${id}-clip">
        <path d="M62,68 L158,68 L149.5,240 C149,247.5 143,252.5 135.5,252.5 L84.5,252.5 C77,252.5 71,247.5 70.5,240 Z"/>
      </clipPath>
    </defs>

    <!-- straw, tucked behind the lid -->
    <g transform="rotate(14 148 64)">
      <rect x="138" y="6" width="21" height="70" rx="10" fill="#A07BD8" stroke="#4A3526" stroke-width="4.5"/>
    </g>

    <!-- cup body -->
    <path d="M58,64 L162,64 L153,242 C152.5,251 145,257 136,257 L84,257 C75,257 67.5,251 67,242 Z"
          fill="rgba(255,253,248,0.6)"/>

    <g clip-path="url(#${id}-clip)">
      <rect class="tea" x="50" y="86" width="120" height="180" fill="url(#${id}-tea)"/>

      <g class="t-foam" ${hasTopping(draft, /cheese foam/i) ? '' : 'display="none"'}>
        <rect x="50" y="86" width="120" height="22" fill="#FFF8E8"/>
        <circle cx="74" cy="108" r="9" fill="#FFF8E8"/><circle cx="96" cy="110" r="10" fill="#FFF8E8"/>
        <circle cx="120" cy="108" r="9" fill="#FFF8E8"/><circle cx="142" cy="110" r="10" fill="#FFF8E8"/>
      </g>

      <g class="ice" fill="rgba(255,255,255,0.62)" stroke="rgba(255,255,255,0.9)" stroke-width="2">
        <rect class="ice-1" x="80" y="96" width="20" height="20" rx="5" transform="rotate(-12 90 106)"/>
        <rect class="ice-2" x="116" y="93" width="20" height="20" rx="5" transform="rotate(9 126 103)"/>
        <rect class="ice-3" x="99" y="110" width="18" height="18" rx="5" transform="rotate(21 108 119)"/>
      </g>

      <g class="t-boba" ${hasTopping(draft, /^boba$/i) ? '' : 'display="none"'} fill="#3A2419">
        <circle class="cup-pearl" cx="80" cy="241" r="7.5"/><circle class="cup-pearl" cx="96" cy="244" r="7.5" style="animation-delay:.4s"/>
        <circle class="cup-pearl" cx="112" cy="241" r="7.5" style="animation-delay:.8s"/><circle class="cup-pearl" cx="128" cy="244" r="7.5" style="animation-delay:.2s"/>
        <circle class="cup-pearl" cx="143" cy="241" r="7.5" style="animation-delay:.6s"/><circle class="cup-pearl" cx="88" cy="228" r="7" style="animation-delay:.5s"/>
        <circle class="cup-pearl" cx="120" cy="228" r="7" style="animation-delay:.1s"/>
      </g>
      <g class="t-miniboba" ${hasTopping(draft, /mini boba/i) ? '' : 'display="none"'} fill="#4A2E1E">
        <circle cx="78" cy="246" r="4.5"/><circle cx="89" cy="243" r="4.5"/><circle cx="100" cy="247" r="4.5"/>
        <circle cx="111" cy="243" r="4.5"/><circle cx="122" cy="247" r="4.5"/><circle cx="133" cy="243" r="4.5"/><circle cx="143" cy="246" r="4.5"/>
      </g>
      <g class="t-crystal" ${hasTopping(draft, /crystal/i) ? '' : 'display="none"'} fill="rgba(255,255,255,0.55)" stroke="rgba(220,203,242,0.95)" stroke-width="2">
        <circle cx="84" cy="240" r="7"/><circle cx="102" cy="244" r="7"/><circle cx="120" cy="240" r="7"/><circle cx="138" cy="244" r="7"/>
      </g>
      <g class="t-pudding" ${hasTopping(draft, /pudding/i) ? '' : 'display="none"'}>
        <rect x="94" y="216" width="32" height="20" rx="6" fill="#F5C361" stroke="#D89B3D" stroke-width="2"/>
      </g>
      <g class="t-jelly" ${hasTopping(draft, /grass jelly/i) ? '' : 'display="none"'} fill="#2E3B26">
        <rect x="76" y="219" width="14" height="14" rx="4" transform="rotate(-10 83 226)"/>
        <rect x="128" y="221" width="14" height="14" rx="4" transform="rotate(12 135 228)"/>
        <rect x="103" y="237" width="13" height="13" rx="4" transform="rotate(-18 109 243)"/>
      </g>
      <g class="t-aloe" ${hasTopping(draft, /aloe/i) ? '' : 'display="none"'} fill="rgba(216,240,205,0.85)" stroke="rgba(140,180,120,0.9)" stroke-width="1.5">
        <rect x="82" y="222" width="15" height="13" rx="4" transform="rotate(8 89 228)"/>
        <rect x="118" y="224" width="15" height="13" rx="4" transform="rotate(-9 125 230)"/>
      </g>
      <g class="t-redbean" ${hasTopping(draft, /red bean/i) ? '' : 'display="none"'} fill="#7E4444">
        <ellipse cx="86" cy="236" rx="7" ry="5"/><ellipse cx="104" cy="240" rx="7" ry="5"/>
        <ellipse cx="122" cy="236" rx="7" ry="5"/><ellipse cx="138" cy="240" rx="7" ry="5"/>
      </g>
      <g class="t-taroballs" ${hasTopping(draft, /taro balls/i) ? '' : 'display="none"'}>
        <circle cx="86" cy="238" r="7.5" fill="#C3A4EE"/><circle cx="104" cy="242" r="7.5" fill="#E8D7F8"/>
        <circle cx="122" cy="238" r="7.5" fill="#B58FE0"/><circle cx="139" cy="242" r="7.5" fill="#D9C2F2"/>
      </g>
      <g class="t-sago" ${hasTopping(draft, /sago/i) ? '' : 'display="none"'} fill="rgba(255,252,245,0.9)">
        <circle cx="80" cy="248" r="3.5"/><circle cx="90" cy="245" r="3.5"/><circle cx="100" cy="249" r="3.5"/>
        <circle cx="110" cy="245" r="3.5"/><circle cx="120" cy="249" r="3.5"/><circle cx="130" cy="245" r="3.5"/><circle cx="140" cy="248" r="3.5"/>
      </g>

      <!-- % readout inside the cup -->
      <text class="pct" x="110" y="146" text-anchor="middle"
            font-family="'Baloo 2', ui-rounded, system-ui, sans-serif" font-weight="800" font-size="27"
            fill="#FFFDF8" stroke="rgba(95,55,25,0.5)" stroke-width="4.5" paint-order="stroke"
            >${draft.sweetness}%</text>
    </g>

    <!-- face -->
    <g class="face">
      <ellipse cx="78" cy="186" rx="8.5" ry="5" fill="#F2A8BC" opacity="0.85"/>
      <ellipse cx="142" cy="186" rx="8.5" ry="5" fill="#F2A8BC" opacity="0.85"/>
      <g class="eyes-normal">
        <ellipse cx="92" cy="174" rx="6.5" ry="9" fill="#3D2A1E"/>
        <ellipse cx="128" cy="174" rx="6.5" ry="9" fill="#3D2A1E"/>
        <circle cx="90" cy="171" r="2.4" fill="#fff"/><circle cx="126" cy="171" r="2.4" fill="#fff"/>
      </g>
      <g class="eyes-hearts" display="none" fill="#E2647F">
        <path transform="translate(92 174) scale(1.15)" d="M0,-3 C-2,-7.5 -8,-6.5 -8,-1.5 C-8,2.5 -3.5,5.5 0,8.5 C3.5,5.5 8,2.5 8,-1.5 C8,-6.5 2,-7.5 0,-3 Z"/>
        <path transform="translate(128 174) scale(1.15)" d="M0,-3 C-2,-7.5 -8,-6.5 -8,-1.5 C-8,2.5 -3.5,5.5 0,8.5 C3.5,5.5 8,2.5 8,-1.5 C8,-6.5 2,-7.5 0,-3 Z"/>
      </g>
      <g class="eyes-flat" display="none" stroke="#3D2A1E" stroke-width="5" stroke-linecap="round">
        <line x1="86" y1="174" x2="98" y2="174"/><line x1="122" y1="174" x2="134" y2="174"/>
      </g>
      <path class="mouth-smile" d="M100,189 Q110,199 120,189" fill="none" stroke="#3D2A1E" stroke-width="5" stroke-linecap="round"/>
      <path class="mouth-open" display="none" d="M99,187 A11,11 0 0 0 121,187 Z" fill="#3D2A1E"/>
      <line class="mouth-flat" display="none" x1="101" y1="191" x2="119" y2="191" stroke="#3D2A1E" stroke-width="5" stroke-linecap="round"/>
    </g>

    <!-- outline + lid -->
    <path d="M58,64 L162,64 L153,242 C152.5,251 145,257 136,257 L84,257 C75,257 67.5,251 67,242 Z"
          fill="none" stroke="#4A3526" stroke-width="5" stroke-linejoin="round"/>
    <rect x="50" y="54" width="120" height="14" rx="7" fill="#FFF3DF" stroke="#4A3526" stroke-width="4.5"/>
  </svg>`;
}

function updateCup(svg, draft) {
  if (!svg) return;
  const [top, bot] = teaColors(draft.sweetness);
  $('.tea-top', svg)?.setAttribute('stop-color', top);
  $('.tea-bot', svg)?.setAttribute('stop-color', bot);
  const pct = $('.pct', svg);
  if (pct) pct.textContent = `${draft.sweetness}%`;

  const iceCount = Math.max(0, ICE_LEVELS.indexOf(draft.ice));
  [1, 2, 3].forEach((n) => {
    const cube = $(`.ice-${n}`, svg);
    if (cube) cube.style.display = n <= iceCount ? '' : 'none';
  });

  const show = (sel, on) => { const g = $(sel, svg); if (g) on ? g.removeAttribute('display') : g.setAttribute('display', 'none'); };
  show('.t-foam',      hasTopping(draft, /cheese foam/i));
  show('.t-boba',      hasTopping(draft, /^boba$/i));
  show('.t-miniboba',  hasTopping(draft, /mini boba/i));
  show('.t-crystal',   hasTopping(draft, /crystal/i));
  show('.t-pudding',   hasTopping(draft, /pudding/i));
  show('.t-jelly',     hasTopping(draft, /grass jelly/i));
  show('.t-aloe',      hasTopping(draft, /aloe/i));
  show('.t-redbean',   hasTopping(draft, /red bean/i));
  show('.t-taroballs', hasTopping(draft, /taro balls/i));
  show('.t-sago',      hasTopping(draft, /sago/i));

  show('.eyes-normal', draft.rating !== 'loved' && draft.rating !== 'nope');
  show('.eyes-hearts', draft.rating === 'loved');
  show('.eyes-flat',   draft.rating === 'nope');
  show('.mouth-smile', draft.rating !== 'loved' && draft.rating !== 'nope');
  show('.mouth-open',  draft.rating === 'loved');
  show('.mouth-flat',  draft.rating === 'nope');

  if (!reducedMotion()) {
    svg.classList.remove('boing');
    void svg.getBoundingClientRect();
    svg.classList.add('boing');
  }
}

/* ---------------- toast & confetti ---------------- */
function toast(msg) {
  const box = $('#toasts');
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  box.append(t);
  setTimeout(() => {
    t.classList.add('bye');
    setTimeout(() => t.remove(), 350);
  }, 2200);
}

function confetti(fromEl) {
  if (reducedMotion() || !fromEl) return;
  const r = fromEl.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const colors = ['#7A4A2B', '#A07BD8', '#E2647F', '#E9B85C', '#FFF7EC', '#3A2419'];
  for (let i = 0; i < 18; i++) {
    const dot = document.createElement('span');
    dot.className = 'confetti-dot';
    dot.style.background = colors[i % colors.length];
    dot.style.left = cx + 'px';
    dot.style.top = cy + 'px';
    const size = 7 + Math.random() * 8;
    dot.style.width = dot.style.height = size + 'px';
    document.body.append(dot);
    const angle = Math.random() * Math.PI * 2;
    const dist = 70 + Math.random() * 130;
    dot.animate([
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(angle) * dist}px), calc(-50% + ${Math.sin(angle) * dist - 60}px)) scale(0.4)`, opacity: 0 },
    ], { duration: 650 + Math.random() * 350, easing: 'cubic-bezier(0.1, 0.8, 0.3, 1)' }).onfinish = () => dot.remove();
  }
}

/* ---------------- dialogs ---------------- */
function openDialog({ title, body = '', fields = [], buttons, blocksHTML = '', onOpen = null }) {
  return new Promise((resolve) => {
    const dlg = $('#dlg');
    dlg.onclick = null;
    dlg.innerHTML = `
      <form class="dlg-card" method="dialog">
        <h2 id="dlg-title">${esc(title)}</h2>
        ${body ? `<p class="dlg-body">${body}</p>` : ''}
        ${fields.length ? `<div class="dlg-fields">${fields.map((f) => `
          <div>
            <label class="input-label" for="dlgf-${esc(f.name)}">${esc(f.label)}</label>
            ${f.type === 'textarea'
              ? `<textarea class="input" id="dlgf-${esc(f.name)}" name="${esc(f.name)}" rows="3" placeholder="${esc(f.placeholder || '')}">${esc(f.value || '')}</textarea>`
              : `<input class="input" id="dlgf-${esc(f.name)}" name="${esc(f.name)}" type="text" value="${esc(f.value || '')}" placeholder="${esc(f.placeholder || '')}" autocomplete="off">`}
          </div>`).join('')}</div>` : ''}
        ${blocksHTML}
        <div class="dlg-actions">
          ${buttons.map((b) => `<button type="button" class="btn ${b.kind === 'primary' ? 'btn-primary' : b.kind === 'danger' ? 'btn-danger-soft' : 'btn-soft'}" data-value="${esc(b.value)}">${esc(b.label)}</button>`).join('')}
        </div>
      </form>`;

    const finish = (value) => {
      const data = {};
      fields.forEach((f) => { data[f.name] = $(`#dlgf-${f.name}`, dlg)?.value.trim() ?? ''; });
      dlg.close();
      resolve(value === null ? null : { value, data });
    };
    $$('.dlg-actions button', dlg).forEach((b) => {
      b.addEventListener('click', () => finish(b.dataset.value));
    });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); finish(null); }, { once: true });
    dlg.showModal();
    if (onOpen) onOpen(dlg);
    else $('.dlg-fields .input', dlg)?.focus();
  });
}

async function confirmDialog({ title, body, confirmLabel = 'Yes, do it', danger = false }) {
  const res = await openDialog({
    title, body,
    buttons: [
      { label: confirmLabel, value: 'yes', kind: danger ? 'danger' : 'primary' },
      { label: 'Never mind', value: 'no' },
    ],
  });
  return res?.value === 'yes';
}

/* ---------------- router ---------------- */
const ROUTE_DEPTH = { shops: 0, map: 0.3, diary: 0.6, settings: 0.9, shop: 1, new: 2, edit: 2 };
const ROOT_ROUTES = ['shops', 'map', 'diary', 'settings'];
let currentRoute = null;
const scrollMemory = new Map();

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [pathPart, queryPart] = raw.split('?');
  const segs = pathPart.split('/').filter(Boolean);
  const params = new URLSearchParams(queryPart || '');
  const name = segs[0] || 'shops';
  return { name, arg: segs[1] || null, params, key: pathPart || 'shops' };
}

function navigate(hash, { replace = false } = {}) {
  if (replace) {
    history.replaceState(null, '', hash);
    renderRoute();
  } else {
    location.hash = hash;
  }
}

function renderRoute() {
  const route = parseHash();
  const app = $('#app');

  // the last .view is the one on screen; anything before it is a
  // mid-transition ghost (fast double-navigation) — clear those at once
  const views = $$('.view', app);
  const oldView = views[views.length - 1] || null;
  views.slice(0, -1).forEach((v) => {
    try { v._cleanup?.(); } catch { /* best-effort */ }
    v.remove();
  });

  // if a dialog was left open (e.g. swipe-back mid-confirm), close it
  const dlg = $('#dlg');
  if (dlg?.open) dlg.close();

  if (oldView && currentRoute) scrollMemory.set(currentRoute.key, oldView.scrollTop);

  let view;
  switch (route.name) {
    case 'map':      view = viewMap(route); break;
    case 'diary':    view = viewDiary(route); break;
    case 'shop':     view = getShop(route.arg) ? viewShop(route) : viewHome(route); break;
    case 'new':      view = viewForm(route, 'new'); break;
    case 'edit':     view = state.checkins.some((c) => c.id === route.arg) ? viewForm(route, 'edit') : viewHome(route); break;
    case 'settings': view = viewSettings(route); break;
    default:         view = viewHome(route);
  }
  view.classList.add('view');
  view.setAttribute('tabindex', '-1');

  const prevDepth = currentRoute ? (ROUTE_DEPTH[currentRoute.name] ?? 0) : 0;
  const nextDepth = ROUTE_DEPTH[route.name] ?? 0;
  const dir = nextDepth >= prevDepth ? 'fwd' : 'back';

  app.append(view);
  if (oldView) {
    const removeOld = () => {
      if (!oldView.isConnected) return;
      try { oldView._cleanup?.(); } catch { /* view teardown is best-effort */ }
      oldView.remove();
    };
    if (reducedMotion()) {
      removeOld();
    } else {
      view.classList.add(`enter-${dir}`);
      oldView.classList.add(`exit-${dir}`);
      oldView.addEventListener('animationend', removeOld, { once: true });
      setTimeout(removeOld, 450); // safety net
      view.addEventListener('animationend', () => view.classList.remove(`enter-${dir}`), { once: true });
    }
  }

  // tab bar visibility + active state
  const tabbar = $('#tabbar');
  const isRoot = ROOT_ROUTES.includes(route.name);
  tabbar.classList.toggle('hidden', !isRoot);
  $$('#tabbar .tab').forEach((t) => {
    if (t.dataset.tab === route.name) t.setAttribute('aria-current', 'page');
    else t.removeAttribute('aria-current');
  });

  // restore scroll on root tabs
  if (isRoot && scrollMemory.has(route.key)) {
    view.scrollTop = scrollMemory.get(route.key);
  }

  if (oldView) view.focus({ preventScroll: true });
  currentRoute = route;
}

/* ---------------- shared bits ---------------- */
function el(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html.trim();
  return tpl.content.firstElementChild;
}

function backBtn() {
  return `<button class="back-btn" data-action="back" aria-label="Go back">
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
  </button>`;
}

function bindBack(view) {
  $$('[data-action="back"]', view).forEach((b) => b.addEventListener('click', () => {
    if (history.length > 1) history.back();
    else navigate('#/shops');
  }));
}

function ratingBubble(rating) {
  return rating ? `<span class="rating-bubble" title="${esc(RATINGS[rating].word)}">${RATINGS[rating].face}</span>` : '';
}

function sipLeadHTML(c) {
  return c.photo
    ? `<button type="button" class="sip-emoji photo-thumb" data-photo="${esc(c.id)}" data-alt="${esc(c.drink)} · ${esc(fmtDay(c.date))}" aria-label="View photo of ${esc(c.drink)}"><img alt="" loading="lazy"></button>`
    : `<div class="sip-emoji" aria-hidden="true">${drinkEmoji(c.drink)}</div>`;
}

function sipCardHTML(c, { withShop = false, withAgain = true } = {}) {
  const editLabel = `Edit ${c.drink}, ${fmtDay(c.date)}`;
  return `
  <article class="card sip-card">
    ${sipLeadHTML(c)}
    <div class="body">
      <a class="drink stretched" href="#/edit/${esc(c.id)}" aria-label="${esc(editLabel)}">${esc(c.drink)}</a>
      <p class="specs">${esc(specsLine(c, { withShop }))}</p>
      ${c.notes ? `<p class="note">“${esc(c.notes)}”</p>` : ''}
      <p class="when">${esc(fmtDay(c.date))}</p>
      ${withAgain ? `<a class="again-btn" href="#/new?shop=${esc(c.shopId)}&from=${esc(c.id)}"><span aria-hidden="true">↻</span> Same again</a>` : ''}
    </div>
    ${ratingBubble(c.rating)}
  </article>`;
}

/* ---------------- view: home (shops) ---------------- */
function viewHome() {
  const shops = [...state.shops];
  const lastVisit = (s) => checkinsForShop(s.id)[0]?.date || '';
  shops.sort((a, b) => lastVisit(b).localeCompare(lastVisit(a)) || a.name.localeCompare(b.name));

  const totalSips = state.checkins.length;
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const showHint = (isIOS || new URLSearchParams(location.search).has('hint')) && !isStandalone && !state.hintDismissed;

  const view = el(`
  <section aria-label="Your boba shops">
    <header class="home-header">
      <div class="hello">
        <div>
          <h1>bobadex <span aria-hidden="true">🧋</span></h1>
          <p class="sub">${state.name ? `hi ${esc(state.name)} 🤍 ` : ''}${totalSips === 0 ? "gotta sip 'em all!" : `${totalSips} sip${totalSips === 1 ? '' : 's'} logged`}</p>
        </div>
      </div>
    </header>

    ${showHint ? `
    <div class="install-hint">
      <span class="ih-emoji" aria-hidden="true">📲</span>
      <p class="ih-body">Put me on your home screen! Tap <b>Share</b> <span aria-hidden="true">⬆️</span> then <b>“Add to Home Screen”</b> — I'll be a real app.</p>
      <button class="ih-close" data-action="dismiss-hint" aria-label="Dismiss this tip">✕</button>
    </div>` : ''}

    ${shops.length ? `
    <div class="search-wrap">
      <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="m16.5 16.5 4 4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
      <input type="search" class="search-input" id="shop-search" placeholder="Find a shop…" aria-label="Find a shop" autocomplete="off">
      <button class="search-clear" data-action="clear-search" aria-label="Clear search" hidden>✕</button>
    </div>
    <div class="stack" id="shop-list"></div>
    <p class="empty" id="no-match" hidden>No shops match 🫧</p>
    ` : `
    <div class="empty">
      <div class="cup-stage">${cupSVG({ sweetness: 50, ice: 'Regular ice', toppings: ['Boba'], rating: null }, { id: 'cup-empty' })}</div>
      <h2>Your boba adventure starts here!</h2>
      <p>Log your first drink and I'll remember every order — the shop, the sweetness, the toppings, all of it.</p>
      <a class="btn btn-primary" href="#/new" style="display:inline-flex;width:auto;">Log my first sip <span aria-hidden="true">🧋</span></a>
    </div>`}
  </section>`);

  if (shops.length) {
    const list = $('#shop-list', view);
    const noMatch = $('#no-match', view);
    const search = $('#shop-search', view);
    const clearBtn = $('[data-action="clear-search"]', view);

    const renderList = (q = '') => {
      const filtered = shops.filter((s) =>
        (s.name + ' ' + (s.area || '')).toLowerCase().includes(q.toLowerCase()));
      list.innerHTML = filtered.map((s) => {
        const sips = checkinsForShop(s.id);
        const fav = gotoOrder(s.id);
        const last = sips[0];
        return `
        <a class="card shop-card" href="#/shop/${esc(s.id)}">
          <span class="shop-avatar" style="background:${avatarColor(s.name)}" aria-hidden="true">${esc([...s.name][0]?.toUpperCase() || '🧋')}</span>
          <span class="body">
            <span class="name"><span class="txt">${esc(s.name)}</span>${fav ? ' <span aria-label="has a loved order">💖</span>' : ''}</span>
            ${s.area ? `<span class="meta">${esc(s.area)}</span>` : ''}
            ${last ? `<span class="last">${RATINGS[last.rating]?.face || '🧋'} ${esc(last.drink)} · ${esc(fmtDay(last.date))}</span>` : ''}
          </span>
          <span class="count"><b>${sips.length}</b><small>sip${sips.length === 1 ? '' : 's'}</small></span>
        </a>`;
      }).join('');
      noMatch.hidden = filtered.length > 0;
      clearBtn.hidden = !q;
    };
    renderList();
    search.addEventListener('input', () => renderList(search.value.trim()));
    clearBtn.addEventListener('click', () => { search.value = ''; renderList(); search.focus(); });
  }

  $('[data-action="dismiss-hint"]', view)?.addEventListener('click', () => {
    state.hintDismissed = true;
    saveState();
    $('.install-hint', view).remove();
  });

  return view;
}

/* ---------------- view: diary (timeline) ---------------- */
function viewDiary() {
  const sips = sortedCheckins(state.checkins);
  const thisMonth = todayISO().slice(0, 7);
  const monthCount = sips.filter((c) => (c.date || '').startsWith(thisMonth)).length;

  const view = el(`
  <section aria-label="Your boba diary">
    <header class="home-header">
      <div class="hello">
        <div>
          <h1>the diary <span aria-hidden="true">📖</span></h1>
          <p class="sub">every sip, remembered</p>
        </div>
      </div>
    </header>

    <div class="stats-strip" role="group" aria-label="Your stats">
      <div class="stat"><b>${state.checkins.length}</b><small>sips</small></div>
      <div class="stat"><b>${state.shops.length}</b><small>shops</small></div>
      <div class="stat"><b>${monthCount}</b><small>this month</small></div>
    </div>

    ${sips.length ? `
    <div class="search-wrap">
      <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="m16.5 16.5 4 4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
      <input type="search" class="search-input" id="diary-search" placeholder="Search drinks, shops, notes…" aria-label="Search your diary" autocomplete="off">
      <button class="search-clear" data-action="clear-search" aria-label="Clear search" hidden>✕</button>
    </div>
    <div id="diary-list"></div>
    <p class="empty" id="no-match" hidden>Nothing matches 🫧</p>
    ` : `
    <div class="empty">
      <div class="cup-stage">${cupSVG({ sweetness: 75, ice: 'Less ice', toppings: ['Boba'], rating: 'loved' }, { id: 'cup-empty-d' })}</div>
      <h2>No sips yet!</h2>
      <p>Once you start logging, this page becomes the story of your boba life.</p>
      <a class="btn btn-primary" href="#/new" style="display:inline-flex;width:auto;">Log a sip <span aria-hidden="true">🧋</span></a>
    </div>`}
  </section>`);

  if (sips.length) {
    const list = $('#diary-list', view);
    const noMatch = $('#no-match', view);
    const search = $('#diary-search', view);
    const clearBtn = $('[data-action="clear-search"]', view);

    const renderList = (q = '') => {
      const ql = q.toLowerCase();
      const filtered = sips.filter((c) => {
        const shop = getShop(c.shopId);
        return `${c.drink} ${shop?.name || ''} ${c.notes || ''} ${(c.toppings || []).join(' ')}`.toLowerCase().includes(ql);
      });
      let html = '';
      let lastMonth = '';
      for (const c of filtered) {
        const mk = (c.date || '').slice(0, 7);
        if (mk !== lastMonth) {
          html += `<h2 class="month-label">${esc(monthLabel(mk))}</h2>`;
          lastMonth = mk;
        }
        html += sipCardHTML(c, { withShop: true });
      }
      list.innerHTML = html;
      noMatch.hidden = filtered.length > 0;
      clearBtn.hidden = !q;
      hydratePhotos(list);
    };
    renderList();
    search.addEventListener('input', () => renderList(search.value.trim()));
    clearBtn.addEventListener('click', () => { search.value = ''; renderList(); search.focus(); });
  }

  return view;
}

/* ---------------- view: shop detail ---------------- */
function viewShop(route) {
  const shop = getShop(route.arg);
  const sips = checkinsForShop(shop.id);
  const fav = gotoOrder(shop.id);
  const lovedCount = sips.filter((c) => c.rating === 'loved').length;

  const view = el(`
  <section class="no-tabbar" aria-label="${esc(shop.name)}">
    <header class="page-header">
      ${backBtn()}
      <div class="title">
        <h1>${esc(shop.name)}</h1>
        <p class="crumb">${shop.area ? esc(shop.area) + ' · ' : ''}${sips.length} sip${sips.length === 1 ? '' : 's'}${lovedCount ? ` · ${lovedCount} loved 💖` : ''}</p>
      </div>
      <button class="icon-btn" data-action="edit-shop" aria-label="Edit shop details">
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="m13.5 7.5 3 3" stroke="currentColor" stroke-width="2"/></svg>
      </button>
    </header>

    ${shop.note ? `
    <button class="shop-note" data-action="edit-shop">
      <span class="sn-emoji" aria-hidden="true">📌</span>
      <span><small>Note to self</small>${esc(shop.note)}</span>
    </button>` : `
    <button class="text-btn" data-action="edit-shop" style="margin:-4px 0 2px;">＋ add a note about this place <span class="visually-hidden">(e.g. their 30% sweet tastes like 50%)</span></button>`}

    ${fav ? `
    <div class="goto-card" style="margin-top:12px;">
      <p class="tag"><span aria-hidden="true">⭐</span> your go-to here</p>
      <article class="sip-card" style="position:relative;">
        ${sipLeadHTML(fav)}
        <div class="body">
          <p class="drink">${esc(fav.drink)}</p>
          <p class="specs">${esc(specsLine(fav))}</p>
          ${fav.notes ? `<p class="note">“${esc(fav.notes)}”</p>` : ''}
          <a class="again-btn" href="#/new?shop=${esc(shop.id)}&from=${esc(fav.id)}"><span aria-hidden="true">↻</span> Same again</a>
        </div>
      </article>
    </div>` : ''}

    <a class="btn btn-primary" href="#/new?shop=${esc(shop.id)}" style="margin-top:16px;">Log a sip here <span aria-hidden="true">🧋</span></a>

    <h2 class="section-label" style="margin-top:24px;">every visit <span aria-hidden="true">🗓️</span></h2>
    <div class="stack">
      ${sips.map((c) => sipCardHTML(c)).join('') || '<p class="empty" style="padding:18px;">Nothing logged yet — fix that! 😉</p>'}
    </div>
  </section>`);

  bindBack(view);
  hydratePhotos(view);

  $$('[data-action="edit-shop"]', view).forEach((b) => b.addEventListener('click', async () => {
    let pendingLoc = null; // {lat,lng} | 'remove' | null (no change)
    const res = await openDialog({
      title: 'Edit this shop',
      fields: [
        { name: 'name', label: 'Shop name', value: shop.name },
        { name: 'area', label: 'Neighborhood', value: shop.area || '', placeholder: 'e.g. Daly City' },
        { name: 'note', label: 'Note to self', value: shop.note || '', placeholder: 'e.g. their 30% sweet = 50% elsewhere', type: 'textarea' },
      ],
      blocksHTML: `
        <div class="dlg-fields" style="margin-top:12px;">
          <div>
            <p class="input-label">Map pin <span aria-hidden="true">📍</span></p>
            <p id="loc-status" class="loc-status">${hasPin(shop) ? 'pinned on your map ✓' : 'no pin yet — pin it while you\'re there!'}</p>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-soft btn-small" id="loc-set">Pin to my location</button>
              ${hasPin(shop) ? '<button type="button" class="btn btn-soft btn-small" id="loc-clear">Remove pin</button>' : ''}
            </div>
          </div>
        </div>`,
      onOpen: (dlg) => {
        const status = $('#loc-status', dlg);
        $('#loc-set', dlg)?.addEventListener('click', async (e) => {
          const btn = e.currentTarget;
          btn.disabled = true;
          status.textContent = 'finding you…';
          try {
            pendingLoc = await getPosition();
            status.textContent = 'will pin to where you are now ✓ (tap Save)';
          } catch {
            pendingLoc = null;
            status.textContent = 'couldn\'t get your location — check Location permission 😢';
          }
          btn.disabled = false;
        });
        $('#loc-clear', dlg)?.addEventListener('click', () => {
          pendingLoc = 'remove';
          status.textContent = 'pin will be removed (tap Save)';
        });
      },
    });
    if (!res || res.value === 'cancel') return;
    if (res.value === 'save') {
      if (res.data.name) shop.name = res.data.name;
      shop.area = res.data.area;
      shop.note = res.data.note;
      if (pendingLoc === 'remove') { delete shop.lat; delete shop.lng; }
      else if (pendingLoc) { shop.lat = pendingLoc.lat; shop.lng = pendingLoc.lng; }
      saveState();
      renderRoute();
      toast('Shop updated ✨');
    } else if (res.value === 'delete') {
      const doomed = checkinsForShop(shop.id);
      const ok = await confirmDialog({
        title: `Delete ${shop.name}?`,
        body: doomed.length ? `This also deletes its <b>${doomed.length} logged sip${doomed.length === 1 ? '' : 's'}</b>. There's no undo!` : 'There\'s no undo!',
        confirmLabel: 'Yes, delete it',
        danger: true,
      });
      if (!ok) return;
      doomed.forEach((c) => { if (c.photo) deletePhoto(c.id); });
      state.checkins = state.checkins.filter((c) => c.shopId !== shop.id);
      state.shops = state.shops.filter((s) => s.id !== shop.id);
      saveState();
      navigate('#/shops', { replace: true });
      toast('Shop deleted 🫧');
    }
  }));

  return view;
}

/* ---------------- view: map ---------------- */
function viewMap() {
  const pinned = state.shops.filter(hasPin);
  const unpinned = state.shops.filter((s) => !hasPin(s));
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);

  const view = el(`
  <section aria-label="Map of your boba shops">
    <header class="home-header">
      <div class="hello">
        <div>
          <h1>the map <span aria-hidden="true">🗺️</span></h1>
          <p class="sub">${pinned.length ? `${pinned.length} shop${pinned.length === 1 ? '' : 's'} pinned` : 'your boba world, charted'}</p>
        </div>
      </div>
    </header>

    <div class="map-wrap">
      <div id="map-canvas" role="application" aria-label="Map showing your pinned boba shops"></div>
      <button type="button" class="find-me" id="find-me">
        <span aria-hidden="true">📍</span> Find me
      </button>
      ${!pinned.length ? `<div class="map-empty-note" id="map-empty-note">no pins yet — tap a shop's ✏️ to<br>“Pin to my location” while you're there</div>` : ''}
    </div>

    <a class="btn btn-soft" id="find-new" target="_blank" rel="noopener"
       href="${isIOS ? 'https://maps.apple.com/?q=bubble%20tea' : 'https://www.google.com/maps/search/bubble+tea/'}"
       style="margin-top:14px;">Find new boba nearby <span aria-hidden="true">🔎</span></a>

    ${state.shops.length ? `
    <h2 class="section-label" id="map-list-label">your shops</h2>
    <div class="stack" id="map-shop-list"></div>` : `
    <div class="empty" style="padding-top:18px;">
      <h2>No shops yet!</h2>
      <p>Log a sip first — then pin shops to see your boba map fill up.</p>
    </div>`}
  </section>`);

  let userPos = null;

  const renderShopList = () => {
    const list = $('#map-shop-list', view);
    if (!list) return;
    const rows = state.shops.map((s) => {
      const d = (userPos && hasPin(s)) ? distMiles(userPos, s) : null;
      return { s, d };
    }).sort((a, b) => {
      if (a.d != null && b.d != null) return a.d - b.d;
      if (a.d != null) return -1;
      if (b.d != null) return 1;
      return a.s.name.localeCompare(b.s.name);
    });
    list.innerHTML = rows.map(({ s, d }) => `
      <a class="card shop-card" href="#/shop/${esc(s.id)}">
        <span class="shop-avatar" style="background:${avatarColor(s.name)}" aria-hidden="true">${esc([...s.name][0]?.toUpperCase() || '🧋')}</span>
        <span class="body">
          <span class="name"><span class="txt">${esc(s.name)}</span></span>
          <span class="meta">${esc(s.area || '')}${!hasPin(s) ? `${s.area ? ' · ' : ''}not pinned yet` : ''}</span>
        </span>
        ${d != null ? `<span class="count dist"><b>${esc(fmtDist(d))}</b><small>away</small></span>` : ''}
      </a>`).join('');
    const label = $('#map-list-label', view);
    if (label && userPos) label.textContent = 'closest to you';
  };
  renderShopList();

  // the map itself loads lazily; the rest of the page works without it
  let map = null;
  let userMarker = null;
  loadLeaflet().then((L) => {
    if (!view.isConnected && !document.contains(view)) return;
    map = L.map($('#map-canvas', view), { zoomControl: true, attributionControl: true });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    const pinIcon = (s) => L.divIcon({
      className: 'boba-pin-wrap',
      html: `<div class="boba-pin" style="--pin:${avatarColor(s.name)}"><span>🧋</span></div><div class="boba-pin-tail" style="--pin:${avatarColor(s.name)}"></div>`,
      iconSize: [42, 50],
      iconAnchor: [21, 46],
      popupAnchor: [0, -44],
    });

    pinned.forEach((s) => {
      const sips = checkinsForShop(s.id);
      const fav = gotoOrder(s.id);
      const sub = fav ? `⭐ ${esc(fav.drink)} · ${fav.sweetness}%` : `${sips.length} sip${sips.length === 1 ? '' : 's'}`;
      L.marker([s.lat, s.lng], { icon: pinIcon(s), alt: s.name })
        .addTo(map)
        .bindPopup(`<b>${esc(s.name)}</b><br><span>${sub}</span><br><a href="#/shop/${esc(s.id)}">Open →</a>`);
    });

    if (pinned.length) {
      map.fitBounds(pinned.map((s) => [s.lat, s.lng]), { padding: [46, 46], maxZoom: 15 });
    } else {
      map.setView([37.7749, -122.4194], 11); // hello, San Francisco
    }
    setTimeout(() => map && map.invalidateSize(), 500); // after the view transition

    view._cleanup = () => { try { map.remove(); } catch { /* already gone */ } };
  }).catch(() => {
    const canvas = $('#map-canvas', view);
    if (canvas) canvas.innerHTML = `<p class="map-offline">The map needs internet to load 🫧<br>Your shop list still works below!</p>`;
  });

  $('#find-me', view).addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.classList.add('busy');
    try {
      userPos = await getPosition();
      renderShopList();
      $('#map-empty-note', view)?.remove();
      const isIOSNow = /iphone|ipad|ipod/i.test(navigator.userAgent);
      $('#find-new', view).href = isIOSNow
        ? `https://maps.apple.com/?q=bubble%20tea&sll=${userPos.lat},${userPos.lng}&z=14`
        : `https://www.google.com/maps/search/bubble+tea/@${userPos.lat},${userPos.lng},14z`;
      if (map && window.L) {
        if (userMarker) userMarker.remove();
        userMarker = window.L.marker([userPos.lat, userPos.lng], {
          icon: window.L.divIcon({ className: 'user-dot-wrap', html: '<div class="user-dot"></div>', iconSize: [22, 22], iconAnchor: [11, 11] }),
          alt: 'You are here',
        }).addTo(map);
        map.setView([userPos.lat, userPos.lng], Math.max(map.getZoom(), 13.5));
      }
      toast('Found you! 📍');
    } catch {
      toast('Couldn\'t get your location — check Location permission 😢');
    }
    btn.disabled = false;
    btn.classList.remove('busy');
  });

  return view;
}

/* ---------------- view: check-in form (new / edit) ---------------- */
function viewForm(route, mode) {
  let editing = null;
  let draft;

  if (mode === 'edit') {
    editing = state.checkins.find((c) => c.id === route.arg);
    draft = { ...editing, toppings: [...(editing.toppings || [])] };
    draft.photoAction = editing.photo ? 'keep' : 'none';
  } else {
    const fromId = route.params.get('from');
    const from = fromId ? state.checkins.find((c) => c.id === fromId) : null;
    const shopParam = route.params.get('shop');
    draft = from
      ? { ...from, id: undefined, toppings: [...(from.toppings || [])], date: todayISO(), notes: from.notes || '' }
      : { shopId: (shopParam && getShop(shopParam)) ? shopParam : null, drink: '', size: null, sweetness: 50, ice: 'Regular ice', toppings: [], rating: null, notes: '', date: todayISO() };
    if (from) draft.shopId = from.shopId;
    draft.photo = false;          // "same again" copies the order, not the photo
    draft.photoAction = 'none';   // 'none' | 'keep' | 'remove' | Blob (a new photo)
  }
  draft.newShopName = '';
  draft.newShopArea = '';
  draft.newShopLoc = null;

  const allToppings = () => [
    ...TOPPINGS,
    ...state.customToppings.map((name) => ({ name, emoji: '✨' })),
  ];

  const view = el(`
  <section class="no-tabbar pad-save" aria-label="${mode === 'edit' ? 'Edit sip' : 'New sip'}">
    <header class="page-header">
      ${backBtn()}
      <div class="title">
        <h1>${mode === 'edit' ? 'Edit this sip' : 'New sip'} <span aria-hidden="true">${mode === 'edit' ? '✏️' : '🧋'}</span></h1>
        <p class="crumb">${mode === 'edit' ? esc(getShop(draft.shopId)?.name || '') : 'what are we drinking today?'}</p>
      </div>
    </header>

    <div class="form-card" id="card-shop">
      <h2>where are you sipping? <span aria-hidden="true">📍</span></h2>
      <div id="shop-picker"></div>
    </div>

    <div class="form-card" id="card-drink">
      <h2>the drink <span aria-hidden="true">🥤</span></h2>
      <label class="input-label" for="f-drink">Drink name</label>
      <input class="input" id="f-drink" type="text" value="${esc(draft.drink)}" placeholder="e.g. Jasmine milk tea" autocomplete="off" enterkeyhint="next">
      <div class="chip-row" id="drink-suggest" style="margin-top:11px;"></div>
      <fieldset class="field-group" style="margin-top:15px;">
        <legend class="input-label">Size <span style="font-weight:600;">(optional)</span></legend>
        <div class="chip-row" role="group" aria-label="Size">
          ${SIZES.map((s) => `<button type="button" class="chip" data-size="${esc(s)}" aria-pressed="${draft.size === s}">${esc(s)}</button>`).join('')}
        </div>
      </fieldset>
    </div>

    <div class="form-card" id="card-custom">
      <h2>make it yours <span aria-hidden="true">✨</span></h2>
      <div class="cup-stage">${cupSVG(draft, { id: 'cup-live' })}</div>
      <div class="sweet-wrap">
        <p class="sweet-readout" id="sweet-readout">${draft.sweetness}% sweet</p>
        <input type="range" class="sweet-slider" id="f-sweet" min="0" max="100" step="5"
               value="${draft.sweetness}" aria-label="Sweetness" aria-valuetext="${draft.sweetness}% sweet">
        <div class="sweet-presets" role="group" aria-label="Quick sweetness picks">
          ${[0, 25, 50, 75, 100].map((v) => `<button type="button" data-sweet="${v}" aria-pressed="${draft.sweetness === v}">${v}%</button>`).join('')}
        </div>
      </div>
      <fieldset class="field-group" style="margin-top:14px;">
        <legend class="input-label">Ice <span aria-hidden="true">❄️</span></legend>
        <div class="chip-row" role="radiogroup" aria-label="Ice level">
          ${ICE_LEVELS.map((i) => `<button type="button" class="chip" role="radio" data-ice="${esc(i)}" aria-checked="${draft.ice === i}">${esc(i)}</button>`).join('')}
        </div>
      </fieldset>
    </div>

    <div class="form-card" id="card-toppings">
      <h2>toppings <span aria-hidden="true">🍮</span></h2>
      <div class="chip-row" id="topping-row" role="group" aria-label="Toppings"></div>
      <div id="custom-topping-wrap" style="margin-top:11px;display:none;">
        <label class="input-label" for="f-custom-topping">Your topping</label>
        <div style="display:flex;gap:8px;">
          <input class="input" id="f-custom-topping" type="text" placeholder="e.g. Coffee jelly" autocomplete="off" enterkeyhint="done" style="flex:1;">
          <button type="button" class="btn btn-soft btn-small" id="add-custom-topping">Add</button>
        </div>
      </div>
    </div>

    <div class="form-card" id="card-rating">
      <h2>the verdict <span aria-hidden="true">💖</span></h2>
      <div class="rating-row" role="group" aria-label="How was it?">
        ${Object.entries(RATINGS).map(([key, r]) => `
          <button type="button" class="rating-opt" data-rating="${key}" aria-pressed="${draft.rating === key}">
            <span class="face" aria-hidden="true">${r.face}</span>
            <span class="word">${r.word}</span>
          </button>`).join('')}
      </div>
    </div>

    <div class="form-card" id="card-photo">
      <h2>the moment <span aria-hidden="true">📸</span> <span class="hint" style="font-family:var(--font-body);font-size:13.5px;font-weight:700;color:var(--ink-faint);">(optional)</span></h2>
      <input type="file" id="f-photo" accept="image/*" class="visually-hidden" aria-label="Choose a photo">
      <div id="photo-zone"></div>
    </div>

    <div class="form-card" id="card-notes">
      <h2>little notes <span aria-hidden="true">📝</span></h2>
      <label class="input-label" for="f-notes">Anything to remember?</label>
      <textarea class="input" id="f-notes" rows="3" placeholder="e.g. ask for oat milk next time…">${esc(draft.notes)}</textarea>
      <label class="input-label" for="f-date" style="margin-top:13px;">When was this?</label>
      <input class="input" id="f-date" type="date" value="${esc(draft.date)}" max="${todayISO()}">
    </div>

    ${mode === 'edit' ? `<button type="button" class="btn btn-danger-soft" id="delete-sip" style="margin-top:16px;width:100%;">Delete this sip 🗑️</button>` : ''}

    <div class="save-bar">
      <button type="button" class="btn btn-primary" id="save-sip">${mode === 'edit' ? 'Save changes' : 'Save this sip'} <span aria-hidden="true">🧋</span></button>
    </div>
  </section>`);

  bindBack(view);

  const cup = () => $('#cup-live', view);

  /* ----- shop picker ----- */
  const picker = $('#shop-picker', view);

  function renderShopPicker() {
    const chosen = draft.shopId ? getShop(draft.shopId) : null;
    if (chosen || draft.newShopName) {
      picker.innerHTML = `
        <div class="selected-shop">
          <div class="who">
            <b>${esc(chosen ? chosen.name : draft.newShopName)} ${chosen ? '' : '<span style="font-size:12px;color:var(--matcha);">NEW!</span>'}</b>
            <small>${esc(chosen ? (chosen.area || 'saved shop') : 'adding as a new shop')}</small>
          </div>
          <button type="button" class="change" data-action="change-shop">Change</button>
        </div>
        ${chosen?.note ? `<button type="button" class="shop-note" data-action="noop" style="margin-top:10px;" tabindex="-1"><span class="sn-emoji" aria-hidden="true">📌</span><span><small>Note to self</small>${esc(chosen.note)}</span></button>` : ''}
        ${!chosen ? `
        <div style="margin-top:11px;">
          <label class="input-label" for="f-new-area">Neighborhood <span style="font-weight:600;">(optional)</span></label>
          <input class="input" id="f-new-area" type="text" value="${esc(draft.newShopArea)}" placeholder="e.g. Daly City" autocomplete="off">
          <button type="button" class="chip" id="pin-here" aria-pressed="${!!draft.newShopLoc}" style="margin-top:11px;">
            <span aria-hidden="true">📍</span> ${draft.newShopLoc ? 'pinned to right here' : "we're there right now — pin it!"}
          </button>
        </div>` : ''}`;
      $('[data-action="change-shop"]', picker).addEventListener('click', () => {
        draft.shopId = null;
        draft.newShopName = '';
        renderShopPicker();
        $('#f-shop-search', picker)?.focus();
      });
      $('#f-new-area', picker)?.addEventListener('input', (e) => { draft.newShopArea = e.target.value; });
      $('#pin-here', picker)?.addEventListener('click', async (e) => {
        const chip = e.currentTarget;
        if (draft.newShopLoc) {
          draft.newShopLoc = null;
          renderShopPicker();
          return;
        }
        chip.disabled = true;
        chip.lastChild.textContent = ' finding you…';
        try {
          draft.newShopLoc = await getPosition();
          toast('Pinned! It\'ll show on your map 📍');
        } catch {
          toast('Couldn\'t get your location — check Location permission 😢');
        }
        chip.disabled = false;
        renderShopPicker();
      });
    } else {
      picker.innerHTML = `
        <label class="input-label" for="f-shop-search">Shop name</label>
        <input class="input" id="f-shop-search" type="text" placeholder="Search or add a shop…" autocomplete="off" enterkeyhint="next">
        <div class="shop-results" id="shop-results"></div>`;
      const input = $('#f-shop-search', picker);
      const results = $('#shop-results', picker);

      const renderResults = () => {
        const q = input.value.trim();
        const ql = q.toLowerCase();
        let matches = state.shops.filter((s) => (s.name + ' ' + (s.area || '')).toLowerCase().includes(ql));
        const lastVisit = (s) => checkinsForShop(s.id)[0]?.date || '';
        matches.sort((a, b) => lastVisit(b).localeCompare(lastVisit(a)));
        matches = matches.slice(0, 5);
        const exact = state.shops.some((s) => s.name.toLowerCase() === ql);
        results.innerHTML = `
          ${(!q && matches.length) ? `<p class="input-label" style="margin-top:4px;">recent spots</p>` : ''}
          ${matches.map((s) => `
            <button type="button" class="shop-result" data-pick="${esc(s.id)}">
              <span class="mini-avatar" style="background:${avatarColor(s.name)}" aria-hidden="true">${esc([...s.name][0]?.toUpperCase() || '🧋')}</span>
              <span>${esc(s.name)}${s.area ? `<small>${esc(s.area)}</small>` : ''}</span>
            </button>`).join('')}
          ${(q && !exact) ? `
            <button type="button" class="shop-result add-new" data-add="${esc(q)}">
              <span class="mini-avatar" aria-hidden="true">＋</span>
              <span>Add “${esc(q)}”<small>as a new shop</small></span>
            </button>` : ''}`;
        $$('[data-pick]', results).forEach((b) => b.addEventListener('click', () => {
          draft.shopId = b.dataset.pick;
          draft.newShopName = '';
          renderShopPicker();
          renderDrinkSuggest();
        }));
        $$('[data-add]', results).forEach((b) => b.addEventListener('click', () => {
          draft.newShopName = b.dataset.add;
          draft.shopId = null;
          renderShopPicker();
          renderDrinkSuggest();
        }));
      };
      renderResults();
      input.addEventListener('input', renderResults);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const q = input.value.trim();
          const exact = state.shops.find((s) => s.name.toLowerCase() === q.toLowerCase());
          if (exact) { draft.shopId = exact.id; draft.newShopName = ''; }
          else if (q) { draft.newShopName = q; draft.shopId = null; }
          renderShopPicker();
          renderDrinkSuggest();
        }
      });
    }
  }

  /* ----- drink suggestions ----- */
  const drinkInput = $('#f-drink', view);

  function renderDrinkSuggest() {
    const box = $('#drink-suggest', view);
    let ideas;
    if (draft.shopId) {
      const seen = new Set();
      ideas = checkinsForShop(draft.shopId)
        .map((c) => c.drink)
        .filter((d) => d && !seen.has(d.toLowerCase()) && seen.add(d.toLowerCase()))
        .slice(0, 6);
      if (!ideas.length) ideas = DRINK_IDEAS.slice(0, 6);
    } else {
      ideas = DRINK_IDEAS.slice(0, 6);
    }
    box.innerHTML = ideas.map((d) => `<button type="button" class="chip suggest" data-drink="${esc(d)}">${drinkEmoji(d)} ${esc(d)}</button>`).join('');
    $$('[data-drink]', box).forEach((b) => b.addEventListener('click', () => {
      drinkInput.value = b.dataset.drink;
      draft.drink = b.dataset.drink;
    }));
  }

  drinkInput.addEventListener('input', () => { draft.drink = drinkInput.value; });

  /* ----- size chips (optional, toggleable) ----- */
  $$('[data-size]', view).forEach((b) => b.addEventListener('click', () => {
    draft.size = draft.size === b.dataset.size ? null : b.dataset.size;
    $$('[data-size]', view).forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.size === draft.size)));
  }));

  /* ----- sweetness ----- */
  const slider = $('#f-sweet', view);
  const readout = $('#sweet-readout', view);
  const syncSweet = () => {
    readout.textContent = `${draft.sweetness}% sweet`;
    slider.setAttribute('aria-valuetext', `${draft.sweetness}% sweet`);
    $$('[data-sweet]', view).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.sweet) === draft.sweetness)));
    updateCup(cup(), draft);
  };
  slider.addEventListener('input', () => { draft.sweetness = Number(slider.value); syncSweet(); });
  $$('[data-sweet]', view).forEach((b) => b.addEventListener('click', () => {
    draft.sweetness = Number(b.dataset.sweet);
    slider.value = draft.sweetness;
    syncSweet();
  }));

  /* ----- ice ----- */
  $$('[data-ice]', view).forEach((b) => b.addEventListener('click', () => {
    draft.ice = b.dataset.ice;
    $$('[data-ice]', view).forEach((x) => x.setAttribute('aria-checked', String(x.dataset.ice === draft.ice)));
    updateCup(cup(), draft);
  }));

  /* ----- toppings ----- */
  function renderToppings() {
    const row = $('#topping-row', view);
    row.innerHTML = allToppings().map((t) => `
      <button type="button" class="chip" data-topping="${esc(t.name)}" aria-pressed="${draft.toppings.includes(t.name)}">
        <span aria-hidden="true">${t.emoji}</span> ${esc(t.name)}
      </button>`).join('') +
      `<button type="button" class="chip suggest" id="show-custom-topping">＋ something else</button>`;

    $$('[data-topping]', row).forEach((b) => b.addEventListener('click', () => {
      const name = b.dataset.topping;
      const i = draft.toppings.indexOf(name);
      if (i >= 0) draft.toppings.splice(i, 1);
      else draft.toppings.push(name);
      b.setAttribute('aria-pressed', String(i < 0));
      updateCup(cup(), draft);
    }));
    $('#show-custom-topping', row).addEventListener('click', () => {
      const wrap = $('#custom-topping-wrap', view);
      wrap.style.display = '';
      $('#f-custom-topping', wrap).focus();
    });
  }
  const addCustomTopping = () => {
    const input = $('#f-custom-topping', view);
    const name = input.value.trim();
    if (!name) return;
    const exists = allToppings().some((t) => t.name.toLowerCase() === name.toLowerCase());
    if (!exists) state.customToppings.push(name);
    if (!draft.toppings.some((t) => t.toLowerCase() === name.toLowerCase())) draft.toppings.push(name);
    input.value = '';
    $('#custom-topping-wrap', view).style.display = 'none';
    renderToppings();
    updateCup(cup(), draft);
  };
  $('#add-custom-topping', view).addEventListener('click', addCustomTopping);
  $('#f-custom-topping', view).addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); addCustomTopping(); }
  });

  /* ----- rating ----- */
  $$('.rating-opt', view).forEach((b) => b.addEventListener('click', () => {
    draft.rating = draft.rating === b.dataset.rating ? null : b.dataset.rating;
    $$('.rating-opt', view).forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.rating === draft.rating)));
    updateCup(cup(), draft);
  }));

  /* ----- photo ----- */
  const photoInput = $('#f-photo', view);
  const photoZone = $('#photo-zone', view);
  let previewURL = null; // temp object URL for a freshly picked photo

  async function renderPhotoZone() {
    const hasPhoto = draft.photoAction === 'keep' || draft.photoAction instanceof Blob;
    if (!hasPhoto) {
      photoZone.innerHTML = `
        <button type="button" class="add-photo" id="pick-photo">
          <span class="ap-emoji" aria-hidden="true">📷</span>
          <span>Add a photo<small>camera or photo library</small></span>
        </button>`;
      $('#pick-photo', photoZone).addEventListener('click', () => photoInput.click());
      return;
    }
    let src = null;
    if (draft.photoAction instanceof Blob) {
      if (!previewURL) previewURL = URL.createObjectURL(draft.photoAction);
      src = previewURL;
    } else {
      src = await photoURL(editing.id);
    }
    photoZone.innerHTML = `
      <div class="photo-preview">
        <img src="${src || ''}" alt="Your sip photo">
        <div class="pp-actions">
          <button type="button" class="btn btn-soft btn-small" id="swap-photo">Replace</button>
          <button type="button" class="btn btn-danger-soft btn-small" id="zap-photo">Remove</button>
        </div>
      </div>`;
    $('#swap-photo', photoZone).addEventListener('click', () => photoInput.click());
    $('#zap-photo', photoZone).addEventListener('click', () => {
      if (previewURL) { URL.revokeObjectURL(previewURL); previewURL = null; }
      draft.photoAction = (mode === 'edit' && editing.photo) ? 'remove' : 'none';
      renderPhotoZone();
    });
  }
  photoInput.addEventListener('change', async () => {
    const file = photoInput.files?.[0];
    photoInput.value = '';
    if (!file) return;
    const small = await shrinkImage(file);
    if (previewURL) { URL.revokeObjectURL(previewURL); previewURL = null; }
    draft.photoAction = small;
    renderPhotoZone();
  });
  renderPhotoZone();

  /* ----- notes & date ----- */
  $('#f-notes', view).addEventListener('input', (e) => { draft.notes = e.target.value; });
  $('#f-date', view).addEventListener('change', (e) => { draft.date = e.target.value || todayISO(); });

  /* ----- delete (edit mode) ----- */
  $('#delete-sip', view)?.addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Delete this sip?',
      body: 'It\'ll vanish from your diary. No undo!',
      confirmLabel: 'Yes, delete it',
      danger: true,
    });
    if (!ok) return;
    const shopId = editing.shopId;
    if (editing.photo) deletePhoto(editing.id);
    state.checkins = state.checkins.filter((c) => c.id !== editing.id);
    saveState();
    navigate(`#/shop/${shopId}`, { replace: true });
    toast('Sip deleted 🫧');
  });

  /* ----- save ----- */
  $('#save-sip', view).addEventListener('click', async () => {
    draft.drink = drinkInput.value.trim();
    const problem = (!draft.shopId && !draft.newShopName.trim()) ? 'card-shop'
      : (!draft.drink ? 'card-drink' : null);
    if (problem) {
      const card = $(`#${problem}`, view);
      card.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' });
      card.classList.remove('wiggle');
      void card.getBoundingClientRect();
      card.classList.add('wiggle');
      toast(problem === 'card-shop' ? 'Pick a shop first! 📍' : 'What\'s the drink called? 🥤');
      return;
    }

    let shopId = draft.shopId;
    if (!shopId) {
      const shop = { id: uid(), name: draft.newShopName.trim(), area: draft.newShopArea.trim(), note: '', createdAt: new Date().toISOString() };
      if (draft.newShopLoc) { shop.lat = draft.newShopLoc.lat; shop.lng = draft.newShopLoc.lng; }
      state.shops.push(shop);
      shopId = shop.id;
    }

    const record = {
      id: editing ? editing.id : uid(),
      shopId,
      drink: draft.drink,
      size: draft.size || null,
      sweetness: draft.sweetness,
      ice: draft.ice,
      toppings: draft.toppings,
      rating: draft.rating,
      notes: draft.notes.trim(),
      date: draft.date,
      photo: editing ? !!editing.photo : false,
      createdAt: editing ? editing.createdAt : new Date().toISOString(),
    };

    // apply the photo decision (best-effort: a photo hiccup never loses the sip itself)
    try {
      if (draft.photoAction instanceof Blob) {
        await photoDB.put(record.id, draft.photoAction);
        dropPhotoURL(record.id);
        record.photo = true;
      } else if (draft.photoAction === 'remove') {
        await deletePhoto(record.id);
        record.photo = false;
      }
    } catch {
      record.photo = draft.photoAction === 'keep' && !!editing?.photo;
      toast('Photo couldn\'t be saved, but your sip was! 😢');
    }

    if (editing) {
      const i = state.checkins.findIndex((c) => c.id === editing.id);
      state.checkins[i] = record;
    } else {
      state.checkins.push(record);
    }
    saveState();
    confetti($('#save-sip', view));
    toast(editing ? 'Updated! ✨' : 'Saved! 🧋💕');
    setTimeout(() => navigate(`#/shop/${shopId}`, { replace: true }), reducedMotion() ? 0 : 350);
  });

  renderShopPicker();
  renderDrinkSuggest();
  renderToppings();

  return view;
}

/* ---------------- view: settings ---------------- */
async function buildBackup() {
  const photos = {};
  for (const c of state.checkins) {
    if (!c.photo) continue;
    try {
      const blob = await photoDB.get(c.id);
      if (blob) photos[c.id] = await blobToDataURL(blob);
    } catch { /* skip a photo rather than fail the backup */ }
  }
  return JSON.stringify({ app: 'bobadex', backupVersion: 2, exportedAt: new Date().toISOString(), ...state, photos }, null, 2);
}

function viewSettings() {
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const photoCount = state.checkins.filter((c) => c.photo).length;
  const view = el(`
  <section aria-label="Settings">
    <header class="home-header">
      <div class="hello">
        <div>
          <h1>settings <span aria-hidden="true">⚙️</span></h1>
          <p class="sub">the boring-but-important bits</p>
        </div>
      </div>
    </header>

    <div class="stack">
      <button class="settings-row" data-action="set-name">
        <span class="s-emoji" aria-hidden="true">💝</span>
        <span class="s-body">Your name<small>${state.name ? `currently “${esc(state.name)}”` : 'for a cuter hello'}</small></span>
      </button>

      <button class="settings-row" data-action="backup">
        <span class="s-emoji" aria-hidden="true">📤</span>
        <span class="s-body">Save a backup<small>${state.checkins.length} sips${photoCount ? ` + ${photoCount} photo${photoCount === 1 ? '' : 's'}` : ''} · keeps your diary safe</small></span>
      </button>

      <button class="settings-row" data-action="restore">
        <span class="s-emoji" aria-hidden="true">📥</span>
        <span class="s-body">Restore a backup<small>bring your diary back from a file</small></span>
      </button>
      <input type="file" id="restore-file" accept=".json,application/json" class="visually-hidden" aria-hidden="true" tabindex="-1">

      ${!isStandalone ? `
      <div class="settings-row" style="cursor:default;">
        <span class="s-emoji" aria-hidden="true">📲</span>
        <span class="s-body">Make me an app<small>in Safari: tap Share ⬆️ → “Add to Home Screen”</small></span>
      </div>` : ''}

      <button class="settings-row danger" data-action="reset">
        <span class="s-emoji" aria-hidden="true">🧹</span>
        <span class="s-body">Start fresh<small>erase everything on this device</small></span>
      </button>
    </div>

    <p class="about-blurb">
      Bobadex v${APP_VERSION} — gotta sip 'em all<br>
      your data lives only on this device 🔒<br>
      made with 💜 and a lot of 🧋
    </p>
  </section>`);

  $('[data-action="set-name"]', view).addEventListener('click', async () => {
    const res = await openDialog({
      title: 'What should I call you?',
      fields: [{ name: 'name', label: 'Your name', value: state.name, placeholder: 'e.g. Mia' }],
      buttons: [{ label: 'Save', value: 'save', kind: 'primary' }, { label: 'Never mind', value: 'cancel' }],
    });
    if (res?.value === 'save') {
      state.name = res.data.name;
      saveState();
      renderRoute();
      toast(state.name ? `Hi ${state.name}! 🤍` : 'Saved!');
    }
  });

  $('[data-action="backup"]', view).addEventListener('click', async () => {
    if (photoCount > 3) toast('Packing your photos… 📦');
    const payload = await buildBackup();
    const filename = `bobadex-backup-${todayISO()}.json`;
    const file = new File([payload], filename, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Bobadex backup' });
        toast('Backup shared! 📤');
        return;
      } catch (err) {
        if (err.name === 'AbortError') return; // user closed the share sheet
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
    toast('Backup downloaded! 💾');
  });

  const fileInput = $('#restore-file', view);
  $('[data-action="restore"]', view).addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    const f = fileInput.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const data = JSON.parse(reader.result);
        if (!data || !Array.isArray(data.shops) || !Array.isArray(data.checkins)) throw new Error('bad shape');
        const nPhotos = Object.keys(data.photos || {}).length;
        const ok = await confirmDialog({
          title: 'Restore this backup?',
          body: `It has <b>${data.checkins.length} sips</b> at <b>${data.shops.length} shops</b>${nPhotos ? ` with <b>${nPhotos} photo${nPhotos === 1 ? '' : 's'}</b>` : ''}.<br>This replaces what's currently here (${state.checkins.length} sips).`,
          confirmLabel: 'Yes, restore it',
        });
        if (!ok) return;

        const photos = data.photos || {};
        state = { ...defaultState(), ...data };
        delete state.app;
        delete state.exportedAt;
        delete state.backupVersion;
        delete state.photos;

        // photos: wipe what's here, then load the backup's set
        dropAllPhotoURLs();
        try {
          await photoDB.clear();
          for (const [id, dataURL] of Object.entries(photos)) {
            const blob = await (await fetch(dataURL)).blob();
            await photoDB.put(id, blob);
          }
        } catch { toast('Some photos couldn\'t be restored 😢'); }
        const restored = new Set(Object.keys(photos));
        state.checkins.forEach((c) => { c.photo = restored.has(c.id); });

        saveState();
        navigate('#/shops', { replace: true });
        toast('Diary restored! 🧋✨');
      } catch {
        toast('Hmm, that file doesn\'t look like a backup 😢');
      }
      fileInput.value = '';
    };
    reader.readAsText(f);
  });

  $('[data-action="reset"]', view).addEventListener('click', async () => {
    const ok1 = await confirmDialog({
      title: 'Erase everything?',
      body: `All <b>${state.checkins.length} sips</b> and <b>${state.shops.length} shops</b> will be gone from this device.`,
      confirmLabel: 'Continue…',
      danger: true,
    });
    if (!ok1) return;
    const ok2 = await confirmDialog({
      title: 'Really really sure?',
      body: 'Last chance — there is no undo. Maybe save a backup first?',
      confirmLabel: 'Erase it all',
      danger: true,
    });
    if (!ok2) return;
    state = defaultState();
    dropAllPhotoURLs();
    photoDB.clear().catch(() => {});
    saveState();
    navigate('#/shops', { replace: true });
    toast('Fresh start 🫧');
  });

  return view;
}

/* ---------------- theme ---------------- */
function applyTheme() {
  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('#metaTheme')?.setAttribute('content', dark ? '#211610' : '#FFF6EB');
}

/* ---------------- boot ---------------- */
window.addEventListener('hashchange', renderRoute);
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

applyTheme();
renderRoute();

if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

// little debug handle (also handy for rescuing data manually)
window.__boba = {
  get state() { return state; },
  set state(s) { state = s; saveState(); renderRoute(); },
  save: saveState,
  rerender: renderRoute,
  photoDB,
  buildBackup,
};
