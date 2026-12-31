/* =========================================================
   حكايتنا — التطبيق
   المحتوى مشفر في content.json: الكلمة بتفتحه، ومفيش أي حاجة
   شخصية في الملف ولا في الكود قبل ما تتكتب الكلمة.
   ========================================================= */

const DATA_URL = 'content.json';
const CACHE_KEY = 'hk.env.v2';

/* النسخة الاحتياطية: مفيش فيها أي حاجة شخصية.
   بتشتغل بس لو content.json مش موجود خالص. */
const FALLBACK = {
  title: 'حكايتنا',
  theme: 'burgundy',
  coverLine: 'في حاجة مستنياكي',
  letter: { paragraphs: ['المحتوى مش جاي من السيرفر. جرّبي تفتحيها تاني ومعاكي نت.'], sign: '' },
  photos: [],
  since: '',
  sinceLabel: '',
  timeline: [],
  extraTimelineSlot: false,
  closing: { line: '', text: '' },
  music: 'assets/song-kolsana.mp3',
  showPlaceholders: false
};

/* ========================================================= */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const AR = '٠١٢٣٤٥٦٧٨٩';
const ar = n => String(n).replace(/\d/g, d => AR[+d]);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);
const MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

const normWord = v => (v || '').trim().toLowerCase()
  .replace(/[٠-٩]/g, d => AR.indexOf(d))
  .replace(/[\u0640\s]/g, '');

let ENV = null;        // {v:2, theme, kdf, iv, data}
let C = null;          // المحتوى بعد الفك
let KEY = null;        // مفتاح الجلسة
let photoURLs = {};    // index -> blob url
let locked = true;
let current = 0;
let sinceTime = Date.now();

const isForest = () => document.documentElement.dataset.theme === 'forest';

/* ---------- تحميل الملف المشفر ---------- */
function readCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch (e) { return null; }
}

async function loadEnvelope() {
  if (params.get('preview') === '1') {
    try {
      const d = JSON.parse(localStorage.getItem('hk.env.draft') || 'null');
      if (d && d.v === 2) return d;
    } catch (e) { }
  }
  const cached = readCache();
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 5000);
    const res = await fetch(DATA_URL + '?v=' + Date.now(), { cache: 'no-store', signal: ctl.signal });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      if (data && data.v === 2) {
        try { localStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch (e) { }
        return data;
      }
    }
  } catch (e) { }
  return cached;
}

/* ---------- الصور ---------- */
function star8(cx, cy, R, r) {
  const pts = [];
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI / 8) * i - Math.PI / 2;
    const rad = i % 2 ? r : R;
    pts.push((cx + Math.cos(a) * rad).toFixed(2) + ',' + (cy + Math.sin(a) * rad).toFixed(2));
  }
  return '<polygon points="' + pts.join(' ') + '" fill="currentColor"/>';
}

function photoBox(p, i) {
  const box = document.createElement('div');
  box.className = 'ph';
  const src = photoURLs[i] || (p ? ((isForest() && p.srcForest) ? p.srcForest : p.src) : '');
  if (src) {
    const img = new Image();
    img.src = src;
    img.alt = (p && p.caption) || ('صورة ' + ar(i + 1));
    img.decoding = 'async';
    box.appendChild(img);
    box.classList.add('has-img');
    box.style.background = 'var(--cream-2)';
  } else {
    box.innerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true" style="color:#8a5a3a">' + star8(20, 20, 17, 6.6) + '</svg>' +
      (C && C.showPlaceholders ? '<span class="ph-tag">صورة ' + ar(i + 1) + '</span>' : '');
  }
  return box;
}

async function resolvePhotos() {
  const list = (C && C.photos) || [];
  const out = {};
  await Promise.all(list.map(async (p, i) => {
    if (!p || !p.enc) return;
    try {
      const r = await fetch(p.enc, { cache: 'force-cache' });
      if (!r.ok) return;
      const buf = new Uint8Array(await r.arrayBuffer());
      const bytes = await HK.decryptBytes(KEY, p.iv, buf);
      out[i] = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
    } catch (e) { }
  }));
  photoURLs = out;
}

/* ---------- الثلج والبوكيه ---------- */
function snow() {
  const cv = $('#snow');
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, flakes = [];
  function build() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(120, Math.round((W * H) / 8500));
    flakes = Array.from({ length: count }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      r: 0.7 + Math.random() * 2.1,
      vy: 0.22 + Math.random() * 0.6,
      vx: -0.22 + Math.random() * 0.44,
      a: 0.28 + Math.random() * 0.55,
      ph: Math.random() * Math.PI * 2
    }));
  }
  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    for (const f of flakes) {
      f.y += f.vy; f.x += f.vx + Math.sin(t / 1700 + f.ph) * 0.32;
      if (f.y > H + 6) { f.y = -6; f.x = Math.random() * W; }
      if (f.x < -6) f.x = W + 6; else if (f.x > W + 6) f.x = -6;
      ctx.globalAlpha = f.a; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function loop(t) { draw(t); requestAnimationFrame(loop); }
  build();
  addEventListener('resize', build, { passive: true });
  if (reduceMotion) draw(0); else requestAnimationFrame(loop);
}

