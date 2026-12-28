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
})(21,"spring",function(kxqLife){
const {setInterval,clearInterval,setTimeout,clearTimeout}=kxqLife;
/* ══ 回忆模式（[共用] · 两种模式都加载）════════════════════════════════
   作者：「回忆模式就是类似于黄油那种，就纯看对话，纯看 cg，其他界面区别没有，
   点击退出插图就是等于退出回忆模式，此时回到那个楼层界面。」

   ── 怎么做的 ──
   · 楼层列表：读 chat，只列 AI 楼层，每层显示摘要 + 这一层有哪些插图（动作名照原样）；
   · 点「回忆」：把那一楼的原文喂回**同一个**对话阅读器（DialogueReader）与**同一套**插图队列，
     所以界面和正常游玩一模一样，只是不放变量更新、不产生新楼层；
   · 退出：插图那颗 ✕（onCloseCg）→ 回忆模块收到 onCgClosed → 恢复最新一楼 + 重新打开楼层列表。
   ── 为什么必须走宿主桥 ──
   酒馆助手给每个脚本一个独立 iframe，DialogueReader 在核心那个 iframe 里，
   这里只能通过 window.top 上的 `__TH_RECALL_API__` / `__sprIllust` 去调。
   ══════════════════════════════════════════════════════════════════════ */
(function () {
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
    if (_sprGM === 'text') return;
  } catch (eGG0) {}

  var AT = null;
  var GROUPS = [];   /* 楼层分组：一次回复可能有多条消息，合成一层 */          /* 正在回忆第几楼；null = 没在回忆 */
  var MASK_ID = 'th-recall-mask';

  function TOP() { try { return window.top || window; } catch (e) { return window; } }
  function DOC() {
    try { if (window.top && window.top.document && window.top.document.body) return window.top.document; } catch (e) {}
    return document;
  }
  function pick(name) {
    var w = TOP();
    try { if (w[name]) return w[name]; } catch (e) {}
    try { if (window[name]) return window[name]; } catch (e2) {}
    return null;
  }
  function ctx() {
    try {
      var w = TOP();
      if (w.SillyTavern && typeof w.SillyTavern.getContext === 'function') return w.SillyTavern.getContext();
    } catch (e) {}
    try {
      if (window.SillyTavern && typeof window.SillyTavern.getContext === 'function') return window.SillyTavern.getContext();
    } catch (e2) {}
    return null;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  /* 这一楼有哪些插图：动作名照原样列出（手交就写手交） */
  function tagsOf(text) {
    var out = [], re = /<\s*插图\s*>([\s\S]*?)(?:<\s*\/\s*插图\s*>|$)/gi, m, guard = 0;
    while ((m = re.exec(String(text || ''))) !== null) {
      if (++guard > 64) break;
      var p = String(m[1] || '').split(/[|｜]/);
      if (p.length < 2) continue;
      out.push({ who: String(p[0] || '').trim(), act: String(p[1] || '').trim() });
    }
    return out;
  }
  function plain(text) {
    return String(text || '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/\{[^{}\n]{1,24}\}/g, '')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{2,}/g, '\n')
      .trim();
  }

  function closeMask() {
    var d = DOC();
    var m = d.getElementById(MASK_ID);
    if (m) { try { m.remove(); } catch (e) {} }
  }

  function open() {
    var d = DOC();
    if (!d || !d.body) return;
    closeMask();
    var c = ctx();
    var chat = (c && c.chat) || [];

    /* ★ 2026-11-19：作者「一层楼分成了三楼」—— 一次回复在 chat 里可能是**多条**消息
       （思维链 / 正文 / 状态栏分开存，或模型一次吐了三条），逐条列就会一层变三层。
       现在按「**两个 user 之间算一层**」分组：连续的 AI 消息合成一层再列，播放也合成一段。 */
    /* ★★ 2026-11-19：一层还是三层的真因 ——
       每一轮除了正文，还有「极简要解读用户输入」这种**推演消息**，
       它们也是独立楼层（is_user=false）。按旧规则它们会各自成一层 ⇒ 一层变三层。
       现在：推演 / 解读消息不单独成层，先攒着，并入**下一层正文**；
       不带 <content> 且看不出是推演的，才当一层。 */
    function isDeduce(t) {
      var x = String(t || '');
      if (/<\s*content/i.test(x)) return false;
      return /极简要|解读用户输入|后台推演|推演结果/.test(x);
    }
    var groups = [];
    var cur = null;
    var pending = [];
    for (var gi = 0; gi < chat.length; gi++) {
      var gm = chat[gi];
      if (!gm) continue;
      if (gm.is_user) { cur = null; pending = []; continue; }
      var gt = String(gm.mes || '');
      if (!gt.trim()) continue;
      if (isDeduce(gt)) { pending.push(gt); continue; }
      if (!cur) { cur = { start: gi, texts: [] }; groups.push(cur); }
      if (pending.length) { cur.texts = cur.texts.concat(pending); pending = []; }
      cur.texts.push(gt);
    }

    GROUPS = groups;

    var rows = '';
    var idx = 0;
    for (var oi = 0; oi < groups.length; oi++) {
      var i = groups[oi].start;
      var t = groups[oi].texts.join('\n');
      idx++;
      var tags = tagsOf(t);
      /* 摘要优先取正文（带 <content> 的那段），拿不到才用整组 */
      var _body = '';
      for (var _bi = 0; _bi < groups[oi].texts.length; _bi++) {
        var _bt = groups[oi].texts[_bi];
        var _cm = /<\s*content[^>]*>([\s\S]*?)<\s*\/\s*content\s*>/i.exec(_bt);
        if (_cm && String(_cm[1]).trim()) { _body = String(_cm[1]); break; }
      }
      var snip = plain(_body || t).slice(0, 46).replace(/\n/g, ' ');
      var chips = tags.map(function (x) {
        return '<span style="display:inline-block;margin:2px 4px 0 0;padding:1px 7px;border-radius:999px;'
          + 'border:1px solid rgba(226,184,87,.5);background:rgba(122,94,28,.28);color:#fef3c7;font-size:10.5px;">'
          + esc(x.act) + '</span>';
      }).join('');
      rows += '<div style="display:flex;align-items:flex-start;gap:10px;padding:9px 10px;border-radius:10px;'
        + 'background:rgba(255,255,255,.03);border:1px solid rgba(217,187,122,.16);margin-bottom:7px;">'
        + '<div style="flex:0 0 34px;text-align:center;color:#c9bfae;font-size:11px;line-height:1.5;">'
        + '<div style="font-weight:800;color:#e6c884;">' + idx + '</div><div style="opacity:.6;">楼</div></div>'
        + '<div style="flex:1 1 auto;min-width:0;">'
        + '<div style="color:#ded4c4;font-size:12.5px;line-height:1.6;word-break:break-all;">' + esc(snip) + (plain(t).length > 46 ? '…' : '') + '</div>'
        + (chips ? '<div style="margin-top:4px;">' + chips + '</div>' : '')
        + '</div>'
        + '<button type="button" data-recall="' + oi + '" style="flex:0 0 auto;padding:5px 12px;border-radius:999px;'
        + 'border:1px solid rgba(226,184,87,.6);background:linear-gradient(160deg,rgba(122,94,28,.95),rgba(58,44,12,.95));'
        + 'color:#fef3c7;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;">回忆</button>'
        + '</div>';
    }
    if (!rows) rows = '<div style="padding:26px;text-align:center;color:#8b8175;">还没有可以回忆的楼层</div>';

    var mask = d.createElement('div');
    mask.id = MASK_ID;
    mask.setAttribute('style', 'position:fixed;top:0;left:0;width:100vw;height:100vh;height:100dvh;z-index:2147483620;background:rgba(8,8,12,.74);'
      + 'display:flex;align-items:center;justify-content:center;padding:18px;');
    mask.innerHTML = '<div style="width:min(560px,94vw);max-height:78vh;display:flex;flex-direction:column;'
      + 'background:linear-gradient(160deg,#16131c,#211a28);border:1px solid rgba(217,187,122,.45);'
      + 'border-radius:14px;box-shadow:0 18px 50px rgba(0,0,0,.7);overflow:hidden;color:#f2e9dc;'
      + 'font-family:system-ui,\"Microsoft YaHei\",sans-serif;">'
      + '<div style="display:flex;align-items:center;gap:10px;padding:13px 16px;border-bottom:1px solid rgba(217,187,122,.22);">'
      + '<b style="flex:1 1 auto;font-size:15px;color:#e6c884;letter-spacing:.5px;">🎬 回忆模式</b>'
      + '<span style="font-size:11px;color:#8b8175;">点「回忆」重看那一楼 · 看插图时点 ✕ 回来</span>'
      + '<button type="button" id="th-recall-x" style="background:none;border:0;color:#9a8f80;font-size:16px;cursor:pointer;padding:2px 6px;">✕</button>'
      + '</div>'
      + '<div style="padding:12px 14px;overflow-y:auto;flex:1 1 auto;">' + rows + '</div></div>';
    mask.addEventListener('click', function (e) { if (e.target === mask) closeMask(); });
    d.body.appendChild(mask);
    var x = d.getElementById('th-recall-x');
    if (x) x.onclick = closeMask;
    Array.prototype.forEach.call(mask.querySelectorAll('[data-recall]'), function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        play(Number(b.getAttribute('data-recall')));
      };
    });
  }

  function play(i) {
    var g = GROUPS[i];
    if (!g) return;
    var t = g.texts.join('\n');
    AT = i;
    closeMask();
    try { var api = pick('__TH_RECALL_API__'); if (api && api.playText) api.playText(t); } catch (e) {}
    try {
      var ill = pick('__sprIllust');
      if (ill && ill.play) ill.play(t);
    } catch (e2) {}
    try { var im = pick('__sprImmersive'); if (im && im.enter) im.enter(); } catch (e3) {}
  }

  /* 插图 ✕（退出插图）时由 13-gal 调回来：等于退出回忆模式，回到楼层列表 */
  function onCgClosed() {
    if (AT == null) return false;
    AT = null;
    try { var api = pick('__TH_RECALL_API__'); if (api && api.restore) api.restore(); } catch (e) {}
    setTimeout(open, 60);
    return true;
  }

  var API = { open: open, play: play, onCgClosed: onCgClosed, isOn: function () { return AT != null; } };
  try { window.__TH_RECALL__ = API; } catch (e4) {}
  try { if (window.top) window.top.__TH_RECALL__ = API; } catch (e5) {}
})();
});
