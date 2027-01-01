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
   ① 玩家信息（姓名/外貌身材/年龄/性格，全部可留空）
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
    if (_sprGM !== 'text') return;
  } catch (eGG0) {}



  var TAG = '[春日·开局设置]';
  var HOST_ID = 'th-start-host';
  var CHIP_ID = 'th-start-chip';
  var STYLE_ID = 'th-start-style';
  /* 样式版本：ensureStyle() 靠 `#STYLE_ID` 是否已存在来判断「要不要注入」，
     所以**改了样式就必须换 id 尾号**，否则老页面 DOM 里那坨旧 CSS 会一直赢
     （新规则根本没被插进去，看起来就成了「改了没生效」）。
     ★ v1.28：重做「想玩 Galgame 版点我」那条（两行排版 + 蓝灰配色）→ 换号。 */
  var STYLE_VER = 'a3';
  var DONE_KEY = 'thStartDone';
  /* ★ v1.28：REV 是面板 DOM 的版本戳（renderPanel 里拿它判「已经在，别动」）。
     改结构就要换，否则老页面里那份旧 DOM 会被认成「已渲染」而不再重建
     —— 新加的那颗「切过去 ›」胶囊就永远长不出来。 */
  var REV = 'thso-v5';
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
  /* ★ 2026-11-30：测试卡改单卡 —— 只剩一个夏日篇章，idx=0 表示「不切开场白」。 */
  var SUMMER_ARCS = [
    { key: '夏日乡间', idx: 1, icon: '🌾', tag: '夏日乡间', desc: '美雪 · 结衣 · 莉音 · 镜' }
  ];
  var SPRING_ARCS = [
    { key: '夏越村', idx: 2, icon: '🌾', tag: '春日·夏越村', desc: '春日狂想曲 · 夏越村篇' },
    { key: '公寓', idx: 3, icon: '🏢', tag: '春日·公寓', desc: '春日狂想曲 · 幸福公寓' },
    { key: '神社', idx: 4, icon: '⛩️', tag: '春日·神社', desc: '春日狂想曲 · 山上神社' }
  ];
  /* 文字版：记住玩家上次选的版本；只有第一次（没有记录）才默认夏日。
     ⚠ 以前这里每次开机都写死 summer，玩家选了春日、下次进来又被切回夏日。 */
  var _savedOv = '';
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
})(window.top||window); _savedOv=kxqRoute.get('text');
  var OPEN_VER = (_savedOv === 'spring') ? 'spring' : 'summer';
  var ARCS = (OPEN_VER === 'spring' ? SPRING_ARCS : SUMMER_ARCS).slice();
  try { localStorage.setItem('SPR_OPEN_VER', OPEN_VER); localStorage.setItem('SPR_CONTENT_MODE', OPEN_VER); } catch (eSv) {}
  /* 用当前 OPEN_VER 对齐世界书；用户中途点春日时，这里读到的是 spring，不会再盖回夏日。 */
  try { setTimeout(function () { try { applyBookVer(OPEN_VER); } catch (eABV) {} }, 500); } catch (eABVT) {}
  function setWorkModeVar(kind) {
    try {
      var M = (window.Mvu || window.top.Mvu);
      if (!M) {
        var d = (window.top && window.top.document) || document;
        var ifs = d.querySelectorAll('iframe');
        for (var i = 0; i < ifs.length; i++) { try { var w = ifs[i].contentWindow; if (w && w.Mvu) { M = w.Mvu; break; } } catch (e) {} }
      }
      if (!M || !M.getMvuData || !M.replaceMvuData) return;
      var root = M.getMvuData({ type: 'chat' }) || { stat_data: {} };
      var base = root.stat_data || {};
      if (!base.全局 || typeof base.全局 !== 'object') base.全局 = {};
      base.全局.作品模式 = (kind === 'spring') ? '原创' : '原作';
      root.stat_data = base;
      var p = M.replaceMvuData(root, { type: 'chat' }); if (p && p.catch) p.catch(function () {});
      try { M.replaceMvuData(root, { type: 'message', message_id: 'latest' }); } catch (e2) {}
    } catch (e) {}
  }
  function applyBookVer(kind) {
    try {
      var ctx = getStContext();
      var ch = ctx && ctx.characters && ctx.characters[ctx.characterId];
      var wb = ch && ch.data && ch.data.extensions && ch.data.extensions.world;
      var TH = window.TavernHelper || window.top.TavernHelper;
      if (!wb || !TH || !TH.getLorebookEntries || !TH.setLorebookEntries) return;
      TH.getLorebookEntries(wb).then(function (es) {
        (es || []).forEach(function (e) {
          var c = String(e.comment || '');
          if (c === '[mvu_update]变量更新规则') e.enabled = (kind === 'spring');
          if (/^\[春日\]/.test(c)) e.enabled = (kind === 'spring');
          if (/^\[夏日\]/.test(c)) e.enabled = (kind === 'summer');
        });
        return TH.setLorebookEntries(wb, es);
      }).catch(function () {});
    } catch (e) {}
  }
  function applyVer(v) {
if(!kxqRoute.remember(v==='spring'?'spring':'summer')){toast('当前存档已绑定另一部作品，请新建聊天后再切换');return;}
    OPEN_VER = (v === 'spring') ? 'spring' : 'summer';
    ARCS = (OPEN_VER === 'spring' ? SPRING_ARCS : SUMMER_ARCS).slice();
    try { localStorage.setItem('SPR_OPEN_VER', OPEN_VER); localStorage.setItem('SPR_CONTENT_MODE', OPEN_VER); } catch (e0) {}
    try { if (window.top && window.top !== window) window.top.localStorage.setItem('SPR_OPEN_VER', OPEN_VER); } catch (e1) {}
    draft.arc = ARCS[0].key;
    setWorkModeVar(OPEN_VER);
    applyBookVer(OPEN_VER);
  }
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
  /* ★ 2026-11-26（作者：框只能空出来）：四个输入框不再写「留空＝…」这类提示。 */
  var PLAYER_PLACEHOLDER = { '玩家姓名': '', '玩家外貌身材': '', '玩家年龄': '', '玩家性格': '' };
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

  /* 设计稿图标（描边风）与主题樱花 */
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
    minus: '<path d="M12 5v14M5 12h14"/>',
    here: '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>'
  };
  function ico(k) {
    return '<svg class="k-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (K_ICO[k] || '') + '</svg>';
  }
  function sakuraD(sz) {
    return '<svg class="k-sakura" viewBox="0 0 24 24" width="' + sz + '" height="' + sz + '" fill="none" aria-hidden="true">'
      + '<path d="M12 2.2L14.2 9.8L21.8 12L14.2 14.2L12 21.8L9.8 14.2L2.2 12L9.8 9.8L12 2.2Z" fill="currentColor" fill-opacity=".18" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"/>'
      + '<circle cx="12" cy="12" r="1.7" fill="currentColor"/></svg>';
  }

  /* ══════════════ 状态 ══════════════ */
  var state = {
    open: false,          /* 面板当前是否要出现 */
    busy: false,          /* 确认流程进行中（挡重入 + 挡心跳重挂） */
    done: false,          /* 本聊天已完成过开局 */
    inited: false,        /* 默认草稿是否已按当前开场白初始化过 */
    step: 1               /* ★ 2026-11-25：两页向导（1=篇章与季节，2=玩家与开局） */
  };
  /* ★ 2026-11-25（作者：开局脚本新聊天后不会返回第一页）：
     脚本 iframe 里 eventOn(chat_changed) 经常收不到。改用聊天对象身份指纹：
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
    try {
      var _nextOv = kxqRoute.get('text');
      OPEN_VER = (_nextOv === 'spring') ? 'spring' : 'summer';
      ARCS = (OPEN_VER === 'spring' ? SPRING_ARCS : SUMMER_ARCS).slice();
    } catch (eRv) {}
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
    var _a0 = arcBySwipeIdx(currentSwipeIdx());
    var _has = false;
    for (var _ai = 0; _ai < ARCS.length; _ai++) { if (ARCS[_ai].key === _a0) { _has = true; break; } }
    if (!_has) _a0 = ARCS[0].key;
    return {
      arc: _a0,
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
    return '夏日乡间';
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
  var TH_PLACE_OF = { '夏日乡间': '姑姑家·玄关', '夏越村': '春日大平家·客厅', '公寓': '301室-客厅', '神社': '神社客房' };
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

  /* 卡上的开场白正文（不是聊天里那份拷贝）。
     ★ 2026-12-14（作者：公寓开局人物变量没写入）：聊天里的开场白是创建时的旧拷贝，
     公寓篇本来就不带 <JSONPatch>，只读聊天那份永远读不到人物种子；这里补读卡上的同一篇。 */
  function cardGreetingText(idx) {
    try {
      var ctx = getStContext();
      var ch = ctx && ctx.characters && ctx.characters[ctx.characterId];
      if (!ch) return '';
      var d = ch.data || ch;
      if (!idx) return String(d.first_mes || '');
      var alt = d.alternate_greetings || [];
      return String(alt[idx - 1] || '');
    } catch (e) { return ''; }
  }

  /* 公寓篇最后一层人物种子（和春日核心 APARTMENT_INIT_PATCH_JSON 同一份值）。
     ★ 2026-12-14：热更版 / 缓存卡都改不了卡里的开场白正文，只能由脚本自带；
     本文件回读时会和核心那份逐条比对，防止两边漂移。 */
  var SPR_APT_SEED = [{"op":"replace","path":"/时间/年份","value":2018},{"op":"replace","path":"/时间/月份","value":7},{"op":"replace","path":"/时间/日期","value":28},{"op":"replace","path":"/时间/精确时间","value":"21:40"},{"op":"replace","path":"/全局/当前篇章","value":"公寓"},{"op":"insert","path":"/主要角色列表/神谷奈绪","value":{"姓名":"神谷奈绪","心里话":"他昨天就走过这段楼梯。我就是想让他再上来一次。","剧情线":"初始日常","好感度":20,"小穴":"饱满柔软的浅粉花唇紧密贴合，平日安静内敛，情动时却泥泞滚烫。","奶子":"E罩杯圆水滴状丰乳挺立饱满，浅粉乳晕细腻，短开衫下弧度惊人。","足部":"小巧白皙的纤秀裸足，脚背线条柔和干净，脚趾害羞时会轻轻蜷起。","大腿":"高腰长裙遮掩下的白嫩大腿丰腴紧致，与纤细腰肢形成诱人的蜜桃反差。","警惕值":0,"恶堕值":0,"被偷拍照片":0,"地点":"公寓2楼走廊-203号门","在场状态":false,"正在做":"做家务","具体正在做":"蹲在203门口给垃圾袋打结，打完了拎起来起身关门","穿着":"黑色短款开衫（长袖、下摆只到胸下），内搭白色低领背心，下身米黄色高腰半身裙（前片有斜裁的褶）"}},{"op":"insert","path":"/主要角色列表/桃崎千鹤","value":{"姓名":"桃崎千鹤","心里话":"汤再煮一会儿就稠了。今天多煮了一些，也不知道煮给谁。","剧情线":"初始日常","好感度":20,"小穴":"干净粉润的轻熟花瓣饱满柔嫩，敏感易湿，夹裹时带着温柔缠人的吸力。","奶子":"薄吊带几乎兜不住的E罩杯高挺雪乳，乳肉滑腻饱满，浅粉乳尖娇俏。","足部":"保养精致的都市御姐白足，脚背修长莹白，踝骨纤巧，趾尖粉润动人。","大腿":"匀称修长的白皙美腿柔韧舒展，大腿根肉感丰盈，贴靠时温热滑腻。","警惕值":0,"恶堕值":0,"被偷拍照片":0,"地点":"公寓3楼走廊-303号门","在场状态":false,"正在做":"下厨","具体正在做":"站在303门口，手里捏着刚摘下来的发圈，头发松了一半","穿着":"白色细吊带背心（面料薄、贴身），外面披一件米白粗针织开衫（麻花纹、袖子宽松），下身驼色高腰百褶长裤"}},{"op":"insert","path":"/主要角色列表/白坂结奈","value":{"姓名":"白坂结奈","心里话":"弟弟总算搬来了这栋楼，以后想见他连车都不用开。","剧情线":"初始日常","好感度":90,"小穴":"丰润红嫩的熟软蜜唇极易为弟弟湿透，内壁绵密温热，缠裹感甜腻销魂。","奶子":"E罩杯御姐豪乳雪白丰满、乳沟深不见底，乳肉软弹晃眼，乳尖粉润娇嫩。","足部":"黑色薄丝袜包裹下的精致玉足若隐若现，足弓优美，隔着丝袜暗香勾人。","大腿":"薄黑丝紧裹的丰腴嫩白大腿肉感绝佳，牛仔短裤勒出一圈令人血脉偾张的软肉。","警惕值":0,"恶堕值":80,"被偷拍照片":0,"地点":"301室-客厅","在场状态":true,"正在做":"做家务","具体正在做":"在 301 的客厅里把最后一摞纸箱推到墙边，直起腰抹了把汗","穿着":"白色宽松长袖T恤（圆领、袖子挽到小臂），下身蓝色牛仔短裤（裤脚翻边），腿上黑色薄丝袜"}},{"op":"insert","path":"/主要角色列表/水野千晴","value":{"姓名":"水野千晴","心里话":"今天锅里又多煮了一份……大概只是习惯吧。","剧情线":"初始日常","好感度":20,"小穴":"熟透温润的饱满蜜壶柔软多汁，花瓣丰腴娇嫩，带着成熟太太的浓郁体香。","奶子":"硕大无朋的G罩杯雪白巨乳沉甸甸坠手，淡粉乳晕温润，深沟能将人彻底埋没。","足部":"温婉白净的丰润玉足，脚踝纤细柔和，脚掌绵软温暖，透着居家熟韵。","大腿":"棉麻长裙下丰满滚圆的白皙肉腿，走动时臀腿软肉轻轻荡漾，触感极酥。","警惕值":0,"恶堕值":0,"被偷拍照片":0,"地点":"公寓4楼走廊","在场状态":false,"正在做":"做家务","具体正在做":"端着刚擦干净的窗台抹布，听见楼梯响，回头看了一眼","穿着":"淡色系棉麻长裙，外面搭一条半身围裙"}},{"op":"insert","path":"/主要角色列表/藤宫紫苑","value":{"姓名":"藤宫紫苑","心里话":"雨、旧棉布。今天多了点别的，一时说不上来。","剧情线":"初始日常","好感度":20,"小穴":"萦绕淡雅香气的饱满花唇紧致湿滑，内壁褶皱细腻，如丝绸般勾魂蚀骨。","奶子":"G罩杯凝脂巨乳饱满绵软，浅褐色乳晕熟艳迷人，薄纱吊带下半遮半露。","足部":"涂着浅淡香膏的纤长冷白玉足，足弓高挑优雅，每一根脚趾都精致如玉雕。","大腿":"细腰宽胯下的雪白丰腴长腿圆润紧致，薄纱裙摆拂过时尽显妖娆曲线。","警惕值":0,"恶堕值":0,"被偷拍照片":0,"地点":"公寓4楼走廊-407号门","在场状态":false,"正在做":"娱乐","具体正在做":"倚在 407 门边，隔着走廊抬眼，笑意留在眼尾，没把话说完","穿着":"浅紫色吊带长裙（细肩带、裙身垂坠），外面罩一件米白薄纱长外套（料子透、袖子宽），腰间系一条金色编织腰链"}},{"op":"insert","path":"/主角信息/地点","value":"301室-客厅"},{"op":"insert","path":"/主角信息/零花钱","value":0},{"op":"insert","path":"/主角信息/精力值","value":40},{"op":"insert","path":"/主角信息/背包","value":{}},{"op":"insert","path":"/苦主列表/智本大和","value":{"姓名":"智本大和","心里话":"她弟弟来了……那我今天是不是该早点走。","地点":"301室-客厅","心理阶段":"阶段一-无敌意","在场状态":true,"正在做":"娱乐","具体正在做":"坐在 301 客厅的沙发边上，手放在膝盖上，几次想开口又咽了回去"}},{"op":"insert","path":"/苦主列表/神谷健太","value":{"姓名":"神谷健太","心里话":"今天上线折腾到现在，洗完澡早点睡吧，家里的事奈绪都会安排好。","地点":"203室-客厅","心理阶段":"阶段一-无敌意","在场状态":false,"正在做":"娱乐","具体正在做":"刚加完班回到203室，瘫在客厅沙发上刷手机等电视广告"}},{"op":"insert","path":"/苦主列表/早川慎二","value":{"姓名":"早川慎二","心里话":"明天一早要见客户，把衬衫熨好就陪千鹤早点休息。","地点":"303室-客厅","心理阶段":"阶段一-无敌意","在场状态":false,"正在做":"做家务","具体正在做":"在303室客厅茶几旁整理明天的商社报价单和领带"}},{"op":"insert","path":"/苦主列表/冈坂日川","value":{"姓名":"冈坂日川","心里话":"千晴今天又煮了一大锅热汤，娶到这么贤惠的妻子真是我最大的福气。","地点":"305室-客厅","心理阶段":"阶段一-无敌意","在场状态":false,"正在做":"娱乐","具体正在做":"在305室客厅餐桌前喝着热茶看晚间新闻，等千晴回屋"}},{"op":"insert","path":"/苦主列表/冈坂太郎","value":{"姓名":"冈坂太郎","心里话":"明天要把新画的霸王龙拿给妈妈和隔壁的大哥哥看。","地点":"305室-次卧1","心理阶段":"阶段一-无敌意","在场状态":false,"正在做":"睡觉","具体正在做":"在305室次卧小床上抱着恐龙玩偶迷迷糊糊打哈欠准备入睡"}},{"op":"insert","path":"/苦主列表/白石恭介","value":{"姓名":"白石恭介","心里话":"今天谈下两单新香原料，顺便问问紫苑新画到哪一步了。","地点":"407室-客厅","心理阶段":"阶段一-无敌意","在场状态":false,"正在做":"娱乐","具体正在做":"在407室客厅茶几边翻看香料报价单，顺手品尝桌上刚泡的红茶"}},{"op":"insert","path":"/主要角色列表/朝仓茜野","value":{"姓名":"朝仓茜野","心里话":"刚搬进 301 的那个男生好像挺有意思的，明天倒是可以顺路看看。","剧情线":"初始日常","好感度":20,"小穴":"冷白柔嫩、紧致敏感，带着淡淡香水味。","奶子":"75D 罩杯挺拔紧实、弹性极佳，微敞衬衫下若隐若现。","足部":"包裹在细腻黑丝里的足型修长精致，脚踝纤细勾人。","大腿":"修长笔直、丰润紧致，裹着微透连裤黑丝，透出冷白肤色格外勾人。","警惕值":0,"恶堕值":0,"被偷拍照片":0,"地点":"405室-客厅","在场状态":false,"正在做":"娱乐","具体正在做":"在405室客厅沙发上单手托腮刷手机，脚尖轻晃着听音乐","穿着":"领口改低、最上两颗扣子不扣的微敞白衬衫，配剪短一截的黑色百褶短裙与微透连裤黑丝","服装":"便服","服装状态":"不漏","角色状态":"正常"}},{"op":"insert","path":"/苦主列表/中村拓真","value":{"姓名":"中村拓真","心里话":"茜野今天怎么还没回消息……该不会生气了吧，明天放学再给她带她喜欢的甜点好了。","地点":"公寓楼下","心理阶段":"阶段一-无敌意","在场状态":false,"正在做":"赶路","具体正在做":"刚送完笔记从幸福公寓楼下走出来，低头一遍遍刷手机等茜野回复"}}];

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

    /* ★ 2026-12-04：春日版本直接用春日开场白自带的 JSONPatch，不走夏日地点/季节覆盖。 */
    if (OPEN_VER === 'spring') {
      var sarr = JSON.parse(JSON.stringify(ops || []));
      sarr = sarr.filter(function (op) { return String(op.path || '') !== '/全局/作品模式'; });
      sarr.push({ op: 'insert', path: '/全局/作品模式', value: '原创' });
      /* ★ 2026-12-04：春日开场白自带的补丁里地点可能是「开场白」/空的，按篇章写死落点。 */
      var SPRING_PLACE_OF = { '夏越村': '春日大平家·客厅', '公寓': '301室-客厅', '神社': '神社客房' };
      var _sk = String((opt && opt.arc) || '夏越村');
      sarr = sarr.filter(function (op) { return String(op.path || '') !== '/主角信息/地点'; });
      sarr.push({ op: 'replace', path: '/主角信息/地点', value: SPRING_PLACE_OF[_sk] || SPRING_PLACE_OF['夏越村'] });
      PLAYER_KEYS.forEach(function (k) {
        sarr = sarr.filter(function (op) { return String(op.path || '') !== '/主角信息/' + k; });
        sarr.push({ op: 'insert', path: '/主角信息/' + k, value: String((pi && pi[k]) || '') });
      });
      /* 2026-12-06：春日开场白没有这些设置字段，预设/自定义都补上 */
      sarr = sarr.filter(function (op) {
        var p = String(op.path || '');
        return p !== '/全局/季节' && p !== '/全局/开局类型' && p !== '/全局/当前篇章';
      });
      sarr.push({ op: 'insert', path: '/全局/季节', value: season });
      sarr.push({ op: 'insert', path: '/全局/开局类型', value: st });
      var _arcName = (String((opt && opt.arc) || '夏越村') === '公寓') ? '公寓' : (String((opt && opt.arc) || '') === '神社' ? '神社' : '夏越村');
      sarr.push({ op: 'insert', path: '/全局/当前篇章', value: _arcName });
      if (!sarr.some(function (op) { return String(op.path || '') === '/全局/天气'; })) {
        sarr.push({ op: 'insert', path: '/全局/天气', value: '晴朗' });
      }
      var visitors={"公寓":{"黑川纱纪":{"姓名":"黑川纱纪","心里话":"刚才打招呼是不是太冷淡了，下次遇见他再认真解释一句吧。","剧情线":"初始日常","好感度":20,"小穴":"干净粉嫩的少女花唇紧致闭合，敏感易湿。","奶子":"水手领下饱满挺翘的雪白酥胸，软弹紧实，乳尖浅粉娇嫩。","足部":"白净秀气的纤巧裸足，足弓柔和，害羞时脚趾会轻轻绷紧。","大腿":"百褶短裙下匀称白嫩的美腿，肉感紧致滑腻。","穿着":"白色水手领上衣配深色百褶短裙，肩背挂着手工小布偶的红背包","服装":"便服","服装状态":"不漏","角色状态":"正常","警惕值":0,"恶堕值":0,"被偷拍照片":0,"地点":"公寓楼下","在场状态":false,"正在做":"赶路","具体正在做":"抱着挂有小布偶的红背包停在一楼信箱前查看信件"},"朝仓日和":{"姓名":"朝仓日和","心里话":"301室搬来了新邻居呢，改天整理好书店的新点心再去拜访吧。","剧情线":"初始日常","好感度":20,"小穴":"温婉娇嫩的浅粉花唇干净细致，敏感羞怯。","奶子":"白衬衫下圆润柔和的雪乳曲线温软饱满，透着少女清香。","足部":"纤细白净的秀雅玉足，踝骨小巧圆润。","大腿":"裙摆下白皙柔腻的匀称双腿，并拢站立时线条乖巧。","穿着":"藏蓝色贝雷帽，宽袖白衬衫系水蓝领带，下身深色半身裙","服装":"便服","服装状态":"不漏","角色状态":"正常","警惕值":0,"恶堕值":0,"被偷拍照片":0,"地点":"公寓3楼走廊","在场状态":false,"正在做":"做家务","具体正在做":"怀里抱着麻绳捆好的几本旧书，在走廊边核对夹着的书签"}},"神社":{"月读铃":{"姓名":"月读铃","心里话":"姐姐又把小铺摊子丢给我看管，账簿还得我来核对。","剧情线":"初始日常","好感度":20,"小穴":"紧致粉润的少女花瓣娇嫩敏感，稍受撩拨便湿热轻颤。","奶子":"巫女白衣下挺翘浑圆的雪乳弹性十足，乳尖粉嫩俏立。","足部":"白足袋下足弓优美纤巧，粉趾圆润秀气。","大腿":"绯袴下紧实滑腻的白皙大腿，线条年轻匀称。","穿着":"袖口束得利落的巫女白衣，腰结端正的绯袴","服装":"便服","服装状态":"不漏","角色状态":"正常","警惕值":0,"恶堕值":0,"被偷拍照片":0,"地点":"神社小铺外","在场状态":false,"正在做":"上工","具体正在做":"站在小铺檐下清点货架上的御守，低头在账簿上记数"},"花守千夏":{"姓名":"花守千夏","心里话":"今天山风真舒服呀，等会儿有人路过花树下就逗他一下。","剧情线":"初始日常","好感度":20,"小穴":"带着淡淡花香的柔嫩花唇白净粉润，娇小敏感。","奶子":"桃红和服下柔软饱满的雪白酥胸，肌肤透粉细腻。","足部":"花影下白净透粉的秀巧裸足，脚踝纤细灵动。","大腿":"和服裙摆间若隐若现的白嫩双腿，匀称柔滑。","穿着":"金色蝶饰花冠，桃红花纹晕染至暖橙宽袖的和服","服装":"便服","服装状态":"不漏","角色状态":"正常","警惕值":0,"恶堕值":0,"被偷拍照片":0,"地点":"樱花巨树下","在场状态":false,"正在做":"娱乐","具体正在做":"坐在老樱树的花荫结界边轻晃双脚，拢着落在袖口的花瓣"}}}[String(opt&&opt.arc||"")];
    if(visitors)sarr.push({op:"insert",path:"/NPC列表",value:visitors});
      if (_arcName === '公寓') {
        if (!sarr.some(function (op) { return String(op.path || '') === '/主要角色列表/朝仓茜野'; })) {
          var _akaneMain10 = {"姓名":"朝仓茜野","心里话":"刚搬进 301 的那个男生好像挺有意思的，明天倒是可以顺路看看。","剧情线":"初始日常","好感度":20,"小穴":"冷白柔嫩、紧致敏感，带着淡淡香水味。","奶子":"75D 罩杯挺拔紧实、弹性极佳，微敞衬衫下若隐若现。","足部":"包裹在细腻黑丝里的足型修长精致，脚踝纤细勾人。","大腿":"修长笔直、丰润紧致，裹着微透连裤黑丝，透出冷白肤色格外勾人。","警惕值":0,"恶堕值":0,"被偷拍照片":0,"地点":"405室-客厅","在场状态":false,"正在做":"娱乐","具体正在做":"在405室客厅沙发上单手托腮刷手机，脚尖轻晃着听音乐","穿着":"领口改低、最上两颗扣子不扣的微敞白衬衫，配剪短一截的黑色百褶短裙与微透连裤黑丝","服装":"便服","服装状态":"不漏","角色状态":"正常"};
          sarr.push({ op: 'insert', path: '/主要角色列表/朝仓茜野', value: _akaneMain10 });
        }
        var _aptPeers10 = [{"姓名":"神谷健太","心里话":"今天上线折腾到现在，洗完澡早点睡吧，家里的事奈绪都会安排好。","地点":"203室-客厅","心理阶段":"阶段一-无敌意","在场状态":false,"正在做":"娱乐","具体正在做":"刚加完班回到203室，瘫在客厅沙发上刷手机等电视广告"},{"姓名":"早川慎二","心里话":"明天一早要见客户，把衬衫熨好就陪千鹤早点休息。","地点":"303室-客厅","心理阶段":"阶段一-无敌意","在场状态":false,"正在做":"做家务","具体正在做":"在303室客厅茶几旁整理明天的商社报价单和领带"},{"姓名":"冈坂日川","心里话":"千晴今天又煮了一大锅热汤，娶到这么贤惠的妻子真是我最大的福气。","地点":"305室-客厅","心理阶段":"阶段一-无敌意","在场状态":false,"正在做":"娱乐","具体正在做":"在305室客厅餐桌前喝着热茶看晚间新闻，等千晴回屋"},{"姓名":"冈坂太郎","心里话":"明天要把新画的霸王龙拿给妈妈和隔壁的大哥哥看。","地点":"305室-次卧1","心理阶段":"阶段一-无敌意","在场状态":false,"正在做":"睡觉","具体正在做":"在305室次卧小床上抱着恐龙玩偶迷迷糊糊打哈欠准备入睡"},{"姓名":"白石恭介","心里话":"今天谈下两单新香原料，顺便问问紫苑新画到哪一步了。","地点":"407室-客厅","心理阶段":"阶段一-无敌意","在场状态":false,"正在做":"娱乐","具体正在做":"在407室客厅茶几边翻看香料报价单，顺手品尝桌上刚泡的红茶"},{"姓名":"中村拓真","心里话":"茜野今天怎么还没回消息……该不会生气了吧，明天放学再给她带她喜欢的甜点好了。","地点":"公寓楼下","心理阶段":"阶段一-无敌意","在场状态":false,"正在做":"赶路","具体正在做":"刚送完笔记从幸福公寓楼下走出来，低头一遍遍刷手机等茜野回复"}];
        _aptPeers10.forEach(function (_p) {
          if (!sarr.some(function (op) { return String(op.path || '') === '/苦主列表/' + _p.姓名; })) {
            sarr.push({ op: 'insert', path: '/苦主列表/' + _p.姓名, value: JSON.parse(JSON.stringify(_p)) });
          }
        });
      }
      if (!sarr.some(function (op) { return String(op.path || '') === '/全局/插图版本'; })) {
        sarr.push({ op: 'insert', path: '/全局/插图版本', value: '自动' });
      }
      /* ★ 2026-12-08（玩家：文字版梦幻开局还是 20）：spring 分支原来在这里直接 return，
         漏掉了下面③的梦幻校正。补上：种子里所有带「好感度」的建档一律 100。 */
      if (st === '梦幻开局') {
        sarr.forEach(function (op) {
          var _p = String(op.path || '');
          if (_p.indexOf('/主要角色列表/') === 0 &&
              op.value && typeof op.value === 'object' &&
              Object.prototype.hasOwnProperty.call(op.value, '好感度')) {
            op.value['好感度'] = 100;
          } else if (_p === '/NPC列表' && op.value && typeof op.value === 'object') {
            Object.keys(op.value).forEach(function (nk) {
              if (op.value[nk] && typeof op.value[nk] === 'object' && Object.prototype.hasOwnProperty.call(op.value[nk], '好感度')) op.value[nk]['好感度'] = 100;
            });
          }
        });
      }
      /* ★ 2026-12-25（审查：春日文字版选春/秋/冬，月日仍停在开场白的 7 月）：
         季节与月份必须自洽，否则下一轮「季节由月份推导」会把玩家选的季节盖回去。
         夏保持各篇开场白自带的日期（夏越村 7/26、公寓 7/28、神社 7/30）。 */
      if (season !== '夏' && SEASON_START_DATE[season]) {
        var _ssd = SEASON_START_DATE[season];
        sarr = sarr.filter(function (op) { var p = String(op.path || ''); return p !== '/时间/月份' && p !== '/时间/日期'; });
        sarr.push({ op: 'replace', path: '/时间/月份', value: _ssd.月份 });
        sarr.push({ op: 'replace', path: '/时间/日期', value: _ssd.日期 });
      }
      return sarr;
    }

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
    var PLACE_OF = { '夏日乡间': '姑姑家·玄关', '公寓': '301室-客厅', '神社': '神社客房' };
    var ak = String((opt && opt.arc) || '夏日乡间');
    var placeVal = PLACE_OF[ak] || PLACE_OF['夏日乡间'];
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

  /* ★ 2026-12-14：春日开局把夏日那 8 个人从名单里抠掉。
     writeStatData 走 deepMergeInto —— 只覆盖不删除。上一版错误兜底写进来的
     美雪/结衣/莉音/镜/灯里/凉花/雫/美月 会永远留在「主要角色列表」里：
     状态栏人物页、关系网、立绘、推演全都还在认他们，连 kxqRoute.read()
     都会因为「list.结衣」把整局判成夏日。旧档重新确认一次开局即可修回来。
     ⚠ 只删这 8 个夏日专有名字：春日三篇没有同名角色，不会误伤。 */
  var SUMMER_ONLY_NAMES = ['美雪', '结衣', '莉音', '镜', '灯里', '凉花', '雫', '美月'];
  function purgeSummerRoster() {
    var mvu = findMvuGlobal();
    if (!mvu || typeof mvu.getMvuData !== 'function' || typeof mvu.replaceMvuData !== 'function') return 0;
    var targets = [{ type: 'chat' }, { type: 'message', message_id: 'latest' }];
    var removed = 0;
    for (var i = 0; i < targets.length; i++) {
      try {
        var root = mvu.getMvuData(targets[i]);
        if (!root || typeof root !== 'object') continue;
        var sd = root.stat_data || root.sata_data;
        if (!sd || typeof sd !== 'object') continue;
        var list = sd['主要角色列表'];
        if (!list || typeof list !== 'object') continue;
        var hit = false;
        for (var k = 0; k < SUMMER_ONLY_NAMES.length; k++) {
          if (Object.prototype.hasOwnProperty.call(list, SUMMER_ONLY_NAMES[k])) {
            delete list[SUMMER_ONLY_NAMES[k]];
            hit = true;
            removed++;
          }
        }
        if (!hit) continue;
        root.stat_data = sd;
        var p = mvu.replaceMvuData(root, targets[i]);
        if (p && typeof p.catch === 'function') p.catch(function () {});
      } catch (ePg) {}
    }
    if (removed) log('春日开局：已从名单里清掉夏日角色 ' + removed + ' 条');
    return removed;
  }

  /* 写完后的补写拍：只补「设置字段包」，不重发整份种子。
     MVU 异步 parseMessage 开场白时可能用不带设置的旧快照整份 replaceMvuData，
     把刚写的设置冲掉 —— 900ms / 2400ms 各补一拍，冲掉就捡回来。 */
  /* ★ 2026-12-25：春日两篇的日常 NPC 种子（与 thStartBuildPatch 里 visitors 同一份值）。 */
  var SPRING_NPC_SEED = {"公寓":{"黑川纱纪":{"姓名":"黑川纱纪","心里话":"刚才打招呼是不是太冷淡了，下次遇见他再认真解释一句吧。","剧情线":"初始日常","好感度":20,"小穴":"干净粉嫩的少女花唇紧致闭合，敏感易湿。","奶子":"水手领下饱满挺翘的雪白酥胸，软弹紧实，乳尖浅粉娇嫩。","足部":"白净秀气的纤巧裸足，足弓柔和，害羞时脚趾会轻轻绷紧。","大腿":"百褶短裙下匀称白嫩的美腿，肉感紧致滑腻。","穿着":"白色水手领上衣配深色百褶短裙，肩背挂着手工小布偶的红背包","服装":"便服","服装状态":"不漏","角色状态":"正常","警惕值":0,"恶堕值":0,"被偷拍照片":0,"地点":"公寓楼下","在场状态":false,"正在做":"赶路","具体正在做":"抱着挂有小布偶的红背包停在一楼信箱前查看信件"},"朝仓日和":{"姓名":"朝仓日和","心里话":"301室搬来了新邻居呢，改天整理好书店的新点心再去拜访吧。","剧情线":"初始日常","好感度":20,"小穴":"温婉娇嫩的浅粉花唇干净细致，敏感羞怯。","奶子":"白衬衫下圆润柔和的雪乳曲线温软饱满，透着少女清香。","足部":"纤细白净的秀雅玉足，踝骨小巧圆润。","大腿":"裙摆下白皙柔腻的匀称双腿，并拢站立时线条乖巧。","穿着":"藏蓝色贝雷帽，宽袖白衬衫系水蓝领带，下身深色半身裙","服装":"便服","服装状态":"不漏","角色状态":"正常","警惕值":0,"恶堕值":0,"被偷拍照片":0,"地点":"公寓3楼走廊","在场状态":false,"正在做":"做家务","具体正在做":"怀里抱着麻绳捆好的几本旧书，在走廊边核对夹着的书签"}},"神社":{"月读铃":{"姓名":"月读铃","心里话":"姐姐又把小铺摊子丢给我看管，账簿还得我来核对。","剧情线":"初始日常","好感度":20,"小穴":"紧致粉润的少女花瓣娇嫩敏感，稍受撩拨便湿热轻颤。","奶子":"巫女白衣下挺翘浑圆的雪乳弹性十足，乳尖粉嫩俏立。","足部":"白足袋下足弓优美纤巧，粉趾圆润秀气。","大腿":"绯袴下紧实滑腻的白皙大腿，线条年轻匀称。","穿着":"袖口束得利落的巫女白衣，腰结端正的绯袴","服装":"便服","服装状态":"不漏","角色状态":"正常","警惕值":0,"恶堕值":0,"被偷拍照片":0,"地点":"神社小铺外","在场状态":false,"正在做":"上工","具体正在做":"站在小铺檐下清点货架上的御守，低头在账簿上记数"},"花守千夏":{"姓名":"花守千夏","心里话":"今天山风真舒服呀，等会儿有人路过花树下就逗他一下。","剧情线":"初始日常","好感度":20,"小穴":"带着淡淡花香的柔嫩花唇白净粉润，娇小敏感。","奶子":"桃红和服下柔软饱满的雪白酥胸，肌肤透粉细腻。","足部":"花影下白净透粉的秀巧裸足，脚踝纤细灵动。","大腿":"和服裙摆间若隐若现的白嫩双腿，匀称柔滑。","穿着":"金色蝶饰花冠，桃红花纹晕染至暖橙宽袖的和服","服装":"便服","服装状态":"不漏","角色状态":"正常","警惕值":0,"恶堕值":0,"被偷拍照片":0,"地点":"樱花巨树下","在场状态":false,"正在做":"娱乐","具体正在做":"坐在老樱树的花荫结界边轻晃双脚，拢着落在袖口的花瓣"}}};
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
    /* ★ 2026-12-25（审查）：公寓开场白自带补丁里没有 /NPC列表，MVU 异步重解析开场白时
       会把刚写进去的黑川纱纪/朝仓日和冲掉 —— 春日补写拍连同作品模式、篇章、NPC列表一起补。 */
    if (OPEN_VER === 'spring') {
      var _arcRA = String((d && d.arc) || '');
      _arcRA = _arcRA === '公寓' ? '公寓' : (_arcRA === '神社' ? '神社' : '夏越村');
      pack.全局.作品模式 = '原创';
      pack.全局.当前篇章 = _arcRA;
      if (SPRING_NPC_SEED[_arcRA]) {
        var _npcRa = JSON.parse(JSON.stringify(SPRING_NPC_SEED[_arcRA]));
        if (normStartType(d.startType) === '梦幻开局') {
          Object.keys(_npcRa).forEach(function (nk) { if (_npcRa[nk] && typeof _npcRa[nk] === 'object') _npcRa[nk]['好感度'] = 100; });
        }
        pack.NPC列表 = _npcRa;
      }
    }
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
      var swiped = isCustom ? false : (arc.idx ? swipeGreetingTo(arc.idx) : false);

      /* ② 预设从目标开场白取种子；自定义只读补丁，不切 swipe */
      var text = arc.idx ? greetingTextOf(arc.idx) : '';
      var ops = arc.idx ? extractJsonPatch(text) : [];
      /* ★ 2026-12-14（作者：春日公寓开局，状态栏全是夏日的 / 人物变量没写入）：
         春日的人物种子按三条路找：聊天里的开场白 → 卡上的同一篇开场白 → 脚本自带的公寓种子。
         绝不落到夏日核心的 __TH_ARC_SEED_OPS__：文字版里春日核心整段 return，
         那份是夏日那一份，normArc 把一切归成「夏日乡间」，公寓会借到整村 8 个夏日角色。 */
      if (!ops.length && arc.idx && OPEN_VER === 'spring') {
        try {
          var _ct = cardGreetingText(arc.idx);
          if (_ct) { var _cops = extractJsonPatch(_ct); if (_cops.length) ops = _cops; }
        } catch (eCardG) {}
        if (!ops.length && String(arc.key) === '公寓') {
          try { ops = JSON.parse(JSON.stringify(SPR_APT_SEED)); } catch (eApt0) {}
        }
      }
      if (!ops.length && arc.idx && OPEN_VER !== 'spring') {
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
      /* 单卡没有 <JSONPatch> 种子是正常的：时间/季节/玩家信息由 thStartBuildPatch 补，
         主要角色由场景模块 kxqReplaceChars 写。 */

      /* ③ 加工 + 合成 + 落库 */
      var patched = thStartBuildPatch(ops, d);
      if (isCustom) {
        /* 自定义：角色只留姓名/默认地点/在场=false，其余动态字段不写 */
        patched = thCustomPatch(patched, ops, d);
      }
      var statObj = opsToStatData(patched);
      var errs = await writeStatData(statObj);
      /* ★ 2026-12-14：春日开局顺手清掉夏日名单（旧档被错误兜底污染过也能修回来）。 */
      if (OPEN_VER === 'spring') { try { purgeSummerRoster(); } catch (ePurge) {} }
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
    try {
      var _wfHead = doc.head || doc.documentElement;
      var _wfs = [
        ['haru-wf-ns-400', 'https://cdn.jsdelivr.net/npm/@fontsource/noto-sans-sc@5.1.0/400.css'],
        ['haru-wf-ns-500', 'https://cdn.jsdelivr.net/npm/@fontsource/noto-sans-sc@5.1.0/500.css'],
        ['haru-wf-ns-600', 'https://cdn.jsdelivr.net/npm/@fontsource/noto-sans-sc@5.1.0/600.css'],
        ['haru-wf-ns-700', 'https://cdn.jsdelivr.net/npm/@fontsource/noto-sans-sc@5.1.0/700.css'],
        ['haru-wf-nf-500', 'https://cdn.jsdelivr.net/npm/@fontsource/noto-serif-sc@5.1.0/500.css'],
        ['haru-wf-nf-600', 'https://cdn.jsdelivr.net/npm/@fontsource/noto-serif-sc@5.1.0/600.css'],
        ['haru-wf-nf-700', 'https://cdn.jsdelivr.net/npm/@fontsource/noto-serif-sc@5.1.0/700.css']
      ];
      if (_wfHead) {
        for (var _wi = 0; _wi < _wfs.length; _wi++) {
          if (!doc.getElementById(_wfs[_wi][0])) {
            var _lk = doc.createElement('link');
            _lk.id = _wfs[_wi][0];
            _lk.rel = 'stylesheet';
            _lk.href = _wfs[_wi][1];
            _wfHead.appendChild(_lk);
          }
        }
      }
    } catch (eWf) {}
    if (doc.getElementById(STYLE_ID + '-' + STYLE_VER)) return;
    try {
      var olds = doc.querySelectorAll('style[id^="' + STYLE_ID + '-"]');
      for (var oi = 0; oi < olds.length; oi++) {
        if (olds[oi].id !== STYLE_ID + '-' + STYLE_VER) {
          try { olds[oi].parentNode.removeChild(olds[oi]); } catch (eRm) {}
        }
      }
    } catch (eOld) {}
    var css = ".th{--f-sans:\"Noto Sans SC\",\"Source Han Sans SC\",\"PingFang SC\",\"HarmonyOS Sans SC\",\"Microsoft YaHei UI\",\"Microsoft YaHei\",sans-serif;\n  --f-serif:\"Noto Serif SC\",\"Source Han Serif SC\",\"Songti SC\",\"Kaiti SC\",serif;\n  --rs:6px;--rm:10px;--rl:14px;position:relative;width:100%;font-family:var(--f-sans);font-size:13px;line-height:1.6;color:var(--ink);background:var(--bg-1);-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility}\n.th *{box-sizing:border-box}\n.th [hidden]{display:none !important}\n.no-anim .th *{animation:none !important}\n.th button{font-family:inherit}\n.th-white{\n  --bg-1:#fbf7ee;--bg-2:#fffdf7;--bg-3:#f4ecdb;--bg-4:#e9dfc8;\n  --line:#e2d4b7;--line-2:#cdb98e;--line-3:#b08a45;\n  --ink:#1a1610;--ink-2:#3a2f20;--muted:#6f5f47;--dim:#978769;\n  --acc:#8a6a2f;--acc-2:#6b4f1f;--acc-3:#b08a45;--acc-soft:rgba(176,138,69,.10);--acc-soft2:rgba(176,138,69,.20);\n  --btn-a:#d3b06a;--btn-b:#a8822f;--on-acc:#fffaf0;\n  --pink:#b4506f;--pink-soft:rgba(180,80,111,.12);--violet:#6a4aa8;--violet-soft:rgba(106,74,168,.12);--green:#3f7a4a;--green-soft:rgba(63,122,74,.12);\n  --shadow:inset 0 1px 0 rgba(255,255,255,.85),0 6px 18px rgba(96,74,30,.10);\n  --shadow-2:0 14px 34px rgba(70,50,20,.18);\n  --map-bg:#fbf7ee;--map-grid:rgba(138,106,47,.09);--map-edge:rgba(138,106,47,.36);--map-node:#fffdf7;--map-stroke:#8a6a2f;--map-lab:#3a2f20;\n  --tk-shadow:rgba(96,74,30,.18);\n  --sakura:#d98aa6;--sakura-in:#fff;--sakura-core:#c9a55a;\n  --tex:repeating-linear-gradient(0deg,rgba(120,90,40,.024) 0 1px,transparent 1px 3px),repeating-linear-gradient(90deg,rgba(120,90,40,.018) 0 1px,transparent 1px 4px);\n  border:1px solid var(--line-2)}\n.th-gold{\n  --bg-1:#111113;--bg-2:#18181b;--bg-3:#0c0c0e;--bg-4:#222125;\n  --line:rgba(212,176,106,.14);--line-2:rgba(212,176,106,.28);--line-3:rgba(212,176,106,.56);\n  --ink:#e8e4dc;--ink-2:#f6f3ec;--muted:#9e988e;--dim:#6f6a61;\n  --acc:#d4b06a;--acc-2:#ebd29c;--acc-3:#f8e8c4;--acc-soft:rgba(212,176,106,.075);--acc-soft2:rgba(212,176,106,.15);\n  --btn-a:#dec084;--btn-b:#b8924a;--on-acc:#17130b;\n  --pink:#e08ca6;--pink-soft:rgba(224,140,166,.14);--violet:#a792de;--violet-soft:rgba(167,146,222,.14);--green:#7ec99b;--green-soft:rgba(126,201,155,.12);\n  --shadow:inset 0 1px 0 rgba(255,255,255,.04),0 6px 20px rgba(0,0,0,.36);\n  --shadow-2:0 16px 40px rgba(0,0,0,.62);\n  --map-bg:#0d0d0f;--map-grid:rgba(212,176,106,.06);--map-edge:rgba(212,176,106,.34);--map-node:#18181b;--map-stroke:#d4b06a;--map-lab:#ebe6dc;\n  --tk-shadow:rgba(0,0,0,.55);\n  --sakura:#d4b06a;--sakura-in:#f8e8c4;--sakura-core:#ebd29c;\n  --tex:radial-gradient(95% 55% at 50% 0%,rgba(212,176,106,.08),transparent 72%);\n  border:1px solid var(--line-2)}\n\n/* ══════════════════════ 通用小框（两套主题共用结构） ══════════════════════ */\n@keyframes kIn{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:none}}\n@keyframes kGrow{from{transform:scaleX(0)}to{transform:scaleX(1)}}\n@keyframes kPop{0%{transform:scale(.4);opacity:0}70%{transform:scale(1.12)}100%{transform:scale(1);opacity:1}}\n@keyframes kRing{0%{transform:scale(.5);opacity:.95}100%{transform:scale(2.8);opacity:0}}\n@keyframes kLine{0%,100%{background-position:0% 50%}50%{background-position:100% 50%}}\n.th .k-anim{animation:kIn .36s cubic-bezier(.2,.7,.3,1) both;animation-delay:calc(var(--i,0)*45ms)}\n.th .k-ico{width:14px;height:14px;flex:0 0 auto;display:block}\n.th .k-sakura{display:block;flex:0 0 auto;color:var(--acc)}\n.th .k-card{border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2);box-shadow:var(--shadow)}\n#th-start-host .th .k-sect,.th .k-sect{display:flex;align-items:center;gap:9px;margin:0 0 9px;font-size:11.5px;font-weight:600;letter-spacing:.16em;color:var(--acc)}\n.th .k-sect b{font-family:var(--f-serif);font-size:13px;font-weight:600;letter-spacing:.06em;color:var(--acc-2)}\n.th .k-sect em{font-style:normal;font-size:11px;font-weight:500;letter-spacing:.04em;color:var(--dim)}\n.th .k-sect::after{content:\"\";flex:1;height:1px;background:linear-gradient(90deg,var(--line-2),transparent)}\n.th .k-sublabel{font-size:11px;font-weight:500;letter-spacing:.22em;color:var(--muted);margin:12px 0 7px;display:flex;align-items:center;gap:8px}\n.th .k-sublabel::before{content:\"\";width:5px;height:5px;background:var(--acc);transform:rotate(45deg);opacity:.7}\n.th .k-ver{display:grid;grid-template-columns:1fr 1fr;gap:10px}\n.th .k-opts{display:grid;grid-template-columns:1fr 1fr;gap:10px}\n.th .k-opts.is-stack{grid-template-columns:1fr}\n.th .k-arcs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}\n.th .k-opt{position:relative;display:flex;flex-direction:column;gap:3px;padding:11px 13px 12px;padding-right:32px;border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2);cursor:pointer;text-align:left;user-select:none;-webkit-user-select:none;transition:border-color .18s,background .18s,transform .18s,box-shadow .18s}\n.th .k-opt:hover{border-color:var(--line-3);transform:translateY(-1px);box-shadow:var(--shadow)}\n.th .k-opt:active{transform:translateY(0)}\n.th .k-opt.on{border-color:var(--line-3);background:linear-gradient(180deg,var(--acc-soft2),rgba(212,176,106,.03)),var(--bg-2);box-shadow:inset 0 1px 0 rgba(255,245,220,.08),var(--shadow)}\n.th .k-opt::after{content:\"\";position:absolute;right:10px;top:11px;width:14px;height:14px;border-radius:50%;border:1px solid var(--line-2);background:var(--bg-1);transition:border-color .18s,background .18s,box-shadow .18s}\n.th .k-opt.on::after{border-color:var(--acc);background:var(--acc);box-shadow:inset 0 0 0 3px var(--bg-2);animation:kPop .28s ease both}\n.th .k-opt-n{display:flex;align-items:center;gap:8px;font-size:13.5px;font-weight:600;letter-spacing:.04em;color:var(--ink-2);line-height:1.35}\n.th .k-opt-d{font-size:11.5px;font-weight:400;color:var(--muted);line-height:1.6}\n.th .k-seal{flex:0 0 auto;width:22px;height:22px;border-radius:5px;border:1px solid var(--line-2);background:var(--acc-soft);color:var(--acc-2);display:grid;place-items:center;font-family:var(--f-serif);font-size:12px;font-weight:600;line-height:1}\n.th .k-grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px 12px}\n.th .k-field{display:flex;flex-direction:column;gap:5px;min-width:0}\n.th .k-field>span{font-size:11px;font-weight:500;letter-spacing:.14em;color:var(--muted)}\n.th .k-in{width:100%;padding:9px 11px;border:1px solid var(--line);border-radius:var(--rs);background:var(--bg-3);color:var(--ink);font:inherit;font-size:12.5px;line-height:1.5;outline:none;transition:border-color .18s,box-shadow .18s,background .18s}\n.th .k-in:focus{border-color:var(--line-3);box-shadow:0 0 0 3px var(--acc-soft);background:var(--bg-2)}\n.th .k-in::placeholder{color:var(--dim)}\n.th textarea.k-in{min-height:96px;resize:vertical;line-height:1.75}\n.th .k-outline{margin-top:10px;display:grid;gap:7px}\n.th .k-tip{font-size:11px;color:var(--dim);line-height:1.65}\n.th .k-gal{display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px;border:1px solid var(--line-2);border-radius:var(--rm);background:linear-gradient(135deg,var(--acc-soft),transparent 72%);color:inherit;font-size:inherit;cursor:pointer;text-align:left;transition:border-color .18s,box-shadow .18s,transform .18s}\n.th .k-gal:hover{border-color:var(--line-3);box-shadow:var(--shadow);transform:translateY(-1px)}\n.th .k-gal-ico{flex:0 0 auto;width:34px;height:34px;border-radius:9px;display:grid;place-items:center;background:var(--bg-2);border:1px solid var(--line-2);color:var(--acc)}\n.th .k-gal-ico .k-ico{width:18px;height:18px}\n.th .k-gal-b{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:1px}\n.th .k-gal-t{font-size:12.5px;font-weight:600;color:var(--ink-2);letter-spacing:.04em}\n.th .k-gal-s{font-size:11px;color:var(--muted)}\n.th .k-gal-go{flex:0 0 auto;font-size:11px;font-weight:600;color:var(--acc-2);padding:5px 11px;border-radius:999px;border:1px solid var(--line-2);background:var(--bg-2);white-space:nowrap;transition:.18s}\n.th .k-gal:hover .k-gal-go{background:var(--acc-soft2);border-color:var(--line-3);color:var(--acc-3)}\n.th .k-actions{display:flex;gap:10px;padding:14px 18px 16px;border-top:1px solid var(--line);background:rgba(255,255,255,.018)}\n.th .k-btn{appearance:none;border:1px solid var(--line-2);background:var(--bg-1);color:var(--ink-2);font-size:13px;font-weight:600;letter-spacing:.18em;padding:10px 18px;border-radius:var(--rm);cursor:pointer;transition:transform .16s,box-shadow .16s,border-color .16s,background .16s,color .16s}\n.th .k-btn:hover{border-color:var(--line-3);transform:translateY(-1px);box-shadow:var(--shadow)}\n.th .k-btn:active{transform:translateY(0) scale(.99)}\n.th .k-btn-primary{flex:2;position:relative;overflow:hidden;color:var(--on-acc);border-color:var(--btn-b);background:linear-gradient(180deg,var(--btn-a),var(--btn-b));box-shadow:0 6px 18px var(--acc-soft2),inset 0 1px 0 rgba(255,255,255,.35)}\n.th .k-btn-primary:hover{filter:brightness(1.05);box-shadow:0 10px 24px var(--acc-soft2),inset 0 1px 0 rgba(255,255,255,.35)}\n.th-gold .k-btn-primary{color:var(--acc-3);border:1px solid rgba(212,176,106,.58);background:linear-gradient(180deg,rgba(212,176,106,.22) 0%,rgba(168,130,64,.10) 100%),#171615;box-shadow:inset 0 1px 0 rgba(255,246,224,.18),0 6px 20px rgba(0,0,0,.42)}\n.th-gold .k-btn-primary:hover{filter:none;color:#fffaf0;border-color:var(--acc-2);background:linear-gradient(180deg,rgba(212,176,106,.32) 0%,rgba(168,130,64,.16) 100%),#1c1a18;box-shadow:inset 0 1px 0 rgba(255,248,230,.28),0 8px 24px rgba(0,0,0,.5),0 0 18px rgba(212,176,106,.16)}\n.th .k-btn-ghost{flex:1}\n.th .k-btn:disabled{opacity:.42;cursor:not-allowed;transform:none;box-shadow:none}\n.th .k-row span em{font-style:normal}\n.th .k-btn-xl{display:inline-flex;align-items:center;justify-content:center;text-align:center;padding:11px 50px;font-size:13.5px;font-weight:600;letter-spacing:.32em;text-indent:.32em}\n.th .k-chip{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;border:1px solid var(--line);background:var(--bg-2);font-size:10.5px;color:var(--ink);white-space:nowrap;line-height:1.55}\n.th .k-chip i{font-style:normal;font-size:9.5px;color:var(--dim);letter-spacing:.08em}\n.th .k-chip b{color:var(--acc-2);font-weight:600}\n.th .k-chip .k-ico{width:12px;height:12px;color:var(--acc)}\n.th .k-tag{display:inline-flex;align-items:baseline;gap:5px;padding:2px 8px;border-radius:var(--rs);border:1px solid var(--line);background:rgba(255,255,255,.032);font-size:11px;color:var(--ink);line-height:1.65}\n.th-white .k-tag{background:var(--acc-soft)}\n.th .k-tag i{font-style:normal;font-size:9.5px;color:var(--dim);letter-spacing:.06em}\n.th .k-pill{display:inline-flex;align-items:center;gap:4px;padding:2px 9px;border-radius:999px;font-size:10px;font-weight:600;letter-spacing:.06em;border:1px solid var(--green);color:var(--green);background:var(--green-soft);white-space:nowrap}\n.th .k-pill.is-off{border-color:var(--line-2);color:var(--dim);background:transparent}\n.th .k-bar{position:relative;height:7px;border-radius:999px;background:var(--bg-4);border:1px solid var(--line);overflow:hidden}\n.th .k-bar i{position:absolute;inset:0 auto 0 0;border-radius:999px;background:linear-gradient(90deg,var(--acc),var(--acc-3));transform-origin:left center;animation:kGrow .7s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i,0)*70ms + 90ms)}\n.th .k-bar.is-pink i{background:linear-gradient(90deg,color-mix(in srgb,var(--pink) 62%,#000),var(--pink))}\n.th .k-bar.is-violet i{background:linear-gradient(90deg,color-mix(in srgb,var(--violet) 62%,#000),var(--violet))}\n.th .k-bar.is-green i{background:linear-gradient(90deg,color-mix(in srgb,var(--green) 62%,#000),var(--green))}\n.th .k-metric-h{display:flex;align-items:baseline;justify-content:space-between;margin-bottom:4px;gap:6px}\n.th .k-metric-h span{font-size:11px;font-weight:500;color:var(--muted);letter-spacing:.08em}\n.th .k-metric-h b{font-size:13px;font-weight:600;color:var(--ink-2);font-variant-numeric:tabular-nums}\n.th .k-quote{padding:8px 12px;border-left:2px solid var(--line-3);background:rgba(212,176,106,.055);border-radius:0 var(--rs) var(--rs) 0;font-size:12px;line-height:1.72;color:var(--ink)}\n.th .k-foot{font-size:11px;color:var(--muted);line-height:1.6;display:flex;gap:7px;align-items:baseline}\n.th .k-foot::before{content:\"\";flex:0 0 auto;width:4px;height:4px;border-radius:50%;background:var(--line-3);transform:translateY(-2px)}\n.th .k-cell{padding:10px 12px;border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2);box-shadow:var(--shadow);display:grid;gap:4px;align-content:start;min-width:0}\n.th .k-k{font-size:11px;font-weight:500;letter-spacing:.08em;color:var(--muted)}\n.th .k-v{font-size:14px;font-weight:600;color:var(--ink-2);font-variant-numeric:tabular-nums;line-height:1.35;word-break:break-all}\n.th .k-v small{font-size:10.5px;font-weight:600;color:var(--dim)}\n.th .k-rows{border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2);overflow:hidden;box-shadow:var(--shadow)}\n.th .k-row{display:flex;align-items:center;gap:12px;padding:9px 13px;border-bottom:1px solid var(--line)}\n.th .k-row:last-child{border-bottom:0}\n.th .k-row b{flex:0 0 auto;min-width:66px;font-size:11.5px;font-weight:500;letter-spacing:.1em;color:var(--muted)}\n.th .k-row span{flex:1 1 auto;text-align:right;font-size:12.5px;font-weight:600;color:var(--ink-2);font-variant-numeric:tabular-nums}\n.th .k-badge{display:inline-flex;align-items:center;gap:5px;padding:2px 9px;border-radius:999px;border:1px solid var(--line-2);background:var(--acc-soft);color:var(--acc-2);font-size:11px;font-weight:600;letter-spacing:.04em}\n.th .k-mini{appearance:none;margin-left:auto;padding:2px 10px;border-radius:999px;border:1px solid var(--line-2);background:var(--bg-1);color:var(--acc-2);font-size:10.5px;font-weight:600;letter-spacing:.08em;cursor:pointer;transition:.16s}\n.th .k-mini:hover{border-color:var(--line-3);background:var(--acc-soft2);color:var(--acc-3)}\n.th .k-empty{padding:18px 8px;text-align:center;font-size:11.5px;color:var(--dim);border:0;background:var(--acc-soft);border-radius:var(--rm)}\n.th .k-fn{appearance:none;display:flex;align-items:center;gap:9px;width:100%;padding:9px 10px;border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2);color:var(--ink-2);font-size:12.5px;font-weight:600;letter-spacing:.04em;white-space:nowrap;cursor:pointer;text-align:left;transition:border-color .18s,transform .18s,box-shadow .18s}\n.th .k-fn:hover{border-color:var(--line-3);transform:translateY(-1px);box-shadow:var(--shadow)}\n.th .k-fn:active{transform:translateY(0) scale(.99)}\n.th .k-fn-r{margin-left:auto;display:inline-flex;align-items:center;gap:7px}\n.th .k-fn-st{font-size:11px;font-weight:600;color:var(--dim);white-space:nowrap}\n.th .k-fn.is-on .k-fn-st{color:var(--green)}\n.th .k-sw{position:relative;flex:0 0 auto;width:30px;height:16px;border-radius:999px;background:var(--bg-4);border:1px solid var(--line-2);transition:background .2s,border-color .2s}\n.th .k-sw::after{content:\"\";position:absolute;top:1px;left:1px;width:12px;height:12px;border-radius:50%;background:var(--dim);transition:left .2s,background .2s}\n.th .is-on>.k-sw,.th .k-fn.is-on .k-sw{background:var(--acc);border-color:var(--acc)}\n.th .is-on>.k-sw::after,.th .k-fn.is-on .k-sw::after{left:15px;background:var(--on-acc)}\n.th .k-step{display:flex;align-items:center;gap:8px;padding:7px 9px 7px 11px;border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2)}\n.th .k-step>span{font-size:12px;font-weight:500;color:var(--muted);letter-spacing:.04em;white-space:nowrap}\n.th .k-step-ctl{margin-left:auto;display:inline-flex;align-items:center;border:1px solid var(--line-2);border-radius:999px;overflow:hidden;background:var(--bg-3)}\n.th .k-step-ctl button{appearance:none;border:0;background:transparent;color:var(--acc);width:25px;height:22px;font-size:14px;font-weight:600;cursor:pointer;line-height:1;transition:background .15s}\n.th .k-step-ctl button:hover{background:var(--acc-soft2)}\n.th .k-step-ctl b{min-width:46px;text-align:center;font-size:11.5px;font-weight:600;color:var(--ink-2);font-variant-numeric:tabular-nums}\n.th .k-toast{position:absolute;left:50%;bottom:20px;transform:translate(-50%,14px);max-width:88%;padding:9px 18px;border-radius:10px;background:var(--ink);color:var(--bg-1);font-size:12px;font-weight:600;letter-spacing:.04em;line-height:1.5;opacity:0;pointer-events:none;transition:opacity .26s,transform .26s;z-index:30;box-shadow:var(--shadow-2);text-align:center}\n.th .k-toast.show{opacity:1;transform:translate(-50%,0)}\n.th .sb-page{display:grid;gap:12px}\n\n/* 地图小框（两套主题各自配色） */\n.th .k-map{position:relative;height:var(--map-h,300px);border:1px solid var(--line);border-radius:var(--rm);overflow:hidden;background-color:var(--map-bg);background-image:linear-gradient(var(--map-grid) 1px,transparent 1px),linear-gradient(90deg,var(--map-grid) 1px,transparent 1px);background-size:20px 20px}\n.th .k-map svg{position:absolute;inset:0;width:100%;height:100%;transition:transform .35s cubic-bezier(.2,.8,.2,1);transform-origin:center center}\n.th .k-map-tools{position:absolute;right:8px;top:8px;display:grid;gap:5px;z-index:2}\n.th .k-map-tools button{appearance:none;width:26px;height:26px;border-radius:8px;border:1px solid var(--line-2);background:var(--bg-2);color:var(--acc);font-size:13px;font-weight:600;cursor:pointer;display:grid;place-items:center;box-shadow:var(--shadow);transition:.15s}\n.th .k-map-tools button:hover{border-color:var(--line-3);background:var(--acc-soft2)}\n.th .k-map-edge{stroke:var(--map-edge);stroke-width:1.3;fill:none}\n.th .k-map-node{fill:var(--map-node);stroke:var(--map-stroke);stroke-width:1.4}\n.th .k-map-lab{font-size:12px;fill:var(--map-lab);text-anchor:middle;font-weight:600}\n.th .k-map-here{fill:var(--acc);stroke:var(--map-bg);stroke-width:1.5}\n.th .k-map-ring{fill:none;stroke:var(--acc);stroke-width:1.4;transform-box:fill-box;transform-origin:center;animation:kRing 2.2s ease-out infinite}\n/* 推演面板小框 */\n.th .k-ded{display:grid;gap:10px}\n.th .k-ded-h{display:flex;align-items:center;gap:8px;padding:7px 11px;border-left:2px solid var(--line-3);background:linear-gradient(90deg,var(--acc-soft2),transparent);border-radius:0 var(--rs) var(--rs) 0;font-size:12px;font-weight:600;letter-spacing:.14em;color:var(--acc-2)}\n.th .k-ded-p{margin:0;font-size:11.5px;color:var(--muted);line-height:1.75}\n.th .k-ded-card{border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2);padding:10px 12px;display:grid;gap:8px}\n.th .k-ded-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}\n.th .k-ded-row>.k-lab{flex:0 0 auto;min-width:30px;font-size:11px;color:var(--muted)}\n.th .k-ded-row .k-in{flex:1 1 130px;padding:6px 9px;font-size:11.5px}\n.th .k-ded-row .k-in.k-in-num{flex:0 0 auto;width:76px}\n.th .k-check{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;color:var(--ink-2);cursor:pointer;user-select:none;-webkit-user-select:none}\n.th .k-check i{width:14px;height:14px;border-radius:4px;border:1px solid var(--line-2);background:var(--bg-3);display:inline-grid;place-items:center;font-style:normal;font-size:9px;line-height:1;color:transparent;transition:.15s}\n.th .k-check.is-on i{background:var(--acc);border-color:var(--acc);color:var(--on-acc)}\n.th .k-ded-out{border:1px solid var(--line);border-radius:var(--rs);padding:9px 11px;font-size:11.5px;color:var(--dim);line-height:1.7;background:var(--bg-3)}\n.th .k-btn-row{display:flex;gap:7px;flex-wrap:wrap}\n.th .k-btn-s{appearance:none;padding:6px 12px;border-radius:var(--rs);border:1px solid var(--line-2);background:var(--bg-3);color:var(--ink-2);font-size:11.5px;font-weight:600;letter-spacing:.04em;cursor:pointer;transition:.16s}\n.th .k-btn-s:hover{border-color:var(--line-3);color:var(--acc-2)}\n.th .k-btn-s.is-primary{border-color:var(--btn-b);background:linear-gradient(180deg,var(--btn-a),var(--btn-b));color:var(--on-acc);font-weight:600}\n/* ══════════════════════ 开局脚本 · 方案 A「扉页 + 档案卡」 ══════════════════════ */\n.oa{position:relative;background:var(--bg-1)}\n.oa-cover{position:relative;padding:44px 32px 40px;text-align:center;background:radial-gradient(85% 55% at 50% 0%,rgba(212,176,106,.11),transparent 70%)}\n.oa-orn{display:flex;align-items:center;justify-content:center;gap:14px;color:var(--acc)}\n.oa-orn-l{width:72px;height:1px;background:linear-gradient(90deg,transparent,var(--line-3))}\n.oa-orn-l:last-child{transform:scaleX(-1)}\n.oa-kicker{margin-top:14px;font-size:11px;font-weight:500;letter-spacing:.34em;text-indent:.34em;color:var(--muted)}\n#th-start-host .oa-title,.oa-title{margin:12px 0 0;font-family:var(--f-serif);font-size:36px;line-height:1.28;font-weight:600;letter-spacing:.22em;text-indent:.22em;color:var(--acc-2)}\n.th-gold .oa-title{background:linear-gradient(180deg,#fffcf4 0%,#f1dab0 50%,#c69e54 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent;filter:drop-shadow(0 2px 14px rgba(212,176,106,.16));animation:none}\n.oa-rule{width:168px;height:1px;margin:16px auto 0;background:linear-gradient(90deg,transparent,var(--line-3),transparent)}\n.oa-meta{display:inline-flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:18px}\n.oa-meta-i{display:flex;align-items:baseline;gap:8px;padding:4px 14px;border:1px solid var(--line);border-radius:999px;background:rgba(255,255,255,.025);font-size:11.5px}\n.oa-meta-i span{color:var(--muted);letter-spacing:.12em}\n.oa-meta-i b{color:var(--acc-2);font-weight:600;letter-spacing:.04em;font-variant-numeric:tabular-nums}\n.oa-note{max-width:580px;margin:22px auto 0;text-align:left;border:1px solid var(--line);border-top:1px solid var(--line-2);border-radius:var(--rm);background:linear-gradient(180deg,rgba(255,255,255,.026),rgba(255,255,255,.01)),var(--bg-2);padding:15px 20px 16px;box-shadow:var(--shadow)}\n.oa-note-t{display:flex;align-items:center;gap:10px;font-size:11px;font-weight:600;letter-spacing:.28em;color:var(--acc);margin-bottom:8px}\n.oa-note-t::after{content:\"\";flex:1;height:1px;background:linear-gradient(90deg,var(--line),transparent)}\n#th-start-host .oa-note p,.oa-note p{margin:0;font-size:12.5px;line-height:1.88;color:var(--muted)}\n#th-start-host .oa-note p + p,.oa-note p + p{margin-top:3px}\n#th-start-host .oa-note p.oa-adult,.oa-note p.oa-adult{color:var(--ink-2);font-weight:500}\n.oa-start{margin-top:28px}\n.oa-head{display:flex;align-items:center;gap:12px;padding:13px 18px;border-bottom:1px solid var(--line);background:rgba(255,255,255,.018)}\n.oa-head-l{display:flex;align-items:center;gap:10px;min-width:0}\n.oa-head-t{font-family:var(--f-serif);font-size:16px;font-weight:600;letter-spacing:.14em;color:var(--ink-2);line-height:1.25}\n.oa-head-s{font-size:11px;color:var(--muted);letter-spacing:.12em}\n#th-start-host .oa-steps,.oa-steps{display:flex;align-items:center;gap:6px;margin:0 0 0 auto;padding:0;list-style:none}\n.oa-steps li{font-size:11px;padding:4px 11px;border-radius:999px;border:1px solid var(--line);color:var(--dim);letter-spacing:.1em;transition:.2s}\n.oa-steps li.is-done{color:var(--muted);border-color:var(--line-2);background:var(--acc-soft)}\n.oa-steps li.is-on{color:var(--acc-2);background:var(--acc-soft2);border-color:var(--line-3);font-weight:600}\n.oa-body{padding:16px 18px 8px;display:grid;gap:17px}\n@container (max-width:560px){\n  .oa-cover{padding:32px 16px 28px}\n  .oa-title{font-size:27px;letter-spacing:.14em;text-indent:.14em}\n  .oa-grid2,.th .k-grid2{grid-template-columns:1fr}\n  .th .k-arcs{grid-template-columns:1fr}\n  .oa-body{padding:14px 14px 6px;gap:15px}\n  .oa-head{padding:12px 14px}\n  .th .k-actions{padding:12px 14px 14px}\n}\n/* ══════════════════════ 氛围层 ══════════════════════ */\n.oa,.ob,.oc,.s1,.s2,.s3,.s4{background-color:var(--bg-1);background-image:var(--tex)}\n.sb{position:relative}\n.s1-id{position:relative}\n.oa-cover>*{position:relative;z-index:1}\n\n/* 运行环境适配（酒馆消息内 & 两套主题） */\n#th-start-host{margin:10px auto 4px;max-width:min(860px,97vw);box-sizing:border-box}\n#th-start-host .th{--f-sans:\"Noto Sans SC\",\"Source Han Sans SC\",\"PingFang SC\",\"HarmonyOS Sans SC\",\"Microsoft YaHei UI\",\"Microsoft YaHei\",sans-serif;--f-serif:\"Noto Serif SC\",\"Source Han Serif SC\",\"Songti SC\",\"Kaiti SC\",serif;font-family:var(--f-sans);-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility;container-type:inline-size;border-radius:14px;overflow:hidden;box-shadow:0 14px 36px rgba(0,0,0,.44);text-align:left;line-height:1.6}\nbody.haru-skin-white #th-start-host .th{\n  --bg-1:#fbf7ee;--bg-2:#fffdf7;--bg-3:#f4ecdb;--bg-4:#e9dfc8;\n  --line:#e2d4b7;--line-2:#cdb98e;--line-3:#b08a45;\n  --ink:#1a1610;--ink-2:#3a2f20;--muted:#6f5f47;--dim:#978769;\n  --acc:#8a6a2f;--acc-2:#6b4f1f;--acc-3:#b08a45;--acc-soft:rgba(176,138,69,.10);--acc-soft2:rgba(176,138,69,.20);\n  --btn-a:#d3b06a;--btn-b:#a8822f;--on-acc:#fffaf0;\n  --pink:#b4506f;--pink-soft:rgba(180,80,111,.12);--violet:#6a4aa8;--violet-soft:rgba(106,74,168,.12);--green:#3f7a4a;--green-soft:rgba(63,122,74,.12);\n  --shadow:inset 0 1px 0 rgba(255,255,255,.85),0 6px 18px rgba(96,74,30,.10);\n  --shadow-2:0 14px 34px rgba(70,50,20,.18);\n  --map-bg:#fbf7ee;--map-grid:rgba(138,106,47,.09);--map-edge:rgba(138,106,47,.36);--map-node:#fffdf7;--map-stroke:#8a6a2f;--map-lab:#3a2f20;\n  --tk-shadow:rgba(96,74,30,.18);\n  --sakura:#d98aa6;--sakura-in:#fff;--sakura-core:#c9a55a;\n  --tex:repeating-linear-gradient(0deg,rgba(120,90,40,.024) 0 1px,transparent 1px 3px),repeating-linear-gradient(90deg,rgba(120,90,40,.018) 0 1px,transparent 1px 4px);\n  border:1px solid var(--line-2)}\nbody.haru-skin-white #th-start-host .th.oa-panel{box-shadow:0 14px 34px rgba(70,50,20,.18)}\nbody.haru-skin-white #th-start-host .oa-cover{background:radial-gradient(120% 70% at 50% 0%,var(--acc-soft),transparent 62%),var(--bg-1)}\nbody.haru-skin-white #th-start-host .oa-title{background:none;-webkit-background-clip:border-box;background-clip:border-box;-webkit-text-fill-color:var(--acc-2);color:var(--acc-2);filter:none;animation:none}\nbody.haru-skin-white #th-start-host .oa-head{background:var(--bg-2)}\nbody.haru-skin-white #th-start-host .oa-meta-i{background:var(--bg-2);border-color:var(--line-2)}\nbody.haru-skin-white #th-start-host .oa-steps li.is-on{background:var(--acc);border-color:var(--acc);color:var(--on-acc)}\nbody.haru-skin-white #th-start-host .th .k-tag{background:var(--acc-soft)}\nbody.haru-skin-white #th-start-host .th .k-actions{background:var(--bg-2)}\nbody.haru-skin-white #th-start-host .th .k-btn-primary{color:var(--on-acc);border-color:var(--btn-b);background:linear-gradient(180deg,var(--btn-a),var(--btn-b));box-shadow:0 6px 18px var(--acc-soft2)}\nbody.haru-skin-white #th-start-host .th .k-btn-primary:hover{filter:brightness(1.05);color:var(--on-acc);border-color:var(--btn-b);background:linear-gradient(180deg,var(--btn-a),var(--btn-b));box-shadow:0 10px 24px var(--acc-soft2)}\n#th-start-host .th .k-gal{color:var(--ink-2)}\n#th-start-host .th .k-gal.is-busy{opacity:.55;pointer-events:none}\n#th-start-host .th .k-opt{outline:none}\n#th-start-host .th button{text-shadow:none}\n#th-start-host .th .k-opt.is-ver{cursor:pointer}\n" + '\n' +
      '#' + CHIP_ID + ' { position: fixed !important; right: 14px !important; bottom: 20px !important; width: 42px !important; height: 42px !important; border-radius: 50% !important; background: linear-gradient(160deg, #1b1b1f, #111113) !important; border: 1px solid rgba(212,176,106,.34) !important; box-shadow: 0 4px 14px rgba(0,0,0,.45) !important; z-index: 9998 !important; cursor: grab !important; display: flex !important; align-items: center !important; justify-content: center !important; touch-action: none !important; user-select: none !important; -webkit-user-select: none !important; transition: transform .15s !important; }\n' +
      '#' + CHIP_ID + ':hover { transform: scale(1.08) !important; border-color: #d4b06a !important; }\n' +
      '#' + CHIP_ID + ' svg { display: block !important; }\n' +
      '#th-start-toast { position: fixed !important; top: 14px !important; left: 50% !important; transform: translate(-50%, -14px) !important; z-index: 100000 !important; max-width: min(88vw, 560px) !important; box-sizing: border-box !important; padding: 10px 16px !important; border-radius: 10px !important; background: #18181b !important; border: 1px solid rgba(212,176,106,.32) !important; box-shadow: 0 12px 32px rgba(0,0,0,.48) !important; color: #f6f3ec !important; font-family: "Noto Sans SC", "Source Han Sans SC", "PingFang SC", "Microsoft YaHei UI", sans-serif !important; font-size: 12.5px !important; line-height: 1.6 !important; text-align: left !important; opacity: 0 !important; pointer-events: none !important; transition: opacity .22s ease, transform .22s ease !important; }\n' +
      '#th-start-toast.th-start-toast-show { opacity: 1 !important; transform: translate(-50%, 0) !important; }\n' +
      'body.haru-skin-white #th-start-toast { background: #fffdf7 !important; border-color: #cdb98e !important; color: #1a1610 !important; }';
    var st = doc.createElement('style');
    st.id = STYLE_ID + '-' + STYLE_VER;
    st.textContent = css;
    (doc.head || doc.documentElement).appendChild(st);
  }

  function optHtml(group, val, seal, name, desc, on, isVer) {
    return '<div class="k-opt' + (on ? ' on' : '') + (isVer ? ' is-ver' : '') + '" data-thso-' + (isVer ? 'ver' : 'pick') + '="' + escAttr(isVer ? val : group) + '"'
      + (isVer ? '' : ' data-thso-val="' + escAttr(val) + '"')
      + ' role="button" tabindex="0">'
      + '<div class="k-opt-n">' + (seal ? '<span class="k-seal">' + seal + '</span>' : '') + escHtml(name) + '</div>'
      + (desc ? '<div class="k-opt-d">' + escHtml(desc) + '</div>' : '')
      + '</div>';
  }
  var PETALS = [[7, 9, 0, 27], [21, 12, 3.2, 34], [35, 10, 6.1, 29], [49, 13, 1.4, 37], [63, 9, 8.6, 31], [77, 12, 4.9, 33], [90, 10, 11.2, 28]];
  function petalsHtml() {
    return '<div class="oa-petals">' + PETALS.map(function (p) {
      return '<i class="oa-petal" style="left:' + p[0] + '%;width:' + p[1] + 'px;height:' + Math.round(p[1] * 1.25) + 'px;animation-duration:' + p[3] + 's;animation-delay:-' + p[2] + 's;--dx:' + (p[0] % 2 ? 64 : -64) + 'px"></i>';
    }).join('') + '</div>';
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
    /* ★ 2026-11-26（作者：文字版开局这句删掉）：不再显示「当前设置…确认后写入本局存档」。 */
    return '';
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
      txt = 'v2.55';
      el.textContent = txt;
    } catch (e4) {}
  }

  function panelHtml() {
    var step = (state.step === 2) ? 2 : 1;
    var h = '';
    h += '<div class="th th-gold oa-panel" data-thso-rev="' + REV + '">';

    if (step === 1) {
      h += '<div class="oa oa-cover">'
        + '<div class="oa-orn"><span class="oa-orn-l"></span>' + sakuraD(18) + '<span class="oa-orn-l"></span></div>'
        + '<div class="oa-kicker">文字版 · 开局向导</div>'
        + '<h1 class="oa-title">夏日狂想曲</h1>'
        + '<div class="oa-rule"></div>'
        + '<div class="oa-meta">'
        + '<div class="oa-meta-i"><span>卡版本</span><b id="thso-cover-ver">' + escHtml(String(coverGet('__SPR_CARD_VER') || coverGet('__TH_WB_EXPECT_VER__') || '—')) + '</b></div>'
        + '<div class="oa-meta-i"><span>世界书</span><b id="thso-cover-wb">检测中…</b></div>'
        + '</div>'
        + '<div class="oa-note"><div class="oa-note-t">前言</div>'
        + '<p>卡作者：Cesare　改编自原作：夏日狂想曲</p>'
        + '<p class="oa-adult">本卡含成人向内容，请确认已成年后再继续。</p>'
        + '<p>开局后可在「功能」页随时调整模式、屏蔽与美化；剧情由模型推演，变量由 MVU 落库。</p>'
        + '</div>'
        + '<div class="oa-start"><button type="button" class="k-btn k-btn-primary k-btn-xl" data-thso-act="next">开始</button></div>'
        + '</div>';
    } else {
      h += '<div class="oa oa-set">'
        + '<header class="oa-head"><div class="oa-head-l">' + sakuraD(18) + '<div><div class="oa-head-t">开局设置</div><div class="oa-head-s">夏日狂想曲</div></div></div>'
        + '<ol class="oa-steps"><li class="is-done">扉页</li><li class="is-on">设置</li></ol></header>'
        + '<div class="oa-body">';

      h += '<section><h3 class="k-sect"><b>01</b>作品版本</h3>'
        + '<div class="k-ver">'
        + optHtml('ver', 'spring', '春', '春日狂想曲', '原创剧情线', OPEN_VER === 'spring', true)
        + optHtml('ver', 'summer', '夏', '夏日狂想曲', '原作剧情线', OPEN_VER === 'summer', true)
        + '</div>';
      var ARC_LABEL = { '夏越村': '夏越村篇', '公寓': '幸福公寓', '神社': '山上神社', '夏日乡间': '夏日乡间篇' };
      h += '<div data-thso-arcs-wrap="1"' + (OPEN_VER === 'spring' ? '' : ' hidden') + '>'
        + '<div class="k-sublabel">篇章</div><div class="k-arcs">';
      ARCS.forEach(function (a) {
        var arcName = ARC_LABEL[a.key] || a.tag || a.key;
        h += '<div class="k-opt' + (draft.arc === a.key ? ' on' : '') + '" data-thso-pick="arc" data-thso-val="' + escAttr(a.key) + '" role="button" tabindex="0">'
          + '<div class="k-opt-n">' + escHtml(arcName) + '</div></div>';
      });
      h += '</div></div></section>';

      h += '<button type="button" class="k-gal" data-thso-act="toGame">'
        + '<span class="k-gal-ico">' + ico('game') + '</span>'
        + '<span class="k-gal-b"><span class="k-gal-t">想玩 Galgame 版点我</span><span class="k-gal-s">全屏画面 · 立绘与对话框 · 点哪走哪</span></span>'
        + '<span class="k-gal-go">切过去 ›</span></button>';

      h += '<section><h3 class="k-sect"><b>02</b>玩家信息</h3><div class="k-grid2">';
      PLAYER_KEYS.forEach(function (k) {
        h += '<label class="k-field"><span>' + escHtml(PLAYER_LABEL[k]) + '</span>'
          + '<input class="k-in" type="text" data-thso-field="' + k + '" value="' + escAttr(String(draft.player[k] || '')) + '" placeholder="' + escAttr(PLAYER_PLACEHOLDER[k]) + '" autocomplete="off" /></label>';
      });
      h += '</div></section>';

      h += '<section><h3 class="k-sect"><b>03</b>开局方式</h3><div class="k-opts">'
        + optHtml('openingMode', 'preset', '', '预设开局', '跳转到所选篇章的开场白，从原剧情开始', draft.openingMode === 'preset')
        + optHtml('openingMode', 'custom', '', '自定义开局', '停在开场白 0，按你写的大纲让正文 AI 生成开场', draft.openingMode === 'custom')
        + '</div>'
        + '<div class="k-outline" data-thso-outline-wrap="1"' + (draft.openingMode === 'custom' ? '' : ' hidden') + '>'
        + '<textarea class="k-in" data-thso-outline="1" placeholder="写下你想要的开场大纲：时间、地点、谁在场、发生什么、你想怎么切入……">' + escAttr(String(draft.customOutline || '')) + '</textarea>'
        + '<div class="k-tip">自定义不会跳开场白：脚本只把角色放回各自家里（在场=false），正文 AI 按这份大纲生文；写到谁再补谁的动态状态。</div>'
        + '</div></section>';

      h += '<section><h3 class="k-sect"><b>04</b>开局类型</h3><div class="k-opts">'
        + optHtml('startType', '正常开局', '', '正常开局', '开场白种子里的好感原样生效（全员 20）', draft.startType === '正常开局')
        + optHtml('startType', '梦幻开局', '', '梦幻开局', '种子里的每位女角色好感直接拉满', draft.startType === '梦幻开局')
        + '</div></section>';

      h += '</div>'
        + '<footer class="k-actions"><button type="button" class="k-btn k-btn-ghost" data-thso-act="prev">‹ 上一步</button>'
        + '<button type="button" class="k-btn k-btn-primary" data-thso-act="confirm">✓ 确认开局</button></footer>'
        + '</div>';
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
    if (su) { su.innerHTML = summaryHtml(); su.style.display = summaryHtml() ? '' : 'none'; }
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
      var ver = el && el.closest ? el.closest('[data-thso-ver]') : null;
      if (ver) {
        ev.stopPropagation();
        /* 版本切换会写 MVU/世界书，聊天指纹会变；先压住 tick 的指纹重置，
           否则面板会被踢回第 1 页。 */
        state.verChanging = true;
        try { setTimeout(function () { state.verChanging = false; }, 3000); } catch (eVC) {}
        applyVer(ver.getAttribute('data-thso-ver'));
        state.step = 2;
        refreshPanelHard();
        return;
      }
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
