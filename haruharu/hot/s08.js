(function registerGame(id,work,run){
  const H=window.top||window;
  const mode=(H.location.hash.match(/#sprmode=(game|text)/i)||[])[1]||H.localStorage.getItem('SPR_UI_MODE')||H.localStorage.getItem('SPR_UNIFIED_MODE')||'game';
  if(mode==='text'){
    run({
      active:true,
      on:(n,...args)=>n.addEventListener(...args),observe:(C,f)=>new C(f),listen:(f,...args)=>f(...args),
      setTimeout:window.setTimeout.bind(window),clearTimeout:window.clearTimeout.bind(window),
      setInterval:window.setInterval.bind(window),clearInterval:window.clearInterval.bind(window)
    });
    return
  }
  const modules=H.__kxqGameModules||(H.__kxqGameModules=new Map());
  const m={id,work,run,core:id===2||id===15,frame:window,life:null};
  modules.get(id)?.life?.stop();
  modules.set(id,m);
  window.addEventListener('pagehide',()=>{if(modules.get(id)===m){m.life?.stop();modules.delete(id)}},{once:true});
  if(H.__kxqMountModule)H.__kxqMountModule(m)
})(8,"summer",function(kxqLife){
const {setInterval,clearInterval,setTimeout,clearTimeout}=kxqLife;
/* ============================================================
   《09-头像对白渲染 · v10》
   把正文里的 `{人物名}「对白」` 渲染成「左侧头像 + 姓名 + 右侧气泡」。

   设计约束（Administrator 2026-10-27 定）：
   1. **只做头像对话框**，不搬同层版那套 49KB 的 Galgame 全屏壳。
      那套要接管视口、盖住状态栏、和本卡的插图正则抢控制权。
   2. **就地替换每条对白**：正文里每个 {名}「话」 原地变成一条对话框，
      旁白段落照旧是自然段落，不抽到别处、不重排原顺序。
   3. **头像是立绘的上半部分**：立绘画像本身是 1:2 左右的半身透明 PNG，
      人物头部在顶部约 20% 处。头像框用 object-fit:cover +
      object-position:top 裁顶部正方形，脸正好在框里。
   4. **苦主（男性）不上头像**，只显示姓名牌 —— 同层版里那 9 位苦主
      共用两张普通照片，裁成方形头像会很怪，且 4 人同脸。
      （女角名单见 AVATAR_OK，其余一律只显名字。）

   实现要点：
   - 纯 DOM 后处理，不改 message 数据，不动 MVU，不碰 statusbar。
   - 幂等：给处理过的节点打 data-thdl="1"，重复扫描不会套娃。
   - 流式安全：只在 message 文本稳定后渲染；生成中先跳过，
     免得把半句话渲染成对话框再重排（会看到文字跳）。
   - 认不出的人名不渲染成对话框，原样保留（宁可不动，不可改错）。
   ============================================================ */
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
var kxqRoute=(function route(H){
 // Only look at data belonging to the current chat. A blank title has schema defaults, not a selected story.
 function read(){
   let c={};try{c=H.SillyTavern.getContext()}catch(_){}
   const ch=(c.characters||[])[c.characterId]||{}, id=c.chatId||(typeof c.getCurrentChatId==='function'&&c.getCurrentChatId())||c.chatMetadata?.chat_id||c.chat_metadata?.chat_id||ch.chat||'';
   const effId=id||((ch.avatar||c.characterId!==undefined)?'__pending__':'');
   const key=effId?'KXQ.work.1/'+JSON.stringify([ch.avatar||c.characterId||'',effId]):'';
   const a=c.chat||[], last=a[a.length-1], first=a[0]?.mes||'';
   const isBlankZero=a.length<=1&&(!a.length||/【开局(?:\s*[·・][^】]*)?】|请在标题界面/.test(first));
   const startDone=!!(c.chatMetadata?.variables?.thStartDone||c.chat_metadata?.variables?.thStartDone);
   let chosen='',saved='';
   try{if(key)chosen=H.localStorage.getItem(key)||''}catch(_){}
   if(!chosen&&H.__kxqMemChoice&&H.__kxqMemChoice.key===key)chosen=H.__kxqMemChoice.work||'';
   function story(v){
     const sd=v?.stat_data;if(!sd)return '';
     const list=sd.主要角色列表||{}, arc=sd.全局?.当前篇章, loc=sd.主角信息?.地点;
     if(a.length<=1&&(!loc||loc==='开场白')&&/【开局(?:\s*[·・][^】]*)?】|请在标题界面/.test(first))return '';if(list.结衣||list.莉音||list.美雪||/^(姑姑家·|莉音的房间|结衣的房间)/.test(loc))return 'summer';
     if(list.白坂结奈||list.神代凛音||list.神谷奈绪)return 'spring';
     if(a.length>1||loc&&loc!=='开场白'){
       if(arc==='夏日乡间'&&sd.全局?.作品模式==='原作'||arc==='村子')return 'summer';
       if(/^(公寓|神社|夏越村)$/.test(arc))return 'spring';
       if(sd.全局?.作品模式)return sd.全局.作品模式==='原作'?'summer':'spring'
     }
     return ''
   }
   function savedProgress(){
 const played=a.some((m,i)=>i>0&&m&&!m.is_system&&!m.is_user&&m.role!=='user'&&String(m.mes||'').trim());
 const cv=c.chatMetadata?.variables||c.chat_metadata?.variables;
 if(!a.length||isBlankZero&&!startDone)return {};
 function accept(v){
   const s=v?.stat_data,place=String(s?.主角信息?.地点||'').trim();
   if(!s||!s.全局||!place||place==='开场白'||place==='未知地点')return;
   const work=story(v);if(work)return {saved:work,snapshot:s};
 }
 for(let n=a.length-1,nai=0;n>=0&&nai<8;n--){
   const m=a[n];if(!m||m.is_user||m.is_system||m.role==='user')continue;
   nai++;const v=m.variables,slot=m.swipe_id??0;
   const hit=accept(Array.isArray(v)?v[slot]:v);
   if(hit)return {...hit,played};
 }
 return { ...accept(cv),played };
}
   const progress=savedProgress();
if(!(isBlankZero&&!startDone)){
     const v=last?.variables;
     saved=progress.saved||story(Array.isArray(v)?v[last.swipe_id||0]:v)||story(c.chatMetadata?.variables||c.chat_metadata?.variables);
     if(!saved&&/车窗外的稻田一直铺到山脚|\/主要角色列表\/结衣"/.test(first))saved='summer';
     if(!saved&&/那些关于夏天的旧事|你刚从爸妈的车上下来|来之前，你在山脚的镇子上|山脚下的暑气还没散尽/.test(first))saved='spring';
   }
   const work=saved||(/^(spring|summer)$/.test(chosen)?chosen:'');
   return {key,saved,work,progress:progress.snapshot,resume:!!saved&&!!(progress.snapshot||progress.played||startDone)};
 }
 function get(mode){
   const state=read();
   let w=state.work;
   if(!w&&mode==='game'){
     try{
       const hint=JSON.parse(H.sessionStorage.getItem('KXQ.reloadWork')||'null');
       if(hint&&Date.now()<hint.until&&(!state.key||hint.key===state.key||!H.SillyTavern?.getContext()?.chat?.length))w=hint.work;
     }catch(_){}
   }
   if(!w&&mode==='text'){try{w=H.localStorage.getItem('SPR_OPEN_VER')==='spring'?'spring':'summer'}catch(_){}}
   return w||(mode!=='text'&&H.__kxqActiveGame==='summer'?'summer':'spring')
 }
 function remember(w){
   const r=read();if(r.saved&&r.saved!==w)return false;
   try{H.__kxqMemChoice={key:r.key||'',work:w};}catch(_){}
   try{if(r.key)H.localStorage.setItem(r.key,w);H.localStorage.setItem('SPR_OPEN_VER',w);H.localStorage.setItem('SPR_CONTENT_MODE',w);}catch(_){}
   return true;
 }
 function boot(work){
   try{H.sessionStorage.setItem('KXQ.reloadWork',JSON.stringify({key:read().key,work,until:Date.now()+180000}))}catch(_){}
 }
 return {get,read,remember,boot}
})(window.top||window);
  } catch (eGG0) {}

  /* ★ 2026-11-25 修复：原来这里按 thUiModeIs('text') 加了门禁，
     真实卡里脚本跑在 iframe，模式判定有时拿不到 → 直接 return。
     而 10-core 早把 {名}「话」从显示正文剥掉了，脚本一不跑就没人画回来
     ⇒ 人物对话整段消失（作者：「人物的话压根不显示了」）。
     这个脚本只处理正文里的 {名}「话」，游戏版壳里没有这种正文，天然不会误伤。
     ⇒ 取消门禁，始终渲染。 */


  var VER = 'v18-20261212';   /* ★ v15：头像改成「立绘放大一倍 + 只取上半部分」，必须换 VER 才会重灌 CSS */
  var STYLE_ID = 'th-dialog-avatar-styles';
  var POLL_MS = 1200;          /* 常驻嗅探间隔 */
  var STABLE_MS = 500;         /* 文本稳定这么久才算写完，流式期间不渲染 */

  /* ══════════════════════════════════════════════════════════
     立绘表：名字 → 立绘 URL。
     与状态栏正则里的 CHAR_IMAGES 同源（都由 07-图床同步.js 维护），
     但不共享变量 —— 状态栏跑在正则沙箱里，这里跑在脚本沙箱里。
     ══════════════════════════════════════════════════════════ */
  var CHAR_IMAGES = {
    "结衣": "https://gh-proxy.com/https://raw.githubusercontent.com/cesareborgia576-cloud/kxq-assets/265c0d69227861d33397ec9c012dc5014349783f/kxq/actor/yui/a0.webp",
    "莉音": "https://gh-proxy.com/https://raw.githubusercontent.com/cesareborgia576-cloud/kxq-assets/265c0d69227861d33397ec9c012dc5014349783f/kxq/actor/rion/a0.webp",
    "美雪": "https://gh-proxy.com/https://raw.githubusercontent.com/cesareborgia576-cloud/kxq-assets/265c0d69227861d33397ec9c012dc5014349783f/kxq/actor/miyuki/a0.webp",
    "镜": "https://gh-proxy.com/https://raw.githubusercontent.com/cesareborgia576-cloud/kxq-assets/265c0d69227861d33397ec9c012dc5014349783f/kxq/actor/kagami/a0.webp"
  };

  /* 男性只显名字，不上头像（本卡没有男性角色） */
  var MALE_ONLY = {};

  /* ══════════════════════════════════════════════════════════
     解析：{人物名}「对白」
     - 名字里不许有花括号；对白里不许有右引号（避免跨句吞太多）。
     - 允许全角/半角括号混用、允许 {#} 代表玩家。
     ══════════════════════════════════════════════════════════ */
  var DIALOG_RE = /\{([^{}\n]{1,20})\}\s*[「“]([^」”\n]*)[」”]/g;

  /* 解析一个纯文本片段，返回 [{type:'text'|'dialog', ...}] 数组。
     这个函数是纯函数（不碰 DOM），04 的单测直接调它。 */
  function parseDialogs(text) {
    var out = [];
    var s = String(text == null ? '' : text);
    var last = 0, m;
    DIALOG_RE.lastIndex = 0;
    while ((m = DIALOG_RE.exec(s)) !== null) {
      var who = String(m[1] || '').trim();
      var say = String(m[2] || '');
      if (!who || !say) continue;
      if (m.index > last) out.push({ type: 'text', text: s.slice(last, m.index) });
      out.push({ type: 'dialog', who: who, say: say });
      last = m.index + m[0].length;
    }
    if (last < s.length) out.push({ type: 'text', text: s.slice(last) });
    return out;
  }

  /* ★★ 2026-11-26（作者：白坂结奈正文头像，第 6 次）★★
     真凶：CHAR_IMAGES 里给她挂的是
       haruharu-yuna@main/yuna__立绘_01.png
     而 cesareborgia576-cloud/haruharu-yuna 这个仓库**根本没有图**（只有 README.md），
     jsDelivr 解析不到版本，直接 301 甩给 raw.githubusercontent.com ⇒ 图加载失败 ⇒ 首字母占位。
     状态栏「人物」页为什么是对的：它走 10-core 的立绘池 thStandingUrl()，
     她那张是**内嵌的 WebP（透明背景 385×826）**，跟网络无关，永远能显示。
     ⇒ 正文头像改成直接问 10-core 要同一张图（和状态栏人物页完全同源）。 */
  function standingOf(name,row) {
    var n = String(name || '').trim();
    if (!n) return '';
    var scopes = [];
    try { if (typeof HOST !== 'undefined' && HOST) scopes.push(HOST); } catch (e0) {}
    try { scopes.push(window); } catch (e1) {}
    try { if (window.parent && window.parent !== window) scopes.push(window.parent); } catch (e2) {}
    try { if (window.top && window.top !== window) scopes.push(window.top); } catch (e3) {}
    for (var i = 0; i < scopes.length; i++) {
      try {
        if (scopes[i] && typeof scopes[i].__thStandingUrl === 'function') {
          var u = scopes[i].__thStandingUrl(n,row);
          if (u) return u;
        }
      } catch (e4) {}
    }
    try {
      var d = (typeof getDoc === 'function') ? getDoc() : document;
      var ifr = d.querySelectorAll('iframe');
      for (var j = 0; j < ifr.length; j++) {
        try {
          var w = ifr[j].contentWindow;
          if (w && typeof w.__thStandingUrl === 'function') {
            var u2 = w.__thStandingUrl(n,row);
            if (u2) return u2;
          }
        } catch (e5) {}
      }
    } catch (e6) {}
    return '';
  }

  /* 这个名字该不该上头像。玩家（# / user）永远不上头像。 */
  function avatarOf(name,row) {
    
    try { var _st0 = (HOST && HOST.__KXQ_STATE_OF) || window.__KXQ_STATE_OF || (window.top && window.top.__KXQ_STATE_OF) || null; var _sl0 = (HOST && HOST.__KXQ_SLEEP_URLS) || window.__KXQ_SLEEP_URLS || (window.top && window.top.__KXQ_SLEEP_URLS) || null; if (_sl0 && _sl0[name]) { var _sv0 = _st0 ? String(_st0(name) || '正常') : '正常'; if (_sv0 !== '正常') { var _se0 = _sl0[name]; if (typeof _se0 === 'string') return _se0; return (_sv0 === '准备睡觉' || _sv0 === '即将睡觉') ? _se0.open : _se0.closed; } } } catch (eST0) {}
    try { var _ds0 = (HOST && HOST.__KXQ_DRESS_STATE_OF) || window.__KXQ_DRESS_STATE_OF || (window.top && window.top.__KXQ_DRESS_STATE_OF) || null; var _du0 = (HOST && HOST.__KXQ_DRESS_URLS) || window.__KXQ_DRESS_URLS || (window.top && window.top.__KXQ_DRESS_URLS) || null; if (_du0 && _du0[name]) { var _dv0 = _ds0 ? String(_ds0(name) || '不漏') : '不漏'; if (_dv0 !== '不漏' && _du0[name][_dv0]) return _du0[name][_dv0]; } } catch (eDS0) {}
    try { var _of0 = (HOST && HOST.__KXQ_OUTFIT_OF) || window.__KXQ_OUTFIT_OF || (window.top && window.top.__KXQ_OUTFIT_OF) || null; var _ou0 = (HOST && HOST.__KXQ_OUTFIT_URLS) || window.__KXQ_OUTFIT_URLS || (window.top && window.top.__KXQ_OUTFIT_URLS) || null; if (_ou0 && _ou0[name]) { var _ov0 = _of0 ? String(_of0(name) || '便服') : '便服'; if (_ou0[name][_ov0]) return _ou0[name][_ov0]; } } catch (eOF0) {}
    try { var _kxqA = window.__KXQ_ACTOR_URLS || (window.top && window.top.__KXQ_ACTOR_URLS) || (window.parent && window.parent.__KXQ_ACTOR_URLS) || null; if (_kxqA && _kxqA[name]) return _kxqA[name]; } catch (eA) {}
    try { var _of = (HOST && HOST.__KXQ_OUTFIT_OF) || window.__KXQ_OUTFIT_OF || (window.top && window.top.__KXQ_OUTFIT_OF) || null; var _ou = (HOST && HOST.__KXQ_OUTFIT_URLS) || window.__KXQ_OUTFIT_URLS || (window.top && window.top.__KXQ_OUTFIT_URLS) || null; if (_ou && _ou[name]) { var _ov = _of ? String(_of(name) || '便服') : '便服'; if (_ou[name][_ov]) return _ou[name][_ov]; } } catch (eOF) {}
    var n = String(name || '').trim();
    if (!n) return '';
    if (n === '#' || n.toLowerCase() === 'user' || n === '你') return '';
    if (MALE_ONLY[n]) return '';
    /* 有内嵌立绘的人（目前只有白坂结奈）优先用内嵌那张，和状态栏人物页同一张 */
    if (/白坂结奈/.test(n)) {
      /* ★ 先直接问 10-core 的 __thStandingUrl（她那张是内嵌透明 WebP），
         不要先走 __KXQ_ACTOR_URLS，否则会被白底全图盖掉。 */
      try {
        var _sc = []; try { if (HOST) _sc.push(HOST); } catch (e0) {}
        _sc.push(window); try { if (window.top) _sc.push(window.top); } catch (e1) {}
        for (var _si = 0; _si < _sc.length; _si++) {
          try {
            if (_sc[_si] && typeof _sc[_si].__thStandingUrl === 'function') {
              var _u = _sc[_si].__thStandingUrl(n,row);
              if (_u) return _u;
            }
          } catch (e2) {}
        }
      } catch (e3) {}
      var su = standingOf(n,row);
      if (su) return su;
    }
    /* ★ 夏日 CHAR_IMAGES 里没有的（春日角色）也问 10-core 的立绘池。 */
    var _su = standingOf(n,row);
    if (_su) return _su;
    return CHAR_IMAGES[n] || '';
  }

  /* 姓名牌显示名：玩家叫「你」，其余就是名字本身 */
  function labelOf(name) {
    var n = String(name || '').trim();
    if (n === '#' || n.toLowerCase() === 'user') return '你';
    return n;
  }

  var CSS = [
    '.thdl-wrap{margin:10px 0;display:flex;gap:10px;align-items:flex-start;font-family:inherit;}',
    '.thdl-wrap.is-narr{display:block;margin:8px 0;}',
    /* 头像框：★ 2026-11-20 作者「立绘放大一倍然后只截取上半部分当头像，谁让你用整个立绘当头像」。
       做法 = 先把立绘铺满框并顶到最上面（cover + object-position 顶部），
       再用 transform:scale(2) 以「顶边中点」为原点放大一倍 ——
       等于在已经取到的上半身上再放大一倍，最后落在框里的就是头/脸那一段。
       框本身 overflow:hidden，放大不会溢出去。 */
    '.thdl-ava{flex:0 0 auto;width:56px;height:auto;min-height:56px;border-radius:12px;overflow:hidden;',
    'background:transparent !important;border:0 !important;',
    'box-shadow:none !important;position:relative;}',
    '.thdl-ava img{width:100%;height:auto;max-width:none;object-fit:unset;display:block;',   /* ★ 2026-11-25：不裁 —— 立绘按宽铺满、从头顶往下显示上半身 */
    'image-rendering:auto;}',
    /* 没头像的人（苦主/玩家）：用首字母占位，保持左边距一致不跳动 */
    '.thdl-ava.is-ph{display:flex;align-items:center;justify-content:center;',
    'font-size:15px;font-weight:600;color:rgba(255,255,255,.72);letter-spacing:.5px;}',
    '.thdl-main{flex:1 1 auto;min-width:0;}',
    '.thdl-name{font-size:11.5px;font-weight:600;line-height:1.4;margin:0 0 3px;',
    'color:#8ecdf7;letter-spacing:.3px;}',
    '.thdl-bubble{position:relative;border-radius:12px;padding:8px 12px;',
    'background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.13);',
    'color:inherit;font-size:inherit;line-height:1.75;word-break:break-word;}',
'.thdl-bubble::before{content:none !important;display:none !important;}',
    '.thdl-narr-text{font-size:inherit;line-height:1.78;}',
    /* 亮色主题下换个底，免得白底上白气泡看不见 */
    '@media (prefers-color-scheme: light){',
    '.thdl-bubble{background:rgba(0,0,0,.045);border-color:rgba(0,0,0,.12);}',
    '.thdl-ava{background:transparent!important;border-color:transparent!important;}',
    '.thdl-ava.is-ph{color:rgba(0,0,0,.55);}',
    '.thdl-name{color:#1a6fa8;}',
    '}'
  ,
    '.thdl-ava{width:calc(56px * var(--th-ava-scale,1)) !important;min-height:calc(56px * var(--th-ava-scale,1)) !important;}'
  ].join('');

  /* ── 宿主（穿透 iframe） ── */
  var HOST = (function () {
    try { if (window.top && window.top.document && window.top.document.body) return window.top; } catch (e) {}
    try { if (window.parent && window.parent.document && window.parent.document.body) return window.parent; } catch (e) {}
    return window;
  })();
  function getDoc() { try { return HOST.document || document; } catch (e) { return document; } }

  function ensureStyles() {
    var doc = getDoc();
    var old = doc.getElementById(STYLE_ID);
    /* ★ v9.17：旧版只判断 style 节点在不在，热更后旧 CSS 会一直留着，
       光在源码里删掉 ::before 定义，玩家那边菱形还在。改成按 VER 重灌。*/
    if (old && old.getAttribute && old.getAttribute('data-ver') === VER) return;
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var st = doc.createElement('style');
    st.id = STYLE_ID;
    if (st.setAttribute) st.setAttribute('data-ver', VER);
    st.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(st);
  }

  function el(tag, cls) {
    var doc = getDoc();
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    return n;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* ══════════════════════════════════════════════════════════
     把一段原始正文渲染成「旁白 + 对话框」的 DOM 片段。
     纯转换：给文本和解析结果，吐一个 DocumentFragment。单测可调。
     ══════════════════════════════════════════════════════════ */
  function avatarRows(el) {
    try {
      var id = parseInt(el.getAttribute('mesid'),10);
      if (isFinite(id) && HOST.Mvu && HOST.__SPR_CLOTHES_LIST) {
        var data = HOST.Mvu.getMvuData({ type:'message', message_id:id });
        return (data && (data.stat_data || data.sata_data) || {}).主要角色列表 || {};
      }
    } catch (e) {}
    return {};
  }
  function buildFragment(rawText, rows) {
    var doc = getDoc();
    var frag = doc.createDocumentFragment();
    var parts = parseDialogs(rawText);
    if (!parts.length) return { frag: frag, count: 0 };

    var count = 0;
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p.type === 'text') {
        var t = String(p.text || '').replace(/^\n+|\n+$/g, '');
        if (!t.trim()) continue;
        var nw = el('div', 'thdl-wrap is-narr');
        var nt = el('div', 'thdl-narr-text');
        nt.textContent = t;
        nw.appendChild(nt);
        frag.appendChild(nw);
      } else {
        count++;
        var row = el('div', 'thdl-wrap');
        var ava = el('div', 'thdl-ava');
        ava.setAttribute('data-who', p.who);
        var url = avatarOf(p.who, rows && rows[p.who]);
        if (url) {
          var img = el('img');
          img.src = url;
          img.alt = p.who;
          img.loading = 'lazy';
          img.referrerPolicy = 'no-referrer';
          /* ★ 2026-11-26：这里原来给白坂结奈硬加了 cover+top 裁切 ——
             那张图本来就和别人一样是竖立绘，裁切反而把她裁坏了。删掉，统一按 CSS 走。 */
          /* 图挂了就把头像框降级成首字母，不留破图图标 */
          img.onerror = (function (box, nm) {
            return function () { degradeAvatar(box, nm); };
          })(ava, labelOf(p.who));
          ava.appendChild(img);
        } else {
          degradeAvatar(ava, labelOf(p.who));
        }
        var main = el('div', 'thdl-main');
        var nmEl = el('div', 'thdl-name');
        nmEl.textContent = labelOf(p.who);
        var bub = el('div', 'thdl-bubble');
        bub.textContent = p.say;
        main.appendChild(nmEl);
        main.appendChild(bub);
        row.appendChild(ava);
        row.appendChild(main);
        frag.appendChild(row);
      }
    }
    return { frag: frag, count: count };
  }

  function degradeAvatar(box, name) {
    try {
      box.className = 'thdl-ava is-ph';
      box.textContent = String(name || '?').slice(0, 1);
    } catch (e) {}
  }

  /* ══════════════════════════════════════════════════════════
     取消息正文。必须认 swipes —— 玩家编辑的是当前那张，
     m.mes 未必是它（同层版 v101 踩过这个坑）。
     ══════════════════════════════════════════════════════════ */
  function msgText(m) {
    try {
      if (Array.isArray(m.swipes) && m.swipes.length) {
        var i = (typeof m.swipe_id === 'number') ? m.swipe_id : 0;
        if (typeof m.swipes[i] === 'string') return m.swipes[i];
      }
    } catch (e) {}
    return typeof m.mes === 'string' ? m.mes : '';
  }

  /* ══════════════════════════════════════════════════════════
     渲染一条消息：**就地替换含对白的文本节点**，其余 DOM 一个都不碰。

     ★★★ v12 的核心改动，别再退回 v11 的写法 ★★★
     v10/v11 用的是这一套：
         box.innerHTML = '';           // 清空整个 .mes_text
         box.appendChild(buildFragment(raw).frag);
     用户实测（2026-10-27）后果是灾难性的：
       ① **状态栏不显示** —— 状态栏那整份 HTML 就挂在 .mes_text 里，
          被 innerHTML='' 一起删掉了。
       ② **变量标签爆在正文里** —— 重建的数据源是 ctx[idx].mes（**原始消息**），
          里面还带着 <UpdateVariable>…</UpdateVariable>；
          正则虽然已经从**显示层**删过它，但这里直接从原始数据重造，
          等于把变量块又请回来了。
       ③ **插图不显示** —— 重建时 <插图> 变成了纯文本（详见 10 的 v12 说明），
          反而要等这个脚本把它"救"回文本形态才能显示，所以表现为「开开就好」。

     正确做法：TreeWalker 遍历文本节点，只把「含 {名}「话」」的节点换成对话框。
     状态栏是**元素**（不是文本节点），天然不在遍历结果里 ⇒ 永远不会被删。
     变量块早已被正则删掉 ⇒ 不会从原始数据复活。
     ============================================================ */
  /* ⚠ 跳过名单里的类名必须和 10 真实产出的类名一致。
     10 的插图块是 `.thillu`（不是 .thillu-wrap）—— 写错就等于没跳过，
     反过来会把已经渲染好的插图块再当文本处理一遍。 */
  var SKIP_SEL = '.thdl-wrap,.thillu,iframe,#th-place-modal,.haru-scroll-top,.haru-scroll-bot,.haru-sb-host,.mes_text script,.mes_text style';

  /* ══════════════════════════════════════════════════════════
     ★★ v13 核心修正：酒馆会把「…」包进 <q>，把一句对白劈成两个节点 ★★

     这是 v9.6「对话框整个不显示」的唯一真凶，别再改回去。

     酒馆 public/script.js 的 messageFormatting 里，在 showdown **之前**
     跑了这么一条（约 1741 行）：

       mes.replace(/…|(\u300C.*?\u300D)|…/gim, … => `<q>「${…}」</q>`)

     注意是 \u300C = 「、\u300D = 」，也就是**每一对 「」 都会被包成 <q>**。
     于是 "{春日久美子}「你终于来了。」" 渲染出来的 DOM 是：

       <P> 2 children
         TXT "{春日久美子}"          ← 名字在这儿
         <Q> TXT "「你终于来了。」"    ← 对白被关进子元素

     而 DIALOG_RE 要求 {名} 和 「话」 在同一段字符串里 —— 跨节点永远匹配不到。
     旧版之所以能出，是因为它拿 box.textContent 整段匹配；v9.6 为了不误伤
     状态栏改成 TreeWalker 逐节点，反而把这个前提踩碎了。

     所以这里必须先把「被劈开的行内节点」重新缝成一段逻辑文本，再交给
     parseDialogs。跟 10 处理 </插图> 变成注释节点是同一个套路。
     ══════════════════════════════════════════════════════════ */

  /* 块级元素是天然的分段边界，缝到这里就必须停 —— 绝不能跨段抓别人的话 */
  var BLOCK_TAG = /^(P|DIV|LI|H[1-6]|BLOCKQUOTE|PRE|TABLE|THEAD|TBODY|TR|TD|TH|UL|OL|HR|SECTION|ARTICLE|ASIDE|HEADER|FOOTER|FIGURE|FIGCAPTION)$/;

  /* 取一个节点的「行内文本」。返回 null 表示撞到块级边界，必须停止。 */
  function inlineTextOf(node) {
    if (!node) return null;
    if (node.nodeType === 3) return node.nodeValue || '';        /* 文本 */
    if (node.nodeType === 8) return '';                          /* 注释：占位不算字 */
    if (node.nodeType === 1) {
      var tag = String(node.tagName || '').toUpperCase();
      if (tag === 'BR') return '\n';                             /* 换行：当成空白继续缝 */
      if (BLOCK_TAG.test(tag)) return null;                      /* 块级：到此为止 */
      return node.textContent || '';
    }
    return null;
  }

  /* 缝一句对白：从含 {名} 的文本节点出发，把后续行内节点一路拼起来，
     直到凑出一条**完整闭合**的 {名}「话」。
     凑不齐就返回 null —— 一个节点都不动，宁可不动不可改错。 */
  function spliceDialog(startNode) {
    var text = String(startNode.nodeValue || '');
    var nodes = [startNode];
    var COMPLETE = /\{[^{}\n]{1,20}\}\s*[「“][^」”\n]*[」”]/;

    if (!COMPLETE.test(text)) {
      var cur = startNode;
      for (var g = 0; g < 12; g++) {
        var nx = cur.nextSibling;
        if (!nx) break;
        var add = inlineTextOf(nx);
        if (add === null) break;
        text += add;
        nodes.push(nx);
        cur = nx;
        if (COMPLETE.test(text)) break;
      }
    }
    if (!COMPLETE.test(text)) return null;
    return { text: text, nodes: nodes };
  }

  /* 这段节点是不是正好占满了一个段落容器？
     是的话就连容器一起换掉，免得 <p> 里套 <div> 多出一份段间距。 */
  function coversAll(holder, nodes) {
    if (!holder || !holder.parentNode) return false;
    if (!/^(P|DIV|SPAN|LI|BLOCKQUOTE)$/.test(holder.tagName || '')) return false;
    if (holder.childNodes.length < nodes.length) return false;
    var kids = holder.childNodes;
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      /* 纯空白文本、注释都算「已被覆盖」，不影响判断 */
      if (k.nodeType === 3 && !String(k.nodeValue || '').trim()) continue;
      if (k.nodeType === 8) continue;
      if (nodes.indexOf(k) < 0) return false;
    }
    return true;
  }

  function renderOne(mesEl) {
    if (!mesEl) return 0;
    if (mesEl.getAttribute('is_user') === 'true') return 0;
    var box = mesEl.querySelector('.mes_text');
    if (!box) return 0;

    /* 幂等：已经渲染过就跳过；但如果内容被酒馆重绘过（.thdl-wrap 没了）
       就把标记清掉重来 —— 否则编辑过 / 重新生成过的楼永远不更新。 */
    /* 即使已打 data-thdl="1"，仍继续检查是否还有漏网的 {名}「话」文本节点（TreeWalker 本身跳过 .thdl-wrap，天然幂等） */
    if (mesEl.getAttribute('data-thdl') === '1' && !box.querySelector('.thdl-wrap')) {
      mesEl.removeAttribute('data-thdl');
    }

    var doc = getDoc();
    if (!doc.createTreeWalker) return 0;

    var walker = doc.createTreeWalker(box, 4 /* SHOW_TEXT */, null, false);
    var targets = [];
    var tn;
    while ((tn = walker.nextNode())) {
      var v = tn.nodeValue;
      if (!v || v.indexOf('{') === -1) continue;
      /* ⚠ 这里**不能**要求同一节点里出现「 —— 酒馆把「」包进 <q>，
         名字和对白天生是两个节点，卡死在这上面等于功能全废。
         只要节点里有 {…} 就够了，完整性交给 spliceDialog 去缝。 */
      if (!/\{[^{}\n]{1,20}\}/.test(v)) continue;
      /* 祖先落在跳过名单里就别碰（对话框、插图块、状态栏里的 script/style） */
      var p = tn.parentNode, skip = false;
      while (p && p !== box) {
        try { if (p.matches && p.matches(SKIP_SEL)) { skip = true; break; } } catch (e0) {}
        p = p.parentNode;
      }
      if (skip) continue;
      targets.push(tn);
    }
    if (!targets.length) return 0;

    var total = 0;
    for (var i = 0; i < targets.length; i++) {
      var node = targets[i];
      if (!node.parentNode) continue;        /* 上一轮替换可能已经把它带走 */

      /* ★ 先缝：把 {名} 和它后面被 <q> 关起来的「话」拼成完整一句 */
      var sp;
      try { sp = spliceDialog(node); } catch (eSP) { continue; }
      if (!sp) continue;                     /* 凑不出完整对白：一个节点都不动 */

      var res;
      try { res = buildFragment(sp.text, avatarRows(mesEl)); } catch (e1) { continue; }
      if (!res.count) continue;              /* 纯旁白：整段原样不动 */

      /* 这段节点是否正好占满父容器（常见 <p> 里就一句对白）。
         是就连 <p> 一起换掉，避免 <p> 里塞 <div> 多出段间距。 */
      var holder = node.parentNode;
      var whole = null;
      if (coversAll(holder, sp.nodes)) whole = holder;

      /* 先插后删：一口气把整串节点换掉，中途断链也不会留下半句。 */
      try {
        if (whole) {
          whole.parentNode.replaceChild(res.frag, whole);
        } else {
          var first = sp.nodes[0];
          var parent = first.parentNode;
          if (!parent) continue;
          parent.insertBefore(res.frag, first);
          for (var k = 0; k < sp.nodes.length; k++) {
            var dead = sp.nodes[k];
            if (dead.parentNode) dead.parentNode.removeChild(dead);
          }
        }
        total += res.count;
      } catch (e2) {}
    }

    if (total) mesEl.setAttribute('data-thdl', '1');
    return total;
  }

  /* 扫描全部楼层。
     ★ v13：不能只认 `#chat .mes` —— 酒馆的容器 id 可能变（有的皮肤/插件会换），
     一旦选择器落空就「一张都不出」，而且完全静默、看不出原因。
     这里退一步：先按 #chat 找，找不到就直接全文档找 .mes。 */
  function allAiMes() {
    var doc = getDoc();
    var list = doc.querySelectorAll('#chat .mes');
    if (!list.length) list = doc.querySelectorAll('.mes[mesid], .mes[data-mesid], .mes');
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      try {
        if (m.classList && m.classList.contains('is_user')) continue;
        if (m.getAttribute && m.getAttribute('is_user') === 'true') continue;
      } catch (e) {}
      out.push(m);
    }
    return out;
  }
  function allMes() {
    var all = allAiMes();
    return all.slice(Math.max(0, all.length - 2));
  }
  function stripOlder() {
    try {
      var doc = getDoc();
      var all = allAiMes();
      var cut = Math.max(0, all.length - 2);
      for (var i = 0; i < cut; i++) {
        var m = all[i];
        if (!m.querySelector('.thdl-wrap')) continue;
        var wraps = m.querySelectorAll('.thdl-wrap');
        for (var j = 0; j < wraps.length; j++) {
          var w = wraps[j];
          var p = doc.createElement('p');
          p.className = 'thdl-plain';
          if (w.classList && w.classList.contains('is-narr')) {
            var nt = w.querySelector('.thdl-narr-text');
            p.textContent = nt ? nt.textContent : w.textContent;
          } else {
            var nm = w.querySelector('.thdl-name');
            var bb = w.querySelector('.thdl-bubble');
            p.textContent = (nm ? nm.textContent : '') + '「' + (bb ? bb.textContent : '') + '」';
          }
          if (w.parentNode) w.parentNode.replaceChild(p, w);
        }
        m.removeAttribute('data-thdl');
      }
    } catch (eS) {}
  }
function scanAll() {
    var list = allMes();
    var total = 0;
    for (var i = 0; i < list.length; i++) {
      try { total += renderOne(list[i]); } catch (e) {}
    }
    return total;
  }

  /* ══════════════════════════════════════════════════════════
     常驻嗅探：流式期间不渲染（等文本稳定），稳定后一次成型。
     心跳挂在宿主 window 上，全局只留一份，脚本热更不叠实例。
     ══════════════════════════════════════════════════════════ */
  function isBusy() {
    try {
      var doc = getDoc();
      var stop = doc && doc.getElementById('mes_stop');
      if (stop && doc.defaultView && doc.defaultView.getComputedStyle(stop).display !== 'none') return true;
      var st = (HOST && HOST.SillyTavern) || window.SillyTavern;
      var ctx = st && st.getContext ? st.getContext() : null;
      if (ctx && ctx.streamingProcessor) return true;
    } catch (e) {}
    return false;
  }

  function hasUnrenderedDialog(m) {
    if (!m) return false;
    var bx = m.querySelector('.mes_text');
    if (!bx) return false;
    var doc = getDoc();
    if (!doc.createTreeWalker) return false;
    var w = doc.createTreeWalker(bx, 4, null, false), tn;
    while ((tn = w.nextNode())) {
      var v = tn.nodeValue;
      if (!v || v.indexOf('{') === -1) continue;
      if (!/\{[^{}\n]{1,20}\}/.test(v)) continue;
      var p = tn.parentNode, skip = false;
      while (p && p !== bx) {
        try { if (p.matches && p.matches(SKIP_SEL)) { skip = true; break; } } catch (e0) {}
        p = p.parentNode;
      }
      if (!skip) return true;
    }
    return false;
  }

  function needWork(m) {
    if (!m) return false;
    if (m.getAttribute('data-thdl') !== '1') return true;
    var bx = m.querySelector('.mes_text');
    if (!bx) return false;
    if (!bx.querySelector('.thdl-wrap')) {
      m.removeAttribute('data-thdl');
      return true;
    }
    return hasUnrenderedDialog(m);
  }

  function syncAvatars() {
    try {
      var list = [];
      var recent = allMes();
      for (var ri = 0; ri < recent.length; ri++) {
        var found = recent[ri].querySelectorAll('.thdl-ava[data-who]');
        var rows = found.length ? avatarRows(recent[ri]) : {};
        for (var rj = 0; rj < found.length; rj++) list.push({box:found[rj],rows:rows});
      }
      for (var i = 0; i < list.length; i++) {
        var box = list[i].box, who = box.getAttribute('data-who');
        var url = avatarOf(who,list[i].rows[who]); if (!url) continue;
        var img = box.querySelector('img');
        if (!img) {
          try { box.className = 'thdl-ava'; box.textContent = ''; } catch (e0) {}
          img = getDoc().createElement('img'); img.alt = who; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
          img.onerror = (function (b, nm) { return function () { degradeAvatar(b, nm); }; })(box, labelOf(who));
          box.appendChild(img);
        }
        if (img.getAttribute('src') !== url) img.setAttribute('src', url);
      }
    } catch (e) {}
  }
  function beat() {
    try {
      if (isBusy()) return;
      stripOlder();
      syncAvatars();
      var list = allMes();
      var any = false;
      for (var i = 0; i < list.length; i++) {
        if (needWork(list[i])) { any = true; break; }
      }
      if (!any) return;
      scanAll();
    } catch (e) {}
  }

  function init() {
    try { ensureStyles(); } catch (eS) {}
    try {
      var ls = (HOST && HOST.localStorage) || localStorage;
      var sc = parseFloat(ls.getItem('th_ava_scale'));
      if (isFinite(sc) && sc > 0) {
        var d0 = getDoc();
        if (d0 && d0.body) d0.body.style.setProperty('--th-ava-scale', String(sc));
      }
    } catch (eSc) {}
    var _onDone = function () {
      setTimeout(beat, 90);
      setTimeout(beat, 360);
    };
    try {
      var w = HOST;
      if (w.eventOn) {
        w.eventOn('generation_ended', _onDone);
        w.eventOn('generation_stopped', _onDone);
        w.eventOn('character_message_rendered', _onDone);
        w.eventOn('message_received', _onDone);
        w.eventOn('message_edited', _onDone);
        w.eventOn('message_swiped', _onDone);
        w.eventOn('chat_changed', _onDone);
      }
      var st = (w.SillyTavern && w.SillyTavern.getContext) ? w.SillyTavern.getContext() : null;
      if (st && st.eventSource && st.event_types) {
        var et = st.event_types;
        if (et.GENERATION_ENDED) st.eventSource.on(et.GENERATION_ENDED, _onDone);
        if (et.GENERATION_STOPPED) st.eventSource.on(et.GENERATION_STOPPED, _onDone);
        if (et.CHARACTER_MESSAGE_RENDERED) st.eventSource.on(et.CHARACTER_MESSAGE_RENDERED, _onDone);
        if (et.MESSAGE_EDITED) st.eventSource.on(et.MESSAGE_EDITED, _onDone);
        if (et.MESSAGE_SWIPED) st.eventSource.on(et.MESSAGE_SWIPED, _onDone);
        if (et.CHAT_CHANGED) st.eventSource.on(et.CHAT_CHANGED, _onDone);
      }
    } catch (eE) {}
    try {
      if (HOST.__thdlTimer) clearInterval(HOST.__thdlTimer);
      HOST.__thdlTimer = setInterval(beat, POLL_MS);
    } catch (eT) {}
    try {
      if (HOST.__thdlObs) HOST.__thdlObs.disconnect();
      var doc = getDoc();
      var target = doc.getElementById('chat') || doc.body;
      var _moT = 0;
      var ob = kxqLife.observe(MutationObserver,function () {
        if (isBusy()) return;
        if (_moT) clearTimeout(_moT);
        _moT = setTimeout(function () { _moT = 0; beat(); }, 240);
      });
      ob.observe(target, { childList: true, subtree: true });
      HOST.__thdlObs = ob;
    } catch (eO) {}
    setTimeout(beat, 350);
  }

  /* 导出给 04 单测用（挂在 window 上不污染全局命名空间） */
  try {
    (HOST.__thDialogAvatar = {
      VER: VER,
      parseDialogs: parseDialogs,
      buildFragment: buildFragment,
      avatarOf: avatarOf,
      labelOf: labelOf,
      charImages: CHAR_IMAGES,
      maleOnly: MALE_ONLY,
      renderOne: renderOne,
      scanAll: scanAll,
      spliceDialog: spliceDialog,
      coversAll: coversAll,
      DIALOG_RE: DIALOG_RE
    });
  } catch (eX) {}

  init();
})();
});
