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
  var BG_URL = 'https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-village@main/scenes/1790783022588.jpg';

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
  padding:clamp(14px,3.2vh,28px) clamp(14px,3.4vw,34px);}
.${OVERLAY_CLASS} .kg-style-switch{
  position:absolute;top:7px;right:8px;z-index:12;display:flex;align-items:center;gap:4px;
  padding:3px 5px;border-radius:999px;background:rgba(8,6,3,.62);border:1px solid rgba(200,164,92,.24);
  font-size:9px;letter-spacing:.1em;color:rgba(203,185,143,.62);
}
.${OVERLAY_CLASS} .kg-style-switch b{font-weight:600;margin-right:2px}
.${OVERLAY_CLASS} .kg-style-switch button{
  width:18px;height:16px;border-radius:8px;border:1px solid rgba(200,164,92,.3);
  background:transparent;color:rgba(203,185,143,.75);font-size:9px;cursor:pointer;line-height:1;padding:0;
}
.${OVERLAY_CLASS} .kg-style-switch button.on{background:linear-gradient(160deg,#f6e3b4,#c8a45c);color:#1a1408;border-color:#f6e3b4;font-weight:800}
/* 通用底部 */
.${OVERLAY_CLASS} .kg-foot{flex:0 0 auto;display:flex;align-items:center;justify-content:center;gap:8px;margin-top:clamp(8px,1.6vh,14px)}
.${OVERLAY_CLASS} .kg-ghost{padding:6px 14px;border-radius:999px;cursor:pointer;border:1px solid rgba(200,164,92,.28);
  background:rgba(10,8,5,.5);color:rgba(203,185,143,.85);font-size:10px;letter-spacing:.14em;}
.${OVERLAY_CLASS} .kg-ghost:hover{border-color:rgba(226,184,87,.7);color:#f6e3b4;background:rgba(200,164,92,.1)}
.${OVERLAY_CLASS} .kg-note{flex:0 0 auto;text-align:center;font-size:9px;letter-spacing:.12em;color:rgba(203,185,143,.55);margin-top:5px}

/* ══ A · 双子卡 ══ */
.${OVERLAY_CLASS} .kgA-head{flex:0 0 auto;text-align:center}
.${OVERLAY_CLASS} .kgA-eyebrow{font-size:9px;letter-spacing:.38em;color:rgba(203,185,143,.72);text-transform:uppercase}
.${OVERLAY_CLASS} .kgA-title{margin-top:6px;font-family:var(--kg-serif);font-weight:900;letter-spacing:.14em;line-height:1.05;font-size:clamp(28px,5.4vh,52px);background:linear-gradient(180deg,#f6e3b4 0%,#e0b96f 34%,#b8923f 68%,#8a6a2f 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 20px rgba(226,184,87,.6)) drop-shadow(0 4px 14px rgba(0,0,0,.9));}
.${OVERLAY_CLASS} .kgA-sub{margin-top:5px;font-size:9.5px;letter-spacing:.3em;color:rgba(203,185,143,.64)}
.${OVERLAY_CLASS} .kgA-rule{display:flex;align-items:center;gap:10px;width:min(92%,620px);margin:clamp(10px,2vh,18px) auto 0}
.${OVERLAY_CLASS} .kgA-rule::before,.${OVERLAY_CLASS} .kgA-rule::after{content:"";height:1px;flex:1;
  background:linear-gradient(90deg,transparent,rgba(200,164,92,.55),transparent)}
.${OVERLAY_CLASS} .kgA-rule span{font-size:9.5px;letter-spacing:.44em;color:#e0b96f;white-space:nowrap}
.${OVERLAY_CLASS} .kgA-works{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:1fr 1fr;gap:clamp(8px,1.6vw,16px);
  width:min(96%,760px);margin:clamp(10px,1.8vh,18px) auto 0;align-items:stretch}
.${OVERLAY_CLASS} .kgA-card{position:relative;display:flex;flex-direction:column;text-align:left;overflow:hidden;
  padding:clamp(11px,1.8vw,20px);border:1px solid var(--kg-line);border-radius:14px;
  background:linear-gradient(160deg,#221d15,#0f0c08);color:#f6e3b4;cursor:pointer;
  box-shadow:0 10px 26px rgba(0,0,0,.45),inset 0 1px 0 rgba(246,227,180,.06);
  transition:transform .25s,border-color .25s,box-shadow .25s;}
.${OVERLAY_CLASS} .kgA-card .kgA-bg{position:absolute;inset:0;transform:scale(1.02);transition:transform .5s}
. .kgA-card.spring .kgA-bg{background:radial-gradient(120% 92% at 18% 0%,rgba(196,170,104,.16),transparent 58%),radial-gradient(80% 60% at 80% 100%,rgba(90,72,40,.3),transparent 70%),linear-gradient(160deg,#241d12,#0b0906 72%)}
. .kgA-card.summer .kgA-bg{background:radial-gradient(120% 92% at 82% 0%,rgba(150,166,176,.13),transparent 58%),radial-gradient(80% 60% at 18% 100%,rgba(60,54,46,.3),transparent 70%),linear-gradient(160deg,#1b1a20,#0b0a0d 72%)}
.${OVERLAY_CLASS} .kgA-card::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,transparent 40%,rgba(6,5,4,.76) 100%)}
.${OVERLAY_CLASS} .kgA-wm{position:absolute;right:-4px;bottom:-14%;font-family:var(--kg-serif);font-weight:900;
  font-size:clamp(90px,13vh,150px);line-height:1;color:rgba(246,227,180,.055);pointer-events:none}
.${OVERLAY_CLASS} .kgA-top{position:relative;z-index:2;display:flex;align-items:center;justify-content:space-between}
.${OVERLAY_CLASS} .kgA-badge{display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:999px;
  border:1px solid rgba(226,184,87,.44);background:rgba(10,8,5,.5);font-size:8.5px;letter-spacing:.14em;color:#e0b96f}
.${OVERLAY_CLASS} .kgA-badge i{width:4px;height:4px;border-radius:50%;background:#e0b96f;box-shadow:0 0 7px #e0b96f}
.${OVERLAY_CLASS} .kgA-idx{font-family:var(--kg-serif);font-size:14px;color:rgba(246,227,180,.38)}
.${OVERLAY_CLASS} .kgA-body{position:relative;z-index:2;margin-top:auto;padding-top:12px}
.${OVERLAY_CLASS} .kgA-body h2{margin:0;font-family:var(--kg-serif);font-weight:900;letter-spacing:.06em;line-height:1.1;
  font-size:clamp(19px,3.2vh,30px);
  background:linear-gradient(180deg,#fff6d8,#f6e3b4 46%,#cfa85f);
  -webkit-background-clip:text;background-clip:text;color:transparent}
.${OVERLAY_CLASS} .kgA-body h2 span{font-size:.6em;-webkit-text-fill-color:rgba(246,227,180,.6);margin-left:.1em}
.${OVERLAY_CLASS} .kgA-body p{margin:7px 0 0;font-size:clamp(9.5px,1.4vh,12px);line-height:1.85;color:rgba(203,185,143,.82)}
.${OVERLAY_CLASS} .kgA-foot{position:relative;z-index:2;margin-top:10px;padding-top:8px;border-top:1px solid rgba(200,164,92,.2);
  display:flex;align-items:center;justify-content:space-between;font-size:10px;letter-spacing:.18em;color:#e0b96f}
.${OVERLAY_CLASS} .kgA-arrow{font-size:14px;transition:transform .25s}
.${OVERLAY_CLASS} .kgA-card:hover,.${OVERLAY_CLASS} .kgA-card:focus-visible{transform:translateY(-4px);border-color:rgba(226,184,87,.78);
  box-shadow:0 18px 40px rgba(0,0,0,.55),0 0 22px rgba(200,164,92,.14);outline:none}
.${OVERLAY_CLASS} .kgA-card:hover .kgA-bg{transform:scale(1.06)}
.${OVERLAY_CLASS} .kgA-card:hover .kgA-arrow{transform:translateX(5px);color:#fff6d8}

/* ══ B · 卷轴 ══ */
.${OVERLAY_CLASS} .kgB-kicker{flex:0 0 auto;text-align:center;font-size:9px;letter-spacing:.42em;color:rgba(203,185,143,.6);text-transform:uppercase}
.${OVERLAY_CLASS} .kgB-scroll{flex:1 1 auto;min-height:0;position:relative;display:grid;grid-template-columns:1fr 1px 1fr;
  width:min(97%,760px);margin:clamp(9px,1.6vh,16px) auto 0;border:1px solid var(--kg-line);border-radius:6px;overflow:hidden;
  background:linear-gradient(90deg,#0e0b07,#1a150d 10%,#17120b 50%,#1a150d 90%,#0d0a07);
  box-shadow:0 20px 50px rgba(0,0,0,.6),inset 0 1px 0 rgba(246,227,180,.06)}
.${OVERLAY_CLASS} .kgB-scroll::before{content:"";position:absolute;inset:0;pointer-events:none;opacity:.5;
  background:repeating-linear-gradient(90deg,rgba(255,255,255,.016) 0 1px,transparent 1px 4px),repeating-linear-gradient(0deg,rgba(0,0,0,.16) 0 2px,transparent 2px 6px)}
.${OVERLAY_CLASS} .kgB-half{position:relative;display:flex;flex-direction:column;justify-content:center;
  padding:clamp(12px,2.4vw,26px);border:0;background:transparent;color:#f6e3b4;text-align:left;cursor:pointer;overflow:hidden}
.${OVERLAY_CLASS} .kgB-half .kgB-wash{position:absolute;inset:0;opacity:0;transition:opacity .35s}
.${OVERLAY_CLASS} .kgB-half.spring .kgB-wash{background:radial-gradient(120% 100% at 22% 100%,rgba(104,130,80,.22),transparent 62%)}
.${OVERLAY_CLASS} .kgB-half.summer .kgB-wash{background:radial-gradient(120% 100% at 78% 100%,rgba(74,132,150,.2),transparent 62%)}
.${OVERLAY_CLASS} .kgB-wm{position:absolute;right:-4%;bottom:-18%;font-family:var(--kg-serif);font-weight:900;
  font-size:clamp(90px,15vh,170px);line-height:1;color:rgba(246,227,180,.05);pointer-events:none;transition:color .35s}
.${OVERLAY_CLASS} .kgB-half.summer .kgB-wm{right:auto;left:-4%}
.${OVERLAY_CLASS} .kgB-inner{position:relative;z-index:2}
.${OVERLAY_CLASS} .kgB-eyebrow{display:flex;align-items:center;gap:7px;font-size:8.5px;letter-spacing:.28em;color:rgba(203,185,143,.66);margin-bottom:9px}
.${OVERLAY_CLASS} .kgB-eyebrow i{width:18px;height:1px;background:rgba(226,184,87,.5)}
.${OVERLAY_CLASS} .kgB-inner h2{margin:0;font-family:var(--kg-serif);font-weight:900;letter-spacing:.08em;line-height:1.12;
  font-size:clamp(18px,3vh,28px);background:linear-gradient(180deg,#fff6d8,#f6e3b4 44%,#cfa85f 88%);
  -webkit-background-clip:text;background-clip:text;color:transparent}
.${OVERLAY_CLASS} .kgB-inner p{margin:8px 0 0;font-size:clamp(9.5px,1.4vh,12px);line-height:1.9;color:rgba(203,185,143,.8)}
.${OVERLAY_CLASS} .kgB-cta{margin-top:12px;display:inline-flex;align-items:center;gap:8px;font-size:10px;letter-spacing:.18em;color:#e0b96f}
.${OVERLAY_CLASS} .kgB-cta span{font-size:14px;transition:transform .3s}
.${OVERLAY_CLASS} .kgB-half:hover .kgB-wash,.${OVERLAY_CLASS} .kgB-half:focus-visible .kgB-wash{opacity:1}
.${OVERLAY_CLASS} .kgB-half:hover .kgB-wm{color:rgba(246,227,180,.1)}
.${OVERLAY_CLASS} .kgB-half:hover .kgB-cta span{transform:translateX(6px)}
.${OVERLAY_CLASS} .kgB-half:focus-visible{outline:none}
.${OVERLAY_CLASS} .kgB-divider{position:relative;z-index:4;background:linear-gradient(180deg,transparent,rgba(226,184,87,.6) 18%,rgba(226,184,87,.6) 82%,transparent)}
.${OVERLAY_CLASS} .kgB-divider .d{position:absolute;left:50%;top:50%;width:7px;height:7px;transform:translate(-50%,-50%) rotate(45deg);
  background:linear-gradient(135deg,#f6e3b4,#c8a45c);box-shadow:0 0 10px rgba(246,227,180,.5)}
.${OVERLAY_CLASS} .kgB-seal{position:absolute;left:50%;top:calc(50% + 24px);transform:translateX(-50%);width:28px;height:42px;
  border:1px solid rgba(197,74,58,.7);border-radius:2px;background:rgba(120,38,30,.16);color:#d76a55;
  display:flex;align-items:center;justify-content:center;font-family:var(--kg-serif);font-size:10px;
  writing-mode:vertical-rl;letter-spacing:.06em}

/* ══ C · 选单 ══ */
.${OVERLAY_CLASS} .kgC-main{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:1.45fr 1fr;
  gap:clamp(8px,1.4vw,14px);width:min(97%,760px);margin:0 auto;align-items:stretch}
.${OVERLAY_CLASS} .kgC-preview{position:relative;overflow:hidden;border:1px solid var(--kg-line);border-radius:13px;
  background:linear-gradient(160deg,#211d16,#0d0a07);box-shadow:0 14px 36px rgba(0,0,0,.48)}
.${OVERLAY_CLASS} .kgC-bg{position:absolute;inset:0;opacity:0;transition:opacity .45s;transform:scale(1.03)}
.${OVERLAY_CLASS} .kgC-preview[data-active="spring"] .kgC-bg.spring{opacity:1;transform:scale(1)}
.${OVERLAY_CLASS} .kgC-preview[data-active="summer"] .kgC-bg.summer{opacity:1;transform:scale(1)}
.${OVERLAY_CLASS} .kgC-bg.spring{background:radial-gradient(120% 90% at 18% 0%,rgba(104,130,80,.42),transparent 58%),radial-gradient(90% 70% at 84% 100%,rgba(40,54,30,.52),transparent 72%),linear-gradient(160deg,#1d2719,#090c08 74%)}
.${OVERLAY_CLASS} .kgC-bg.summer{background:radial-gradient(120% 90% at 82% 0%,rgba(74,132,150,.38),transparent 58%),radial-gradient(90% 70% at 16% 100%,rgba(24,50,60,.52),transparent 72%),linear-gradient(160deg,#14232b,#070a0d 74%)}
.${OVERLAY_CLASS} .kgC-preview::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(6,5,4,.1),transparent 36%,rgba(6,5,4,.78) 100%)}
.${OVERLAY_CLASS} .kgC-wm{position:absolute;right:-3%;bottom:-16%;font-family:var(--kg-serif);font-weight:900;
  font-size:clamp(90px,15vh,170px);line-height:1;color:rgba(246,227,180,.06);pointer-events:none}
.${OVERLAY_CLASS} .kgC-inner{position:absolute;inset:0;z-index:3;display:flex;flex-direction:column;justify-content:flex-end;padding:clamp(12px,2vw,22px)}
.${OVERLAY_CLASS} .kgC-kicker{font-size:8.5px;letter-spacing:.3em;color:#e0b96f;margin-bottom:7px}
.${OVERLAY_CLASS} .kgC-title{margin:0;font-family:var(--kg-serif);font-weight:900;letter-spacing:.06em;line-height:1.08;
  font-size:clamp(19px,3vh,30px);background:linear-gradient(180deg,#fff6d8,#f6e3b4 44%,#cfa85f 90%);
  -webkit-background-clip:text;background-clip:text;color:transparent}
.${OVERLAY_CLASS} .kgC-desc{margin:7px 0 0;max-width:32em;font-size:clamp(9.5px,1.35vh,11.5px);line-height:1.8;color:rgba(203,185,143,.82)}
.${OVERLAY_CLASS} .kgC-meta{margin-top:6px;font-size:8.5px;letter-spacing:.18em;color:rgba(203,185,143,.55)}
.${OVERLAY_CLASS} .kgC-cta{margin-top:11px;align-self:flex-start;display:inline-flex;align-items:center;gap:9px;
  padding:8px 16px;border-radius:999px;border:1px solid rgba(246,227,180,.55);background:linear-gradient(160deg,#f6e3b4,#c8a45c);
  color:#1a1408;font-size:10px;font-weight:800;letter-spacing:.16em;cursor:pointer;box-shadow:0 7px 18px rgba(200,164,92,.2)}
.${OVERLAY_CLASS} .kgC-cta span{font-size:13px}
.${OVERLAY_CLASS} .kgC-list{display:flex;flex-direction:column;gap:clamp(6px,1.1vh,10px);min-height:0}
.${OVERLAY_CLASS} .kgC-row{position:relative;flex:1 1 0;display:flex;align-items:center;gap:10px;padding:clamp(9px,1.6vw,16px);
  border:1px solid rgba(200,164,92,.22);border-radius:12px;background:linear-gradient(160deg,rgba(33,29,22,.9),rgba(13,10,7,.92));
  color:#f6e3b4;text-align:left;cursor:pointer;overflow:hidden;transition:border-color .25s,background .25s,box-shadow .25s}
.${OVERLAY_CLASS} .kgC-row::before{content:"";position:absolute;left:0;top:0;bottom:0;width:2px;
  background:linear-gradient(180deg,transparent,#e0b96f,transparent);opacity:0;transition:opacity .25s}
.${OVERLAY_CLASS} .kgC-row .n{font-family:var(--kg-serif);font-size:clamp(15px,2vh,20px);color:rgba(246,227,180,.32);min-width:1.1em}
.${OVERLAY_CLASS} .kgC-row .b{display:flex;flex-direction:column;gap:4px;min-width:0}
.${OVERLAY_CLASS} .kgC-row .b b{font-family:var(--kg-serif);font-size:clamp(13px,1.9vh,17px);letter-spacing:.05em;color:rgba(246,227,180,.86)}
.${OVERLAY_CLASS} .kgC-row .b small{font-size:8.5px;letter-spacing:.1em;color:rgba(203,185,143,.55)}
.${OVERLAY_CLASS} .kgC-row .chev{margin-left:auto;font-size:14px;color:rgba(224,185,111,.5);transition:transform .25s}
.${OVERLAY_CLASS} .kgC-row.active,.${OVERLAY_CLASS} .kgC-row:hover{border-color:rgba(226,184,87,.7);
  background:linear-gradient(160deg,rgba(48,39,24,.92),rgba(22,17,10,.95));box-shadow:0 10px 26px rgba(0,0,0,.42),0 0 18px rgba(200,164,92,.1)}
.${OVERLAY_CLASS} .kgC-row.active::before,.${OVERLAY_CLASS} .kgC-row:hover::before{opacity:1}
.${OVERLAY_CLASS} .kgC-row.active .n,.${OVERLAY_CLASS} .kgC-row:hover .n{color:#f6e3b4}
.${OVERLAY_CLASS} .kgC-row.active .b b,.${OVERLAY_CLASS} .kgC-row:hover .b b{color:#fff6d8}
.${OVERLAY_CLASS} .kgC-row.active .chev,.${OVERLAY_CLASS} .kgC-row:hover .chev{color:#f6e3b4;transform:translateX(3px)}
.${OVERLAY_CLASS} .kgC-note{flex:0 0 auto;text-align:center;font-size:8.5px;letter-spacing:.18em;color:rgba(203,185,143,.42);padding-top:4px}

@media (max-width:520px){
  .${OVERLAY_CLASS} .kgA-works{grid-template-columns:1fr;overflow-y:auto}
  .${OVERLAY_CLASS} .kgA-card{min-height:150px}
  .${OVERLAY_CLASS} .kgB-scroll{grid-template-columns:1fr;grid-template-rows:auto 1px auto}
  .${OVERLAY_CLASS} .kgB-divider{height:1px;background:linear-gradient(90deg,transparent,rgba(226,184,87,.6),transparent)}
  .${OVERLAY_CLASS} .kgB-seal{display:none}
  .${OVERLAY_CLASS} .kgB-half{min-height:130px}
  .${OVERLAY_CLASS} .kgC-main{grid-template-columns:1fr;grid-template-rows:minmax(180px,42vh) auto}
  .${OVERLAY_CLASS} .kgC-list{flex-direction:row;min-height:74px}
  .${OVERLAY_CLASS} .kgC-row{min-height:74px}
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

  function htmlB() {
    return '<div class="kgB-kicker">HARUHI RHAPSODY · 双卷 · 择一而入</div>'
      + '<div class="kgB-scroll">'
      + '<button type="button" class="kgB-half spring" data-k="spring">'
      + '<div class="kgB-wash"></div><div class="kgB-wm">春</div>'
      + '<div class="kgB-inner"><div class="kgB-eyebrow"><i></i>ORIGINAL · 壹</div>'
      + '<h2>春日狂想曲</h2><p>蝉鸣压在屋檐上，旧宅的木门吱呀一声。<br>三条交错的命运线，从这场迟到了八年的<br>夏天开始重新缠绕。</p>'
      + '<div class="kgB-cta">展开这一卷 <span>→</span></div></div></button>'
      + '<div class="kgB-divider"><span class="d"></span><span class="kgB-seal">狂想</span></div>'
      + '<button type="button" class="kgB-half summer" data-k="summer">'
      + '<div class="kgB-wash"></div><div class="kgB-wm">夏</div>'
      + '<div class="kgB-inner"><div class="kgB-eyebrow"><i></i>ADAPTATION · 贰</div>'
      + '<h2>夏日狂想曲</h2><p>海风穿过纱帘，白裙晾在姑母家的院子里。<br>那个不肯结束的暑假，把每一个人<br>都推到了该做选择的位置。</p>'
      + '<div class="kgB-cta">展开这一卷 <span>→</span></div></div></button>'
      + '</div>'
      + '<div class="kg-foot"><button type="button" class="kg-ghost" data-gs-back="1">返回主菜单</button></div>'
      + noteHtml();
  }

  function htmlC() {
    return '<div class="kgC-main">'
      + '<section class="kgC-preview" data-active="spring">'
      + '<div class="kgC-bg spring"></div><div class="kgC-bg summer"></div><div class="kgC-wm">春</div>'
      + '<div class="kgC-inner"><div class="kgC-kicker">SELECTED WORK · 壹</div>'
      + '<h2 class="kgC-title">春日狂想曲</h2>'
      + '<p class="kgC-desc">蝉鸣、旧宅与三条交错的命运线。从一场迟到了八年的夏天开始。</p>'
      + '<div class="kgC-meta">夏越村 · 三线物语 · 二〇一八</div>'
      + '<button type="button" class="kgC-cta" data-k="active">进入此作 <span>→</span></button>'
      + '</div></section>'
      + '<nav class="kgC-list">'
      + '<button type="button" class="kgC-row active" data-k="spring" data-preview="spring"><span class="n">壹</span><span class="b"><b>春日狂想曲</b><small>原创 · 夏越村 · 三线物语</small></span><span class="chev">→</span></button>'
      + '<button type="button" class="kgC-row" data-k="summer" data-preview="summer"><span class="n">贰</span><span class="b"><b>夏日狂想曲</b><small>原作 · 姑母家 · 夏日群像</small></span><span class="chev">→</span></button>'
      + '<div class="kgC-note">悬停或点击右侧切换预览 · 点击进入</div>'
      + '</nav>'
      + '</div>'
      + '<div class="kg-foot"><button type="button" class="kg-ghost" data-gs-back="1">返回主菜单</button></div>'
      + noteHtml();
  }

  function paint(sel, style) {
    var s = (style === 'B' || style === 'C') ? style : 'A';
    sel.dataset.style = s;
    var sw = '<div class="kg-style-switch"><b>样式</b>'
      + '<button type="button" data-gs-style="A" class="' + (s === 'A' ? 'on' : '') + '">A</button>'
      + '<button type="button" data-gs-style="B" class="' + (s === 'B' ? 'on' : '') + '">B</button>'
      + '<button type="button" data-gs-style="C" class="' + (s === 'C' ? 'on' : '') + '">C</button>'
      + '</div>';
    sel.innerHTML = sw + '<div class="kg-stage">' + (s === 'B' ? htmlB() : (s === 'C' ? htmlC() : htmlA())) + '</div>';
    if (s === 'C') setPreview(sel, 'spring');
  }

  function setPreview(sel, work) {
    var p = sel.querySelector('.kgC-preview');
    if (!p) return;
    p.dataset.active = work;
    var wm = sel.querySelector('.kgC-wm');
    var kick = sel.querySelector('.kgC-kicker');
    var title = sel.querySelector('.kgC-title');
    var desc = sel.querySelector('.kgC-desc');
    var meta = sel.querySelector('.kgC-meta');
    if (work === 'summer') {
      if (wm) wm.textContent = '夏';
      if (kick) kick.textContent = 'SELECTED WORK · 贰';
      if (title) title.textContent = '夏日狂想曲';
      if (desc) desc.textContent = '海风、白裙与不肯结束的暑假。在姑母家的屋檐下，重新认识每一个人。';
      if (meta) meta.textContent = '姑母家 · 夏日群像 · 二〇一八';
    } else {
      if (wm) wm.textContent = '春';
      if (kick) kick.textContent = 'SELECTED WORK · 壹';
      if (title) title.textContent = '春日狂想曲';
      if (desc) desc.textContent = '蝉鸣、旧宅与三条交错的命运线。从一场迟到了八年的夏天开始。';
      if (meta) meta.textContent = '夏越村 · 三线物语 · 二〇一八';
    }
    var rows = sel.querySelectorAll('.kgC-row');
    for (var i = 0; i < rows.length; i++) {
      rows[i].classList.toggle('active', rows[i].getAttribute('data-preview') === work);
    }
  }

  function removeOverlay(sel) {
    try { if (sel && sel.parentNode) sel.parentNode.removeChild(sel); } catch (e) {}
    try { var _tsB = getDoc().getElementById('th-gal-title-screen'); if (_tsB) { _tsB.classList.remove('kxq-wait'); _tsB.classList.remove('kxq-boot'); } } catch (eB4) {}
    try { getDoc().body.classList.remove('kxq-boot'); } catch (eB5) {}
  }

  function choose(sel, k) {
    if (!k) return;
    if (k === 'active') { try { k = sel.querySelector('.kgC-preview').getAttribute('data-active'); } catch (e) { k = 'spring'; } }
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
      var b = ev.target.closest ? ev.target.closest('[data-k],[data-gs-back],[data-gs-style]') : null;
      if (!b || !sel.contains(b)) return;
      ev.stopPropagation(); ev.preventDefault();
      if (b.hasAttribute('data-gs-style')) { paint(sel, b.getAttribute('data-gs-style')); return; }
      if (b.hasAttribute('data-gs-back')) {
        window.__kxqGameSelectDismissed = true;
        removeOverlay(sel);
        return;
      }
      choose(sel, b.getAttribute('data-k'));
    });
    sel.addEventListener('mouseover', function (ev) {
      if (sel.dataset.style !== 'C') return;
      var row = ev.target.closest ? ev.target.closest('.kgC-row[data-preview]') : null;
      if (row && sel.contains(row)) setPreview(sel, row.getAttribute('data-preview'));
    });
  }

  function tick() {
    try {
      var d = getDoc(); if (!d || !d.body) return;
      if (window.__kxqGameChosen) return;
      if (window.__kxqGameSelectDismissed) return;
      var _sb = d.getElementById('th-title-btn-start');
      if (!(_sb && _sb.offsetParent !== null) && !window.__kxqForceSelect) {
        try { d.body.classList.remove('kxq-boot'); } catch (eB2) {}
        return;
      }
      if (d.body.classList.contains('haru-txt-mode')) { try { d.body.classList.remove('kxq-boot'); } catch (eB6) {} return; }
      var ts = d.getElementById('th-gal-title-screen');
      if (!ts || ts.hasAttribute('hidden') || (ts.style && ts.style.display === 'none')) {
        /* 标题关掉（进游戏）时把遮罩摘掉，别压着游戏 */
        try { var _old = d.querySelector('.' + OVERLAY_CLASS); if (_old) _old.remove(); } catch (eOld) {}
        return;
      }
      /* 遮罩挂壳根，不挂标题屏：标题重画不会把它洗掉，避免「盖上去→被洗→再盖上」的闪 */
      if (d.querySelector('.' + OVERLAY_CLASS)) return;
      ensureStyle(d);
      var sel = d.createElement('div');
      sel.className = OVERLAY_CLASS;
      paint(sel, 'A');
      bind(sel);
      (ts.parentNode || ts).appendChild(sel);
      try { ts.classList.remove('kxq-boot'); } catch (eB3a) {}
      try { d.body.classList.remove('kxq-boot'); } catch (eB3) {}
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
