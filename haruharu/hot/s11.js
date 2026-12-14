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

  var CSS = ".th{--f-sans:system-ui,-apple-system,\"PingFang SC\",\"Microsoft YaHei\",\"Noto Sans SC\",sans-serif;\n  --f-serif:\"Songti SC\",\"STSong\",\"Noto Serif SC\",\"Source Han Serif SC\",\"SimSun\",serif;\n  --rs:6px;--rm:10px;--rl:14px;position:relative;width:100%;font-family:var(--f-sans);font-size:13px;line-height:1.6;color:var(--ink);background:var(--bg-1)}\n.th *{box-sizing:border-box}\n.th [hidden]{display:none !important}\n.no-anim .th *{animation:none !important}\n.th button{font-family:inherit}\n.th-white{\n  --bg-1:#fbf7ee;--bg-2:#fffdf7;--bg-3:#f4ecdb;--bg-4:#e9dfc8;\n  --line:#e2d4b7;--line-2:#cdb98e;--line-3:#b08a45;\n  --ink:#1a1610;--ink-2:#3a2f20;--muted:#6f5f47;--dim:#978769;\n  --acc:#8a6a2f;--acc-2:#6b4f1f;--acc-3:#b08a45;--acc-soft:rgba(176,138,69,.10);--acc-soft2:rgba(176,138,69,.20);\n  --btn-a:#d3b06a;--btn-b:#a8822f;--on-acc:#fffaf0;\n  --pink:#b4506f;--pink-soft:rgba(180,80,111,.12);--violet:#6a4aa8;--violet-soft:rgba(106,74,168,.12);--green:#3f7a4a;--green-soft:rgba(63,122,74,.12);\n  --shadow:inset 0 1px 0 rgba(255,255,255,.85),0 6px 18px rgba(96,74,30,.10);\n  --shadow-2:0 14px 34px rgba(70,50,20,.18);\n  --map-bg:#fbf7ee;--map-grid:rgba(138,106,47,.09);--map-edge:rgba(138,106,47,.36);--map-node:#fffdf7;--map-stroke:#8a6a2f;--map-lab:#3a2f20;\n  --tk-shadow:rgba(96,74,30,.18);\n  --sakura:#d98aa6;--sakura-in:#fff;--sakura-core:#c9a55a;\n  --tex:repeating-linear-gradient(0deg,rgba(120,90,40,.024) 0 1px,transparent 1px 3px),repeating-linear-gradient(90deg,rgba(120,90,40,.018) 0 1px,transparent 1px 4px);\n  border:1px solid var(--line-2)}\n.th-gold{\n  --bg-1:#1a1610;--bg-2:#221d15;--bg-3:#15120d;--bg-4:#2e2619;\n  --line:rgba(200,164,92,.20);--line-2:rgba(200,164,92,.38);--line-3:#c8a45c;\n  --ink:#f0e6d2;--ink-2:#f6e3b4;--muted:#b3a68c;--dim:#8c8069;\n  --acc:#c8a45c;--acc-2:#e8cd96;--acc-3:#f6e3b4;--acc-soft:rgba(200,164,92,.10);--acc-soft2:rgba(200,164,92,.20);\n  --btn-a:#f0d79a;--btn-b:#c8a45c;--on-acc:#1a1408;\n  --pink:#e88aa8;--pink-soft:rgba(232,138,168,.14);--violet:#a88ce0;--violet-soft:rgba(168,140,224,.14);--green:#8fd8a8;--green-soft:rgba(143,216,168,.12);\n  --shadow:inset 0 1px 0 rgba(246,227,180,.07),0 8px 22px rgba(0,0,0,.38);\n  --shadow-2:0 16px 40px rgba(0,0,0,.6);\n  --map-bg:#100d09;--map-grid:rgba(200,164,92,.07);--map-edge:rgba(200,164,92,.34);--map-node:#1b1610;--map-stroke:#c8a45c;--map-lab:#e8d6b0;\n  --tk-shadow:rgba(0,0,0,.5);\n  --sakura:#e8a0bb;--sakura-in:#fff;--sakura-core:#e8cd96;\n  --tex:repeating-linear-gradient(0deg,rgba(255,215,120,.018) 0 1px,transparent 1px 3px),radial-gradient(110% 62% at 50% 0%,rgba(200,164,92,.11),transparent 72%);\n  border:1px solid var(--line-2)}\n\n/* ══════════════════════ 通用小框（两套主题共用结构） ══════════════════════ */\n@keyframes kIn{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:none}}\n@keyframes kGrow{from{transform:scaleX(0)}to{transform:scaleX(1)}}\n@keyframes kPop{0%{transform:scale(.4);opacity:0}70%{transform:scale(1.12)}100%{transform:scale(1);opacity:1}}\n@keyframes kRing{0%{transform:scale(.5);opacity:.95}100%{transform:scale(2.8);opacity:0}}\n@keyframes kShine{0%,100%{background-position:0% 50%}50%{background-position:100% 50%}}\n@keyframes kSweep{0%,62%{left:-70%}100%{left:130%}}\n@keyframes kPetal{0%{transform:translate3d(0,-12px,0) rotate(0);opacity:0}12%{opacity:.55}78%{opacity:.32}100%{transform:translate3d(var(--dx,40px),560px,0) rotate(600deg);opacity:0}}\n@keyframes kLine{0%,100%{background-position:0% 50%}50%{background-position:100% 50%}}\n.th .k-anim{animation:kIn .36s cubic-bezier(.2,.7,.3,1) both;animation-delay:calc(var(--i,0)*45ms)}\n.th .k-ico{width:14px;height:14px;flex:0 0 auto;display:block}\n.th .k-sakura{display:block;flex:0 0 auto;color:var(--sakura)}\n.th .k-card{border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2);box-shadow:var(--shadow)}\n.th .k-sect{display:flex;align-items:center;gap:9px;margin:0 0 9px;font-size:11px;font-weight:800;letter-spacing:.26em;color:var(--acc)}\n.th .k-sect b{font-family:var(--f-serif);font-size:12.5px;letter-spacing:.04em;color:var(--acc-2)}\n.th .k-sect em{font-style:normal;font-size:10.5px;font-weight:600;letter-spacing:.06em;color:var(--dim)}\n.th .k-sect::after{content:\"\";flex:1;height:1px;background:linear-gradient(90deg,var(--line-2),transparent)}\n.th .k-sublabel{font-size:10.5px;font-weight:700;letter-spacing:.3em;color:var(--dim);margin:12px 0 7px;display:flex;align-items:center;gap:8px}\n.th .k-sublabel::before{content:\"\";width:5px;height:5px;background:var(--acc);transform:rotate(45deg);opacity:.7}\n.th .k-ver{display:grid;grid-template-columns:1fr 1fr;gap:10px}\n.th .k-opts{display:grid;grid-template-columns:1fr 1fr;gap:10px}\n.th .k-opts.is-stack{grid-template-columns:1fr}\n.th .k-arcs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}\n.th .k-opt{position:relative;display:flex;flex-direction:column;gap:3px;padding:11px 13px 12px;padding-right:32px;border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2);cursor:pointer;text-align:left;user-select:none;-webkit-user-select:none;transition:border-color .18s,background .18s,transform .18s,box-shadow .18s}\n.th .k-opt:hover{border-color:var(--line-3);transform:translateY(-1px);box-shadow:var(--shadow)}\n.th .k-opt:active{transform:translateY(0)}\n.th .k-opt.on{border-color:var(--acc);background:linear-gradient(180deg,var(--acc-soft2),var(--acc-soft));box-shadow:inset 0 0 0 1px var(--acc),var(--shadow)}\n.th .k-opt::after{content:\"\";position:absolute;right:10px;top:11px;width:14px;height:14px;border-radius:50%;border:1px solid var(--line-2);background:var(--bg-1);transition:border-color .18s,background .18s,box-shadow .18s}\n.th .k-opt.on::after{border-color:var(--acc);background:var(--acc);box-shadow:inset 0 0 0 3px var(--bg-2);animation:kPop .28s ease both}\n.th .k-opt-n{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:800;letter-spacing:.05em;color:var(--ink-2);line-height:1.35}\n.th .k-opt-d{font-size:11px;color:var(--muted);line-height:1.55}\n.th .k-seal{flex:0 0 auto;width:22px;height:22px;border-radius:5px;border:1px solid var(--acc);background:var(--acc-soft);color:var(--acc);display:grid;place-items:center;font-family:var(--f-serif);font-size:12.5px;font-weight:900;line-height:1}\n.th .k-grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px 12px}\n.th .k-field{display:flex;flex-direction:column;gap:5px;min-width:0}\n.th .k-field>span{font-size:10.5px;font-weight:700;letter-spacing:.24em;color:var(--muted)}\n.th .k-in{width:100%;padding:9px 11px;border:1px solid var(--line);border-radius:var(--rs);background:var(--bg-3);color:var(--ink);font:inherit;font-size:12.5px;line-height:1.5;outline:none;transition:border-color .18s,box-shadow .18s,background .18s}\n.th .k-in:focus{border-color:var(--acc);box-shadow:0 0 0 3px var(--acc-soft);background:var(--bg-2)}\n.th .k-in::placeholder{color:var(--dim)}\n.th textarea.k-in{min-height:96px;resize:vertical;line-height:1.75}\n.th .k-outline{margin-top:10px;display:grid;gap:7px}\n.th .k-tip{font-size:10.5px;color:var(--dim);line-height:1.65}\n.th .k-gal{display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px;border:1px dashed var(--line-3);border-radius:var(--rm);background:linear-gradient(135deg,var(--acc-soft),transparent 72%);color:inherit;font-size:inherit;cursor:pointer;text-align:left;transition:border-color .18s,box-shadow .18s,transform .18s}\n.th .k-gal:hover{border-style:solid;border-color:var(--acc);box-shadow:var(--shadow);transform:translateY(-1px)}\n.th .k-gal-ico{flex:0 0 auto;width:34px;height:34px;border-radius:9px;display:grid;place-items:center;background:var(--bg-2);border:1px solid var(--line-2);color:var(--acc)}\n.th .k-gal-ico .k-ico{width:18px;height:18px}\n.th .k-gal-b{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:1px}\n.th .k-gal-t{font-size:12.5px;font-weight:800;color:var(--ink-2);letter-spacing:.04em}\n.th .k-gal-s{font-size:10.5px;color:var(--muted)}\n.th .k-gal-go{flex:0 0 auto;font-size:10.5px;font-weight:800;color:var(--acc);padding:5px 11px;border-radius:999px;border:1px solid var(--line-2);background:var(--bg-2);white-space:nowrap;transition:.18s}\n.th .k-gal:hover .k-gal-go{background:var(--acc);border-color:var(--acc);color:var(--on-acc)}\n.th .k-actions{display:flex;gap:10px;padding:14px 18px 16px;border-top:1px solid var(--line);background:var(--bg-2)}\n.th .k-btn{appearance:none;border:1px solid var(--line-2);background:var(--bg-1);color:var(--ink-2);font-size:13px;font-weight:800;letter-spacing:.2em;padding:11px 18px;border-radius:var(--rm);cursor:pointer;transition:transform .16s,box-shadow .16s,border-color .16s,filter .16s}\n.th .k-btn:hover{border-color:var(--acc);transform:translateY(-1px);box-shadow:var(--shadow)}\n.th .k-btn:active{transform:translateY(0) scale(.99)}\n.th .k-btn-primary{flex:2;position:relative;overflow:hidden;color:var(--on-acc);border-color:var(--btn-b);background:linear-gradient(180deg,var(--btn-a),var(--btn-b));box-shadow:0 6px 18px var(--acc-soft2),inset 0 1px 0 rgba(255,255,255,.35)}\n.th .k-btn-primary::after{content:\"\";position:absolute;top:-10%;bottom:-10%;width:38%;left:-70%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.5),transparent);transform:skewX(-20deg);animation:kSweep 5.2s ease-in-out infinite;pointer-events:none}\n.th .k-btn-primary:hover{filter:brightness(1.06);box-shadow:0 10px 24px var(--acc-soft2),inset 0 1px 0 rgba(255,255,255,.35)}\n.th .k-btn-ghost{flex:1}\n.th .k-btn:disabled{opacity:.42;cursor:not-allowed;transform:none;box-shadow:none}\n.th .k-row span em{font-style:normal}\n.th .k-btn-xl{padding:13px 46px;font-size:14px;letter-spacing:.5em;text-indent:.5em}\n.th .k-chip{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;border:1px solid var(--line);background:var(--bg-2);font-size:10.5px;color:var(--ink);white-space:nowrap;line-height:1.55}\n.th .k-chip i{font-style:normal;font-size:9.5px;color:var(--dim);letter-spacing:.08em}\n.th .k-chip b{color:var(--acc-2);font-weight:800}\n.th .k-chip .k-ico{width:12px;height:12px;color:var(--acc)}\n.th .k-tag{display:inline-flex;align-items:baseline;gap:5px;padding:2px 8px;border-radius:var(--rs);border:1px solid var(--line);background:var(--bg-3);font-size:11px;color:var(--ink);line-height:1.65}\n.th .k-tag i{font-style:normal;font-size:9.5px;color:var(--dim);letter-spacing:.06em}\n.th .k-pill{display:inline-flex;align-items:center;gap:4px;padding:2px 9px;border-radius:999px;font-size:10px;font-weight:800;letter-spacing:.06em;border:1px solid var(--green);color:var(--green);background:var(--green-soft);white-space:nowrap}\n.th .k-pill.is-off{border-color:var(--line-2);color:var(--dim);background:transparent}\n.th .k-bar{position:relative;height:7px;border-radius:999px;background:var(--bg-4);border:1px solid var(--line);overflow:hidden}\n.th .k-bar i{position:absolute;inset:0 auto 0 0;border-radius:999px;background:linear-gradient(90deg,var(--acc),var(--acc-3));transform-origin:left center;animation:kGrow .7s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i,0)*70ms + 90ms)}\n.th .k-bar.is-pink i{background:linear-gradient(90deg,color-mix(in srgb,var(--pink) 62%,#000),var(--pink))}\n.th .k-bar.is-violet i{background:linear-gradient(90deg,color-mix(in srgb,var(--violet) 62%,#000),var(--violet))}\n.th .k-bar.is-green i{background:linear-gradient(90deg,color-mix(in srgb,var(--green) 62%,#000),var(--green))}\n.th .k-metric-h{display:flex;align-items:baseline;justify-content:space-between;margin-bottom:4px;gap:6px}\n.th .k-metric-h span{font-size:10.5px;color:var(--muted);letter-spacing:.14em}\n.th .k-metric-h b{font-size:13px;font-weight:800;color:var(--ink-2);font-variant-numeric:tabular-nums}\n.th .k-quote{padding:7px 11px;border-left:2px solid var(--acc);background:var(--acc-soft);border-radius:0 var(--rs) var(--rs) 0;font-size:11.5px;line-height:1.7;color:var(--ink-2)}\n.th .k-foot{font-size:11px;color:var(--muted);line-height:1.6;display:flex;gap:7px;align-items:baseline}\n.th .k-foot::before{content:\"\";flex:0 0 auto;width:4px;height:4px;border-radius:50%;background:var(--line-3);transform:translateY(-2px)}\n.th .k-cell{padding:10px 12px;border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2);box-shadow:var(--shadow);display:grid;gap:5px;align-content:start;min-width:0}\n.th .k-k{font-size:10.5px;font-weight:700;letter-spacing:.18em;color:var(--muted)}\n.th .k-v{font-size:14px;font-weight:800;color:var(--ink-2);font-variant-numeric:tabular-nums;line-height:1.3;word-break:break-all}\n.th .k-v small{font-size:10.5px;font-weight:600;color:var(--dim)}\n.th .k-rows{border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2);overflow:hidden;box-shadow:var(--shadow)}\n.th .k-row{display:flex;align-items:center;gap:12px;padding:9px 13px;border-bottom:1px dashed var(--line)}\n.th .k-row:last-child{border-bottom:0}\n.th .k-row b{flex:0 0 auto;min-width:66px;font-size:11px;font-weight:700;letter-spacing:.16em;color:var(--muted)}\n.th .k-row span{flex:1 1 auto;text-align:right;font-size:12.5px;font-weight:700;color:var(--ink-2);font-variant-numeric:tabular-nums}\n.th .k-badge{display:inline-flex;align-items:center;gap:5px;padding:2px 9px;border-radius:999px;border:1px solid var(--acc);background:var(--acc-soft);color:var(--acc-2);font-size:11px;font-weight:800;letter-spacing:.04em}\n.th .k-mini{appearance:none;margin-left:auto;padding:2px 10px;border-radius:999px;border:1px solid var(--line-2);background:var(--bg-1);color:var(--acc);font-size:10.5px;font-weight:800;letter-spacing:.1em;cursor:pointer;transition:.16s}\n.th .k-mini:hover{border-color:var(--acc);background:var(--acc);color:var(--on-acc)}\n.th .k-empty{padding:18px 8px;text-align:center;font-size:11.5px;color:var(--dim);border:1px dashed var(--line);border-radius:var(--rm)}\n.th .k-fn{appearance:none;display:flex;align-items:center;gap:9px;width:100%;padding:9px 10px;border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2);color:var(--ink-2);font-size:12px;font-weight:700;letter-spacing:.04em;white-space:nowrap;cursor:pointer;text-align:left;transition:border-color .18s,transform .18s,box-shadow .18s}\n.th .k-fn:hover{border-color:var(--acc);transform:translateY(-1px);box-shadow:var(--shadow)}\n.th .k-fn:active{transform:translateY(0) scale(.99)}\n.th .k-fn-r{margin-left:auto;display:inline-flex;align-items:center;gap:7px}\n.th .k-fn-st{font-size:10.5px;font-weight:800;color:var(--dim);white-space:nowrap}\n.th .k-fn.is-on .k-fn-st{color:var(--green)}\n.th .k-sw{position:relative;flex:0 0 auto;width:30px;height:16px;border-radius:999px;background:var(--bg-4);border:1px solid var(--line-2);transition:background .2s,border-color .2s}\n.th .k-sw::after{content:\"\";position:absolute;top:1px;left:1px;width:12px;height:12px;border-radius:50%;background:var(--dim);transition:left .2s,background .2s}\n.th .is-on>.k-sw,.th .k-fn.is-on .k-sw{background:var(--acc);border-color:var(--acc)}\n.th .is-on>.k-sw::after,.th .k-fn.is-on .k-sw::after{left:15px;background:var(--on-acc)}\n.th .k-step{display:flex;align-items:center;gap:8px;padding:7px 9px 7px 11px;border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2)}\n.th .k-step>span{font-size:11.5px;color:var(--muted);letter-spacing:.06em;white-space:nowrap}\n.th .k-step-ctl{margin-left:auto;display:inline-flex;align-items:center;border:1px solid var(--line-2);border-radius:999px;overflow:hidden;background:var(--bg-3)}\n.th .k-step-ctl button{appearance:none;border:0;background:transparent;color:var(--acc);width:25px;height:22px;font-size:14px;font-weight:800;cursor:pointer;line-height:1;transition:background .15s}\n.th .k-step-ctl button:hover{background:var(--acc-soft2)}\n.th .k-step-ctl b{min-width:46px;text-align:center;font-size:11.5px;font-weight:800;color:var(--ink-2);font-variant-numeric:tabular-nums}\n.th .k-toast{position:absolute;left:50%;bottom:20px;transform:translate(-50%,14px);max-width:88%;padding:9px 18px;border-radius:10px;background:var(--ink);color:var(--bg-1);font-size:12px;font-weight:700;letter-spacing:.04em;line-height:1.5;opacity:0;pointer-events:none;transition:opacity .26s,transform .26s;z-index:30;box-shadow:var(--shadow-2);text-align:center}\n.th .k-toast.show{opacity:1;transform:translate(-50%,0)}\n.th .sb-page{display:grid;gap:12px}\n\n/* 地图小框（两套主题各自配色） */\n.th .k-map{position:relative;height:var(--map-h,300px);border:1px solid var(--line);border-radius:var(--rm);overflow:hidden;background-color:var(--map-bg);background-image:linear-gradient(var(--map-grid) 1px,transparent 1px),linear-gradient(90deg,var(--map-grid) 1px,transparent 1px);background-size:20px 20px}\n.th .k-map svg{position:absolute;inset:0;width:100%;height:100%;transition:transform .35s cubic-bezier(.2,.8,.2,1);transform-origin:center center}\n.th .k-map-tools{position:absolute;right:8px;top:8px;display:grid;gap:5px;z-index:2}\n.th .k-map-tools button{appearance:none;width:26px;height:26px;border-radius:8px;border:1px solid var(--line-2);background:var(--bg-2);color:var(--acc);font-size:13px;font-weight:800;cursor:pointer;display:grid;place-items:center;box-shadow:var(--shadow);transition:.15s}\n.th .k-map-tools button:hover{border-color:var(--acc);background:var(--acc-soft2)}\n.th .k-map-edge{stroke:var(--map-edge);stroke-width:1.3;fill:none}\n.th .k-map-node{fill:var(--map-node);stroke:var(--map-stroke);stroke-width:1.4}\n.th .k-map-lab{font-size:12px;fill:var(--map-lab);text-anchor:middle;font-weight:700}\n.th .k-map-here{fill:var(--acc);stroke:var(--map-bg);stroke-width:1.5}\n.th .k-map-ring{fill:none;stroke:var(--acc);stroke-width:1.4;transform-box:fill-box;transform-origin:center;animation:kRing 2.2s ease-out infinite}\n/* 推演面板小框 */\n.th .k-ded{display:grid;gap:10px}\n.th .k-ded-h{display:flex;align-items:center;gap:8px;padding:7px 11px;border-left:3px solid var(--acc);background:linear-gradient(90deg,var(--acc-soft2),transparent);border-radius:0 var(--rs) var(--rs) 0;font-size:12px;font-weight:800;letter-spacing:.14em;color:var(--acc-2)}\n.th .k-ded-p{margin:0;font-size:11.5px;color:var(--muted);line-height:1.75}\n.th .k-ded-card{border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2);padding:10px 12px;display:grid;gap:8px}\n.th .k-ded-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}\n.th .k-ded-row>.k-lab{flex:0 0 auto;min-width:30px;font-size:11px;color:var(--muted)}\n.th .k-ded-row .k-in{flex:1 1 130px;padding:6px 9px;font-size:11.5px}\n.th .k-ded-row .k-in.k-in-num{flex:0 0 auto;width:76px}\n.th .k-check{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;color:var(--ink-2);cursor:pointer;user-select:none;-webkit-user-select:none}\n.th .k-check i{width:14px;height:14px;border-radius:4px;border:1px solid var(--line-2);background:var(--bg-3);display:inline-grid;place-items:center;font-style:normal;font-size:9px;line-height:1;color:transparent;transition:.15s}\n.th .k-check.is-on i{background:var(--acc);border-color:var(--acc);color:var(--on-acc)}\n.th .k-ded-out{border:1px dashed var(--line-2);border-radius:var(--rs);padding:9px 11px;font-size:11.5px;color:var(--dim);line-height:1.7;background:var(--bg-3)}\n.th .k-btn-row{display:flex;gap:7px;flex-wrap:wrap}\n.th .k-btn-s{appearance:none;padding:6px 12px;border-radius:var(--rs);border:1px solid var(--line-2);background:var(--bg-3);color:var(--ink-2);font-size:11.5px;font-weight:700;letter-spacing:.04em;cursor:pointer;transition:.16s}\n.th .k-btn-s:hover{border-color:var(--acc);color:var(--acc-2)}\n.th .k-btn-s.is-primary{border-color:var(--btn-b);background:linear-gradient(180deg,var(--btn-a),var(--btn-b));color:var(--on-acc);font-weight:800}\n\n.th-white{\n  --bg-1:#fbf7ee;--bg-2:#fffdf7;--bg-3:#f4ecdb;--bg-4:#e9dfc8;\n  --line:#e2d4b7;--line-2:#cdb98e;--line-3:#b08a45;\n  --ink:#1a1610;--ink-2:#3a2f20;--muted:#6f5f47;--dim:#978769;\n  --acc:#8a6a2f;--acc-2:#6b4f1f;--acc-3:#b08a45;--acc-soft:rgba(176,138,69,.10);--acc-soft2:rgba(176,138,69,.20);\n  --btn-a:#d3b06a;--btn-b:#a8822f;--on-acc:#fffaf0;\n  --pink:#b4506f;--pink-soft:rgba(180,80,111,.12);--violet:#6a4aa8;--violet-soft:rgba(106,74,168,.12);--green:#3f7a4a;--green-soft:rgba(63,122,74,.12);\n  --shadow:inset 0 1px 0 rgba(255,255,255,.85),0 6px 18px rgba(96,74,30,.10);\n  --shadow-2:0 14px 34px rgba(70,50,20,.18);\n  --map-bg:#fbf7ee;--map-grid:rgba(138,106,47,.09);--map-edge:rgba(138,106,47,.36);--map-node:#fffdf7;--map-stroke:#8a6a2f;--map-lab:#3a2f20;\n  --tk-shadow:rgba(96,74,30,.18);\n  --sakura:#d98aa6;--sakura-in:#fff;--sakura-core:#c9a55a;\n  --tex:repeating-linear-gradient(0deg,rgba(120,90,40,.024) 0 1px,transparent 1px 3px),repeating-linear-gradient(90deg,rgba(120,90,40,.018) 0 1px,transparent 1px 4px);\n  border:1px solid var(--line-2)}\n.th-gold{\n  --bg-1:#1a1610;--bg-2:#221d15;--bg-3:#15120d;--bg-4:#2e2619;\n  --line:rgba(200,164,92,.20);--line-2:rgba(200,164,92,.38);--line-3:#c8a45c;\n  --ink:#f0e6d2;--ink-2:#f6e3b4;--muted:#b3a68c;--dim:#8c8069;\n  --acc:#c8a45c;--acc-2:#e8cd96;--acc-3:#f6e3b4;--acc-soft:rgba(200,164,92,.10);--acc-soft2:rgba(200,164,92,.20);\n  --btn-a:#f0d79a;--btn-b:#c8a45c;--on-acc:#1a1408;\n  --pink:#e88aa8;--pink-soft:rgba(232,138,168,.14);--violet:#a88ce0;--violet-soft:rgba(168,140,224,.14);--green:#8fd8a8;--green-soft:rgba(143,216,168,.12);\n  --shadow:inset 0 1px 0 rgba(246,227,180,.07),0 8px 22px rgba(0,0,0,.38);\n  --shadow-2:0 16px 40px rgba(0,0,0,.6);\n  --map-bg:#100d09;--map-grid:rgba(200,164,92,.07);--map-edge:rgba(200,164,92,.34);--map-node:#1b1610;--map-stroke:#c8a45c;--map-lab:#e8d6b0;\n  --tk-shadow:rgba(0,0,0,.5);\n  --sakura:#e8a0bb;--sakura-in:#fff;--sakura-core:#e8cd96;\n  --tex:repeating-linear-gradient(0deg,rgba(255,215,120,.018) 0 1px,transparent 1px 3px),radial-gradient(110% 62% at 50% 0%,rgba(200,164,92,.11),transparent 72%);\n  border:1px solid var(--line-2)}\n\n/* ══════════════════════ 通用小框（两套主题共用结构） ══════════════════════ */\n@keyframes kIn{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:none}}\n@keyframes kGrow{from{transform:scaleX(0)}to{transform:scaleX(1)}}\n@keyframes kPop{0%{transform:scale(.4);opacity:0}70%{transform:scale(1.12)}100%{transform:scale(1);opacity:1}}\n@keyframes kRing{0%{transform:scale(.5);opacity:.95}100%{transform:scale(2.8);opacity:0}}\n@keyframes kShine{0%,100%{background-position:0% 50%}50%{background-position:100% 50%}}\n@keyframes kSweep{0%,62%{left:-70%}100%{left:130%}}\n@keyframes kPetal{0%{transform:translate3d(0,-12px,0) rotate(0);opacity:0}12%{opacity:.55}78%{opacity:.32}100%{transform:translate3d(var(--dx,40px),560px,0) rotate(600deg);opacity:0}}\n@keyframes kLine{0%,100%{background-position:0% 50%}50%{background-position:100% 50%}}\n/* 人物卡内部（方案 1/2/3 共用） */\n.th .k-ch-h{display:flex;align-items:center;gap:8px}\n.th .k-ch-n{font-family:var(--f-serif);font-size:15px;font-weight:900;letter-spacing:.08em;color:var(--ink-2);line-height:1.25}\n.th .k-ch-tags{display:flex;flex-wrap:wrap;gap:5px}\n.th .k-ch-bars{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}\n.th .k-item{position:relative;padding:9px 44px 9px 11px;display:grid;gap:2px;border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2);box-shadow:var(--shadow)}\n.th .k-item-n{font-size:12.5px;font-weight:800;color:var(--ink-2)}\n.th .k-item-d{font-size:10.5px;color:var(--muted);line-height:1.5}\n.th .k-item-q{position:absolute;right:9px;top:9px;font-size:10.5px;font-weight:800;color:var(--acc);border:1px solid var(--line-2);border-radius:999px;padding:1px 7px;background:var(--bg-3);font-variant-numeric:tabular-nums}\n/* ══════════════════════ 状态栏 · 方案 1「金线卷宗」 ══════════════════════ */\n.s1{background:var(--bg-1)}\n.s1-tabs{position:relative;display:flex;gap:2px;padding:8px 10px 0;border-bottom:1px solid var(--line);background:linear-gradient(180deg,var(--bg-2),var(--bg-1));overflow-x:auto;scrollbar-width:none}\n.s1-tabs::-webkit-scrollbar{display:none}\n.s1-tab{appearance:none;border:0;background:transparent;position:relative;display:inline-flex;align-items:center;gap:6px;padding:9px 14px 11px;font-size:12.5px;font-weight:700;letter-spacing:.14em;color:var(--muted);cursor:pointer;white-space:nowrap;border-radius:var(--rs) var(--rs) 0 0;transition:color .18s,background .18s}\n.s1-tab:hover{color:var(--ink-2);background:var(--acc-soft)}\n.s1-tab.is-on{color:var(--acc-2)}\n.s1-tab .k-ico{width:15px;height:15px;opacity:.7;transition:opacity .18s}\n.s1-tab.is-on .k-ico{opacity:1}\n.s1-ind{position:absolute;left:0;bottom:-1px;height:2px;width:40px;background:linear-gradient(90deg,transparent,var(--acc) 18%,var(--acc-3) 50%,var(--acc) 82%,transparent);border-radius:2px;pointer-events:none;transition:transform .3s cubic-bezier(.2,.8,.2,1),width .3s cubic-bezier(.2,.8,.2,1)}\n.s1-body{padding:14px}\n.s1-id{display:flex;gap:14px;align-items:center;padding:14px 15px}\n.s1-ava{flex:0 0 auto;width:58px;height:58px;border-radius:14px;display:grid;place-items:center;font-family:var(--f-serif);font-size:25px;font-weight:900;color:var(--acc-2);background:linear-gradient(160deg,var(--acc-soft2),var(--acc-soft));border:1px solid var(--line-2)}\n.s1-id-main{min-width:0;flex:1}\n.s1-name{font-family:var(--f-serif);font-size:19px;font-weight:900;letter-spacing:.1em;color:var(--ink-2);line-height:1.2}\n.s1-sub{font-size:11.5px;color:var(--muted);margin-top:3px}\n.s1-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}\n.s1-stats{display:grid;grid-template-columns:1.2fr 1fr .8fr;gap:10px}\n.s1-bag{display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:8px}\n.s1-ch{display:grid;grid-template-columns:92px 1fr}\n.s1-ch-side{padding:12px 10px;display:grid;gap:8px;justify-items:center;align-content:start;border-right:1px dashed var(--line-2);background:linear-gradient(180deg,var(--acc-soft),transparent 75%)}\n.s1-ch-ava{width:64px;height:82px;border-radius:8px;display:grid;place-items:center;font-family:var(--f-serif);font-size:24px;font-weight:900;color:var(--acc-2);background:var(--bg-3);border:1px solid var(--line-2)}\n.s1-ch-main{padding:12px 13px;display:grid;gap:9px;min-width:0}\n.s1-fn{display:grid;grid-template-columns:repeat(auto-fill,minmax(138px,1fr));gap:8px}\n.s1-fn.is-2{grid-template-columns:1fr 1fr}\n.s1-scale{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}\n@container (max-width:620px){\n  .s1-stats{grid-template-columns:1fr 1fr}\n  .s1-stats> :first-child{grid-column:1/-1}\n  .s1-scale{grid-template-columns:1fr}\n  .s1-ch{grid-template-columns:74px 1fr}\n  .s1-ch-ava{width:54px;height:70px}\n}\n@container (max-width:440px){\n  .s1-body{padding:12px}\n  .th .k-ch-bars{grid-template-columns:1fr;gap:7px}\n  .s1-id{padding:12px}\n  .s1-tab{padding:8px 8px 10px;gap:5px;font-size:12px;letter-spacing:.06em}\n}\n/* ══════════════════════ 氛围层：纸纹 / 金尘 / 顶线 / 落樱 ══════════════════════ */\n.oa,.ob,.oc,.s1,.s2,.s3,.s4{background-color:var(--bg-1);background-image:var(--tex)}\n.sb{position:relative}\n.sb::before{content:\"\";position:absolute;left:0;right:0;top:0;height:2px;z-index:3;pointer-events:none;opacity:.85;background:linear-gradient(90deg,transparent,var(--acc) 20%,var(--acc-3) 50%,var(--acc) 80%,transparent);background-size:200% 100%;animation:kLine 6s ease-in-out infinite}\n.s1-id{position:relative}\n.s1-id::before,.s1-id::after{content:\"\";position:absolute;width:13px;height:13px;border:1px solid var(--line-3);opacity:.65;pointer-events:none}\n.s1-id::before{right:9px;top:9px;border-left:0;border-bottom:0}\n.s1-id::after{right:9px;bottom:9px;border-left:0;border-top:0}\n.oa-cover>*{position:relative;z-index:1}\n.oa-cover>.oa-petals,.oa-cover>.oa-wm{position:absolute;z-index:0}\n.oa-petals{inset:0;overflow:hidden;pointer-events:none}\n.oa-petal{position:absolute;top:-24px;border-radius:70% 0 70% 0;background:var(--sakura);opacity:0;animation:kPetal linear infinite}\n.oa-wm{right:-56px;bottom:-64px;opacity:.07;transform:rotate(-14deg);pointer-events:none}\n.oa-wm .k-sakura{width:300px;height:300px}\n\n/* 运行环境适配：酒馆楼层内、两套主题、固定高度滚动 */\n#haru-status-host{position:relative;margin:10px 0 6px;width:100%;box-sizing:border-box;height:420px;overflow:hidden;border-radius:14px;padding:0;background:transparent;border:0;box-shadow:none;font-family:system-ui,-apple-system,\"Noto Sans SC\",\"Microsoft YaHei\",sans-serif;color:var(--ink,#f0e6d2)}\n#haru-status-host .th{container-type:inline-size;height:100%;display:flex;flex-direction:column;border-radius:14px;overflow:hidden;box-shadow:0 14px 34px rgba(0,0,0,.38);text-align:left;line-height:1.6}\n#haru-status-host .th.sb.s1{height:100%;display:flex;flex-direction:column;min-height:0}\n#haru-status-host .s1-tabs{flex:0 0 auto}\n#haru-status-host .s1-body{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden}\n#haru-status-host .s1-body.is-map{overflow:hidden;padding:0;display:flex;flex-direction:column}\n#haru-status-host .s1-body.is-map .sb-page{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}\n#haru-status-host .s1-body.is-map .hb-map-page{flex:1 1 auto;min-height:0;width:100%;height:auto;margin:0;overflow:hidden;background:transparent;position:relative}\n#haru-status-host .th .k-metric{display:grid;gap:0;min-width:0}\n#haru-status-host .th .s1-ch-ava{overflow:hidden}\n#haru-status-host .th .s1-ch-ava img{width:100%;height:100%;object-fit:cover;display:block;border-radius:7px}\n#haru-status-host .th .k-fn[data-hb-act].is-off{opacity:.72}\n#haru-status-host .th .k-fn[data-hb-act].is-off .k-fn-st{color:var(--dim)}\n#haru-status-host .th .k-gal{color:var(--ink-2)}\n#haru-status-host .th button{text-shadow:none}\n#haru-status-host .th .hb-empty{padding:18px 8px;text-align:center;font-size:11.5px;color:var(--dim);border:1px dashed var(--line);border-radius:var(--rm)}\n#haru-status-host .s1-tab.hb-new{color:#ff5f5f !important;text-shadow:0 0 7px rgba(255,70,70,.95),0 0 14px rgba(255,40,40,.55) !important;animation:hbNewGlow 1.5s ease-in-out infinite}\n#haru-status-host .s1-tab.hb-new.is-on{color:#ff5f5f !important}\n@keyframes hbNewGlow{0%,100%{filter:drop-shadow(0 0 1px rgba(255,60,60,.5))}50%{filter:drop-shadow(0 0 6px rgba(255,60,60,.95))}}\nbody.haru-skin-white #haru-status-host .th{\n  --bg-1:#fbf7ee;--bg-2:#fffdf7;--bg-3:#f4ecdb;--bg-4:#e9dfc8;\n  --line:#e2d4b7;--line-2:#cdb98e;--line-3:#b08a45;\n  --ink:#1a1610;--ink-2:#3a2f20;--muted:#6f5f47;--dim:#978769;\n  --acc:#8a6a2f;--acc-2:#6b4f1f;--acc-3:#b08a45;--acc-soft:rgba(176,138,69,.10);--acc-soft2:rgba(176,138,69,.20);\n  --btn-a:#d3b06a;--btn-b:#a8822f;--on-acc:#fffaf0;\n  --pink:#b4506f;--pink-soft:rgba(180,80,111,.12);--violet:#6a4aa8;--violet-soft:rgba(106,74,168,.12);--green:#3f7a4a;--green-soft:rgba(63,122,74,.12);\n  --shadow:inset 0 1px 0 rgba(255,255,255,.85),0 6px 18px rgba(96,74,30,.10);\n  --shadow-2:0 14px 34px rgba(70,50,20,.18);\n  --map-bg:#fbf7ee;--map-grid:rgba(138,106,47,.09);--map-edge:rgba(138,106,47,.36);--map-node:#fffdf7;--map-stroke:#8a6a2f;--map-lab:#3a2f20;\n  --tk-shadow:rgba(96,74,30,.18);\n  --sakura:#d98aa6;--sakura-in:#fff;--sakura-core:#c9a55a;\n  --tex:repeating-linear-gradient(0deg,rgba(120,90,40,.024) 0 1px,transparent 1px 3px),repeating-linear-gradient(90deg,rgba(120,90,40,.018) 0 1px,transparent 1px 4px);\n  border:1px solid var(--line-2)}\nbody.haru-skin-white #haru-status-host .th.sb.s1{box-shadow:0 14px 34px rgba(70,50,20,.18)}\nbody.haru-skin-white #chat .mes #haru-status-host{background:transparent !important;border:0 !important;box-shadow:none !important;padding:0 !important;border-radius:14px !important;color:var(--ink) !important}\nbody.haru-skin-white #haru-status-host .s1-tab.hb-new{color:#b3261e !important;text-shadow:0 0 6px rgba(179,38,30,.45) !important}\n";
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
'#' + HOST_ID + '.hb-map-tall{height:620px !important;}',
'#' + HOST_ID + ' .hb-deduce{font-size:12px;line-height:1.75;color:var(--ink-2,#e6d7b4);white-space:normal;word-break:break-word;padding:2px 2px 6px;}',
'#' + HOST_ID + ' .hb-deduce-page{min-height:100%;overflow:visible;}',
'#' + HOST_ID + ' #th-deduce-panel{position:relative !important;right:auto !important;top:auto !important;width:100% !important;max-width:100% !important;max-height:none !important;height:auto !important;overflow:visible !important;border:0 !important;border-radius:0 !important;box-shadow:none !important;}',
'#' + HOST_ID + ' #th-deduce-panel{background:#171410 !important;color:#e6d7b4 !important;border:1px solid rgba(200,164,92,.38) !important;border-radius:10px !important;padding:10px 12px !important;font-size:12px !important;line-height:1.65 !important;}',
'#' + HOST_ID + ' #th-deduce-panel h4{margin:12px 0 8px !important;padding:7px 10px !important;background:linear-gradient(90deg,#2a2318,#1d1912) !important;border-left:3px solid #c8a45c !important;border-radius:4px !important;color:#e8cd96 !important;font-size:13px !important;letter-spacing:1px !important;}',
'#' + HOST_ID + ' #th-deduce-panel .th-deduce-card{background:#211d16 !important;border:1px solid rgba(200,164,92,.28) !important;border-radius:8px !important;padding:8px 10px !important;margin:8px 0 !important;}',
'#' + HOST_ID + ' #th-deduce-panel .th-deduce-card h4{background:transparent !important;border-left:0 !important;border-bottom:1px dashed rgba(200,164,92,.28) !important;padding:0 0 6px !important;margin:0 0 6px !important;}',
'#' + HOST_ID + ' #th-deduce-panel .row{display:flex !important;gap:8px !important;align-items:center !important;flex-wrap:wrap !important;margin:5px 0 !important;}',
'#' + HOST_ID + ' #th-deduce-panel label,#haru-status-host #th-deduce-panel .th-deduce-help,#haru-status-host #th-deduce-panel .th-deduce-note{color:#b3a68c !important;}',
'#' + HOST_ID + ' #th-deduce-panel input,#haru-status-host #th-deduce-panel textarea,#haru-status-host #th-deduce-panel select{background:#120f0b !important;color:#f0e6d2 !important;border:1px solid rgba(200,164,92,.35) !important;border-radius:6px !important;padding:4px 8px !important;}',
'#' + HOST_ID + ' #th-deduce-panel button{background:linear-gradient(160deg,#2a2318,#1d1912) !important;color:#e8cd96 !important;border:1px solid rgba(200,164,92,.45) !important;border-radius:6px !important;padding:4px 10px !important;font-weight:700 !important;}',
'#' + HOST_ID + ' #th-deduce-panel button:hover{background:#332a1c !important;border-color:#c8a45c !important;}',
/* 白纸主题：米纸卡片 + 深墨字 + 金线 */
'body.haru-skin-white #haru-status-host #th-deduce-panel{background:#fbf7ee !important;color:#2b2418 !important;border:2px solid #2b2b2b !important;box-shadow:3px 3px 0 rgba(0,0,0,.18) !important;}',
'body.haru-skin-white #haru-status-host #th-deduce-panel h4{background:#efe4cf !important;color:#5a3f16 !important;border-left:3px solid #b08a45 !important;}',
'body.haru-skin-white #haru-status-host #th-deduce-panel .th-deduce-card{background:#f6efe2 !important;border-color:#d8c8a8 !important;}',
'body.haru-skin-white #haru-status-host #th-deduce-panel label,body.haru-skin-white #haru-status-host #th-deduce-panel .th-deduce-help,body.haru-skin-white #haru-status-host #th-deduce-panel .th-deduce-note{color:#6b5a42 !important;}',
'body.haru-skin-white #haru-status-host #th-deduce-panel input,body.haru-skin-white #haru-status-host #th-deduce-panel textarea,body.haru-skin-white #haru-status-host #th-deduce-panel select{background:#fffdf8 !important;color:#2b2418 !important;border-color:#d8c8a8 !important;}',
'body.haru-skin-white #haru-status-host #th-deduce-panel button{background:#f6efe2 !important;color:#2b2418 !important;border-color:#c9b48a !important;}',
'body.haru-skin-white #haru-status-host #th-gal-mapmodal .th-map-node,body.haru-skin-white #haru-status-host #th-gal-mapmodal .th-map-node .t,body.haru-skin-white #haru-status-host #th-gal-mapmodal .th-map-head,body.haru-skin-white #haru-status-host #th-gal-mapmodal .th-map-tab,body.haru-skin-white #haru-status-host #th-gal-mapmodal .th-map-title,body.haru-skin-white #haru-status-host #th-gal-mapmodal .th-map-sub,body.haru-skin-white #haru-status-host #th-gal-mapmodal .th-map-foot,body.haru-skin-white #haru-status-host #th-gal-mapmodal .th-map-area-name{color:#111111 !important;}',
'#' + HOST_ID + ' #th-gal-mapmodal{position:relative !important;inset:auto !important;width:100% !important;height:100% !important;z-index:auto !important;background:transparent !important;display:flex !important;}',
'#' + HOST_ID + ' #th-gal-mapmodal .th-map-box{width:100% !important;height:100% !important;}',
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
  var GOLD_PIXEL_CSS = "";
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
      if (!GOLD_PIXEL_CSS) { if (_gp && _gp.parentNode) _gp.parentNode.removeChild(_gp); }
      else if (!_gp) {
        _gp = d.createElement('style');
        _gp.id = 'haru-status-gold-pixel';
        _gp.textContent = GOLD_PIXEL_CSS;
        (d.head || d.documentElement).appendChild(_gp);
      } else { _gp.textContent = GOLD_PIXEL_CSS; }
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

  var K_ICO = {
    user: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
    users: '<path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.2a3.5 3.5 0 0 1 0 6.6"/><path d="M17.6 13.7A6.5 6.5 0 0 1 21.5 20"/>',
    map: '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/>',
    spark: '<path d="M11 3.5 12.8 8.2 17.5 10l-4.7 1.8L11 16.5 9.2 11.8 4.5 10l4.7-1.8L11 3.5Z"/><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8Z"/>',
    tag: '<path d="M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1a2 2 0 0 1 1.4.6l6.4 6.4a2 2 0 0 1 0 2.8l-6.1 6.1a2 2 0 0 1-2.8 0L4.1 13.9a2 2 0 0 1-.6-1.3Z"/><circle cx="8" cy="8" r="1.4"/>',
    sliders: '<path d="M4 7h9"/><path d="M17 7h3"/><circle cx="15" cy="7" r="2"/><path d="M4 17h3"/><path d="M11 17h9"/><circle cx="9" cy="17" r="2"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
    cloud: '<path d="M7 18a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17 9.5a4.25 4.25 0 0 1 0 8.5H7Z"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    flag: '<path d="M5 21V4M5 5h11l-1.6 3.2L16 11.4H5"/>',
    game: '<path d="M7 8h10a5 5 0 0 1 5 5v1.5A3.5 3.5 0 0 1 15.5 17l-1.2-1.6H9.7L8.5 17A3.5 3.5 0 0 1 2 14.5V13a5 5 0 0 1 5-5Z"/><path d="M7 11v3M5.5 12.5h3"/><circle cx="15.5" cy="11.5" r=".9"/><circle cx="17.5" cy="13.5" r=".9"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    here: '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>'
  };
  function ico(k) {
    return '<svg class="k-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (K_ICO[k] || '') + '</svg>';
  }
  function firstChar(n) { return esc(String(n || '').charAt(0)); }
  function pctOf(v, max) {
    var m = Number(max) || 100, n = Number(v);
    if (isNaN(n)) n = 0;
    return Math.max(0, Math.min(100, Math.round(n / m * 100)));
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

    var subs = [];
    if (page_) subs.push(esc(page_) + ' 岁');
    if (pchar) subs.push(esc(pchar));
    if (plook) subs.push(esc(plook));

    var chips = [];
    if (t['第几天'] != null && t['第几天'] !== '') chips.push('<span class="k-chip">' + ico('cal') + '第 <b>' + esc(t['第几天']) + '</b> 天</span>');
    if (g['季节']) chips.push('<span class="k-chip">' + ico('sun') + '<b>' + esc(g['季节']) + '</b></span>');
    if (g['天气']) chips.push('<span class="k-chip">' + ico('cloud') + esc(g['天气']) + '</span>');
    var _dt = [];
    if (t['月份'] != null) _dt.push('<b>' + esc(t['月份']) + '/' + esc(t['日期']) + '</b>');
    if (t['精确时间']) _dt.push(esc(t['精确时间']));
    if (_dt.length) chips.push('<span class="k-chip">' + ico('clock') + _dt.join(' ') + '</span>');
    if (g['当前篇章']) chips.push('<span class="k-chip">' + ico('flag') + '<b>' + esc(g['当前篇章']) + '</b></span>');

    var energyRaw = (p['精力值'] == null ? 0 : p['精力值']);
    var energyPct = pctOf(energyRaw, 100);
    var moneyRaw = (p['零花钱'] == null ? 0 : p['零花钱']);

    var h = '<div class="s1-id k-card k-anim">'
      + '<div class="s1-ava">' + firstChar(pname) + '</div>'
      + '<div class="s1-id-main">'
      + '<div class="s1-name">' + esc(pname) + '</div>'
      + (subs.length ? '<div class="s1-sub">' + subs.join(' · ') + '</div>' : '')
      + (chips.length ? '<div class="s1-chips">' + chips.join('') + '</div>' : '')
      + '</div></div>';

    h += '<div class="s1-stats">'
      + '<div class="k-cell"><div class="k-k">精力</div><div class="k-v">' + esc(energyRaw) + '<small> / 100</small></div><div class="k-bar is-green"><i style="width:' + energyPct + '%"></i></div></div>'
      + '<div class="k-cell"><div class="k-k">当前地点</div><div class="k-v">' + esc(loc || '—') + '</div></div>'
      + '<div class="k-cell"><div class="k-k">零花钱</div><div class="k-v">¥' + esc(moneyRaw) + '</div></div>'
      + '</div>';
    h += pageBag(sd);
    return h;
  }

  function pageChars(sd) {
    var tbl = sd['主要角色列表'] || {};
    var names = Object.keys(tbl);
    var _kusTbl = sd['苦主列表'] || {};
    var _kusNames = Object.keys(_kusTbl);
    var h = '<div class="k-sect"><b>人物</b><em>' + names.length + ' 人</em></div>';
    if (!names.length && !_kusNames.length) return h + '<div class="k-empty">还没有角色</div>';
    if (!names.length) h += '<div class="k-empty">还没有主要角色</div>';
    var stFn = pickFn('__thStandingUrl');
    var _stData = {}; try { _stData = pickFn('__KXQ_GALLERY_URLS') || {}; } catch (eSd) {}
    for (var i = 0; i < names.length; i++) {
      var n = names[i], c = tbl[n] || {};
      var on = c['在场状态'] === true;
      var pic = '';
      try { if (typeof stFn === 'function') pic = String(stFn(n) || ''); } catch (eP) {}
      var mind = (c['心里话'] != null ? String(c['心里话']) : '');
      var detail = (c['具体正在做'] != null ? String(c['具体正在做']) : '');
      h += '<div class="s1-ch k-card k-anim" style="--i:' + i + '">'
        + '<div class="s1-ch-side">'
        + '<div class="s1-ch-ava">' + (pic ? '<img src="' + esc(pic) + '" loading="lazy" referrerpolicy="no-referrer" alt=""' + (/sleep_a/.test(pic) ? ' style="object-position:' + ({结衣:'18% 35%',莉音:'50% 25%',美雪:'82% 25%'}[n] || 'center') + '"' : '') + '>' : firstChar(n)) + '</div>'
        + '<span class="k-pill' + (on ? '' : ' is-off') + '">' + (on ? '在场' : '不在场') + '</span>'
        + '</div>'
        + '<div class="s1-ch-main">'
        + '<div class="k-ch-h"><div class="k-ch-n">' + esc(n) + '</div>'
        + (_stData[n] ? '<button type="button" class="k-mini" data-hb-act="stand:' + esc(n) + '">立绘</button>' : '')
        + '</div>'
        + '<div class="k-ch-tags">'
        + '<span class="k-tag"><i>地点</i>' + esc(c['地点'] || '—') + '</span>'
        + (c['正在做'] ? '<span class="k-tag"><i>正在做</i>' + esc(c['正在做']) + '</span>' : '')
        + '<span class="k-tag"><i>服装</i>' + esc(c['服装'] || '便服') + '</span>'
        + '<span class="k-tag"><i>服装状态</i>' + esc(c['服装状态'] || '不漏') + '</span>'
        + '<span class="k-tag"><i>状态</i>' + esc(c['角色状态'] || '正常') + '</span>'
        + '</div>'
        + '<div class="k-ch-bars">'
        + '<div class="k-metric" style="--i:0"><div class="k-metric-h"><span>好感</span><b>' + esc(c['好感度'] == null ? 0 : c['好感度']) + '</b></div><div class="k-bar is-pink"><i style="width:' + pctOf(c['好感度'], 100) + '%"></i></div></div>'
        + '<div class="k-metric" style="--i:1"><div class="k-metric-h"><span>恶堕</span><b>' + esc(c['恶堕值'] == null ? 0 : c['恶堕值']) + '</b></div><div class="k-bar is-violet"><i style="width:' + pctOf(c['恶堕值'], 100) + '%"></i></div></div>'
        + '<div class="k-metric" style="--i:2"><div class="k-metric-h"><span>警惕</span><b>' + esc(c['警惕值'] == null ? 0 : c['警惕值']) + '</b></div><div class="k-bar"><i style="width:' + pctOf(c['警惕值'], 100) + '%"></i></div></div>'
        + '</div>'
        + (mind.trim() ? '<div class="k-quote">' + esc(mind) + '</div>' : '')
        + (detail ? '<div class="k-foot">' + esc(detail) + '</div>' : '')
        + '</div></div>';
    }
    if (_kusNames.length) {
      h += '<div class="k-sect" style="margin-top:4px"><b>苦主</b><em>' + _kusNames.length + ' 人</em></div>';
      for (var ki = 0; ki < _kusNames.length; ki++) {
        var kn = _kusNames[ki], kc = _kusTbl[kn] || {};
        var kon = kc['在场状态'] === true;
        var kmind = (kc['心里话'] != null ? String(kc['心里话']) : '');
        var kdetail = (kc['具体正在做'] != null ? String(kc['具体正在做']) : '');
        h += '<div class="k-card k-anim" style="padding:11px 13px;display:grid;gap:8px;--i:' + (names.length + ki) + '">'
          + '<div class="k-ch-h"><div class="k-ch-n">' + esc(kn) + '</div>'
          + '<span class="k-pill' + (kon ? '' : ' is-off') + '" style="margin-left:auto">' + (kon ? '在场' : '不在场') + '</span></div>'
          + '<div class="k-ch-tags">'
          + '<span class="k-tag"><i>地点</i>' + esc(kc['地点'] || '—') + '</span>'
          + (kc['心理阶段'] ? '<span class="k-tag"><i>阶段</i>' + esc(kc['心理阶段']) + '</span>' : '')
          + (kc['正在做'] ? '<span class="k-tag"><i>正在做</i>' + esc(kc['正在做']) + '</span>' : '')
          + '</div>'
          + (kmind.trim() ? '<div class="k-quote">' + esc(kmind) + '</div>' : '')
          + (kdetail ? '<div class="k-foot">' + esc(kdetail) + '</div>' : '')
          + '</div>';
      }
    }
    return h;
  }

  function pageBag(sd) {
    var p = sd['主角信息'] || {};
    var bag = p['背包'] || {};
    var keys = Object.keys(bag);
    var h = '<div class="k-sect"><b>背包</b><em>' + keys.length + ' 件</em></div>';
    if (!keys.length) return h + '<div class="k-empty">背包是空的</div>';
    h += '<div class="s1-bag">';
    for (var i = 0; i < keys.length; i++) {
      var it = bag[keys[i]] || {};
      h += '<div class="k-item"><div class="k-item-n">' + esc(keys[i]) + '</div>'
        + '<div class="k-item-d">' + esc(typeof it === 'object' ? (it['用途'] || it['物品名'] || '') : it) + '</div>'
        + '<span class="k-item-q">×' + esc(typeof it === 'object' ? (it['数量'] || 1) : 1) + '</span></div>';
    }
    return h + '</div>';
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
      edgePairs = [["姑姑家·玄关","姑姑家·客厅"],["姑姑家·客厅","姑姑家·厨房"],["姑姑家·客厅","结衣的房间"],["姑姑家·客厅","莉音的房间"],["姑姑家·客厅","姑姑家·主卧"],["姑姑家·客厅","姑姑家·更衣室"],["姑姑家·客厅","姑姑家·厕所"],["姑姑家·客厅","姑姑家·浴室"],["姑姑家·玄关","山上"],["山上","山上·山腰"],["山上·山腰","山上·山顶"],["姑姑家·玄关","河边"],["姑姑家·玄关","公园"],["姑姑家·玄关","学校"],["学校","学校·教室"],["学校","学校·保健室"],["学校","学校·操场"],["学校·操场","体育仓库"],["姑姑家·玄关","商店门口"],["商店门口","商店"],["商店","商店·里间"],["姑姑家·玄关","海边"],["海边","海边·礁石"]];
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
    var _isHot = false;
    try { _isHot = !!(window.__TH_LOADER_PRESENT__ || (window.top && window.top.__TH_LOADER_PRESENT__)); } catch (eHT) {}
    var typeTxt = _isHot ? '热更版（stable）' : '本地版（非热更）';
    var h = '<div class="k-sect"><b>版本</b><em>版本与变量</em></div><div class="k-rows">';
    h += '<div class="k-row"><b>版本类型</b><span><em class="k-badge">' + typeTxt + '</em></span></div>';
    h += '<div class="k-row"><b>卡版本</b><span>' + esc(card || '—') + '</span></div>';
    h += '<div class="k-row"><b>世界书</b><span>' + esc(wb || '—') + '</span></div>';
    h += '<div class="k-row"><b>运行中</b><span>' + esc(run || '—') + '</span></div>';
    h += '<div class="k-row"><b>线上版本</b><span>' + esc(live || '（读取中…）') + '</span></div>';
    h += '</div>';
    return h;
  }

  function pageFunc() {
    var tools = [
      ['变量自愈', '愈', 'heal'],
      ['历史楼层', '史', 'floors'],
      ['修改器', '改', 'cheat'],
      ['回忆', '忆', 'recall'],
      ['后台推演', '演', 'deduce'],
      ['立绘图鉴', '绘', 'stands'],
      ['插图管理器', '图', 'illumgr']
    ];
    var sws = [
      ['插图屏蔽', '屏', 'illblk'],
      ['正文美化', '文', 'skin'],
      ['气泡头像美化', '泡', 'bubble'],
      ['白纸美化', '纸', 'skinwhite']
    ];
    var h = '<div class="k-sect"><b>工具</b><em>' + tools.length + ' 项</em></div><div class="s1-fn">';
    for (var i = 0; i < tools.length; i++) {
      h += '<button type="button" class="k-fn" data-hb-act="' + tools[i][2] + '"><span class="k-seal">' + tools[i][1] + '</span>' + tools[i][0] + '</button>';
    }
    h += '</div><div class="k-sect"><b>美化</b><em>' + sws.length + ' 项开关</em></div><div class="s1-fn is-2">';
    for (var j = 0; j < sws.length; j++) {
      var act = sws[j][2], on = true, st = '';
      if (act === 'skin') {
        var off = false; try { off = localStorage.getItem('haru_no_skin') === '1'; } catch (eS) {}
        on = !off;
      } else if (act === 'bubble') {
        var off2 = false; try { off2 = localStorage.getItem('haru_no_bubble') === '1'; } catch (eB) {}
        on = !off2;
      } else if (act === 'skinwhite') {
        var wv = 'white'; try { wv = localStorage.getItem('haru_skin_variant') || 'white'; } catch (eW) {}
        on = (wv === 'white'); st = on ? '白纸' : '暗金';
      } else if (act === 'illblk') {
        var bi = false; try { bi = localStorage.getItem('SPR_ILLUST_BLOCK') === '1'; } catch (eI) {}
        on = !bi; st = bi ? '屏蔽' : '显示';
      }
      h += '<button type="button" class="k-fn' + (on ? ' is-on' : ' is-off') + '" data-hb-act="' + act + '"><span class="k-seal">' + sws[j][1] + '</span>' + sws[j][0]
        + '<span class="k-fn-r">' + (st ? '<span class="k-fn-st">' + st + '</span>' : '') + '<span class="k-sw"></span></span></button>';
    }
    h += '</div><div class="k-sect"><b>显示比例</b><em>三项独立缩放</em></div><div class="s1-scale">';
    var scales = [
      ['ava', '正文头像', 'th_ava_scale'],
      ['illu', '正文插图', 'th_illu_scale'],
      ['stand', '正文立绘', 'th_stand_scale']
    ];
    for (var k = 0; k < scales.length; k++) {
      var v = Math.round(getScale(scales[k][2]) * 100);
      h += '<div class="k-step"><span>' + scales[k][1] + '</span><div class="k-step-ctl">'
        + '<button type="button" data-hb-act="' + scales[k][0] + '-" title="缩小">－</button>'
        + '<b>' + v + '%</b>'
        + '<button type="button" data-hb-act="' + scales[k][0] + '+" title="放大">＋</button>'
        + '</div></div>';
    }
    h += '</div>';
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
    if (isSummerWork()) return '<div class="k-sect"><b>后台推演</b></div><div class="k-empty">后台推演在《夏日狂想曲》中不生效。</div>';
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

  function updateTabIndicator(host) {
    try {
      var wrap = host && host.querySelector('.s1-tabs');
      var active = wrap && wrap.querySelector('.s1-tab.is-on');
      var ind = wrap && wrap.querySelector('.s1-ind');
      if (!wrap || !active || !ind) return;
      ind.style.width = active.offsetWidth + 'px';
      ind.style.transform = 'translateX(' + active.offsetLeft + 'px)';
    } catch (eInd) {}
  }

  function render(force) {
    try {
      ensureStyle();
      injectTextSkin();
      if (!force && Date.now() < state.busyUntil) return;
      var sd = readSD();
      var host = ensureHost();
      if (!host) return;
      if (!host.firstChild) state.lastSig = '';
      var isNew = readVerNew();
      var _chatN = 0; try { var _st0 = (TOP && TOP.SillyTavern) || window.SillyTavern; var _ctx0 = _st0 && _st0.getContext ? _st0.getContext() : null; _chatN = _ctx0 && _ctx0.chat ? _ctx0.chat.length : 0; } catch (eCn) {}
      var sig = JSON.stringify([state.tab, isNew, sd['主角信息'], sd['主要角色列表'], sd['背包'], sd['时间'], sd['全局'], _chatN, LIVE.text, LIVE.seq]);
      if (!force && sig === state.lastSig) return;
      state.lastSig = sig;
      var oldBody = host.querySelector('.hb-body');
      var keepTop = oldBody ? oldBody.scrollTop : 0;
      var TAB_ICONS = ['user', 'users', 'map', 'spark', 'tag', 'sliders'];
      var tabs = '<div class="s1-tabs">';
      tabs += '<span class="s1-ind"></span>';
      for (var i = 0; i < TABS.length; i++) {
        var cls = 'hb-tab s1-tab';
        if (i === state.tab) cls += ' is-on';
        if (i === 4 && isNew) cls += ' hb-new';
        tabs += '<button type="button" class="' + cls + '" data-hb-tab="' + i + '"'
          + (i === 4 && isNew ? ' title="有新版本可用"' : '') + '>' + ico(TAB_ICONS[i] || 'tag') + TABS[i] + '</button>';
      }
      tabs += '</div>';
      try {
        var _dp0 = doc().getElementById('th-deduce-panel');
        if (_dp0 && host.contains(_dp0)) deduceHolder().appendChild(_dp0);
      } catch (eDpHold) {}
      try {
        var _mp0 = doc().getElementById('th-gal-mapmodal');
        if (_mp0 && host.contains(_mp0)) mapHolder().appendChild(_mp0);
      } catch (eMapHold) {}
      var bodyCls = 's1-body hb-body' + (state.tab === 2 ? ' is-map' : state.tab === 3 ? ' is-deduce' : '');
      host.innerHTML = '<div class="th th-gold sb s1">' + tabs + '<div class="' + bodyCls + '"><div class="sb-page">' + renderTab(sd) + '</div></div></div>';
      try { host.classList.toggle('hb-map-tall', state.tab === 2); } catch (eMapTall) {}
      try { updateTabIndicator(host); } catch (eInd2) {}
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
    /* 状态栏内左右滑动不触发酒馆翻页：swiped-events 在 document 上派发 swiped-left/right，
       RossAscends-mods 监听后切 .swipe_left/.swipe_right；在 document 捕获阶段拦掉来自状态栏的事件。 */
    try {
      if (TOP.__haruStatusSwipeGuardFn) {
        d0.removeEventListener('swiped-left', TOP.__haruStatusSwipeGuardFn, true);
        d0.removeEventListener('swiped-right', TOP.__haruStatusSwipeGuardFn, true);
      }
    } catch (eSGRm) {}
    try {
      var _swGuard = function (ev) {
        try {
          var t = ev && ev.target;
          if (t && t.closest && t.closest('#' + HOST_ID)) {
            ev.stopImmediatePropagation();
            ev.stopPropagation();
          }
        } catch (eGS) {}
      };
      d0.addEventListener('swiped-left', _swGuard, true);
      d0.addEventListener('swiped-right', _swGuard, true);
      TOP.__haruStatusSwipeGuardFn = _swGuard;
    } catch (eSGAdd) {}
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
