/* portal-users.js */
(function () {
  var CFG = PortalGate.config, ALL = [], LABEL = {};
  async function loadCatalog() {
    try {
      var tk = await PortalGate.token();
      var r = await fetch(CFG.url + '/rest/v1/portal_pages?page=eq.__hub&select=html', { headers: { apikey: CFG.key, Authorization: 'Bearer ' + tk } });
      if (!r.ok) return;
      var rows = await r.json();
      var d = { cards: JSON.parse((rows && rows[0] && rows[0].html) || '[]') };
      (d.cards || []).forEach(function (c) { if (c && c.k && !c.owner && c.k !== 'users') { ALL.push(c.k); LABEL[c.k] = c.t; } });
    } catch (e) {}
  }
  var LABEL_EN = { payroll: 'Payroll', expenses: 'Expenses Lite', dashboard: 'Dashboard Lite', cyber: 'Dashboard Modern', hr: 'Employees', glass: 'Glass', users: 'Users', expenses2: 'Expenses Modern' };

  function L(ar, en) { return (window.PortalLang && PortalLang.lang() === 'en') ? en : ar; }
  function label(p) { return L(LABEL[p] || p, LABEL_EN[p] || p); }
  /* a label that is right on the first paint and on every switch after it */
  function dual(ar, en) {
    var now = L(ar, en);
    return '<span data-en="' + String(en).replace(/"/g, '&quot;') + '">' + now + '</span>';
  }

  function chipsHtml(prefix, selected) {
    return ALL.map(function (p) {
      var on = selected && selected.indexOf(p) > -1 ? ' checked' : '';
      return '<label class="chip"><input type="checkbox" value="' + p + '" data-g="' + prefix + '"' + on + '>' +
        dual(LABEL[p] || p, LABEL_EN[p] || p) + '</label>';
    }).join('');
  }
  function picked(prefix) {
    return [].slice.call(document.querySelectorAll('input[data-g="' + prefix + '"]:checked')).map(function (i) { return i.value; });
  }
  async function api(path, opts) {
    opts = opts || {};
    var tok = await PortalGate.token();
    opts.headers = Object.assign({ apikey: CFG.key, Authorization: 'Bearer ' + tok }, opts.headers || {});
    return fetch(CFG.url + path, opts);
  }
  async function loadList(tryNo) {
    tryNo = tryNo || 0;
    var box = document.getElementById('list');
    var r = null;
    try {
      r = await api('/rest/v1/payroll_members?owner_uid=eq.' + await PortalGate.ownerUid() + '&select=member_uid,display_name,username,pages&order=created_at.asc');
    } catch (e) { r = null; }
    if (!r || !r.ok) {
      if (tryNo < 3) { setTimeout(function () { loadList(tryNo + 1); }, 900); return; }
      box.textContent = L('مش عارف أقرأ المستخدمين دلوقتي', 'Could not read the users right now');
      return;
    }
    var ownerId = await PortalGate.ownerUid();
    var rows = (await r.json()).filter(function (m) { return m.member_uid !== ownerId; });
    if (!rows.length) { box.textContent = L('مفيش مستخدمين غيرك', 'No users besides you'); return; }
    box.className = '';
    box.innerHTML = rows.map(function (m, i) {
      return '<div class="row" data-uid="' + m.member_uid + '">' +
        '<div style="flex:1;min-width:0"><div class="who"><b>' + (m.display_name || '—') + '</b><span>' + (m.username || '') + '</span></div>' +
        '<div class="chips" id="chips' + i + '">' + chipsHtml('m' + i, m.pages) + '</div></div>' +
        '<div style="display:flex;flex-direction:column;gap:6px">' +
        '<button class="ghost" data-save="' + i + '">' + dual('حفظ', 'Save') + '</button>' +
        '<button class="danger" data-del="' + i + '">' + dual('حذف', 'Delete') + '</button></div></div>';
    }).join('');
    rows.forEach(function (m, i) {
      var row = box.querySelector('[data-uid="' + m.member_uid + '"]');
      row.querySelector('[data-save="' + i + '"]').addEventListener('click', async function () {
        var pages = picked('m' + i);
        var rr = await api('/rest/v1/payroll_members?member_uid=eq.' + m.member_uid, {
          method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
          body: JSON.stringify({ pages: pages })
        });
        this.textContent = rr.ok ? L('تم', 'Done') : L('خطأ', 'Error');
        var b = this; setTimeout(function () { b.textContent = L('حفظ', 'Save'); }, 1500);
      });
      row.querySelector('[data-del="' + i + '"]').addEventListener('click', async function () {
        if (!confirm(L('تحذف ', 'Delete ') + (m.display_name || m.username) + L('؟', '?'))) return;
        this.disabled = true; this.textContent = '...';
        var tok = await PortalGate.token();
        await fetch(CFG.url + '/functions/v1/payroll-sync', {
          method: 'POST',
          headers: { apikey: CFG.key, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'remove', uid: m.member_uid })
        });
        loadList();
      });
    });
  }

  document.getElementById('addChips').innerHTML = chipsHtml('add', ['payroll']);
  document.getElementById('uAdd').addEventListener('click', async function () {
    var btn = this, msg = document.getElementById('addMsg');
    var name = document.getElementById('uName').value.trim();
    var user = document.getElementById('uUser').value.trim();
    var pass = document.getElementById('uPass').value;
    var pages = picked('add');
    msg.className = 'msg err';
    if (!name || !user || pass.length < 6) { msg.textContent = L('اكتب الاسم واسم المستخدم وباسورد ٦ حروف على الأقل', 'Enter the name, the username and a password of at least 6 characters'); return; }
    if (!pages.length) { msg.textContent = L('اختار صفحة واحدة على الأقل', 'Choose at least one page'); return; }
    btn.disabled = true; btn.textContent = L('بضيف...', 'Adding...');
    try {
      var tok = await PortalGate.token();
      var r = await fetch(CFG.url + '/functions/v1/payroll-sync', {
        method: 'POST',
        headers: { apikey: CFG.key, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create', name: name, email: PortalGate.authEmail(user), password: pass })
      });
      var d = await r.json();
      if (!r.ok || !d.uid) throw new Error((d && (d.error || d.msg)) || 'create failed');
      var rr = await api('/rest/v1/payroll_members?member_uid=eq.' + d.uid, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({ username: user.toLowerCase(), pages: pages })
      });
      if (!rr.ok) throw new Error('pages failed');
      msg.className = 'msg ok'; msg.textContent = L('اتضاف: ', 'Added: ') + name;
      document.getElementById('uName').value = ''; document.getElementById('uUser').value = ''; document.getElementById('uPass').value = '';
      loadList();
    } catch (e) {
      msg.className = 'msg err'; msg.textContent = L('مش عارف أضيفه: ', 'Could not add: ') + (e.message || '');
    }
    btn.disabled = false; btn.textContent = L('إضافة مستخدم', 'Add user');
  });

  /* ---------- الحفظ التلقائي على الدرايف ---------- */


  var started = false;
  async function start() {
    if (started) return;
    if (document.getElementById('portalGateLayer')) return;
    if (!window.PortalGate || !PortalGate.me().uid) return;
    started = true;
    try {
      await loadCatalog();
      document.getElementById('addChips').innerHTML = chipsHtml('add', ['payroll']);
    } catch (e) {}
    var me = PortalGate.me();
    document.getElementById('who').innerHTML = dual('داخل باسم ', 'Signed in as ') + (me.owner ? 'mo7amed' : (me.name || ''));
    loadList();
  }
  document.addEventListener('portal:lang', function () {
    if (!started) return;
    var me = PortalGate.me();
    document.getElementById('who').innerHTML = dual('داخل باسم ', 'Signed in as ') + (me.owner ? 'mo7amed' : (me.name || ''));
    document.getElementById('addChips').innerHTML = chipsHtml('add', picked('add'));
    loadList();
  });
  PortalLang.mount('users');
  PortalGate.require('users').then(start);
})();
