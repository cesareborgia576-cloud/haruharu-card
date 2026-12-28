/* ============================================================
   《加载提醒 · 本地内嵌版遮罩》
   口径：
   · 仅服务「脚本已内置在卡里」的本地内嵌版；
   · 若热更加载器在场（__TH_LOADER_PRESENT__ / __TH_LOADER_MASK_DONE__ / data-owner="hot-loader"），
     本脚本立即退出，绝不与热更加载器争抢遮罩权。
   · 不以 #chat .mes 或 thUiModeIs 作为完成判据，也不在点击屏幕时误撤；
     仅在当前模式真实 UI 根挂载完成（游戏壳 / 开局向导 / 文字状态栏或皮肤）后摘除。
   · 每秒刷 data-hb 心跳：存活期间核心孤儿清扫绝不误杀；若 iframe 被酒馆回收导致心跳停跳
     >= 10s，核心孤儿清扫自动摘除，绝不永久卡死。
   ============================================================ */
(function () {
  'use strict';

  function topWin() {
    try { if (window.top && window.top.document) return window.top; } catch (e0) {}
    try { if (window.parent && window.parent.document) return window.parent; } catch (e1) {}
    return window;
  }
  function topDoc() {
    try { var w = topWin(); if (w && w.document && w.document.documentElement) return w.document; } catch (e0) {}
    try { if (document && document.documentElement) return document; } catch (e1) {}
    return null;
  }

  /* 热更版由 loader 独占遮罩权，这里直接退出 */
  try {
    var TW = topWin();
    if (window.__TH_LOADER_PRESENT__ || window.__TH_LOADER_MASK_DONE__) return;
    if (TW && (TW.__TH_LOADER_PRESENT__ || TW.__TH_LOADER_MASK_DONE__)) return;
    var _d0 = topDoc();
    var _ex = _d0 && _d0.getElementById('th-boot-mask');
    if (_ex) return;
  } catch (e0) {}

  var ID = 'th-boot-mask';
  var STYLE_ID = 'th-boot-mask-style';
  var T0 = Date.now();
  var HARD_MS = 25000;
  var MIN_MS = 350;
  var timer = null;
  var hbTimer = null;
  var closed = false;

  function ensureStyle(d) {
    try {
      if (d.getElementById(STYLE_ID)) return;
      var st = d.createElement('style');
      st.id = STYLE_ID;
      st.textContent = '@keyframes thBootSpin{to{transform:rotate(360deg)}}'
        + '@keyframes thBootFade{from{opacity:0}to{opacity:1}}';
      (d.head || d.documentElement).appendChild(st);
    } catch (e) {}
  }

  function show(main, sub) {
    if (closed) return;
    try {
      var d = topDoc(); if (!d) return;
      ensureStyle(d);
      var w = d.getElementById(ID);
      if (w && w.getAttribute('data-owner') === 'hot-loader') { closed = true; return; }
      if (!w) {
        w = d.createElement('div');
        w.id = ID;
        w.setAttribute('data-owner', 'bootmask');
        w.setAttribute('data-t0', String(T0));
        w.setAttribute('data-hb', String(Date.now()));
        w.setAttribute('style',
          'position:fixed;inset:0;width:100vw;height:100vh;margin:0;z-index:2147483646;display:flex;align-items:center;justify-content:center;'
          + 'background:rgba(10,8,5,.66);pointer-events:none;animation:thBootFade .22s ease-out;transition:opacity .2s ease;');
        w.innerHTML =
          '<div id="th-boot-box" style="pointer-events:auto;min-width:240px;max-width:82vw;padding:20px 26px;border-radius:14px;text-align:center;'
          + 'background:linear-gradient(160deg,rgba(32,25,16,.97),rgba(14,11,7,.98));'
          + 'border:1px solid rgba(214,180,104,.46);'
          + 'box-shadow:0 18px 48px rgba(0,0,0,.62),inset 0 1px 0 rgba(255,245,215,.06);">'
          + '<div style="width:32px;height:32px;margin:0 auto 12px;border-radius:50%;'
          + 'border:2.5px solid rgba(230,205,140,.20);border-top-color:#e8cb92;animation:thBootSpin .9s linear infinite;"></div>'
          + '<div id="th-boot-main" style="font-size:15px;font-weight:700;letter-spacing:.06em;color:#f6e6c2;'
          + 'font-family:system-ui,-apple-system,\'Microsoft YaHei\',\'Noto Sans SC\',sans-serif;">脚本加载中…</div>'
          + '<div id="th-boot-sub" style="margin-top:7px;font-size:11.5px;line-height:1.55;color:rgba(222,205,172,.78);'
          + 'font-family:inherit;">正在初始化卡牌界面</div>'
          + '<div style="margin:12px auto 0;width:220px;max-width:72vw;height:6px;border-radius:999px;background:rgba(255,255,255,.1);overflow:hidden;">'
          + '<div id="th-boot-bar" style="height:100%;width:8%;border-radius:999px;background:linear-gradient(90deg,#c8a45c,#f2d590);transition:width .22s ease;"></div>'
          + '</div></div>';
        (d.body || d.documentElement).appendChild(w);
      } else {
        w.setAttribute('data-hb', String(Date.now()));
      }
      var a = d.getElementById('th-boot-main'); if (a && main) a.textContent = main;
      var b = d.getElementById('th-boot-sub'); if (b && sub) b.textContent = sub;
    } catch (e) {}
  }

  function setProgress(pct, main, sub) {
    if (closed) return;
    try {
      var d = topDoc(); if (!d) return;
      var a = d.getElementById('th-boot-main'); if (a && main) a.textContent = main;
      var b = d.getElementById('th-boot-sub'); if (b && sub) b.textContent = sub;
      var bar = d.getElementById('th-boot-bar');
      if (bar && typeof pct === 'number') bar.style.width = Math.max(6, Math.min(100, Math.round(pct))) + '%';
    } catch (e) {}
  }

  function coreState() {
    var hasSum = false, hasSpr = false;
    try {
      var tw = topWin();
      var mods = tw && tw.__kxqGameModules;
      if (mods && typeof mods.forEach === 'function') {
        mods.forEach(function (m) {
          if (!m || !m.core) return;
          if (m.work === 'summer' || m.id === 2) hasSum = true;
          if (m.work === 'spring' || m.id === 15) hasSpr = true;
        });
      }
    } catch (e) {}
    return { summer: hasSum, spring: hasSpr, count: (hasSum ? 1 : 0) + (hasSpr ? 1 : 0) };
  }

  function hide() {
    if (closed) return;
    closed = true;
    try { if (timer) { clearTimeout(timer); timer = null; } } catch (e0) {}
    try { if (hbTimer) { clearInterval(hbTimer); hbTimer = null; } } catch (e1) {}
    try {
      var d = topDoc(); if (!d) return;
      var el = d.getElementById(ID);
      if (el && el.getAttribute('data-owner') !== 'hot-loader') {
        el.style.opacity = '0';
        setTimeout(function () { try { if (el.parentNode) el.parentNode.removeChild(el); } catch (eR) {} }, 200);
      }
    } catch (e) {}
  }

  function detectMode() {
    try {
      var w = topWin();
      var h = String((w && w.location && w.location.hash) || location.hash || '');
      if (h.indexOf('sprmode=text') >= 0) return 'text';
      if (h.indexOf('sprmode=game') >= 0) return 'game';
      var ls = (w && w.localStorage) || localStorage;
      var m = String(ls.getItem('SPR_UI_MODE') || ls.getItem('SPR_UNIFIED_MODE') || '');
      if (m === 'text') return 'text';
    } catch (e) {}
    return 'game';
  }

  function ready() {
    var d = topDoc();
    if (!d) return false;
    var m = detectMode();
    try {
      if (m === 'text') {
        if (d.querySelector('.hb-tabs, #haru-status-host')) return true;
        if (d.getElementById('haru-txt-skin')) return true;
      } else {
        var cs = coreState();
        var uiOk = !!(d.getElementById('th-gal-shell-root') || d.querySelector('#th-gal-title-screen, #spr-open-mask, .kxq-open-wrap'));
        if (uiOk && cs.count >= 2) return true;
        if (cs.count === 0) {
          setProgress(22, '脚本加载中…', '正在初始化双核引擎 (0/2)…');
        } else if (!cs.spring) {
          setProgress(62, '脚本加载中…', '正在初始化双核引擎 (1/2 · 等待春日核心)…');
        } else if (!cs.summer) {
          setProgress(62, '脚本加载中…', '正在初始化双核引擎 (1/2 · 等待夏日核心)…');
        } else {
          setProgress(88, '脚本加载中…', '双核引擎已就绪 (2/2)，正在挂载界面…');
        }
      }
    } catch (e0) {}
    if (Date.now() - T0 > HARD_MS) return true;
    return false;
  }

  function tick() {
    if (closed) return;
    try {
      var d = topDoc();
      var bm = d && d.getElementById(ID);
      if (bm && bm.getAttribute('data-owner') === 'hot-loader') { closed = true; return; }
      if (bm) bm.setAttribute('data-hb', String(Date.now()));
      if (Date.now() - T0 > HARD_MS) { hide(); return; }
      if ((Date.now() - T0) >= MIN_MS && ready()) { setProgress(100, '加载完成', detectMode() === 'text' ? '界面已就绪' : '双核引擎已就绪 (2/2)'); hide(); return; }
      timer = setTimeout(tick, 180);
    } catch (e) { hide(); }
  }

  show('脚本加载中…', '正在初始化卡牌界面');
  if (!topDoc()) setTimeout(function () { show('脚本加载中…', '正在初始化卡牌界面'); }, 60);
  hbTimer = setInterval(function () {
    try {
      if (closed) { clearInterval(hbTimer); hbTimer = null; return; }
      var bm = topDoc() && topDoc().getElementById(ID);
      if (bm && bm.getAttribute('data-owner') === 'bootmask') bm.setAttribute('data-hb', String(Date.now()));
    } catch (eH) {}
  }, 1000);
  tick();

  try {
    window.addEventListener('th-scripts-ready', hide, false);
    var TW2 = topWin();
    if (TW2 && TW2 !== window) TW2.addEventListener('th-scripts-ready', hide, false);
  } catch (e4) {}

  /* 清理旧版热更加载器遗留的 xz-hot-mask / spr-hot-boot（仅非热更卡） */
  try {
    setInterval(function () {
      try {
        var w = topWin();
        if (window.__TH_LOADER_PRESENT__ || (w && w.__TH_LOADER_PRESENT__)) return;
        var _dx = topDoc(); if (!_dx) return;
        ['xz-hot-mask', 'spr-hot-boot'].forEach(function (id) {
          var _xm = _dx.getElementById(id);
          if (_xm && _xm.parentNode) _xm.parentNode.removeChild(_xm);
        });
      } catch (eX) {}
    }, 2000);
  } catch (eXI) {}
})();