function bokeh() {
  const host = $('#bokeh');
  host.innerHTML = '';
  for (let i = 0; i < 14; i++) {
    const d = document.createElement('i');
    const s = 6 + Math.random() * 26;
    d.style.cssText = `width:${s}px;height:${s}px;left:${Math.random() * 100}%;top:${Math.random() * 88}%;
      animation-delay:${(Math.random() * 6).toFixed(1)}s;opacity:${(0.2 + Math.random() * 0.4).toFixed(2)}`;
    host.appendChild(d);
  }
}

/* ---------- الصفحات ---------- */
function buildDots() {
  const host = $('#dots');
  host.innerHTML = '';
  $$('.chapter').forEach((_, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', 'صفحة ' + ar(i + 1));
    b.addEventListener('click', () => go(i));
    host.appendChild(b);
  });
}

function go(i) {
  const chapters = $$('.chapter');
  i = Math.max(0, Math.min(chapters.length - 1, i));
  if (locked && i > 0) return;
  chapters.forEach((c, k) => c.classList.toggle('is-active', k === i));
  $$('#dots button').forEach((d, k) => d.classList.toggle('on', k === i));
  chapters[i].scrollTop = 0;
  current = i;
  if (i === 4) tickCounter();
}

/* ---------- الرسم ---------- */
function setCover(src, line) {
  $('#coverLine').textContent = line || '';
  const cover = $('#coverPhoto');
  cover.innerHTML = '';
  if (src) {
    const img = new Image();
    img.src = src;
    img.alt = '';
    cover.appendChild(img);
  } else {
    cover.appendChild(photoBox((C && C.photos && C.photos[0]) || null, 0));
  }
}

function renderLocked() {
  document.body.classList.add('locked');
  locked = true;
  $('#dots').style.display = 'none';
  const fallback = `assets/cover-${isForest() ? 'forest' : 'burgundy'}.jpg`;
  setCover(fallback, 'في حاجة مستنياكي');
}

function render() {
  document.title = (C && C.title) || 'حكايتنا';
  locked = false;
  document.body.classList.remove('locked');
  document.body.classList.add('unlocked');
  $('#dots').style.display = '';

  setCover(photoURLs[0] || ((C.photos || [])[0] && ((isForest() && C.photos[0].srcForest) ? C.photos[0].srcForest : C.photos[0].src)) || '', C.coverLine);

  $('#letterScript').textContent = C.herName ? 'لـ ' + C.herName : 'لحبيبتي';
  const body = $('#letterBody');
  body.innerHTML = '';
  ((C.letter && C.letter.paragraphs) || []).forEach(txt => {
    const p = document.createElement('p');
    p.textContent = txt;
    body.appendChild(p);
  });
  $('#letterSign').textContent = (C.letter && C.letter.sign) || '';

  const ornHost = $('#ornaments');
  ornHost.innerHTML = '';
  const ORN_POS = [{ x: 38, y: 41 }, { x: 64, y: 52 }, { x: 31, y: 69 }, { x: 69, y: 77 }];
  (C.photos || []).slice(1, 5).forEach((p, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'orn';
    b.style.left = ORN_POS[i].x + '%';
    b.style.top = ORN_POS[i].y + '%';
    b.setAttribute('aria-label', p.caption || 'صورة ' + ar(i + 2));
    const ring = document.createElement('div');
    ring.className = 'ring';
    ring.appendChild(photoBox(p, i + 1));
    b.appendChild(ring);
    b.addEventListener('click', () => openLightbox(i + 1));
    ornHost.appendChild(b);
  });

  const stack = $('#stack');
  stack.innerHTML = '';
  (C.photos || []).forEach((p, i) => {
    const el = document.createElement('div');
    el.className = 'print';
    el.dataset.i = i;
    el.appendChild(photoBox(p, i));
    if (p.caption) {
      const c = document.createElement('div');
      c.className = 'cap';
      c.textContent = p.caption;
      el.appendChild(c);
    }
    stack.appendChild(el);
  });
  layoutStack();

  $('#sinceLine').textContent = C.sinceLabel || '';
  sinceTime = parseDate(C.since).getTime() || Date.now();
  tickCounter();

  const tl = $('#timeline');
  tl.innerHTML = '';
  (C.timeline || []).forEach(t => {
    const d = parseDate(t.date);
    const el = document.createElement('div');
    el.className = 'tl-item';
    el.innerHTML = '<span class="tl-date"></span><p class="tl-title"></p><p class="tl-line"></p>';
    el.querySelector('.tl-date').textContent = isNaN(d) ? '' :
      ar(d.getDate()) + ' ' + MONTHS[d.getMonth()] + ' ' + ar(d.getFullYear());
    el.querySelector('.tl-title').textContent = t.title || '';
    el.querySelector('.tl-line').textContent = t.line || '';
    tl.appendChild(el);
  });
  if (C.extraTimelineSlot && C.showPlaceholders) {
    const el = document.createElement('div');
    el.className = 'tl-item';
    el.style.cssText = 'border:1px dashed rgba(51,16,27,.28);background:rgba(251,243,231,.45);box-shadow:none';
    el.innerHTML = '<span class="tl-date">تاريخ جديد</span><p class="tl-line" style="margin:0">ضيف تاريخ هنا</p>';
    tl.appendChild(el);
  }

  $('#closingLine').textContent = (C.closing && C.closing.line) || '';
  $('#closingText').textContent = (C.closing && C.closing.text) || '';

}

