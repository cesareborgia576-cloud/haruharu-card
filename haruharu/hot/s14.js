(function () {
  'use strict';
  /* SPR_HARD_GATE 2026-12-04：先读 hash/localStorage，00 还没跑也能判；不再依赖脚本开关 */
  try {
    var _sprGW = window;
    try { if (window.top && window.top.location) _sprGW = window.top; } catch (eGW0) {}
    var _sprGM = '';
    try {
      var _sprGH = String(_sprGW.location.hash || '');
      if (/#sprmode=text/i.test(_sprGH)) _sprGM = 'text';
      else if (/#sprmode=game/i.test(_sprGH)) _sprGM = 'game';
    } catch (eGH0) {}
    if (!_sprGM) { try { var _sprGL = _sprGW.localStorage.getItem('SPR_UI_MODE'); if (_sprGL === 'text' || _sprGL === 'game') _sprGM = _sprGL; } catch (eGL0) {} }
    if (!_sprGM) { try { var _sprGL2 = _sprGW.localStorage.getItem('SPR_UNIFIED_MODE'); if (_sprGL2 === 'text' || _sprGL2 === 'game') _sprGM = _sprGL2; } catch (eGL2) {} }
    if (_sprGM !== 'text') return;
  } catch (eGG0) {}

  var HOST = (function () {
    try { if (window.top && window.top.document && window.top.document.body) return window.top; } catch (e) {}
    try { if (window.parent && window.parent.document && window.parent.document.body) return window.parent; } catch (e) {}
    return window;
  })();
  function getDoc() { try { return HOST.document || document; } catch (e) { return document; } }
  function rawTextOf(mesEl) {
    try {
      var st = (HOST.SillyTavern && HOST.SillyTavern.getContext) ? HOST.SillyTavern.getContext()
        : ((window.SillyTavern && window.SillyTavern.getContext) ? window.SillyTavern.getContext() : null);
      if (!st || !st.chat) return '';
      var id = parseInt(mesEl.getAttribute('mesid'), 10);
      var m = st.chat[id];
      if (!m) return '';
      if (Array.isArray(m.swipes) && m.swipes.length) {
        var i = (typeof m.swipe_id === 'number') ? m.swipe_id : 0;
        if (typeof m.swipes[i] === 'string') return m.swipes[i];
      }
      return typeof m.mes === 'string' ? m.mes : '';
    } catch (e) { return ''; }
  }
  function standingOf(name) {
    /* ★ 白坂结奈优先用 10-core 的内嵌透明 WebP，绕开白底全图。 */
    if (String(name || '').indexOf('白坂结奈') >= 0) {
      try {
        var _sc = []; try { if (HOST) _sc.push(HOST); } catch (e0) {}
        _sc.push(window); try { if (window.top) _sc.push(window.top); } catch (e1) {}
        for (var _si = 0; _si < _sc.length; _si++) {
          try {
            if (_sc[_si] && typeof _sc[_si].__thStandingUrl === 'function') {
              var _u = _sc[_si].__thStandingUrl(name);
              if (_u) return _u;
            }
          } catch (e2) {}
        }
      } catch (e3) {}
    }
    try {
      var st = (HOST.__KXQ_STATE_OF) || window.__KXQ_STATE_OF || (window.top && window.top.__KXQ_STATE_OF) || null;
      var sl = (HOST.__KXQ_SLEEP_URLS) || window.__KXQ_SLEEP_URLS || (window.top && window.top.__KXQ_SLEEP_URLS) || null;
      if (sl && sl[name]) { var sv = st ? String(st(name) || '正常') : '正常'; if (sv !== '正常') { var se = sl[name]; if (typeof se === 'string') return se; return (sv === '准备睡觉' || sv === '即将睡觉') ? se.open : se.closed; } }
    } catch (e0) {}
    try {
      var ds = (HOST.__KXQ_DRESS_STATE_OF) || window.__KXQ_DRESS_STATE_OF || (window.top && window.top.__KXQ_DRESS_STATE_OF) || null;
      var du = (HOST.__KXQ_DRESS_URLS) || window.__KXQ_DRESS_URLS || (window.top && window.top.__KXQ_DRESS_URLS) || null;
      if (du && du[name]) { var dv = ds ? String(ds(name) || '不漏') : '不漏'; if (dv !== '不漏' && du[name][dv]) return du[name][dv]; }
    } catch (eDS) {}
    try {
      var of = (HOST.__KXQ_OUTFIT_OF) || window.__KXQ_OUTFIT_OF || (window.top && window.top.__KXQ_OUTFIT_OF) || null;
      var ou = (HOST.__KXQ_OUTFIT_URLS) || window.__KXQ_OUTFIT_URLS || (window.top && window.top.__KXQ_OUTFIT_URLS) || null;
      if (ou && ou[name]) { var ov = of ? String(of(name) || '便服') : '便服'; if (ou[name][ov]) return ou[name][ov]; }
    } catch (e1) {}
    try {
      var a = (HOST.__KXQ_ACTOR_URLS) || window.__KXQ_ACTOR_URLS || (window.top && window.top.__KXQ_ACTOR_URLS) || null;
      if (a && a[name]) return a[name];
    } catch (e2) {}
    try {
      var f = (HOST.__thStandingUrl) || window.__thStandingUrl;
      if (typeof f === 'function') { var u = f(name); if (u) return u; }
    } catch (e3) {}
    return '';
  }
  var CSS = [
    '人物立绘{display:none!important;}',
    '.thpl-box{margin:10px 0;display:flex;flex-wrap:wrap;gap:10px;justify-content:center;}',
    '.thpl{width:180px;max-width:44%;background:transparent!important;border:0!important;border-radius:10px;padding:6px;text-align:center;}',
    '.thpl img{display:block;width:100%;height:auto;max-height:360px;object-fit:contain;filter:drop-shadow(0 6px 16px rgba(0,0,0,.35));}',
    '.thpl-name{font-size:11px;color:#c9b892;margin-top:4px;letter-spacing:1px;}',
    'body.haru-skin-white .thpl{border-color:transparent;background:transparent!important;}',
    'body.haru-skin-white .thpl-name{color:#1a1610;}'
  ].join('\n');
  function ensureCss(doc) {
    var id = 'thpl-style'; var st = doc.getElementById(id);
    if (!st) { st = doc.createElement('style'); st.id = id; (doc.head || doc.documentElement).appendChild(st); }
    st.textContent = CSS;
  }
  function stripTagText(mt) {
    try {
      var tags = mt.querySelectorAll('人物立绘');
      for (var i = 0; i < tags.length; i++) { try { tags[i].parentNode.removeChild(tags[i]); } catch (e0) {} }
      var walker = (mt.ownerDocument || document).createTreeWalker(mt, NodeFilter.SHOW_TEXT, null, false);
      var hit = [];
      while (walker.nextNode()) {
        var v = walker.currentNode.nodeValue || '';
        if (v.indexOf('<人物立绘>') >= 0 || v.indexOf('</人物立绘>') >= 0) hit.push(walker.currentNode);
      }
      for (var j = 0; j < hit.length; j++) {
        hit[j].nodeValue = (hit[j].nodeValue || '').replace(/<人物立绘>[\s\S]*?<\/人物立绘>/g, '').replace(/<\/?人物立绘>/g, '');
      }
    } catch (e) {}
    try {
      var comments = [];
      var w2 = (mt.ownerDocument || document).createTreeWalker(mt, NodeFilter.SHOW_COMMENT, null, false);
      while (w2.nextNode()) { var cv = w2.currentNode.nodeValue || ''; if (cv.indexOf('人物立绘') >= 0) comments.push(w2.currentNode); }
      for (var ci = 0; ci < comments.length; ci++) {
        var pv = comments[ci].previousSibling;
        while (pv && pv.nodeType === 3 && !String(pv.nodeValue || '').trim()) pv = pv.previousSibling;
        if (pv && pv.nodeType === 3 && /^[一-龥]{1,6}$/.test(String(pv.nodeValue || '').trim())) { try { pv.parentNode.removeChild(pv); } catch (e1) {} }
        try { comments[ci].parentNode.removeChild(comments[ci]); } catch (e2) {}
      }
    } catch (e3) {}
  }
  function render() {
    var doc = getDoc(); if (!doc || !doc.body) return;
    ensureCss(doc);
    var all = doc.querySelectorAll('#chat .mes');
    var mes = [];
    for (var ai = all.length - 1; ai >= 0 && mes.length < 2; ai--) {
      var mm = all[ai];
      try {
        if (mm.classList && mm.classList.contains('is_user')) continue;
        if (mm.getAttribute && mm.getAttribute('is_user') === 'true') continue;
      } catch (e0) {}
      mes.unshift(mm);
    }
    for (var i = 0; i < mes.length; i++) {
      var el = mes[i]; var raw = rawTextOf(el); if (!raw) continue;
      var re = /<人物立绘>\s*([^<|｜]+?)\s*<\/人物立绘>/g; var names = []; var m;
      while ((m = re.exec(raw))) { var n = String(m[1] || '').trim(); if (n && names.indexOf(n) < 0) names.push(n); }
      var box = el.querySelector('.thpl-box');
      if (!names.length) { if (box) box.remove(); continue; }
      var mt = el.querySelector('.mes_text'); if (!mt) continue;
      stripTagText(mt);
      if (!box) { box = doc.createElement('div'); box.className = 'thpl-box'; mt.appendChild(box); }
      var cards = box.querySelectorAll('.thpl');
      for (var c = 0; c < cards.length; c++) { var w = cards[c].getAttribute('data-who'); if (names.indexOf(w) < 0) cards[c].remove(); }
      for (var j = 0; j < names.length; j++) {
        var name = names[j];
        var card = box.querySelector('.thpl[data-who="' + name.replace(/"/g, '\\"') + '"]');
        if (!card) {
          card = doc.createElement('div'); card.className = 'thpl'; card.setAttribute('data-who', name);
          var im = doc.createElement('img'); im.alt = name; im.referrerPolicy = 'no-referrer'; card.appendChild(im);
          var lab = doc.createElement('div'); lab.className = 'thpl-name'; lab.textContent = name; card.appendChild(lab);
          box.appendChild(card);
        }
        var img = card.querySelector('img'); var url = standingOf(name);
        if (url && img.getAttribute('src') !== url) img.setAttribute('src', url);
      }
    }
  }
  try { var t = HOST.__thplTimer; if (t) clearInterval(t); } catch (eT) {}
  HOST.__thplTimer = setInterval(render, 1000);
  try {
    if (HOST.__thplObs) HOST.__thplObs.disconnect();
    var doc = getDoc(); var target = doc.getElementById('chat') || doc.body;
    var ob = new MutationObserver(function () { setTimeout(render, 120); });
    ob.observe(target, { childList: true, subtree: true });
    HOST.__thplObs = ob;
  } catch (eO) {}
  setTimeout(render, 500);
})();