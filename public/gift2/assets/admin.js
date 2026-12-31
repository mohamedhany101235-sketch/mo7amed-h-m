/* لوحة التعديل — بتفتح المحتوى المشفّر، بتعدّله، وبتطلّع ملف content.json واحد */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const AR = '٠١٢٣٤٥٦٧٨٩';
const ar = n => String(n).replace(/\d/g, d => AR[+d]);
const DRAFT_KEY = 'hk.env.draft';
const ITER = 310000;
const PHOTO_MAX = 1080;     // أطول ضلع
const PHOTO_Q = 0.8;

let ENV = null;
let KEY = null;
let WORD = '';
let content = null;
let photos = [];
let timeline = [];
let newSong = null;
let busy = false;
let siteCfg = { owner: '', repo: '', branch: 'main', base: '' };

const normWord = v => (v || '').trim().toLowerCase()
  .replace(/[٠-٩]/g, d => AR.indexOf(d))
  .replace(/[\u0640\s]/g, '');

function status(msg, bad) {
  const el = $('#status');
  el.textContent = msg || '';
  el.classList.toggle('bad', !!bad);
}
function gateMsg(msg, bad) {
  const el = $('#gateState');
  el.textContent = msg || '';
  el.classList.toggle('bad', !!bad);
}

/* ---------- ضغط الصور ---------- */
async function compressImage(file, max = PHOTO_MAX, quality = PHOTO_Q) {
  let src;
  try {
    src = await createImageBitmap(file);
  } catch (e) {
    src = await new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = rej;
      img.src = URL.createObjectURL(file);
    });
  }
  const scale = Math.min(1, max / Math.max(src.width, src.height));
  const w = Math.round(src.width * scale), h = Math.round(src.height * scale);
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, w, h);
  const blob = await new Promise(res => cv.toBlob(res, 'image/jpeg', quality));
  return blob || file;
}

function blobToDataURL(blob) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(fr.result);
    fr.onerror = rej;
    fr.readAsDataURL(blob);
  });
}

/* ---------- الافتتاح ---------- */
async function loadEnvelope() {
  try {
    const r = await fetch('content.json?v=' + Date.now(), { cache: 'no-store' });
    if (r.ok) {
      const j = await r.json();
      if (j && j.v === 2) return j;
    }
  } catch (e) { }
  return null;
}

async function openWith(word) {
  if (!ENV) { gateMsg('مفيش content.json في المشروع.', true); return; }
  gateMsg('بنفتح…');
  try {
    const key = await HK.derive(normWord(word), ENV.kdf.salt, ENV.kdf.iter);
    const c = await HK.decryptJSON(key, ENV.iv, ENV.data);
    KEY = key;
    WORD = word;
    content = c;
    await loadPhotos();
    fillForm();
    showEditor();
    gateMsg('اتفتح ✓');
  } catch (e) {
    gateMsg('الكلمة مش مظبوطة.', true);
  }
}

async function loadPhotos() {
  const list = (content.photos || []).slice(0, 8);
  photos = await Promise.all(list.map(async p => {
    const out = {
      caption: p.caption || '', src: p.src || '', srcForest: p.srcForest || '',
      enc: p.enc || '', iv: p.iv || '', file: null, url: p.src || p.srcForest || ''
    };
    // صور قديمة كانت متشفرة في ملفات لوحدها: نفكها ونحولها لجوه الملف
    if (p.enc) {
      try {
        const r = await fetch(p.enc, { cache: 'force-cache' });
        const buf = new Uint8Array(await r.arrayBuffer());
        const bytes = await HK.decryptBytes(KEY, p.iv, buf);
        out.src = await blobToDataURL(new Blob([bytes], { type: 'image/jpeg' }));
        out.url = out.src;
        out.enc = ''; out.iv = '';
      } catch (e) { out.url = ''; }
    }
    return out;
  }));
  while (photos.length < 6) {
    const n = photos.length + 1;
    photos.push({
      caption: '', src: `photos/p${n}-burgundy.jpg`, srcForest: `photos/p${n}-forest.jpg`,
      enc: '', iv: '', file: null, url: `photos/p${n}-burgundy.jpg`
    });
  }
}

