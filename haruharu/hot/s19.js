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
})(19,"spring",function(kxqLife){
const {setInterval,clearInterval,setTimeout,clearTimeout}=kxqLife;
/* ============================================================
   《12-开局设置 · 非同层版》—— 参考天元录《07-开局脚本》的开局设置面板
   ============================================================
   职责：玩家在开局楼层（第 0 楼开场白）上直接完成开局设置，
        确认后一次性写入本局存档。完成后面板收成右下角悬浮章，
        点章可重新打开改设置（改完再确认会重写一遍）。

   ── 与同层版八屏向导的分工 ──
   非同层版没有 Galgame 壳、没有标题屏，开局就是第 0 楼开场白正文，
   所以面板照天元录的形态挂在楼层里，不另起标题屏。

   ── 设置项（对齐同层版）──
   ① 起始篇章（夏越村 / 公寓 / 神社）→ 拨第 0 楼的开场白 swipe
   ② 季节（春夏秋冬）              → 开局月日按季节对齐（同层版 v165i 口径）
   ③ 玩家信息（姓名/外貌身材/年龄/性格，全部可留空）
   ④ 开局类型（正常 / 梦幻）        → 梦幻 = 开场白种子里所有女角色好感 100

   ── 变量来源：开场白自己就是唯一真相源 ──
   三份开场白各带一份完整 <JSONPatch>（时间 / 主要角色列表 / 苦主列表 /
   主角信息 / 全局）。确认开局时从**目标开场白的文本**里现提取这份补丁，
   在它之上加工（清苦主 / 改月日 / 好感 100 / 追加设置字段）再整份落库。
   不另抄第二份人物种子 —— 抄一份就是两个真相，改一个忘一个就是「某人永远不出现」。

   ── 写入通道（照 08-变量自愈中心同一套）──
   ① MVU：getMvuData → deepMergeInto → replaceMvuData（chat + latest message）
   ② insertOrAssignVariables({stat_data}, {type:'chat'})
   ③ 脚本作用域内存 stat_data
   写完 900ms / 2400ms 各补写一拍「设置字段包」—— 防 MVU 异步 parseMessage
   开场白时用不带设置的旧种子把设置字段冲掉（同层版梦幻校正同款手段）。

   ── 天元录交过的学费，这里直接吸收 ──
   · 「点了没反应」家族：全部点击用**事件委托**（认 data-thso-* 属性），
     楼层被酒馆重画、节点重建都不丢绑定；选中态与汇总条**局部更新**，
     不整块重画面板 —— 有输入框的面板整块重画必打断输入。
   · 完成判据走 chat flag（thStartDone）+ 变量兜底 + 「楼层已聊起来」三路，
     老存档（没有 flag 但已有多楼）不自动弹面板，只有悬浮章。
   · 挂载自愈走心跳：面板/悬浮章被酒馆重画洗掉后下一拍自动回来。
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



  try { localStorage.setItem('SPR_OPEN_VER', 'spring'); localStorage.setItem('SPR_CONTENT_MODE', 'spring'); } catch (eSvS) {}
  var TAG = '[春日·开局设置]';
  var HOST_ID = 'th-start-host';
  var CHIP_ID = 'th-start-chip';
  var STYLE_ID = 'th-start-style';
  /* 样式版本：ensureStyle() 靠 `#STYLE_ID` 是否已存在来判断「要不要注入」，
     所以**改了样式就必须换 id 尾号**，否则老页面 DOM 里那坨旧 CSS 会一直赢
     （新规则根本没被插进去，看起来就成了「改了没生效」）。
     ★ v1.28：重做「想玩 Galgame 版点我」那条（两行排版 + 蓝灰配色）→ 换号。 */
  var STYLE_VER = 'v2';
  var DONE_KEY = 'thStartDone';
  /* ★ v1.28：REV 是面板 DOM 的版本戳（renderPanel 里拿它判「已经在，别动」）。
     改结构就要换，否则老页面里那份旧 DOM 会被认成「已渲染」而不再重建
     —— 新加的那颗「切过去 ›」胶囊就永远长不出来。 */
  var REV = 'thso-v2';
  /* ★ v9.16 关键词触发（参考天元录 07）★
     开场白第 0 楼里放一个【开局 · xxx】标签；脚本扫到它才认定"这是开局楼"，
     把面板挂上去，再把标签文本抹掉（玩家看不到，AI 也不会把它当正文读）。
     ⚠ 不用 chatLen()<=1 猜楼层数：老档/多楼/上下文取不到时那种猜测恒假。*/
  var MARK_RE = /【开局(?:\s*[·・][^】]*)?】/;
  /* ★ 2026-12-26：严锁只认第 0 楼（mesid="0" 且非玩家消息），绝不扫或兜底其他楼层 */
  function scanStartMes(doc) {
    var el = null;
    try { el = doc.querySelector('#chat .mes[mesid="0"]') || doc.querySelector('.mes[mesid="0"]'); } catch (e1) {}
    if (!el) return { firstAi: null, marked: null };
    try {
      if (el.classList && el.classList.contains('is_user')) return { firstAi: null, marked: null };
      if (el.getAttribute && el.getAttribute('is_user') === 'true') return { firstAi: null, marked: null };
      var mt = el.querySelector('.mes_text');
      if (!mt) return { firstAi: null, marked: null };
      var isMarked = MARK_RE.test(mt.textContent || '');
      return { firstAi: mt, marked: isMarked ? mt : null };
    } catch (e2) {
      return { firstAi: null, marked: null };
    }
  }
  /* 抹掉标签文本（只动 .mes_text 里的文本节点，绝不碰面板 DOM）*/
  function scrubMark(mesText) {
    try {
      var doc = getDoc();
      var host = doc.getElementById(HOST_ID);
      var walker = doc.createTreeWalker(mesText, 4 /* SHOW_TEXT */, null);
      var nodes = [], node;
      while ((node = walker.nextNode())) {
        if (host && host.contains(node)) continue;
        if (MARK_RE.test(node.nodeValue || '')) nodes.push(node);
      }
      for (var j = 0; j < nodes.length; j++) {
        var t = nodes[j];
        var next = String(t.nodeValue || '').replace(MARK_RE, '').replace(/^[ \t]+|[ \t]+$/g, '');
        if (next === '') { if (t.parentNode) t.parentNode.removeChild(t); }
        else t.nodeValue = next;
      }
    } catch (e) {}
  }

  /* ── 环境探测（照 08-变量自愈中心同构：自身 → parent → top）── */
  function getDoc() {
    /* ★ v10.5：脚本跑在独立 iframe，自己的 document 里没有 #chat .mes；
       必须先找宿主 document，否则 scanStartMes 永远扫不到【开局】标签。 */
    try { if (window.top && window.top.document && window.top.document.body) return window.top.document; } catch (e0) {}
    try { if (window.parent && window.parent.document && window.parent.document.body) return window.parent.document; } catch (e1) {}
    try { if (document && document.body) return document; } catch (e2) {}
    return document;
  }
  function getStContext() {
    var cands = [];
    try { cands.push(window.top); } catch (e0) {}
    try { cands.push(window.parent); } catch (e1) {}
    cands.push(window);
    for (var i = 0; i < cands.length; i++) {
      try {
        var w = cands[i];
        if (w && w.SillyTavern && typeof w.SillyTavern.getContext === 'function') {
          return w.SillyTavern.getContext();
        }
      } catch (e2) {}
    }
    try {
      if (window.SillyTavern && typeof window.SillyTavern.getContext === 'function') {
        return window.SillyTavern.getContext();
      }
    } catch (e3) {}
    return null;
  }
  function findMvuGlobal() {
    var cands = [];
    try { cands.push(window.top); } catch (e0) {}
    try { cands.push(window.parent); } catch (e1) {}
    cands.push(window);
    for (var i = 0; i < cands.length; i++) {
      try { if (cands[i] && typeof cands[i].Mvu !== 'undefined') return cands[i].Mvu; } catch (e2) {}
    }
    return null;
  }
  function findTavernHelper() {
    var cands = [];
    try { cands.push(window.top); } catch (e0) {}
    try { cands.push(window.parent); } catch (e1) {}
    cands.push(window);
    try { if (typeof TavernHelper !== 'undefined' && TavernHelper) cands.push({ TavernHelper: TavernHelper }); } catch (e2) {}
    for (var i = 0; i < cands.length; i++) {
      try { if (cands[i] && cands[i].TavernHelper) return cands[i].TavernHelper; } catch (e3) {}
    }
    return null;
  }
  function deepMergeInto(target, source) {
    if (!source || typeof source !== 'object') return target;
    if (!target || typeof target !== 'object') return target;
    for (var k in source) {
      if (Object.prototype.hasOwnProperty.call(source, k)) {
        var sv = source[k];
        if (sv && typeof sv === 'object' && !Array.isArray(sv)) {
          if (!target[k] || typeof target[k] !== 'object' || Array.isArray(target[k])) target[k] = {};
          deepMergeInto(target[k], sv);
        } else {
          target[k] = sv;
        }
      }
    }
    return target;
  }
  function log() { try { console.log.apply(console, [TAG].concat([].slice.call(arguments))); } catch (e) {} }
  function warn() { try { console.warn.apply(console, [TAG].concat([].slice.call(arguments))); } catch (e) {} }

  /* ══════════════ 常量 ══════════════ */
  /* 三个篇章的 swipe 序号 = 开场白在卡里的排位（0 主开场 / 1 备用1 / 2 备用2）。
     这不是抄来的：04-校验会拿卡里 alternate_greetings 的实际内容逐一核对，
     顺序被谁动了闸当场红。 */
  var ARCS = [
    { key: '夏越村', idx: 2, icon: '🌾', tag: '乡野田园', desc: '七位熟女与八位苦主 · 正篇' },
    { key: '公寓',   idx: 3, icon: '🏢', tag: '都会公寓', desc: '五位邻居 · 牛头' },
    { key: '神社',   idx: 4, icon: '⛩️', tag: '神隐秘境', desc: '三位巫女与两位非人 · 任何模式都没有苦主' }
  ];
  var SEASON_META = {
    '春': { icon: '🌸', desc: '新绿与花 · 薄外套、湿润的风' },
    '夏': { icon: '☀️', desc: '盛夏与蝉鸣 · 暑假、夏越祭、烈日' },
    '秋': { icon: '🍁', desc: '落叶与丰收 · 长袖、金黄、凉风' },
    '冬': { icon: '❄️', desc: '雪与暖炉 · 厚衣、白气、早暗的天' }
  };
  /* 开局月日按季节对齐（同层版 v165i 同一份口径，两份必须一起改）：
     3-5 春 / 6-8 夏 / 9-11 秋 / 12-2 冬。夏保持原值 7/26 —— 开场白正文写的就是盛夏。 */
  var SEASON_START_DATE = {
    '春': { 月份: 4, 日期: 5 },
    '夏': { 月份: 7, 日期: 26 },
    '秋': { 月份: 10, 日期: 20 },
    '冬': { 月份: 1, 日期: 6 }
  };
  var PLAYER_KEYS = ['玩家姓名', '玩家外貌身材', '玩家年龄', '玩家性格'];
  var PLAYER_PLACEHOLDER = {
    '玩家姓名': '留空＝不定义名字，正文只用「你」',
    '玩家外貌身材': '留空＝不描写你的外貌',
    '玩家年龄': '留空＝不暗示年纪',
    '玩家性格': '留空＝不替你定性格'
  };
  var PLAYER_LABEL = { '玩家姓名': '姓名', '玩家外貌身材': '外貌身材', '玩家年龄': '年龄', '玩家性格': '性格' };

  /* 五瓣樱花 SVG（瓣 = 椭圆绕花心转五次，蕊 = 暖黄圆）。标题与悬浮章共用这一朵。 */
  var SAKURA_SVG =
    '<svg viewBox="0 0 48 48" width="__SZ__" height="__SZ__" aria-hidden="true">' +
    '<g fill="#f5a8c4">' +
    '<ellipse cx="24" cy="13" rx="6.2" ry="8.6"/>' +
    '<ellipse cx="24" cy="13" rx="6.2" ry="8.6" transform="rotate(72 24 24)"/>' +
    '<ellipse cx="24" cy="13" rx="6.2" ry="8.6" transform="rotate(144 24 24)"/>' +
    '<ellipse cx="24" cy="13" rx="6.2" ry="8.6" transform="rotate(216 24 24)"/>' +
    '<ellipse cx="24" cy="13" rx="6.2" ry="8.6" transform="rotate(288 24 24)"/>' +
    '</g>' +
    '<g fill="#fce3ee" opacity=".55">' +
    '<ellipse cx="24" cy="13" rx="2.6" ry="5.4"/>' +
    '<ellipse cx="24" cy="13" rx="2.6" ry="5.4" transform="rotate(72 24 24)"/>' +
    '<ellipse cx="24" cy="13" rx="2.6" ry="5.4" transform="rotate(144 24 24)"/>' +
    '<ellipse cx="24" cy="13" rx="2.6" ry="5.4" transform="rotate(216 24 24)"/>' +
    '<ellipse cx="24" cy="13" rx="2.6" ry="5.4" transform="rotate(288 24 24)"/>' +
    '</g>' +
    '<circle cx="24" cy="24" r="4.2" fill="#ffd9a8"/>' +
    '<circle cx="24" cy="24" r="1.8" fill="#f7b267"/>' +
    '</svg>';
  function sakuraSvg(sz) { return SAKURA_SVG.replace(/__SZ__/g, String(sz || 20)); }

  /* ══════════════ 状态 ══════════════ */
  var state = {
    open: false,          /* 面板当前是否要出现 */
    busy: false,          /* 确认流程进行中（挡重入 + 挡心跳重挂） */
    done: false,          /* 本聊天已完成过开局 */
    inited: false,        /* 默认草稿是否已按当前开场白初始化过 */
    step: 1               /* ★ 2026-11-25：两页向导（1=篇章与季节，2=玩家与开局） */
  };
  /* ★ 2026-11-25（作者：开局脚本新聊天后不会返回第一页）：
     脚本 iframe 里 kxqLife.listen(eventOn,chat_changed) 经常收不到。改用聊天对象身份指纹：
     ST 切聊天时会换掉 ctx.chat 数组，认这个就够，不受同聊天内 swipe / 刷新影响。 */
  var chatFp = '';
  function chatFingerprint() {
    try {
      var ctx = getStContext();
      if (!ctx) return '';
      var ch = (ctx.characters && ctx.characters[ctx.characterId]) || {};
      var chatId = String(ctx.chatId || (typeof ctx.getCurrentChatId === 'function' ? ctx.getCurrentChatId() : '') || (ctx.chatMetadata && ctx.chatMetadata.chat_id) || ch.chat || '');
      var m0 = (Array.isArray(ctx.chat) && ctx.chat[0]) || null;
      var m0Date = m0 ? String(m0.send_date || m0.create_date || '') : '';
      var len = Array.isArray(ctx.chat) ? ctx.chat.length : 0;
      return String(ctx.characterId == null ? '' : ctx.characterId) + '|' + chatId + '|' + m0Date + '|' + len;
    } catch (e) { return ''; }
  }
  function fpSessionKey(fp) {
    if (!fp) return '';
    var parts = String(fp).split('|');
    return parts.slice(0, 3).join('|');
  }
  function resetForNewChat() {
    state.step = 1;
    state.done = false;
    state.markSeen = false;
    state.open = false;
    
    draft = defaultDraft();
    unmountPanel();
  }
  /* ★ 2026-12-26：开局脚本唯一硬门槛 —— 只允许出现在未开局的「开场白0」，
     严禁出现在其他开场白（swipe_id != 0）或任何非第 0 层楼层。 */
  function isOpeningGreetingZero() {
    try {
      if (readChatFlag() === true) return false;
      var ctx = getStContext();
      if (!ctx || !Array.isArray(ctx.chat) || ctx.chat.length !== 1) return false;
      var m0 = ctx.chat[0];
      if (!m0 || m0.is_user) return false;
      if (currentSwipeIdx() !== 0) return false;
      var raw0 = String(m0.mes || '');
      if (!MARK_RE.test(raw0)) return false;
      var sd = readStatData();
      var loc = (sd && sd.主角信息 && sd.主角信息.地点 != null) ? String(sd.主角信息.地点).trim() : '';
      if (loc && loc !== '开场白') return false;
      return true;
    } catch (e) {
      return false;
    }
  }

  var draft = defaultDraft();

  function defaultDraft() {
    return {
      arc: arcBySwipeIdx(currentSwipeIdx()),
      mode: '牛头',
      season: '夏',
      startType: '正常开局',
      openingMode: 'preset',
      customOutline: '',
      player: { '玩家姓名': '', '玩家外貌身材': '', '玩家年龄': '', '玩家性格': '' }
    };
  }
  function arcBySwipeIdx(idx) {
    for (var i = 0; i < ARCS.length; i++) { if (ARCS[i].idx === idx) return ARCS[i].key; }
    return '夏越村';
  }
  function arcOf(key) {
    for (var i = 0; i < ARCS.length; i++) { if (ARCS[i].key === key) return ARCS[i]; }
    return ARCS[0];
  }
  function normSeason(s) { return SEASON_META[s] ? s : '夏'; }
  /* ★ 2026-11-21：纯爱模式彻底下架 —— 不管传什么，一律牛头。 */
  function normMode(m) { return '牛头'; }
  function normStartType(s) { return s === '梦幻开局' ? '梦幻开局' : '正常开局'; }

  /* ══ 2026-12-06：自定义开局 ══
     预设＝跳到所选篇章开场白；自定义＝留在开场白 0，由玩家填大纲、正文 AI 生文。
     自定义写库时只保留角色的「姓名 / 所在地 / 在场状态=false」，
     不写心里话、正在做、具体正在做等动态字段 —— 那些等正文第一次写到再让 AI 补。 */
  function normOpeningMode(v) { return v === 'custom' ? 'custom' : 'preset'; }
  var TH_PLACE_OF = { '夏日乡间': '姑姑家·客厅', '夏越村': '春日大平家·前院', '公寓': '301室-客厅', '神社': '神社客房' };
  var TH_HOME_OF = {
    '美雪': '姑姑家·主卧', '结衣': '结衣的房间', '莉音': '莉音的房间', '镜': '学校',
    '灯里': '公园', '凉花': '山上', '雫': '商店', '美月': '海边',
    '西村百花': '西村太郎家·厨房', '山上椿芽': '山上左寻家·厨房',
    '春日久美子': '春日大平家·客厅', '春日葵': '春日大平家·客厅', '春日静奈': '春日大平家·客厅',
    '吉川美穗': '吉川大田家·厨房', '香本千玲': '小卖铺里',
    '西村太郎': '西村太郎家·次卧1', '西村诚': '西村太郎家·主卧',
    '山上左寻': '山上左寻家·次卧1', '山上和也': '山上左寻家·主卧',
    '吉川大田': '吉川大田家·次卧1', '吉川宏': '吉川大田家·主卧',
    '春日大平': '春日大平家·客厅', '香本悠': '小卖铺里',
    '神谷奈绪': '203室-客厅', '桃崎千鹤': '303室-客厅', '白坂结奈': '301室-客厅',
    '水野千晴': '305室-客厅', '朝仓茜野': '405室-客厅', '藤宫紫苑': '407室-客厅',
    '智本大和': '公寓楼下', '神谷健太': '203室-客厅', '早川慎二': '303室-客厅',
    '白石恭介': '407室-客厅', '冈坂日川': '305室-客厅', '冈坂太郎': '305室-次卧1', '中村拓真': '公寓楼下',
    '神代凛音': '神社主卧·凛音', '月读澪': '神社主卧·澪', '斋宫若叶': '神社主卧·若叶',
    '白蔵主': '后山·苔庭与石组', '御神木之灵': '后山林道·苔石与老杉'
  };
  function thHomeOf(name, fallback) {
    var n = String(name || '');
    return TH_HOME_OF[n] || String(fallback || TH_PLACE_OF['夏越村']);
  }
  function thCustomPatch(patched, seedOps, opt) {
    var src = (patched || []).concat(seedOps || []);
    var chars = [], seen = {};
    src.forEach(function (op) {
      var p = String(op && op.path || '');
      var m = /^\/(主要角色列表|苦主列表)\/([^\/]+)$/.exec(p);
      if (!m || !op.value || typeof op.value !== 'object') return;
      var key = m[1] + '/' + m[2];
      if (seen[key]) return;
      seen[key] = 1;
      chars.push({
        op: 'insert',
        path: '/' + m[1] + '/' + m[2],
        value: { 姓名: m[2], 地点: thHomeOf(m[2], op.value.地点), 在场状态: false }
      });
    });
    var out = [];
    (patched || []).forEach(function (op) {
      var p = String(op && op.path || '');
      if (/^\/(主要角色列表|苦主列表)(\/|$)/.test(p)) return;
      out.push(op);
    });
    var ak = String((opt && opt.arc) || '夏越村');
    out = out.filter(function (op) { return String(op.path || '') !== '/主角信息/地点'; });
    out.push({ op: 'replace', path: '/主角信息/地点', value: TH_PLACE_OF[ak] || TH_PLACE_OF['夏越村'] });
    return out.concat(chars);
  }

  /* 自定义开局兜底：篇章补全/roster ensure 可能把完整人物再塞回来，
     这里只保留「姓名 / 默认所在地 / 在场状态=false」，动态字段一律不写。 */
  function thCustomSanitize() {
    try {
      var mvu = findMvuGlobal();
      if (!mvu || typeof mvu.getMvuData !== 'function' || typeof mvu.replaceMvuData !== 'function') return false;
      var root = mvu.getMvuData({ type: 'chat' });
      if (!root || typeof root !== 'object') return false;
      var sd = root.stat_data || root.sata_data;
      if (!sd || typeof sd !== 'object') return false;
      var changed = false;
      ['主要角色列表', '苦主列表'].forEach(function (listName) {
        var obj = sd[listName];
        if (!obj || typeof obj !== 'object') return;
        Object.keys(obj).forEach(function (name) {
          var v = obj[name];
          if (!v || typeof v !== 'object') return;
          var loc = thHomeOf(name, v.地点);
          var mini = { 姓名: name, 地点: loc, 在场状态: false };
          var keys = Object.keys(v);
          if (keys.length !== 3 || v['姓名'] !== name || v['地点'] !== loc || v['在场状态'] !== false) {
            obj[name] = mini;
            changed = true;
          }
        });
      });
      if (!changed) return false;
      root.stat_data = sd;
      var p = mvu.replaceMvuData(root, { type: 'chat' }); if (p && p.catch) p.catch(function () {});
      try { mvu.replaceMvuData(root, { type: 'message', message_id: 'latest' }); } catch (e2) {}
      return true;
    } catch (e) { return false; }
  }
  /* 自定义大纲 → 作为玩家第一句话发给正文 AI；失败就明确提示，不假装成功。 */
  function sendCustomOutline(outline) {
    var txt = String(outline || '').trim();
    if (!txt) return false;
    var msg = '【自定义开局 · 玩家大纲】\n' + txt +
      '\n\n请按这份大纲写出开场正文。角色名单已经预置（只有姓名 / 所在地 / 在场状态=false），正文第一次写到谁，再补全她的动态状态。';
    try {
      var doc = getDoc();
      var ta = doc.querySelector('#send_textarea');
      var btn = doc.querySelector('#send_but');
      if (ta && btn) {
        ta.value = msg;
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        btn.click();
        setTimeout(function () { if (ta.value === msg) ta.value = ''; }, 80);
        return true;
      }
    } catch (e) {}
    try {
      var f = window.triggerSlash || (window.top && window.top.triggerSlash);
      if (typeof f === 'function') { f('/send ' + msg); f('/trigger'); return true; }
    } catch (e2) {}
    toast('⚠ 大纲已写入变量，但没能自动发送：请手动把大纲发出去');
    return false;
  }


  /* ══════════════ 酒馆上下文读取 ══════════════ */
  function chatArr() {
    var ctx = getStContext();
    try { if (ctx && Array.isArray(ctx.chat)) return ctx.chat; } catch (e) {}
    return null;
  }
  function chatLen() { var c = chatArr(); return c ? c.length : 0; }
  function currentSwipeIdx() {
    var c = chatArr();
    try {
      var m0 = c && c[0];
      if (m0) {
        var _sid = Number(m0.swipe_id);
        if (isFinite(_sid) && _sid >= 0) return _sid;
      }
    } catch (e) {}
    return 0;
  }
  /* 第 idx 条开场白的文本；读不到返回空串 */
  function greetingTextOf(idx) {
    var c = chatArr();
    try {
      var m0 = c && c[0];
      if (!m0) return '';
      if (Array.isArray(m0.swipes) && typeof m0.swipes[idx] === 'string') return m0.swipes[idx];
      if (idx === (typeof m0.swipe_id === 'number' ? m0.swipe_id : 0)) return String(m0.mes || '');
    } catch (e) {}
    return '';
  }

  /* ══════════════ 完成判据（三路，照天元录 guessDone 的兜底思路）══════════════
     ① chat flag thStartDone —— 本面板自己写的，最可信
     ② stat_data.全局.开局类型 —— 新聊天 MVU 落库后必有值
     ③ 楼层数 —— 老存档没有 flag 但已经聊起来了（>1 楼），不自动弹面板，只给悬浮章 */
  function readChatFlag() {
    try {
      if (typeof getVariables === 'function') {
        var o = getVariables({ type: 'chat' });
        if (o && o[DONE_KEY] !== undefined) return !!o[DONE_KEY];
      }
    } catch (e1) {}
    try {
      var ctx = getStContext();
      var lv = (ctx && ctx.chatMetadata && ctx.chatMetadata.variables) ? ctx.chatMetadata.variables[DONE_KEY] : undefined;
      if (lv !== undefined) return !!lv;
    } catch (e2) {}
    return undefined;
  }
  function readStatData() {
    var mvu = findMvuGlobal();
    try {
      if (mvu && typeof mvu.getMvuData === 'function') {
        var root = mvu.getMvuData({ type: 'chat' }) || mvu.getMvuData({ type: 'message', message_id: 'latest' });
        if (root && root.stat_data && typeof root.stat_data === 'object') return root.stat_data;
      }
    } catch (e1) {}
    try { if (typeof stat_data !== 'undefined' && stat_data && typeof stat_data === 'object') return stat_data; } catch (e2) {}
    return null;
  }
  function guessDone() {
    var f = readChatFlag();
    if (f !== undefined) return !!f;
    /* ★ v10.6：不再用 stat_data.全局.开局类型 当判据 —— schema 初始变量自带默认值，
       MVU 一挂载就为真，面板会弹出 1.5 秒后被自己拆掉（闪一下就没）。 */
    try { if (state.markSeen) return false; } catch (e2) {}
    try { var sm = scanStartMes(getDoc()); if (sm.marked) return false; } catch (e3) {}
    /* 老档：已经聊起来又没【开局】标签 → 认为开过局，不打扰 */
    try { return chatLen() > 1; } catch (e4) { return false; }
  }

  /* ══════════════ 补丁加工（纯函数，04-校验按括号配平抽出来单测）══════════════
     输入：目标开场白自带的 JSONPatch ops + 本次设置
     输出：加工后的 ops（先种子后设置；设置永远压在种子之上） */
  function thStartBuildPatch(ops, opt) {
    var arr = JSON.parse(JSON.stringify(ops || []));
    var mode = normMode(opt && opt.mode);
    var season = normSeason(opt && opt.season);
    var st = normStartType(opt && opt.startType);
    var pi = (opt && opt.player) || {};

    /* ★ 2026-11-21：纯爱模式彻底下架 —— 原来这里有一段「清空苦主列表」的分支，
       整块删除。现在无论选什么都按牛头开局。 */

    /* ② 季节 → 开局月日。滤掉种子里写死的月份/日期（第几天保留），按季重写。
       月份与季节必须自洽（3-5春 / 6-8夏 / 9-11秋 / 12-2冬），否则下一轮
       「季节由月份推导」的推演会把玩家选的季节盖回去。 */
    (function () {
      var sd = SEASON_START_DATE[season] || SEASON_START_DATE['夏'];
      arr = arr.filter(function (op) {
        var p = String(op.path || '');
        return p !== '/时间/月份' && p !== '/时间/日期';
      });
      arr.push({ op: 'replace', path: '/时间/月份', value: sd.月份 });
      arr.push({ op: 'replace', path: '/时间/日期', value: sd.日期 });
    })();

    /* ③ 梦幻开局：种子里所有带「好感度」的建档一律 100。
       只动好感度，其余字段原样；本来就不带好感度的（神社两位非人）不硬塞。 */
    if (st === '梦幻开局') {
      arr.forEach(function (op) {
        if (/^\/主要角色列表\//.test(String(op.path || '')) &&
            op.value && typeof op.value === 'object' &&
            Object.prototype.hasOwnProperty.call(op.value, '好感度')) {
          op.value['好感度'] = 100;
        }
      });
    }

    /* ★ 2026-11-25（作者：乡村篇所在地一直是开场白）：
       开场白自带的 <JSONPatch> 里明写 地点=开场白；confirmStart 提取的就是这份，
       所以之前怎么补写都会被它盖回「开场白」。这里把种子/开场白里所有地点 op 删掉，
       按所选篇章写死落点（跟 10-core 的 arcHomePlace / 三份 INIT_PATCH 同一套值）。 */
    var PLACE_OF = { '夏越村': '春日大平家·前院', '公寓': '301室-客厅', '神社': '神社客房' };
    var ak = String((opt && opt.arc) || '夏越村');
    var placeVal = PLACE_OF[ak] || PLACE_OF['夏越村'];
    arr = arr.filter(function (op) { return String(op.path || '') !== '/主角信息/地点'; });
    arr.push({ op: 'replace', path: '/主角信息/地点', value: placeVal });

    /* ④ 设置字段（压在种子之上；这些字段 schema 里已声明，不写会被 MVU 当野字段整理掉） */
    arr.push({ op: 'insert', path: '/全局/游戏模式', value: mode });
    arr.push({ op: 'insert', path: '/全局/季节', value: season });
    arr.push({ op: 'insert', path: '/全局/开局类型', value: st });

    /* ⑤ 玩家信息四字段。空串也写 —— 留空是玩家的明确选择（不定义），
       不写的话 schema 归一后读回来还是空，两种情况等价，但写了才能从变量里看出「走过了开局」。 */
    PLAYER_KEYS.forEach(function (k) {
      var v = String(pi[k] == null ? '' : pi[k]).trim();
      arr.push({ op: 'insert', path: '/主角信息/' + k, value: v });
    });

    /* 2026-12-06：补天气 / 当前篇章 / 插图版本（季节与开局类型上面已有） */
    arr = arr.filter(function (op) {
      var p = String(op.path || '');
      return p !== '/全局/当前篇章';
    });
    var _arcName2 = (String((opt && opt.arc) || '夏越村') === '公寓') ? '公寓' : (String((opt && opt.arc) || '') === '神社' ? '神社' : '夏越村');
    arr.push({ op: 'insert', path: '/全局/当前篇章', value: _arcName2 });
    if (!arr.some(function (op) { return String(op.path || '') === '/全局/天气'; })) {
      arr.push({ op: 'insert', path: '/全局/天气', value: '晴朗' });
    }
    var visitors={"公寓":{"黑川纱纪":{"姓名":"黑川纱纪","心里话":"刚才打招呼是不是太冷淡了，下次遇见他再认真解释一句吧。","剧情线":"初始日常","好感度":20,"小穴":"干净粉嫩的少女花唇紧致闭合，敏感易湿。","奶子":"水手领下饱满挺翘的雪白酥胸，软弹紧实，乳尖浅粉娇嫩。","足部":"白净秀气的纤巧裸足，足弓柔和，害羞时脚趾会轻轻绷紧。","大腿":"百褶短裙下匀称白嫩的美腿，肉感紧致滑腻。","穿着":"白色水手领上衣配深色百褶短裙，肩背挂着手工小布偶的红背包","服装":"便服","服装状态":"不漏","角色状态":"正常","警惕值":0,"恶堕值":0,"被偷拍照片":0,"地点":"公寓楼下","在场状态":false,"正在做":"赶路","具体正在做":"抱着挂有小布偶的红背包停在一楼信箱前查看信件"},"朝仓日和":{"姓名":"朝仓日和","心里话":"301室搬来了新邻居呢，改天整理好书店的新点心再去拜访吧。","剧情线":"初始日常","好感度":20,"小穴":"温婉娇嫩的浅粉花唇干净细致，敏感羞怯。","奶子":"白衬衫下圆润柔和的雪乳曲线温软饱满，透着少女清香。","足部":"纤细白净的秀雅玉足，踝骨小巧圆润。","大腿":"裙摆下白皙柔腻的匀称双腿，并拢站立时线条乖巧。","穿着":"藏蓝色贝雷帽，宽袖白衬衫系水蓝领带，下身深色半身裙","服装":"便服","服装状态":"不漏","角色状态":"正常","警惕值":0,"恶堕值":0,"被偷拍照片":0,"地点":"公寓3楼走廊","在场状态":false,"正在做":"做家务","具体正在做":"怀里抱着麻绳捆好的几本旧书，在走廊边核对夹着的书签"}},"神社":{"月读铃":{"姓名":"月读铃","心里话":"姐姐又把小铺摊子丢给我看管，账簿还得我来核对。","剧情线":"初始日常","好感度":20,"小穴":"紧致粉润的少女花瓣娇嫩敏感，稍受撩拨便湿热轻颤。","奶子":"巫女白衣下挺翘浑圆的雪乳弹性十足，乳尖粉嫩俏立。","足部":"白足袋下足弓优美纤巧，粉趾圆润秀气。","大腿":"绯袴下紧实滑腻的白皙大腿，线条年轻匀称。","穿着":"袖口束得利落的巫女白衣，腰结端正的绯袴","服装":"便服","服装状态":"不漏","角色状态":"正常","警惕值":0,"恶堕值":0,"被偷拍照片":0,"地点":"神社小铺外","在场状态":false,"正在做":"上工","具体正在做":"站在小铺檐下清点货架上的御守，低头在账簿上记数"},"花守千夏":{"姓名":"花守千夏","心里话":"今天山风真舒服呀，等会儿有人路过花树下就逗他一下。","剧情线":"初始日常","好感度":20,"小穴":"带着淡淡花香的柔嫩花唇白净粉润，娇小敏感。","奶子":"桃红和服下柔软饱满的雪白酥胸，肌肤透粉细腻。","足部":"花影下白净透粉的秀巧裸足，脚踝纤细灵动。","大腿":"和服裙摆间若隐若现的白嫩双腿，匀称柔滑。","穿着":"金色蝶饰花冠，桃红花纹晕染至暖橙宽袖的和服","服装":"便服","服装状态":"不漏","角色状态":"正常","警惕值":0,"恶堕值":0,"被偷拍照片":0,"地点":"樱花巨树下","在场状态":false,"正在做":"娱乐","具体正在做":"坐在老樱树的花荫结界边轻晃双脚，拢着落在袖口的花瓣"}}}[String(opt&&opt.arc||"")];
    if(visitors){if(st==='梦幻开局'){Object.keys(visitors).forEach(function(nk){if(visitors[nk]&&typeof visitors[nk]==='object')visitors[nk]['好感度']=100;});}arr.push({op:"insert",path:"/NPC列表",value:visitors});}
    if (_arcName2 === '公寓') {
      if (!arr.some(function (op) { return String(op.path || '') === '/主要角色列表/朝仓茜野'; })) {
        var _akaneMain19 = {"姓名":"朝仓茜野","心里话":"刚搬进 301 的那个男生好像挺有意思的，明天倒是可以顺路看看。","剧情线":"初始日常","好感度":20,"小穴":"冷白柔嫩、紧致敏感，带着淡淡香水味。","奶子":"75D 罩杯挺拔紧实、弹性极佳，微敞衬衫下若隐若现。","足部":"包裹在细腻黑丝里的足型修长精致，脚踝纤细勾人。","大腿":"修长笔直、丰润紧致，裹着微透连裤黑丝，透出冷白肤色格外勾人。","警惕值":0,"恶堕值":0,"被偷拍照片":0,"地点":"405室-客厅","在场状态":false,"正在做":"娱乐","具体正在做":"在405室客厅沙发上单手托腮刷手机，脚尖轻晃着听音乐","穿着":"领口改低、最上两颗扣子不扣的微敞白衬衫，配剪短一截的黑色百褶短裙与微透连裤黑丝","服装":"便服","服装状态":"不漏","角色状态":"正常"};
        if (st === '梦幻开局') _akaneMain19['好感度'] = 100;
        arr.push({ op: 'insert', path: '/主要角色列表/朝仓茜野', value: _akaneMain19 });
      }
      var _aptPeers19 = [{"姓名":"神谷健太","心里话":"今天上线折腾到现在，洗完澡早点睡吧，家里的事奈绪都会安排好。","地点":"203室-客厅","心理阶段":"阶段一-无敌意","在场状态":false,"正在做":"娱乐","具体正在做":"刚加完班回到203室，瘫在客厅沙发上刷手机等电视广告"},{"姓名":"早川慎二","心里话":"明天一早要见客户，把衬衫熨好就陪千鹤早点休息。","地点":"303室-客厅","心理阶段":"阶段一-无敌意","在场状态":false,"正在做":"做家务","具体正在做":"在303室客厅茶几旁整理明天的商社报价单和领带"},{"姓名":"冈坂日川","心里话":"千晴今天又煮了一大锅热汤，娶到这么贤惠的妻子真是我最大的福气。","地点":"305室-客厅","心理阶段":"阶段一-无敌意","在场状态":false,"正在做":"娱乐","具体正在做":"在305室客厅餐桌前喝着热茶看晚间新闻，等千晴回屋"},{"姓名":"冈坂太郎","心里话":"明天要把新画的霸王龙拿给妈妈和隔壁的大哥哥看。","地点":"305室-次卧1","心理阶段":"阶段一-无敌意","在场状态":false,"正在做":"睡觉","具体正在做":"在305室次卧小床上抱着恐龙玩偶迷迷糊糊打哈欠准备入睡"},{"姓名":"白石恭介","心里话":"今天谈下两单新香原料，顺便问问紫苑新画到哪一步了。","地点":"407室-客厅","心理阶段":"阶段一-无敌意","在场状态":false,"正在做":"娱乐","具体正在做":"在407室客厅茶几边翻看香料报价单，顺手品尝桌上刚泡的红茶"},{"姓名":"中村拓真","心里话":"茜野今天怎么还没回消息……该不会生气了吧，明天放学再给她带她喜欢的甜点好了。","地点":"公寓楼下","心理阶段":"阶段一-无敌意","在场状态":false,"正在做":"赶路","具体正在做":"刚送完笔记从幸福公寓楼下走出来，低头一遍遍刷手机等茜野回复"}];
      _aptPeers19.forEach(function (_p) {
        if (!arr.some(function (op) { return String(op.path || '') === '/苦主列表/' + _p.姓名; })) {
          arr.push({ op: 'insert', path: '/苦主列表/' + _p.姓名, value: JSON.parse(JSON.stringify(_p)) });
        }
      });
    }
    if (!arr.some(function (op) { return String(op.path || '') === '/全局/插图版本'; })) {
      arr.push({ op: 'insert', path: '/全局/插图版本', value: '自动' });
    }

    return arr;
  }

  /* JSONPatch ops → stat_data 树（照同层版 applyInitPatch 的合成法，~0 ~1 转义照 RFC 6901） */
  function opsToStatData(ops) {
    function unesc(s) { return String(s).replace(/~1/g, '/').replace(/~0/g, '~'); }
    var st = {};
    for (var i = 0; i < ops.length; i++) {
      var op = ops[i] || {};
      var path = String(op.path || '').split('/');
      if (path.length < 2) continue;
      var cur = st;
      for (var d = 1; d < path.length - 1; d++) {
        var k = unesc(path[d]);
        if (!cur[k] || typeof cur[k] !== 'object') cur[k] = {};
        cur = cur[k];
      }
      var last = unesc(path[path.length - 1]);
      if (op.op === 'remove') delete cur[last];
      else cur[last] = op.value;
    }
    return st;
  }
  /* 从开场白文本里提取 <JSONPatch> ops；没有返回 [] */
  function extractJsonPatch(text) {
    var m = /<JSONPatch>([\s\S]*?)<\/JSONPatch>/.exec(String(text || ''));
    if (!m) return [];
    try {
      var arr = JSON.parse(m[1].replace(/```(?:json)?/gi, '').replace(/```/g, '').trim());
      return Array.isArray(arr) ? arr : [];
    } catch (e) { warn('开场白 JSONPatch 解析失败', e); return []; }
  }

  /* ══════════════ 写库（照 08-变量自愈中心五通道的 MVU 部分）══════════════ */
  async function writeStatData(statObj) {
    var errs = [];
    var mvu = findMvuGlobal();
    if (mvu && typeof mvu.getMvuData === 'function' && typeof mvu.replaceMvuData === 'function') {
      var targets = [{ type: 'chat' }, { type: 'message', message_id: 'latest' }];
      for (var i = 0; i < targets.length; i++) {
        try {
          var root = mvu.getMvuData(targets[i]);
          if (!root || typeof root !== 'object') root = { stat_data: {} };
          var base = root.stat_data || root.sata_data;
          if (!base || typeof base !== 'object') { base = {}; root.stat_data = base; }
          deepMergeInto(base, statObj);
          var pr = mvu.replaceMvuData(root, targets[i]);
          if (pr && typeof pr.catch === 'function') {
            await pr.catch(function (eW) { errs.push('MVU: ' + String((eW && eW.message) || eW)); });
          }
        } catch (eMvu) { errs.push('MVU: ' + String((eMvu && eMvu.message) || eMvu)); }
      }
    } else {
      errs.push('MVU 未就绪（getMvuData/replaceMvuData 不可用）');
    }
    try {
      if (typeof insertOrAssignVariables === 'function') {
        var p2 = insertOrAssignVariables({ stat_data: statObj }, { type: 'chat' });
        if (p2 && typeof p2.catch === 'function') await p2.catch(function (eI) { errs.push('chat变量: ' + String((eI && eI.message) || eI)); });
      }
    } catch (eIns) { errs.push('chat变量: ' + String((eIns && eIns.message) || eIns)); }
    try { if (typeof stat_data !== 'undefined' && stat_data && typeof stat_data === 'object') deepMergeInto(stat_data, statObj); } catch (eSd) {}
    return errs;
  }

  /* 写完后的补写拍：只补「设置字段包」，不重发整份种子。
     MVU 异步 parseMessage 开场白时可能用不带设置的旧快照整份 replaceMvuData，
     把刚写的设置冲掉 —— 900ms / 2400ms 各补一拍，冲掉就捡回来。 */
  function reassertPack(d, place) {
    var pack = {
      全局: { 游戏模式: normMode(d.mode), 季节: normSeason(d.season), 开局类型: normStartType(d.startType) },
      主角信息: {}
    };
    PLAYER_KEYS.forEach(function (k) { pack.主角信息[k] = String(d.player[k] == null ? '' : d.player[k]).trim(); });
    /* ★ 2026-11-25（作者：乡村篇所在地还是开场白）：
       种子里 /主角信息/地点 有值，但 MVU 异步 parseMessage 会把开场白的旧快照整份
       replaceMvuData 回来，把地点冲成 schema 默认的「开场白」。补写拍必须连地点一起补。 */
    if (place) pack.主角信息.地点 = String(place);
    /* ★ 2026-11-21：纯爱下架 —— 原来这里会在纯爱时清空苦主列表，已删。 */
    return pack;
  }
  function scheduleReassert(d, place) {
    setTimeout(function () { writeStatData(reassertPack(d, place)); }, 900);
    setTimeout(function () { writeStatData(reassertPack(d, place)); }, 2400);
  }

  /* ══════════════ 拨开场白 swipe（数据层直改，照同层版 jumpToGreeting 数据层B）══════════════ */
  function swipeGreetingTo(idx) {
    var ctx = getStContext();
    try {
      var m0 = ctx && ctx.chat && ctx.chat[0];
      if (!m0) return false;
      if (!Array.isArray(m0.swipes) || m0.swipes.length <= idx) return false;
      if ((typeof m0.swipe_id === 'number' ? m0.swipe_id : 0) === idx) return true;   /* 已在目标 */
      m0.swipe_id = idx;
      m0.mes = m0.swipes[idx];
      try { if (typeof ctx.saveChatDebounced === 'function') ctx.saveChatDebounced(); else if (typeof ctx.saveChat === 'function') ctx.saveChat(); } catch (eS) {}
      try { if (typeof ctx.updateMessageBlock === 'function') ctx.updateMessageBlock(0, m0); } catch (eU) {}
      try {
        var et = ctx.eventTypes || ctx.event_types || {};
        if (ctx.eventSource && et.MESSAGE_UPDATED) ctx.eventSource.emit(et.MESSAGE_UPDATED, 0);
      } catch (eE) {}
      return true;
    } catch (e) { warn('拨 swipe 失败', e); return false; }
  }

  /* ══════════════ 确认开局 ══════════════ */
  async function confirmStart() {
    if (state.busy) return;
    var d = JSON.parse(JSON.stringify(draft));
    state.busy = true;
    paintBusy(true);
    try {
      var arc = arcOf(d.arc);

      var isCustom = normOpeningMode(d.openingMode) === 'custom';
      if (isCustom && !String(d.customOutline || '').trim()) {
        toast('✍ 先填写自定义开局大纲'); state.busy = false; paintBusy(false); return;
      }

      /* ① 预设：拨到目标篇章的开场白；自定义：留在开场白 0，不跳 */
      var swiped = isCustom ? false : swipeGreetingTo(arc.idx);

      /* ② 预设从目标开场白取种子；自定义只读补丁，不切 swipe */
      var text = greetingTextOf(arc.idx);
      var ops = extractJsonPatch(text);
      if (!ops.length) {
        /* ★ 2026-11-25：开场白缺 <JSONPatch>（公寓那篇就是这样）→ 用 10-core 的篇章种子兜底 */
        try {
          var fnSeed = (window.__TH_ARC_SEED_OPS__ || (window.top && window.top.__TH_ARC_SEED_OPS__));
          if (typeof fnSeed === 'function') {
            var arr = fnSeed(arc.key);
            /* ★ 10-core 的 __TH_ARC_SEED_OPS__ 返回的是 JSON 字符串（arcInitPatch 里
               return JSON.stringify(arr)），不是数组。不 parse 的话公寓篇开局直接抛
               「没有种子」—— 公寓那篇正文恰好没带 <JSONPatch>。 */
            if (typeof arr === 'string') { try { arr = JSON.parse(arr); } catch (eJP) { arr = []; } }
            if (Array.isArray(arr) && arr.length) ops = arr;
          }
        } catch (eSeed2) {}
      }
      if (!ops.length && !isCustom) throw new Error('目标篇章的开场白里没有 <JSONPatch> 种子，不能开局');

      /* ③ 加工 + 合成 + 落库 */
      var patched = thStartBuildPatch(ops, d);
      if (isCustom) {
        /* 自定义：角色只留姓名/默认地点/在场=false，其余动态字段不写 */
        patched = thCustomPatch(patched, ops, d);
      }
      var statObj = opsToStatData(patched);
      var errs = await writeStatData(statObj);
      /* 2026-12-07：开局立刻落到所选落点 —— 以前只写变量不切壳，乡村篇会停在开场白黑屏 */
      try {
        var _land = '';
        try { _land = String((statObj['主角信息'] || {})['地点'] || ''); } catch (eL0) {}
        var _sw = null;
        try { _sw = (window.top && window.top.__thSwitchScene) || window.__thSwitchScene; } catch (eS0) {}
        if (!_sw) { try { var _si = window.top && window.top.setupInteractions; if (_si && typeof _si.switchSceneLocation === 'function') _sw = _si.switchSceneLocation; } catch (eS1) {} }
        if (_land && typeof _sw === 'function') _sw(_land, { free: true });
      } catch (eLand) {}

      /* ④ 完成标记（chat 级；写失败不拦 —— 变量兜底判据还在） */
      try {
        if (typeof insertOrAssignVariables === 'function') {
          var pf = {}; pf[DONE_KEY] = true;
          var pflag = insertOrAssignVariables(pf, { type: 'chat' });
          if (pflag && typeof pflag.catch === 'function') pflag.catch(function () {});
        }
      } catch (eF) {}

      state.done = true;
      state.markSeen = false;        /* ★ 清 latch，否则下一拍 tick 又把面板弹回来 */
      state.open = false;
      state.step = 1;
      state.scrolled = false;
      /* 从刚合成的 statObj 里取所在地，喂给补写拍（见 reassertPack 注释） */
      var place0 = '';
      try { place0 = String((statObj['主角信息'] || {})['地点'] || ''); } catch (ePl) {}
      scheduleReassert(d, place0);

      /* ⑤ 界面：面板收起（不留悬浮球） */
      unmountPanel();
      unmountChip();
      if (!isCustom) { try { var _mf = window.__thMapOpen || (window.top && window.top.__thMapOpen); if (typeof _mf === 'function') setTimeout(_mf, 900); } catch (eMap0) {} }

      var gm = normMode(d.mode);
      var se = normSeason(d.season);
      var st = normStartType(d.startType);
      toast('已开局 · ' + arc.key + '篇 · ' + gm + '模式 · ' + SEASON_META[se].icon + se + ' · ' + st +
        (swiped ? '' : '（本就在这条线）') + (errs.length ? ' ⚠ 变量通道有报错（见控制台）' : ''));
      if (isCustom) {
        setTimeout(function () { try { thCustomSanitize(); } catch (eS1) {} }, 500);
        setTimeout(function () { try { thCustomSanitize(); } catch (eS2) {} }, 1200);
        setTimeout(function () { try { sendCustomOutline(d.customOutline); } catch (eSend) {} }, 1600);
      }
      if (errs.length) warn('写入通道报错：', errs.join('；'));
      else log('开局完成：', arc.key, gm, se, st);
    } catch (e) {
      toast('❌ 开局失败：' + String((e && e.message) || e));
      warn('开局失败', e);
    } finally {
      state.busy = false;
      paintBusy(false);
    }
  }
  function resetForm() {
    draft = defaultDraft();
    if (state.open) { refreshPanel(); }
    toast('已重置为默认设置');
  }

  /* ★★ v1.27：文字版 → 游戏版。
     作者要求开局能选「玩游戏还是文字版」，但文字版玩家看不到游戏版那张标题屏，
     所以入口放在开局面板最顶上，两边是同一件事的两个入口。
     走 00-switcher 暴露的 __SPR_SWITCH_MODE__('game')：它会写卡数据 + 自动刷新网页。
     切换器挂不上的话绝不假装成功 —— 明说让人用悬浮球或刷新。 */
  function toGameMode() {
    var f = null;
    try { if (window.__SPR_SWITCH_MODE__) f = window.__SPR_SWITCH_MODE__; } catch (e1) {}
    if (!f) { try { if (window.top && window.top.__SPR_SWITCH_MODE__) f = window.top.__SPR_SWITCH_MODE__; } catch (e2) {} }
    if (!f) { try { if (window.parent && window.parent.__SPR_SWITCH_MODE__) f = window.parent.__SPR_SWITCH_MODE__; } catch (e3) {} }
    if (!f) {
      toast('⚠ 切换器没准备好，请点右下角悬浮球切换，或刷新网页再试');
      return;
    }
    var doc = getDoc();
    var btn = doc.querySelector('#' + HOST_ID + ' [data-thso-act="toGame"]');
    if (btn) { btn.disabled = true; btn.classList.add('is-busy'); }
    toast('正在切换到游戏版…（会写卡数据并自动刷新）');
    Promise.resolve(f('game')).then(function (r) {
      if (r && (r.fatal || r.skipped)) {
        if (btn) { btn.disabled = false; btn.classList.remove('is-busy'); }
        if (r.fatal) toast('✗ 切换没成功，还停在文字版。' + ((r.errs && r.errs[0]) ? ('原因：' + r.errs[0]) : ''));
        else toast('已经是游戏版了，刷新一下网页就好');
      }
      /* 成功时切换器 900ms 后自己 reload，这里不做事 */
    }, function (err) {
      if (btn) { btn.disabled = false; btn.classList.remove('is-busy'); }
      toast('✗ 切换出错：' + String(err && err.message ? err.message : err));
    });
  }
  function paintBusy(busy) {
    var doc = getDoc();
    var btn = doc.querySelector('#' + HOST_ID + ' [data-thso-act="confirm"]');
    if (btn) {
      btn.disabled = !!busy;
      btn.textContent = busy ? '写入中…' : '✓ 确认开局';
      btn.classList.toggle('is-busy', !!busy);
    }
  }

  /* ══════════════ 轻提示 ══════════════ */
  function toast(msg, ms) {
    try {
      var doc = getDoc();
      ensureStyle();
      var el = doc.getElementById('th-start-toast');
      if (!el) {
        el = doc.createElement('div');
        el.id = 'th-start-toast';
        (doc.body || doc.documentElement).appendChild(el);
      }
      el.textContent = String(msg == null ? '' : msg);
      el.classList.add('th-start-toast-show');
      if (el.__thHide) clearTimeout(el.__thHide);
      el.__thHide = setTimeout(function () { try { el.classList.remove('th-start-toast-show'); } catch (eH) {} }, Math.max(1500, ms || 3200));
    } catch (e) { log(msg); }
  }

  /* ══════════════ 样式 ══════════════ */
  /* ★ 美化口径（Administrator 2026-11-12 指定）：樱花主题。
     暗樱夜底（比纯黑暖、比蓝黑粉）+ 樱粉线 + 花瓣渐变 + 五瓣樱花 SVG。
     色板：
       暗樱底 rgba(58,32,44,.92)→rgba(30,18,26,.95)（165deg 夜樱渐变）
       樱粉线 rgba(248,187,208,.22~.6) / 主樱粉 #f48fb1 / 深樱 #ec6a9c
       粉白字 #fbe4ec #f5c6d8 / 瓣白 #ffd9e4 / 花蕊 #ffd9a8
     全套覆盖 input / button 的酒馆默认样式 —— 主文档里酒馆的 CSS 会渗进来。 */
  function ensureStyle() {
    var doc = getDoc();
    /* ★ v1.28：判据从「有没有这个 id」改成「有没有这个**版本**的 id」。
       原来只要存在 #th-start-style 就直接 return —— 热更之后老页面里
       那坨旧 CSS 还在，于是「改了样式玩家看不到」。
       现在 id 带版本号：版本一变，旧的那个元素找不到，就会重新注入。 */
    if (doc.getElementById(STYLE_ID + '-' + STYLE_VER)) return;
    /* 顺手把旧版本的清掉，免得两份 CSS 同时存在互相打架 */
    try {
      var olds = doc.querySelectorAll('style[id^="' + STYLE_ID + '-"]');
      for (var oi = 0; oi < olds.length; oi++) {
        if (olds[oi].id !== STYLE_ID + '-' + STYLE_VER) {
          try { olds[oi].parentNode.removeChild(olds[oi]); } catch (eRm) {}
        }
      }
    } catch (eOld) {}
    var css = [
      '#' + STYLE_ID + ' { display: none; }',
      '#' + HOST_ID + ' { margin: 12px auto 6px; max-width: min(760px, 96vw); }',
      /* v1.2 日光配色：白底 + 深墨字 + 蓝灰主色（原夜樱深紫粉在白底上浅粉字看不清） */
      '.thso-card { background: linear-gradient(170deg, #221d15, #1a1610) !important; border: 1px solid rgba(200,164,92,.28) !important; border-radius: 12px !important; padding: 14px 16px 13px !important; color: #f0e6d2 !important; font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif !important; font-size: 13px !important; line-height: 1.6 !important; box-shadow: 0 10px 30px rgba(0,0,0,.45) !important; box-sizing: border-box !important; text-align: left !important; }',
      '.thso-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 2px 2px 8px !important; margin-bottom: 8px !important; border-bottom: 1px solid rgba(200,164,92,.22) !important; background: transparent !important; }',
      '.thso-sakura { flex: 0 0 auto !important; display: block !important; }',
      '.thso-title { font-size: 15px !important; font-weight: 800 !important; color: #f0e6d2 !important; letter-spacing: 1px !important; line-height: 1.2 !important; }',
      '.thso-sub { font-size: 10.5px !important; color: #b3a68c !important; letter-spacing: .4px; margin-left: auto !important; }',
      /* ★ v1.27：文字版面板顶上的「想玩 Galgame 版点我」。
         文字版没有壳、没有标题屏，这条是文字版玩家唯一能看到的「换模式」入口，
         所以做成整行醒目按钮，不做成角落里的小链接。
         ──────────────────────────────────────────────────────────────────
         ★ v1.28 重做。作者反馈原话：「文字版的这个页太tm丑了，甚至没有美化，排版也丑。」
         抓到的两个真问题：
         ① 排版：`.thso-playbtn-txt` 上写了 white-space:nowrap，
            副标题又 margin-left:auto 顶到最右 —— 三块挤在一条线上，
            窄容器里就变成「想玩 Galgame 版点我全屏画面·立绘与对话框·点哪走哪」一坨。
            现在改成**两行**（主标题 / 副标题各占一行），nowrap 全部删掉。
         ② 配色：原来是金色 #c8a96b + 米黄底 #fffdf7。可这块面板从 v1.2 起
            就是「日光配色」——白底 #ffffff、深墨字 #23272c、主色蓝灰 #3d6f9e
            （见 ensureStyle 顶上那段注释）。金色在这套里是外来的，看着就脏。
            现在全套改用面板自己的蓝灰系：淡蓝底 + 白图标盒 + 白胶囊箭头。
         ⚠ 三块结构（图标 / 两行文字 / 右侧胶囊）必须都能收缩：
           主标题要能换行，所以 body 那块给 min-width:0，否则 flex 子项
           不会缩，长文案照样顶出去。 */
      '.thso-playtip { margin: 0 0 12px !important; }',
      '.thso-playbtn { display: flex !important; align-items: center !important; gap: 10px !important; width: 100% !important; box-sizing: border-box !important; padding: 9px 12px !important; border-radius: 10px !important; border: 1px solid rgba(200,164,92,.38) !important; background: linear-gradient(135deg, #26211a, #1e1a13) !important; cursor: pointer !important; text-align: left !important; font-family: inherit !important; transition: border-color .15s, background .15s, box-shadow .15s, transform .15s !important; }',
      '.thso-playbtn:hover { border-color: #c8a45c !important; background: #2b251c !important; box-shadow: 0 4px 14px rgba(200,164,92,.18) !important; }',
      '.thso-playbtn:active { transform: scale(.99) !important; }',
      '.thso-playbtn.is-busy { opacity: .55 !important; pointer-events: none !important; }',
      /* 图标装进白色小盒子里 —— 光一个 emoji 漂在彩色底上会显得脏 */
      '.thso-playbtn-ico { flex: 0 0 auto !important; width: 32px !important; height: 32px !important; border-radius: 9px !important; display: flex !important; align-items: center !important; justify-content: center !important; background: #2b251c !important; border: 1px solid rgba(200,164,92,.30) !important; font-size: 16px !important; line-height: 1 !important; box-shadow: 0 1px 3px rgba(61,111,158,.08) !important; }',
      /* 两行文字块：min-width:0 是关键，否则 flex 子项不肯缩、长文案顶出去 */
      '.thso-playbtn-body { flex: 1 1 auto !important; min-width: 0 !important; display: flex !important; flex-direction: column !important; gap: 2px !important; }',
      '.thso-playbtn-txt { font-size: 12.5px !important; font-weight: 800 !important; color: #e8cd96 !important; letter-spacing: .3px !important; line-height: 1.35 !important; }',
      '.thso-playbtn-sub { font-size: 10.5px !important; color: #b3a68c !important; line-height: 1.4 !important; }',
      /* 右侧胶囊：给「这是可点的」一个明确的视觉出口，不靠 hover 才看得出来 */
      '.thso-playbtn-go { flex: 0 0 auto !important; font-size: 10.5px !important; font-weight: 800 !important; color: #d9b168 !important; padding: 5px 10px !important; border-radius: 999px !important; background: #2b251c !important; border: 1px solid rgba(200,164,92,.38) !important; white-space: nowrap !important; line-height: 1 !important; box-shadow: 0 1px 3px rgba(61,111,158,.08) !important; }',
      '.thso-playbtn:hover .thso-playbtn-go { border-color: #c8a45c !important; background: #c8a45c !important; color: #1a1610 !important; }',
      /* 手机上：胶囊藏掉（窄屏挤不下），字号各收一档，副标题保留 ——
         它是「换过去能得到什么」的唯一说明，藏了玩家就只能猜。
         ★ v1.28 修：断点从 480px 收到 560px。480 那一档在 340~480 之间
           胶囊还留着，把文字块挤到 126px 宽，于是标题断成「想玩 Galgame 版点 / 我」——
           一个「我」字独占一行，比藏掉胶囊难看多了。宁早藏。 */
      '@media (max-width: 560px) { .thso-playbtn-go { display: none !important; } .thso-playbtn-txt { font-size: 12px !important; } .thso-playbtn-sub { font-size: 10px !important; } .thso-playbtn { padding: 8px 10px !important; gap: 8px !important; } .thso-playbtn-ico { width: 28px !important; height: 28px !important; font-size: 14px !important; } }',
      /* 极窄屏（< 330px）再收一档，保证副标题也只占一行 */
      '@media (max-width: 330px) { .thso-playbtn-sub { font-size: 9.5px !important; letter-spacing: -.1px !important; } }',
      '.thso-sect { margin: 12px 0 2px !important; }',
      '.thso-sect-t { font-size: 11px !important; font-weight: 700 !important; color: #d9b168 !important; margin-bottom: 6px !important; letter-spacing: .8px !important; line-height: 1.3 !important; }',
      '.thso-cards { display: flex !important; flex-wrap: wrap !important; gap: 10px !important; }',
      /* 季节四个一行放下（原来 3+1 换行） */
      /* 季节四列：12px 间隔，卡片本身去掉 min-width/flex —— grid 里两者会把 4 列挤成贴边 */
      '.thso-cards-4 { display: grid !important; grid-template-columns: repeat(4, minmax(0, 1fr)) !important; gap: 12px !important; }',
      '.thso-cards-4 .thso-item { min-width: 0 !important; flex: none !important; width: auto !important; }',
      '@media (max-width: 620px) { .thso-cards-4 { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; } }',
      '.thso-item { flex: 1 1 158px !important; min-width: 148px !important; min-height: 46px !important; border: 1px solid #3d3527 !important; border-radius: 10px !important; padding: 8px 11px !important; cursor: pointer !important; background: #211d16 !important; transition: border-color .15s, background .15s, box-shadow .15s !important; box-sizing: border-box !important; user-select: none !important; -webkit-user-select: none !important; }',
      '.thso-item:hover { border-color: #c8a45c !important; background: #26211a !important; }',
      '.thso-item.on { border-color: #c8a45c !important; background: rgba(217,177,104,.12) !important; box-shadow: 0 0 0 2px rgba(200,164,92,.18) !important; }',
      '.thso-item-tag { font-size: 10.5px !important; color: #a89b84 !important; line-height: 1.35 !important; }',
      '.thso-item.on .thso-item-tag { color: #e8cd96 !important; }',
      '.thso-item-name { font-size: 13px !important; font-weight: 700 !important; color: #f0e6d2 !important; line-height: 1.4 !important; }',
      '.thso-item-desc { font-size: 10.5px !important; color: #a89b84 !important; line-height: 1.4 !important; margin-top: 1px !important; }',
      '.thso-grid2 { display: grid !important; grid-template-columns: 1fr 1fr !important; gap: 8px 10px !important; }',
      '.thso-field { min-width: 0 !important; }',
      '.thso-field label { display: block !important; font-size: 10.5px !important; color: #b3a68c !important; margin-bottom: 3px !important; font-weight: 700 !important; letter-spacing: .5px; }',
      '.thso-field input { width: 100% !important; box-sizing: border-box !important; background: #1a1610 !important; border: 1px solid #3d3527 !important; border-radius: 8px !important; color: #f0e6d2 !important; padding: 8px 10px !important; font-size: 12.5px !important; font-family: inherit !important; outline: none !important; line-height: 1.4 !important; }',
      '.thso-field input:focus { border-color: #c8a45c !important; box-shadow: 0 0 0 2px rgba(200,164,92,.18) !important; }',
      '.thso-field input::placeholder { color: #6f6552 !important; }',
      '.thso-ver-row { flex-direction: column !important; align-items: center !important; gap: 6px !important; }',
      '.thso-ver-seg { justify-content: center !important; }',
      '.thso-outline { width: 100% !important; box-sizing: border-box !important; min-height: 96px !important; resize: vertical !important; background: #1a1610 !important; border: 1px solid #3d3527 !important; border-radius: 8px !important; color: #f0e6d2 !important; padding: 9px 10px !important; font-size: 12.5px !important; font-family: inherit !important; line-height: 1.55 !important; outline: none !important; margin-top: 8px !important; }',
      '.thso-outline:focus { border-color: #c8a45c !important; box-shadow: 0 0 0 2px rgba(200,164,92,.18) !important; }',
      '.thso-outline[hidden] { display: none !important; }',
      '.thso-outline-tip { font-size: 10.5px !important; color: #9a8c72 !important; line-height: 1.55 !important; margin-top: 6px !important; }',
      '.thso-summary { margin: 14px 0 0 !important; border: 1px dashed rgba(200,164,92,.35) !important; border-radius: 10px !important; padding: 9px 12px !important; background: #1e1a13 !important; font-size: 12px !important; color: #d8cdb6 !important; }',
      '.thso-summary b { color: #e8cd96 !important; font-weight: 800 !important; }',
      '.thso-summary .thso-su-empty { color: #8a929b !important; }',
      '.thso-cover { text-align: center !important; padding: 72px 8px 26px !important; }',
      '.thso-cover-title { font-size: 42px !important; font-weight: 900 !important; letter-spacing: 10px !important; color: #e8cd96 !important; text-shadow: 0 2px 12px rgba(200,164,92,.35) !important; font-family: "Songti SC","STSong","Noto Serif SC",serif !important; }',
      '.thso-cover-line { width: 120px !important; height: 1px !important; margin: 12px auto !important; background: linear-gradient(90deg, transparent, rgba(200,164,92,.75), transparent) !important; }',
      '.thso-cover-sub { font-size: 12px !important; color: #b3a68c !important; line-height: 1.9 !important; letter-spacing: .5px !important; max-width: 520px !important; margin: 0 auto !important; }',
      '.thso-cover-meta { margin: 34px 0 0 !important; border: 1px solid rgba(200,164,92,.22) !important; border-radius: 10px !important; background: #1e1a13 !important; padding: 8px 12px !important; }',
      '.thso-cover-row { display: flex !important; justify-content: space-between !important; font-size: 11.5px !important; color: #a89b84 !important; padding: 3px 0 !important; }',
      '.thso-cover-row b { color: #e8cd96 !important; }',
      '.thso-cover-note { margin-top: 18px !important; border-left: 2px solid rgba(200,164,92,.45) !important; padding: 8px 12px !important; background: rgba(200,164,92,.05) !important; font-size: 11px !important; color: #a89b84 !important; line-height: 1.75 !important; border-radius: 0 8px 8px 0 !important; }',
      '.thso-cover-note-t { font-weight: 800 !important; color: #d9b168 !important; margin-bottom: 4px !important; letter-spacing: 2px !important; }',
      '.thso-actions { display: flex !important; gap: 10px !important; margin-top: 12px !important; }',
      'button.thso-btn { flex: 1 1 auto !important; font-family: inherit !important; font-size: 13.5px !important; font-weight: 800 !important; padding: 10px 18px !important; border-radius: 10px !important; cursor: pointer !important; letter-spacing: 2px !important; transition: all .15s !important; line-height: 1.4 !important; }',
      'button.thso-btn-confirm { background: linear-gradient(135deg, #d9b168, #b08c42) !important; border: 1px solid #c8a45c !important; color: #1a1610 !important; box-shadow: 0 4px 14px rgba(200,164,92,.28) !important; flex: 2 1 auto !important; }',
      'button.thso-btn-confirm:hover:not(:disabled) { filter: brightness(1.08) !important; box-shadow: 0 6px 20px rgba(200,164,92,.4) !important; }',
      'button.thso-btn:disabled { opacity: .5 !important; cursor: not-allowed !important; }',
      'button.thso-btn-ghost { background: #26211a !important; border: 1px solid rgba(200,164,92,.30) !important; color: #d9b168 !important; }',
      'button.thso-btn-ghost:hover { border-color: #c8a45c !important; color: #e8cd96 !important; }',
      '.thso-note { margin-top: 9px !important; font-size: 10.5px !important; color: #8c8069 !important; line-height: 1.5 !important; }',
      '#' + CHIP_ID + ' { position: fixed !important; right: 14px !important; bottom: 20px !important; width: 42px !important; height: 42px !important; border-radius: 50% !important; background: linear-gradient(160deg, #2b251c, #1e1a13) !important; border: 1px solid rgba(200,164,92,.38) !important; box-shadow: 0 4px 14px rgba(0,0,0,.45) !important; z-index: 9998 !important; cursor: grab !important; display: flex !important; align-items: center !important; justify-content: center !important; touch-action: none !important; user-select: none !important; -webkit-user-select: none !important; transition: transform .15s !important; }',
      '#' + CHIP_ID + ':hover { transform: scale(1.08) !important; border-color: #c8a45c !important; }',
      '#' + CHIP_ID + ' svg { display: block !important; }',
      '#th-start-toast { position: fixed !important; top: 14px !important; left: 50% !important; transform: translate(-50%, -14px) !important; z-index: 100000 !important; max-width: min(88vw, 560px) !important; box-sizing: border-box !important; padding: 10px 16px !important; border-radius: 10px !important; background: #ffffff !important; border: 1px solid #d8dde3 !important; box-shadow: 0 10px 28px rgba(40,50,60,.16) !important; color: #23272c !important; font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif !important; font-size: 12.5px !important; line-height: 1.6 !important; text-align: left !important; opacity: 0 !important; pointer-events: none !important; transition: opacity .22s ease, transform .22s ease !important; }',
      '#th-start-toast.th-start-toast-show { opacity: 1 !important; transform: translate(-50%, 0) !important; }'
    ].join('\n');
    var st = doc.createElement('style');
    st.id = STYLE_ID + '-' + STYLE_VER;
    st.textContent = css;
    (doc.head || doc.documentElement).appendChild(st);
  }

  /* ══════════════ 面板渲染 ══════════════ */
  function itemHtml(group, val, tag, name, desc, on) {
    return '<div class="thso-item' + (on ? ' on' : '') + '" data-thso-pick="' + group + '" data-thso-val="' + val + '" role="button" tabindex="0">' +
      (tag ? '<div class="thso-item-tag">' + tag + '</div>' : '') +
      '<div class="thso-item-name">' + name + '</div>' +
      (desc ? '<div class="thso-item-desc">' + desc + '</div>' : '') +
      '</div>';
  }
  function summaryHtml() {
    var a = arcOf(draft.arc);
    var se = normSeason(draft.season);
    var name = String(draft.player['玩家姓名'] || '').trim();
    /* ★ 2026-11-21：模式概念取消，汇总行不再显示「X模式」。 */
    return '当前设置：<b>' + a.key + '篇</b> · <b>' +
      SEASON_META[se].icon + ' ' + se + '</b> · <b>' + normStartType(draft.startType) + '</b> · 玩家姓名 ' +
      (name ? ('<b>' + escHtml(name) + '</b>') : '<span class="thso-su-empty">（留空）</span>') +
      '　—　确认后写入本局存档';
  }
  /* ══════════════ ★ 2026-11-25：照抄天元录开局 ——
     第 1 页 = 标题页（大字标题 + 一句介绍 + 版本/世界书 + 前言注意事项 + 开始）
     第 2 页 = 设置页（篇章 / 季节 / 玩家 / 开局类型 + 确认） */
  /* ★ 2026-11-25（作者：卡版本呢 / 世界书呢）：开局面板跑在自己的 iframe 里，
     __SPR_CARD_VER 在别人那个 window 上 ⇒ 直接读永远是空。
     这里按 top → parent → 自己的顺序读；世界书优先用核心算好的快照。 */
  function coverGet(name) {
    var ws = [];
    try { ws.push(window.top); } catch (e0) {}
    try { ws.push(window.parent); } catch (e1) {}
    ws.push(window);
    /* ★ 2026-11-25：酒馆助手把每个脚本塞进各自的 iframe ——
       卡版本 / 世界书期望号往往在**兄弟 iframe** 的 window 上，top/parent 都看不见。 */
    try {
      var docs = [document];
      try { if (window.top && window.top.document) docs.push(window.top.document); } catch (eD0) {}
      for (var di = 0; di < docs.length; di++) {
        var ifr = docs[di].querySelectorAll('iframe');
        for (var fi = 0; fi < ifr.length; fi++) {
          try { var cw = ifr[fi].contentWindow; if (cw) ws.push(cw); } catch (eF) {}
        }
      }
    } catch (eScan) {}
    for (var i = 0; i < ws.length; i++) {
      try { var v = ws[i] && ws[i][name]; if (v !== undefined && v !== null && v !== '') return v; } catch (e2) {}
    }
    return '';
  }
  function fillCoverWb() {
    try {
      var el = getDoc().getElementById('thso-cover-wb');
      if (!el) return;
      var txt = '';
      try {
        var fn = coverGet('__thStatusVer');
        if (typeof fn === 'function') {
          var st = fn();
          if (st && st.wb && st.wb !== '—') txt = String(st.wb);
        }
      } catch (e3) {}
      if (!txt) txt = String(coverGet('__TH_WB_EXPECT_VER__') || '');
      el.textContent = txt || '未读到';
    } catch (e4) {}
  }

  function panelHtml() {
    var step = (state.step === 2) ? 2 : 1;
    var h = '';
    h += '<div class="thso-card" data-thso-rev="' + REV + '">';

    if (step === 1) {
      /* ── 第 1 页：标题页（天元录式）── */
      h += '<div class="thso-cover">' +
        '<div class="thso-cover-title">夏日狂想曲</div>' +
        '<div class="thso-cover-line"></div>' +
        '<div class="thso-cover-sub">七位熟女 · 三位巫女 · 八位苦主 —— 一座走不出去的山村，一段说不出口的夏天。</div>' +
        '</div>';
      h += '<div class="thso-cover-meta">' +
        '<div class="thso-cover-row"><span>卡版本</span><b id="thso-cover-ver">' + escHtml(String(coverGet('__SPR_CARD_VER') || coverGet('__TH_WB_EXPECT_VER__') || '—')) + '</b></div>' +
        '<div class="thso-cover-row"><span>世界书</span><b id="thso-cover-wb">检测中…</b></div>' +
        '</div>';
      h += '<div class="thso-cover-note">' +
        '<div class="thso-cover-note-t">前言</div>' +
        '本卡含成人向内容，请确认已成年后再继续。<br>' +
        '开局后可在「功能」页随时调整模式、屏蔽与美化；剧情由模型推演，变量由 MVU 落库。' +
        '</div>';
      h += '<div class="thso-actions" style="margin-top:34px;">' +
        '<button type="button" class="thso-btn thso-btn-confirm" data-thso-act="next">开始</button>' +
        '</div>';
    } else {
      /* ── 第 2 页：设置页 ── */
      h += '<div class="thso-head">' + sakuraSvg(22) +
        '<span class="thso-title">夏日狂想曲 · 开局设置</span>' +
        '<span class="thso-sub">第 2 / 2 页</span></div>';

      h += '<div class="thso-playtip" data-thso-playtip="1">' +
        '<button type="button" class="thso-playbtn" data-thso-act="toGame">' +
          '<span class="thso-playbtn-ico">🎮</span>' +
          '<span class="thso-playbtn-body">' +
            '<span class="thso-playbtn-txt">想玩 Galgame 版点我</span>' +
            '<span class="thso-playbtn-sub">全屏画面 · 立绘与对话框 · 点哪走哪</span>' +
          '</span>' +
          '<span class="thso-playbtn-go">切过去 ›</span>' +
        '</button>' +
        '</div>';

      h += '<div class="thso-sect"><div class="thso-sect-t">① 起始篇章</div><div class="thso-cards">';
      ARCS.forEach(function (x) {
        h += itemHtml('arc', x.key, x.icon + ' ' + x.tag, x.key + '篇', x.desc, draft.arc === x.key);
      });
      h += '</div></div>';

      h += '<div class="thso-sect"><div class="thso-sect-t">② 季节</div><div class="thso-cards thso-cards-4">';
      ['春', '夏', '秋', '冬'].forEach(function (se) {
        var m = SEASON_META[se];
        var sd = SEASON_START_DATE[se];
        h += itemHtml('season', se, m.icon + ' ' + sd.月份 + '月' + sd.日期 + '日起', se, m.desc, draft.season === se);
      });
      h += '</div></div>';

      h += '<div class="thso-sect"><div class="thso-sect-t">③ 玩家信息</div><div class="thso-grid2">';
      PLAYER_KEYS.forEach(function (k) {
        h += '<div class="thso-field"><label>' + PLAYER_LABEL[k] + '</label>' +
          '<input type="text" data-thso-field="' + k + '" value="' + escAttr(String(draft.player[k] || '')) + '" placeholder="' + escAttr(PLAYER_PLACEHOLDER[k]) + '" autocomplete="off" /></div>';
      });
      h += '</div></div>';

            h += '<div class="thso-sect"><div class="thso-sect-t">④ 开局方式</div><div class="thso-cards">';
      h += itemHtml('openingMode', 'preset', '📖 预设开局', '预设开局', '跳转到所选篇章的开场白，从原剧情开始', draft.openingMode === 'preset');
      h += itemHtml('openingMode', 'custom', '✍ 自定义开局', '自定义开局', '停在开场白 0，按你写的大纲让正文 AI 生成开场', draft.openingMode === 'custom');
      h += '</div>';
      h += '<textarea class="thso-outline" data-thso-outline="1" placeholder="写下你想要的开场大纲：时间、地点、谁在场、发生什么、你想怎么切入……"' + (draft.openingMode === 'custom' ? '' : ' hidden') + '>' + escAttr(String(draft.customOutline || '')) + '</textarea>';
      h += '<div class="thso-outline-tip"' + (draft.openingMode === 'custom' ? '' : ' hidden') + '>自定义不会跳开场白：脚本只把角色放回各自家里（在场=false），正文 AI 按这份大纲生文；写到谁再补谁的动态状态。</div>';
      h += '</div>';

h += '<div class="thso-sect"><div class="thso-sect-t">⑤ 开局类型</div><div class="thso-cards">';
      h += itemHtml('startType', '正常开局', '🌤 原始好感起步', '正常开局', '开场白种子里的好感原样生效（全员 20）', draft.startType === '正常开局');
      h += itemHtml('startType', '梦幻开局', '🌙 所有女角色好感 100', '梦幻开局', '种子里的每位女角色好感直接拉满', draft.startType === '梦幻开局');
      h += '</div></div>';

      h += '<div class="thso-summary" data-thso-summary="1">' + summaryHtml() + '</div>';
      h += '<div class="thso-actions">' +
        '<button type="button" class="thso-btn thso-btn-ghost" data-thso-act="prev">‹ 上一步</button>' +
        '<button type="button" class="thso-btn thso-btn-confirm" data-thso-act="confirm">✓ 确认开局</button>' +
        '</div>';
    }

    h += '</div>';
    return h;
  }
  function escHtml(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function escAttr(s) { return escHtml(s); }

  /* 选中态与汇总条局部更新 —— 不整块重画，输入框内容绝不被打断 */
  function refreshPanel() {
    var doc = getDoc();
    var host = doc.getElementById(HOST_ID);
    if (!host) return;
    host.querySelectorAll('[data-thso-pick]').forEach(function (el) {
      var g = el.getAttribute('data-thso-pick');
      var v = el.getAttribute('data-thso-val');
      var cur = (g === 'arc') ? draft.arc : (g === 'mode') ? draft.mode : (g === 'season') ? draft.season : (g === 'openingMode') ? draft.openingMode : draft.startType;
      el.classList.toggle('on', cur === v);
    });
    var su = host.querySelector('[data-thso-summary="1"]');
    if (su) su.innerHTML = summaryHtml();
  }

  /* 挂载：找第 0 楼（第一个 AI 楼）的 .mes_text 末尾 append。
     已挂且是本版本（rev 一致）就跳过 —— 输入框里的字不能被心跳打断。 */
  function findGreetingMes() {
    if (!isOpeningGreetingZero()) return null;
    var r = scanStartMes(getDoc());
    return r.marked || r.firstAi;
  }
  function mountPanel() {
    if (!isOpeningGreetingZero()) { unmountPanel(); return; }
    var doc = getDoc();
    ensureStyle();
    var mesText = findGreetingMes();
    if (!mesText) return;
    var pre = doc.getElementById(HOST_ID);
    if (pre) {
      if (mesText.contains(pre) && pre.getAttribute('data-thso-rev') === REV) return;   /* 已在，别动输入中的面板 */
      if (pre.parentNode) pre.parentNode.removeChild(pre);
    }
    var host = doc.createElement('div');
    host.id = HOST_ID;
    host.setAttribute('data-thso-rev', REV);
    host.innerHTML = panelHtml();
    mesText.appendChild(host);
    bindHost(host);
    fillCoverWb();
    scrubMark(mesText);          /* ★ 关键词用完即抹，玩家不看见 */
    /* ★ 2026-11-25：**不再自动滚动**（面板插在第 0 楼，一滚就「跳回开场白」） */
  }
  function unmountPanel() {
    var doc = getDoc();
    var pre = doc.getElementById(HOST_ID);
    if (pre && pre.parentNode) pre.parentNode.removeChild(pre);
  }
  /* 面板内容整体重画（重置 / 重新打开时才走；输入中的刷新走 refreshPanel） */
  function refreshPanelHard() {
    var doc = getDoc();
    var host = doc.getElementById(HOST_ID);
    if (!host) { mountPanel(); return; }
    host.innerHTML = panelHtml();
    bindHost(host);
    fillCoverWb();
  }

  /* ══════════════ 悬浮章（完成后入口；可拖拽，单击打开）══════════════ */
  function mountChip() {
    var doc = getDoc();
    ensureStyle();
    if (doc.getElementById(CHIP_ID)) return;
    var chip = doc.createElement('div');
    chip.id = CHIP_ID;
    chip.setAttribute('data-thso-chip', '1');
    chip.innerHTML = sakuraSvg(26);
    chip.title = '开局设置（点开可改篇章 / 模式 / 季节 / 开局类型后重新确认）';
    (doc.body || doc.documentElement).appendChild(chip);
    initChipDrag(chip);
  }
  function unmountChip() {
    var doc = getDoc();
    var chip = doc.getElementById(CHIP_ID);
    if (chip && chip.parentNode) chip.parentNode.removeChild(chip);
  }
  function initChipDrag(chip) {
    var sx = 0, sy = 0, ix = 0, iy = 0, moving = false, moved = false;
    chip.style.touchAction = 'none';
    chip.onpointerdown = function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      moving = true; moved = false;
      sx = e.clientX; sy = e.clientY;
      var r = chip.getBoundingClientRect();
      ix = r.left; iy = r.top;
      try { chip.setPointerCapture(e.pointerId); } catch (ec) {}
    };
    chip.onpointermove = function (e) {
      if (!moving) return;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) moved = true;
      if (moved) {
        var w = window.innerWidth || 800, h = window.innerHeight || 600;
        chip.style.left = Math.max(0, Math.min(ix + dx, w - chip.offsetWidth)) + 'px';
        chip.style.top = Math.max(0, Math.min(iy + dy, h - chip.offsetHeight)) + 'px';
        chip.style.right = 'auto'; chip.style.bottom = 'auto';
      }
    };
    chip.onpointerup = function (e) {
      if (!moving) return;
      moving = false;
      try { chip.releasePointerCapture(e.pointerId); } catch (er) {}
      if (!moved) {
        state.open = true;
        unmountChip();
        mountPanel();
      }
    };
    chip.onpointercancel = function () { moving = false; };
  }

  /* ══════════════ 事件（全部委托 —— 楼层被重画、节点被重建都不丢）══════════════ */
  function bindHost(host) {
    if (host.__thsoBound) return;
    host.__thsoBound = true;
    host.addEventListener('click', function (ev) {
      var el = ev.target;
      var pick = el && el.closest ? el.closest('[data-thso-pick]') : null;
      if (pick) {
        ev.stopPropagation();
        var g = pick.getAttribute('data-thso-pick');
        var v = pick.getAttribute('data-thso-val');
        if (g === 'arc') draft.arc = arcOf(v).key;
        else if (g === 'mode') draft.mode = normMode(v);
        else if (g === 'season') {
          draft.season = normSeason(v);
          /* ★ 06:00：把"选中的季节"当场记下来。
             10-core 的预加载跑在**入局之前**，那时 全局.季节 还没写进变量，
             只能靠这个值决定预载哪一季的图。变量写完之后仍然以变量为准。 */
          try { window.__TH_PICK_SEASON__ = draft.season; } catch (eS0) {}
          try { if (window.top && window.top !== window) window.top.__TH_PICK_SEASON__ = draft.season; } catch (eS1) {}
          try { localStorage.setItem('thPickSeason', draft.season); } catch (eS2) {}
        }
        else if (g === 'startType') draft.startType = normStartType(v);
        else if (g === 'openingMode') { draft.openingMode = normOpeningMode(v); refreshPanelHard(); }
        refreshPanel();
        return;
      }
      var act = el && el.closest ? el.closest('[data-thso-act]') : null;
      if (act) {
        ev.stopPropagation();
        var a = act.getAttribute('data-thso-act');
        if (a === 'confirm') confirmStart();
        else if (a === 'reset') resetForm();
        else if (a === 'toGame') toGameMode();
        else if (a === 'next') { state.step = 2; try { refreshPanelHard(); } catch (eN1) {} }
        else if (a === 'prev') { state.step = 1; try { refreshPanelHard(); } catch (eP1) {} }
      }
    });
    host.addEventListener('input', function (ev) {
      var t = ev.target;
      try {
        var k = t.getAttribute && t.getAttribute('data-thso-field');
        if (k && draft.player && (k in draft.player)) draft.player[k] = String(t.value || '');
        var okO = t.getAttribute && t.getAttribute('data-thso-outline');
        if (okO) draft.customOutline = String(t.value || '');
      } catch (e) {}
    });
    /* 输入框里打字不许触发酒馆的快捷键（天元录 installDocGuards 同款防线） */
    host.addEventListener('keydown', function (ev) {
      try {
        var tag = (ev.target && ev.target.tagName || '').toUpperCase();
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') ev.stopPropagation();
      } catch (e) {}
    });
    host.addEventListener('keydown', function (ev) {
      /* 卡片支持键盘：Enter / Space 选中 */
      var pick = ev.target && ev.target.closest ? ev.target.closest('[data-thso-pick]') : null;
      if (pick && (ev.key === 'Enter' || ev.key === ' ')) {
        ev.preventDefault();
        pick.click();
      }
    });
  }

  /* ══════════════ 心跳：挂载 / 摘除 / 自愈 ══════════════
     面板开着 → 每拍确保挂着（被酒馆重画洗掉就回来，已挂着且版本一致就跳过）；
     完成 → 面板摘掉、悬浮章挂上；
     未完成且只有 1 楼（新聊天还没开局）→ 自动弹面板；
     未完成但已聊起来（老档 / 玩家有意跳过）→ 不骚扰，只给悬浮章。 */
  function tick() {
    try {
      if (state.busy) return;
      /* ★ 换聊天 / 新开聊天 → 强制回第一页（兼容原地清空 ctx.chat 数组） */
      try {
        var fpNow = chatFingerprint();
        if (fpNow && chatFp && fpSessionKey(fpNow) !== fpSessionKey(chatFp)) {
          resetForNewChat();
        }
        if (fpNow) chatFp = fpNow;
      } catch (eFp) {}
      /* ★ 2026-11-25（作者：开局脚本呢）：恢复文字版自动弹面板。
         滚动已单独去掉（mountPanel 里不再 scrollIntoView），不会再跳回第 0 层。 */
      /* ★ v10.6：先扫【开局】标签，再判 done —— 顺序反了会把该弹的面板拆掉。
         关键词触发 latch：这一楼曾带【开局】标签就认定该弹面板，
         标签被 scrub 抹掉后依然成立。 */
      try {
        var sm = scanStartMes(getDoc());
        if (sm.marked) state.markSeen = true;
      } catch (eMark) {}
      if (!isOpeningGreetingZero()) {
        state.open = false;
        state.done = guessDone();
        unmountPanel();
        unmountChip();
        return;
      }
      state.done = false;
      state.open = true;
      mountPanel();
      unmountChip();
    } catch (e) { warn('tick 异常', e); }
  }

  /* ══════════════ 启动 ══════════════ */
  /* 首次草稿按「当前开场白是哪条 swipe」初始化（玩家手动切过开场白时跟着走）。
     只在脚本装入后做一次；之后重置也回这份。 */
  try {
    if (!state.inited) { draft = defaultDraft(); state.inited = true; }
  } catch (eInit) {}

  try { tick(); } catch (e0) {}
  if (window.__thStartTickTimer) clearInterval(window.__thStartTickTimer);
  window.__thStartTickTimer = setInterval(tick, 1500);

  /* 换聊天 / swipe 切换后立刻对一次表（不等下一拍） */
  try {
    var w0 = [];
    try { w0.push(window.top); } catch (eW0) {}
    try { w0.push(window.parent); } catch (eW1) {}
    w0.push(window);
    w0.forEach(function (w) {
      try {
        if (w && w.eventOn) {
          w.eventOn('chat_changed', function () { resetForNewChat(); tick(); });
          w.eventOn('MESSAGE_UPDATED', function () { if (!state.busy) tick(); });
          /* ★ 2026-12-04：滑到别的开场白必须立刻拆面板，不等 1.5 秒 tick。 */
          w.eventOn('MESSAGE_SWIPED', function () {
            setTimeout(function () {
              try {
                if (currentSwipeIdx() !== 0) { state.open = false; unmountPanel(); unmountChip(); }
                else if (!state.busy) tick();
              } catch (eSwp) {}
            }, 30);
          });
        }
      } catch (eE) {}
    });
  } catch (eEv) {}

  /* 监听酒馆原生 chat_id_changed（新开聊天 0 延迟复位到扉页第一页） */
  try {
    var _ctxEv = getStContext();
    var _etEv = (_ctxEv && (_ctxEv.eventTypes || _ctxEv.event_types)) || {};
    var _evName = _etEv.CHAT_CHANGED || 'chat_id_changed';
    if (_ctxEv && _ctxEv.eventSource && typeof _ctxEv.eventSource.on === 'function') {
      var _onStChatChanged = function () {
        chatFp = chatFingerprint();
        resetForNewChat();
        setTimeout(function () { if (!state.busy) tick(); }, 50);
      };
      _ctxEv.eventSource.on(_evName, _onStChatChanged);
      window.addEventListener('pagehide', function () {
        try {
          if (_ctxEv.eventSource && typeof _ctxEv.eventSource.removeListener === 'function') {
            _ctxEv.eventSource.removeListener(_evName, _onStChatChanged);
          }
        } catch (eRmL) {}
      }, { once: true });
    }
  } catch (eStEv) {}

  /* 调试出口：控制台手动开面板 / 看状态 */
  try {
    window.__thStartDebug = {
      open: function () { state.open = true; tick(); },
      close: function () { state.open = false; tick(); },
      state: function () { return JSON.parse(JSON.stringify({ open: state.open, busy: state.busy, done: state.done, step: state.step, draft: draft })); },
      buildPatch: thStartBuildPatch,
      opsToStatData: opsToStatData
    };
  } catch (eDbg) {}
})();
});
