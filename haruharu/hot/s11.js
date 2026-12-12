/* ══════════════════════════════════════════════════════════════════════════
   24-statusbar.js —— 文字版状态栏
   ★ 2026-11-25（作者：「状态栏直接全部删掉，把天元录的完全移植照抄过来」）

   完全照抄天元录《05-界面脚本》CORE-5 的**架构**：
     · 原生 DOM（#haru-status-host），**不用 iframe**
     · 挂在**最新 AI 楼的 .mes_text 里**（锚点后 / 否则最末端）
     · 1.5 秒 tick + **脏检查签名**（数据没变不重绘，绝不闪）
     · 事件**委托**在 host 上（节点重建也不丢点击）
     · 页签只渲染、不隐藏；切页签只改 state.tab，靠签名触发重绘
     · 数据源只读 MVU（Mvu.getMvuData）
   旧的那套（SB_HTML iframe + dock + 各种补丁）整份删除。
   ══════════════════════════════════════════════════════════════════════════ */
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
    /* ★ 2026-12-08：旧版·春日状态栏已删除；本脚本同时服务游戏版与文字版，不再按模式退出。 */
  } catch (eGG0) {}


  var TOP = (function () {
    try { if (window.top && window.top.document && window.top.document.body) return window.top; } catch (e0) {}
    try { if (window.parent && window.parent.document && window.parent.document.body) return window.parent; } catch (e1) {}
    return window;
  })();
  function doc() { try { return TOP.document || document; } catch (e) { return document; } }

  var HOST_ID = 'haru-status-host';
  var STYLE_ID = 'haru-status-style';
  var MARK = 'data-haru-sb';
  var TABS = ['主角', '人物', '地点', '推演', '版本', '功能'];
  var state = { tab: 0, lastSig: '', busyUntil: 0 };

  var CSS = [
    '#' + HOST_ID + '{',
    '  --hb-bg:#171410; --hb-card:#211d16; --hb-line2:rgba(200,164,92,.22);',
    '  --hb-gold:#c8a45c; --hb-gold2:#e8cd96; --hb-text:#f0e6d2; --hb-muted:#b3a68c; --hb-dim:#8c8069;',
    '  position:relative; margin:10px 0 6px; padding:0; border-radius:14px;',
    '  width:100%; box-sizing:border-box;',
    '  background:linear-gradient(170deg,#1d1912,#15120d);',
    '  border:1px solid rgba(200,164,92,.62);',
    '  box-shadow:none;',
    '  font-family:system-ui,-apple-system,"Noto Sans SC","Microsoft YaHei",sans-serif;',
    '  color:var(--hb-text); overflow:hidden; height:420px;',
    '}',
    '#' + HOST_ID + ' .hb-tabs{display:flex;flex-wrap:wrap;gap:4px;padding:6px 8px;',
    '  background:transparent;',
    '  border-bottom:0;}',
    '#' + HOST_ID + ' .hb-tab{flex:0 0 auto;padding:5px 11px;border-radius:999px;cursor:pointer;',
    '  font-size:11.5px;font-weight:700;letter-spacing:.5px;color:var(--hb-muted);',
    '  border:1px solid transparent;user-select:none;line-height:1.4;}',
    '#' + HOST_ID + ' .hb-tab:hover{color:var(--hb-text);background:rgba(200,164,92,.08);}',
    '#' + HOST_ID + ' .hb-tab.on{color:#1a1610;background:linear-gradient(160deg,#e0b96f,#c8a45c);',
    '  border-color:#c8a45c;box-shadow:0 2px 8px rgba(200,164,92,.3);}',
    /* ★ 2026-11-25（作者）：有新版本时「版本」两个字必须发红光 */
    '#' + HOST_ID + ' .hb-tab.hb-new{color:#ff5f5f !important;',
    '  text-shadow:0 0 7px rgba(255,70,70,.95),0 0 14px rgba(255,40,40,.55);',
    '  animation:hbNewGlow 1.5s ease-in-out infinite;}',
    '@keyframes hbNewGlow{0%,100%{filter:drop-shadow(0 0 1px rgba(255,60,60,.5));}',
    '  50%{filter:drop-shadow(0 0 7px rgba(255,60,60,1));}}',
    '#' + HOST_ID + ' .hb-body{padding:8px 10px 9px;height:calc(420px - 44px);overflow-y:auto;box-sizing:border-box;}',
    '#' + HOST_ID + ' .hb-title{font-size:10.5px;font-weight:700;letter-spacing:1px;color:var(--hb-gold2);',
    '  margin:0 0 6px;}',
    '#' + HOST_ID + ' .hb-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;}',
    '#' + HOST_ID + ' .hb-cell{padding:6px 9px;border-radius:9px;background:linear-gradient(165deg,#221d15,#1a1610);',
    '  border:1px solid rgba(200,164,92,.22);}',
    '#' + HOST_ID + ' .hb-k{font-size:10.5px;color:var(--hb-muted);letter-spacing:.4px;}',
    '#' + HOST_ID + ' .hb-v{font-size:12.5px;font-weight:700;color:var(--hb-text);margin-top:1px;word-break:break-all;}',
    /* ★ 2026-11-26：数值条（数字写在条里）、方形头像框、小框网格 */
    '#' + HOST_ID + ' .hb-bar{display:block;width:100%;box-sizing:border-box;position:relative;height:16px;margin-top:5px;border-radius:999px;overflow:hidden;',
    '  background:rgba(0,0,0,.34);border:1px solid rgba(200,164,92,.22);}',
    '#' + HOST_ID + ' .hb-bar i{position:absolute;left:0;top:0;bottom:0;display:block;border-radius:999px;',
    '  background:linear-gradient(90deg,#8a6a20,#e6c884);transition:width .35s ease;}',
    '#' + HOST_ID + ' .hb-bar.is-pink i{background:linear-gradient(90deg,#8e2e4e,#f0a2b8);}',
    '#' + HOST_ID + ' .hb-bar.is-green i{background:linear-gradient(90deg,#2f6b46,#8fd8a8);}',
    '#' + HOST_ID + ' .hb-bar.is-red i{background:linear-gradient(90deg,#4a2a6e,#b48ce0);}',
    '#' + HOST_ID + ' .hb-bar span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;',
    '  font-size:10px;font-weight:700;letter-spacing:.3px;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.85);}',
    '#' + HOST_ID + ' .hb-hero{display:flex;gap:10px;align-items:stretch;margin-bottom:9px;}',
    '#' + HOST_ID + ' .hb-ava-sq{flex:0 0 auto;width:72px;height:72px;border-radius:12px;display:flex;',
    '  align-items:center;justify-content:center;font-size:26px;font-weight:700;color:var(--hb-muted);',
    '  background:linear-gradient(160deg,#241e16,#181410);border:1px dashed rgba(200,164,92,.45);}',
    '#' + HOST_ID + ' .hb-hero-grid{flex:1 1 auto;min-width:0;display:grid;grid-template-columns:1fr 1fr;gap:6px;}',
    '#' + HOST_ID + ' .hb-cell.is-sm{padding:5px 8px;}',
    '#' + HOST_ID + ' .hb-cell.is-sm .hb-k{font-size:9.5px;}',
    '#' + HOST_ID + ' .hb-cell.is-sm .hb-v{font-size:11.5px;margin-top:0;}',
    /* ★ 2026-11-26：人物分页改「卡片式」——立绘 + 名字/在场 + 三条数值条 + 心里话 + 地点 */
    '#' + HOST_ID + ' .hb-cc{display:flex;gap:9px;padding:9px 10px;border-radius:11px;margin-bottom:8px;background:linear-gradient(165deg,#221d15,#191510);border:1px solid rgba(200,164,92,.22);}',
    /* ★ 2026-11-26：人物「档案式」 */
    /* ★ 2026-11-26：主角页「身份名片」 */
    '#' + HOST_ID + ' .hb-id{display:flex;gap:11px;padding:11px 12px;border-radius:13px;margin-bottom:8px;',
    '  background:linear-gradient(160deg,#262017,#1a1610);border:1px solid rgba(200,164,92,.32);',
    '  box-shadow:0 6px 18px rgba(0,0,0,.35);}',
    '#' + HOST_ID + ' .hb-id-ava{flex:0 0 auto;width:70px;height:70px;border-radius:12px;display:flex;',
    '  align-items:center;justify-content:center;font-size:26px;font-weight:700;color:var(--hb-muted);',
    '  background:linear-gradient(160deg,#241e16,#181410);border:1px dashed rgba(200,164,92,.45);}',
    '#' + HOST_ID + ' .hb-id-r{flex:1 1 auto;min-width:0;}',
    '#' + HOST_ID + ' .hb-id-n{font-size:15.5px;font-weight:800;color:#f6e7c0;letter-spacing:.6px;line-height:1.25;}',
    '#' + HOST_ID + ' .hb-id-sub{font-size:10.8px;color:var(--hb-muted);margin-top:3px;line-height:1.45;}',
    '#' + HOST_ID + ' .hb-id-hr{height:1px;margin:7px 0;background:linear-gradient(90deg,rgba(200,164,92,.55),rgba(200,164,92,0));}',
    /* ★ 2026-11-26（作者：第1天·夏·晴朗 这些也要美化）：时间轴改成一颗颗小金胶囊，
       窄屏按颗换行，绝不会再被拆成「第/1/天」竖着排。 */
    '#' + HOST_ID + ' .hb-id-chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:2px;}',
    '#' + HOST_ID + ' .hb-chip{display:inline-flex;align-items:center;gap:3px;white-space:nowrap;',
    '  font-size:9.8px;line-height:1;padding:4px 8px;border-radius:999px;',
    '  background:rgba(200,164,92,.10);border:1px solid rgba(200,164,92,.22);color:#d6c8ab;}',
    '#' + HOST_ID + ' .hb-chip b{color:var(--hb-gold);font-weight:700;}',
    '#' + HOST_ID + ' .hb-doc{display:flex;gap:0;margin-bottom:8px;border-radius:11px;overflow:hidden;',
    '  background:linear-gradient(165deg,#221d15,#191510);border:1px solid rgba(200,164,92,.22);}',
    '#' + HOST_ID + ' .hb-doc-side{flex:0 0 auto;width:78px;padding:9px 8px;display:flex;flex-direction:column;',
    '  align-items:center;gap:6px;border-right:1px solid rgba(200,164,92,.16);background:rgba(255,255,255,.02);}',
    '#' + HOST_ID + ' .hb-doc-ava{width:58px;height:78px;border-radius:8px;overflow:hidden;',
    '  background:rgba(255,255,255,.04);border:1px solid rgba(200,164,92,.3);}',
    '#' + HOST_ID + ' .hb-doc-ava img{width:100%;height:100%;object-fit:cover;object-position:top center;display:block;}',
    '#' + HOST_ID + ' .hb-doc-ph{display:flex;align-items:center;justify-content:center;width:100%;height:100%;font-size:26px;font-weight:800;color:#c9b17a;background:linear-gradient(165deg,#2a2418,#17130d);letter-spacing:0;}',
    '#' + HOST_ID + ' .hb-doc-main{flex:1 1 auto;min-width:0;padding:9px 10px;}',
    '#' + HOST_ID + ' .hb-doc-n{font-size:12.5px;font-weight:800;color:#f3e3bb;letter-spacing:.4px;}',
    '#' + HOST_ID + ' .hb-doc-meta{font-size:10px;color:var(--hb-muted);margin:2px 0 6px;word-break:break-all;}',
    '#' + HOST_ID + ' .hb-doc-bars{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-bottom:6px;}',
    '#' + HOST_ID + ' .hb-doc-lab{font-size:9px;color:var(--hb-muted);margin-bottom:2px;letter-spacing:.4px;}',
    '#' + HOST_ID + ' .hb-doc-bars .hb-bar{height:15px;margin-top:0;}',
    '#' + HOST_ID + ' .hb-doc-q{margin:6px 0 4px;padding:5px 9px;border-left:2px solid rgba(200,164,92,.55);',
    '  background:rgba(200,164,92,.07);border-radius:0 8px 8px 0;font-size:11px;line-height:1.6;color:#e8c884;}',
    '#' + HOST_ID + ' .hb-doc-foot{font-size:10.2px;line-height:1.5;color:var(--hb-muted);word-break:break-all;}',
    '#' + HOST_ID + ' .hb-bar b{font-weight:600;opacity:.85;margin-right:3px;}',
    '#' + HOST_ID + ' .hb-cc-ava{flex:0 0 auto;width:52px;height:64px;border-radius:9px;overflow:hidden;',
    '  background:rgba(255,255,255,.04);border:1px solid rgba(200,164,92,.3);}',
    '#' + HOST_ID + ' .hb-cc-ava img{width:100%;height:100%;object-fit:cover;object-position:top center;display:block;}',
    '#' + HOST_ID + ' .hb-cc-main{flex:1 1 auto;min-width:0;}',
    '#' + HOST_ID + ' .hb-cc-h{display:flex;align-items:center;gap:6px;margin-bottom:4px;}',
    '#' + HOST_ID + ' .hb-cc-n{font-size:12.5px;font-weight:800;color:#f3e3bb;letter-spacing:.3px;}',
    '#' + HOST_ID + ' .hb-cc-bars{display:grid;gap:4px;margin-bottom:5px;}',
    '#' + HOST_ID + ' .hb-cc-bars .hb-bar{height:15px;margin-top:0;}',
    '#' + HOST_ID + ' .hb-cc-q{font-size:11px;line-height:1.6;color:#e8c884;margin:0 0 3px;}',
    '#' + HOST_ID + ' .hb-cc-foot{font-size:10.5px;line-height:1.55;color:var(--hb-muted);word-break:break-all;}',
    '#' + HOST_ID + ' .hb-row{display:flex;align-items:center;gap:7px;padding:5px 2px;font-size:11.5px;',
    '  border-bottom:1px dashed rgba(200,164,92,.14);}',
    '#' + HOST_ID + ' .hb-row:last-child{border-bottom:0;}',
    '#' + HOST_ID + ' .hb-row b{flex:0 0 auto;color:var(--hb-muted);font-weight:600;min-width:62px;}',
    '#' + HOST_ID + ' .hb-row span{flex:1 1 auto;color:var(--hb-text);word-break:break-all;}',
    '#' + HOST_ID + ' .hb-btn{margin-left:auto;padding:4px 11px;border-radius:999px;cursor:pointer;',
    '  font-size:11px;font-weight:700;color:var(--hb-gold2);background:rgba(200,164,92,.14);',
    '  border:1px solid rgba(200,164,92,.45);}',
    '#' + HOST_ID + ' .hb-btn:hover{background:rgba(200,164,92,.26);color:#fff2d6;}',
    '#' + HOST_ID + ' .hb-char{padding:8px 10px;border-radius:10px;margin-bottom:7px;',
    '  background:linear-gradient(165deg,#221d15,#1a1610);border:1px solid rgba(200,164,92,.22);}',
    '#' + HOST_ID + ' .hb-char-h{display:flex;align-items:center;gap:8px;margin-bottom:4px;flex-wrap:wrap;}',
    '#' + HOST_ID + ' .hb-char-n{font-size:12.5px;font-weight:800;color:var(--hb-gold2);}',
    '#' + HOST_ID + ' .hb-pill{font-size:10px;padding:2px 8px;border-radius:999px;font-weight:700;',
    '  background:rgba(159,192,138,.24);color:#d3e8c2;border:1px solid rgba(159,192,138,.55);}',
    '#' + HOST_ID + ' .hb-pill.off{background:rgba(255,255,255,.08);color:#b3a68c;border-color:rgba(255,255,255,.22);}',
    '#' + HOST_ID + ' .hb-mini{font-size:11px;color:var(--hb-muted);line-height:1.6;}',
    '#' + HOST_ID + ' .hb-empty{padding:18px 6px;text-align:center;font-size:11.5px;color:var(--hb-dim);}',
    '@media (max-width:480px){#' + HOST_ID + '{margin-top:9px;border-radius:12px;}',
    '  #' + HOST_ID + ' .hb-body{padding:8px 9px 10px;}',
    '  #' + HOST_ID + ' .hb-tab{padding:4px 9px;font-size:11px;}}',
    /* ★ 2026-11-26（作者：功能页要一个个格子，不要一条条） */
    '#' + HOST_ID + ' .hb-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:6px 2px;}',
    '#' + HOST_ID + ' .hb-cell[data-hb-act]{display:flex;align-items:center;justify-content:center;gap:6px;padding:12px 8px;border-radius:10px;background:rgba(255,255,255,.04);border:1px solid rgba(200,164,92,.25);color:#f0e6d2;font-size:12.5px;cursor:pointer;text-align:center;line-height:1.3;}',
    '#' + HOST_ID + ' .hb-cell[data-hb-act]:hover{background:rgba(200,164,92,.14);}',
    '#' + HOST_ID + ' .hb-cell[data-hb-act]:active{transform:scale(.97);}',
    '#' + HOST_ID + ' .hb-cell[data-hb-act].is-off{opacity:.55;}',
    'body.haru-skin-gold #' + HOST_ID + ' .hb-cell[data-hb-act].is-on{background:linear-gradient(165deg,rgba(200,164,92,.22),rgba(200,164,92,.08)) !important;border-color:rgba(200,164,92,.55) !important;color:#f6e3b4 !important;}',
    'body.haru-skin-gold #' + HOST_ID + ' .hb-cell[data-hb-act].is-on .hb-cell-st{background:rgba(125,220,154,.28);color:#9ff0b8;}',
    '#' + HOST_ID + ' .hb-cell[data-hb-act] .hb-cell-st{margin-left:4px;font-style:normal;font-size:10.5px;padding:1px 6px;border-radius:999px;background:rgba(125,220,154,.2);color:#7ddc9a;}',
    '#' + HOST_ID + ' .hb-cell[data-hb-act].is-off .hb-cell-st{background:rgba(200,120,120,.2);color:#d08b8b;}',
    /* ★ 2026-11-26（作者：气泡头像关闭后没关）：关气泡美化 = 去头像去气泡框，名字+话内联成普通正文 */
    'body.haru-no-bubble .thdl-wrap{display:block !important;margin:2px 0 !important;}',
    'body.haru-no-bubble .thdl-ava{display:none !important;}',
    'body.haru-no-bubble .thdl-main{display:inline !important;}',
    'body.haru-no-bubble .thdl-name{display:inline !important;font-size:inherit !important;font-weight:600 !important;color:inherit !important;margin:0 2px 0 0 !important;}',
    'body.haru-no-bubble .thdl-bubble{display:inline !important;background:none !important;border:0 !important;padding:0 !important;margin:0 !important;box-shadow:none !important;border-radius:0 !important;color:inherit !important;}'
  ,
    '@font-face{font-family:"KXQPix";src:url("https://gh-proxy.com/https://raw.githubusercontent.com/cesareborgia576-cloud/kxq-assets/47952f313229253c41b99a580b4a81fe26fa9682/kxq/font/mplus-1m-regular.ttf") format("truetype");font-display:swap;}',
    '#' + HOST_ID + '{font-family:"KXQPix","Microsoft YaHei",sans-serif !important;image-rendering:pixelated;}',
    '#' + HOST_ID + ' .hb-tab,#' + HOST_ID + ' .hb-cell,#' + HOST_ID + ' .hb-btn,#' + HOST_ID + ' .hb-doc,#' + HOST_ID + ' .hb-id,#' + HOST_ID + ' .hb-row,#' + HOST_ID + ' .hb-pill,#' + HOST_ID + ' .hb-bar{border-radius:0 !important;}',
    '#' + HOST_ID + ' .hb-tab{background:#1a1510 !important;border:2px solid #4a3a22 !important;color:#c9b892 !important;text-shadow:1px 1px 0 #000 !important;}',
    '#' + HOST_ID + ' .hb-tab.on{background:#c8a45c !important;color:#1a1510 !important;border-color:#f0d79a !important;text-shadow:none !important;box-shadow:2px 2px 0 #000 !important;}',
    '#' + HOST_ID + ' .hb-cell,#' + HOST_ID + ' .hb-doc,#' + HOST_ID + ' .hb-id{background:#1f1912 !important;border:2px solid #4a3a22 !important;box-shadow:2px 2px 0 #000 !important;}',
    '#' + HOST_ID + ' .hb-btn,#' + HOST_ID + ' .hb-cell[data-hb-act]{background:#2a2116 !important;border:2px solid #c8a45c !important;color:#f0e6d2 !important;box-shadow:2px 2px 0 #000 !important;}',
    '#' + HOST_ID + ' .hb-bar{border:2px solid #000 !important;background:#0f0c08 !important;}',
    '#' + HOST_ID + ' .hb-bar i{border-radius:0 !important;}',
    '#' + HOST_ID + ' .hb-pill{border:1px solid #4a3a22 !important;}',
    '#' + HOST_ID + ' .hb-title{color:#e8cd96 !important;letter-spacing:2px !important;text-shadow:1px 1px 0 #000 !important;}',
    '#' + HOST_ID + ' img{image-rendering:pixelated;}',
  ,
    '#kxq-standings-mask{position:fixed;inset:0;z-index:2147483600;background:rgba(0,0,0,.86);display:flex;align-items:center;justify-content:center;padding:14px;}',
    '#kxq-standings-mask .kxq-st-panel{width:min(980px,96vw);max-height:90vh;overflow:auto;background:#15110c;border:2px solid #c8a45c;box-shadow:6px 6px 0 #000;padding:10px;font-family:"KXQPix","Microsoft YaHei",sans-serif;}',
    '#kxq-standings-mask .kxq-st-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;}',
    '#kxq-standings-mask .kxq-st-head b{font-size:16px;color:#e8cd96;letter-spacing:2px;}',
    '#kxq-standings-mask .kxq-st-x{width:30px;height:30px;border:2px solid #c8a45c;background:#2a2116;color:#f0e6d2;cursor:pointer;font-size:14px;}',
    '#kxq-standings-mask .kxq-st-tabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;}',
    '#kxq-standings-mask .kxq-st-tab{padding:4px 10px;border:2px solid #4a3a22;background:#1a1510;color:#c9b892;cursor:pointer;font-size:12px;}',
    '#kxq-standings-mask .kxq-st-tab.on{background:#c8a45c;color:#1a1510;border-color:#f0d79a;}',
    '#kxq-standings-mask .kxq-st-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;}',
    '#kxq-standings-mask .kxq-st-tile{background:#1f1912;border:2px solid #4a3a22;padding:4px;text-align:center;}',
    '#kxq-standings-mask .kxq-st-spr{height:190px;display:flex;align-items:flex-end;justify-content:center;overflow:hidden;}',
    '#kxq-standings-mask .kxq-st-lab{font-size:11px;color:#c9b892;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
    '@media (max-width:560px){',
    '#kxq-standings-mask,#kxq-illumgr-mask{position:fixed !important;top:0 !important;left:0 !important;width:100vw !important;height:100vh !important;height:100dvh !important;max-height:100dvh !important;overflow:auto !important;align-items:flex-start !important;justify-content:center !important;padding:6px !important;box-sizing:border-box !important;}',
    '#kxq-standings-mask .kxq-st-panel,#kxq-illumgr-mask .kxq-st-panel{width:calc(100vw - 12px) !important;max-width:none !important;max-height:none !important;overflow:visible !important;box-sizing:border-box !important;padding:8px !important;margin:0 auto !important;}',
    '#kxq-standings-mask .kxq-st-grid{grid-template-columns:repeat(auto-fill,minmax(104px,1fr)) !important;gap:6px !important;}',
    '#kxq-standings-mask .kxq-st-spr{height:150px !important;}',
    '#kxq-standings-mask .kxq-st-tile{padding:3px !important;}',
    '#kxq-standings-mask .kxq-st-tabs,#kxq-illumgr-mask .kxq-st-tabs{max-height:92px !important;overflow:auto !important;}',
    '}',
  ,
    '#' + HOST_ID + ' .hb-tab,#' + HOST_ID + ' .hb-cell,#' + HOST_ID + ' .hb-btn,#' + HOST_ID + ' .hb-doc,#' + HOST_ID + ' .hb-id{border:3px solid #c8a45c !important;box-shadow:0 0 0 2px #000 !important;background:#1f1912 !important;}',
    '#' + HOST_ID + ' .hb-tab.on{background:#c8a45c !important;border-color:#f0d79a !important;box-shadow:0 0 0 2px #000, inset 0 0 0 2px #8a6a2a !important;}',
    '#' + HOST_ID + ' .hb-row{border:0 !important;border-bottom:2px solid #4a3a22 !important;}',
    '#' + HOST_ID + ' .hb-tabs{border-bottom:2px solid #4a3a22 !important;background:#15110c !important;}',
    '#' + HOST_ID + ' .hb-bar{border:2px solid #000 !important;box-shadow:inset 0 0 0 2px #4a3a22 !important;}',
    '#' + HOST_ID + ' .hb-title{border-bottom:2px solid #4a3a22 !important;padding-bottom:3px !important;}',
  ,
    '#' + HOST_ID + ' .hb-tab,#' + HOST_ID + ' .hb-cell,#' + HOST_ID + ' .hb-btn,#' + HOST_ID + ' .hb-doc,#' + HOST_ID + ' .hb-id{clip-path:polygon(0 4px,4px 4px,4px 0,calc(100% - 4px) 0,calc(100% - 4px) 4px,100% 4px,100% calc(100% - 4px),calc(100% - 4px) calc(100% - 4px),calc(100% - 4px) 100%,4px 100%,4px calc(100% - 4px),0 calc(100% - 4px));-webkit-clip-path:polygon(0 4px,4px 4px,4px 0,calc(100% - 4px) 0,calc(100% - 4px) 4px,100% 4px,100% calc(100% - 4px),calc(100% - 4px) calc(100% - 4px),calc(100% - 4px) 100%,4px 100%,4px calc(100% - 4px),0 calc(100% - 4px));}',
  ,
    'body.haru-skin-white #chat .mes:not([is_user="true"]) .mes_text.haru-ink-scroll{background:#f6f1e4 !important;background-image:repeating-linear-gradient(0deg,rgba(0,0,0,.045) 0 1px,transparent 1px 3px),repeating-linear-gradient(90deg,rgba(0,0,0,.03) 0 1px,transparent 1px 3px) !important;border:3px solid #2b2b2b !important;box-shadow:4px 4px 0 #000 !important;color:#222 !important;}',
    'body.haru-skin-white #chat .mes:not([is_user="true"]) .mes_text.haru-ink-scroll p,body.haru-skin-white #chat .mes:not([is_user="true"]) .mes_text.haru-ink-scroll span,body.haru-skin-white #chat .mes:not([is_user="true"]) .mes_text.haru-ink-scroll div{color:#222 !important;}',
    'body.haru-skin-white #chat .mes:not([is_user="true"]) .mes_text.haru-ink-scroll b,body.haru-skin-white #chat .mes:not([is_user="true"]) .mes_text.haru-ink-scroll strong{color:#000 !important;}',
    'body.haru-skin-white .haru-ink-top::before,body.haru-skin-white .haru-ink-bot::before{background:linear-gradient(90deg,transparent,#2b2b2b,transparent) !important;}',
    'body.haru-skin-white .haru-ink-top::after,body.haru-skin-white .haru-ink-bot::after{background:#2b2b2b !important;box-shadow:none !important;}',
  ].join('\n');

  /* ══════════ 正文美化：**完全照抄天元录《05-界面脚本》的卷轴美化** ══════════
     作者 2026-11-25：「正文美化只能照抄天元录的显现方式，别又自己造」。
     ── 天元录的做法（结构一个字节不改，只把配色换成本卡的暗金）──
       · 纸 = `.mes_text` 自己：加一个类，CSS 直接给 padding / 圆角 / 纸纹
       · 宿主楼层 `.mes` 也加类：清掉 padding / 圆角 / 底色 / 边框，隐藏头像占位列
       · 上下沿是**零高度装饰件**：插两个空 div，用绝对定位画细线与菱花结
       · 状态栏不塞进纸里（作者点名），挂纸外，铺满楼层宽度
     ⚠ 禁令（天元录原文）：① 不给纸加不对称 padding；② 不搬 .mes_text 子节点；
       ③ 不抢 .mes_text 的 ::before/::after。 */
  var INK_CLS = 'haru-ink-scroll';
  var INK_MES = 'haru-ink-mes';
  var INK_MARK = 'data-haru-ink';
  var TEXT_SKIN_CSS = [
    'body.haru-txt-mode #chat .mes:not([is_user="true"]) .mes_text.' + INK_CLS + '{',
    '  position:relative; box-sizing:border-box !important; max-width:100% !important;',
    '  padding:18px 20px 16px !important;',
    '  margin:0 !important;',
    '  border-radius:16px !important;',
    '  color:#f0dfb8 !important;',
    '  border:0 !important; border-image:none !important;',
    '  background-color:#1a150c !important;',
    '  background-image:',
    '    linear-gradient(180deg,rgba(0,0,0,.45) 0,rgba(0,0,0,0) 9%,rgba(0,0,0,0) 91%,rgba(0,0,0,.45) 100%),',
    '    repeating-linear-gradient(0deg,rgba(255,215,120,.016) 0 1px,rgba(0,0,0,0) 1px 3px),',
    '    repeating-linear-gradient(90deg,rgba(255,215,120,.016) 0 1px,rgba(0,0,0,0) 1px 5px),',
    '    radial-gradient(130% 100% at 50% -10%,#241d10 0%,#1a150c 52%,#14100a 100%) !important;',
    '  background-repeat:no-repeat,repeat,repeat,no-repeat !important;',
    '  background-size:100% 100%,100% 3px,5px 100%,100% 100% !important;',
    '  box-shadow:inset 0 0 0 1px rgba(255,255,255,.05),inset 0 0 0 1.5px rgba(212,175,55,.26),inset 0 0 30px rgba(0,0,0,.34) !important;',
    '}',
    'body.haru-txt-mode .mes.' + INK_MES + '{',
    '  padding:0 !important; margin:10px 0 !important; border-radius:0 !important;',
    '  background:transparent !important; border-color:transparent !important; box-shadow:none !important;',
    '}',
    'body.haru-txt-mode .mes.' + INK_MES + ' .mes_block{padding:0 !important; margin:0 !important;}',
    'body.haru-txt-mode .mes.' + INK_MES + ' .mesAvatarWrapper{display:none !important;}',
    /* ★ 2026-12-04：第 0 楼不套纸（作者要求），但布局要和套纸时一样铺满 */
    'body.haru-txt-mode .mes.haru-start-mes{padding:0 !important;margin:10px 0 !important;border-radius:0 !important;background:transparent !important;border-color:transparent !important;box-shadow:none !important;}',
    'body.haru-txt-mode .mes.haru-start-mes .mes_block{padding:0 !important;margin:0 !important;}',
    'body.haru-txt-mode .mes.haru-start-mes .mesAvatarWrapper{display:none !important;}',
    'body.haru-txt-mode .mes.haru-start-mes .mes_text{padding:0 !important;margin:0 !important;max-width:100% !important;}',
    'body.haru-txt-mode .mes.haru-start-mes #th-start-host{max-width:100% !important;margin:10px 0 4px !important;}',
    'body.haru-txt-mode .mes.haru-start-mes #haru-status-host{max-width:100% !important;}',
    '.haru-ink-scroll q,.haru-ink-scroll q *{color:inherit !important;font-style:normal;}',
    '.haru-ink-top,.haru-ink-bot{position:relative;height:0;margin:0;}',
    '.haru-ink-top::before{content:"";position:absolute;left:0;right:0;top:0;height:2px;',
    '  background:linear-gradient(90deg,rgba(0,0,0,0) 0,rgba(212,175,55,.55) 16px,rgba(212,175,55,.55) calc(100% - 16px),rgba(0,0,0,0) 100%);}',
    '.haru-ink-top::after{content:"";position:absolute;left:12%;right:12%;top:7px;height:1px;',
    '  background:linear-gradient(90deg,rgba(0,0,0,0),rgba(212,175,55,.22) 24%,rgba(212,175,55,.22) 76%,rgba(0,0,0,0));}',
    '.haru-ink-bot::before{content:"";position:absolute;left:0;right:0;bottom:0;height:2px;',
    '  background:linear-gradient(90deg,rgba(0,0,0,0) 0,rgba(212,175,55,.55) 16px,rgba(212,175,55,.55) calc(100% - 16px),rgba(0,0,0,0) 100%);}',
    '.haru-ink-bot::after{content:"";position:absolute;left:50%;bottom:3px;width:7px;height:7px;',
    '  margin:0 0 0 -3.5px;transform:rotate(45deg);background:rgba(212,175,55,.55);',
    '  box-shadow:0 0 12px rgba(212,175,55,.3);}',
    'body.haru-txt-mode #chat .mes:not([is_user="true"]) .mes_text.' + INK_CLS + ' b,',
    'body.haru-txt-mode #chat .mes:not([is_user="true"]) .mes_text.' + INK_CLS + ' strong{color:#ffe9a8 !important;}',
    'body.haru-txt-mode #chat .mes:not([is_user="true"]) .mes_text.' + INK_CLS + ' em,',
    'body.haru-txt-mode #chat .mes:not([is_user="true"]) .mes_text.' + INK_CLS + ' i{color:#e8c884 !important;}',
    'body.haru-txt-mode #chat .mes:not([is_user="true"]) .mes_text.' + INK_CLS + ' hr{border:0;border-top:1px solid rgba(212,175,55,.22);}',
    'body.haru-txt-mode #chat .mes:not([is_user="true"]) .mes_text.' + INK_CLS + ' .bubble,',
    'body.haru-txt-mode #chat .mes:not([is_user="true"]) .mes_text.' + INK_CLS + ' .dialogue,',
    'body.haru-txt-mode #chat .mes:not([is_user="true"]) .mes_text.' + INK_CLS + ' .chat-bubble,',
    'body.haru-txt-mode #chat .mes:not([is_user="true"]) .mes_text.' + INK_CLS + ' blockquote{',
    '  background:rgba(212,175,55,.10) !important; border:1px solid rgba(212,175,55,.5) !important;',
    '  border-left:3px solid rgba(255,215,120,.75) !important; border-radius:12px !important;',
    '  padding:8px 12px !important; margin:8px 0 !important; color:#f6e7c2 !important;',
    '  box-shadow:0 2px 10px rgba(0,0,0,.45) !important;',
    '}',
    'body.haru-txt-mode #chat .mes:not([is_user="true"]) .mes_text.' + INK_CLS + ' img,',
    'body.haru-txt-mode #chat .mes:not([is_user="true"]) .mes_text.' + INK_CLS + ' video{',
    '  max-width:100% !important; height:auto !important;',
    '  border:1px solid rgba(212,175,55,.45) !important; border-radius:12px !important; background:#14100a !important;',
    '}',
    'body.haru-no-skin #chat .mes .mes_text.' + INK_CLS + '{',
    '  padding:0 !important; margin:0 !important; border:0 !important; border-image:none !important;',
    '  border-radius:0 !important; background:none !important; box-shadow:none !important;',
    '  color:inherit !important;',
    '}',
    'body.haru-no-skin .haru-ink-top,body.haru-no-skin .haru-ink-bot{display:none !important;}',
    '/*WHT2*/body.haru-skin-white #chat .mes:not([is_user="true"]) .mes_text.haru-ink-scroll{background:#f6f1e4 !important;background-image:repeating-linear-gradient(0deg,rgba(0,0,0,.045) 0 1px,transparent 1px 3px),repeating-linear-gradient(90deg,rgba(0,0,0,.03) 0 1px,transparent 1px 3px) !important;border:3px solid #2b2b2b !important;box-shadow:4px 4px 0 #000 !important;color:#222 !important;}',
    'body.haru-skin-white #chat .mes:not([is_user="true"]) .mes_text.haru-ink-scroll p,body.haru-skin-white #chat .mes:not([is_user="true"]) .mes_text.haru-ink-scroll span,body.haru-skin-white #chat .mes:not([is_user="true"]) .mes_text.haru-ink-scroll div{color:#222 !important;}',
    'body.haru-skin-white #chat .mes:not([is_user="true"]) .mes_text.haru-ink-scroll b,body.haru-skin-white #chat .mes:not([is_user="true"]) .mes_text.haru-ink-scroll strong{color:#000 !important;}',
    'body.haru-skin-white .haru-ink-top::before,body.haru-skin-white .haru-ink-bot::before{background:linear-gradient(90deg,transparent,#2b2b2b,transparent) !important;}',
    'body.haru-skin-white .haru-ink-top::after,body.haru-skin-white .haru-ink-bot::after{background:#2b2b2b !important;box-shadow:none !important;}',
  
  ].join('\n');
  TEXT_SKIN_CSS += "\nbody.haru-skin-white #th-start-host .thso-card{background:#fbf7ee!important;border-color:#c9b48a!important;color:#3a2f20!important;}\nbody.haru-skin-white #th-start-host .thso-head{border-bottom-color:rgba(160,130,80,.28)!important;}\nbody.haru-skin-white #th-start-host .thso-title{color:#3a2f20!important;}\nbody.haru-skin-white #th-start-host .thso-sub{color:#7a6a55!important;}\nbody.haru-skin-white #th-start-host .thso-sect-t{color:#8a6a2f!important;}\nbody.haru-skin-white #th-start-host .thso-item{background:#f6efe2!important;border-color:#d8c8a8!important;}\nbody.haru-skin-white #th-start-host .thso-item:hover{background:#fffaf0!important;border-color:#b08a45!important;}\nbody.haru-skin-white #th-start-host .thso-item.on{background:#f0e2c6!important;border-color:#b08a45!important;box-shadow:0 0 0 2px rgba(176,138,69,.18)!important;}\nbody.haru-skin-white #th-start-host .thso-item-tag,body.haru-skin-white #th-start-host .thso-item-desc{color:#7a6a55!important;}\nbody.haru-skin-white #th-start-host .thso-item-name{color:#3a2f20!important;}\nbody.haru-skin-white #th-start-host .thso-item.on .thso-item-tag{color:#6b4f1f!important;}\nbody.haru-skin-white #th-start-host .thso-field label{color:#7a6a55!important;}\nbody.haru-skin-white #th-start-host .thso-field input,body.haru-skin-white #th-start-host .thso-textarea{background:#fffdf8!important;border-color:#d8c8a8!important;color:#3a2f20!important;}\nbody.haru-skin-white #th-start-host .thso-playbtn{background:#f6efe2!important;border-color:#d8c8a8!important;}\nbody.haru-skin-white #th-start-host .thso-playbtn-txt{color:#3a2f20!important;}\nbody.haru-skin-white #th-start-host .thso-playbtn-sub{color:#7a6a55!important;}\nbody.haru-skin-white #th-start-host .thso-playbtn-ico,body.haru-skin-white #th-start-host .thso-playbtn-go{background:#efe4cf!important;border-color:#d8c8a8!important;color:#6b4f1f!important;}\nbody.haru-skin-white #th-start-host .thso-btn{background:#f6efe2!important;border-color:#d8c8a8!important;color:#3a2f20!important;}\nbody.haru-skin-white #th-start-host .thso-btn-confirm{background:#e8d7b5!important;border-color:#b08a45!important;color:#3a2f20!important;}\nbody.haru-skin-white #th-start-host .thso-btn-ghost{background:#fffdf8!important;color:#6b4f1f!important;border-color:#d8c8a8!important;}\nbody.haru-skin-white #th-start-host .thso-summary{background:#f6efe2!important;border-color:#d8c8a8!important;color:#3a2f20!important;}\nbody.haru-skin-white #th-start-host .thso-val{color:#3a2f20!important;}\nbody.haru-skin-white #th-start-host .thso-note{color:#7a6a55!important;}\nbody.haru-skin-white #th-start-host .thso-chip{background:#f6efe2!important;border-color:#d8c8a8!important;color:#3a2f20!important;}\nbody.haru-skin-white #th-start-host .thso-cover{background:#fbf7ee!important;border-color:#c9b48a!important;color:#3a2f20!important;}\nbody.haru-skin-white #th-start-host .thso-cover-title{color:#3a2f20!important;}\nbody.haru-skin-white #th-start-host .thso-cover-sub,body.haru-skin-white #th-start-host .thso-cover-note,body.haru-skin-white #th-start-host .thso-cover-meta{color:#7a6a55!important;}\nbody.haru-skin-white #th-start-chip{background:#f6efe2!important;border-color:#d8c8a8!important;color:#3a2f20!important;}";
  TEXT_SKIN_CSS += "\n/*META-CHIPS*/#haru-status-host .hb-doc-meta{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0 7px;word-break:normal;}#haru-status-host .hb-tag{display:inline-flex;align-items:center;gap:4px;padding:2px 7px;border:1px solid rgba(200,164,92,.35);border-radius:6px;background:rgba(255,255,255,.04);color:var(--hb-text,#f0e6d2);font-size:10px;line-height:1.6;}#haru-status-host .hb-tag i{font-style:normal;font-size:9px;color:var(--hb-muted,#b3a68c);letter-spacing:.4px;}body.haru-skin-white #haru-status-host .hb-tag{background:#f6efe0!important;border:2px solid #2b2b2b!important;border-radius:0!important;color:#1a1610!important;box-shadow:2px 2px 0 rgba(0,0,0,.22);}body.haru-skin-white #haru-status-host .hb-tag i{color:#7a6a55!important;}body.haru-skin-white #haru-status-host .hb-pill{background:#dfeccf!important;color:#1a2a12!important;border:2px solid #2b2b2b!important;border-radius:0!important;font-weight:800!important;box-shadow:2px 2px 0 rgba(0,0,0,.22);}body.haru-skin-white #haru-status-host .hb-pill.off{background:#e7e0d2!important;color:#5a5245!important;border-color:#8a8172!important;box-shadow:none!important;}body.haru-skin-white #haru-status-host .hb-doc-lab{color:#5a4f3c!important;}";
  TEXT_SKIN_CSS += "\n/*INKIMG-WHT*/body.haru-skin-white.haru-txt-mode #chat .mes:not([is_user=\"true\"]) .mes_text.haru-ink-scroll img,body.haru-skin-white.haru-txt-mode #chat .mes:not([is_user=\"true\"]) .mes_text.haru-ink-scroll video{background:transparent!important;border:0!important;border-radius:0!important;}";
  TEXT_SKIN_CSS += "\n/*BUBBLE-WHT*/body.haru-skin-white .thdl-bubble{background:#fbf7ee!important;border:3px solid #2b2b2b!important;border-radius:0!important;box-shadow:3px 3px 0 #000!important;color:#1a1610!important;}body.haru-skin-white .thdl-name{color:#1a1610!important;}body.haru-skin-white .thdl-ava{background:transparent!important;border:0!important;box-shadow:none!important;}body.haru-skin-white .thpl{background:transparent!important;border:0!important;}";
  TEXT_SKIN_CSS += "\n#haru-status-host .hb-doc-ava,#haru-status-host .hb-ava-sq{background:transparent!important;border:0!important;}";
  TEXT_SKIN_CSS += "\nbody.haru-skin-white #th-start-host .thso-panel{background:#fbf7ee!important;border-color:#c9b48a!important;box-shadow:4px 4px 0 #2b2b2b!important;}\nbody.haru-skin-white #th-start-host .thso-input,body.haru-skin-white #th-start-host .thso-textarea{background:#fffdf8!important;border-color:#d8c8a8!important;color:#3a2f20!important;}\nbody.haru-skin-white #th-start-host .thso-su-empty{color:#7a6a55!important;}";
  TEXT_SKIN_CSS += "\nbody.haru-skin-white #haru-status-host .hb-id-ava,body.haru-skin-white #haru-status-host .hb-ava-sq{background:#f6f1e4!important;border:1px dashed rgba(43,43,43,.35)!important;color:#1a1610!important;}\nbody.haru-skin-white #haru-status-host .hb-id-ava *,body.haru-skin-white #haru-status-host .hb-ava-sq *{color:#1a1610!important;}";
  TEXT_SKIN_CSS += "\nbody.haru-skin-white #th-start-host .thso-cover-meta{background:#f6efe2!important;border-color:#d8c8a8!important;}\nbody.haru-skin-white #th-start-host .thso-cover-row{color:#7a6a55!important;}\nbody.haru-skin-white #th-start-host .thso-cover-row b{color:#3a2f20!important;}\nbody.haru-skin-white #th-start-host .thso-cover-note{background:#f6efe2!important;border-left-color:#b08a45!important;color:#7a6a55!important;}\nbody.haru-skin-white #th-start-host .thso-cover-note-t{color:#8a6a2f!important;}";

  TEXT_SKIN_CSS += "\n/*VARBLOCK*/\n[class~=\"kq-varblock\"],[class~=\"custom-kq-varblock\"]{margin:10px 0;font-family:ui-monospace,Consolas,Menlo,monospace;font-size:12px;line-height:1.55;border:1px solid rgba(200,164,92,.45);border-radius:8px;overflow:hidden;background:rgba(18,14,9,.55);color:#e8dcc2;}\n[class~=\"kq-var-hd\"],[class~=\"custom-kq-var-hd\"]{display:flex;align-items:center;gap:7px;padding:6px 10px;font-weight:700;letter-spacing:.5px;background:rgba(200,164,92,.12);border-bottom:1px solid rgba(200,164,92,.25);}\n[class~=\"kq-var-dot\"],[class~=\"custom-kq-var-dot\"]{width:7px;height:7px;border-radius:50%;background:#6fae5c;box-shadow:0 0 6px rgba(111,174,92,.8);flex:none;}\n[class~=\"kq-varblock\"][class~=\"live\"] [class~=\"kq-var-dot\"],[class~=\"custom-kq-varblock\"][class~=\"custom-live\"] [class~=\"custom-kq-var-dot\"]{background:#e2a23c;box-shadow:0 0 6px rgba(226,162,60,.9);animation:kqVarPulse 1s ease-in-out infinite;}\n@keyframes kqVarPulse{0%,100%{opacity:.35;transform:scale(.8);}50%{opacity:1;transform:scale(1.2);}}\n[class~=\"kq-varblock\"] pre,[class~=\"custom-kq-varblock\"] pre{margin:0;padding:8px 10px;max-height:260px;overflow:auto;white-space:pre-wrap;word-break:break-word;font:inherit;background:transparent;color:inherit;}\n[class~=\"kq-var-body\"] summary,[class~=\"custom-kq-var-body\"] summary{cursor:pointer;padding:5px 10px;color:#c9b98f;font-size:11px;list-style:none;}\n[class~=\"kq-var-body\"] summary::-webkit-details-marker,[class~=\"custom-kq-var-body\"] summary::-webkit-details-marker{display:none;}\n[class~=\"kq-var-body\"] summary::before,[class~=\"custom-kq-var-body\"] summary::before{content:\"▸ \";}\n[class~=\"kq-var-body\"][open] summary::before,[class~=\"custom-kq-var-body\"][open] summary::before{content:\"▾ \";}\nbody.haru-skin-white [class~=\"kq-varblock\"],body.haru-skin-white [class~=\"custom-kq-varblock\"]{background:#fbf7ee!important;border:2px solid #2b2b2b!important;border-radius:0!important;color:#1a1610!important;box-shadow:3px 3px 0 #000;}\nbody.haru-skin-white [class~=\"kq-var-hd\"],body.haru-skin-white [class~=\"custom-kq-var-hd\"]{background:#efe6d2!important;border-bottom:2px solid #2b2b2b!important;color:#1a1610!important;}\nbody.haru-skin-white [class~=\"kq-var-dot\"],body.haru-skin-white [class~=\"custom-kq-var-dot\"]{background:#3f7a2f!important;box-shadow:none!important;}\nbody.haru-skin-white [class~=\"kq-varblock\"][class~=\"live\"] [class~=\"kq-var-dot\"],body.haru-skin-white [class~=\"custom-kq-varblock\"][class~=\"custom-live\"] [class~=\"custom-kq-var-dot\"]{background:#c47a1e!important;}\nbody.haru-skin-white [class~=\"kq-var-body\"] summary,body.haru-skin-white [class~=\"custom-kq-var-body\"] summary{color:#6a5a3f!important;}";
  var TEXT_SKIN_VER = "ts2-" + TEXT_SKIN_CSS.length;
  function sbIsGenerating() {
    try {
      var d = doc();
      if (d) {
        var stop = d.getElementById("mes_stop");
        if (stop && d.defaultView && d.defaultView.getComputedStyle(stop).display !== "none") return true;
      }
      var st = (TOP && TOP.SillyTavern) || window.SillyTavern;
      var ctx = st && st.getContext ? st.getContext() : null;
      if (ctx && ctx.streamingProcessor) return true;
    } catch (eSbG) {}
    return false;
  }
  function inkOn() {
    try { return localStorage.getItem('haru_no_skin') !== '1'; } catch (e) { return true; }
  }
  function inkHasBody(t) {
    try {
      if (!t) return false;
      if (String(t.textContent || '').trim()) return true;
      return !!(t.querySelector('img,iframe,video,canvas,table'));
    } catch (e) { return false; }
  }
  function inkStrip(mes, t) {
    try { mes.classList.remove(INK_MES); } catch (e0) {}
    try { t.classList.remove(INK_CLS); } catch (e1) {}
    try {
      var a = t.querySelectorAll('.haru-ink-top,.haru-ink-bot');
      for (var i = 0; i < a.length; i++) a[i].remove();
    } catch (e2) {}
    try { t.removeAttribute(INK_MARK); } catch (e3) {}
  }
  function inkApply() {
    var d = doc();
    if (!d || !d.body) return;
    /* ★ 2026-12-08（作者：流式出字时正文美化疯狂闪烁）：生成中酒馆每个 token 都会重写 .mes_text，
       这时候往上贴墨水框就是「贴了被冲掉再贴」的死循环。生成中直接不碰，出字完毕下一拍一次成型。 */
    try {
      var _gI = (typeof isGenerating === 'function') ? isGenerating
        : ((typeof TOP !== 'undefined' && TOP && typeof TOP.isGenerating === 'function') ? TOP.isGenerating : null);
      if ((_gI && _gI()) || sbIsGenerating()) return;
    } catch (eGenI) {}
    var on = inkOn();
    /* 游戏版不装卷轴（body 没有 haru-txt-mode）—— 壳里那套界面不用正文美化 */
    try { if (!d.body.classList.contains('haru-txt-mode')) on = false; } catch (eMode) {}
    var aiAll = [];
    try {
      var all = d.querySelectorAll('#chat .mes');
      for (var ai = 0; ai < all.length; ai++) {
        var mm = all[ai];
        if (mm.classList && mm.classList.contains('is_user')) continue;
        if (mm.getAttribute && mm.getAttribute('is_user') === 'true') continue;
        aiAll.push(mm);
      }
    } catch (e) { return; }
    /* 严格仅保留最近两层 AI 回复的正文美化：旧楼层一律剥除 */
    var keepFrom = Math.max(0, aiAll.length - 2);
    for (var oi = 0; oi < keepFrom; oi++) {
      var om = aiAll[oi];
      if (om.classList && om.classList.contains(INK_MES)) {
        var ot = null;
        try { ot = om.querySelector('.mes_text'); } catch (eOt) {}
        if (ot) inkStrip(om, ot);
        else try { om.classList.remove(INK_MES); } catch (eOm) {}
      }
    }
    var list = aiAll.slice(keepFrom);
    for (var i = 0; i < list.length; i++) {
      var mes = list[i];
      try {
        if (mes.classList && mes.classList.contains('is_user')) continue;
        if (mes.getAttribute && mes.getAttribute('is_user') === 'true') continue;
      } catch (eU) {}
      var t = null;
      try { t = mes.querySelector('.mes_text'); } catch (eT) {}
      if (!t) continue;
      /* ★ 2026-12-03（作者：开场白0不能渲染正文美化）：AI 第 0 楼永远不套纸。 */
      var _mid = '';
      try { _mid = mes.getAttribute('mesid'); if (_mid == null) _mid = mes.getAttribute('data-mesid'); if (_mid == null && mes.dataset) _mid = mes.dataset.mesid; } catch (eMid) {}
      if (String(_mid) === '0') {
        /* ★ 2026-12-04：开局面板/空楼不套纸；真正的开场正文出来以后，照常套纸。 */
        var _hasPanel0 = false;
        try { _hasPanel0 = !!t.querySelector('#th-start-host'); } catch (eP0) {}
        var _txt0 = String(t.textContent || '').trim();
        if (_hasPanel0 || !_txt0 || /【开局[^】]*】/.test(_txt0)) {
          inkStrip(mes, t);
          try { mes.classList.add('haru-start-mes'); } catch (eSm) {}
          continue;
        }
        try { mes.classList.remove('haru-start-mes'); } catch (eSm2) {}
      }
      if (!on || !inkHasBody(t)) { inkStrip(mes, t); continue; }
      try {
        mes.classList.add(INK_MES);
        t.classList.add(INK_CLS);
        t.setAttribute(INK_MARK, '1');
        if (!t.querySelector('.haru-ink-top')) {
          var top = d.createElement('div');
          top.className = 'haru-ink-top';
          var first = null;
          for (var k = 0; k < t.childNodes.length; k++) {
            var nd = t.childNodes[k];
            if (nd.nodeType === 1) {
              var tn = String(nd.tagName || '').toLowerCase();
              if (tn === 'script' || tn === 'style' || tn === 'link') continue;
              first = nd; break;
            } else if (nd.nodeType === 3 && String(nd.nodeValue || '').trim()) { first = nd; break; }
          }
          if (first) t.insertBefore(top, first); else t.appendChild(top);
        }
        if (!t.querySelector('.haru-ink-bot')) {
          var bot = d.createElement('div');
          bot.className = 'haru-ink-bot';
          t.appendChild(bot);
        }
      } catch (eS) {}
    }
  }

  function injectTextSkin() {
    try {
      var d = doc();
      if (!d || !d.head || !d.body) return;
      var st = d.getElementById('haru-txt-skin');
      if (!st) {
        st = d.createElement('style');
        st.id = 'haru-txt-skin';
        d.head.appendChild(st);
      }
      if (st.getAttribute("data-ver") !== TEXT_SKIN_VER) {
        st.textContent = TEXT_SKIN_CSS;
        st.setAttribute("data-ver", TEXT_SKIN_VER);
      }
      var hasGal = false;
      try { var _shG = d.getElementById('th-gal-shell-root'); hasGal = !!(_shG && !(_shG.closest && _shG.closest('#kxq-live-panel'))); } catch (eG) {}
      if (!hasGal) d.body.classList.add('haru-txt-mode');
      else d.body.classList.remove('haru-txt-mode');
      /* ★ 2026-11-25（作者：我原来的暗金正文美化呢）：默认就是暗金。
         樱花纸那套只有显式选了 haru_skin_variant=paper 才生效。 */
      try { if (!localStorage.getItem('haru_skin_default_v2')) { localStorage.setItem('haru_skin_variant', 'white'); localStorage.setItem('haru_skin_default_v2', '1'); } } catch (eDef) {}
      var variant = 'white';
      try { variant = localStorage.getItem('haru_skin_variant') || 'white'; } catch (eV) {}
      d.body.classList.toggle('haru-skin-gold', variant === 'gold');
      d.body.classList.toggle('haru-skin-paper', variant === 'paper');
      d.body.classList.toggle('haru-skin-white', variant === 'white');
      d.body.classList.toggle('haru-no-skin', localStorage.getItem('haru_no_skin') === '1');
      d.body.classList.toggle('haru-no-bubble', localStorage.getItem('haru_no_bubble') === '1');
    } catch (e) {}
  }

  /* ★ 2026-11-25（作者：状态栏为什么全是红字）：
     状态栏挂在 .mes_text 里，正文美化把 .mes_text 及所有 p/span/div 全刷成深红（#7a1f2b），
     而且 .mes_text 那条带 !important —— 状态栏自己的配色被整片压掉。
     这里给状态栏子树一套同样带 !important、但选择器更长（特异性更高）的色板，
     把「纸的红字」隔离在状态栏之外。 */
  var SKIN_FIX = [
    'body.haru-txt-mode #chat .mes #' + HOST_ID + ',',
    'body.haru-txt-mode #chat .mes #' + HOST_ID + ' *{color:#f0e6d2 !important;}',
    'body.haru-txt-mode #chat .mes #' + HOST_ID + ' .hb-k,',
    'body.haru-txt-mode #chat .mes #' + HOST_ID + ' .hb-mini,',
    'body.haru-txt-mode #chat .mes #' + HOST_ID + ' .hb-row b{color:#b3a68c !important;}',
    'body.haru-txt-mode #chat .mes #' + HOST_ID + ' .hb-empty{color:#8c8069 !important;}',
    'body.haru-txt-mode #chat .mes #' + HOST_ID + ' .hb-title{color:#e8cd96 !important;}',
    'body.haru-txt-mode #chat .mes #' + HOST_ID + ' .hb-tab{color:#b3a68c !important;}',
    'body.haru-txt-mode #chat .mes #' + HOST_ID + ' .hb-tab.on{color:#1a1610 !important;}',
    'body.haru-txt-mode #chat .mes #' + HOST_ID + ' .hb-tab.hb-new{color:#ff5f5f !important;}',
    'body.haru-txt-mode #chat .mes #' + HOST_ID + ' .hb-char-n{color:#e8cd96 !important;}',
    'body.haru-txt-mode #chat .mes #' + HOST_ID + ' .hb-pill{color:#d3e8c2 !important;}',
    'body.haru-txt-mode #chat .mes #' + HOST_ID + ' .hb-pill.off{color:#b3a68c !important;}',
    'body.haru-txt-mode #chat .mes #' + HOST_ID + ' .hb-btn{color:#e8cd96 !important;}',
    'body.haru-txt-mode #chat .mes #' + HOST_ID + ' .hb-btn:hover{color:#fff2d6 !important;}',
    'body.haru-txt-mode #chat .mes #' + HOST_ID + ' .hb-toast{color:#fff2d6 !important;}',
    'body.haru-skin-white #chat .mes #' + HOST_ID + '{background:#f6f1e4 !important;border:3px solid #2b2b2b !important;box-shadow:4px 4px 0 #000 !important;}',
    'body.haru-skin-white #chat .mes #' + HOST_ID + ' *{color:#222 !important;text-shadow:none !important;}',
    'body.haru-skin-white #chat .mes #' + HOST_ID + ' .hb-tab{background:#e8e1d0 !important;border:2px solid #2b2b2b !important;color:#222 !important;}',
    'body.haru-skin-white #chat .mes #' + HOST_ID + ' .hb-tab.on{background:#c8a45c !important;color:#1a1610 !important;border-color:#2b2b2b !important;}',
    'body.haru-skin-white #chat .mes #' + HOST_ID + ' .hb-tab.hb-new{color:#b3261e !important;}',
    'body.haru-skin-white #chat .mes #' + HOST_ID + ' .hb-tabs{background:#efe8d8 !important;border-bottom:2px solid #2b2b2b !important;}',
    'body.haru-skin-white #chat .mes #' + HOST_ID + ' .hb-cell,body.haru-skin-white #chat .mes #' + HOST_ID + ' .hb-doc,body.haru-skin-white #chat .mes #' + HOST_ID + ' .hb-id{background:#fffdf6 !important;border:2px solid #2b2b2b !important;box-shadow:2px 2px 0 #000 !important;}',
    'body.haru-skin-white #chat .mes #' + HOST_ID + ' .hb-btn{background:#fffdf6 !important;border:2px solid #2b2b2b !important;color:#222 !important;}',
    'body.haru-skin-white #chat .mes #' + HOST_ID + ' .hb-title{color:#2b2b2b !important;}',
    'body.haru-skin-white #chat .mes #' + HOST_ID + ' .hb-row{border-bottom:2px solid #c9c0aa !important;}',
    'body.haru-skin-white #chat .mes #' + HOST_ID + ' .hb-bar{background:#e8e1d0 !important;border:2px solid #2b2b2b !important;box-shadow:none !important;}',
    'body.haru-skin-white #chat .mes #' + HOST_ID + ' .hb-pill{background:#dfeccf !important;border:2px solid #2b2b2b !important;color:#1e3216 !important;font-weight:800 !important;border-radius:0 !important;box-shadow:2px 2px 0 rgba(0,0,0,.25) !important;}'
    + 'body.haru-skin-white #chat .mes #' + HOST_ID + ' .hb-pill.off{background:#e7e0d2 !important;border-color:#8a8172 !important;color:#5a5245 !important;box-shadow:none !important;font-weight:600 !important;}'
    + 'body.haru-skin-white #chat .mes #' + HOST_ID + ' .hb-tag i{color:#6a5a3f !important;}'
    + 'body.haru-txt-mode #chat .mes #' + HOST_ID + ' .hb-tag i{color:#b3a68c !important;}',
    'body.haru-skin-white #chat .mes #' + HOST_ID + ' .hb-doc-lab{color:#6a5a3f !important;}',
    'body.haru-txt-mode #chat .mes #' + HOST_ID + ' .hb-doc-lab{color:#b3a68c !important;}',
    'body.haru-skin-white #chat .mes #' + HOST_ID + ' .hb-cell[data-hb-act]{background:#fffdf6 !important;border:2px solid #2b2b2b !important;color:#222 !important;}',
    '#' + HOST_ID + ' .hb-deduce{font-size:12px;line-height:1.75;color:var(--hb-text);white-space:normal;word-break:break-word;padding:2px 2px 6px;}',
    '#' + HOST_ID + ' .hb-deduce-page{margin:-8px -10px;height:calc(100% + 17px);overflow:auto;}',
    '#' + HOST_ID + ' #th-deduce-panel{position:relative !important;right:auto !important;top:auto !important;width:100% !important;max-width:100% !important;max-height:none !important;height:auto !important;overflow:visible !important;border:0 !important;border-radius:0 !important;box-shadow:none !important;}',
    /* DEDUCE-THEME-2026：推演面板在状态栏里的原生主题（暗金） */
    '#' + HOST_ID + ' #th-deduce-panel{background:#171410 !important;color:#e6d7b4 !important;border:1px solid rgba(200,164,92,.38) !important;border-radius:10px !important;padding:10px 12px !important;font-size:12px !important;line-height:1.65 !important;}',
    '#' + HOST_ID + ' #th-deduce-panel h4{margin:12px 0 8px !important;padding:7px 10px !important;background:linear-gradient(90deg,#2a2318,#1d1912) !important;border-left:3px solid #c8a45c !important;border-radius:4px !important;color:#e8cd96 !important;font-size:13px !important;letter-spacing:1px !important;}',
    '#' + HOST_ID + ' #th-deduce-panel .th-deduce-card{background:#211d16 !important;border:1px solid rgba(200,164,92,.28) !important;border-radius:8px !important;padding:8px 10px !important;margin:8px 0 !important;}',
    '#' + HOST_ID + ' #th-deduce-panel .th-deduce-card h4{background:transparent !important;border-left:0 !important;border-bottom:1px dashed rgba(200,164,92,.28) !important;padding:0 0 6px !important;margin:0 0 6px !important;}',
    '#' + HOST_ID + ' #th-deduce-panel .row{display:flex !important;gap:8px !important;align-items:center !important;flex-wrap:wrap !important;margin:5px 0 !important;}',
    '#' + HOST_ID + ' #th-deduce-panel label,#haru-status-host #th-deduce-panel .th-deduce-help,#haru-status-host #th-deduce-panel .th-deduce-note{color:#b3a68c !important;}',
    '#' + HOST_ID + ' #th-deduce-panel input,#haru-status-host #th-deduce-panel textarea,#haru-status-host #th-deduce-panel select{background:#120f0b !important;color:#f0e6d2 !important;border:1px solid rgba(200,164,92,.35) !important;border-radius:6px !important;padding:4px 8px !important;}',
    '#' + HOST_ID + ' #th-deduce-panel button{background:linear-gradient(160deg,#2a2318,#1d1912) !important;color:#e8cd96 !important;border:1px solid rgba(200,164,92,.45) !important;border-radius:6px !important;padding:4px 10px !important;font-weight:700 !important;}',
    '#' + HOST_ID + ' #th-deduce-panel button:hover{background:#332a1c !important;border-color:#c8a45c !important;}',
    /* 白纸主题：米纸卡片 + 深墨字 + 金线，保留层级 */
    'body.haru-skin-white #haru-status-host #th-deduce-panel{background:#fbf7ee !important;color:#2b2418 !important;border:2px solid #2b2b2b !important;box-shadow:3px 3px 0 rgba(0,0,0,.18) !important;}',
    'body.haru-skin-white #haru-status-host #th-deduce-panel h4{background:#efe4cf !important;color:#5a3f16 !important;border-left:3px solid #b08a45 !important;}',
    'body.haru-skin-white #haru-status-host #th-deduce-panel .th-deduce-card{background:#f6efe2 !important;border-color:#d8c8a8 !important;}',
    'body.haru-skin-white #haru-status-host #th-deduce-panel label,body.haru-skin-white #haru-status-host #th-deduce-panel .th-deduce-help,body.haru-skin-white #haru-status-host #th-deduce-panel .th-deduce-note{color:#6b5a42 !important;}',
    'body.haru-skin-white #haru-status-host #th-deduce-panel input,body.haru-skin-white #haru-status-host #th-deduce-panel textarea,body.haru-skin-white #haru-status-host #th-deduce-panel select{background:#fffdf8 !important;color:#2b2418 !important;border-color:#d8c8a8 !important;}',
    'body.haru-skin-white #haru-status-host #th-deduce-panel button{background:#f6efe2 !important;color:#2b2418 !important;border-color:#c9b48a !important;}',
    /* WHITE-SB-2026：白纸主题下的状态栏 + 推演分页，全部改成深墨字/米纸底，别再灰字糊成一片 */
    'body.haru-skin-white #haru-status-host{background:#f6efe0 !important;border:2px solid #2b2b2b !important;box-shadow:4px 4px 0 rgba(0,0,0,.22) !important;color:#1a1610 !important;}',
    'body.haru-skin-white #haru-status-host .hb-tabs{background:#efe4cf !important;border-bottom-color:#2b2b2b !important;}',
    'body.haru-skin-white #haru-status-host .hb-tab{color:#5a4f3c !important;}',
    'body.haru-skin-white #haru-status-host .hb-tab.on{background:#dfeccf !important;color:#1a2a12 !important;border-color:#2b2b2b !important;}',
    'body.haru-skin-white #haru-status-host .hb-body{background:#fbf7ee !important;color:#1a1610 !important;}',
    'body.haru-skin-white #haru-status-host .hb-title,body.haru-skin-white #haru-status-host .hb-k,body.haru-skin-white #haru-status-host .hb-v,body.haru-skin-white #haru-status-host .hb-row,body.haru-skin-white #haru-status-host .hb-empty,body.haru-skin-white #haru-status-host .hb-doc-lab{color:#1a1610 !important;}',
    'body.haru-skin-white #haru-status-host .hb-cell{background:#f6efe2 !important;border-color:#d8c8a8 !important;color:#1a1610 !important;}',
    /* WHITE-MAP-LABEL-2026：白纸主题下地图仍是暗底，地名必须保持暖金，不能被白纸的 #222 吃掉 */
    'body.haru-skin-white #haru-status-host #th-gal-mapmodal .th-map-node,body.haru-skin-white #haru-status-host #th-gal-mapmodal .th-map-node .t,body.haru-skin-white #haru-status-host #th-gal-mapmodal .th-map-head,body.haru-skin-white #haru-status-host #th-gal-mapmodal .th-map-tab,body.haru-skin-white #haru-status-host #th-gal-mapmodal .th-map-title,body.haru-skin-white #haru-status-host #th-gal-mapmodal .th-map-sub,body.haru-skin-white #haru-status-host #th-gal-mapmodal .th-map-foot,body.haru-skin-white #haru-status-host #th-gal-mapmodal .th-map-area-name{color:#111111 !important;}',
    '#' + HOST_ID + '.hb-map-tall{height:620px !important;}',
    '#' + HOST_ID + '.hb-map-tall .hb-body{height:calc(620px - 44px) !important;}',
    '#' + HOST_ID + ' .hb-map-page{margin:-8px -10px;height:calc(100% + 17px);overflow:hidden;background:#0d0b08;}',
    '#' + HOST_ID + ' #th-gal-mapmodal{position:relative !important;inset:auto !important;width:100% !important;height:100% !important;z-index:auto !important;background:transparent !important;display:flex !important;}',
    '#' + HOST_ID + ' #th-gal-mapmodal .th-map-box{width:100% !important;height:100% !important;}',
    /* MAP-BTN-2026：定位到我 / 缩放 / ? 在嵌进状态栏后必须亮起来 */
    '#' + HOST_ID + ' #th-gal-mapmodal .th-map-tbtn{background:linear-gradient(160deg,#e0b96f,#c8a45c) !important;color:#1a1408 !important;border:1px solid #e2b857 !important;opacity:1 !important;font-weight:800 !important;box-shadow:0 1px 5px rgba(0,0,0,.35) !important;}',
    '#' + HOST_ID + ' #th-gal-mapmodal .th-map-tbtn:hover{background:#f0c97a !important;color:#1a1408 !important;}',
    'body.haru-skin-white #haru-status-host #th-gal-mapmodal .th-map-tbtn{background:#f6efe2 !important;color:#1a1610 !important;border:1px solid #b08a45 !important;box-shadow:2px 2px 0 rgba(0,0,0,.16) !important;}',
    '#' + HOST_ID + ' #th-gal-mapmodal [data-th-mapact="close"], #haru-status-host #th-gal-mapmodal [data-th-mapact="cancel"]{display:none !important;}',
    '#' + HOST_ID + ' .hb-map-inline{position:relative;width:100%;height:100%;min-height:300px;overflow:hidden;background:#0d0b08;border-radius:10px;}',
    '#' + HOST_ID + ' .hb-mi-svg{position:absolute;left:0;top:0;pointer-events:none;}',
    '#' + HOST_ID + ' .hb-mi-node{position:absolute;width:0;height:0;transform:translate(-50%,-50%);z-index:2;}',
    '#' + HOST_ID + ' .hb-mi-dot{position:absolute;left:-5px;top:-5px;width:10px;height:10px;background:#1b1610;border:1.5px solid #c8a45c;box-shadow:0 0 6px rgba(200,164,92,.45);}',
    '#' + HOST_ID + ' .hb-mi-lab{position:absolute;left:50%;top:7px;transform:translateX(-50%);white-space:nowrap;font-size:9px;line-height:1.1;color:#e8d6b0;text-shadow:0 1px 2px #000,0 0 4px #000;letter-spacing:.2px;}',
  ].join('\n');

  var GOLD_PIXEL_CSS = "\n/* ══════════ 2026-12-07：暗金像素状态栏（只作用于暗金卷轴皮肤） ══════════ */\nbody.haru-skin-gold #chat .mes #haru-status-host{\n  background:\n    repeating-linear-gradient(0deg, rgba(255,255,255,.016) 0 1px, transparent 1px 3px),\n    repeating-linear-gradient(90deg, rgba(0,0,0,.10) 0 2px, transparent 2px 4px),\n    linear-gradient(170deg,#1b160f,#0d0a07 72%) !important;\n  border:2px solid #c8a45c !important;\n  border-radius:0 !important;\n  box-shadow:none !important;\n}\n\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-tabs{\n  background:#15110c !important;\n  border-bottom:2px solid #4a3a22 !important;\n  gap:5px !important; padding:8px 9px 7px !important;\n}\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-tab{\n  border-radius:0 !important;\n  border:2px solid #4a3a22 !important;\n  background:#1a1510 !important;\n  color:#cbb98f !important;\n  text-shadow:1px 1px 0 #000 !important;\n  box-shadow:2px 2px 0 #000 !important;\n  padding:5px 11px !important;\n  transition:transform .08s steps(1), background .12s, border-color .12s;\n}\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-tab:hover{\n  color:#f6e3b4 !important; border-color:#c8a45c !important; background:#241c11 !important;\n  transform:translate(-1px,-1px); box-shadow:3px 3px 0 #000 !important;\n}\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-tab:active{\n  transform:translate(1px,1px); box-shadow:1px 1px 0 #000 !important;\n}\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-tab.on{\n  background:linear-gradient(180deg,#f0d79a,#c8a45c) !important;\n  color:#1a1408 !important; border-color:#f6e3b4 !important;\n  box-shadow:2px 2px 0 #000, inset 0 -2px 0 rgba(138,106,42,.65) !important;\n  text-shadow:none !important;\n}\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-body{ padding:10px 11px 12px !important; }\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-title{\n  color:#f6e3b4 !important; letter-spacing:2px !important;\n  text-shadow:1px 1px 0 #000 !important;\n  border-bottom:2px solid #4a3a22 !important; padding-bottom:4px !important;\n  display:flex; align-items:center; gap:6px;\n}\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-title::before{\n  content:\"\"; width:6px; height:6px; flex:0 0 auto;\n  background:#e0b96f; box-shadow:2px 2px 0 #000;\n}\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-cell,\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-doc,\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-id,\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-cc{\n  border-radius:0 !important;\n  border:2px solid #4a3a22 !important;\n  background:linear-gradient(180deg,#221b12,#1a140d) !important;\n  box-shadow:2px 2px 0 #000, inset 0 1px 0 rgba(246,227,180,.06) !important;\n}\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-cell[data-hb-act],\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-btn{\n  border-color:#c8a45c !important; color:#f6e3b4 !important;\n  box-shadow:2px 2px 0 #000, inset 0 1px 0 rgba(246,227,180,.08) !important;\n}\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-cell[data-hb-act]:hover,\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-btn:hover{\n  background:#2a2116 !important; border-color:#f0d79a !important; color:#fff6d8 !important;\n}\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-k{ color:#cbb98f !important; }\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-v{ color:#f6e3b4 !important; }\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-id-n,\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-doc-n,\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-cc-n{\n  color:#f6e3b4 !important; text-shadow:1px 1px 0 #000 !important;\n}\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-doc-q,\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-cc-q{ color:#e8c884 !important; }\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-doc-foot,\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-cc-foot{ color:#b3a68c !important; }\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-bar{\n  height:14px !important; border-radius:0 !important;\n  border:2px solid #000 !important; background:#0f0c08 !important;\n  box-shadow:inset 0 0 0 2px #3a2c18 !important;\n}\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-bar i{\n  border-radius:0 !important;\n  background:linear-gradient(90deg,#8a6a20,#e6c884) !important;\n  box-shadow:inset 0 -2px 0 rgba(0,0,0,.25) !important;\n}\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-bar i::after{\n  content:\"\"; position:absolute; inset:0; pointer-events:none;\n  background:repeating-linear-gradient(90deg, rgba(0,0,0,.16) 0 2px, transparent 2px 6px);\n}\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-bar.is-green i{ background:linear-gradient(90deg,#8a6a20,#e6c884) !important; }\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-bar.is-pink i{ background:linear-gradient(90deg,#6a2038,#e88aa8) !important; }\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-bar.is-red i{ background:linear-gradient(90deg,#3a2060,#a88ce0) !important; }\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-bar span{\n  color:#fff8e6 !important; font-size:9.5px !important; letter-spacing:.5px !important;\n  text-shadow:1px 1px 0 #000, -1px 0 0 #000, 0 -1px 0 #000 !important;\n}\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-tag,\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-chip,\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-pill{\n  border-radius:0 !important; border:1px solid #4a3a22 !important;\n  background:#17120c !important; color:#e0b96f !important;\n  box-shadow:1px 1px 0 #000 !important; text-shadow:none !important;\n}\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-pill{ color:#c8dba8 !important; border-color:#4a5a2a !important; }\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-pill.off{ color:#8c8069 !important; border-color:#3a3020 !important; }\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-tag i{ color:#cbb98f !important; }\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-id-ava,\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-doc-ava,\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-cc-ava,\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-ava-sq{\n  border-radius:0 !important; border:2px solid #4a3a22 !important;\n  box-shadow:2px 2px 0 #000 !important; background:#0f0c08 !important;\n}\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-body::-webkit-scrollbar{ width:8px; height:8px; }\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-body::-webkit-scrollbar-track{ background:#0f0c08; border-left:2px solid #3a2c18; }\nbody.haru-skin-gold #chat .mes #haru-status-host .hb-body::-webkit-scrollbar-thumb{ background:#c8a45c; border:2px solid #000; }\nbody.haru-skin-gold #chat .mes #haru-status-host #th-gal-mapmodal .th-map-tab,\nbody.haru-skin-gold #chat .mes #haru-status-host #th-gal-mapmodal .th-map-tbtn,\nbody.haru-skin-gold #chat .mes #haru-status-host #th-gal-mapmodal .th-map-btn{\n  border-radius:0 !important; border:2px solid #4a3a22 !important;\n  background:#1a1510 !important; color:#e0b96f !important;\n  box-shadow:2px 2px 0 #000 !important;\n}\nbody.haru-skin-gold #chat .mes #haru-status-host #th-gal-mapmodal .th-map-tab.is-on,\nbody.haru-skin-gold #chat .mes #haru-status-host #th-gal-mapmodal .th-map-tab.on{\n  background:linear-gradient(180deg,#f0d79a,#c8a45c) !important; color:#1a1408 !important;\n}\nbody.haru-skin-gold #chat .mes #haru-status-host #th-gal-mapmodal .th-map-title{\n  color:#f6e3b4 !important; text-shadow:1px 1px 0 #000 !important;\n}\nbody.haru-skin-gold #chat .mes #haru-status-host #th-gal-mapmodal .th-map-sub,\nbody.haru-skin-gold #chat .mes #haru-status-host #th-gal-mapmodal .th-map-foot{ color:#cbb98f !important; }\n";
