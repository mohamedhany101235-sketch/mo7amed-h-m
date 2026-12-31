/* hub.js - the card list comes from the __hub row in the database */
(function () {
  var CFG = PortalGate.config;
  function cards(list, me) {
    return (list || []).filter(function (c) {
      if (!c || !c.k) return false;
      if (c.owner) return me.owner;
      return me.owner || (me.pages && me.pages.indexOf(c.k) > -1);
    });
  }
  function render(list, pages, owner) {
    var me = PortalGate.me();
    if (owner === true || owner === false) me.owner = owner;
    if (pages && pages.length) me.pages = pages;
    document.getElementById('who').textContent = me.owner ? 'mo7amed' : (me.name || '');
    var items = cards(list, me);
    var grid = document.getElementById('grid');
    if (!items.length) {
      grid.innerHTML = '<div class="none">\u0645\u0641\u064A\u0634 \u0635\u0641\u062D\u0627\u062A \u0645\u0633\u0645\u0648\u062D\u0629 \u0644\u062D\u0633\u0627\u0628\u0643. \u0627\u0637\u0644\u0628 \u0645\u0646 \u0635\u0627\u062D\u0628 \u0627\u0644\u062D\u0633\u0627\u0628 \u064A\u0636\u064A\u0641\u0647\u0627 \u0644\u0643.</div>';
      return;
    }
    grid.innerHTML = items.map(function (c) {
      return '<a class="card" href="' + c.url + '"><div class="ic">' + (c.ic || '') + '</div><div class="t">' + c.t + '</div><div class="s">' + (c.s || '') + '</div></a>';
    }).join('');
  }
  document.getElementById('out').addEventListener('click', function () { PortalGate.signOut(); });
  (async function () {
    var ok = await PortalGate.require('hub');
    if (!ok) return;
    var me = PortalGate.me();
    var tk = await PortalGate.token();
    var list = [];
    try {
      var r = await fetch(CFG.url + '/rest/v1/portal_pages?page=eq.__hub&select=html', {
        headers: { apikey: CFG.key, Authorization: 'Bearer ' + tk }
      });
      if (r.ok) {
        var rows = await r.json();
        list = JSON.parse((rows && rows[0] && rows[0].html) || '[]');
      }
    } catch (e) { list = []; }
    list = (list || []).map(function (c) {
      var o = {}, k;
      for (k in c) o[k] = c[k];
      o.url = (c.k === 'users') ? 'users.html' : ('p.html?p=' + encodeURIComponent(c.k));
      return o;
    });
    render(list, me.pages, me.owner);
  })();
})();
