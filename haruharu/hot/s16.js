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
    if (_sprGM === 'text') return;
  } catch (eGG0) {}

  var HOST = (function () {
    try { if (window.top && window.top.document && window.top.document.body) return window.top; } catch (e) {}
    return window;
  })();
  function getDoc() { try { return HOST.document || document; } catch (e) { return document; } }

  function setMode(v) {
    try {
      var M = (HOST && HOST.Mvu) || window.Mvu || (window.top && window.top.Mvu);
      if (!M) {
        for (var i = 0; i < getDoc().querySelectorAll('iframe').length; i++) {
          try { var w = getDoc().querySelectorAll('iframe')[i].contentWindow; if (w && w.Mvu) { M = w.Mvu; break; } } catch (e) {}
        }
      }
      if (!M || !M.getMvuData || !M.replaceMvuData) return;
      var root = M.getMvuData({ type: 'chat' }) || { stat_data: {} };
      var base = root.stat_data || root.sata_data || {};
      if (!base.全局 || typeof base.全局 !== 'object') base.全局 = {};
      base.全局.作品模式 = v;
      root.stat_data = base;
      var p = M.replaceMvuData(root, { type: 'chat' }); if (p && p.catch) p.catch(function () {});
      try { M.replaceMvuData(root, { type: 'message', message_id: 'latest' }); } catch (e2) {}
    } catch (e) {}
  }

  function tick() {
    try {
      var d = getDoc(); if (!d || !d.body) return;
      if (window.__kxqGameChosen) return;
      if (d.body.classList.contains('haru-txt-mode')) return;
      var ts = d.getElementById('th-gal-title-screen');
      if (!ts || ts.hasAttribute('hidden')) return;
      if (ts.style && ts.style.display === 'none') return;
      if (ts.querySelector('.kxq-game-select')) return;

      var sel = d.createElement('div');
      sel.className = 'kxq-game-select';
      sel.style.cssText = 'position:absolute;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:linear-gradient(180deg,rgba(10,6,2,.34) 0%,rgba(10,6,2,.56) 55%,rgba(10,6,2,.88) 100%),url(https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-village@main/scenes/1790783022588.jpg) center/cover no-repeat;color:#f5e6c8;font-family:system-ui,-apple-system,"Microsoft YaHei",sans-serif;';
      sel.innerHTML = '<div style="font-size:22px;letter-spacing:8px;font-weight:800;">游戏选择</div>'
        + '<button type="button" data-k="spring" style="width:min(360px,76vw);padding:14px 18px;border:2px solid #c8a45c;background:linear-gradient(160deg,#3a2a16,#241a0d);color:#f5e6c8;font-size:15px;font-weight:800;letter-spacing:2px;cursor:pointer;">原创-春日狂想曲</button>'
        + '<button type="button" data-k="summer" style="width:min(360px,76vw);padding:14px 18px;border:2px solid #6fae5c;background:linear-gradient(160deg,#1e2a16,#121a0d);color:#dff0d0;font-size:15px;font-weight:800;letter-spacing:2px;cursor:pointer;">原作-夏日狂想曲</button>'
        + '<div style="font-size:11px;opacity:.62;letter-spacing:1px;">原创＝春日狂想曲（本卡）　原作＝夏日狂想曲</div>';
      ts.appendChild(sel);

      sel.addEventListener('click', function (ev) {
        var b = ev.target.closest ? ev.target.closest('button[data-k]') : null;
        if (!b) return;
        ev.stopPropagation(); ev.preventDefault();
        var k = b.getAttribute('data-k');
        try { console.log('[KXQ-SEL] click', k); } catch (eL) {}
        if (k === 'spring') {
          window.__kxqGameChosen = 'spring';
          setMode('原创');
          sel.parentNode.removeChild(sel);
        } else {
          window.__kxqGameChosen = 'summer';
          setMode('原作');
          var tries = 0;
          (function goText() {
            var f = window.__SPR_SWITCH_MODE__ || (window.top && window.top.__SPR_SWITCH_MODE__);
            if (!f) for (var i = 0; i < d.querySelectorAll('iframe').length; i++) {
              try { var w = d.querySelectorAll('iframe')[i].contentWindow; if (w && typeof w.__SPR_SWITCH_MODE__ === 'function') { f = w.__SPR_SWITCH_MODE__; break; } } catch (e) {}
            }
            try { console.log('[KXQ-SEL] switch fn', typeof f); } catch (eL2) {}
            if (typeof f === 'function') { try { var rr = f('text'); console.log('[KXQ-SEL] switched', JSON.stringify(rr && rr.oks)); } catch (e) { console.log('[KXQ-SEL] switch err', e && e.message); } return; }
            if (++tries < 120) setTimeout(goText, 500);
          })();
        }
      });
    } catch (e) {}
  }

  try { if (window.__kxqGameSelectTimer) clearInterval(window.__kxqGameSelectTimer); } catch (e) {}
  window.__kxqGameSelectTimer = setInterval(tick, 900);
  setTimeout(tick, 800);
})();