function ensureStyle() {
    var d = doc();
    /* ★★ 2026-11-26（作者：美化全部掉完、头像铺满整个界面）★★
       真凶：data-ver 写死了 'sb4'。页面里只要还挂着上一版那个 <style data-ver="sb4">，
       这里就直接 return —— 新的 CSS 永远注入不进去：JS 换了新结构（身份名片/数值条/档案式），
       CSS 还是旧的，于是卡片没底、条没样式、立绘按原图大小铺满屏幕。
       改成按 CSS 内容算版本号（长度 + 简易哈希），内容一变就必然重建 <style>。 */
    var _v = 0;
    try { for (var _i = 0; _i < CSS.length; _i++) _v = (_v * 31 + CSS.charCodeAt(_i)) | 0; } catch (eV) { _v = CSS.length; }
    var ver = 'sb5-' + CSS.length + '-' + _v;
    var old = d.getElementById(STYLE_ID);
    if (old && old.getAttribute && old.getAttribute('data-ver') === ver) return;
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var st = d.createElement('style');
    st.id = STYLE_ID;
    st.setAttribute('data-ver', ver);
    st.textContent = CSS + String.fromCharCode(10) + SKIN_FIX;
    (d.head || d.documentElement).appendChild(st);
    try {
      var _gp = d.getElementById('haru-status-gold-pixel');
      if (!_gp) {
        _gp = d.createElement('style');
        _gp.id = 'haru-status-gold-pixel';
        _gp.textContent = GOLD_PIXEL_CSS;
        (d.head || d.documentElement).appendChild(_gp);
      }
    } catch (eGP) {}
  }

  function pickMvu() {
    var cands = [];
    try { cands.push(TOP); } catch (e0) {}
    cands.push(window);
    try { if (window.parent) cands.push(window.parent); } catch (e1) {}
    for (var i = 0; i < cands.length; i++) {
      try { if (cands[i] && cands[i].Mvu && typeof cands[i].Mvu.getMvuData === 'function') return cands[i].Mvu; } catch (e2) {}
    }
    try {
      var d = doc();
      var ifr = d.querySelectorAll('iframe');
      for (var j = 0; j < ifr.length; j++) {
        try {
          var w = ifr[j].contentWindow;
          if (w && w.Mvu && typeof w.Mvu.getMvuData === 'function') return w.Mvu;
        } catch (e3) {}
      }
    } catch (e4) {}
    return null;
  }
  function readSD() {
    try {
      var Mvu = pickMvu();
      if (!Mvu) return {};
      var d = null;
      try { d = Mvu.getMvuData({ type: 'message', message_id: 'latest' }); } catch (e1) {}
      if (!d) { try { d = Mvu.getMvuData({ type: 'chat' }); } catch (e2) {} }
      return (d && (d.stat_data || d.sata_data)) || {};
    } catch (e) { return {}; }
  }
  function pickFn(name) {
    var scopes = [];
    try { scopes.push(TOP); } catch (e0) {}
    scopes.push(window);
    try { if (window.parent) scopes.push(window.parent); } catch (e1) {}
    for (var i = 0; i < scopes.length; i++) {
      try { if (scopes[i] && scopes[i][name]) return scopes[i][name]; } catch (e2) {}
    }
    try {
      var d = doc();
      var ifr = d.querySelectorAll('iframe');
      for (var j = 0; j < ifr.length; j++) {
        try { var w = ifr[j].contentWindow; if (w && w[name]) return w[name]; } catch (e3) {}
      }
    } catch (e4) {}
    return null;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function hbBar(val, max, cls, label) {
    var m = Number(max) || 100;
    var v = Number(val);
    if (isNaN(v)) v = 0;
    var pct = Math.max(0, Math.min(100, Math.round(v / m * 100)));
    /* ★ 2026-11-26（作者：好感那几个字没写）：条里的字必须带名字，光有数字谁知道是哪一项 */
    return '<div class="hb-bar' + (cls ? ' ' + cls : '') + '"><i style="width:' + pct + '%"></i>'
      + '<span>' + (label ? '<b>' + esc(label) + '</b>' : '') + esc(v) + ' / ' + esc(m) + '</span></div>';
  }

  function pageMain(sd) {
    var p = sd['主角信息'] || {};
    var g = sd['全局'] || {};
    var t = sd['时间'] || {};
    var loc = String(p['地点'] || '');

    var pname = String(p['玩家姓名'] || '').trim() || '无名';
    var page_ = String(p['玩家年龄'] || '').trim();
    var pchar = String(p['玩家性格'] || '').trim();
    var plook = String(p['玩家外貌身材'] || '').trim();

    /* 副行：17 岁 · 内向 · 清瘦，短发（空的项自动跳过） */
    var subs = [];
    if (page_) subs.push(esc(page_) + ' 岁');
    if (pchar) subs.push(esc(pchar));
    if (plook) subs.push(esc(plook));

    /* 时间轴：一颗颗小胶囊（第几天 / 季节 / 天气 / 时间 / 篇章） */
    var tl = [];
    if (t['第几天'] != null && t['第几天'] !== '') tl.push('📅 第 <b>' + esc(t['第几天']) + '</b> 天');
    if (g['季节']) tl.push('🌸 <b>' + esc(g['季节']) + '</b>');
    if (g['天气']) tl.push('🌤 ' + esc(g['天气']));
    var _d = (t['月份'] != null ? (esc(t['月份']) + '/' + esc(t['日期'])) : '');
    var _h = (t['精确时间'] ? ' <b>' + esc(t['精确时间']) + '</b>' : '');
    if (_d || _h) tl.push('🕰 ' + _d + _h);
    if (g['当前篇章']) tl.push('🗾 <b>' + esc(g['当前篇章']) + '</b>');

    var h = '<div class="hb-title">主角信息</div>';
    /* ★ 2026-11-26（作者选定：方案 1 · 身份名片） */
    h += '<div class="hb-id">';
    h += '<div class="hb-id-ava">?</div>';
    h += '<div class="hb-id-r">';
    h += '<div class="hb-id-n">' + esc(pname) + '</div>';
    if (subs.length) h += '<div class="hb-id-sub">' + subs.join(' · ') + '</div>';
    h += '<div class="hb-id-hr"></div>';
    if (tl.length) {
      h += '<div class="hb-id-chips">';
      for (var _ci = 0; _ci < tl.length; _ci++) h += '<span class="hb-chip">' + tl[_ci] + '</span>';
      h += '</div>';
    }
    h += '</div></div>';

    h += '<div class="hb-grid">';
    h += '<div class="hb-cell"><div class="hb-k">🔋 精力值</div>' + hbBar(p['精力值'] == null ? 0 : p['精力值'], 100, 'is-green') + '</div>';
    h += '<div class="hb-cell"><div class="hb-k">📍 当前地点</div><div class="hb-v">' + esc(loc || '—') + '</div></div>';
    h += '<div class="hb-cell"><div class="hb-k">💰 零花钱</div><div class="hb-v">¥' + esc(p['零花钱'] == null ? 0 : p['零花钱']) + '</div></div>';
    h += '</div>';
    h += '<div style="height:10px"></div>' + pageBag(sd);
    return h;
  }

  function pageChars(sd) {
    var tbl = sd['主要角色列表'] || {};
    var names = Object.keys(tbl);
    var h = '<div class="hb-title">人物列表（' + names.length + '）</div>';
    var _kusTbl = sd['苦主列表'] || {};
    var _kusNames = Object.keys(_kusTbl);
    if (!names.length && !_kusNames.length) return h + '<div class="hb-empty">还没有角色</div>';
    if (!names.length) h += '<div class="hb-empty">还没有主要角色</div>';
    var stFn = pickFn('__thStandingUrl');
    var _stData = {}; try { _stData = pickFn('__KXQ_GALLERY_URLS') || {}; } catch (eSd) {}
    for (var i = 0; i < names.length; i++) {
      var n = names[i], c = tbl[n] || {};
      var on = c['在场状态'] === true;
      var pic = '';
      try { if (typeof stFn === 'function') pic = String(stFn(n) || ''); } catch (eP) {}
      /* ── 方案 B · 档案式：左边竖立绘条 + 在场徽章，右边档案区 ── */
      h += '<div class="hb-doc">';
      h += '<div class="hb-doc-side">'
        + '<div class="hb-doc-ava">' + (pic ? '<img src="' + esc(pic) + '" loading="lazy" referrerpolicy="no-referrer" alt=""' + (/sleep_a/.test(pic) ? ' style="object-position:' + ({结衣:'18% 35%',莉音:'50% 25%',美雪:'82% 25%'}[n] || 'center') + '"' : '') + '>' : '<span class="hb-doc-ph">' + esc(n.charAt(0)) + '</span>') + '</div>'
        + '<span class="hb-pill' + (on ? '' : ' off') + '">' + (on ? '在场' : '不在场') + '</span>'
        + '</div>';
      h += '<div class="hb-doc-main">';
      h += '<div class="hb-doc-n">' + esc(n) + '</div>';
      if (_stData[n]) h += '<div style="margin:4px 0;"><span class="hb-btn" data-hb-act="stand:' + esc(n) + '">立绘</span></div>';
      h += '<div class="hb-doc-meta">' + '<span class="hb-tag"><i>地点</i>' + esc(c['地点'] || '—') + '</span>'
        + (c['正在做'] ? '<span class="hb-tag"><i>正在做</i>' + esc(c['正在做']) + '</span>' : '')
        + '<span class="hb-tag"><i>服装</i>' + esc(c['服装'] || '便服') + '</span>'
        + '<span class="hb-tag"><i>服装状态</i>' + esc(c['服装状态'] || '不漏') + '</span>'
        + '<span class="hb-tag"><i>状态</i>' + esc(c['角色状态'] || '正常') + '</span>' + '</div>';
      h += '<div class="hb-doc-bars">';
      h += '<div class="hb-doc-b"><div class="hb-doc-lab">好感</div>' + hbBar(c['好感度'], 100, 'is-pink', '') + '</div>';
      h += '<div class="hb-doc-b"><div class="hb-doc-lab">恶堕</div>' + hbBar(c['恶堕值'], 100, 'is-red', '') + '</div>';
      h += '<div class="hb-doc-b"><div class="hb-doc-lab">警惕</div>' + hbBar(c['警惕值'], 100, '', '') + '</div>';
      h += '</div>';
      if (c['心里话'] != null && String(c['心里话']).trim()) {
        h += '<div class="hb-doc-q">' + esc(c['心里话']) + '</div>';
      }
      if (c['具体正在做']) h += '<div class="hb-doc-foot">' + esc(c['具体正在做']) + '</div>';
      h += '</div></div>';
    }
    if (_kusNames.length) {
      h += '<div class="hb-title" style="margin-top:12px;">苦主列表（' + _kusNames.length + '）</div>';
      for (var ki = 0; ki < _kusNames.length; ki++) {
        var kn = _kusNames[ki], kc = _kusTbl[kn] || {};
        var kon = kc['在场状态'] === true;
        h += '<div class="hb-cell" style="margin-bottom:6px;">';
        h += '<div class="hb-doc-n">' + esc(kn) + ' <span class="hb-pill' + (kon ? '' : ' off') + '">' + (kon ? '在场' : '不在场') + '</span></div>';
        h += '<div class="hb-doc-meta">'
          + '<span class="hb-tag"><i>地点</i>' + esc(kc['地点'] || '—') + '</span>'
          + (kc['心理阶段'] ? '<span class="hb-tag"><i>阶段</i>' + esc(kc['心理阶段']) + '</span>' : '')
          + (kc['正在做'] ? '<span class="hb-tag"><i>正在做</i>' + esc(kc['正在做']) + '</span>' : '')
          + '</div>';
        if (kc['心里话'] != null && String(kc['心里话']).trim()) h += '<div class="hb-doc-q">' + esc(kc['心里话']) + '</div>';
        if (kc['具体正在做']) h += '<div class="hb-doc-foot">' + esc(kc['具体正在做']) + '</div>';
        h += '</div>';
      }
    }
    return h;
  }

  function pageBag(sd) {
    var p = sd['主角信息'] || {};
    var bag = p['背包'] || {};
    var keys = Object.keys(bag);
    var h = '<div class="hb-title">背包（' + keys.length + '）</div>';
    if (!keys.length) return h + '<div class="hb-empty">背包是空的</div>';
    for (var i = 0; i < keys.length; i++) {
      var it = bag[keys[i]] || {};
      h += '<div class="hb-row"><b>' + esc(keys[i]) + '</b><span>'
        + esc(typeof it === 'object' ? (it['用途'] || it['物品名'] || '') : it) + '</span>'
        + '<span class="hb-btn" style="cursor:default">×' + esc(typeof it === 'object' ? (it['数量'] || 1) : 1) + '</span></div>';
    }
    return h;
  }

  function mapShortLabel(n) {
    n = String(n || '');
    var m = /^(.+?)·(.+)$/.exec(n);
    if (m) return m[2] === '前院' ? m[1].replace(/家$/, '') + '前院' : m[2];
    if (n === '结衣的房间') return '结衣';
    if (n === '莉音的房间') return '莉音';
    return n;
  }
  function mountInlineMap(host) {
    var box = host && host.querySelector('.hb-map-inline');
    if (!box) return;
    var get = null;
    try { get = pickFn('__thMapGetData'); } catch (e0) {}
    var D = null;
    try { D = get ? get() : null; } catch (e1) {}
    if (!D || !D.grid || !D.areas || !D.areas.length) {
      box.innerHTML = '<div class="hb-empty">地图数据未就绪</div>';
      return;
    }
    var here = '';
    try { var sd0 = readSD(); here = String((sd0['主角信息'] || {})['地点'] || ''); } catch (e2) {}
    var mode = 'text';
    try { var wm = pickFn('sprUiModeNow'); if (typeof wm === 'function') mode = String(wm() || 'text'); } catch (e3) {}
    var area = null, i, k, p;
    if (mode === 'text') {
      for (i = 0; i < D.areas.length; i++) if (D.areas[i].key === '原作夏日') { area = D.areas[i]; break; }
    }
    if (!area && here && D.grid[here]) {
      p = D.grid[here];
      for (i = 0; i < D.areas.length; i++) {
        var a0 = D.areas[i];
        if (p[0] >= a0.x0 && p[0] <= a0.x1 && p[1] >= a0.y0 && p[1] <= a0.y1) { area = a0; break; }
      }
    }
    if (!area) area = D.areas[0];
    var W = box.clientWidth || 640, H = box.clientHeight || 420;
    if (W < 40 || H < 40) { W = 640; H = 420; }
    var pad = 18;
    var cols = Math.max(1, area.x1 - area.x0 + 1), rows = Math.max(1, area.y1 - area.y0 + 1);
    var cell = Math.min((W - pad * 2) / cols, (H - pad * 2) / rows);
    if (!isFinite(cell) || cell <= 0) cell = 12;
    var ox = pad + ((W - pad * 2) - cell * cols) / 2;
    var oy = pad + ((H - pad * 2) - cell * rows) / 2;
    var nodes = [], byKey = {};
    for (k in D.grid) {
      if (!Object.prototype.hasOwnProperty.call(D.grid, k)) continue;
      p = D.grid[k];
      if (!p || p.length < 2) continue;
      if (p[0] < area.x0 || p[0] > area.x1 || p[1] < area.y0 || p[1] > area.y1) continue;
      nodes.push({ k: k, p: p });
      byKey[k] = p;
    }
    var svg = '<svg class="hb-mi-svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">';
    svg += '<rect x="' + ox + '" y="' + oy + '" width="' + (cell * cols) + '" height="' + (cell * rows) + '" fill="none" stroke="' + (area.color || '#8a7a52') + 'aa" stroke-width="2"/>';
    var seen = {};
    var edgePairs = [];
    if (area.key === '原作夏日') {
      /* ★ 2026-12-04：夏日图只画这 15 条真实通路（16 个点的最小连通树）。
         之前误把春日拓扑也遍历进来，画了近百条线，一开地图就卡。 */
      edgePairs = [
        ['姑姑家·玄关','姑姑家·客厅'],
        ['姑姑家·客厅','姑姑家·厨房'],
        ['姑姑家·客厅','结衣的房间'],
        ['姑姑家·客厅','莉音的房间'],
        ['姑姑家·客厅','姑姑家·主卧'],
        ['姑姑家·客厅','姑姑家·更衣室'],
        ['姑姑家·客厅','姑姑家·厕所'],
        ['姑姑家·客厅','姑姑家·浴室'],
        ['姑姑家·玄关','村口'],
        ['村口','山上'],
        ['村口','河边'],
        ['村口','公园'],
        ['村口','学校'],
        ['村口','商店'],
        ['村口','海边']
      ];
    } else {
      for (i = 0; i < nodes.length; i++) {
        var a = nodes[i], rs = (D.topology && D.topology[a.k]) || [];
        for (var j = 0; j < rs.length; j++) {
          var tg = String((rs[j] && rs[j].target) || '');
          if (!byKey[tg]) continue;
          var ekey = a.k < tg ? a.k + '|' + tg : tg + '|' + a.k;
          if (seen[ekey]) continue;
          seen[ekey] = 1;
          edgePairs.push([a.k, tg]);
        }
      }
    }
    for (var _ei = 0; _ei < edgePairs.length; _ei++) {
      var _ea = byKey[edgePairs[_ei][0]], _eb = byKey[edgePairs[_ei][1]];
      if (!_ea || !_eb) continue;
      var x1 = ox + (_ea[0] - area.x0 + 0.5) * cell, y1 = oy + (_ea[1] - area.y0 + 0.5) * cell;
      var x2 = ox + (_eb[0] - area.x0 + 0.5) * cell, y2 = oy + (_eb[1] - area.y0 + 0.5) * cell;
      svg += '<path d="M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y1 + 'L' + x2 + ' ' + y2 + '" fill="none" stroke="rgba(252,211,77,.28)" stroke-width="1.2" stroke-linejoin="round"/>';
    }
    svg += '</svg>';
    var html = svg;
    for (i = 0; i < nodes.length; i++) {
      var nd = nodes[i];
      var nx = ox + (nd.p[0] - area.x0 + 0.5) * cell, ny = oy + (nd.p[1] - area.y0 + 0.5) * cell;
      html += '<div class="hb-mi-node" style="left:' + nx + 'px;top:' + ny + 'px;"><span class="hb-mi-dot"></span><span class="hb-mi-lab">' + esc(mapShortLabel(nd.k)) + '</span></div>';
    }
    box.innerHTML = html;
  }
  function pagePlace(sd) {
    /* ★ 2026-12-04：不再自己搓地图；地点分页直接装春日同款 #th-gal-mapmodal。 */
    return '<div class="hb-map-page" id="page-map"></div>';
  }
  function mapHolder() {
    var d = doc();
    var h = d.getElementById('th-map-holder');
    if (!h) {
      h = d.createElement('div');
      h.id = 'th-map-holder';
      h.style.display = 'none';
      (d.body || d.documentElement).appendChild(h);
    }
    return h;
  }
  function mountSpringMap(host) {
    var page = host && host.querySelector('#page-map');
    if (!page) return;
    var d = doc();
    var open = pickFn('__thMapOpen');
    if (typeof open !== 'function') { page.innerHTML = '<div class="hb-empty">地图模块未就绪</div>'; return; }
    var _isSummerMap = false;
    try { var _wm0 = pickFn('sprWorkModeNow'); _isSummerMap = (typeof _wm0 === 'function' && _wm0() === 'summer'); } catch (eWm0) {}
    var _mapArea = '';
    if (_isSummerMap) _mapArea = '原作夏日';
    else {
      try {
        var _sdM = readSD(); var _hereM = String((_sdM['主角信息'] || {})['地点'] || '');
        var _getD = pickFn('__thMapGetData'); var _D = _getD ? _getD() : null;
        var _pM = _D && _D.grid && _D.grid[_hereM];
        if (_pM) {
          for (var _ai = 0; _ai < _D.areas.length; _ai++) {
            var _ar = _D.areas[_ai];
            if (_pM[0] >= _ar.x0 && _pM[0] <= _ar.x1 && _pM[1] >= _ar.y0 && _pM[1] <= _ar.y1) { _mapArea = _ar.key; break; }
          }
        }
      } catch (eAreaPick) {}
    }
    try { var _setArea = pickFn('__thMapSetArea'); if (typeof _setArea === 'function') _setArea(_mapArea); } catch (eSetA) {}
    var modal = d.getElementById('th-gal-mapmodal');
    if (!modal) { try { open(); } catch (e0) {} modal = d.getElementById('th-gal-mapmodal'); }
    if (!modal) { page.innerHTML = '<div class="hb-empty">地图模块未就绪</div>'; return; }
    if (modal.parentNode !== page) { try { page.appendChild(modal); } catch (e1) {} }
    try {
      modal.hidden = false;
      modal.removeAttribute('hidden');
      modal.style.setProperty('display', 'flex', 'important');
      modal.style.setProperty('position', 'relative', 'important');
      modal.style.setProperty('top', 'auto', 'important');
      modal.style.setProperty('left', 'auto', 'important');
      modal.style.setProperty('right', 'auto', 'important');
      modal.style.setProperty('bottom', 'auto', 'important');
      modal.style.setProperty('width', '100%', 'important');
      modal.style.setProperty('height', '100%', 'important');
      modal.style.setProperty('z-index', 'auto', 'important');
      modal.style.setProperty('background', 'transparent', 'important');
    } catch (e2) {}
    try { open(); } catch (e3) {}
    /* 文字版只留「原作夏日」一个片区 tab，避免点「全部」又把春日几百条线全画出来。 */
    try {
      var _hideTabs = modal.querySelectorAll('.th-map-tab');
      for (var _ht = 0; _ht < _hideTabs.length; _ht++) {
        var _actH = String(_hideTabs[_ht].getAttribute('data-th-mapact') || '');
        var _showH = _isSummerMap
          ? (_actH === 'area:原作夏日')
          : (_actH !== 'area:原作夏日' && _actH !== 'area:全部');
        _hideTabs[_ht].style.display = _showH ? '' : 'none';
      }
    } catch (eHideTabs) {}
    /* ★ 2026-12-04：文字版开图固定落「原作夏日」片区（与春日同款地图，只切格子）。 */
    try {
      if (_isSummerMap) {
        var _forceSummer = function (doZoom) {
          try {
            var _fit = pickFn('__thMapFitArea');
            if (typeof _fit === 'function') _fit('原作夏日');
            var _tabsS = modal.querySelectorAll('.th-map-tab');
            for (var _tiS = 0; _tiS < _tabsS.length; _tiS++) {
              _tabsS[_tiS].classList.toggle('is-on', _tabsS[_tiS].getAttribute('data-th-mapact') === 'area:原作夏日');
            }
            /* 默认放大到能看清地名（只放一次；之后玩家自己 +/-）。 */
            if (doZoom && !modal.getAttribute('data-summer-zoom')) {
              modal.setAttribute('data-summer-zoom', '1');
              var _zi = modal.querySelector('[data-th-mapact="zoomin"]');
              if (_zi) { for (var _zz = 0; _zz < 3; _zz++) { try { _zi.click(); } catch (eZ) {} } }
            }
          } catch (eFitS) {}
        };
        _forceSummer(false);
        try { setTimeout(function () { _forceSummer(true); }, 220); } catch (eFitT) {}
      }
    } catch (eSumTab) {}
  }

  var LIVE = { text: '', seq: 0, at: 0 };
  function liveFetch() {
    try {
      var _ts = Date.now();
      var _urls = [
        'https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-card@main/haruharu/version.json?t=' + _ts,
        'https://fastly.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-card@main/haruharu/version.json?t=' + _ts,
        'https://gcore.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-card@main/haruharu/version.json?t=' + _ts,
        'https://raw.githubusercontent.com/cesareborgia576-cloud/haruharu-card/main/haruharu/version.json?t=' + _ts
      ];
      Promise.all(_urls.map(function (u) {
        return fetch(u, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
      })).then(function (list) {
        var j = null;
        for (var i = 0; i < list.length; i++) {
          if (!list[i]) continue;
          if (!j || Number(list[i].seq || 0) > Number(j.seq || 0)) j = list[i];
        }
        if (!j) return;
        var t = String(j.label || j.version || '');
        if (t === LIVE.text) return;
        LIVE.text = t;
        LIVE.seq = Number(j.seq || 0) || 0;
        LIVE.at = Date.now();
        try { render(false); } catch (e) {}
      }).catch(function () {});
    } catch (e) {}
  }
  function winGet(name) {
    var ws = [];
    try { ws.push(TOP); } catch (e0) {}
    ws.push(window);
    try { if (window.parent) ws.push(window.parent); } catch (e1) {}
    try {
      var d = doc();
      var ifr = d.querySelectorAll('iframe');
      for (var i = 0; i < ifr.length; i++) { try { ws.push(ifr[i].contentWindow); } catch (e2) {} }
    } catch (e3) {}
    for (var j = 0; j < ws.length; j++) {
      try { if (ws[j] && ws[j][name]) return ws[j][name]; } catch (e4) {}
    }
    return '';
  }
  function pageVersion() {
    /* ★ 2026-11-25：核心（10-core）在它自己的 iframe 里算好四项，广播到 top；
       状态栏只负责画。以前这里直接读 __SPR_*，作用域不同 ⇒ 卡版本/世界书全空。 */
    var snap = null;
    try {
      var fn = pickFn('__thStatusVer');
      if (typeof fn === 'function') snap = fn();
    } catch (e0) { snap = null; }
    var card = '', wb = '', run = '', live = '';
    if (snap) {
      card = String(snap.card || '');
      wb = String(snap.wb || '');
      run = String(snap.run || '');
      live = String(snap.live || '');
    }
    if (!card) card = String(winGet('__SPR_CARD_VER') || winGet('__SPR_CARD_VER__') || winGet('__TH_WB_EXPECT_VER__') || '');
    if (!wb) {
      var wbWant = String(winGet('__TH_WB_EXPECT_VER__') || '');
      wb = wbWant || '—';
    }
    if (!run) {
      var fx = Number(winGet('__SPR_HOT_FIXNO__') || 0) || Number(winGet('__SPR_LOCAL_FIXNO__') || 0) || 0;
      var ver = String(winGet('__SPR_HOT_VER__') || '');
      run = ver ? (ver + (fx ? '（第 ' + fx + ' 次更新）' : '')) : String(winGet('__SPR_CARD_LABEL__') || '');
    }
    if (LIVE.text) live = LIVE.text;
    else if (!live) live = String(winGet('__SPR_HOT_LABEL__') || '');
    var h = '<div class="hb-title">版本与变量</div>';
    /* ★ 2026-12-07：版本类型标识 —— 热更卡由加载器拉脚本（__TH_LOADER_PRESENT__），
       内嵌本地卡没有加载器 = 本地版（非热更），和 stable 区分开。 */
    var _isHot = false;
    try { _isHot = !!(window.__TH_LOADER_PRESENT__ || (window.top && window.top.__TH_LOADER_PRESENT__)); } catch (eHT) {}
    h += '<div class="hb-row"><b>版本类型</b><span style="' + (_isHot ? 'color:#8fb7e8' : 'color:#ffd98a') + ' !important;font-weight:900;">' + (_isHot ? '热更版（stable）' : '本地版（非热更）') + '</span></div>';
    h += '<div class="hb-row"><b>卡版本</b><span>' + esc(card || '—') + '</span></div>';
    h += '<div class="hb-row"><b>世界书</b><span>' + esc(wb || '—') + '</span></div>';
    h += '<div class="hb-row"><b>运行中</b><span>' + esc(run || '—') + '</span></div>';
    h += '<div class="hb-row"><b>线上版本</b><span>' + esc(live || '（读取中…）') + '</span></div>';
    return h;
  }

  function pageFunc() {
    var items = [
      ['🩺 变量自愈', 'heal'],
      ['🕘 历史楼层', 'floors'],
      ['🔧 修改器', 'cheat'],
      ['📜 回忆', 'recall'],
      ['🚫 插图屏蔽', 'illblk'],
      ['🎨 正文美化', 'skin'],
      ['💬 气泡头像美化', 'bubble'],
      ['📄 白纸美化', 'skinwhite'],
      ['🎲 后台推演', 'deduce'],
      ['🖼 立绘图鉴', 'stands'],
      ['🖼 插图管理器', 'illumgr']
    ];
    var h = '<div class="hb-title">功能</div><div class="hb-grid">';
    for (var i = 0; i < items.length; i++) {
      var act = items[i][1], cls = 'hb-cell', st = '';
      /* 美化开关显示「开/关」状态；其余是「打开面板」 */
      if (act === 'skin') { var off = false; try { off = localStorage.getItem('haru_no_skin') === '1'; } catch (e) {} cls += off ? ' is-off' : ' is-on'; st = off ? '关' : '开'; }
      else if (act === 'bubble') { var off2 = false; try { off2 = localStorage.getItem('haru_no_bubble') === '1'; } catch (e) {} cls += off2 ? ' is-off' : ' is-on'; st = off2 ? '关' : '开'; }
      else if (act === 'skinwhite') { var wv = 'white'; try { wv = localStorage.getItem('haru_skin_variant') || 'white'; } catch (eW) {} cls += (wv === 'white' ? ' is-on' : ' is-off'); st = (wv === 'white' ? '白纸' : '暗金'); }
      else if (act === 'illblk') { var bi = false; try { bi = localStorage.getItem('SPR_ILLUST_BLOCK') === '1'; } catch (e) {} cls += bi ? ' is-off' : ' is-on'; st = bi ? '屏蔽' : '显示'; }
      h += '<button type="button" class="' + cls + '" data-hb-act="' + act + '">' + items[i][0] + (st ? '<i class="hb-cell-st">' + st + '</i>' : '') + '</button>';
    }
    h += '</div>';
    var _as = getScale('th_ava_scale'), _is = getScale('th_illu_scale'), _ss = getScale('th_stand_scale');
    h += '<div class="hb-title" style="margin-top:10px;">显示比例（三项独立缩放）</div><div class="hb-grid">';
    h += '<button type="button" class="hb-cell" data-hb-act="ava-">正文头像 －</button>';
    h += '<button type="button" class="hb-cell" data-hb-act="ava+">正文头像 ＋</button>';
    h += '<button type="button" class="hb-cell" data-hb-act="illu-">正文插图 －</button>';
    h += '<button type="button" class="hb-cell" data-hb-act="illu+">正文插图 ＋</button>';
    h += '<button type="button" class="hb-cell" data-hb-act="stand-">正文立绘 －</button>';
    h += '<button type="button" class="hb-cell" data-hb-act="stand+">正文立绘 ＋</button>';
    h += '</div><div class="hb-empty">正文头像 ' + Math.round(_as * 100) + '% · 正文插图 ' + Math.round(_is * 100) + '% · 正文立绘 ' + Math.round(_ss * 100) + '%</div>';
    return h;
  }

  function latestDeduceText() {
    try {
      var st = (TOP && TOP.SillyTavern) || (window && window.SillyTavern);
      var ctx = st && st.getContext ? st.getContext() : null;
      var chat = ctx && ctx.chat;
      if (chat && chat.length) {
        for (var i = chat.length - 1; i >= 0; i--) {
          var m = chat[i];
          if (!m || m.is_user || m.is_system || m.role === 'user') continue;
          var txt = String(m.mes || m.message || '');
          var mm = txt.match(/<\s*后台推演[^>]*>([\s\S]*?)<\s*\/\s*后台推演\s*>/i);
          if (mm && mm[1] && mm[1].trim()) return mm[1].trim();
          break;
        }
      }
    } catch (e0) {}
    try {
      var api = pickFn('ThDeduce');
      if (api) {
        var last = '';
        try { last = api.last ? String(api.last() || '') : ''; } catch (e1) {}
        if (!last && api.latest) { try { var r = api.latest(); last = r && r.text ? String(r.text) : ''; } catch (e2) {} }
        last = String(last || '').replace(/<\s*\/?\s*后台推演[^>]*>/gi, '').trim();
        if (last) return last;
      }
    } catch (e3) {}
    try {
      var rec = pickFn('__thGalExternalDeduction');
      if (rec && rec.text) return String(rec.text).replace(/<\s*\/?\s*后台推演[^>]*>/gi, '').trim();
    } catch (e4) {}
    return '';
  }
  function isSummerWork() {
    try { var wm = pickFn('sprWorkModeNow'); return typeof wm === 'function' && wm() === 'summer'; } catch (e) { return false; }
  }
  function pageDeduce(sd) {
    if (isSummerWork()) return '<div class="hb-title">后台推演</div><div class="hb-empty">后台推演在《夏日狂想曲》中不生效。</div>';
    /* ★ 2026-12-04：推演分页是原生容器，外置推演脚本的 #th-deduce-panel 直接嵌进来。 */
    return '<div class="hb-deduce-page" id="page-deduce"></div>';
  }
  function deduceHolder() {
    var d = doc();
    var h = d.getElementById('th-deduce-holder');
    if (!h) {
      h = d.createElement('div');
      h.id = 'th-deduce-holder';
      h.style.display = 'none';
      (d.body || d.documentElement).appendChild(h);
    }
    return h;
  }
  function mountDeducePanel(host) {
    if (isSummerWork()) {
      try { var _dpS = doc().getElementById('th-deduce-panel'); if (_dpS) deduceHolder().appendChild(_dpS); } catch (eDpS) {}
      return;
    }
    var page = host && host.querySelector('#page-deduce');
    if (!page) return;
    var d = doc();
    var api = pickFn('ThDeduce');
    if (!api || typeof api.openPanel !== 'function') {
      var txt = latestDeduceText();
      page.innerHTML = '<div class="hb-empty">' + (txt ? esc(txt).replace(/\n/g, '<br>') : '后台推演模块未就绪') + '</div>';
      return;
    }
    var panel = d.getElementById('th-deduce-panel');
    if (panel && panel.parentNode !== page) { try { page.appendChild(panel); } catch (e0) {} }
    if (!panel) {
      try { api.openPanel(); } catch (e1) {}
      panel = d.getElementById('th-deduce-panel');
      if (panel && panel.parentNode !== page) { try { page.appendChild(panel); } catch (e2) {} }
    }
    if (!panel) { page.innerHTML = '<div class="hb-empty">推演面板未就绪</div>'; return; }
    if (panel.hidden) { try { api.openPanel(); } catch (e3) {} }
    else if (!panel.childNodes.length) { try { api.closePanel(); api.openPanel(); } catch (e4) {} }
  }
  function renderTab(sd) {
    try {
      switch (state.tab) {
        case 0: return pageMain(sd);
        case 1: return pageChars(sd);
        case 2: return pagePlace(sd);
        case 3: return pageDeduce(sd);
        case 4: return pageVersion();
        case 5: return pageFunc();
        default: return pageMain(sd);
      }
    } catch (e) { return '<div class="hb-empty">渲染出错：' + esc(e && e.message) + '</div>'; }
  }

  function lastAiMes() {
    try {
      var d = doc();
      var list = d.querySelectorAll('#chat .mes');
      for (var i = list.length - 1; i >= 0; i--) {
        var el = list[i];
        if (el.classList && el.classList.contains('is_user')) continue;
        if (el.getAttribute && el.getAttribute('is_user') === 'true') continue;
        return el;
      }
    } catch (e) {}
    return null;
  }

  function ensureHost() {
    var d = doc();
    var mes = lastAiMes();
    if (!mes) return null;
    /* ★ 2026-11-25（作者：正文美化把状态栏套进去了 / 别把状态栏弄窄）：
       以前挂在 .mes_text 里 ⇒ 纸的 padding(18px 22px) 把它挤窄，还整块被纸边框包住。
       现在挂到 .mes_text 的**兄弟位置**（.mes_block 末尾）：正文照旧是暗金纸，
       状态栏在纸外、占满整条消息宽度。
       ⚠ 已就位就绝不重排 —— 每 1.5 秒 tick 都把节点搬一次，聊天就会闪/回弹。 */
    var textEl = mes.querySelector('.mes_text') || null;
    var box = (textEl && textEl.parentNode) ? textEl.parentNode : mes;
    var host = d.getElementById(HOST_ID);
    if (!host) {
      host = d.createElement('div');
      host.id = HOST_ID;
      host.setAttribute(MARK, '1');
      if (textEl && textEl.parentNode === box) box.insertBefore(host, textEl.nextSibling);
      else box.appendChild(host);
      bindEvents(host);
    } else if (host.parentNode !== box) {
      /* 换楼/重建：搬一次就够，之后位置判定为「已就位」直接跳过 */
      try {
        if (textEl && textEl.parentNode === box) box.insertBefore(host, textEl.nextSibling);
        else box.appendChild(host);
      } catch (eM) {}
    } else if (textEl && textEl.nextElementSibling !== host) {
      /* 正文后面插进了别的东西（开局面板等）→ 只在真的不在原位时挪一次 */
      try { box.insertBefore(host, textEl.nextSibling); } catch (eOrd) {}
    }
    try {
      var all = d.querySelectorAll('#' + HOST_ID);
      for (var i = 0; i < all.length; i++) if (all[i] !== host) all[i].remove();
    } catch (eR) {}
    return host;
  }

  function bindEvents(host) {
    try {
      host.addEventListener('click', function (ev) {
        var t = ev.target;
        if (!t || !t.getAttribute) return;
        var tab = t.closest ? t.closest('.hb-tab') : null;
        if (tab) {
          var idx = Number(tab.getAttribute('data-hb-tab'));
          if (isFinite(idx) && idx !== state.tab) {
            state.tab = idx;
            state.lastSig = '';
            render(true);
          }
          return;
        }
        var act = t.closest ? t.closest('[data-hb-act]') : null;
        if (act) {
          state.busyUntil = Date.now() + 700;
          runAct(act.getAttribute('data-hb-act'));
        }
      }, true);
    } catch (e) {}
  }

  function toast(msg) {
    try { if (typeof TOP.popToast === 'function') { TOP.popToast(msg); return; } } catch (e0) {}
    try { if (typeof TOP.showToast === 'function') { TOP.showToast(msg, 2400); return; } } catch (e1) {}
    try { console.log('[状态栏] ' + msg); } catch (e2) {}
  }

  function scaleLS() { try { return (TOP && TOP.localStorage) || localStorage; } catch (e) { return localStorage; } }
  function getScale(k) { try { var v = parseFloat(scaleLS().getItem(k)); return (isFinite(v) && v > 0) ? v : 1; } catch (e) { return 1; } }
  function applyScale() {
    var a = getScale('th_ava_scale'), i = getScale('th_illu_scale'), s = getScale('th_stand_scale');
    try { var d = doc(); if (d && d.body) { d.body.style.setProperty('--th-ava-scale', String(a)); d.body.style.setProperty('--th-illu-scale', String(i)); d.body.style.setProperty('--th-stand-scale', String(s)); } } catch (e0) {}
    try { if (TOP && TOP.document && TOP.document.body) { TOP.document.body.style.setProperty('--th-ava-scale', String(a)); TOP.document.body.style.setProperty('--th-illu-scale', String(i)); TOP.document.body.style.setProperty('--th-stand-scale', String(s)); } } catch (e1) {}
  }
  function bumpScale(k, d) {
    var v = getScale(k) + d;
    v = Math.max(0.6, Math.min(1.8, Math.round(v * 10) / 10));
    try { scaleLS().setItem(k, String(v)); } catch (e) {}
    try { localStorage.setItem(k, String(v)); } catch (eL) {}
    applyScale();
    try { render(true); } catch (e2) {}
  }
  var STAND_TIMERS = [];
  function standLabel(b) {
    var s = String(b || '');
    if (['便服','泳装','制服','裸体','半脱','背面','背面半脱','背面裸体'].indexOf(s) >= 0) return s;
    if (s === '睡觉') return '睡觉（睡衣）';
    if (s.indexOf('OUT_') === 0) return s.slice(4);
    if (s === 'SLEEP') return '睡觉（睡衣）';
    if (/Kos/i.test(s)) { if (/StandingF/.test(s)) return '制服·背面'; if (/StandingH/.test(s)) return '制服·半脱'; if (/StandingP/.test(s)) return '制服·全脱'; }
    if (/Clock/i.test(s)) return '待机';
    if (/Back/i.test(s)) return '背面';
    if (/ecchi/i.test(s)) { if (/naked/i.test(s)) return '裸体'; if (/Ejaculation/i.test(s)) return '亲密·射精'; return '亲密'; }
    if (/StandingF/.test(s)) return '正面';
    if (/StandingH/.test(s)) return '半脱';
    if (/StandingP/.test(s)) return '全脱';
    return s.replace(/^.*_/, '');
  }
  function stopStandTimers() {
    for (var i = 0; i < STAND_TIMERS.length; i++) { try { clearInterval(STAND_TIMERS[i]); } catch (e) {} }
    STAND_TIMERS = [];
  }
  function closeStandings() {
    stopStandTimers();
    try { var rd = (TOP && TOP.document && TOP.document.body) ? TOP.document : doc(); var m = rd.getElementById('kxq-standings-mask'); if (m) m.remove(); } catch (e) {}
  }
  function openIlluManagerSpring() {
    /* ★ 2026-12-09：春日的插图管理器 —— 数据=春 10 自带静态池（__thIlluRender.pools），
       角色/动作全按春日；不再吃文字版会话残留的夏日 __KXQ_POOLS。 */
    var d = doc();
    var rd = (TOP && TOP.document && TOP.document.body) ? TOP.document : d;
    var old = rd.getElementById('kxq-illumgr-mask'); if (old) old.remove();
    /* ★ 2026-12-09：数据源用专用名 __SPR_ILLU_POOLS（春 10 独占导出），
       不再读 __thIlluRender —— 那个名字夏日 10 也写，模式切换后会残留夏日池。 */
    var pools = pickFn('__SPR_ILLU_POOLS') || {};
    if (!pools || !Object.keys(pools).length) {
      try {
        var _r2 = pickFn('__thIlluRender') || {};
        if (_r2.pools && _r2.pools['春日久美子']) pools = _r2.pools;
      } catch (eR2) {}
    }
    var ORDER = ['白坂结奈','藤宫紫苑','西村百花','山上椿芽','春日久美子','春日葵','神代凛音','朝仓茜野','水野千晴','神谷奈绪','桃崎千鹤','吉川美穗','春日静奈','香本千玲','月读澪','斋宫若叶','御神木之灵','白蔵主'];
    var have = [];
    for (var _oi = 0; _oi < ORDER.length; _oi++) {
      var _w0 = ORDER[_oi], _pre = _w0 + '|', _c0 = 0;
      for (var _kk in pools) { if (_kk.indexOf(_pre) === 0 && pools[_kk] && pools[_kk].length) _c0++; }
      if (_c0 > 0) have.push(_w0);
    }
    var mask = d.createElement('div');
    mask.id = 'kxq-illumgr-mask';
    mask.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:rgba(4,3,2,.82);display:flex;align-items:center;justify-content:center;padding:12px;';
    mask.innerHTML = '<div class="kxq-st-panel"><div class="kxq-st-head"><b>插图管理器 · 春日</b><button type="button" class="kxq-st-x">✕</button></div><div class="kxq-st-tabs"></div><div class="kxq-im-body"></div></div>';
    (rd.documentElement || rd.body).appendChild(mask);
    var _imcss2 = d.createElement('style');
    _imcss2.textContent = '#kxq-illumgr-mask .kxq-st-panel{width:min(980px,96vw);max-height:90vh;overflow:auto;background:#15110c;border:2px solid #c8a45c;box-shadow:6px 6px 0 #000;padding:10px;font-family:"KXQPix","Microsoft YaHei",sans-serif;}' + '#kxq-illumgr-mask .kxq-st-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;}' + '#kxq-illumgr-mask .kxq-st-head b{font-size:16px;color:#e8cd96;letter-spacing:2px;}' + '#kxq-illumgr-mask .kxq-st-x{width:30px;height:30px;border:2px solid #c8a45c;background:#2a2116;color:#f0e6d2;cursor:pointer;font-size:14px;}' + '#kxq-illumgr-mask .kxq-st-tabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;}' + '#kxq-illumgr-mask .kxq-st-tab{padding:4px 10px;border:2px solid #4a3a22;background:#1a1510;color:#c9b892;cursor:pointer;font-size:12px;}' + '#kxq-illumgr-mask .kxq-st-tab.on{background:#c8a45c;color:#1a1510;border-color:#f0d79a;}' + '#kxq-illumgr-mask .kxq-st-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;}' + '#kxq-illumgr-mask .kxq-st-tile{background:#1f1912;border:2px solid #4a3a22;padding:4px;text-align:center;}' + '#kxq-illumgr-mask .kxq-st-spr{height:190px;display:flex;align-items:flex-end;justify-content:center;overflow:hidden;}' + '#kxq-illumgr-mask .kxq-st-spr.kxq-spring{height:auto !important;max-height:190px;overflow:visible !important;align-items:flex-start;}' + '#kxq-illumgr-mask .kxq-st-spr.kxq-spring img{max-height:185px;max-width:100%;width:auto;display:block;margin:0 auto;}' + '#kxq-illumgr-mask .kxq-st-lab{font-size:11px;color:#c9b892;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' + '#kxq-illumgr-mask .kxq-im-body{display:block;}' + '#kxq-illumgr-mask .kxq-im-body .hb-title{margin:10px 0 6px;}';
    mask.appendChild(_imcss2);
    mask.addEventListener('click', function (e) { if (e.target === mask) mask.remove(); });
    mask.querySelector('.kxq-st-x').onclick = function () { mask.remove(); };
    var tabs = mask.querySelector('.kxq-st-tabs');
    var body = mask.querySelector('.kxq-im-body');
    function paintSpring(w) {
      var ts = tabs.querySelectorAll('.kxq-st-tab');
      for (var i = 0; i < ts.length; i++) ts[i].className = 'kxq-st-tab' + (ts[i].getAttribute('data-st') === w ? ' on' : '');
      body.innerHTML = '';
      var pre = w + '|', acts = [];
      for (var kk in pools) {
        if (kk.indexOf(pre) !== 0) continue;
        if (!pools[kk] || !pools[kk].length) continue;
        acts.push({ act: kk.slice(pre.length), urls: pools[kk] });
      }
      if (!acts.length) { body.innerHTML = '<div class="hb-empty">这个人还没有插图</div>'; return; }
      var g = d.createElement('div'); g.className = 'kxq-st-grid'; body.appendChild(g);
      for (var ai = 0; ai < acts.length; ai++) {
        (function (it) {
          var tile = d.createElement('div'); tile.className = 'kxq-st-tile';
          var spr = d.createElement('div'); spr.className = 'kxq-st-spr kxq-spring';
          var img = d.createElement('img'); img.src = it.urls[0]; img.alt = it.act; img.loading = 'lazy';
          spr.appendChild(img);
          var lab = d.createElement('div'); lab.className = 'kxq-st-lab'; lab.textContent = it.act + (it.urls.length > 1 ? '（' + it.urls.length + '）' : '');
          tile.appendChild(spr); tile.appendChild(lab); g.appendChild(tile);
          if (it.urls.length > 1) {
            tile.style.cursor = 'pointer';
            tile.title = '点击换一张';
            tile.addEventListener('click', function () {
              tile.__si = ((tile.__si || 0) + 1) % it.urls.length;
              img.src = it.urls[tile.__si];
            });
          }
        })(acts[ai]);
      }
    }
    for (var hi = 0; hi < have.length; hi++) {
      (function (w) {
        var b = d.createElement('button'); b.type = 'button'; b.className = 'kxq-st-tab'; b.setAttribute('data-st', w); b.textContent = w;
        b.onclick = function () { try { paintSpring(w); } catch (eP) {} };
        tabs.appendChild(b);
      })(have[hi]);
    }
    if (have.length) { try { paintSpring(have[0]); } catch (eP2) {} }
    else body.innerHTML = '<div class="hb-empty">还没有春日插图数据</div>';
  }

function openIlluManager() {
    var _wmi = '';
    try { var _wmq = pickFn('sprWorkModeNow'); if (typeof _wmq === 'function') _wmi = String(_wmq() || ''); } catch (eWMQ) {}
    if (_wmi === 'spring') { openIlluManagerSpring(); return; }
    var d = doc();
    var rd = (TOP && TOP.document && TOP.document.body) ? TOP.document : d;
    var old = rd.getElementById('kxq-illumgr-mask'); if (old) old.remove();
    var pools = pickFn('__KXQ_POOLS') || {};
    var sheets = pickFn('__KXQ_SHEETS') || {};
    var actors = pickFn('__KXQ_ACTOR_URLS') || {};
    var fars = pickFn('__KXQ_FAR') || {};
    var ORDER = ['结衣','莉音','美雪','镜','灯里','凉花','雫','美月'];
    var mask = d.createElement('div');
    mask.id = 'kxq-illumgr-mask';
    mask.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:rgba(4,3,2,.82);display:flex;align-items:center;justify-content:center;padding:12px;';
    mask.innerHTML = '<div class="kxq-st-panel"><div class="kxq-st-head"><b>插图管理器</b><button type="button" class="kxq-st-x">✕</button></div><div class="kxq-st-tabs"></div><div class="kxq-im-body"></div></div>';
        (rd.documentElement || rd.body).appendChild(mask);
    var _imcss = d.createElement('style');
    _imcss.textContent = '#kxq-illumgr-mask .kxq-st-panel{width:min(980px,96vw);max-height:90vh;overflow:auto;background:#15110c;border:2px solid #c8a45c;box-shadow:6px 6px 0 #000;padding:10px;font-family:"KXQPix","Microsoft YaHei",sans-serif;}' + '#kxq-illumgr-mask .kxq-st-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;}' + '#kxq-illumgr-mask .kxq-st-head b{font-size:16px;color:#e8cd96;letter-spacing:2px;}' + '#kxq-illumgr-mask .kxq-st-x{width:30px;height:30px;border:2px solid #c8a45c;background:#2a2116;color:#f0e6d2;cursor:pointer;font-size:14px;}' + '#kxq-illumgr-mask .kxq-st-tabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;}' + '#kxq-illumgr-mask .kxq-st-tab{padding:4px 10px;border:2px solid #4a3a22;background:#1a1510;color:#c9b892;cursor:pointer;font-size:12px;}' + '#kxq-illumgr-mask .kxq-st-tab.on{background:#c8a45c;color:#1a1510;border-color:#f0d79a;}' + '#kxq-illumgr-mask .kxq-st-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;}' + '#kxq-illumgr-mask .kxq-st-tile{background:#1f1912;border:2px solid #4a3a22;padding:4px;text-align:center;}' + '#kxq-illumgr-mask .kxq-st-spr{height:190px;display:flex;align-items:flex-end;justify-content:center;overflow:hidden;}' + '#kxq-illumgr-mask .kxq-st-lab{font-size:11px;color:#c9b892;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' + '#kxq-illumgr-mask .kxq-im-body{display:block;}' + '#kxq-illumgr-mask .kxq-im-body .hb-title{margin:10px 0 6px;}';
    mask.appendChild(_imcss);
    mask.addEventListener('click', function (e) { if (e.target === mask) mask.remove(); });
    mask.querySelector('.kxq-st-x').onclick = function () { mask.remove(); };
    var head = mask.querySelector('.kxq-st-head b');
    var tabs = mask.querySelector('.kxq-st-tabs');
    var body = mask.querySelector('.kxq-im-body');

    function actionKeys(who) {
      var near = [], far = [], seenN = {}, seenF = {};
      function addNear(name, url) {
        if (seenN[url]) { if (seenN[url].names.indexOf(name) < 0) seenN[url].names.push(name); return; }
        var item = { act: name, names: [name], url: url, far: false, meta: null };
        seenN[url] = item; near.push(item);
      }
      function addFar(name, meta) {
        var url = meta.url;
        if (seenF[url]) {
          if (seenF[url].names.indexOf(name) < 0) seenF[url].names.push(name);
          if ((meta.frames || 0) > (seenF[url].meta.frames || 0)) { seenF[url].url = meta.url; seenF[url].meta = meta; }
          return;
        }
        var item = { act: name, names: [name], url: url, far: true, meta: meta };
        seenF[url] = item; far.push(item);
      }
      for (var k in pools) {
        if (k.indexOf(who + '|') !== 0) continue;
        var act = k.slice(who.length + 1);
        if (/-前夕$|-插入$|-射精$/.test(act)) continue;
        if (!pools[k] || !pools[k].length) continue;
        addNear(act, pools[k][0]);
      }
      for (var fk in fars) {
        if (fk.indexOf(who + '|') !== 0) continue;
        var fa = fk.slice(who.length + 1);
        if (!fars[fk] || !fars[fk].url) continue;
        addFar(fa, fars[fk]);
      }
      var _byBase = {};
      for (var _fi = 0; _fi < far.length; _fi++) {
        var _fb = (function (n) { var m = n.match(/^(.*?)(?:[-_]?\d+)$/); return (m && m[1]) ? m[1] : n; })(far[_fi].act);
        (_byBase[_fb] = _byBase[_fb] || []).push(far[_fi]);
      }
      var _drop = {};
      for (var _bk in _byBase) {
        var _ba = _byBase[_bk], _long = null;
        for (var _bj = 0; _bj < _ba.length; _bj++) { if ((_ba[_bj].meta.frames || 0) > 1) { _long = _ba[_bj]; break; } }
        if (!_long) continue;
        for (var _bj2 = 0; _bj2 < _ba.length; _bj2++) {
          if (_ba[_bj2] !== _long && (_ba[_bj2].meta.frames || 0) <= 1) {
            for (var _nk = 0; _nk < _ba[_bj2].names.length; _nk++) { if (_long.names.indexOf(_ba[_bj2].names[_nk]) < 0) _long.names.push(_ba[_bj2].names[_nk]); }
            _drop[_ba[_bj2].url] = 1;
          }
        }
      }
      far = far.filter(function (x) { return !_drop[x.url]; });
      var PREF = ['做爱','做爱1','做爱2','做爱3','做爱4','做爱5','口交','口交2','乳交','乳交2','授乳','吸奶','扣b','抠逼','自慰','自慰2','后入','后入特写','正常位','群P','群P2','特殊','做爱前夕'];
      function sortArr(arr) {
        arr.sort(function (a, b) {
          var ia = PREF.indexOf(a.act), ib = PREF.indexOf(b.act);
          if (ia < 0) ia = 99; if (ib < 0) ib = 99;
          return ia - ib || (a.act < b.act ? -1 : a.act > b.act ? 1 : 0);
        });
      }
      sortArr(near); sortArr(far);
      return { near: near, far: far };
    }

    function tileFor(it) {
      var tile = d.createElement('div'); tile.className = 'kxq-st-tile';
      var spr = d.createElement('div'); spr.className = 'kxq-st-spr';
      var meta = it.far ? it.meta : sheets[it.url];
      var frames = 1;
      if (meta) {
        var fw = Number(meta.fw) || 100, fh = Number(meta.fh) || 100;
        var cols = Math.max(1, Number(meta.cols) || 1), rows = Math.max(1, Number(meta.rows) || 1);
        frames = Math.max(1, Number(meta.frames) || cols * rows);
        var sc = Math.min(140 / fw, 185 / fh);
        var box = d.createElement('div');
        box.style.width = Math.round(fw * sc) + 'px';
        box.style.height = Math.round(fh * sc) + 'px';
        box.style.backgroundImage = 'url("' + it.url + '")';
        box.style.backgroundRepeat = 'no-repeat';
        box.style.backgroundSize = (100 * cols) + '% ' + (100 * rows) + '%';
        var fi = Math.min(frames - 1, Math.max(0, Math.floor(frames * 0.45)));
        var cx = fi % cols, cy = Math.floor(fi / cols);
        box.style.backgroundPosition = (cols > 1 ? (cx * 100 / (cols - 1)) + '%' : '0') + ' ' + (rows > 1 ? (cy * 100 / (rows - 1)) + '%' : '0');
        box.style.imageRendering = it.far ? 'pixelated' : 'auto';
        spr.appendChild(box);
      } else {
        var im = d.createElement('img');
        im.src = it.url;
        im.alt = it.act;
        im.style.maxWidth = '100%'; im.style.maxHeight = '185px'; im.style.objectFit = 'contain'; im.style.display = 'block';
        spr.appendChild(im);
      }
      var lab = d.createElement('div'); lab.className = 'kxq-st-lab';
      lab.textContent = (it.names ? it.names.join(' / ') : it.act) + (it.far ? ' · 远景' : '') + ' · ' + frames + 'f';
      tile.appendChild(spr); tile.appendChild(lab);
      return tile;
    }

    function paintChars() {
      head.textContent = '插图管理器 · 全部角色';
      tabs.innerHTML = '';
      body.innerHTML = '<div class="kxq-st-grid"></div>';
      var grid = body.querySelector('.kxq-st-grid');
      for (var i = 0; i < ORDER.length; i++) {
        (function (who) {
          var data = actionKeys(who);
          var count = data.near.length + data.far.length;
          var tile = d.createElement('div'); tile.className = 'kxq-st-tile'; tile.style.cursor = 'pointer';
          var spr = d.createElement('div'); spr.className = 'kxq-st-spr';
          var img = d.createElement('img');
          img.src = actors[who] || '';
          img.alt = who;
          img.style.maxWidth = '100%';
          img.style.maxHeight = '185px';
          img.style.objectFit = 'contain';
          img.style.display = 'block';
          spr.appendChild(img);
          var lab = d.createElement('div'); lab.className = 'kxq-st-lab';
          lab.textContent = who + ' · ' + count + ' 个动作';
          tile.appendChild(spr); tile.appendChild(lab);
          tile.onclick = function () { paintActs(who); };
          grid.appendChild(tile);
        })(ORDER[i]);
      }
    }

    function paintActs(who) {
      var data = actionKeys(who);
      head.textContent = who + ' · 近景 ' + data.near.length + ' · 远景 ' + data.far.length;
      tabs.innerHTML = '<button type="button" class="kxq-st-tab" data-back="1">← 返回角色</button>';
      tabs.querySelector('[data-back]').onclick = paintChars;
      body.innerHTML = '';
      if (!data.near.length && !data.far.length) {
        body.innerHTML = '<div class="hb-empty">这个人没有插图</div>';
        return;
      }
      function section(title, arr) {
        if (!arr.length) return;
        var h = d.createElement('div'); h.className = 'hb-title'; h.textContent = title; body.appendChild(h);
        var g = d.createElement('div'); g.className = 'kxq-st-grid'; body.appendChild(g);
        for (var i = 0; i < arr.length; i++) g.appendChild(tileFor(arr[i]));
      }
      section('近景（' + data.near.length + '）', data.near);
      section('远景（' + data.far.length + '）', data.far);
    }

    paintChars();
  }

  function openStandings(who) {
    var d = doc();
    var rd = (TOP && TOP.document && TOP.document.body) ? TOP.document : d;
    var old = rd.getElementById('kxq-standings-mask'); if (old) old.remove();
    stopStandTimers();
    var isSpring = false;
    try { var _wm = pickFn('sprWorkModeNow'); if (typeof _wm === 'function') isSpring = (_wm() === 'spring'); } catch (eS0) {}
    var data = (isSpring ? (pickFn('__SPR_GALLERY_URLS') || {}) : (pickFn('__KXQ_GALLERY_URLS') || {}));
    var names = Object.keys(data);
    var ORDER = isSpring
      ? ['白坂结奈','藤宫紫苑','西村百花','山上椿芽','春日久美子','春日葵','神代凛音','朝仓茜野','水野千晴','神谷奈绪','桃崎千鹤','吉川美穗','春日静奈','香本千玲','月读澪','斋宫若叶']
      : ['结衣','莉音','美雪','镜','灯里','凉花','雫','美月'];
    names.sort(function (a, b) { var ia = ORDER.indexOf(a), ib = ORDER.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
    if (!names.length) { toast(isSpring ? '春日立绘数据未就绪' : '立绘数据未就绪'); return; }
    var cur = (who && data[who]) ? who : names[0];
    var mask = d.createElement('div'); mask.id = 'kxq-standings-mask';
    mask.innerHTML = '<div class="kxq-st-panel"><div class="kxq-st-head"><b>立绘图鉴</b><button type="button" class="kxq-st-x">✕</button></div><div class="kxq-st-tabs"></div><div class="kxq-st-grid"></div></div>';
        (rd.documentElement || rd.body).appendChild(mask);
    mask.addEventListener('click', function (e) { if (e.target === mask) closeStandings(); });
    try {
      var _stcss = d.createElement('style');
      _stcss.id = 'kxq-standings-spring-css';
      _stcss.textContent = '#kxq-standings-mask .kxq-st-spr.kxq-spring{height:auto !important;max-height:190px;overflow:visible !important;align-items:flex-start;}'
        + '#kxq-standings-mask .kxq-st-spr.kxq-spring img{max-height:185px;max-width:100%;width:auto;display:block;margin:0 auto;}';
      (rd.head || rd.documentElement).appendChild(_stcss);
    } catch (eStcss) {}
    mask.querySelector('.kxq-st-x').onclick = closeStandings;
    var tabs = mask.querySelector('.kxq-st-tabs');
    var grid = mask.querySelector('.kxq-st-grid');
    function paint(w) {
      stopStandTimers();
      cur = w;
      var ts = tabs.querySelectorAll('.kxq-st-tab');
      for (var i = 0; i < ts.length; i++) ts[i].className = 'kxq-st-tab' + (ts[i].getAttribute('data-st') === w ? ' on' : '');
      grid.innerHTML = '';
      var list = [];
      var _ord = ['便服','泳装','制服','裸体','半脱','睡觉'];
      for (var _oi = 0; _oi < _ord.length; _oi++) {
        var _ok = _ord[_oi];
        if (data[w] && data[w][_ok]) { var _slp = (_ok === '睡觉'); list.push({ url: data[w][_ok], frames: 1, cols: 1, rows: 1, fw: _slp ? 554 : 232, fh: _slp ? 400 : 460, name: _ok, contain: isSpring }); }
      }
      for (var j = 0; j < list.length; j++) {
        (function (it) {
          var tile = d.createElement('div'); tile.className = 'kxq-st-tile';
          var spr = d.createElement('div'); spr.className = 'kxq-st-spr';
          var fw = Number(it.fw) || 100, fh = Number(it.fh) || 100;
          var cols = Math.max(1, Number(it.cols) || 1), rows = Math.max(1, Number(it.rows) || 1);
          var frames = Math.max(1, Number(it.frames) || cols * rows);
          var sc = Math.min(140 / fw, 185 / fh);
          /* ★ 2026-12-09（作者：立绘看不到头/只显示一段/下面空）：春日立绘是完整一张图，
             之前塞进固定 190/150px 高、overflow:hidden 的背景盒里，手机端头被裁。
             改成 <img> 自适应：上限内按原比例完整显示，不裁头、不留空。 */
          if (it.contain) {
            spr.className = 'kxq-st-spr kxq-spring';
            var _sim = d.createElement('img');
            _sim.src = it.url; _sim.alt = standLabel(it.name);
            _sim.loading = 'lazy';
            spr.appendChild(_sim);
          } else {
          var box = d.createElement('div');
          box.style.width = Math.round(fw * sc) + 'px';
          box.style.height = Math.round(fh * sc) + 'px';
          box.style.backgroundImage = 'url("' + it.url + '")';
          box.style.backgroundRepeat = 'no-repeat';
          box.style.backgroundSize = Math.round(fw * cols * sc) + 'px ' + Math.round(fh * rows * sc) + 'px';
          if (it.contain) {
            box.style.backgroundSize = 'contain';
            box.style.backgroundPosition = 'center';
          }
          box.style.imageRendering = 'pixelated';
          spr.appendChild(box);
          }
          var lab = d.createElement('div'); lab.className = 'kxq-st-lab'; lab.textContent = standLabel(it.name);
          tile.appendChild(spr); tile.appendChild(lab); grid.appendChild(tile);
          var fi = 0;
          var tm = it.contain ? null : setInterval(function () {
            try { if (!d.body.contains(box)) { clearInterval(tm); return; } } catch (e) { clearInterval(tm); return; }
            fi = (fi + 1) % frames;
            var cx = fi % cols, cy = Math.floor(fi / cols);
            box.style.backgroundPosition = (-cx * fw * sc) + 'px ' + (-cy * fh * sc) + 'px';
          }, 180);
          if (tm) STAND_TIMERS.push(tm);
        })(list[j]);
      }
    }
    for (var n = 0; n < names.length; n++) {
      var b = d.createElement('button'); b.type = 'button'; b.className = 'kxq-st-tab'; b.setAttribute('data-st', names[n]); b.textContent = names[n];
      b.onclick = (function (nm) { return function () { paint(nm); }; })(names[n]);
      tabs.appendChild(b);
    }
    paint(cur);
  }
  function setContentMode(mode) {
    try {
      var M = pickMvu();
      if (!M) { toast('MVU 未就绪'); return; }
      var ts = [{ type: 'chat' }, { type: 'message', message_id: 'latest' }];
      for (var i = 0; i < ts.length; i++) {
        var root = null;
        try { root = M.getMvuData(ts[i]); } catch (e0) {}
        if (!root || typeof root !== 'object') root = { stat_data: {} };
        var base = root.stat_data || root.sata_data;
        if (!base || typeof base !== 'object') { base = {}; root.stat_data = base; }
        if (!base.全局 || typeof base.全局 !== 'object') base.全局 = {};
        base.全局.作品模式 = mode;
        try { var p = M.replaceMvuData(root, ts[i]); if (p && p.catch) p.catch(function () {}); } catch (e1) {}
      }
      state.lastSig = ''; render(true); toast('作品模式：' + mode);
    } catch (e) { toast('写入失败'); }
  }

  function runAct(a) {
    try {
      if (a.indexOf('cm:') === 0) { setContentMode(a.slice(3)); return; }
      if (a === 'ava-') { bumpScale('th_ava_scale', -0.1); return; }
      if (a === 'ava+') { bumpScale('th_ava_scale', 0.1); return; }
      if (a === 'illu-') { bumpScale('th_illu_scale', -0.1); return; }
      if (a === 'illu+') { bumpScale('th_illu_scale', 0.1); return; }
      if (a === 'stand-') { bumpScale('th_stand_scale', -0.1); return; }
      if (a === 'stand+') { bumpScale('th_stand_scale', 0.1); return; }
      if (a === 'deduce') {
        /* ★ 2026-12-04：功能页这颗只负责跳到「推演」分页，不再开悬浮面板。 */
        state.tab = 3;
        state.lastSig = '';
        try { render(true); } catch (eDeduceJump) {}
        return;
      }
      if (a === 'stands') { openStandings('结衣'); return; }
      if (a === 'illumgr') { openIlluManager(); return; }
      if (a.indexOf('stand:') === 0) { openStandings(a.slice(6)); return; }
      if (a === 'heal') {
        var f = pickFn('__openMvuPanel');
        if (typeof f === 'function') { f(); return; }
        toast('变量自愈模块未就绪'); return;
      }

      if (a === 'floors' || a === 'recall') {
        /* ★ 2026-11-25（作者：查看历史楼层调用的是回忆的）：
           两条路彻底分开。floors = 游戏版 10-core 的 openHistorySheet（可看 / 改 / 删）；
           recall = 27-recall 的回忆播放。绝不再用 || 混着抓。 */
        var rc = (a === 'floors')
          ? pickFn('__TH_FLOORS__')
          : pickFn('__TH_RECALL__');
        if (rc && typeof rc.open === 'function') { rc.open(a === 'recall' ? 'recall' : 'history'); return; }
        toast((a === 'floors' ? '历史楼层' : '回忆') + '模块未就绪'); return;
      }
      if (a === 'reloadimg') {
        var d = doc();
        var imgs = d.querySelectorAll('#chat .mes_text img');
        for (var i = 0; i < imgs.length; i++) {
          var im = imgs[i], s = im.getAttribute('src');
          if (s) { im.removeAttribute('src'); (function (n, u) { setTimeout(function () { n.setAttribute('src', u); }, 30); })(im, s); }
        }
        toast('已重载 ' + imgs.length + ' 张图片'); return;
      }
      if (a === 'cheat') {
        var ch = pickFn('__TH_CHEAT__');
        if (ch && typeof ch.open === 'function') { ch.open(); return; }
        toast('修改器模块未就绪'); return;
      }
      if (a === 'map') {
        /* ★ 单卡：状态栏的「打开地图」必须开夏日地图（我们的），不是原著春日世界地图 */
        var mf = pickFn('__thMapOpen');
        if (typeof mf === 'function') { mf(); return; }
        try { var _kxq = (typeof pickFn === 'function' ? pickFn('__KXQ_SCENE__') : null) || window.__KXQ_SCENE__ || (window.top && window.top.__KXQ_SCENE__) || (window.parent && window.parent.__KXQ_SCENE__); if (_kxq && typeof _kxq.openMap === 'function') { _kxq.openMap(); return; } } catch (eKxqMap) {}
        toast('地图模块未就绪'); return;
      }
      if (a === 'illblk' || a === 'sprblk') {
        var isIll = (a === 'illblk');
        var on = pickFn(isIll ? 'thIllustBlockOn' : 'thSpriteBlockOn');
        var ap = pickFn('thApplyIllustBlock');
        var cur = false;
        try { cur = !!(on && on()); } catch (e2) {}
        try { localStorage.setItem(isIll ? 'SPR_ILLUST_BLOCK' : 'SPR_SPRITE_BLOCK', cur ? '0' : '1'); } catch (e3) {}
        try { if (typeof ap === 'function') ap(); } catch (e4) {}
        /* ★ 2026-11-26：正文里的插图块归 22 管，10-core 的 thApplyIllustBlock
           只管游戏版那一套 —— 文字版必须让 22 当场撤块重扫，不然按了没反应。 */
        try { var ab = pickFn('__thIlluApplyBlock'); if (typeof ab === 'function') ab(); } catch (e5) {}
        toast((isIll ? '插图屏蔽' : '立绘屏蔽') + '：' + (cur ? '已关闭' : '已开启'));
        try { render(true); } catch (eILR) {}
        return;
      }
      if (a === 'skin') {
        /* 正文美化（暗金卷轴）开关：关掉就撤纸，开回来就装纸 */
        var offSkin = false;
        try { offSkin = localStorage.getItem('haru_no_skin') === '1'; } catch (eS0) {}
        try { localStorage.setItem('haru_no_skin', offSkin ? '0' : '1'); } catch (eS1) {}
        try { injectTextSkin(); } catch (eS2) {}
        try { inkApply(); } catch (eS3) {}
        toast('正文美化：' + (offSkin ? '已开启' : '已关闭'));
        try { render(true); } catch (eSR) {}
        return;
      }
      if (a === 'skinwhite') {
        var _wv = 'white'; try { _wv = localStorage.getItem('haru_skin_variant') || 'white'; } catch (eW0) {}
        var _nv = (_wv === 'white') ? 'gold' : 'white';
        try { localStorage.setItem('haru_skin_variant', _nv); localStorage.setItem('haru_no_skin', '0'); } catch (eW1) {}
        try { injectTextSkin(); } catch (eW2) {}
        try { inkApply(); } catch (eW3) {}
        toast('美化主题：' + (_nv === 'white' ? '白纸像素' : '暗金卷轴'));
        try { render(true); } catch (eW4) {}
        return;
      }
      if (a === 'bubble') {
        /* 气泡头像美化开关：切换 body.haru-no-bubble，并重渲染一遍 21-avatar 气泡 */
        var offBub = false;
        try { offBub = localStorage.getItem('haru_no_bubble') === '1'; } catch (eB0) {}
        try { localStorage.setItem('haru_no_bubble', offBub ? '0' : '1'); } catch (eB1) {}
        try { injectTextSkin(); } catch (eB2) {}
        try { var rr = pickFn('__thAvatarRerender'); if (typeof rr === 'function') rr(); } catch (eB3) {}
        toast('气泡头像美化：' + (offBub ? '已开启' : '已关闭'));
        try { render(true); } catch (eBR) {}
        return;
      }
      if (a === 'music') {
        var bc = pickFn('__thBgmCtrl');
        var on = null; try { on = (bc && bc.toggle) ? bc.toggle() : null; } catch (eM0) {}
        if (on === null) { toast('音乐模块未就绪'); return; }
        /* ★ 2026-11-26：状态一律以音频元素真实状态为准，别拿乐观返回值糊弄玩家 */
        var inf = {}; try { inf = bc.info ? bc.info() : {}; } catch (eM1) {}
        var playing = (typeof inf.playing === 'boolean') ? inf.playing : !!on;
        var msg = (playing ? '▶ 播放' : '⏸ 暂停') + (inf.name ? '：' + inf.name : '');
        if (!playing && on === true) msg = '浏览器拦截了自动播放，再点一次';
        toast(msg);
        try { render(true); } catch (eM2) {}
        return;
      }
    } catch (e) {}
  }

  /* ★ 2026-11-25：有没有新版本（「版本」两个字发红光用）。
     8 秒缓存 —— 快照会读世界书条目，不能每 1.5 秒都跑一遍。 */
  var verNew = { at: 0, has: false };
  function readVerNew() {
    var now = Date.now();
    if (verNew.at && (now - verNew.at) < 8000) return verNew.has;
    var has = false;
    try {
      var fn = pickFn('__thStatusVer');
      if (typeof fn === 'function') {
        var snap = fn();
        has = !!(snap && snap.newer && (snap.basis === 'seq' || snap.basis === 'ver'));
      }
    } catch (e0) {}
    verNew.at = now; verNew.has = has;
    return has;
  }

  function render(force) {
    try {
      ensureStyle();
      injectTextSkin();
      if (!force && Date.now() < state.busyUntil) return;
      var sd = readSD();
      var host = ensureHost();
      if (!host) return;
      /* ★ 2026-12-08：酒馆重画楼层会把 host 清空/换节点，签名没变就不重绘 ⇒ 状态栏永远空白。
         空壳一律强制重绘。 */
      if (!host.firstChild) state.lastSig = '';
      var isNew = readVerNew();
      var _chatN = 0; try { var _st0 = (TOP && TOP.SillyTavern) || window.SillyTavern; var _ctx0 = _st0 && _st0.getContext ? _st0.getContext() : null; _chatN = _ctx0 && _ctx0.chat ? _ctx0.chat.length : 0; } catch (eCn) {}
      var sig = JSON.stringify([state.tab, isNew, sd['主角信息'], sd['主要角色列表'], sd['背包'], sd['时间'], sd['全局'], _chatN, LIVE.text, LIVE.seq]);
      if (!force && sig === state.lastSig) return;
      state.lastSig = sig;
      var oldBody = host.querySelector('.hb-body');
      var keepTop = oldBody ? oldBody.scrollTop : 0;
      var tabs = '<div class="hb-tabs">';
      for (var i = 0; i < TABS.length; i++) {
        var cls = 'hb-tab';
        if (i === state.tab) cls += ' on';
        if (i === 4 && isNew) cls += ' hb-new';
        tabs += '<span class="' + cls + '" data-hb-tab="' + i + '"'
          + (i === 4 && isNew ? ' title="有新版本可用"' : '') + '>' + TABS[i] + '</span>';
      }
      tabs += '</div>';
      /* ★ 2026-12-04：切分页/重绘前先把推演面板挪到隐藏 holder，
         不让 host.innerHTML 把它连根删掉；切回推演分页再原样搬回来。 */
      try {
        var _dp0 = doc().getElementById('th-deduce-panel');
        if (_dp0 && host.contains(_dp0)) deduceHolder().appendChild(_dp0);
      } catch (eDpHold) {}
      try {
        var _mp0 = doc().getElementById('th-gal-mapmodal');
        if (_mp0 && host.contains(_mp0)) mapHolder().appendChild(_mp0);
      } catch (eMapHold) {}
      host.innerHTML = tabs + '<div class="hb-body">' + renderTab(sd) + '</div>';
      try { host.classList.toggle('hb-map-tall', state.tab === 2); } catch (eMapTall) {}
      try { if (state.tab === 2) mountSpringMap(host); } catch (eMapMount) {}
      try { if (state.tab === 3) mountDeducePanel(host); } catch (eDeduceMount) {}
      if (keepTop) {
        var nb = host.querySelector('.hb-body');
        if (nb) nb.scrollTop = keepTop;
      }
    } catch (e) {}
  }

  function tick() { try { inkApply(); } catch (e0) {} try { render(false); } catch (e) {} }

  try { applyScale(); } catch (eS) {}
  try { render(true); } catch (e0) {}
  try { liveFetch(); setInterval(liveFetch, 60000); } catch (eLF) {}
  try { setInterval(tick, 1500); } catch (e1) {}
  try {
    var d0 = doc();
    /* ★ 2026-12-08 性能：只盯聊天区；260ms 合并；生成中/后台不抢 CPU。
       旧版盯 document.body + 每个 token 同步 readSD()+JSON.stringify ⇒ 长回复必卡。 */
    var _moRoot = d0 && (d0.getElementById('chat') || d0.body);
    if (_moRoot && typeof MutationObserver === 'function') {
      var _moTimer = 0, _moBusy = false;
      var _moRun = function () {
        _moTimer = 0;
        if (_moBusy) return;
        try { if (d0.hidden) return; } catch (eH) {}
        try {
          var _gfn = (typeof isGenerating === 'function') ? isGenerating
            : ((typeof TOP !== 'undefined' && TOP && typeof TOP.isGenerating === 'function') ? TOP.isGenerating : null);
          if ((_gfn && _gfn()) || sbIsGenerating()) return;
        } catch (eG) {}
        _moBusy = true;
        try { inkApply(); } catch (eI) {}
        try { render(false); } catch (eR) {}
        _moBusy = false;
      };
      var mo = new MutationObserver(function () {
        if (_moTimer) return;
        _moTimer = setTimeout(_moRun, 260);
      });
      mo.observe(_moRoot, { childList: true, subtree: true });
    }
    var _onDone = function () {
      setTimeout(function () { try { inkApply(); render(false); } catch (eD) {} }, 100);
      setTimeout(function () { try { inkApply(); render(false); } catch (eD2) {} }, 380);
    };
    try {
      if (TOP && TOP.eventOn) {
        TOP.eventOn('generation_ended', _onDone);
        TOP.eventOn('generation_stopped', _onDone);
        TOP.eventOn('character_message_rendered', _onDone);
        TOP.eventOn('message_received', _onDone);
        TOP.eventOn('message_edited', _onDone);
        TOP.eventOn('message_swiped', _onDone);
        TOP.eventOn('chat_changed', _onDone);
      }
      var _stE = (TOP && TOP.SillyTavern && TOP.SillyTavern.getContext) ? TOP.SillyTavern.getContext() : null;
      if (_stE && _stE.eventSource && _stE.event_types) {
        var _et = _stE.event_types;
        if (_et.GENERATION_ENDED) _stE.eventSource.on(_et.GENERATION_ENDED, _onDone);
        if (_et.GENERATION_STOPPED) _stE.eventSource.on(_et.GENERATION_STOPPED, _onDone);
        if (_et.CHARACTER_MESSAGE_RENDERED) _stE.eventSource.on(_et.CHARACTER_MESSAGE_RENDERED, _onDone);
        if (_et.MESSAGE_EDITED) _stE.eventSource.on(_et.MESSAGE_EDITED, _onDone);
        if (_et.MESSAGE_SWIPED) _stE.eventSource.on(_et.MESSAGE_SWIPED, _onDone);
        if (_et.CHAT_CHANGED) _stE.eventSource.on(_et.CHAT_CHANGED, _onDone);
      }
    } catch (eEv) {}
  } catch (e2) {}
})();