function fillForm() {
  $('#herName').value = content.herName || '';
  $('#coverLine').value = content.coverLine || '';
  $('#sign').value = (content.letter && content.letter.sign) || '';
  $('#letterText').value = ((content.letter && content.letter.paragraphs) || []).join('\n\n');
  $('#since').value = (content.since || '').slice(0, 10);
  $('#sinceLabel').value = content.sinceLabel || '';
  $('#closingLine').value = (content.closing && content.closing.line) || '';
  $('#closingText').value = (content.closing && content.closing.text) || '';
  const theme = content.theme === 'forest' ? 'forest' : 'burgundy';
  document.querySelector(`input[name=theme][value=${theme}]`).checked = true;
  $('#songState').textContent = content.music ? 'الحالي: ' + content.music : 'مفيش أغنية';
  timeline = (content.timeline || []).map(t => ({ ...t }));
  renderPhotos();
  renderTimeline();
  updateUploadLink();
}

function showEditor() {
  $('#editor').hidden = false;
  $('#gate').hidden = true;
  ['#save', '#preview'].forEach(s => { $(s).disabled = false; });
}

/* ---------- الصور ---------- */
function renderPhotos() {
  const host = $('#photoList');
  host.innerHTML = '';
  photos.forEach((p, i) => {
    const row = document.createElement('div');
    row.className = 'item';

    const thumb = document.createElement('div');
    thumb.className = 'thumb';
    const url = p.file ? URL.createObjectURL(p.file) : p.url;
    if (url) {
      const img = document.createElement('img');
      img.src = url;
      img.alt = '';
      thumb.appendChild(img);
    } else {
      thumb.textContent = 'صورة ' + ar(i + 1);
    }

    const fields = document.createElement('div');
    fields.className = 'fields';
    const cap = document.createElement('input');
    cap.type = 'text';
    cap.className = 'cap';
    cap.placeholder = 'كلام تحت الصورة (اختياري)';
    cap.value = p.caption || '';
    cap.addEventListener('input', () => { p.caption = cap.value; });

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.addEventListener('change', async () => {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      p.file = f;
      p.src = ''; p.srcForest = ''; p.enc = ''; p.iv = '';
      renderPhotos();
      status('الصورة اتاختارت، هتتصغّر وتتشفر لما تحفظ.');
    });

    const acts = document.createElement('div');
    acts.className = 'acts';
    const pick = document.createElement('button');
    pick.type = 'button';
    pick.className = 'mini';
    pick.textContent = (p.url || p.file) ? 'غيّر الصورة' : 'اختار صورة';
    pick.addEventListener('click', () => fileInput.click());

    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'mini danger';
    clear.textContent = 'امسح';
    clear.addEventListener('click', () => {
      photos[i] = {
        caption: photos[i].caption || '',
        src: `photos/p${i + 1}-burgundy.jpg`, srcForest: `photos/p${i + 1}-forest.jpg`,
        enc: '', iv: '', file: null, url: `photos/p${i + 1}-burgundy.jpg`
      };
      renderPhotos();
    });

    acts.append(pick, clear);
    fields.append(cap, acts, fileInput);
    row.append(thumb, fields);
    host.appendChild(row);
  });
}

/* ---------- التواريخ ---------- */
function renderTimeline() {
  const host = $('#tlList');
  host.innerHTML = '';
  timeline.forEach((t, i) => {
    const row = document.createElement('div');
    row.className = 'item';
    const fields = document.createElement('div');
    fields.className = 'fields';

    const date = document.createElement('input');
    date.type = 'date';
    date.value = t.date || '';
    date.addEventListener('change', () => { t.date = date.value; });

    const title = document.createElement('input');
    title.type = 'text';
    title.placeholder = 'العنوان (مثلاً: أول خروجة)';
    title.value = t.title || '';
    title.style.marginTop = '6px';
    title.addEventListener('input', () => { t.title = title.value; });

    const line = document.createElement('input');
    line.type = 'text';
    line.placeholder = 'سطر صغير تحته (اختياري)';
    line.value = t.line || '';
    line.style.marginTop = '6px';
    line.addEventListener('input', () => { t.line = line.value; });

    const acts = document.createElement('div');
    acts.className = 'acts';
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'mini danger';
    del.textContent = 'امسح';
    del.addEventListener('click', () => { timeline.splice(i, 1); renderTimeline(); });
    acts.appendChild(del);

    fields.append(date, title, line, acts);
    row.appendChild(fields);
    host.appendChild(row);
  });
}

