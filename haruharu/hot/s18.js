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
})(18,"spring",function(kxqLife){
const {setInterval,clearInterval,setTimeout,clearTimeout}=kxqLife;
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
    /* ★ 2026-12-08（玩家：春日文字版人物插图全无）：本脚本用的是自带静态 GALLERY_POOLS，
       不依赖核心的 __KXQ_POOLS；春日文字版（开局版本=spring）必须放行。 */
var kxqRoute=(function route(H){
 // Only look at data belonging to the current chat. A blank title has schema defaults, not a selected story.
 function read(){
   let c={};try{c=H.SillyTavern.getContext()}catch(_){}
   const ch=(c.characters||[])[c.characterId]||{}, id=c.chatId||c.chat_metadata?.chat_id||ch.chat||'';
   const key=id?'KXQ.work.1/'+JSON.stringify([ch.avatar||c.characterId||'',id]):'';
   const a=c.chat||[], last=a[a.length-1], first=a[0]?.mes||'';
   let chosen='',saved='';
   try{if(key)chosen=H.localStorage.getItem(key)}catch(_){}
   function story(v){
     const sd=v?.stat_data;if(!sd)return '';
     const list=sd.主要角色列表||{}, arc=sd.全局?.当前篇章, loc=sd.主角信息?.地点;
     if(a.length<=1&&(!loc||loc==='开场白')&&/【开局\s*·|请在标题界面/.test(first))return '';if(list.结衣||list.莉音||list.美雪||/^(姑姑家·|莉音的房间|结衣的房间)/.test(loc))return 'summer';
     if(list.白坂结奈||list.神代凛音||list.神谷奈绪)return 'spring';
     if(a.length>1||loc&&loc!=='开场白'){
       if(arc==='夏日乡间'&&sd.全局?.作品模式==='原作'||arc==='村子')return 'summer';
       if(/^(公寓|神社|夏越村)$/.test(arc))return 'spring';
       if(sd.全局?.作品模式)return sd.全局.作品模式==='原作'?'summer':'spring'
     }
     return ''
   }
   const v=last?.variables;
   saved=story(Array.isArray(v)?v[last.swipe_id||0]:v)||story(c.chatMetadata?.variables||c.chat_metadata?.variables);
   if(!saved&&/车窗外的稻田一直铺到山脚|\/主要角色列表\/结衣"/.test(first))saved='summer';
   if(!saved&&/那些关于夏天的旧事|你刚从爸妈的车上下来|来之前，你在山脚的镇子上/.test(first))saved='spring';
   const work=saved||(/^(spring|summer)$/.test(chosen)?chosen:'');
   return {key,saved,work};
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
   const r=read();if(!r.key||r.saved&&r.saved!==w)return false;
   try{H.localStorage.setItem(r.key,w);H.localStorage.setItem('SPR_OPEN_VER',w);H.localStorage.setItem('SPR_CONTENT_MODE',w);return true}catch(_){return false}
 }
 function boot(work){
   try{H.sessionStorage.setItem('KXQ.reloadWork',JSON.stringify({key:read().key,work,until:Date.now()+180000}))}catch(_){}
 }
 return {get,read,remember,boot}
})(window.top||window);
    if (_sprGM === 'text') {
      var _sprOpen = '';
      try { _sprOpen = String(_sprGW.localStorage.getItem('SPR_OPEN_VER') || ''); } catch (eOpen) {}
      if (_sprOpen !== 'spring') return;
    }
  } catch (eGG0) {}

  /* ★ 2026-11-26（作者：文字版正文插图不显示了）：原来这里按 thUiModeIs('text') 加了门禁，
     脚本 iframe 里拿不到模式就误判成非文字版、直接 return ⇒ 插图一个都不渲染。
     22 只处理正文里的 <插图>，游戏版壳里没有这种正文，天然不会误伤 ⇒ 取消门禁，始终运行。 */


  var VER = 'v20-20261212';
  var STYLE_ID = 'th-illu-styles';
  var POLL_MS = 1000;
  /* 自动轮播间隔：一张图停 2 秒 */
  var ROTATE_MS = 2000;

  /* ══════════════════════════════════════════════════════════
     图组库：键「人物|动作」→ 有序 URL 数组（顺序 = 播放顺序）
     由 07-图床同步.js 从同层版提取，勿手改；要改先改同层版再重跑。
     ══════════════════════════════════════════════════════════ */
  var GALLERY_POOLS = {"吉川美穗|做爱":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-miho@main/miho__做爱前夕+足交前夕_06.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-miho@main/miho__做爱前夕_07.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-miho@main/miho__做爱前夕_08.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-miho@main/miho__做爱_02.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-miho@main/miho__做爱_03.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-miho@main/miho__做爱_04.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-miho@main/miho__做爱_05.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-miho@main/miho__做爱尾声_09.png"],"吉川美穗|被吃逼":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-miho@main/miho__做爱前夕_07.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-miho@main/miho__做爱前夕_08.png"],"吉川美穗|喂奶":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-miho@main/miho__授乳+手交_11.png"],"吉川美穗|手交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-miho@main/miho__授乳+手交_11.png"],"吉川美穗|足交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-miho@main/miho__做爱前夕+足交前夕_06.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-miho@main/miho__足交_12.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-miho@main/miho__足交_13.png"],"吉川美穗|乳交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-miho@main/miho__乳交_01.png"],"藤宫紫苑|做爱":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shion@main/shion__手势前戏_18.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shion@main/shion__手势前戏_19.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shion@main/shion__做爱_05.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shion@main/shion__做爱_07.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shion@main/shion__做爱_09.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shion@main/shion__做爱_10.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shion@main/shion__做爱_11.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shion@main/shion__做爱_12.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shion@main/shion__做爱_06.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shion@main/shion__做爱_08.png"],"藤宫紫苑|被吃逼":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shion@main/shion__手势前戏_18.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shion@main/shion__手势前戏_19.png"],"藤宫紫苑|喂奶":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shion@main/shion__喂奶手交+手交_20.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shion@main/shion__喂奶手交_21.png"],"藤宫紫苑|手交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shion@main/shion__手交_17.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shion@main/shion__喂奶手交+手交_20.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shion@main/shion__喂奶手交_21.png"],"藤宫紫苑|足交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shion@main/shion__足交_22.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shion@main/shion__足交_23.png"],"藤宫紫苑|乳交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shion@main/shion__乳交_04.png"],"春日久美子|做爱":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kumiko@main/kumiko__做爱前夕_12.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kumiko@main/kumiko__做爱前夕_13.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kumiko@main/kumiko__做爱_04.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kumiko@main/kumiko__做爱_05.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kumiko@main/kumiko__做爱_06.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kumiko@main/kumiko__做爱_07.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kumiko@main/kumiko__做爱_08.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kumiko@main/kumiko__做爱_09.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kumiko@main/kumiko__做爱_10.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kumiko@main/kumiko__做爱_11.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kumiko@main/kumiko__做爱尾声_14.png"],"春日久美子|被吃逼":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kumiko@main/kumiko__做爱前夕_12.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kumiko@main/kumiko__做爱前夕_13.png"],"春日久美子|喂奶":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kumiko@main/kumiko__授乳+手交_22.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kumiko@main/kumiko__授乳_23.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kumiko@main/kumiko__授乳_24.png"],"春日久美子|手交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kumiko@main/kumiko__手交_21.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kumiko@main/kumiko__授乳+手交_22.png"],"春日久美子|足交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kumiko@main/kumiko__足交_25.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kumiko@main/kumiko__足交_26.png"],"春日久美子|乳交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kumiko@main/kumiko__乳交_02.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kumiko@main/kumiko__乳交_03.png"],"春日久美子|口交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/character-images@main/久美子/久美子_2口交_001.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/character-images@main/久美子/久美子_2口交_002.png"],"桃崎千鹤|做爱":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chizuru@main/chizuru__做爱前夕_09.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chizuru@main/chizuru__做爱前夕_10.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chizuru@main/chizuru__做爱前夕_11.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chizuru@main/chizuru__足交前夕+做爱前夕_18.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chizuru@main/chizuru__做爱_02.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chizuru@main/chizuru__做爱_03.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chizuru@main/chizuru__做爱_04.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chizuru@main/chizuru__做爱_05.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chizuru@main/chizuru__做爱_06.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chizuru@main/chizuru__做爱_07.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chizuru@main/chizuru__做爱_08.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chizuru@main/chizuru__做爱尾声_12.png"],"桃崎千鹤|被吃逼":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chizuru@main/chizuru__做爱前夕_09.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chizuru@main/chizuru__做爱前夕_10.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chizuru@main/chizuru__做爱前夕_11.png"],"桃崎千鹤|喂奶":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chizuru@main/chizuru__授乳+手交_14.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chizuru@main/chizuru__授乳_15.png"],"桃崎千鹤|手交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chizuru@main/chizuru__手交_13.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chizuru@main/chizuru__授乳+手交_14.png"],"桃崎千鹤|足交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chizuru@main/chizuru__足交前夕+做爱前夕_18.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chizuru@main/chizuru__足交_16.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chizuru@main/chizuru__足交_17.png"],"桃崎千鹤|乳交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chizuru@main/chizuru__乳交_01.png"],"桃崎千鹤|口交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/character-images@main/桃崎/桃崎_2口交_001.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/character-images@main/桃崎/桃崎_2口交_002.png"],"春日葵|做爱":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-aoi@main/aoi__做爱前夕+足交前夕_10.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-aoi@main/aoi__做爱前夕_11.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-aoi@main/aoi__做爱前夕_12.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-aoi@main/aoi__足交前夕+做爱前夕_25.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-aoi@main/aoi__做爱_04.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-aoi@main/aoi__做爱_05.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-aoi@main/aoi__做爱_06.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-aoi@main/aoi__做爱_07.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-aoi@main/aoi__做爱_08.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-aoi@main/aoi__做爱_09.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-aoi@main/aoi__做爱尾声_13.png"],"春日葵|被吃逼":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-aoi@main/aoi__做爱前夕_11.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-aoi@main/aoi__做爱前夕_12.png"],"春日葵|喂奶":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-aoi@main/aoi__授乳+手交_22.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-aoi@main/aoi__授乳_23.png"],"春日葵|手交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-aoi@main/aoi__手交_21.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-aoi@main/aoi__授乳+手交_22.png"],"春日葵|足交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-aoi@main/aoi__做爱前夕+足交前夕_10.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-aoi@main/aoi__足交前夕+做爱前夕_25.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-aoi@main/aoi__足交_24.png"],"春日葵|乳交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-aoi@main/aoi__乳交_03.png"],"春日静奈|做爱":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__做爱前夕+足交前夕_09.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__做爱前夕_10.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__做爱前夕_11.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__做爱前夕+足交前夕_12.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__做爱前夕_13.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__做爱_03.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__做爱_04.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__做爱_05.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__做爱_06.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__做爱_07.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__做爱_08.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__做爱尾声_14.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__做爱尾声_15.png"],"春日静奈|被吃逼":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__做爱前夕_10.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__做爱前夕_11.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__做爱前夕_13.png"],"春日静奈|喂奶":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__授乳+手交_20.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__授乳_21.png"],"春日静奈|手交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__手交_19.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__授乳+手交_20.png"],"春日静奈|足交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__做爱前夕+足交前夕_09.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__做爱前夕+足交前夕_12.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__足交_22.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__足交_23.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__足交_24.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__足交_25.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__足交_26.png"],"春日静奈|乳交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__乳交_01.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shizuna@main/shizuna__乳交_02.png"],"春日静奈|口交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/character-images@main/静奈/静奈_2口交_001.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/character-images@main/静奈/静奈_2口交_002.png"],"香本千玲|做爱":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__做爱前夕_11.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__做爱前夕_12.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__做爱前夕_13.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__足交前夕+做爱前夕_23.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__做爱_02.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__做爱_03.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__做爱_04.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__做爱_05.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__做爱_06.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__做爱_07.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__做爱_08.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__做爱_09.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__做爱_10.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__做爱尾声_14.png"],"香本千玲|被吃逼":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__做爱前夕_11.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__做爱前夕_12.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__做爱前夕_13.png"],"香本千玲|喂奶":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__授乳+手交_19.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__授乳_20.png"],"香本千玲|手交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__手交_17.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__手交_18.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__授乳+手交_19.png"],"香本千玲|足交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__足交前夕+做爱前夕_23.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__足交_21.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__足交_22.png"],"香本千玲|乳交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-chirei@main/chirei__乳交_01.png"],"神谷奈绪|做爱":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-nao@main/nao__做爱前夕_08.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-nao@main/nao__做爱前夕_09.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-nao@main/nao__做爱前夕_10.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-nao@main/nao__足交前夕+做爱前夕_21.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-nao@main/nao__做爱_02.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-nao@main/nao__做爱_03.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-nao@main/nao__做爱_04.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-nao@main/nao__做爱_05.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-nao@main/nao__做爱_06.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-nao@main/nao__做爱_07.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-nao@main/nao__做爱尾声_11.png"],"神谷奈绪|被吃逼":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-nao@main/nao__做爱前夕_08.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-nao@main/nao__做爱前夕_09.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-nao@main/nao__做爱前夕_10.png"],"神谷奈绪|喂奶":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-nao@main/nao__手交+授乳_15.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-nao@main/nao__授乳_17.png"],"神谷奈绪|手交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-nao@main/nao__手交+授乳_15.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-nao@main/nao__手交_16.png"],"神谷奈绪|足交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-nao@main/nao__足交前夕+做爱前夕_21.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-nao@main/nao__足交_18.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-nao@main/nao__足交_19.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-nao@main/nao__足交_20.png"],"神谷奈绪|乳交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-nao@main/nao__乳交_01.png"],"山上椿芽|做爱":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__做爱前夕_13.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__做爱前夕_14.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__做爱前夕_15.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__做爱前夕_16.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__做爱_04.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__做爱_05.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__做爱_06.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__做爱_07.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__做爱_08.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__做爱_09.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__做爱_10.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__做爱_11.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__做爱_12.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__做爱尾声_17.png"],"山上椿芽|被吃逼":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__做爱前夕_13.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__做爱前夕_14.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__做爱前夕_15.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__做爱前夕_16.png"],"山上椿芽|喂奶":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__授乳+手交_22.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__授乳_23.png"],"山上椿芽|手交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__手交_21.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__授乳+手交_22.png"],"山上椿芽|足交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__足交_24.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__足交_25.png"],"山上椿芽|乳交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-tsubaki@main/tsubaki__乳交_03.png"],"朝仓茜野|做爱":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__做爱前夕+足交前夕_13.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__做爱前夕_14.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__做爱前夕_15.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__做爱前夕+足交前夕_16.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__做爱前夕_17.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__做爱_03.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__做爱_04.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__做爱_05.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__做爱_06.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__做爱_07.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__做爱_08.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__做爱_09.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__做爱_10.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__做爱_11.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__做爱_12.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__做爱尾声_18.png"],"朝仓茜野|被吃逼":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__做爱前夕_14.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__做爱前夕_15.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__做爱前夕_17.png"],"朝仓茜野|喂奶":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__授乳_25.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__授乳_26.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__授乳_27.png"],"朝仓茜野|手交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__手交_21.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__手交_22.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__手交_23.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__手交_24.png"],"朝仓茜野|足交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__做爱前夕+足交前夕_13.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__做爱前夕+足交前夕_16.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__足交_28.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__足交_29.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__足交_30.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__足交_31.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__足交_32.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__足交_33.png"],"朝仓茜野|乳交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-akane@main/akane__乳交_02.png"],"御神木之灵|做爱":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__做爱前夕+手交_10.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__做爱前夕+足交前夕_11.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__做爱前夕_12.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__做爱前夕_13.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__做爱_03.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__做爱_04.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__做爱_05.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__做爱_06.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__做爱_07.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__做爱_08.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__做爱_09.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__做爱尾声_14.png"],"御神木之灵|被吃逼":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__做爱前夕+手交_10.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__做爱前夕_12.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__做爱前夕_13.png"],"御神木之灵|喂奶":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__授乳+手交_19.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__授乳_20.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__授乳_21.png"],"御神木之灵|手交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__做爱前夕+手交_10.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__手交_18.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__授乳+手交_19.png"],"御神木之灵|足交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__做爱前夕+足交前夕_11.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__足交_22.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__足交_23.png"],"御神木之灵|乳交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-kodama@main/kodama__乳交_02.png"],"水野千晴|做爱":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__做爱前夕+足交前夕_10.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__做爱前夕_11.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__做爱前夕_12.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__做爱前夕_13.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__做爱前夕_14.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__做爱_04.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__做爱_05.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__做爱_06.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__做爱_07.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__做爱_08.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__做爱_09.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__做爱尾声_15.png"],"水野千晴|被吃逼":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__做爱前夕_11.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__做爱前夕_12.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__做爱前夕_13.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__做爱前夕_14.png"],"水野千晴|喂奶":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__授乳+手交_19.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__授乳_20.png"],"水野千晴|手交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__手交_18.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__授乳+手交_19.png"],"水野千晴|足交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__做爱前夕+足交前夕_10.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__足交_21.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__足交_22.png"],"水野千晴|乳交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__乳交_02.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mizudori@main/mizudori__乳交_03.png"],"白坂结奈|做爱":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__做爱前夕_14.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__做爱前夕_15.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__做爱前夕_16.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__做爱前夕_17.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__做爱前戏_18.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__做爱_04.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__做爱_05.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__做爱_06.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__做爱_07.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__做爱_08.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__做爱_09.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__做爱_10.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__做爱_11.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__做爱_12.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__做爱_13.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__做爱尾声_19.png"],"白坂结奈|被吃逼":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__做爱前夕_14.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__做爱前夕_15.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__做爱前夕_16.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__做爱前夕_17.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__做爱前戏_18.png"],"白坂结奈|喂奶":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__授乳_24.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__授乳_25.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__授乳_26.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__授乳_27.png"],"白坂结奈|手交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__手交_22.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__手交_23.png"],"白坂结奈|足交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__足交_28.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__足交_29.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__足交_30.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__足交_31.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__足交_32.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__足交_33.png"],"白坂结奈|乳交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__乳交_02.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-yuna@main/yuna__乳交_03.png"],"白蔵主|做爱":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__做爱前夕_12.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__做爱前夕_13.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__做爱前夕_14.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__足交前夕+做爱前夕_25.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__做爱_03.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__做爱_04.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__做爱_05.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__做爱_06.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__做爱_07.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__做爱_08.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__做爱_09.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__做爱_10.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__做爱_11.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__做爱尾声_15.png"],"白蔵主|被吃逼":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__做爱前夕_12.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__做爱前夕_13.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__做爱前夕_14.png"],"白蔵主|喂奶":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__授乳_19.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__授乳_20.png"],"白蔵主|手交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__手交_18.png"],"白蔵主|足交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__足交前夕+做爱前夕_25.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__足交_21.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__足交_22.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__足交_23.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__足交_24.png"],"白蔵主|乳交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-byakuro@main/byakuro__乳交_02.png"],"神代凛音|做爱":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__做爱前夕+足交前夕_14.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__做爱前夕_15.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__做爱前夕_16.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__做爱前夕_17.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__做爱_05.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__做爱_06.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__做爱_07.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__做爱_08.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__做爱_09.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__做爱_10.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__做爱_11.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__做爱_12.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__做爱_13.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__做爱尾声_18.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__做爱结尾_19.png"],"神代凛音|被吃逼":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__做爱前夕_15.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__做爱前夕_16.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__做爱前夕_17.png"],"神代凛音|喂奶":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__授乳+手交_24.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__授乳_25.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__授乳_26.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__授乳_27.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__授乳_28.png"],"神代凛音|手交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__手交_22.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__手交_23.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__授乳+手交_24.png"],"神代凛音|足交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__做爱前夕+足交前夕_14.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__足交_29.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__足交_30.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__足交_31.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__足交_32.png"],"神代凛音|乳交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-rinne@main/rinne__乳交_04.png"],"斋宫若叶|做爱":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-wakaba@main/wakaba__做爱前夕+足交前夕_08.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-wakaba@main/wakaba__做爱前夕_09.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-wakaba@main/wakaba__做爱前夕_10.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-wakaba@main/wakaba__做爱_02.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-wakaba@main/wakaba__做爱_03.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-wakaba@main/wakaba__做爱_04.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-wakaba@main/wakaba__做爱_05.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-wakaba@main/wakaba__做爱_06.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-wakaba@main/wakaba__做爱_07.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-wakaba@main/wakaba__授乳+做爱_17.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-wakaba@main/wakaba__做爱尾声_11.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-wakaba@main/wakaba__做爱尾声_12.png"],"斋宫若叶|被吃逼":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-wakaba@main/wakaba__做爱前夕_09.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-wakaba@main/wakaba__做爱前夕_10.png"],"斋宫若叶|喂奶":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-wakaba@main/wakaba__授乳+手交_18.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-wakaba@main/wakaba__授乳_19.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-wakaba@main/wakaba__授乳+做爱_17.png"],"斋宫若叶|手交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-wakaba@main/wakaba__手交_16.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-wakaba@main/wakaba__授乳+手交_18.png"],"斋宫若叶|足交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-wakaba@main/wakaba__做爱前夕+足交前夕_08.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-wakaba@main/wakaba__足交_20.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-wakaba@main/wakaba__足交_21.png"],"斋宫若叶|乳交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-wakaba@main/wakaba__乳交_01.png"],"西村百花|做爱":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-momoka@main/momoka__做爱前夕_09.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-momoka@main/momoka__做爱前夕_10.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-momoka@main/momoka__做爱_03.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-momoka@main/momoka__做爱_04.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-momoka@main/momoka__做爱_05.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-momoka@main/momoka__做爱_06.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-momoka@main/momoka__做爱_07.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-momoka@main/momoka__做爱_08.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-momoka@main/momoka__做爱尾声_11.png"],"西村百花|被吃逼":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-momoka@main/momoka__做爱前夕_09.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-momoka@main/momoka__做爱前夕_10.png"],"西村百花|喂奶":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-momoka@main/momoka__授乳+手交_17.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-momoka@main/momoka__授乳_18.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-momoka@main/momoka__授乳_19.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-momoka@main/momoka__授乳_20.png"],"西村百花|手交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-momoka@main/momoka__手交_16.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-momoka@main/momoka__授乳+手交_17.png"],"西村百花|足交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-momoka@main/momoka__足交_21.png","https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-momoka@main/momoka__足交_22.png"],"西村百花|乳交":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-momoka@main/momoka__乳交_02.png"],"月读澪|做爱":["https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-mio@main/mio__做爱_01.png"]};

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
      var urls = poolOf(who, act);
      /* 兼容老写法：标签里自带 URL 就直接用它 */
      if (!urls.length && m[3]) urls = [String(m[3]).trim()];
      out.push({ who: who, act: act, urls: urls });
    }
    return out;
  }

  /* 查表。动作名容错：「口交2」「口交3」这类序号先剥掉；
     再退一步按前缀匹配，让「做爱」也能吃到「做爱女上位」的图组。 */
  function actionKeyOf(actionText) {
    var a = String(actionText || '').trim();
    if (a.indexOf('被吃逼') !== -1 || a.indexOf('吃逼') !== -1 || a.indexOf('舔逼') !== -1 ||
        a.indexOf('舔阴') !== -1 || a.indexOf('闻阴') !== -1 || a.indexOf('坐脸') !== -1 ||
        a.indexOf('骑脸') !== -1 || a.indexOf('颜面骑乘') !== -1) return '被吃逼';
    if (a.indexOf('足交') !== -1) return '足交';
    if (a.indexOf('喂奶') !== -1 || a.indexOf('授乳') !== -1 || a.indexOf('哺乳') !== -1 ||
        a.indexOf('喂乳') !== -1 || a.indexOf('吃奶') !== -1 || a.indexOf('吸奶') !== -1 ||
        a.indexOf('奶头') !== -1 || a.indexOf('含乳') !== -1) return '喂奶';
    if (a.indexOf('乳交') !== -1) return '乳交';
    if (a.indexOf('口交') !== -1 || a.indexOf('舔') !== -1 || a.indexOf('吹') !== -1) return '口交';
    if (a.indexOf('手交') !== -1 || a.indexOf('手活') !== -1) return '手交';
    if (a.indexOf('做爱') !== -1 || a.indexOf('插入') !== -1 || a.indexOf('后入') !== -1 ||
        a.indexOf('背后') !== -1 || a.indexOf('女上位') !== -1 || a.indexOf('骑乘') !== -1 ||
        a.indexOf('骑在') !== -1 || a.indexOf('前夕') !== -1 || a.indexOf('前戏') !== -1 ||
        a.indexOf('掀裙') !== -1 || a.indexOf('掀') !== -1 || a.indexOf('尾声') !== -1 ||
        a.indexOf('结尾') !== -1 || a.indexOf('留精') !== -1 || a.indexOf('比耶') !== -1 ||
        a.indexOf('事后') !== -1 || a.indexOf('余韵') !== -1 || a.indexOf('做完') !== -1 ||
        a.indexOf('手势') !== -1 || a.indexOf('O圈') !== -1 || a.indexOf('o圈') !== -1 ||
        a.indexOf('Ｏ圈') !== -1 || a.indexOf('吐舌') !== -1 || a.indexOf('圈口') !== -1) return '做爱';
    return a;
  }
  var _aliasCache = {};
  function poolOf(who, act) {
    var n = String(who || '').trim();
    var a0 = String(act || '').trim();
    if (!n || !a0) return [];
    var key = n + '|' + a0;
    if (Object.prototype.hasOwnProperty.call(_aliasCache, key)) return _aliasCache[key];
    var a = actionKeyOf(a0);
    var hit = GALLERY_POOLS[n + '|' + a] || GALLERY_POOLS[key];
    if (!hit) {
      var bare = a.replace(/\s*\d+$/, '');
      hit = GALLERY_POOLS[n + '|' + bare];
    }
    if (!hit) {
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
    '.thillu-frame{position:relative;display:inline-block;width:calc(88% * var(--th-illu-scale,1));max-width:100%;border-radius:10px;overflow:hidden;',
    'box-shadow:0 4px 14px rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.12);',
    'background:rgba(0,0,0,.2);line-height:0;}',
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
    /* 进度小点：一组几张就几个点，看得出还剩几张 */
    '.thillu-dots{display:flex;gap:4px;align-items:center;}',
    '.thillu-dot{width:5px;height:5px;border-radius:50%;background:rgba(255,255,255,.22);',
    'transition:background .2s,transform .2s;}',
    '.thillu-dot.on{background:rgba(255,255,255,.85);transform:scale(1.35);}',
    '.thillu-broken{font-size:12px;opacity:.7;padding:10px;border-radius:8px;',
    'border:1px dashed rgba(255,255,255,.25);display:inline-block;}'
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
    if (!st) { st = doc.createElement('style'); st.id = STYLE_ID; (doc.head || doc.documentElement).appendChild(st); }
    if (st.getAttribute('data-ver') !== VER) { st.textContent = CSS; st.setAttribute('data-ver', VER); }
  }

  function mk(tag, cls) { var n = getDoc().createElement(tag); if (cls) n.className = cls; return n; }

  /* 建一个插图块。多张图时在**同一个框里**轮播：
       默认 ROTATE_MS（2 秒）自动切一张
       按「⏸ 固定」停住 / 再按「▶ 自动」继续
       ◀ ▶ 或点图左右半边手动翻 —— 手动翻会重新计 2 秒，不会刚翻完就被跳走
     定时器带存活自检：元素脱离文档（swipe 换掉、消息被重建）就自杀，
     否则每换一次 swipe 都会漏一个 interval 在后台空转。 */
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

    if (!urls || !urls.length) {
      var warn = mk('div', 'thillu-broken');
      warn.textContent = '（暂无图：' + item.who + '｜' + item.act + '）';
      wrap.appendChild(warn);
      return wrap;
    }

    var frame = mk('div', 'thillu-frame');
    var img = mk('img');
    img.referrerPolicy = 'no-referrer';
    img.alt = item.who + '｜' + item.act;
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
      var out = [u];
      try {
        if (/cdn\.jsdelivr\.net\/gh\//.test(u)) {
          out.push(u.replace('cdn.jsdelivr.net', 'fastly.jsdelivr.net'));
          out.push(u.replace('https://cdn.jsdelivr.net/gh/', 'https://raw.githubusercontent.com/').replace(/@([^\/]+)\//, '/$1/'));
        }
      } catch (eM) {}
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
        paint(idx + 1);
      }, ROTATE_MS);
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
    var prev = mk('button', 'thillu-btn'); prev.type = 'button'; prev.textContent = '◀';
    prev.onclick = function () { manual(-1); };
    var next = mk('button', 'thillu-btn'); next.type = 'button'; next.textContent = '下一张 ▶';
    next.onclick = function () { manual(1); };

    var pinBtn = mk('button', 'thillu-btn');
    pinBtn.type = 'button';

    if (one) {
      /* 单图：只留说明，不摆没用的按钮 */
      bar.appendChild(cap);
    } else {
      /* 小点 + 说明 */
      dots = mk('span', 'thillu-dots');
      for (var di = 0; di < urls.length; di++) dots.appendChild(mk('span', 'thillu-dot'));
      bar.appendChild(prev);
      bar.appendChild(dots);
      bar.appendChild(cap);
      bar.appendChild(next);

      pinBtn.textContent = '⏸ 固定';
      pinBtn.onclick = function () {
        pinned = !pinned;
        if (pinned) {
          stopTimer();
          pinBtn.textContent = '▶ 自动';
          pinBtn.className = 'thillu-btn on';
          if (!frame.querySelector('.thillu-pin')) {
            var tag = mk('span', 'thillu-pin');
            tag.textContent = '已固定';
            frame.appendChild(tag);
          }
        } else {
          pinBtn.textContent = '⏸ 固定';
          pinBtn.className = 'thillu-btn';
          var old = frame.querySelector('.thillu-pin');
          if (old) old.parentNode.removeChild(old);
          startTimer();
        }
      };
      bar.appendChild(pinBtn);
    }
    wrap.appendChild(bar);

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

  function blockOn() {
    try {
      var ws = [HOST, window];
      try { if (window.parent) ws.push(window.parent); } catch (e0) {}
      try { if (window.top) ws.push(window.top); } catch (e1) {}
      for (var i = 0; i < ws.length; i++) { try { if (ws[i] && typeof ws[i].thIllustBlockOn === 'function') return !!ws[i].thIllustBlockOn(); } catch (e2) {} }
      var v = (HOST.localStorage || localStorage).getItem('SPR_ILLUST_BLOCK');
      return v === '1';
    } catch (e) { return false; }
  }
  function applyBlockNow() {
    try {
      var doc = getDoc(), bs = doc.querySelectorAll('.thillu');
      for (var i = bs.length - 1; i >= 0; i--) bs[i].remove();
      var ms = doc.querySelectorAll('#chat .mes, .mes[mesid]');
      for (var j = 0; j < ms.length; j++) ms[j].removeAttribute('data-thillu-sig');
      setTimeout(function () { try { scanAll(); } catch (e) {} }, 30);
      return true;
    } catch (e) { return false; }
  }
  try { HOST.__thIlluApplyBlock = window.__thIlluApplyBlock = applyBlockNow; } catch (eAB) {}

  function rawTextOf(mesEl) {
    try {
      var st = (HOST.SillyTavern && HOST.SillyTavern.getContext) ? HOST.SillyTavern.getContext()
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
        var old0 = box.querySelectorAll('.thillu');
        for (var oi = 0; oi < old0.length; oi++) old0[oi].remove();
        mesEl.removeAttribute('data-thillu-sig');
        return 0;
      }
      var total = (raw.match(/<插图>/g) || []).length;
      var h = 0; for (var ci = 0; ci < raw.length; ci++) h = ((h << 5) - h + raw.charCodeAt(ci)) | 0;
      var sig = raw.length + ':' + total + ':' + h;
      if (mesEl.getAttribute('data-thillu-sig') === sig) {
        if (box.querySelector('.thillu')) return 0;
        mesEl.removeAttribute('data-thillu-sig');
      }
      var rb = box.querySelectorAll('.thillu');
      for (var rbi = 0; rbi < rb.length; rbi++) rb[rbi].remove();
      var blocks = String(raw).split(/\n\s*\n/), kids = bodyKids(box), count = 0, seen = {};
      for (var b = 0; b < blocks.length; b++) {
        var re = new RegExp(ILLU_BODY_PATTERN, 'g'), mm, hits = [];
        while ((mm = re.exec(blocks[b])) !== null) hits.push(mm[0]);
        if (!hits.length) continue;
        var at = anchorFor(blocks, b), target = null;
        if (at) { for (var z = 0; z < kids.length; z++) if (String(kids[z].textContent || '').indexOf(at) >= 0) { target = kids[z]; break; } }
        var ins = target;
        for (var q = 0; q < hits.length; q++) {
          var one = parseIllus(hits[q]);
          if (!one || !one.length) continue;
          var pk = one[0].who + '|' + actionKeyOf(one[0].act);
          if (seen[pk]) continue;
          seen[pk] = 1;
          var node = buildIllu(one[0]);
          if (ins && ins.parentNode) { ins.parentNode.insertBefore(node, ins.nextSibling); ins = node; }
          else if (kids[b] && kids[b].parentNode) { kids[b].parentNode.insertBefore(node, kids[b]); ins = node; }
          else { box.appendChild(node); ins = node; }
          count++;
        }
      }
      if (count) mesEl.setAttribute('data-thillu-sig', sig);
      return count;
    } catch (e) { return 0; }
  }

  function renderOne(mesEl) {
    if (!mesEl) return 0;
    var box = mesEl.querySelector('.mes_text');
    if (!box) return 0;
    var doc = getDoc();
    if (!doc.createTreeWalker) return 0;
    var count = 0, walker = doc.createTreeWalker(box, 4, null, false), targets = [], tn;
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
    var ob = box.querySelectorAll('.thillu');
    for (var obi = 0; obi < ob.length; obi++) ob[obi].remove();
    var seen = {};
    for (var i = 0; i < targets.length; i++) {
      var node = targets[i];
      if (!node.parentNode || !box.contains(node)) continue;
      var sp = spliceIllust(doc, node);
      if (!sp) continue;
      var txt = sp.text, re = new RegExp(ILLU_BODY_PATTERN, 'g'), m2, last = 0, frag = doc.createDocumentFragment(), any = false;
      while ((m2 = re.exec(txt)) !== null) {
        any = true;
        if (m2.index > last) frag.appendChild(doc.createTextNode(txt.slice(last, m2.index)));
        var one = parseIllus(m2[0]);
        if (one.length) {
          var pk = one[0].who + '|' + actionKeyOf(one[0].act);
          if (!seen[pk]) { seen[pk] = 1; frag.appendChild(buildIllu(one[0])); count++; }
        }
        last = m2.index + m2[0].length;
        if (re.lastIndex === m2.index) re.lastIndex++;
      }
      if (!any) continue;
      if (last < txt.length) frag.appendChild(doc.createTextNode(txt.slice(last)));
      var first = sp.nodes[0], parent = first.parentNode;
      if (!parent) continue;
      try {
        parent.insertBefore(frag, first);
        for (var k = 0; k < sp.nodes.length; k++) { if (sp.nodes[k].parentNode) sp.nodes[k].parentNode.removeChild(sp.nodes[k]); }
      } catch (e1) {}
    }
    return count;
  }

  function allAiMes() {
    var doc = getDoc(), list = doc.querySelectorAll('#chat .mes');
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
    stripOlder();
    var list = allMes(), total = 0;
    for (var i = 0; i < list.length; i++) { try { total += renderOne(list[i]); } catch (e) {} }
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
  function beat() { try { if (isBusy()) return; scanAll(); } catch (e) {} }

  function init() {
    try { ensureStyles(); } catch (eS) {}
    try {
      var ls = (HOST && HOST.localStorage) || localStorage;
      var sc = parseFloat(ls.getItem('th_illu_scale'));
      if (isFinite(sc) && sc > 0) { var d0 = getDoc(); if (d0 && d0.body) d0.body.style.setProperty('--th-illu-scale', String(sc)); }
    } catch (eSc) {}
    var _onDone = function () { setTimeout(beat, 100); setTimeout(beat, 380); };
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
    try { if (HOST.__thilluTimer) clearInterval(HOST.__thilluTimer); HOST.__thilluTimer = setInterval(beat, POLL_MS); } catch (eT) {}
    try {
      if (HOST.__thilluObs) HOST.__thilluObs.disconnect();
      var doc = getDoc(), target = doc.getElementById('chat') || doc.body, _moT = 0;
      var ob = kxqLife.observe(MutationObserver,function () {
        if (isBusy()) return;
        if (_moT) clearTimeout(_moT);
        _moT = setTimeout(function () { _moT = 0; beat(); }, 240);
      });
      ob.observe(target, { childList: true, subtree: true });
      HOST.__thilluObs = ob;
    } catch (eO) {}
    setTimeout(beat, 350);
  }

  try {
    (HOST.__thIlluRender = {
      VER: VER,
      ROTATE_MS: ROTATE_MS,
      parseIllus: parseIllus,
      poolOf: poolOf,
      buildIllu: buildIllu,
      renderOne: renderOne,
      scanAll: scanAll,
      pools: GALLERY_POOLS
    });
  } catch (eX) {}
  /* ★ 2026-12-09（作者：插图管理器显示「还没有春日插图数据」）：
     __thIlluRender 这个名字夏日 10 也在写，模式切换后会残留夏日池。
     春日池另用专用名 __SPR_ILLU_POOLS 导出，夏日 10 永远不碰它。 */
  try {
    window.__SPR_ILLU_POOLS = GALLERY_POOLS;
    if (window.top && window.top !== window) window.top.__SPR_ILLU_POOLS = GALLERY_POOLS;
    if (window.parent && window.parent !== window) window.parent.__SPR_ILLU_POOLS = GALLERY_POOLS;
    try { if (typeof HOST !== 'undefined' && HOST) HOST.__SPR_ILLU_POOLS = GALLERY_POOLS; } catch (eH2) {}
  } catch (eSIP) {}

  init();
})();
});
