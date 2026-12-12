(function () {
  'use strict';
  /* SPR_HARD_GATE：文字版不挂游戏选择 */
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

  /* 2026-12-07：每次页面/脚本初始化都清掉上次选择，否则新开游戏回到不了作品 2 选 1 */
  try { window.__kxqGameChosen = ''; window.__kxqGameSelectDismissed = false; window.__kxqForceSelect = false; window.__kxqProceed = false; } catch (eReset) {}

  var HOST = (function () {
    try { if (window.top && window.top.document && window.top.document.body) return window.top; } catch (e) {}
    return window;
  })();
  function getDoc() { try { return HOST.document || document; } catch (e) { return document; } }
  /* 2026-12-08：开局先藏住原版标题内层，等作品选择页贴上来再露，避免第二页先闪 */
  try { var _bootD = getDoc(); if (_bootD && _bootD.body) _bootD.body.classList.add('kxq-boot'); } catch (eBoot0) {}
  setTimeout(function () { try { var _bootD2 = getDoc(); if (_bootD2 && _bootD2.body) _bootD2.body.classList.remove('kxq-boot'); } catch (eBoot1) {} }, 2500);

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
      try { M.replaceMvuData(root, { message_id: 'latest' }); } catch (e2) {}
    } catch (e) {}
  }

  var STYLE_ID = 'kxq-game-select-style';
  var OVERLAY_CLASS = 'kxq-game-select';
  var BG_URL = 'https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shrine-v3@main/shrine_v3/yard_day.jpg';

  function ensureStyle(d) {
    if (d.getElementById(STYLE_ID)) return;
    var st = d.createElement('style');
    st.id = STYLE_ID;
    st.textContent = `
body.kxq-boot .th-gal-title-screen .th-gal-title-inner{visibility:hidden !important;}
.${OVERLAY_CLASS}{
  position:absolute;inset:0;z-index:2147483000;display:flex;flex-direction:column;
  overflow:hidden;color:#f6e3b4;
  font-family:system-ui,-apple-system,"Noto Sans SC","Microsoft YaHei",sans-serif;
  background:linear-gradient(180deg,rgba(8,6,3,.42) 0%,rgba(8,6,3,.62) 48%,rgba(6,5,3,.9) 100%),url("${BG_URL}") center/cover no-repeat;
  --kg-gold:#f6e3b4;--kg-gold2:#e0b96f;--kg-gold3:#c8a45c;--kg-muted:#cbb98f;--kg-line:rgba(200,164,92,.34);
  --kg-serif:"Noto Serif SC","Songti SC","STSong","SimSun",serif;
}
.${OVERLAY_CLASS}::after{
  content:"";position:absolute;inset:0;pointer-events:none;z-index:2;
  background:radial-gradient(120% 100% at 50% 48%,transparent 44%,rgba(0,0,0,.66) 100%);
}
.${OVERLAY_CLASS} .kg-stage{position:relative;z-index:3;flex:1 1 auto;min-height:0;display:flex;flex-direction:column;
  overflow-y:auto;padding:clamp(8px,2.1vh,22px) clamp(12px,3vw,30px);box-sizing:border-box;}
/* 通用底部 */
.${OVERLAY_CLASS} .kg-foot{flex:0 0 auto;display:flex;align-items:center;justify-content:center;gap:8px;margin-top:clamp(6px,1.2vh,12px)}
.${OVERLAY_CLASS} .kg-ghost{padding:5px 14px;border-radius:999px;cursor:pointer;border:1px solid rgba(226,184,87,.42);
  background:rgba(14,10,6,.68);color:#f2dfb2;font-size:10.5px;letter-spacing:.14em;}
.${OVERLAY_CLASS} .kg-ghost:hover{border-color:#ffe49c;color:#fff8e0;background:rgba(214,168,72,.2)}
.${OVERLAY_CLASS} .kg-note{flex:0 0 auto;text-align:center;font-size:9.5px;letter-spacing:.12em;color:rgba(235,214,168,.72);margin-top:4px;text-shadow:0 1px 4px rgba(0,0,0,.85)}

/* ══ A · 双子卡（不截字 + 高亮暗金立体标题） ══ */
.${OVERLAY_CLASS} .kgA-head{flex:0 0 auto;text-align:center}
.${OVERLAY_CLASS} .kgA-eyebrow{font-size:9.5px;letter-spacing:.36em;color:#f3dca6;text-transform:uppercase;text-shadow:0 1px 6px rgba(0,0,0,.95)}
.${OVERLAY_CLASS} .kgA-title{
  margin-top:4px;font-family:var(--kg-serif);font-weight:900;letter-spacing:.16em;line-height:1.1;
  font-size:clamp(26px,4.8vh,48px);
  background:linear-gradient(180deg,#fffef4 0%,#ffebb0 28%,#f0c154 62%,#c98d26 88%,#f6d884 100%);
  -webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent;
  filter:drop-shadow(0 1px 0 rgba(52,28,4,.98)) drop-shadow(0 4px 10px rgba(0,0,0,.96)) drop-shadow(0 0 22px rgba(245,198,90,.75));
}
.${OVERLAY_CLASS} .kgA-sub{margin-top:4px;font-size:10px;letter-spacing:.3em;color:#f4dfa9;text-shadow:0 1px 6px rgba(0,0,0,.95)}
.${OVERLAY_CLASS} .kgA-rule{display:flex;align-items:center;gap:10px;width:min(92%,620px);margin:clamp(6px,1.2vh,13px) auto 0}
.${OVERLAY_CLASS} .kgA-rule::before,.${OVERLAY_CLASS} .kgA-rule::after{content:"";height:1px;flex:1;
  background:linear-gradient(90deg,transparent,rgba(240,198,104,.75),transparent)}
.${OVERLAY_CLASS} .kgA-rule span{font-size:10px;letter-spacing:.42em;color:#ffdf8c;white-space:nowrap;text-shadow:0 1px 6px rgba(0,0,0,.95)}
.${OVERLAY_CLASS} .kgA-works{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:1fr 1fr;gap:clamp(8px,1.6vw,16px);
  width:min(96%,760px);margin:clamp(6px,1.3vh,14px) auto 0;align-items:stretch}
.${OVERLAY_CLASS} .kgA-card{
  position:relative;display:flex !important;flex-direction:column !important;align-items:stretch !important;justify-content:space-between !important;
  width:100% !important;box-sizing:border-box !important;height:auto !important;min-height:0;
  text-align:left !important;overflow:hidden;
  padding:clamp(10px,1.6vh,16px) clamp(12px,1.8vw,18px) !important;
  border:1px solid rgba(226,184,87,.48);border-radius:14px;
  background:linear-gradient(160deg,#221c13,#0f0c08);color:#f6e3b4;cursor:pointer;
  box-shadow:0 10px 26px rgba(0,0,0,.52),inset 0 1px 0 rgba(255,238,190,.1);
  transition:transform .25s,border-color .25s,box-shadow .25s;
}
.${OVERLAY_CLASS} .kgA-card .kgA-bg{position:absolute;inset:0;transform:scale(1.02);transition:transform .5s}
.${OVERLAY_CLASS} .kgA-card.spring .kgA-bg{background:radial-gradient(120% 92% at 18% 0%,rgba(226,184,87,.18),transparent 58%),radial-gradient(80% 60% at 80% 100%,rgba(90,72,40,.32),transparent 70%),linear-gradient(160deg,#241d12,#0b0906 72%)}
.${OVERLAY_CLASS} .kgA-card.summer .kgA-bg{background:radial-gradient(120% 92% at 82% 0%,rgba(150,166,176,.14),transparent 58%),radial-gradient(80% 60% at 18% 100%,rgba(60,54,46,.32),transparent 70%),linear-gradient(160deg,#1b1a20,#0b0a0d 72%)}
.${OVERLAY_CLASS} .kgA-card::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,transparent 45%,rgba(6,5,4,.72) 100%)}
.${OVERLAY_CLASS} .kgA-wm{position:absolute;right:-4px;bottom:-14%;font-family:var(--kg-serif);font-weight:900;
  font-size:clamp(80px,12vh,138px);line-height:1;color:rgba(246,227,180,.06);pointer-events:none}
.${OVERLAY_CLASS} .kgA-top{position:relative;z-index:2;width:100%;display:flex;align-items:center;justify-content:space-between;flex:0 0 auto}
.${OVERLAY_CLASS} .kgA-badge{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;
  border:1px solid rgba(226,184,87,.52);background:rgba(10,8,5,.58);font-size:9px;letter-spacing:.12em;color:#f3cf7a}
.${OVERLAY_CLASS} .kgA-badge i{width:4px;height:4px;border-radius:50%;background:#f3cf7a;box-shadow:0 0 7px #f3cf7a}
.${OVERLAY_CLASS} .kgA-idx{font-family:var(--kg-serif);font-size:14px;color:rgba(246,227,180,.46)}
.${OVERLAY_CLASS} .kgA-body{position:relative;z-index:2;width:100%;margin-top:0;padding:6px 0 4px;flex:1 1 auto;display:flex;flex-direction:column;justify-content:center}
.${OVERLAY_CLASS} .kgA-body h2{margin:0;font-family:var(--kg-serif);font-weight:900;letter-spacing:.06em;line-height:1.15;
  font-size:clamp(18px,2.9vh,28px);
  background:linear-gradient(180deg,#fffdf0,#ffe7a3 48%,#d9a344);
  -webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent}
.${OVERLAY_CLASS} .kgA-body h2 span{font-size:.62em;-webkit-text-fill-color:rgba(246,227,180,.78);margin-left:.1em}
.${OVERLAY_CLASS} .kgA-body p{margin:5px 0 0;font-size:clamp(10px,1.45vh,12px);line-height:1.55;color:rgba(232,216,180,.9)}
.${OVERLAY_CLASS} .kgA-foot{position:relative;z-index:2;width:100%;flex:0 0 auto;margin-top:6px;padding-top:6px;border-top:1px solid rgba(226,184,87,.24);
  display:flex;align-items:center;justify-content:space-between;font-size:10.5px;letter-spacing:.16em;color:#f3cf7a}
.${OVERLAY_CLASS} .kgA-arrow{font-size:14px;transition:transform .25s}
.${OVERLAY_CLASS} .kgA-card:hover,.${OVERLAY_CLASS} .kgA-card:focus-visible{transform:translateY(-4px);border-color:rgba(226,184,87,.78);
  box-shadow:0 18px 40px rgba(0,0,0,.55),0 0 22px rgba(200,164,92,.14);outline:none}
.${OVERLAY_CLASS} .kgA-card:hover .kgA-bg{transform:scale(1.06)}
.${OVERLAY_CLASS} .kgA-card:hover .kgA-arrow{transform:translateX(5px);color:#fff6d8}

@media (max-width:520px){
  .${OVERLAY_CLASS} .kgA-works{grid-template-columns:1fr;overflow-y:auto}
  .${OVERLAY_CLASS} .kgA-card{min-height:150px}

}
`;
    (d.head || d.documentElement).appendChild(st);
  }

  function noteHtml() {
    return '<div class="kg-note">原创＝春日狂想曲（本卡）　原作＝夏日狂想曲</div>';
  }

  function htmlA() {
    return '<div class="kgA-head">'
      + '<div class="kgA-eyebrow">HARUHI RHAPSODY · 二合一</div>'
      + '<div class="kgA-title">春日狂想曲</div>'
      + '<div class="kgA-sub">夏越村 · 三段物语</div>'
      + '<div class="kgA-rule"><span>选择作品</span></div>'
      + '</div>'
      + '<div class="kgA-works">'
      + '<button type="button" class="kgA-card spring" data-k="spring">'
      + '<div class="kgA-bg"></div><div class="kgA-wm">春</div>'
      + '<div class="kgA-top"><span class="kgA-badge"><i></i>原创 · 春日线</span><span class="kgA-idx">壹</span></div>'
      + '<div class="kgA-body"><h2>春日<span>狂想曲</span></h2><p>蝉鸣、旧宅与三条交错的命运线。<br>从一场迟到了八年的夏天开始。</p></div>'
      + '<div class="kgA-foot"><span>进入春日线</span><span class="kgA-arrow">→</span></div>'
      + '</button>'
      + '<button type="button" class="kgA-card summer" data-k="summer">'
      + '<div class="kgA-bg"></div><div class="kgA-wm">夏</div>'
      + '<div class="kgA-top"><span class="kgA-badge"><i></i>原作 · 夏日线</span><span class="kgA-idx">贰</span></div>'
      + '<div class="kgA-body"><h2>夏日<span>狂想曲</span></h2><p>海风、白裙与不肯结束的暑假。<br>在姑母家的屋檐下，重新认识每一个人。</p></div>'
      + '<div class="kgA-foot"><span>进入夏日线</span><span class="kgA-arrow">→</span></div>'
      + '</button>'
      + '</div>'
      + '<div class="kg-foot"><button type="button" class="kg-ghost" data-gs-back="1">返回主菜单</button></div>'
      + noteHtml();
  }

  function removeOverlay(sel) {
    try { if (sel && sel.parentNode) sel.parentNode.removeChild(sel); } catch (e) {}
    try { var _tsB = getDoc().getElementById('th-gal-title-screen'); if (_tsB) { _tsB.classList.remove('kxq-wait'); _tsB.classList.remove('kxq-boot'); } } catch (eB4) {}
    try { getDoc().body.classList.remove('kxq-boot'); } catch (eB5) {}
  }

  function choose(sel, k) {
    if (!k) return;
    if (k === 'spring') {
      window.__kxqGameChosen = 'spring';
      setMode('原创');
      removeOverlay(sel);
      /* 选完春日再放行「开始游戏」，让第二页正常出来，不叠弹层 */
      window.__kxqProceed = true;
      try { var _sb2 = getDoc().getElementById('th-title-btn-start'); if (_sb2) _sb2.click(); } catch (eSB) {}
      setTimeout(function () { window.__kxqProceed = false; }, 400);
    } else if (k === 'summer') {
      window.__kxqGameChosen = 'summer';
      setMode('原作');
      removeOverlay(sel);
      var d = getDoc();
      var tries = 0;
      (function goText() {
        var f = window.__SPR_SWITCH_MODE__ || (window.top && window.top.__SPR_SWITCH_MODE__);
        if (!f) for (var i = 0; i < d.querySelectorAll('iframe').length; i++) {
          try { var w = d.querySelectorAll('iframe')[i].contentWindow; if (w && typeof w.__SPR_SWITCH_MODE__ === 'function') { f = w.__SPR_SWITCH_MODE__; break; } } catch (e) {}
        }
        if (typeof f === 'function') { try { f('text'); } catch (e) {} return; }
        if (++tries < 120) setTimeout(goText, 500);
      })();
    }
  }

  function bind(sel) {
    sel.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('[data-k],[data-gs-back]') : null;
      if (!b || !sel.contains(b)) return;
      ev.stopPropagation(); ev.preventDefault();
      if (b.hasAttribute('data-gs-back')) {
        window.__kxqGameSelectDismissed = true;
        removeOverlay(sel);
        return;
      }
      choose(sel, b.getAttribute('data-k'));
    });

  }

  var _seenNewChatSeq = (function () { try { return Number((HOST && HOST.__thNewChatSeq) || 0); } catch (e) { return 0; } })();
  var _seenTitleNode = null;
  function _revealTitle(d) {
    try { var _tsR = d && d.getElementById('th-gal-title-screen'); if (_tsR) _tsR.classList.remove('kxq-boot'); } catch (eR1) {}
    try { if (d && d.body) d.body.classList.remove('kxq-boot'); } catch (eR2) {}
  }
  function tick() {
    try {
      var d = getDoc(); if (!d || !d.body) return;
      var ts = d.getElementById('th-gal-title-screen');
      /* ★ 2026-12-13：新开聊天检测（不刷新网页也会重建 #th-gal-title-screen 或递增 __thNewChatSeq）
         旧版 __kxqGameChosen 跨聊天残留，导致新聊天的 .th-gal-title-screen.kxq-boot 永远卡在空白背景！ */
      var curSeq = 0;
      try { curSeq = Number((HOST && HOST.__thNewChatSeq) || 0); } catch (eSq) {}
      if (curSeq !== _seenNewChatSeq || (ts && _seenTitleNode && ts !== _seenTitleNode)) {
        _seenNewChatSeq = curSeq;
        _seenTitleNode = ts;
        window.__kxqGameChosen = '';
        window.__kxqGameSelectDismissed = false;
        window.__kxqForceSelect = false;
      } else if (ts && !_seenTitleNode) {
        _seenTitleNode = ts;
      }
      if (window.__kxqGameChosen || window.__kxqGameSelectDismissed) {
        _revealTitle(d);
        return;
      }
      if (d.body.classList.contains('haru-txt-mode')) { _revealTitle(d); return; }
      if (!ts || ts.hasAttribute('hidden') || (ts.style && ts.style.display === 'none')) {
        /* 标题关掉（进游戏）时把遮罩摘掉，别压着游戏 */
        try { var _old = d.querySelector('.' + OVERLAY_CLASS); if (_old) _old.remove(); } catch (eOld) {}
        return;
      }
      var _sb = d.getElementById('th-title-btn-start');
      var _menuBox = d.getElementById('th-gal-title-menu-box');
      var _menuVisible = !!(_sb && _menuBox && !_menuBox.hasAttribute('hidden'));
      if (!_menuVisible && !window.__kxqForceSelect) {
        _revealTitle(d);
        return;
      }
      /* 遮罩挂壳根，不挂标题屏：标题重画不会把它洗掉，避免「盖上去→被洗→再盖上」的闪 */
      if (d.querySelector('.' + OVERLAY_CLASS)) { _revealTitle(d); return; }
      ensureStyle(d);
      var sel = d.createElement('div');
      sel.className = OVERLAY_CLASS;
      sel.innerHTML = '<div class="kg-stage">' + htmlA() + '</div>';
      bind(sel);
      (ts.parentNode || ts).appendChild(sel);
      _revealTitle(d);
      window.__kxqForceSelect = false;
    } catch (e) {}
  }


  /* 2026-12-07：点「开始游戏」时重新弹出作品 2 选 1（以前按掉一次就再也不回来） */
  try {
    var _sdHook = getDoc();
    if (!_sdHook.__kxqStartHook) {
      _sdHook.__kxqStartHook = 1;
      _sdHook.addEventListener('click', function (ev) {
        var _ht = ev.target;
        if (!_ht || !_ht.closest) return;
        if (_ht.closest('#th-title-btn-start')) {
          if (window.__kxqProceed) { window.__kxqProceed = false; return; }
          ev.stopPropagation();
          ev.preventDefault();
          window.__kxqGameChosen = '';
          window.__kxqGameSelectDismissed = false;
          window.__kxqForceSelect = true;
          setTimeout(function () { try { tick(); } catch (eT0) {} }, 80);
        }
      }, true);
    }
  } catch (eHook) {}

  try { if (window.__kxqGameSelectTimer) clearInterval(window.__kxqGameSelectTimer); } catch (e) {}
  window.__kxqGameSelectTimer = setInterval(tick, 900);
  /* ★ 2026-12-08：头 3 秒 150ms 快拍，标题一建出来就贴遮罩，不再先露原版再盖。 */
  try { tick(); } catch (eK0) {}
  try { setTimeout(tick, 0); setTimeout(tick, 150); setTimeout(tick, 400); } catch (eK1) {}
  var __kxqFastTimer = setInterval(function () { try { tick(); } catch (eK2) {} }, 150);
  setTimeout(function () { try { clearInterval(__kxqFastTimer); } catch (eK3) {} }, 3000);
})();