/* ---------- التجميع ---------- */
function collectBody() {
  return {
    title: content.title || 'حكايتنا',
    theme: (document.querySelector('input[name=theme]:checked') || {}).value || 'burgundy',
    herName: $('#herName').value.trim(),
    coverLine: $('#coverLine').value.trim(),
    letter: {
      paragraphs: $('#letterText').value.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean),
      sign: $('#sign').value.trim()
    },
    photos: photos.map(p => {
      const o = { caption: (p.caption || '').trim() };
      o.src = p.src || '';
      if (!o.src && p.srcForest) o.srcForest = p.srcForest;
      if (p.srcForest && o.src && !o.src.startsWith('data:')) o.srcForest = p.srcForest;
      return o;
    }),
    since: $('#since').value,
    sinceLabel: $('#sinceLabel').value.trim(),
    timeline: timeline.filter(t => t.date || t.title).map(t => ({
      date: t.date || '', title: (t.title || '').trim(), line: (t.line || '').trim()
    })),
    extraTimelineSlot: true,
    closing: { line: $('#closingLine').value.trim(), text: $('#closingText').value.trim() },
    music: content.music || 'assets/song.mp3',
    showPlaceholders: photos.some(p => !p.src)
  };
}

async function makeEnvelope(body, key, salt) {
  const { iv, data } = await HK.encryptJSON(key, body);
  return { v: 2, theme: body.theme, music: body.music, kdf: { salt, iter: ITER }, iv, data };
}

/* ---------- الحفظ ---------- */
async function save() {
  if (busy) return;
  const newWord = $('#pw1').value.trim();
  const confirm = $('#pw2').value.trim();
  if (newWord && newWord !== confirm) { status('الكلمة وتأكيدها مش زي بعض.', true); return; }

  busy = true;
  try {
    const keyChanged = !!newWord && normWord(newWord) !== normWord(WORD);
    const salt = keyChanged ? HK.newSalt() : ENV.kdf.salt;
    const key = keyChanged ? await HK.derive(normWord(newWord), salt, ITER) : KEY;

    // الصور: تصغير + ضغط + تحويل لجوه الملف
    for (let i = 0; i < photos.length; i++) {
      const p = photos[i];
      if (!p.file) continue;
      status('بنجهّز الصورة ' + ar(i + 1) + '…');
      const blob = await compressImage(p.file);
      p.src = await blobToDataURL(blob);
      p.srcForest = '';
      p.file = null;
      p.enc = ''; p.iv = '';
    }

    const body = collectBody();
    const env = await makeEnvelope(body, key, salt);

    KEY = key;
    WORD = newWord || WORD;
    ENV = env;
    content = body;
    localStorage.setItem(DRAFT_KEY, JSON.stringify(env));
    downloadJson(env);

    const kb = Math.round(JSON.stringify(env).length / 1024);
    $('#done').hidden = false;
    $('#doneSize').textContent = 'حجم الملف: ' + ar(kb) + ' كيلوبايت';
    updateUploadLink();
    status('تم ✓ الملف اتنزّل. ارفعه على جيت هاب زي ما مكتوب تحت.');
    $('#pw1').value = ''; $('#pw2').value = '';
    renderPhotos();
  } catch (e) {
    status(e.message || 'حصلت مشكلة.', true);
  }
  busy = false;
}

