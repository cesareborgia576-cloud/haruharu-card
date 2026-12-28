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
})(6,"spring",function(kxqLife){
const {setInterval,clearInterval,setTimeout,clearTimeout}=kxqLife;
/* ============================================================
   篇章切换控制器 —— v116 顶栏扁框版

   以前：自己在 body 上挂一个 position:fixed 的紫色悬浮胶囊，
         可拖拽，并且自己写 getCurrentArc / nextArcOf / setCurrentArc 一整套判据。
   现在（用户要求「显示当前篇章那个悬浮球，改成内置在脚本里面，也就是扁框」）：
         · 外观 DOM 由核心的 buildShellDOM 负责（顶栏右侧一颗 .th-gal-btn-arc）
         · 外观刷新由核心的 paintArcBtn（导出为 __thPaintArcBtn）负责
         · 真正的换线由核心的 __thSwitchArc 负责
         · 这个脚本只干一件事：**接线**（谁点了 → 调核心换线 → 给个 toast）

   ⚠ 判据必须单一（铁律八）：
     本脚本**没有** getCurrentArc / setCurrentArc / 落地点表 / 变量写入，
     也没有第二份按钮外观代码。读用 __thCurrentArc / __thNextArc，
     写用 __thSwitchArc，刷外观用 __thPaintArcBtn —— 全部是核心那一份。

   ⚠ 为什么不再用 position:fixed 自己造按钮：
     ① 悬浮胶囊挡住游戏画面（全屏时尤其明显）；
     ② 壳被酒馆重画之后，body 上那颗还赖着不走，于是出现
        「切了篇章但按钮文字不更新」—— 根因是两颗按钮各刷各的。
     挂进壳里之后，壳重建按钮跟着重建，天然自愈。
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
    if (_sprGM === 'text') return;
  } catch (eGG0) {}

  /* ★ 2026-11-25：统一清单后各自门禁 —— 只在「游戏版」时运行 */
  try {
    var _uiM = (typeof window.thUiModeIs === 'function') ? (window.thUiModeIs('game') ? 'game' : 'other') : 'game';
    if (_uiM !== 'game') return;
  } catch (eGate) {}


  var HOST = (function () {
    try { if (window.top && window.top.document && window.top.document.body) return window.top; } catch (e) {}
    try { if (window.parent && window.parent.document && window.parent.document.body) return window.parent; } catch (e) {}
    return window;
  })();

  function getDoc() { return HOST.document || document; }

  function toast(msg, type) {
    type = type || 'info';
    try {
      if (typeof toastr !== 'undefined' && typeof toastr[type] === 'function') { toastr[type](msg); return; }
      if (HOST.toastr && typeof HOST.toastr[type] === 'function') { HOST.toastr[type](msg); return; }
    } catch (e) {}
    console.log('[篇章切换控制器] ' + msg);
  }

  /* 核心导出的接口：全部从 HOST 上取，取不到就是核心还没就绪 */
  function getApi() {
    var cands = [HOST, window];
    for (var i = 0; i < cands.length; i++) {
      var w = cands[i];
      if (w && typeof w.__thSwitchArc === 'function') {
        return {
          switchArc: w.__thSwitchArc,
          currentArc: (typeof w.__thCurrentArc === 'function') ? w.__thCurrentArc : null,
          nextArc: (typeof w.__thNextArc === 'function') ? w.__thNextArc : null,
          paint: (typeof w.__thPaintArcBtn === 'function') ? w.__thPaintArcBtn : null,
          /* ★ v117：切完往输入框追加那一行。文案在核心，这里只调。 */
          appendNote: (typeof w.__thAppendArcNote === 'function') ? w.__thAppendArcNote : null,
          /* 篇章显示名：核心那一份（arcDisplayName），这里绝不再抄一个 map */
          displayName: (typeof w.__thArcDisplayName === 'function') ? w.__thArcDisplayName : null
        };
      }
    }
    return null;
  }

  function shellEl() { return getDoc().querySelector('#th-gal-shell-root'); }
  function arcBtn() {
    var shell = shellEl();
    return shell ? shell.querySelector('.th-gal-btn-arc') : null;
  }

  /* 外观刷新：只调核心那一份，绝不自己抄一遍 */
  function repaint() {
    var api = getApi();
    var shell = shellEl();
    if (!shell) return;
    if (api && api.paint) { try { api.paint(shell); return; } catch (e) {} }
    /* 核心的 paintArcBtn 不在（老版本核心）：什么都不做，也不自己瞎写。
       这样至少不会出现「两处外观打架」，退化成「外观不刷」这种明显症状。 */
  }

  var busy = false;

  function onArcBtnClick(btn) {
    if (busy) return;
    var api = getApi();
    if (!api) {
      toast('核心脚本还没就绪，稍等一下再点（篇章切换要它来换场景）', 'warning');
      return;
    }
    var cur = api.currentArc ? api.currentArc() : '';
    var next = api.nextArc ? api.nextArc(cur) : '';
    if (!next) { toast('拿不到下一个篇章，这次点击已跳过', 'warning'); return; }

    busy = true;
    try { if (btn) btn.classList.add('is-switching'); } catch (eC) {}

    var res = null;
    try {
      /* ★ 关键：rewriteGreeting=false —— 只换线，不动当前这一楼的正文和第 0 楼开场白。
         玩家正玩着点一下按钮，不该把正在看的剧情冲掉。 */
      res = api.switchArc(next, { rewriteGreeting: false });
    } catch (eSw) {
      try { console.error('[篇章切换] 换线失败:', eSw); } catch (e1) {}
    }

    try { if (btn) btn.classList.remove('is-switching'); } catch (eC2) {}
    repaint();

    /* ★ v117：往输入框追加「已切换篇章【XXX】」。
       用户原话：「点击篇章切换按钮之后，会在输入框里追加一个已经切换篇章【xxxx】。
                 这样子正文 ai 就会知道是转移场景了。」
       为什么要往输入框塞：AI 看不见我们改的变量，只看得见聊天楼层。
       不告诉它一声，下一轮它还会接着在原来的地方写。
       ⚠ 只放进输入框，**不自动发送** —— 发不发、什么时候发归玩家。 */
    var noted = false;
    if (res && res.patchOk && api.appendNote) {
      try { noted = !!api.appendNote(next); } catch (eNote) {
        try { console.warn('[篇章切换] 追加输入框失败：' + eNote); } catch (eN2) {}
      }
    }

    var name = api.displayName ? api.displayName(next) : next;
    if (res && res.patchOk) {
      toast('已前往【' + name + '】一带\n三处地方在同一个世界里，人物与进度都没断，只换了落脚点。'
        + (noted ? '\n输入框里已追加一行切换提示，点发送 AI 就知道换地方了。' : ''), 'success');
    } else {
      toast('试过切换为【' + name + '】，但变量没写进去（看看 MVU 是不是卡住了）', 'warning');
    }

    setTimeout(function () { busy = false; }, 600);
  }

  /* ══ 接线：壳会被酒馆反复重画，所以不能只绑一次 ══
     用「事件委托 + 顶层挂一次」：任何时刻重建出来的 .th-gal-btn-arc 都会被接住，
     不会重复绑（以前每 mount 一次就 addEventListener 一次，点一下换三次篇章）。 */
  var BOUND_FLAG = '__thArcBtnDelegated';

  function bindDelegate() {
    var doc = getDoc();
    if (!doc || !doc.body) return false;
    if (doc[BOUND_FLAG]) return true;
    doc[BOUND_FLAG] = true;

    kxqLife.on(doc,'click', function (ev) {
      var node = ev.target;
      for (var i = 0; i < 5 && node; i++) {
        if (node.classList && node.classList.contains('th-gal-btn-arc')) {
          ev.stopPropagation();
          ev.preventDefault();
          try { if (HOST.PixelAudio && typeof HOST.PixelAudio.playSelect === 'function') HOST.PixelAudio.playSelect(); } catch (eA) {}
          onArcBtnClick(node);
          return;
        }
        node = node.parentNode;
      }
    }, true);
    return true;
  }

  /* 只在「按钮还没被核心刷过」时补一次，避免跟核心的每轮刷新打架 */
  var PAINTED = 'data-arc-painted';
  function tick() {
    var api = getApi();
    if (!api || !api.paint) return;      /* 核心不在 / 没有外观函数 → 不碰按钮 */
    var btn = arcBtn();
    if (!btn) return;
    if (!btn.getAttribute(PAINTED)) {
      repaint();
      try { btn.setAttribute(PAINTED, '1'); } catch (e) {}
    }
  }

  function mount() {
    if (!bindDelegate()) return;
    try { tick(); } catch (eT) {}
  }

  if (getDoc().readyState === 'loading') {
    kxqLife.on(getDoc(),'DOMContentLoaded', mount);
  } else {
    mount();
  }
  setTimeout(mount, 1200);
  /* ⚠ 这里故意**不再**每 2.5 秒重刷外观：外观归核心的 paintArcBtn（每轮 updateContainer 跑）。
     以前两边都刷，谁后跑谁说话，玩家看到的就是「按钮文字偶尔回退一下」。 */
  setInterval(function () { try { tick(); } catch (e) {} }, 1500);

  /* 调试入口：控制台能直接看这套接上没接上 */
  try {
    HOST.__thArcSwitcher = {
      version: 'v116-topbar',
      api: getApi,
      btn: arcBtn,
      click: function () { onArcBtnClick(arcBtn()); }
    };
  } catch (eDbg) {}
})();
});