function parseDate(value) {
  if (!value) return new Date(NaN);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], 0, 0, 0, 0);
  return new Date(value);
}

/* ---------- الصور: المكدس ---------- */
const TILT = [-4.5, 3.2, -2.4, 4.8, -3.6, 2.2];
let galBusy = false;

function layoutStack() {
  const stack = $('#stack');
  Array.from(stack.children).forEach((el, i) => {
    el.style.transform = `translateY(${i * 6}px) rotate(${TILT[i % TILT.length]}deg) scale(${Math.max(0.86, 1 - i * 0.025)})`;
    el.style.zIndex = String(30 - i);
    el.style.opacity = i < 4 ? '1' : '0';
  });
  const top = stack.firstElementChild;
  $('#galleryCount').textContent = 'الصورة ' + ar(top ? +top.dataset.i + 1 : 1) + ' من ' + ar(stack.children.length);
}

async function galleryNext(dir) {
  const stack = $('#stack');
  if (galBusy || stack.children.length < 2) return;
  galBusy = true;
  const top = stack.firstElementChild;
  const from = getComputedStyle(top).transform;
  const anim = top.animate(
    [{ transform: from }, { transform: `translate(${dir * -130}%, -6%) rotate(${dir * -16}deg)`, opacity: 0 }],
    { duration: 320, easing: 'cubic-bezier(.3,.7,.3,1)' }
  );
  try { await anim.finished; } catch (e) { }
  top.style.opacity = '1';
  stack.appendChild(top);
  layoutStack();
  galBusy = false;
}

/* ---------- العدّاد ---------- */
function tickCounter() {
  const s = Math.max(0, Math.floor((Date.now() - sinceTime) / 1000));
  $('#tDays').textContent = ar(Math.floor(s / 86400));
  $('#tHours').textContent = ar(Math.floor(s % 86400 / 3600));
  $('#tMins').textContent = ar(Math.floor(s % 3600 / 60));
  $('#tSecs').textContent = ar(s % 60);
}

/* ---------- الصورة المكبرة ---------- */
function openLightbox(i) {
  const p = (C.photos || [])[i] || {};
  const host = $('#lbPhoto');
  host.innerHTML = '';
  host.appendChild(photoBox(p, i));
  $('#lbCap').textContent = p.caption || '';
  $('#lightbox').hidden = false;
}

/* ---------- الصوت ---------- */
const song = $('#song');
let playing = false;

function setPlaying(on) {
  playing = on;
  $('#eq').classList.toggle('playing', on);
  $('#eq').setAttribute('aria-pressed', on ? 'true' : 'false');
}
const MUSIC_START = 10;   /* الأغنية بتبدأ من الثانية ١٠ */
let userStarted = false;

function seekToStart() {
  try { if (song.currentTime < MUSIC_START - 0.25) song.currentTime = MUSIC_START; } catch (e) { }
}

/* مفيش أي انتظار للصوت: play() بيتنادى على طول جوه نفس اللمسة (شرط iOS)،
   والبداية من الثانية ١٠ بتتظبط أول ما بيانات الأغنية تبقى موجودة. */
function startMusic() {
  userStarted = true;
  if (song.readyState >= 1) seekToStart();
  const pr = song.play();
  if (pr && pr.then) pr.then(() => { seekToStart(); setPlaying(true); }).catch(() => setPlaying(false));
  else { seekToStart(); setPlaying(!song.paused); }
}

song.addEventListener('loadedmetadata', seekToStart);
song.addEventListener('play', () => { if (userStarted) seekToStart(); });

/* ---------- القفل ---------- */
function busy(on) {
  const btn = $('.btn-open');
  btn.disabled = on;
  btn.textContent = on ? 'بيفتح…' : 'افتحي';
  document.body.classList.toggle('opening', on);
}