function downloadJson(obj) {
  const blob = new Blob([JSON.stringify(obj)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'content.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 6000);
}

function uploadUrl() {
  const owner = ($('#ghOwner').value || siteCfg.owner || '').trim();
  const repo = ($('#ghRepo').value || siteCfg.repo || '').trim();
  const branch = ($('#ghBranch').value || siteCfg.branch || 'main').trim();
  const base = ($('#ghBase').value || siteCfg.base || '').trim().replace(/^\/+|\/+$/g, '');
  if (!owner || !repo) return '';
  return `https://github.com/${owner}/${repo}/upload/${branch}` + (base ? '/' + base : '');
}

function updateUploadLink() {
  const url = uploadUrl();
  const a = $('#uploadLink');
  if (!url) {
    $('#uploadStep').hidden = true;
    $('#uploadHint').hidden = false;
    return;
  }
  $('#uploadStep').hidden = false;
  $('#uploadHint').hidden = true;
  a.href = url;
  a.textContent = url.replace('https://github.com/', '');
  localStorage.setItem('hk.site', JSON.stringify({
    owner: $('#ghOwner').value, repo: $('#ghRepo').value,
    branch: $('#ghBranch').value, base: $('#ghBase').value
  }));
}

/* ---------- بداية من جديد ---------- */
async function resetAll() {
  const w1 = prompt('كلمة سر جديدة (هتتشفر بيها كل حاجة من الأول):');
  if (!w1) return;
  const w2 = prompt('نفس الكلمة تاني:');
  if (w1 !== w2) { gateMsg('الكلمتين مش زي بعض.', true); return; }
  const salt = HK.newSalt();
  const key = await HK.derive(normWord(w1), salt, ITER);
  const body = {
    title: 'حكايتنا',
    theme: 'burgundy',
    herName: '',
    coverLine: 'في حاجة مستنياكي',
    letter: { paragraphs: [], sign: '' },
    photos: [1, 2, 3, 4, 5, 6].map(n => ({
      src: `photos/p${n}-burgundy.jpg`, srcForest: `photos/p${n}-forest.jpg`, caption: ''
    })),
    since: new Date().toISOString().slice(0, 10),
    sinceLabel: '',
    timeline: [],
    extraTimelineSlot: true,
    closing: { line: '', text: '' },
    music: 'assets/song.mp3',
    showPlaceholders: false
  };
  const env = await makeEnvelope(body, key, salt);
  ENV = env; KEY = key; WORD = w1; content = body;
  await loadPhotos();
  fillForm();
  showEditor();
  gateMsg('اتعمل محتوى جديد بالكلمة دي. محتاج «حفظ» عشان ينزل الملف.', false);
}

/* ---------- ربط ---------- */
$('#gateOpen').addEventListener('click', () => {
  const w = $('#gatePw').value;
  if (!w) { gateMsg('اكتب الكلمة.', true); return; }
  openWith(w);
});
$('#gatePw').addEventListener('keydown', e => { if (e.key === 'Enter') $('#gateOpen').click(); });
$('#resetLink').addEventListener('click', e => { e.preventDefault(); resetAll(); });

$('#save').addEventListener('click', save);

$('#preview').addEventListener('click', async () => {
  try {
    const newWord = $('#pw1').value.trim();
    const keyChanged = newWord && normWord(newWord) !== normWord(WORD);
    const salt = keyChanged ? HK.newSalt() : ENV.kdf.salt;
    const key = keyChanged ? await HK.derive(normWord(newWord), salt, ITER) : KEY;
    const body = collectBody();
    // في المعاينة بس: الصور الجديدة تتحول مؤقتًا
    for (let i = 0; i < photos.length; i++) {
      if (photos[i].file) {
        body.photos[i].src = await blobToDataURL(await compressImage(photos[i].file));
        delete body.photos[i].srcForest;
      }
    }
    const env = await makeEnvelope(body, key, salt);
    localStorage.setItem(DRAFT_KEY, JSON.stringify(env));
    const word = keyChanged ? newWord : WORD;
    try { sessionStorage.setItem('hk.pw', word); } catch (e) { }
    window.open('index.html?preview=1&chapter=1', '_blank');
  } catch (e) { status(e.message, true); }
});

$('#addTl').addEventListener('click', () => {
  timeline.push({ date: '', title: '', line: '' });
  renderTimeline();
});

$('#songFile').addEventListener('change', e => {
  newSong = (e.target.files || [])[0] || null;
  $('#songState').textContent = newSong ? 'ملف جديد: ' + newSong.name + ' — محتاج يترفع لوحده على جيت هاب.' : (content.music || '');
});

['#ghOwner', '#ghRepo', '#ghBranch', '#ghBase'].forEach(s =>
  $(s).addEventListener('input', updateUploadLink)
);

/* ---------- تحميل ---------- */
(async function init() {
  try {
    const r = await fetch('assets/site-config.json?v=' + Date.now(), { cache: 'no-store' });
    if (r.ok) siteCfg = Object.assign(siteCfg, await r.json());
  } catch (e) { }
  try {
    const savedSite = JSON.parse(localStorage.getItem('hk.site') || 'null');
    if (savedSite) siteCfg = Object.assign(siteCfg, savedSite);
  } catch (e) { }

  $('#ghOwner').value = siteCfg.owner || '';
  $('#ghRepo').value = siteCfg.repo || '';
  $('#ghBranch').value = siteCfg.branch || 'main';
  $('#ghBase').value = siteCfg.base || '';

  ENV = await loadEnvelope();
  if (!ENV) gateMsg('مفيش content.json في المشروع — ابدأ من جديد من الرابط تحت.', true);
  else gateMsg('اكتب الكلمة اللي بتفتح الصفحة.');
  updateUploadLink();
})();
