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
})(9,"summer",function(kxqLife){
const {setInterval,clearInterval,setTimeout,clearTimeout}=kxqLife;
var THILLU_SHEETS = {"https://gh-proxy.com/https://raw.githubusercontent.com/cesareborgia576-cloud/kxq-assets/main/anim/yui-cg3.webp":{"cols":5,"rows":4,"frames":20,"fw":554,"fh":400,"ms":110}};
/* ============================================================
   《10-插图队列渲染 · v11 轮播版》
   把正文里的 <插图>人物｜动作</插图> 渲染成图片，默认 2 秒自动切一张。

   口径（与同层版一致，但实现独立）：
   - 模型只写「人物｜动作」，**不写 URL** —— URL 全部在下面的 GALLERY_POOLS 里。
     这样模型不用背 57 组链接，也就不会抄错一个字符导致图挂了。
   - 一组 = 一条播放列表：同一个动作有多张图时，**一个框里自动轮播**，
     默认 2 秒一张；玩家可以按「固定」停在当前这张，也可以按 ◀ / ▶ 手动翻。
     手动翻过之后重新计 2 秒，不会刚翻完又被自动跳走。
   - 标签没了就立刻收干净（玩家删掉标签 / 换 swipe 都要跟着变）。
   - 认不出的「人物｜动作」不渲染，只在控制台提示 —— 绝不留破图。
   - 定时器带存活自检：消息被 swipe 换掉、DOM 被酒馆重建后元素就不在文档里了，
     定时器必须自杀，否则每换一次 swipe 就多一个空转的 interval。

   与同层版 Galgame 壳的区别：这里**只把 <插图> 变成正文里的 <img>**，
   不接管视口、不铺满全屏、不隐藏立绘，因此不会和本卡状态栏打架。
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
    // 动态分流：不在加载期按 SPR_OPEN_VER 提前退出，改由 isActiveWork() 随聊天切换判定。
  } catch (eGG0) {}

  /* ★ 2026-11-26（作者：文字版正文插图不显示了）：原来这里按 thUiModeIs('text') 加了门禁，
     脚本 iframe 里拿不到模式就误判成非文字版、直接 return ⇒ 插图一个都不渲染。
     22 只处理正文里的 <插图>，游戏版壳里没有这种正文，天然不会误伤 ⇒ 取消门禁，始终运行。 */


  var VER = 'v27-20261212';
  function isActiveWork(){if(_sprGM!=='text')return true;try{if(typeof HOST!=='undefined'&&HOST&&typeof HOST.sprWorkModeNow==='function')return HOST.sprWorkModeNow()==='summer';}catch(e0){}try{return kxqRoute.get('text')==='summer';}catch(e1){return true;}}
  var STYLE_ID = 'th-illu-styles';
  var POLL_MS = 1000;
  /* 自动轮播间隔：一张图停 2 秒 */
  var ROTATE_MS = 2000;

  /* ══════════════════════════════════════════════════════════
     图组库：键「人物|动作」→ 有序 URL 数组（顺序 = 播放顺序）
     由 07-图床同步.js 从同层版提取，勿手改；要改先改同层版再重跑。
     ══════════════════════════════════════════════════════════ */
  var GALLERY_POOLS = {"灯里|接吻":["http://127.0.0.1:8125/img/pictures/Akari%20CG2_0000.png","http://127.0.0.1:8125/img/pictures/Akari%20CG2_0001.png","http://127.0.0.1:8125/img/pictures/Akari%20CG2_0002.png","http://127.0.0.1:8125/img/pictures/Akari%20CG2_0003.png","http://127.0.0.1:8125/img/pictures/AkariHCG2_0000.png","http://127.0.0.1:8125/img/pictures/AkariHCG2_0001.png","http://127.0.0.1:8125/img/pictures/AkariHCG2_0002.png","http://127.0.0.1:8125/img/pictures/AkariHCG2_0003.png","http://127.0.0.1:8125/img/pictures/AkariHCG2_0004.png","http://127.0.0.1:8125/img/pictures/AkariHCG2_0005.png","http://127.0.0.1:8125/img/pictures/AkariHCG2_0006.png","http://127.0.0.1:8125/img/pictures/AkariHCG2_0007.png"],"灯里|后入":["http://127.0.0.1:8125/img/pictures/Akari%20CG3_0000.png","http://127.0.0.1:8125/img/pictures/Akari%20CG3_0001.png","http://127.0.0.1:8125/img/pictures/Akari%20CG3_0002.png","http://127.0.0.1:8125/img/pictures/Akari%20CG3_0003.png","http://127.0.0.1:8125/img/pictures/Akari%20CG3_0004.png","http://127.0.0.1:8125/img/pictures/Akari%20CG3_0005.png","http://127.0.0.1:8125/img/pictures/AkariHCG3_0000.png","http://127.0.0.1:8125/img/pictures/AkariHCG3_0001.png","http://127.0.0.1:8125/img/pictures/AkariHCG3_0002.png","http://127.0.0.1:8125/img/pictures/AkariHCG3_0003.png","http://127.0.0.1:8125/img/pictures/AkariHCG3_0004.png","http://127.0.0.1:8125/img/pictures/AkariHCG3_0005.png","http://127.0.0.1:8125/img/pictures/AkariHCG3_0006.png","http://127.0.0.1:8125/img/pictures/AkariHCG3_0007.png","http://127.0.0.1:8125/img/pictures/AkariHCG3_0008.png","http://127.0.0.1:8125/img/pictures/AkariHCG3_0009.png","http://127.0.0.1:8125/img/pictures/AkariHCG3_0010.png","http://127.0.0.1:8125/img/pictures/AkariHCG3_0011.png","http://127.0.0.1:8125/img/pictures/AkariHCG3_0012.png","http://127.0.0.1:8125/img/pictures/AkariHCG3_0013.png","http://127.0.0.1:8125/img/pictures/AkariHCG3_0014.png","http://127.0.0.1:8125/img/pictures/AkariHCG3_0015.png","http://127.0.0.1:8125/img/pictures/AkariHCG3_0016.png","http://127.0.0.1:8125/img/pictures/AkariHCG3_0017.png","http://127.0.0.1:8125/img/pictures/AkariHCG3_0018.png"],"灯里|胸部":["http://127.0.0.1:8125/img/pictures/Akari%20CG4_0000.png","http://127.0.0.1:8125/img/pictures/Akari%20CG4_0001.png","http://127.0.0.1:8125/img/pictures/Akari%20CG4_0002.png","http://127.0.0.1:8125/img/pictures/Akari%20CG4_0003.png","http://127.0.0.1:8125/img/pictures/Akari%20CG4_0004.png"],"灯里|乳交特写":["http://127.0.0.1:8125/img/pictures/Akari%20CG5_0000.png","http://127.0.0.1:8125/img/pictures/Akari%20CG5_0001.png","http://127.0.0.1:8125/img/pictures/Akari%20CG5_0002.png","http://127.0.0.1:8125/img/pictures/Akari%20CG5_0003.png","http://127.0.0.1:8125/img/pictures/Akari%20CG5_0004.png","http://127.0.0.1:8125/img/pictures/Akari%20CG5_0005.png","http://127.0.0.1:8125/img/pictures/Akari%20CG5_0006.png","http://127.0.0.1:8125/img/pictures/Akari%20CG5_0007.png"],"灯里|手交":["http://127.0.0.1:8125/img/pictures/Akari%20CG6_0000.png","http://127.0.0.1:8125/img/pictures/Akari%20CG6_0001.png","http://127.0.0.1:8125/img/pictures/Akari%20CG6_0002.png","http://127.0.0.1:8125/img/pictures/Akari%20CG6_0003.png"],"灯里|乳交":["http://127.0.0.1:8125/img/pictures/AkariHCG1_0000.png","http://127.0.0.1:8125/img/pictures/AkariHCG1_0001.png","http://127.0.0.1:8125/img/pictures/AkariHCG1_0002.png","http://127.0.0.1:8125/img/pictures/AkariHCG1_0003.png","http://127.0.0.1:8125/img/pictures/AkariHCG1_0004.png","http://127.0.0.1:8125/img/pictures/AkariHCG1_0005.png","http://127.0.0.1:8125/img/pictures/AkariHCG1_0006.png","http://127.0.0.1:8125/img/pictures/AkariHCG1_0007.png","http://127.0.0.1:8125/img/pictures/AkariHCG1_0008.png","http://127.0.0.1:8125/img/pictures/AkariHCG1_0009.png","http://127.0.0.1:8125/img/pictures/AkariHCG1_0010.png","http://127.0.0.1:8125/img/pictures/AkariHCG1_0011.png","http://127.0.0.1:8125/img/pictures/AkariHCG1_0012.png"],"镜|手交":["http://127.0.0.1:8125/img/pictures/Kagami%20CG2_0000.png","http://127.0.0.1:8125/img/pictures/Kagami%20CG2_0001.png","http://127.0.0.1:8125/img/pictures/Kagami%20CG2_0002.png","http://127.0.0.1:8125/img/pictures/Kagami%20CG2_0003.png","http://127.0.0.1:8125/img/pictures/KagamiHCG2_0000.png","http://127.0.0.1:8125/img/pictures/KagamiHCG2_0001.png","http://127.0.0.1:8125/img/pictures/KagamiHCG2_0002.png","http://127.0.0.1:8125/img/pictures/KagamiHCG2_0003.png","http://127.0.0.1:8125/img/pictures/KagamiHCG2_0004.png","http://127.0.0.1:8125/img/pictures/KagamiHCG2_0005.png","http://127.0.0.1:8125/img/pictures/KagamiHCG2_0006.png","http://127.0.0.1:8125/img/pictures/KagamiHCG2_0007.png","http://127.0.0.1:8125/img/pictures/KagamiHCG2_0008.png","http://127.0.0.1:8125/img/pictures/KagamiHCG2_0009.png","http://127.0.0.1:8125/img/pictures/KagamiHCG2_0010.png","http://127.0.0.1:8125/img/pictures/KagamiHCG2_0011.png"],"镜|后入":["http://127.0.0.1:8125/img/pictures/Kagami%20CG3_0000.png","http://127.0.0.1:8125/img/pictures/Kagami%20CG3_0001.png","http://127.0.0.1:8125/img/pictures/Kagami%20CG3_0002.png","http://127.0.0.1:8125/img/pictures/Kagami%20CG3_0003.png","http://127.0.0.1:8125/img/pictures/KagamiHCG3_0000.png","http://127.0.0.1:8125/img/pictures/KagamiHCG3_0001.png","http://127.0.0.1:8125/img/pictures/KagamiHCG3_0002.png","http://127.0.0.1:8125/img/pictures/KagamiHCG3_0003.png","http://127.0.0.1:8125/img/pictures/KagamiHCG3_0004.png","http://127.0.0.1:8125/img/pictures/KagamiHCG3_0005.png","http://127.0.0.1:8125/img/pictures/KagamiHCG3_0006.png","http://127.0.0.1:8125/img/pictures/KagamiHCG3_0007.png","http://127.0.0.1:8125/img/pictures/KagamiHCG3_0008.png","http://127.0.0.1:8125/img/pictures/KagamiHCG3_0009.png","http://127.0.0.1:8125/img/pictures/KagamiHCG3_0010.png","http://127.0.0.1:8125/img/pictures/KagamiHCG3_0011.png","http://127.0.0.1:8125/img/pictures/KagamiHCG3_0012.png","http://127.0.0.1:8125/img/pictures/KagamiHCG3_0013.png","http://127.0.0.1:8125/img/pictures/KagamiHCG3_0014.png","http://127.0.0.1:8125/img/pictures/KagamiHCG3_0015.png"],"镜|偷窥":["http://127.0.0.1:8125/img/pictures/Kagami%20CG4_0000.png","http://127.0.0.1:8125/img/pictures/Kagami%20CG4_0001.png","http://127.0.0.1:8125/img/pictures/Kagami%20CG4_0002.png","http://127.0.0.1:8125/img/pictures/Kagami%20CG4_0003.png","http://127.0.0.1:8125/img/pictures/Kagami%20CG4_0004.png"],"镜|口交":["http://127.0.0.1:8125/img/pictures/KagamiHCG1_0000.png","http://127.0.0.1:8125/img/pictures/KagamiHCG1_0001.png","http://127.0.0.1:8125/img/pictures/KagamiHCG1_0002.png","http://127.0.0.1:8125/img/pictures/KagamiHCG1_0003.png","http://127.0.0.1:8125/img/pictures/KagamiHCG1_0004.png","http://127.0.0.1:8125/img/pictures/KagamiHCG1_0005.png","http://127.0.0.1:8125/img/pictures/KagamiHCG1_0006.png","http://127.0.0.1:8125/img/pictures/KagamiHCG1_0007.png","http://127.0.0.1:8125/img/pictures/KagamiHCG1_0008.png"],"美雪|立绘/场景":["http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0000.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0001.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0002.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0003.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0004.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0005.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0006.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0007.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0008.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0009.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0010.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0011.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0012.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0013.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0014.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0015.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0016.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0017.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0018.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0019.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0020.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0021.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0022.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_0023.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_2_0000.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_2_0001.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_2_0002.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_2_0003.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_2_0004.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_2_0005.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_2_0006.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_2_0007.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_2_0008.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_2_0009.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_2_0010.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_2_0011.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_2_0012.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_2_0013.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_2_0014.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_2_0015.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_Cut-in%201.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_Cut-in%202.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_Cut-in%203.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_I%203.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_I%204.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_I%205.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_I%206.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_I.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_My%202.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG1_My%207.png"],"美雪|分镜":["http://127.0.0.1:8125/img/pictures/Miyuki%20CG2_0000.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG2_0001.png"],"美雪|地图":["http://127.0.0.1:8125/img/pictures/Miyuki%20CG3_0000.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG6_0000.png"],"美雪|授乳":["http://127.0.0.1:8125/img/pictures/Miyuki%20CG4_0000.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG4_0001.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG4_0002.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG4_0003.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG4_0004.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG4_0005.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG4_0006.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG4_0007.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG4_0008.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG4_0009.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG4_0010.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG4_0011.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG4_0012.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG4_0013.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG4_0014.png"],"美雪|后入":["http://127.0.0.1:8125/img/pictures/Miyuki%20CG5_0000.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG5_0001.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG5_0002.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG5_0003.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG5_0004.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG5_0005.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG5_0006.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG5_0007.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG5_0008.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG5_0009.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG5_0010.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG5_0011.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG5_0012.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG5_0013.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG5_0014.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG5_0015.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG5_0016.png"],"美雪|授乳特写":["http://127.0.0.1:8125/img/pictures/Miyuki%20CG7_0000.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG7_0001.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG7_0002.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG7_0003.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG7_0004.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG7_0005.png","http://127.0.0.1:8125/img/pictures/Miyuki%20CG7_0006.png"],"美月|立绘":["http://127.0.0.1:8125/img/pictures/MizukiHCG1_0000.png","http://127.0.0.1:8125/img/pictures/MizukiHCG1_0001.png","http://127.0.0.1:8125/img/pictures/MizukiHCG1_0002.png","http://127.0.0.1:8125/img/pictures/MizukiHCG1_0003.png","http://127.0.0.1:8125/img/pictures/MizukiHCG1_0004.png","http://127.0.0.1:8125/img/pictures/MizukiHCG1_0005.png","http://127.0.0.1:8125/img/pictures/MizukiHCG1_0006.png","http://127.0.0.1:8125/img/pictures/MizukiHCG1_0007.png"],"美月|接吻":["http://127.0.0.1:8125/img/pictures/MizukiHCG2_0000.png","http://127.0.0.1:8125/img/pictures/MizukiHCG2_0001.png","http://127.0.0.1:8125/img/pictures/MizukiHCG2_0002.png","http://127.0.0.1:8125/img/pictures/MizukiHCG2_0003.png","http://127.0.0.1:8125/img/pictures/MizukiHCG2_0004.png","http://127.0.0.1:8125/img/pictures/MizukiHCG2_0005.png","http://127.0.0.1:8125/img/pictures/MizukiHCG2_0006.png","http://127.0.0.1:8125/img/pictures/MizukiHCG2_0007.png","http://127.0.0.1:8125/img/pictures/MizukiHCG2_0008.png","http://127.0.0.1:8125/img/pictures/MizukiHCG2_0009.png","http://127.0.0.1:8125/img/pictures/MizukiHCG2_0010.png","http://127.0.0.1:8125/img/pictures/MizukiHCG2_0011.png"],"美月|后入":["http://127.0.0.1:8125/img/pictures/MizukiHCG3_0000.png","http://127.0.0.1:8125/img/pictures/MizukiHCG3_0001.png","http://127.0.0.1:8125/img/pictures/MizukiHCG3_0002.png","http://127.0.0.1:8125/img/pictures/MizukiHCG3_0003.png","http://127.0.0.1:8125/img/pictures/MizukiHCG3_0004.png","http://127.0.0.1:8125/img/pictures/MizukiHCG3_0005.png","http://127.0.0.1:8125/img/pictures/MizukiHCG3_0006.png","http://127.0.0.1:8125/img/pictures/MizukiHCG3_0007.png","http://127.0.0.1:8125/img/pictures/MizukiHCG3_0008.png","http://127.0.0.1:8125/img/pictures/MizukiHCG3_0009.png","http://127.0.0.1:8125/img/pictures/MizukiHCG3_0010.png","http://127.0.0.1:8125/img/pictures/MizukiHCG3_0011.png"],"莉音|臀部":["http://127.0.0.1:8125/img/pictures/Rion%20CG1_0000.png","http://127.0.0.1:8125/img/pictures/Rion%20CG1_0001.png","http://127.0.0.1:8125/img/pictures/Rion%20CG1_0002.png","http://127.0.0.1:8125/img/pictures/Rion%20CG1_0003.png","http://127.0.0.1:8125/img/pictures/Rion%20CG1_0004.png","http://127.0.0.1:8125/img/pictures/Rion%20CG1_0005.png","http://127.0.0.1:8125/img/pictures/Rion%20CG1_0006.png","http://127.0.0.1:8125/img/pictures/Rion%20CG1_0007.png","http://127.0.0.1:8125/img/pictures/Rion%20CG1_0008.png","http://127.0.0.1:8125/img/pictures/Rion%20CG1_0009.png","http://127.0.0.1:8125/img/pictures/Rion%20CG1_0010.png","http://127.0.0.1:8125/img/pictures/Rion%20CG1_0011.png","http://127.0.0.1:8125/img/pictures/Rion%20CG1_0012.png","http://127.0.0.1:8125/img/pictures/Rion%20CG1_0013.png","http://127.0.0.1:8125/img/pictures/Rion%20CG1_0014.png","http://127.0.0.1:8125/img/pictures/Rion%20CG1_0015.png","http://127.0.0.1:8125/img/pictures/Rion%20CG1_0016.png","http://127.0.0.1:8125/img/pictures/Rion%20CG1_0017.png","http://127.0.0.1:8125/img/pictures/Rion%20CG1_0018.png","http://127.0.0.1:8125/img/pictures/Rion%20CG1_0019.png","http://127.0.0.1:8125/img/pictures/Rion%20CG1_0020.png","http://127.0.0.1:8125/img/pictures/Rion%20CG1_0021.png","http://127.0.0.1:8125/img/pictures/Rion%20CG1_0022.png"],"莉音|做爱":["http://127.0.0.1:8125/img/pictures/Rion%20CG2_0000.png","http://127.0.0.1:8125/img/pictures/Rion%20CG2_0001.png","http://127.0.0.1:8125/img/pictures/Rion%20CG2_0002.png","http://127.0.0.1:8125/img/pictures/Rion%20CG2_0003.png"],"莉音|场景":["http://127.0.0.1:8125/img/pictures/Rion%20CG3_0000.png"],"莉音|夜景":["http://127.0.0.1:8125/img/pictures/Rion%20CG4_0000.png"],"莉音|后入":["http://127.0.0.1:8125/img/pictures/Rion%20CG5_0000.png","http://127.0.0.1:8125/img/pictures/Rion%20CG5_0001.png","http://127.0.0.1:8125/img/pictures/Rion%20CG5_0002.png","http://127.0.0.1:8125/img/pictures/Rion%20CG5_0003.png","http://127.0.0.1:8125/img/pictures/Rion%20CG5_0004.png","http://127.0.0.1:8125/img/pictures/Rion%20CG5_0005.png","http://127.0.0.1:8125/img/pictures/Rion%20CG5_0006.png"],"莉音|地图":["http://127.0.0.1:8125/img/pictures/Rion%20CG6_0000.png","http://127.0.0.1:8125/img/pictures/Rion%20CG6_0001.png"],"莉音|后入特写":["http://127.0.0.1:8125/img/pictures/Rion%20CG7_0000.png","http://127.0.0.1:8125/img/pictures/Rion%20CG7_0001.png","http://127.0.0.1:8125/img/pictures/Rion%20CG7_0002.png","http://127.0.0.1:8125/img/pictures/Rion%20CG7_0003.png","http://127.0.0.1:8125/img/pictures/Rion%20CG7_0004.png"],"雫|偷窥":["http://127.0.0.1:8125/img/pictures/ShizukuHCG2_0000.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG2_0001.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG2_0002.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG2_0003.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG2_0004.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG2_0005.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG2_0006.png"],"雫|后入":["http://127.0.0.1:8125/img/pictures/ShizukuHCG3_0000.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG3_0001.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG3_0002.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG3_0003.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG3_0004.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG3_0005.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG3_0006.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG3_0007.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG3_0008.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG3_0009.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG3_0010.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG3_0011.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG3_0012.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG3_0013.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG3_0014.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG3_0015.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG3_0016.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG3_0017.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG3_0018.png","http://127.0.0.1:8125/img/pictures/ShizukuHCG3_0019.png"],"凉花|骑乘":["http://127.0.0.1:8125/img/pictures/Suzuka%20CG2_0000.png","http://127.0.0.1:8125/img/pictures/Suzuka%20CG2_0001.png","http://127.0.0.1:8125/img/pictures/Suzuka%20CG2_0002.png","http://127.0.0.1:8125/img/pictures/Suzuka%20CG2_0003.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG2_0000.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG2_0001.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG2_0002.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG2_0003.png"],"凉花|乳交":["http://127.0.0.1:8125/img/pictures/SuzukaCG6_0000.png","http://127.0.0.1:8125/img/pictures/SuzukaCG6_0001.png","http://127.0.0.1:8125/img/pictures/SuzukaCG6_0002.png","http://127.0.0.1:8125/img/pictures/SuzukaCG6_0003.png"],"凉花|后入":["http://127.0.0.1:8125/img/pictures/SuzukaHCG1_0000.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG1_0001.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG1_0002.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG1_0003.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG1_0004.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG1_0005.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG1_0006.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG1_0007.png"],"凉花|做爱":["http://127.0.0.1:8125/img/pictures/SuzukaHCG3_0000.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG3_0001.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG3_0002.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG3_0003.png"],"凉花|后入特写":["http://127.0.0.1:8125/img/pictures/SuzukaHCG4_0000.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG4_0001.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG4_0002.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG4_0003.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG4_0004.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG4_0005.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG4_0006.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG4_0007.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG4_0008.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG4_0009.png"],"凉花|手交":["http://127.0.0.1:8125/img/pictures/SuzukaHCG5_0000.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG5_0001.png","http://127.0.0.1:8125/img/pictures/SuzukaHCG5_0002.png"],"结衣|乳交":["http://127.0.0.1:8125/img/pictures/Yui%20CG1_0000.png","http://127.0.0.1:8125/img/pictures/Yui%20CG1_0001.png","http://127.0.0.1:8125/img/pictures/Yui%20CG1_0002.png","http://127.0.0.1:8125/img/pictures/Yui%20CG1_0003.png","http://127.0.0.1:8125/img/pictures/Yui%20CG1_0004.png","http://127.0.0.1:8125/img/pictures/Yui%20CG1_0005.png","http://127.0.0.1:8125/img/pictures/Yui%20CG1_0006.png"],"结衣|立绘/对话":["http://127.0.0.1:8125/img/pictures/Yui%20CG2_0000.png","http://127.0.0.1:8125/img/pictures/Yui%20CG2_0001.png","http://127.0.0.1:8125/img/pictures/Yui%20CG2_0002.png","http://127.0.0.1:8125/img/pictures/Yui%20CG2_0003.png","http://127.0.0.1:8125/img/pictures/Yui%20CG2_0004.png","http://127.0.0.1:8125/img/pictures/Yui%20CG2_0005.png","http://127.0.0.1:8125/img/pictures/Yui%20CG2_0006.png","http://127.0.0.1:8125/img/pictures/Yui%20CG2_0007.png","http://127.0.0.1:8125/img/pictures/Yui%20CG2_0008.png","http://127.0.0.1:8125/img/pictures/Yui%20CG2_0009.png","http://127.0.0.1:8125/img/pictures/Yui%20CG2_0010.png","http://127.0.0.1:8125/img/pictures/Yui%20CG2_0011.png","http://127.0.0.1:8125/img/pictures/Yui%20CG2_0012.png"],"结衣|做爱":["https://gh-proxy.com/https://raw.githubusercontent.com/cesareborgia576-cloud/kxq-assets/main/cg/yui-cg3-f10.webp"],"结衣|后入":["http://127.0.0.1:8125/img/pictures/Yui%20CG4_0000.png","http://127.0.0.1:8125/img/pictures/Yui%20CG4_0001.png","http://127.0.0.1:8125/img/pictures/Yui%20CG4_0002.png","http://127.0.0.1:8125/img/pictures/Yui%20CG4_0003.png","http://127.0.0.1:8125/img/pictures/Yui%20CG4_0004.png","http://127.0.0.1:8125/img/pictures/Yui%20CG4_0005.png","http://127.0.0.1:8125/img/pictures/Yui%20CG4_0006.png","http://127.0.0.1:8125/img/pictures/Yui%20CG4_0007.png","http://127.0.0.1:8125/img/pictures/Yui%20CG4_0008.png","http://127.0.0.1:8125/img/pictures/Yui%20CG4_0009.png","http://127.0.0.1:8125/img/pictures/Yui%20CG4_0010.png"],"结衣|胸部特写":["http://127.0.0.1:8125/img/pictures/Yui%20CG5_0000.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0001.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0002.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0003.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0004.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0005.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0006.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0007.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0008.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0009.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0010.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0011.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0012.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0013.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0014.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0015.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0016.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0017.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0018.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0019.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0020.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0021.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0022.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0023.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0024.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0025.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_0026.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_map.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_se_0000.png","http://127.0.0.1:8125/img/pictures/Yui%20CG5_se_0001.png"],"结衣|口交":["http://127.0.0.1:8125/img/pictures/Yui%20CG6_0000.png","http://127.0.0.1:8125/img/pictures/Yui%20CG6_0001.png","http://127.0.0.1:8125/img/pictures/Yui%20CG6_0002.png","http://127.0.0.1:8125/img/pictures/Yui%20CG6_0003.png","http://127.0.0.1:8125/img/pictures/Yui%20CG6_ground.png"],"结衣|做爱动画":["https://gh-proxy.com/https://raw.githubusercontent.com/cesareborgia576-cloud/kxq-assets/main/anim/yui-cg3.webp"]};

  /* ══════════════════════════════════════════════════════════
     ★★★ v13：闭合标签必须是**可选的** ★★★

     这是 v9.6/v9.7「插图死活不出来」的真凶，比 <q> 那次更隐蔽。

     酒馆 messageFormatting 在 showdown 之后还要过一遍 DOMPurify：
       public/script.js: ~1793  DOMPurify.sanitize(mes, { MESSAGE_SANITIZE: true })

     实测三阶段的产物（真实正文「静奈那双眼眸。\n<插图>…</插图>\n…」）：

       ① 原文           <插图>春日久美子｜手交</插图>
       ② showdown 后    <p>…<br>                             ← DOM：TXT "<插图>春日久美子｜手交" + CMT "插图"
          <插图>春日久美子｜手交</插图><br> …
       ③ DOMPurify 后   <p>…<br>                             ← CMT 被删了！只剩
          &lt;插图&gt;春日久美子｜手交<br> …                    TXT "\n<插图>春日久美子｜手交"

     两件事同时发生：
       · DOMPurify **默认删除 HTML 注释** ⇒ 我们原来靠注释节点补回的 </插图> 没了
       · 未闭合的开标签被转义成 &lt;插图&gt;

     所以真实 DOM 里既没有注释、也没有闭合标签，只剩一个裸的
     "<插图>春日久美子｜手交" 文本。任何要求 </插图> 的正则必然全灭。

     结论：正则里 </插图> 一律写成可选；携带的信息到行尾/`<`/换行就算结束。
     这也顺带兼容玩家手写漏了闭合标签的情况。
     ══════════════════════════════════════════════════════════ */
  /* ⚠ act 必须是**贪婪**的 [^<\n]{1,20}，不能写 {1,20}?。
     原因：后面跟的是可选组 (?:<\/插图>)?，惰性量词会为了「让后面能匹配」
     而在最早的位置收手 —— 实测「<插图>春日久美子｜手交」被截成
     who=春日久美子 / act=手（「交」被丢掉），查图组库当然查不到。
     贪婪 + 字符类里排除 `<` 和换行，天然会在标签边界停下，够用。 */
  var ILLU_BODY = '\\s*([^<｜|\\n]{1,20}?)\\s*[｜|]\\s*([^<\\n]{1,20})(?:\\s*[｜|]\\s*图床[:：]\\s*<?(https?:\\/\\/[^<>\\s"]+?)>?)?\\s*';
  /* 带 <插图> 前缀的完整模式，替换段要拿它 new RegExp(…,'g') 逐个匹配 */
  var ILLU_BODY_PATTERN = '<插图>' + ILLU_BODY + '(?:<\\/插图>)?';
  /* 闭合标签可选：有就吃，没有也不影响 */
  var ILLU_RE = new RegExp(ILLU_BODY_PATTERN, 'g');
  /* 同上，但要求必须闭合 —— 只在极少数「想严格一点」的地方用，正常别用 */
  var ILLU_RE_STRICT = new RegExp('<插图>' + ILLU_BODY + '<\\/插图>', 'g');


  /* 解析：返回 [{who, act, urls}] —— 纯函数，04 单测直接调 */
  function parseIllus(text) {
    var out = [];
    var s = String(text == null ? '' : text);
    var m;
    ILLU_RE.lastIndex = 0;
    while ((m = ILLU_RE.exec(s)) !== null) {
      var who = String(m[1] || '').trim();
      var act = String(m[2] || '').trim();
      if (!who || !act) continue;
      var far = false;
      var _fm = /^(.*?)[｜|]\s*(远景|全屏)\s*$/.exec(act);
      if (_fm) { act = String(_fm[1] || '').trim(); far = _fm[2] === '远景'; }
      else { var _fp = /^远景[:：]\s*(.+)$/.exec(act); if (_fp) { act = String(_fp[1] || '').trim(); far = true; } }
      if (!act) continue;
      var urls = poolOf(who, act);
      /* 兼容老写法：标签里自带 URL 就直接用它 */
      if (!urls.length && m[3]) urls = [String(m[3]).trim()];
      out.push({ who: who, act: act, urls: urls, far: far });
    }
    return out;
  }

  /* 查表。动作名容错：「口交2」「口交3」这类序号先剥掉；
     再退一步按前缀匹配，让「做爱」也能吃到「做爱女上位」的图组。 */
  var _aliasCache = {};
  /* ★★ 2026-11-29（作者：喂奶呢，怎么不见）—— 文字版这条链原来是「裸文本直接查旧池」：
     ① 不认「喂奶 / 吃奶 / 哺乳」这类口语（只有 13-gal 的 actionKeyOf 会归一）
     ② 只查 GALLERY_POOLS（旧池），新池 NEW_ART_GALLERY_POOLS 里的动作（做爱前夕 / 足交 / 授乳）
        在旧池没有键时一个都查不到。
     现在：先用 13-gal 导出的 __galActionKey 归一动作名，再优先走它的 __galPoolOf
     （那套会按「旧插图 / 新插图 / 融合」正确取池），拿不到才退回本地旧池。 */
  function normAct(act) {
    var a = String(act || '').trim();
    try {
      var f = null;
      var scopes = [];
      try { scopes.push(HOST); } catch (e0) {}
      try { scopes.push(window); } catch (e1) {}
      try { if (window.parent && window.parent !== window) scopes.push(window.parent); } catch (e2) {}
      try { if (window.top && window.top !== window) scopes.push(window.top); } catch (e3) {}
      for (var i = 0; i < scopes.length; i++) {
        try { if (scopes[i] && typeof scopes[i].__galActionKey === 'function') { f = scopes[i].__galActionKey; break; } } catch (e4) {}
      }
      if (f) { var k = String(f(a) || ''); if (k) return k; }
    } catch (e) {}
    return a;
  }
  function hostPool(who, act) {
    try {
      var f = null;
      var scopes = [];
      try { scopes.push(HOST); } catch (e0) {}
      try { scopes.push(window); } catch (e1) {}
      try { if (window.parent && window.parent !== window) scopes.push(window.parent); } catch (e2) {}
      try { if (window.top && window.top !== window) scopes.push(window.top); } catch (e3) {}
      for (var i = 0; i < scopes.length; i++) {
        try { if (scopes[i] && typeof scopes[i].__galPoolOf === 'function') { f = scopes[i].__galPoolOf; break; } } catch (e4) {}
      }
      if (f) { var arr = f(who + '|' + act); if (arr && arr.length) return arr; }
    } catch (e) {}
    return null;
  }

  function poolOf(who, act) {
    var n = String(who || '').trim();
    var a0 = String(act || '').trim();
    if (!n || !a0) return [];
    /* ★ 单卡：夏日插图池由核心模块统一提供（游戏版/文字版同一份） */
    var _kxp = (typeof HOST !== 'undefined' && HOST && HOST.__KXQ_POOLS) || window.__KXQ_POOLS || (window.top && window.top.__KXQ_POOLS) || (window.parent && window.parent.__KXQ_POOLS) || null;
    /* ★ 2026-12-01：单卡以 __KXQ_POOLS 为唯一真相源。查不到就返回空，
       绝不再退回旧春日 GALLERY_POOLS —— 那套里有大量错图（镜|口交 实际是乳交）。 */
    if (_kxp) {
      if (_kxp[n + '|' + a0]) return _kxp[n + '|' + a0];
      if (a0 === '喂奶' && _kxp[n + '|授乳']) return _kxp[n + '|授乳'];
      if (a0 === '吸奶' && _kxp[n + '|授乳']) return _kxp[n + '|授乳'];
      var _bare = a0.replace(/\s*\d+$/, '');
      if (_kxp[n + '|' + _bare]) return _kxp[n + '|' + _bare];
      var _pre = n + '|';
      for (var _kk in _kxp) {
        if (_kk.indexOf(_pre) !== 0) continue;
        var _ka = _kk.slice(_pre.length);
        if (_ka.indexOf(a0) === 0 || a0.indexOf(_ka) === 0) return _kxp[_kk];
      }
      return [];
    }
    var key = n + '|' + a0;
    if (Object.prototype.hasOwnProperty.call(_aliasCache, key)) return _aliasCache[key];

    var a = normAct(a0);
    var viaHost = hostPool(n, a);
    if (viaHost && viaHost.length) { _aliasCache[key] = viaHost; return viaHost; }

    var hit = GALLERY_POOLS[n + '|' + a];
    if (!hit) hit = GALLERY_POOLS[key];
    if (!hit) {
      var bare = a.replace(/\s*\d+$/, '');
      hit = GALLERY_POOLS[n + '|' + bare];
    }
    if (!hit) {
      /* 前缀匹配：同一个人、动作名以此开头 */
      var pre = n + '|';
      for (var k in GALLERY_POOLS) {
        if (k.indexOf(pre) !== 0) continue;
        var ka = k.slice(pre.length);
        if (ka.indexOf(a) === 0 || a.indexOf(ka) === 0) { hit = GALLERY_POOLS[k]; break; }
      }
    }
    _aliasCache[key] = hit || [];
    return _aliasCache[key];
  }

  var CSS = [
    '.thillu{margin:12px 0;text-align:center;}',
    '.thillu-anim-stage{display:block;image-rendering:auto;background-repeat:no-repeat;background-color:transparent!important;}',
    '.thillu-anim .thillu-frame{max-width:100%;}',
    '.thillu-sheet-frame{background:transparent!important;}',
    '.thillu-frame{position:relative;display:inline-block;max-width:88%;border-radius:10px;overflow:hidden;',
    'box-shadow:0 4px 14px rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.12);',
    'background:transparent!important;line-height:0;}',
    '.thillu-frame img{max-width:100%;height:auto;display:block;}',
    /* 左右热区：点左边上一张、点右边下一张。鼠标悬浮才显形，不挡图。 */
    '.thillu-hot{position:absolute;top:0;bottom:0;width:28%;cursor:pointer;opacity:0;',
    'transition:opacity .15s;display:flex;align-items:center;justify-content:center;',
    'font-size:20px;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,.7);user-select:none;}',
    '.thillu-hot.left{left:0;}',
    '.thillu-hot.right{right:0;}',
    '.thillu-frame:hover .thillu-hot{opacity:.55;}',
    '.thillu-hot:hover{opacity:.95 !important;background:rgba(0,0,0,.18);}',
    /* 固定状态角标：钉住了才出现，避免玩家不知道为什么不动了 */
    '.thillu-pin{position:absolute;top:6px;right:6px;font-size:10px;line-height:1;',
    'padding:4px 7px;border-radius:999px;background:rgba(245,158,11,.9);color:#1a1a1a;',
    'font-family:inherit;user-select:none;letter-spacing:.3px;}',
    '.thillu-bar{margin-top:6px;display:flex;gap:8px;justify-content:center;align-items:center;flex-wrap:wrap;}',
    '.thillu-btn{font-size:11px;line-height:1;padding:5px 10px;border-radius:999px;cursor:pointer;',
    'background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.2);color:inherit;',
    'font-family:inherit;user-select:none;}',
    '.thillu-btn:hover{background:rgba(255,255,255,.16);}',
    '.thillu-btn:active{transform:translateY(1px);}',
    '.thillu-btn.on{background:rgba(245,158,11,.85);color:#1a1a1a;border-color:transparent;}',
    '.thillu-cap{font-size:11px;opacity:.65;letter-spacing:.2px;}',
    '.thillu-num{width:44px!important;height:24px!important;box-sizing:border-box!important;font-size:11px!important;line-height:1!important;padding:3px 6px!important;border-radius:6px!important;border:1px solid rgba(255,255,255,.25)!important;background:#1a1610!important;color:#f0e6d2!important;font-family:inherit!important;text-align:center!important;outline:none!important;appearance:textfield!important;-moz-appearance:textfield!important;}',
    '.thillu-num:focus{border-color:rgba(245,158,11,.85)!important;background:#241d14!important;}',
    '.thillu-num::-webkit-outer-spin-button,.thillu-num::-webkit-inner-spin-button{-webkit-appearance:none!important;margin:0!important;}',
    /* 进度小点：一组几张就几个点，看得出还剩几张 */
    '.thillu-dots{display:flex;gap:4px;align-items:center;}',
    '.thillu-dot{width:5px;height:5px;border-radius:50%;background:rgba(255,255,255,.22);',
    'transition:background .2s,transform .2s;}',
    '.thillu-dot.on{background:rgba(255,255,255,.85);transform:scale(1.35);}',
    '.thillu-far-frame{display:block!important;width:100%!important;max-width:88%!important;margin:0 auto!important;background:transparent!important;}',
    '.thillu-far-stage{position:relative;width:100%;max-width:100%;background:transparent!important;background-repeat:no-repeat;image-rendering:pixelated;overflow:hidden;}',
    '.thillu-far-sprite{position:absolute;inset:0;background-repeat:no-repeat;image-rendering:pixelated;}',
    '.thillu-far-tag{position:absolute;left:8px;top:8px;font-size:10px;line-height:1;padding:3px 8px;border-radius:999px;background:rgba(0,0,0,.55);color:#fde68a;letter-spacing:1px;}',
    '.thillu-broken{font-size:12px;opacity:.7;padding:10px;border-radius:8px;',
    'border:1px dashed rgba(255,255,255,.25);display:inline-block;}'
  ,
    '.thillu-frame,.thillu-sheet-frame,.thillu-far-frame{width:calc(88% * var(--th-illu-scale,1)) !important;max-width:100% !important;margin-left:auto !important;margin-right:auto !important;}'
  ].join('');

  var HOST = (function () {
    try { if (window.top && window.top.document && window.top.document.body) return window.top; } catch (e) {}
    try { if (window.parent && window.parent.document && window.parent.document.body) return window.parent; } catch (e) {}
    return window;
  })();
  function getDoc() { try { return HOST.document || document; } catch (e) { return document; } }

  function ensureStyles() {
    var doc = getDoc();
    var st = doc.getElementById(STYLE_ID);
    if (!st) {
      st = doc.createElement('style');
      st.id = STYLE_ID;
      (doc.head || doc.documentElement).appendChild(st);
    }
    if (st.getAttribute('data-ver') !== VER) {
      st.textContent = CSS;
      st.setAttribute('data-ver', VER);
    }
  }

  function mk(tag, cls) { var n = getDoc().createElement(tag); if (cls) n.className = cls; return n; }

  /* ★ 2026-11-26（作者：屏蔽插图无效）—— 真凶：这里原来写的是
     `window.thIllustBlockOn`，可 22 跑在自己的脚本 iframe 里，
     `thIllustBlockOn` 挂在 10-core 那个 iframe / 顶层 window 上，
     本 iframe 的 window 上根本没有 ⇒ 判断永远是 false，屏蔽从来没生效过。
     现在按「本窗口 → HOST → parent → top → 其它 iframe」逐个找，再兜底读 localStorage。 */
  function blockOn() {
    try {
      var scopes = [];
      try { scopes.push(HOST); } catch (e0) {}
      try { scopes.push(window); } catch (e1) {}
      try { if (window.parent && window.parent !== window) scopes.push(window.parent); } catch (e2) {}
      try { if (window.top && window.top !== window) scopes.push(window.top); } catch (e3) {}
      for (var i = 0; i < scopes.length; i++) {
        try {
          if (scopes[i] && typeof scopes[i].thIllustBlockOn === 'function') {
            return !!scopes[i].thIllustBlockOn();
          }
        } catch (e4) {}
      }
      try {
        var d = getDoc();
        var ifr = d.querySelectorAll('iframe');
        for (var j = 0; j < ifr.length; j++) {
          try {
            var w = ifr[j].contentWindow;
            if (w && typeof w.thIllustBlockOn === 'function') return !!w.thIllustBlockOn();
          } catch (e5) {}
        }
      } catch (e6) {}
      var v = null;
      try { v = (HOST.localStorage || localStorage).getItem('SPR_ILLUST_BLOCK'); } catch (e7) {}
      return v === '1';
    } catch (e) { return false; }
  }

  /* 开关一按立刻生效：已渲染的插图块全撤掉，再按当前开关重扫一遍 */
  function applyBlockNow() {
    if (!isActiveWork()) return false;
    try {
      var doc = getDoc();
      var blocks = doc.querySelectorAll('.thillu');
      for (var i = blocks.length - 1; i >= 0; i--) {
        try { if (blocks[i].parentNode) blocks[i].parentNode.removeChild(blocks[i]); } catch (e0) {}
      }
      var mes = doc.querySelectorAll('#chat .mes, .mes[mesid]');
      for (var j = 0; j < mes.length; j++) {
        try { mes[j].removeAttribute('data-thillu-sig'); } catch (e1) {}
      }
      setTimeout(function () { try { scanAll(); } catch (e) {} }, 30);
      return true;
    } catch (e) { return false; }
  }
  // 仅在当前会话归属夏日时接管 HOST.__thIlluApplyBlock。

  /* 建一个插图块。多张图时在**同一个框里**轮播：
       默认 ROTATE_MS（2 秒）自动切一张
       按「⏸ 固定」停住 / 再按「▶ 自动」继续
       ◀ ▶ 或点图左右半边手动翻 —— 手动翻会重新计 2 秒，不会刚翻完就被跳走
     定时器带存活自检：元素脱离文档（swipe 换掉、消息被重建）就自杀，
     否则每换一次 swipe 都会漏一个 interval 在后台空转。 */

  function hostGet(name) {
    var scopes = [];
    try { scopes.push(HOST); } catch (e0) {}
    try { scopes.push(window); } catch (e1) {}
    try { if (window.top && window.top !== window) scopes.push(window.top); } catch (e2) {}
    try { if (window.parent && window.parent !== window) scopes.push(window.parent); } catch (e3) {}
    for (var i = 0; i < scopes.length; i++) {
      try { if (scopes[i] && scopes[i][name]) return scopes[i][name]; } catch (e4) {}
    }
    return null;
  }

  /* 远景动态：像素小人在房间底图上循环。和全屏 HCG 分开，框小、带「远景」角标。 */
  function buildFar(item) {
    var FAR = hostGet('__KXQ_FAR');
    if (!FAR) return null;
    var meta = farMetaOf(item.who, item.act);
    if (!meta) return null;
    var wrap = mk('div', 'thillu');
    var box = mk('div', 'thillu-frame thillu-anim thillu-far-frame');
    var stage = mk('div', 'thillu-far-stage');
    stage.style.background = 'transparent';
    var tag = mk('span', 'thillu-far-tag'); tag.textContent = '远景'; stage.appendChild(tag);
    var sprite = mk('div', 'thillu-far-sprite');
    var fw = Number(meta.fw) || 100, fh = Number(meta.fh) || 100;
    var cols = Math.max(1, Number(meta.cols) || 1), rows = Math.max(1, Number(meta.rows) || 1);
    var framesN = Math.max(1, Number(meta.frames) || cols * rows);
    try {
      stage.style.aspectRatio = fw + ' / ' + fh;
      sprite.style.width = '100%';
      sprite.style.height = '100%';
      sprite.style.backgroundImage = 'url("' + meta.url + '")';
      sprite.style.backgroundRepeat = 'no-repeat';
      sprite.style.backgroundSize = (100 * cols) + '% ' + (100 * rows) + '%';
    } catch (eS) {}
    stage.appendChild(sprite);
    box.appendChild(stage);
    wrap.appendChild(box);

    var fi = 0, paused = false, ms = Number(meta.ms) || 200, _rg = loadRange(item, 'f', framesN), lo = _rg[0], hi = _rg[1];
    var bar = mk('div', 'thillu-bar');
    var btnP = mk('button', 'thillu-btn'); btnP.type = 'button'; btnP.textContent = '⏸ 暂停';
    var btnS = mk('button', 'thillu-btn'); btnS.type = 'button'; btnS.textContent = '速度 ' + ms + 'ms';
    var numA = mk('input', 'thillu-num'); numA.type = 'number'; numA.min = 1; numA.max = framesN; numA.value = 1;
    var numB = mk('input', 'thillu-num'); numB.type = 'number'; numB.min = 1; numB.max = framesN; numB.value = framesN;
    numA.value = lo + 1; numB.value = hi + 1;
    var cap = mk('span', 'thillu-cap');
    var labA = mk('span', 'thillu-cap'); labA.textContent = '循环';
    bar.appendChild(btnP); bar.appendChild(btnS); bar.appendChild(labA); bar.appendChild(numA); bar.appendChild(document.createTextNode('-')); bar.appendChild(numB); bar.appendChild(cap);
    wrap.appendChild(bar);
    function applyFrame() {
      var cx = fi % cols, cy = Math.floor(fi / cols);
      sprite.style.backgroundPosition = (cols > 1 ? (cx * 100 / (cols - 1)) + '%' : '0') + ' ' + (rows > 1 ? (cy * 100 / (rows - 1)) + '%' : '0');
      cap.textContent = '远景·' + item.act + ' 帧 ' + (fi + 1) + '/' + framesN;
    }
    applyFrame();
    function tickFn() {
      try {
        if (!sprite.parentNode || !getDoc().body.contains(sprite)) { clearInterval(timer); return; }
        if (paused) return;
        fi = (fi >= hi) ? lo : (fi + 1);
        applyFrame();
      } catch (e) { clearInterval(timer); }
    }
    var timer = setInterval(tickFn, ms);
    function restart() { if (timer) clearInterval(timer); timer = setInterval(tickFn, ms); }
    btnP.onclick = function (ev) { try { ev.stopPropagation(); } catch (e0) {} paused = !paused; btnP.textContent = paused ? '▶ 播放' : '⏸ 暂停'; };
    var SPEEDS = [300, 200, 150, 120, 80, 50, 30];
    btnS.onclick = function (ev) {
      try { ev.stopPropagation(); } catch (e0) {}
      var si = SPEEDS.indexOf(ms); ms = SPEEDS[(si + 1) % SPEEDS.length];
      btnS.textContent = '速度 ' + ms + 'ms'; restart();
    };
    function readRange() {
      var va = parseInt(numA.value, 10) || 1, vb = parseInt(numB.value, 10) || framesN;
      va = Math.max(1, Math.min(framesN, va)); vb = Math.max(1, Math.min(framesN, vb));
      if (va > vb) { var tv = va; va = vb; vb = tv; }
      numA.value = va; numB.value = vb; lo = va - 1; hi = vb - 1; fi = lo; applyFrame(); saveRange(item, 'f', va, vb);
    }
    numA.onchange = readRange; numB.onchange = readRange;
    return wrap;
  }

  function farMetaOf(who, act) {
    var FAR = hostGet('__KXQ_FAR');
    if (!FAR) return null;
    if (FAR[who + '|' + act]) return FAR[who + '|' + act];
    var a = String(act || '').replace(/特写$/, '');
    if (FAR[who + '|' + a]) return FAR[who + '|' + a];
    var a2 = a.replace(/\d+$/, '');
    if (FAR[who + '|' + a2]) return FAR[who + '|' + a2];
    var mm = /^(做爱)[1-3]$/.exec(act);
    if (mm && FAR[who + '|做爱']) return FAR[who + '|做爱'];
    return null;
  }
  function hasFarData(who, act) { return !!farMetaOf(who, act); }
  /* 所有有远景素材的动作都成对：只写近景→自动补远景；只写远景→自动补近景；写两个→各出一块。 */
  function pairOne(it, nearSet, farSet) {
    var out = [];
    if (!hasFarData(it.who, it.act)) return [it];
    var k = it.who + '|' + it.act;
    if (it.far) {
      if (!nearSet[k] && it.urls && it.urls.length) out.push({ who: it.who, act: it.act, urls: it.urls, far: false });
      out.push(it);
    } else {
      /* 没有近景素材（69/洗澡手交/厕所…）就只出远景，别留一块「暂无图」 */
      if (!it.urls || !it.urls.length) return [{ who: it.who, act: it.act, urls: it.urls, far: true }];
      out.push(it);
      if (!farSet[k]) out.push({ who: it.who, act: it.act, urls: it.urls, far: true });
    }
    return out;
  }

  var ILLU_LS = (function () { try { return (HOST && HOST.localStorage) || localStorage; } catch (e) { return localStorage; } })();
  function illuScale() { try { var v = parseFloat(ILLU_LS.getItem('th_illu_scale')); return (isFinite(v) && v > 0) ? Math.max(0.6, Math.min(1.8, v)) : 1; } catch (e) { return 1; } }
  function actBaseOf(a) { return String(a || '').replace(/^做爱[1-5]$/, '做爱'); }
  function setChoiceKey(it) { return 'thillu_set_' + it.who + '|' + actBaseOf(it.act); }
  function loadSetChoice(it) { try { var v = parseInt(ILLU_LS.getItem(setChoiceKey(it)), 10); if (v >= 1 && v <= 5) return v; } catch (e) {} return 0; }
  function saveSetChoice(it, sn) { try { ILLU_LS.setItem(setChoiceKey(it), String(sn)); } catch (e) {} }
  function rangeKey(it, kind) {
    var a = String(it.act || '');
    if (/^做爱[1-5]?$/.test(a)) a = '做爱' + (Number(it.__set) || (/^做爱[1-5]$/.test(a) ? parseInt(a.slice(2), 10) : 1));
    return 'thillu_rng_' + it.who + '|' + a + '|' + kind + (it.far ? 'F' : '');
  }
  function loadRange(it, kind, n) {
    try { var s = ILLU_LS.getItem(rangeKey(it, kind)); if (s) { var p = s.split('-'); var a = parseInt(p[0], 10), b = parseInt(p[1], 10); if (a >= 1 && b <= n && a <= b) return [a - 1, b - 1]; } } catch (e) {}
    return [0, n - 1];
  }
  function saveRange(it, kind, va, vb) { try { ILLU_LS.setItem(rangeKey(it, kind), va + '-' + vb); } catch (e) {} }

  function buildIllu(item) {
    var wrap = mk('div', 'thillu');
    var urls = item.urls;

    /* ★ 2026-11-24（作者）：插图屏蔽模式 —— 一张图都不加载，只留一行说明 */
    try {
      if (blockOn()) {
        var bk0 = mk('div', 'thillu-broken');
        bk0.textContent = '🚫 已开启插图屏蔽模式，插图不显示（' + item.who + '｜' + item.act + '）';
        wrap.appendChild(bk0);
        return wrap;
      }
    } catch (eB0) {}

    if (item.far) { var _fb = buildFar(item); if (_fb) return _fb; }

    if (!urls || !urls.length) {
      var warn = mk('div', 'thillu-broken');
      warn.textContent = '（暂无图：' + item.who + '｜' + item.act + '）';
      wrap.appendChild(warn);
      return wrap;
    }

    /* ★★ 2026-11-30：雪碧图动画 —— 图池里给的如果是「雪碧图描述」，就不当静图用。
       描述格式：{ url, cols, rows, frames, fw, fh, ms }
       来源：卡里定义全局 THILLU_SHEETS = { '<url>': {...} }，22 只负责播。 */
    var SHEETS = {};
    try { var _kxqSh = (HOST && HOST.__KXQ_SHEETS) || window.__KXQ_SHEETS || (window.top && window.top.__KXQ_SHEETS) || null; if (_kxqSh) for (var _ksk in _kxqSh) SHEETS[_ksk] = _kxqSh[_ksk]; } catch (eShK) {}
    try { var _ts = (typeof THILLU_SHEETS !== 'undefined' && THILLU_SHEETS) || (HOST && HOST.THILLU_SHEETS) || {}; for (var _tsk in _ts) if (!SHEETS[_tsk]) SHEETS[_tsk] = _ts[_tsk]; } catch (eSh0) {}
    var sheetMeta = null;
    try { if (urls && urls.length && SHEETS[urls[0]]) sheetMeta = SHEETS[urls[0]]; } catch (eSh1) {}
    if (sheetMeta) {
      if (/^做爱[1-5]?$/.test(item.act)) { item.__set = Number(item.__set) || (/^做爱[1-5]$/.test(item.act) ? parseInt(item.act.slice(2), 10) : (loadSetChoice(item) || 1)); }
      var cols = Math.max(1, Number(sheetMeta.cols) || 1);
      var rows = Math.max(1, Number(sheetMeta.rows) || 1);
      var framesN = Math.max(1, Number(sheetMeta.frames) || cols * rows);
      var fw = Number(sheetMeta.fw) || 0, fh = Number(sheetMeta.fh) || 0;
      var stepMs = Number(sheetMeta.ms) || 200;
      var box = mk('div', 'thillu-frame thillu-anim thillu-sheet-frame');
      var stage = mk('div', 'thillu-anim-stage');
      try {
        stage.style.backgroundImage = 'url("' + urls[0] + '")';
        stage.style.backgroundRepeat = 'no-repeat';
        if (fw && fh) {
          stage.style.width = '100%';
          stage.style.aspectRatio = fw + ' / ' + fh;
          stage.style.height = 'auto';
          stage.style.backgroundSize = (100 * cols) + '% ' + (100 * rows) + '%';
        } else {
          stage.style.width = '100%';
          stage.style.aspectRatio = '554 / 400';
          stage.style.height = 'auto';
          stage.style.paddingTop = '0';
          stage.style.backgroundSize = (100 * cols) + '% ' + (100 * rows) + '%';
        }
        stage.setAttribute('data-frames', String(framesN));
        stage.setAttribute('data-cols', String(cols));
        stage.setAttribute('data-rows', String(rows));
      } catch (eSt) {}
      box.appendChild(stage);
      wrap.appendChild(box);
      /* 逐帧：用 setInterval 改 background-position，元素脱离文档就自杀 */
      var fi = 0, paused = false, ms = stepMs, _rg = loadRange(item, 'n', framesN), lo = _rg[0], hi = _rg[1];
      var bar = mk('div', 'thillu-bar');
      var btnP = mk('button', 'thillu-btn'); btnP.type = 'button'; btnP.textContent = '⏸ 暂停';
      var btnS = mk('button', 'thillu-btn'); btnS.type = 'button'; btnS.textContent = '速度 ' + ms + 'ms';
      var numA = mk('input', 'thillu-num'); numA.type = 'number'; numA.min = 1; numA.max = framesN; numA.value = 1;
      var numB = mk('input', 'thillu-num'); numB.type = 'number'; numB.min = 1; numB.max = framesN; numB.value = framesN;
    numA.value = lo + 1; numB.value = hi + 1;
      var cap = mk('span', 'thillu-cap');
      var labA = mk('span', 'thillu-cap'); labA.textContent = '循环';
      bar.appendChild(btnP); bar.appendChild(btnS); bar.appendChild(labA); bar.appendChild(numA); bar.appendChild(document.createTextNode('-')); bar.appendChild(numB); bar.appendChild(cap);
      wrap.appendChild(bar);
      function applyFrame() {
        var cx = fi % cols, cy = Math.floor(fi / cols);
        stage.style.backgroundPosition = (cols > 1 ? (cx * 100 / (cols - 1)) + '%' : '0') + ' ' + (rows > 1 ? (cy * 100 / (rows - 1)) + '%' : '0');
        cap.textContent = item.act + ' 帧 ' + (fi + 1) + '/' + framesN;
      }
      applyFrame();
      function tickFn() {
        try {
          if (!stage.parentNode || !getDoc().body.contains(stage)) { clearInterval(timer); return; }
          if (paused) return;
          fi = (fi >= hi) ? lo : (fi + 1);
          applyFrame();
        } catch (e) { clearInterval(timer); }
      }
      var timer = setInterval(tickFn, ms);
      function restart() { if (timer) clearInterval(timer); timer = setInterval(tickFn, ms); }
      btnP.onclick = function (ev) { try { ev.stopPropagation(); } catch (e0) {} paused = !paused; btnP.textContent = paused ? '▶ 播放' : '⏸ 暂停'; };
      var SPEEDS = [300, 200, 150, 120, 80, 50, 30];
      btnS.onclick = function (ev) {
        try { ev.stopPropagation(); } catch (e0) {}
        var si = SPEEDS.indexOf(ms); ms = SPEEDS[(si + 1) % SPEEDS.length];
        btnS.textContent = '速度 ' + ms + 'ms'; restart();
      };
      function readRange() {
        var va = parseInt(numA.value, 10) || 1, vb = parseInt(numB.value, 10) || framesN;
        va = Math.max(1, Math.min(framesN, va)); vb = Math.max(1, Math.min(framesN, vb));
        if (va > vb) { var tv = va; va = vb; vb = tv; }
        numA.value = va; numB.value = vb; lo = va - 1; hi = vb - 1; fi = lo; applyFrame(); saveRange(item, 'n', va, vb);
      }
      numA.onchange = readRange; numB.onchange = readRange;
      if (/^做爱[1-5]?$/.test(item.act)) {
        var _curSetUrl = (poolOf(item.who, item.act) || [])[0] || '';
        var _setNo = 1;
        for (var _qi = 1; _qi <= 5; _qi++) { var _qu = poolOf(item.who, '做爱' + _qi) || []; if (_qu[0] === _curSetUrl) { _setNo = _qi; break; } }
        var _setBtns = [];
        function _applySet(sn) {
          var newAct = '做爱' + sn;
          var urls2 = poolOf(item.who, newAct);
          if (!urls2 || !urls2.length) return false;
          var meta2 = SHEETS[urls2[0]];
          if (!meta2) return false;
          _setNo = sn; item.act = newAct; item.__set = sn; try { saveSetChoice({ who: item.who, act: '做爱' }, sn); } catch (eSV) {}
          cols = Math.max(1, Number(meta2.cols) || 1);
          rows = Math.max(1, Number(meta2.rows) || 1);
          framesN = Math.max(1, Number(meta2.frames) || cols * rows);
          fw = Number(meta2.fw) || 0; fh = Number(meta2.fh) || 0;
          try { stage.setAttribute('data-frames', String(framesN)); stage.setAttribute('data-cols', String(cols)); stage.setAttribute('data-rows', String(rows)); } catch (eDS) {}
          var _oldBg = stage.style.backgroundImage;
          stage.style.backgroundImage = 'url("' + urls2[0] + '")';
          if (fw && fh) {
            stage.style.width = '100%';
            stage.style.aspectRatio = fw + ' / ' + fh;
            stage.style.height = 'auto';
            stage.style.backgroundSize = (100 * cols) + '% ' + (100 * rows) + '%';
          }
          var _sameSheet = false;
          try { _sameSheet = (_oldBg.indexOf(urls2[0]) >= 0); } catch (eSS) {}
          if (_sameSheet) {
            var _mid = Math.max(1, Math.floor(framesN / 2));
            if (sn === 2) { lo = 0; hi = _mid - 1; }
            else if (sn === 3) { lo = _mid; hi = framesN - 1; }
            else { lo = 0; hi = framesN - 1; }
            fi = lo;
          } else {
            var _rg2 = loadRange(item, 'n', framesN);
            lo = _rg2[0]; hi = _rg2[1]; fi = lo;
          }
          numA.max = framesN; numB.max = framesN; numA.value = lo + 1; numB.value = hi + 1;
          for (var _bi = 0; _bi < _setBtns.length; _bi++) _setBtns[_bi].className = 'thillu-btn' + (_setBtns[_bi].getAttribute('data-set') === String(sn) ? ' on' : '');
          applyFrame();
          if (!paused) restart();
          try {
            var farWrap = wrap.nextElementSibling;
            if (farWrap && farWrap.querySelector && farWrap.querySelector('.thillu-far-frame')) {
              var nf = buildFar({ who: item.who, act: newAct });
              if (nf) farWrap.parentNode.replaceChild(nf, farWrap);
              else farWrap.parentNode.removeChild(farWrap);
            } else {
              var nf2 = buildFar({ who: item.who, act: newAct });
              if (nf2) wrap.parentNode.insertBefore(nf2, wrap.nextSibling);
            }
          } catch (eF) {}
          return true;
        }
        var _seenSetUrl = {};
        for (var _si = 1; _si <= 5; _si++) {
          var _su = poolOf(item.who, '做爱' + _si) || [];
          var _suk = _su[0] || '';
          if (!_suk || _seenSetUrl[_suk]) continue;
          _seenSetUrl[_suk] = 1;
          (function (sn) {
            var b = mk('button', 'thillu-btn'); b.type = 'button'; b.textContent = '套' + (_setBtns.length + 1); b.setAttribute('data-set', String(sn));
            if (sn === _setNo) b.className += ' on';
            b.onclick = function (ev) {
              try { ev.stopPropagation(); } catch (e0) {}
              if (sn !== _setNo) _applySet(sn);
            };
            bar.insertBefore(b, cap);
            _setBtns.push(b);
          })(_si);
        }
        var _wantSet = /^做爱$/.test(String(item.act || '')) ? loadSetChoice({ who: item.who, act: item.act }) : 0;
        if (_wantSet && _wantSet !== _setNo) { try { _applySet(_wantSet); } catch (eWant) {} }
      }
      return wrap;
    }

    var frame = mk('div', 'thillu-frame');
    var img = mk('img');
    img.referrerPolicy = 'no-referrer';
    img.alt = item.who + '｜' + item.act;
    /* ★ 2026-11-30：原来是 lazy —— 远程图（jsDelivr）在容器还没尺寸时永远进不了视口，
       一张都不会加载（卡里表现为「插图块在、图不出来」）。改 eager。 */
    img.loading = 'eager';

    var idx = 0;
    var one = urls.length <= 1;   /* 只有一张图就没什么可轮的 */
    var pinned = false;           /* 固定：停掉自动轮播 */
    var timer = null;

    var dots = null;
    var cap = mk('span', 'thillu-cap');

    /* ★ 图片超时：图床挂起时 onerror 不来，轮播会卡在同一张永远不换 */
    var loadT = null;
    function armLoadT() {
      if (loadT) clearTimeout(loadT);
      loadT = setTimeout(function () {
        loadT = null;
        try { img.removeAttribute('src'); } catch (e) {}
        if (img.onerror) img.onerror();
      }, 8000);
    }

    /* ★ 2026-11-24（作者：玩家报「插图全炸」）：jsDelivr 国内整站抽风时所有图一起挂。
       每个图 URL 生成镜像链，逐级重试：cdn → fastly → raw.githubusercontent */
    function mirrorList(u) {
      var out = [];
      try {
        var s = String(u || '');
        var mj = /^https:\/\/(?:cdn|fastly|gcore|testingcf)\.jsdelivr\.net\/gh\/([^\/]+)\/([^\/@]+)(?:@([^\/]+))?\/(.+)$/.exec(s);
        var mp = /^https:\/\/([^\/]+)\.github\.io\/([^\/]+)\/(.+)$/.exec(s);
        var mr = /^https:\/\/raw\.githubusercontent\.com\/([^\/]+)\/([^\/]+)\/([^\/]+)\/(.+)$/.exec(s);
        if (mj) {
          var rf = mj[3] || 'main';
          out.push('https://' + mj[1] + '.github.io/' + mj[2] + '/' + mj[4]);
          out.push('https://gh-proxy.com/https://raw.githubusercontent.com/' + mj[1] + '/' + mj[2] + '/' + rf + '/' + mj[4]);
          out.push('https://raw.githubusercontent.com/' + mj[1] + '/' + mj[2] + '/' + rf + '/' + mj[4]);
        } else if (mp) {
          out.push(s);
          out.push('https://gh-proxy.com/https://raw.githubusercontent.com/' + mp[1] + '/' + mp[2] + '/main/' + mp[3]);
          out.push('https://raw.githubusercontent.com/' + mp[1] + '/' + mp[2] + '/main/' + mp[3]);
        } else if (mr) {
          out.push('https://' + mr[1] + '.github.io/' + mr[2] + '/' + mr[4]);
          out.push('https://gh-proxy.com/https://raw.githubusercontent.com/' + mr[1] + '/' + mr[2] + '/' + mr[3] + '/' + mr[4]);
          out.push(s);
        } else {
          out.push(s);
        }
      } catch (eM) { out = [u]; }
      return out;
    }
    var curCands = [], curCi = 0;

    function paint(i) {
      idx = ((i % urls.length) + urls.length) % urls.length;
      curCands = mirrorList(urls[idx]);
      curCi = 0;
      img.src = curCands[0];
      armLoadT();
      cap.textContent = one ? item.act : (item.act + ' ' + (idx + 1) + '/' + urls.length);
      if (dots) {
        var ds = dots.childNodes;
        for (var d = 0; d < ds.length; d++) {
          if (d === idx) ds[d].className = 'thillu-dot on';
          else ds[d].className = 'thillu-dot';
        }
      }
    }

    function stopTimer() {
      if (timer) { clearInterval(timer); timer = null; }
    }

    function startTimer() {
      /* ⚠ 必须先 stop 再判 one/pinned —— 顺序反了的话，单图块永远不建定时器、
         也就永远不走到自检那一步，那个 interval 会一直被当成"活的"留在外面。 */
      stopTimer();
      if (one || pinned) return;
      timer = setInterval(function () {
        /* 存活自检：元素被移出文档 / 被重建 → 立刻收掉，不再占用 tick */
        try {
          if (!wrap.isConnected || !img.isConnected) { stopTimer(); return; }
        } catch (e) { stopTimer(); return; }
        var _n = idx + 1; if (_n > hi) _n = lo; paint(_n);
      }, fms);
    }

    img.onload = function () {
      if (loadT) { clearTimeout(loadT); loadT = null; }
    };
    img.onerror = function () {
      if (loadT) { clearTimeout(loadT); loadT = null; }
      /* ★ 2026-11-24：还有镜像没试完就换下一个；全试完才算真坏 */
      if (curCi + 1 < curCands.length) {
        curCi++;
        try { img.src = curCands[curCi]; } catch (eN) {}
        armLoadT();
        return;
      }
      stopTimer();
      try {
        frame.innerHTML = '';
        var bk = mk('div', 'thillu-broken');
        bk.textContent = '（图没了：' + item.who + '｜' + item.act + '）';
        frame.appendChild(bk);
      } catch (e) {}
    };
    frame.appendChild(img);

    /* 左右热区：鼠标悬浮才显形（CSS 控制透明度），不挡视线 */
    if (!one) {
      var hotL = mk('div', 'thillu-hot left'); hotL.textContent = '‹';
      var hotR = mk('div', 'thillu-hot right'); hotR.textContent = '›';
      hotL.onclick = function () { manual(-1); };
      hotR.onclick = function () { manual(1); };
      frame.appendChild(hotL);
      frame.appendChild(hotR);
    }
    wrap.appendChild(frame);

    /* 手动翻：翻完重新计 2 秒 —— 否则刚点完「下一张」立刻又被自动跳走 */
    function manual(step) {
      paint(idx + step);
      if (!pinned) startTimer();
    }

        var bar = mk('div', 'thillu-bar');
    var btnP = mk('button', 'thillu-btn'); btnP.type = 'button'; btnP.textContent = '⏸ 暂停';
    var fms = 2000;
    var btnS = mk('button', 'thillu-btn'); btnS.type = 'button'; btnS.textContent = '速度 ' + fms + 'ms';
    var _rg = loadRange(item, 'n', urls.length), lo = _rg[0], hi = _rg[1];
    var numA = mk('input', 'thillu-num'); numA.type = 'number'; numA.min = 1; numA.max = urls.length; numA.value = lo + 1;
    var numB = mk('input', 'thillu-num'); numB.type = 'number'; numB.min = 1; numB.max = urls.length; numB.value = hi + 1;
    var labA = mk('span', 'thillu-cap'); labA.textContent = '循环';
    bar.appendChild(btnP); bar.appendChild(btnS); bar.appendChild(labA); bar.appendChild(numA); bar.appendChild(document.createTextNode('-')); bar.appendChild(numB); bar.appendChild(cap);
    wrap.appendChild(bar);

    btnP.onclick = function (ev) {
      try { ev.stopPropagation(); } catch (e0) {}
      pinned = !pinned;
      btnP.textContent = pinned ? '▶ 播放' : '⏸ 暂停';
      if (pinned) stopTimer(); else startTimer();
    };
    var FSPEEDS = [2000, 1200, 800, 500, 300];
    btnS.onclick = function (ev) {
      try { ev.stopPropagation(); } catch (e0) {}
      var si = FSPEEDS.indexOf(fms); fms = FSPEEDS[(si + 1) % FSPEEDS.length];
      btnS.textContent = '速度 ' + fms + 'ms';
      if (!pinned) startTimer();
    };
    function readRange() {
      var va = parseInt(numA.value, 10) || 1, vb = parseInt(numB.value, 10) || urls.length;
      va = Math.max(1, Math.min(urls.length, va)); vb = Math.max(1, Math.min(urls.length, vb));
      if (va > vb) { var tv = va; va = vb; vb = tv; }
      numA.value = va; numB.value = vb; lo = va - 1; hi = vb - 1; paint(lo); saveRange(item, 'n', va, vb);
    }
    numA.onchange = readRange; numB.onchange = readRange;


    /* 图挂载后再设 src，保证 onerror 已就位 */
    paint(0);
    startTimer();
    return wrap;
  }

  /* 渲染一条消息：把 <插图> 标签换成插图块，其余 DOM 一个都不碰。

     ★★★ v12 核心改动：彻底只认 DOM，不再读原始消息数据 ★★★
     v11 的写法是「用原始消息 raw 判断有没有插图，再去 DOM 里找 <插图> 文本节点替换」。
     这套「判断看数据、操作看 DOM」的两头对不上，导致两个致命现象（用户 2026-10-27 实测）：

       ① **开着头像脚本才显示插图**
       ② **关掉头像脚本就一张都不出**

     ⇒ 两个功能被迫绑在一起。用户明确否掉：
        「万一玩家不想要头像气泡渲染呢？人家只想要插图」。
        所以要**解耦**：本脚本自己就能在原生 DOM 里认出插图标签。

     ★★★ v12.1 补的关键一课：HTML 解析器会把 </插图> 变成注释节点 ★★★
     浏览器（和酒馆用的 marked）解析 `<插图>人物｜动作</插图>` 时：
       · `<插图>` 这个**开标签**不认识 → 转义成文本 `&lt;插图&gt;`
       · `</插图>` 这个**闭标签** → 变成**注释节点** `<!--插图-->`
     实测（jsdom，与浏览器 HTML 解析规则一致）：
       innerHTML: `<p>她笑了&lt;插图&gt;春日久美子｜手交<!--插图-->然后走开</p>`
       节点序列:  EL:P | TXT:"她笑了<插图>春日久美子｜手交" | CMT:"插图" | TXT:"然后走开"

     ⇒ **文本节点里没有闭合标签**。任何写 `/<插图>…<\/插图>/` 的正则
       在原生渲染下永远匹配不到 —— 这就是「关掉头像就一张不出」的真正原因：
       头像脚本 v11 用 innerHTML='' 重建，把两端都变成了纯文本，才碰巧能匹配。

     新做法分两步，一步都不能少：
       ① **缝合**：从含 `<插图>` 的文本节点开始，按「文本节点 → 注释节点『插图』」
          交替往后走，把被拆开的片段拼回完整字符串，并记下吃掉哪些节点。
       ② **解析**：缝合后的字符串里有真正的 `</插图>`，正则就能正常匹配；
          替换时把那串节点整体换掉，不留半截残渣。
     这样两个脚本**互不依赖**，各自开关都正常。 */
  /* ⚠ 自己产出的块就叫 `.thillu`（不是 .thillu-wrap），跳过名单必须写对，
     否则每轮都会把渲染好的插图块再扫一遍。 */
  var SKIP_SEL = '.thillu,.thdl-wrap,#th-place-modal';

  /* 把「文本节点 + 可能的注释节点 + 后续文本节点」缝成完整字符串。
     返回 { text, nodes } —— nodes 是参与拼接的全部节点（按文档顺序）。

     ★ v13：不再要求「必须补出 </插图> 才算成功」。
       真实酒馆里 DOMPurify 会把注释删掉，标签永远配不成对，
       旧判据（没配成对就 return null）等于让整个功能静默失效。
       现在只要文本里有 `<插图>` 开头就缝，能缝多少算多少。 */
  function openTag(t) {
    var i = t.lastIndexOf('<插图>');
    if (i < 0) return false;
    return i > t.lastIndexOf('</插图>');
  }
  function spliceIllust(doc, startNode) {
    var nodes = [startNode];
    var text = startNode.nodeValue;
    var cur = startNode;
    for (var guard = 0; guard < 64; guard++) {
      /* 已经闭口了（最后一个开标签在最后一个闭标签之前）就停，别把整段正文吞进来 */
      if (!openTag(text)) break;
      var nx = cur.nextSibling;
      if (!nx) break;
      /* 闭合标签被解析器吃成了注释节点（没被 DOMPurify 删掉时才存在） */
      if (nx.nodeType === 8 /* COMMENT */ && String(nx.nodeValue).trim() === '插图') {
        text += '</插图>';
        nodes.push(nx);
        cur = nx;
        continue;
      }
      /* 后续文本节点：只有还开着口才并（标签可能被 <br> 之类拆断） */
      if (nx.nodeType === 3 /* TEXT */) {
        text += (nx.nodeValue || '');
        nodes.push(nx);
        cur = nx;
        continue;
      }
      break;
    }
    /* ★ 判据改成「有开标签就行」，闭合标签交给 ILLU_RE 的可选组去处理 */
    if (text.indexOf('<插图>') < 0) return null;
    return { text: text, nodes: nodes };
  }

  /* ══════════════════════════════════════════════════════════
     ★ 2026-11-26（作者：文字版正文插图不显示了）—— 真凶不在我们这边，在酒馆本身
     ──────────────────────────────────────────────────────────
     实测（headless Chrome 开 127.0.0.1:8000 文字版，直接 addOneMessage 一条
     「旁白。\n<插图>春日久美子｜手交</插图>\n旁白。」）：
       渲染出来的 .mes_text 只剩 <p>旁白。</p><p>旁白。</p>
       —— **中间那一段连文字带标签整段没了**。
     原因：`<插图>` 不是合法 HTML 元素，酒馆 messageFormatting / DOMPurify
     把它当未知元素连内容一起删掉。游戏版没事，是因为 10-core 读的是原始
     message.mes（还没过 HTML 清洗），自己重建 DOM。
     ⇒ 文字版必须走同一条路：**DOM 里认不出标签就回头读原始正文**，
       按「空行分块」把插图块插到对应段落后面。
     ══════════════════════════════════════════════════════════ */
  function rawTextOf(mesEl) {
    try {
      var w = HOST;
      var st = (w.SillyTavern && w.SillyTavern.getContext) ? w.SillyTavern.getContext()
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

  /* 正文里真正算「内容」的子元素（排除美化装饰与脚本） */
  function bodyKids(box) {
    var out = [];
    for (var i = 0; i < box.childNodes.length; i++) {
      var n = box.childNodes[i];
      if (n.nodeType !== 1) continue;
      var tn = String(n.tagName || '').toLowerCase();
      if (tn === 'script' || tn === 'style' || tn === 'link') continue;
      if (tn === 'div' && /(^|\s)haru-ink-(top|bot)(\s|$)/.test(String(n.className || ''))) continue;
      out.push(n);
    }
    return out;
  }

  /* 标签被酒馆吃掉后，靠「标签前那句正文」在 DOM 里找落脚点 */
  function anchorFor(blocks, b) {
    var same = String(blocks[b] || '').split('<插图>')[0].trim();
    if (same) return same.slice(-14);
    for (var k = b - 1; k >= 0; k--) {
      var t = String(blocks[k] || '').replace(/<插图>[^<]*/g, '').trim();
      if (t) return t.slice(-14);
    }
    return '';
  }

  function renderRawFallback(mesEl, box) {
    try {
      var raw = rawTextOf(mesEl);
      if (!raw || raw.indexOf('<插图>') < 0) {
        try { var _old = box.querySelectorAll('.thillu'); for (var _oi = 0; _oi < _old.length; _oi++) _old[_oi].remove(); mesEl.removeAttribute('data-thillu-sig'); } catch (eRm) {}
        return 0;
      }
      var total = (raw.match(/<插图>/g) || []).length;
      var _h = 0; for (var _ci = 0; _ci < raw.length; _ci++) { _h = ((_h << 5) - _h + raw.charCodeAt(_ci)) | 0; }
      var sig = raw.length + ':' + total + ':' + _h;
      /* 同一份原文只插一次；但块被酒馆重绘 / 小铅笔编辑冲掉后 sig 还在 → 必须补回来 */
      if (mesEl.getAttribute('data-thillu-sig') === sig) {
        if (box.querySelector('.thillu')) return 0;
        mesEl.removeAttribute('data-thillu-sig');
      }
      try { var _rb = box.querySelectorAll('.thillu'); for (var _rbi = 0; _rbi < _rb.length; _rbi++) _rb[_rbi].remove(); } catch (eRB) {}
      var blocks = String(raw).split(/\n\s*\n/);
      var kids = bodyKids(box);
      var count = 0;
      /* 先扫全楼：统计近/远集合，做爱自动补远景、显式远景不重复 */
      var _near = {}, _far = {};
      for (var pb = 0; pb < blocks.length; pb++) {
        var _pre = new RegExp(ILLU_BODY_PATTERN, 'g'), _pm;
        while ((_pm = _pre.exec(blocks[pb])) !== null) {
          var _po = null;
          try { _po = parseIllus(_pm[0]); } catch (ePP) { _po = null; }
          if (!_po || !_po.length) continue;
          var _pi = _po[0], _pk0 = _pi.who + '|' + _pi.act;
          if (_pi.far) _far[_pk0] = 1; else _near[_pk0] = 1;
        }
      }
      var _seen = {};
      for (var b = 0; b < blocks.length; b++) {
        var re = new RegExp(ILLU_BODY_PATTERN, 'g');
        var mm, hits = [];
        while ((mm = re.exec(blocks[b])) !== null) hits.push(mm[0]);
        if (!hits.length) continue;
        var anchorText = anchorFor(blocks, b);
        var target = null;
        if (anchorText) {
          for (var z = 0; z < kids.length; z++) {
            if (String(kids[z].textContent || '').indexOf(anchorText) >= 0) { target = kids[z]; break; }
          }
        }
        var _ins = target;
        for (var q = 0; q < hits.length; q++) {
          var one = null;
          try { one = parseIllus(hits[q]); } catch (eP) { one = null; }
          if (!one || !one.length) continue;
          var _pair = pairOne(one[0], _near, _far);
          for (var p2 = 0; p2 < _pair.length; p2++) {
            var _pk = _pair[p2].who + '|' + _pair[p2].act + '|' + (_pair[p2].far ? 'f' : 'n');
            if (_seen[_pk]) continue;
            _seen[_pk] = 1;
            var node = buildIllu(_pair[p2]);
            try {
              if (_ins && _ins.parentNode) { _ins.parentNode.insertBefore(node, _ins.nextSibling); _ins = node; }
              else if (kids[b] && kids[b].parentNode) { kids[b].parentNode.insertBefore(node, kids[b]); _ins = node; }
              else { box.appendChild(node); _ins = node; }
              count++;
            } catch (eI) {}
          }
        }
      }
      if (count) { try { mesEl.setAttribute('data-thillu-sig', sig); } catch (eS) {} }
      return count;
    } catch (e) { return 0; }
  }

  function renderOne(mesEl) {
    if (!mesEl) return 0;
    var box = mesEl.querySelector('.mes_text');
    if (!box) return 0;
    var doc = getDoc();
    if (!doc.createTreeWalker) return 0;

    var count = 0;
    var walker = doc.createTreeWalker(box, 4 /* SHOW_TEXT */, null, false);
    var targets = [];
    var tn;
    while ((tn = walker.nextNode())) {
      var nv = tn.nodeValue;
      if (!nv || nv.indexOf('<插图>') === -1) continue;
      var p = tn.parentNode, skip = false;
      while (p && p !== box) {
        try { if (p.matches && p.matches(SKIP_SEL)) { skip = true; break; } } catch (e0) {}
        p = p.parentNode;
      }
      if (!skip) targets.push(tn);
    }
    if (!targets.length) return renderRawFallback(mesEl, box);
    try { var _ob = box.querySelectorAll('.thillu'); for (var _obi = 0; _obi < _ob.length; _obi++) _ob[_obi].remove(); } catch (eOB) {}

    /* 消息级：先统计近/远集合，再配对去重 */
    var _near = {}, _far = {};
    for (var ti = 0; ti < targets.length; ti++) {
      var _tx = String(targets[ti].nodeValue || '');
      var _tr = new RegExp(ILLU_BODY_PATTERN, 'g'), _tm;
      while ((_tm = _tr.exec(_tx)) !== null) {
        var _to = null;
        try { _to = parseIllus(_tm[0]); } catch (eTT) { _to = null; }
        if (!_to || !_to.length) continue;
        var _tk = _to[0].who + '|' + _to[0].act;
        if (_to[0].far) _far[_tk] = 1; else _near[_tk] = 1;
      }
    }
    var _seen = {};

    for (var i = 0; i < targets.length; i++) {
      var node = targets[i];
      if (!node.parentNode) continue;
      if (!box.contains(node)) continue;

      var sp = spliceIllust(doc, node);
      if (!sp) continue;

      var txt = sp.text;
      var re = new RegExp(ILLU_BODY_PATTERN, 'g');
      var m2, last = 0, frag = doc.createDocumentFragment(), any = false;
      while ((m2 = re.exec(txt)) !== null) {
        any = true;
        if (m2.index > last) frag.appendChild(doc.createTextNode(txt.slice(last, m2.index)));
        var one = parseIllus(m2[0]);
        if (one.length) {
          var _pair = pairOne(one[0], _near, _far);
          for (var _pj = 0; _pj < _pair.length; _pj++) {
            var _pk = _pair[_pj].who + '|' + _pair[_pj].act + '|' + (_pair[_pj].far ? 'f' : 'n');
            if (_seen[_pk]) continue;
            _seen[_pk] = 1;
            frag.appendChild(buildIllu(_pair[_pj])); count++;
          }
        }
        last = m2.index + m2[0].length;
        if (re.lastIndex === m2.index) re.lastIndex++;
      }
      if (!any) continue;
      if (last < txt.length) frag.appendChild(doc.createTextNode(txt.slice(last)));

      var first = sp.nodes[0];
      var parent = first.parentNode;
      if (!parent) continue;
      try {
        parent.insertBefore(frag, first);
        for (var k = 0; k < sp.nodes.length; k++) {
          var dead = sp.nodes[k];
          if (dead.parentNode) dead.parentNode.removeChild(dead);
        }
      } catch (e1) {}
    }

    return count;
  }

  /* ★ v13：同 09 —— 别只认 `#chat .mes`。容器 id 一变就静默全不工作，
     而且看起来就像「脚本坏了」，实际只是选择器落空。 */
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
      var all = allAiMes(), cut = Math.max(0, all.length - 2);
      for (var i = 0; i < cut; i++) {
        var olds = all[i].querySelectorAll('.thillu');
        for (var j = 0; j < olds.length; j++) olds[j].remove();
        all[i].removeAttribute('data-thillu-sig');
      }
    } catch (e) {}
  }
  function scanAll() {
    if (!isActiveWork()) return 0;
    claimHost();
    stripOlder();
    var list = allMes();
    var total = 0;
    for (var i = 0; i < list.length; i++) {
      try { total += renderOne(list[i]); } catch (e) {}
    }
    return total;
  }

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

  function beat() {
    try {
      if (!isActiveWork() || isBusy()) return;
      scanAll();
    } catch (e) {}
  }

  function init() {
    try { ensureStyles(); } catch (eS) {}
    try {
      var sc = illuScale(), d0 = getDoc();
      if (d0 && d0.body) d0.body.style.setProperty('--th-illu-scale', String(sc));
    } catch (eSc) {}
    var _onDone = function () { if (!isActiveWork()) return; claimHost(); setTimeout(beat, 100); setTimeout(beat, 380); };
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
      if (HOST.__thilluTimerSummer) clearInterval(HOST.__thilluTimerSummer);
      HOST.__thilluTimerSummer = setInterval(beat, POLL_MS);
    } catch (eT) {}
    try {
      if (HOST.__thilluObsSummer) HOST.__thilluObsSummer.disconnect();
      var doc = getDoc(), target = doc.getElementById('chat') || doc.body, _moT = 0;
      var ob = kxqLife.observe(MutationObserver,function () {
        if (isBusy()) return;
        if (_moT) clearTimeout(_moT);
        _moT = setTimeout(function () { _moT = 0; beat(); }, 240);
      });
      ob.observe(target, { childList: true, subtree: true });
      HOST.__thilluObsSummer = ob;
    } catch (eO) {}
    setTimeout(beat, 350);
  }

  var _api = {
    work: 'summer',
    VER: VER,
    ROTATE_MS: ROTATE_MS,
    parseIllus: parseIllus,
    poolOf: poolOf,
    buildIllu: buildIllu,
    renderOne: renderOne,
    scanAll: scanAll,
    claim: claimHost,
    pools: GALLERY_POOLS
  };
  function claimHost() {
    if (!isActiveWork()) return;
    try { HOST.__thIlluRender = _api; HOST.__thIlluApplyBlock = window.__thIlluApplyBlock = applyBlockNow; } catch (eX) {}
  }
  try { HOST.__thIlluRenderSummer = _api; claimHost(); } catch (eX) {}

  init();
})();
});