async function tryUnlock() {
  const word = normWord($('#pw').value);
  if (!word) return;
  if (!ENV) {
    $('#pwErr').textContent = 'المحتوى مش محمّل. جرّبي تفتحيها تاني.';
    song.pause(); setPlaying(false);
    return;
  }
  busy(true);
  $('#pwErr').textContent = '';
  try {
    KEY = await HK.derive(word, ENV.kdf.salt, ENV.kdf.iter);
    C = await HK.decryptJSON(KEY, ENV.iv, ENV.data);
    await resolvePhotos();
    render();
    busy(false);
    go(1);
  } catch (e) {
    busy(false);
    song.pause(); seekToStart(); setPlaying(false);
    $('#pwErr').textContent = 'مش هي، جربي تاني';
    const row = $('.lock-row');
    row.classList.remove('shake');
    void row.offsetWidth;
    row.classList.add('shake');
    $('#pw').select();
  }
}

/* ---------- التركيب ---------- */
function wire() {
  buildDots();

  $$('[data-go]').forEach(b => b.addEventListener('click', () => go(+b.dataset.go)));

  let sx = 0, sy = 0, swiping = false;
  const story = $('#story');
  story.addEventListener('touchstart', e => {
    const t = e.touches[0]; sx = t.clientX; sy = t.clientY; swiping = true;
  }, { passive: true });
  story.addEventListener('touchend', e => {
    if (!swiping) return; swiping = false;
    if (e.target.closest('.stack, .lock')) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.6) go(current + (dx < 0 ? 1 : -1));
  }, { passive: true });

  addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') go(current + 1);
    if (e.key === 'ArrowRight') go(current - 1);
  });

  let gx = 0, gy = 0, gp = false;
  const stack = $('#stack');
  stack.addEventListener('touchstart', e => {
    const t = e.touches[0]; gx = t.clientX; gy = t.clientY; gp = true;
  }, { passive: true });
  stack.addEventListener('touchend', e => {
    if (!gp) return; gp = false;
    const t = e.changedTouches[0];
    const dx = t.clientX - gx, dy = t.clientY - gy;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) galleryNext(dx < 0 ? 1 : -1);
  }, { passive: true });

  $('#lockForm').addEventListener('submit', e => {
    e.preventDefault();
    startMusic();      // جوّه نفس اللمسة عشان الموبايل يسمح بالصوت
    tryUnlock();
  });
  /* فك قفل الصوت على iOS من أول لمسة، من غير أي صوت مسموع */
  ['touchstart', 'pointerdown'].forEach(ev =>
    $('#lockForm').addEventListener(ev, () => {
      if (song.readyState === 0) { try { song.load(); } catch (e) { } }
      try {
        song.muted = true;
        const p = song.play();
        const done = () => { if (!userStarted) { try { song.pause(); seekToStart(); } catch (e) { } } song.muted = false; };
        if (p && p.then) p.then(done).catch(() => { song.muted = false; });
        else done();
      } catch (e) { song.muted = false; }
    }, { passive: true, once: true })
  );

  $('#eq').addEventListener('click', () => {
    if (song.paused) startMusic(); else { song.pause(); setPlaying(false); }
  });
  song.addEventListener('pause', () => setPlaying(false));
  song.addEventListener('play', () => setPlaying(true));

  $('#lbClose').addEventListener('click', () => { $('#lightbox').hidden = true; });
  $('#lightbox').addEventListener('click', e => {
    if (e.target.id === 'lightbox') $('#lightbox').hidden = true;
  });

  $('#againBtn').addEventListener('click', () => go(1));

  let installEvent = null;
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    installEvent = e;
    $('#installBtn').hidden = false;
  });
  $('#installBtn').addEventListener('click', async () => {
    if (!installEvent) return;
    installEvent.prompt();
    await installEvent.userChoice;
    installEvent = null;
    $('#installBtn').hidden = true;
  });

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
  }
}

/* ---------- بدء ---------- */
(async function boot() {
  ENV = await loadEnvelope();
  if (ENV && ENV.music) { song.src = ENV.music; try { song.load(); } catch (e) { } }
  const theme = params.get('theme') || (ENV && ENV.theme) || 'burgundy';
  document.documentElement.dataset.theme = theme === 'forest' ? 'forest' : 'burgundy';
  $('#themeColor').setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--theme-color').trim() || '#2B0B14');

  bokeh();
  snow();
  wire();
  renderLocked();
  setInterval(tickCounter, 1000);

  const pw = params.get('pw') || (params.get('preview') === '1' ? sessionStorage.getItem('hk.pw') : null);
  if (pw) {
    $('#pw').value = pw;
    await tryUnlock();
    const ch = params.get('chapter');
    if (ch !== null) go(Math.min(6, Math.max(0, +ch || 0)));
  }
})();
