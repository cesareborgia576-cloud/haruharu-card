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

  /* ★ 对齐冰与火之歌：只有带 <StatusPlaceHolderImpl/> 的最新 AI 楼才挂状态栏。 */
  var STATUS_TAG_RE = /<StatusPlaceHolderImpl\s*\/>|&lt;StatusPlaceHolderImpl\s*\/&gt;/i;
  function rawChatArr() {
    var scopes = [TOP, window, window.parent, window.top];
    for (var s = 0; s < scopes.length; s++) {
      try {
        var st = scopes[s] && scopes[s].SillyTavern;
        if (!st || typeof st.getContext !== 'function') continue;
        var c = st.getContext();
        if (c && Array.isArray(c.chat)) return c.chat;
      } catch (eC) {}
    }
    return [];
  }

// 仅在春日启用。自动补位制：默认新插图，缺图自动由旧插图2补位；旧插图1仅留档不对玩家开放，且不可手动切换版本。
function makeSpringArt(host, readData, isSpring, old1, old2, newest) {
  var modes=['自动'];
  var linked=['西村百花','山上椿芽','春日久美子','春日葵','香本千玲','吉川美穗'];
  var cacheKey='', cached=null, history=null, previous=null, scanned=0, revision='';
  function context(){try{return host.SillyTavern.getContext();}catch(e){return {};}}
  function store(c){return c.chatMetadata || c.chat_metadata || {};}
  function persist(c){try{if(c.saveMetadata)c.saveMetadata();else if(c.saveMetadataDebounced)c.saveMetadataDebounced();}catch(e){}}
  function statOf(row){
    if(!row||!row.variables)return null;
    var vs=row.variables,v=Array.isArray(vs)?vs[row.swipe_id||0]:(vs[row.swipe_id||0]||(vs.stat_data&&vs));
    return v&&v.stat_data?v.stat_data:null;
  }
  function getMode(){return '自动';}
  function setMode(){return '自动';}
  function update(sd){
    if(!isSpring())return '';
    var ctx=context(),chat=ctx.chat||[],meta=store(ctx),dirty=false;
    sd=sd||readData()||{};
    var key=String(ctx.chatId||meta.chat_id||'');
    if(previous!==chat||history!==meta||scanned>chat.length||revision!==key){
      scanned=0;history=meta;previous=chat;revision=key;cacheKey='';
    }
    var locks=meta.springArtRoutes||{};
    function observe(data,i){
      var tbl=data && data.主要角色列表;
      if(!tbl)return;
      for(var j=0;j<linked.length;j++){
        var n=linked[j],r=tbl[n];if(!r||locks[n])continue;
        var a=Number(r.好感度)>=100,b=Number(r.恶堕值)>=100;
        if(a||b){locks[n]={at:i,route:a&&b?'双线':a?'好感':'恶堕'};dirty=true;}
      }
    }
    for(var k in locks){
      var lk=locks[k];
      if(!lk||lk.at>=chat.length){delete locks[k];dirty=true;continue;}
      var stAt=statOf(chat[lk.at]);
      if(stAt&&stAt.主要角色列表&&stAt.主要角色列表[k]){
        var rk=stAt.主要角色列表[k],a0=Number(rk.好感度)>=100,b0=Number(rk.恶堕值)>=100;
        var expect=(a0&&b0)?'双线':a0?'好感':b0?'恶堕':'';
        if(expect!==lk.route){delete locks[k];dirty=true;if(lk.at<scanned)scanned=lk.at;}
      }
    }
    for(var i=Math.max(0,scanned-1);i<chat.length;i++){
      var stRow=statOf(chat[i]);
      if(stRow)observe(stRow,i);
    }
    scanned=chat.length;
    if(chat.length)observe(sd,chat.length-1);
    if(dirty){meta.springArtRoutes=locks;persist(ctx);}
    var mode='自动',sig=mode+'|'+linked.map(function(n){return locks[n]?.route||'';}).join(',');
    if(sig===cacheKey&&cached)return sig;
    var out={},sources={};
    for(var id in newest){
      var who=id.split('|')[0],route=locks[who]?.route;
      var group=newest[id],urls=group['共用']||group[route||'双线'];
      if(urls && urls.length){out[id]=urls;sources[id]='新插图';}
    }
    for(var k2 in old2){
      if(!out[k2]&&old2[k2]&&old2[k2].length){out[k2]=old2[k2];sources[k2]='旧插图2';}
    }
    cached={mode:mode,pools:out,sources:sources,signature:sig};
    cacheKey=sig;host.__SPR_ILLU_POOLS=out;
    try{if(host.__thIlluRenderSpring&&host.__thIlluRender!==host.__thIlluRenderSpring&&host.__thIlluRenderSpring.claim)host.__thIlluRenderSpring.claim();}catch(e){}
    return sig;
  }
  function current(){return update()?cached:{pools:{},sources:{},signature:'',mode:'自动'};}
  return {current:current,update:update,mode:getMode,select:setMode,modes:modes,archive:{old1:old1,old2:old2,newest:newest}};
}

var springArt=makeSpringArt(TOP,readSD,function(){return s11WorkMode()==="spring";},{"春日久美子|口交":["https://cesareborgia576-cloud.github.io/character-images/久美子/久美子_2口交_001.png","https://cesareborgia576-cloud.github.io/character-images/久美子/久美子_2口交_002.png"],"春日久美子|手交":["https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__手交_21.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__授乳+手交_22.png"],"春日久美子|喂奶":["https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__授乳+手交_22.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__授乳_23.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__授乳_24.png"],"春日久美子|乳交":["https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__乳交_02.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__乳交_03.png"],"春日久美子|做爱":["https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__做爱_04.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__做爱_05.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__做爱_06.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__做爱_07.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__做爱_08.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__做爱_09.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__做爱_10.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__做爱_11.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__做爱尾声_14.png"],"桃崎千鹤|口交":["https://cesareborgia576-cloud.github.io/character-images/桃崎/桃崎_2口交_001.png","https://cesareborgia576-cloud.github.io/character-images/桃崎/桃崎_2口交_002.png"],"桃崎千鹤|手交":["https://cesareborgia576-cloud.github.io/character-images/桃崎/桃崎_3手交_001.png"],"桃崎千鹤|喂奶":["https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__授乳_15.png"],"桃崎千鹤|乳交":["https://cesareborgia576-cloud.github.io/character-images/桃崎/桃崎_5乳交_001.png","https://cesareborgia576-cloud.github.io/character-images/桃崎/桃崎_5乳交_002.png"],"桃崎千鹤|做爱":["https://cesareborgia576-cloud.github.io/character-images/桃崎/桃崎_6女上男躺_002.png","https://cesareborgia576-cloud.github.io/character-images/桃崎/桃崎_7女上抱脸埋胸_001.png","https://cesareborgia576-cloud.github.io/character-images/桃崎/桃崎_7女上抱脸埋胸_002.png","https://cesareborgia576-cloud.github.io/character-images/桃崎/桃崎_8被后入回头_001.png"],"春日葵|口交":[],"春日葵|喂奶":["https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__授乳_23.png"],"春日葵|乳交":["https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__乳交_03.png"],"春日葵|做爱":["https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__做爱_04.png","https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__做爱_05.png","https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__做爱_06.png","https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__做爱_07.png","https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__做爱_08.png","https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__做爱_09.png","https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__做爱尾声_13.png"],"春日静奈|口交":["https://cesareborgia576-cloud.github.io/character-images/静奈/静奈_2口交_001.png","https://cesareborgia576-cloud.github.io/character-images/静奈/静奈_2口交_002.png"],"春日静奈|手交":["https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__手交_19.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__授乳+手交_20.png"],"春日静奈|喂奶":["https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__授乳+手交_20.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__授乳_21.png"],"春日静奈|乳交":["https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__乳交_01.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__乳交_02.png"],"春日静奈|做爱":["https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱_03.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱_04.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱_05.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱_06.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱_07.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱_08.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱尾声_14.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱尾声_15.png"],"月读澪|做爱":["https://cesareborgia576-cloud.github.io/haruharu-mio/mio__做爱_01.png"],"神代凛音|手交":["https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__手交_22.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__手交_23.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__授乳+手交_24.png"],"神代凛音|乳交":["https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__乳交_04.png"],"神代凛音|做爱":["https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱_05.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱_06.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱_07.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱_08.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱_09.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱_10.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱_11.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱_12.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱_13.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱尾声_18.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱结尾_19.png"],"斋宫若叶|口交":[],"斋宫若叶|手交":["https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__手交_16.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__授乳+手交_18.png"],"斋宫若叶|乳交":["https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__乳交_01.png"],"斋宫若叶|做爱":["https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__做爱_02.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__做爱_03.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__做爱_04.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__做爱_05.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__做爱_06.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__做爱_07.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__做爱尾声_11.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__做爱尾声_12.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__授乳+做爱_17.png"],"西村百花|口交":[],"西村百花|乳交":["https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__乳交_02.png"],"西村百花|做爱":["https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__做爱_03.png","https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__做爱_04.png","https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__做爱_05.png","https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__做爱_06.png","https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__做爱_07.png","https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__做爱_08.png","https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__做爱尾声_11.png"]},
{"吉川美穗|做爱":["https://cesareborgia576-cloud.github.io/haruharu-miho/miho__做爱前夕+足交前夕_06.png","https://cesareborgia576-cloud.github.io/haruharu-miho/miho__做爱前夕_07.png","https://cesareborgia576-cloud.github.io/haruharu-miho/miho__做爱前夕_08.png","https://cesareborgia576-cloud.github.io/haruharu-miho/miho__做爱_02.png","https://cesareborgia576-cloud.github.io/haruharu-miho/miho__做爱_03.png","https://cesareborgia576-cloud.github.io/haruharu-miho/miho__做爱_04.png","https://cesareborgia576-cloud.github.io/haruharu-miho/miho__做爱_05.png","https://cesareborgia576-cloud.github.io/haruharu-miho/miho__做爱尾声_09.png"],"吉川美穗|被吃逼":["https://cesareborgia576-cloud.github.io/haruharu-miho/miho__做爱前夕_07.png","https://cesareborgia576-cloud.github.io/haruharu-miho/miho__做爱前夕_08.png"],"吉川美穗|喂奶":["https://cesareborgia576-cloud.github.io/haruharu-miho/miho__授乳+手交_11.png"],"吉川美穗|手交":["https://cesareborgia576-cloud.github.io/haruharu-miho/miho__授乳+手交_11.png"],"吉川美穗|足交":["https://cesareborgia576-cloud.github.io/haruharu-miho/miho__做爱前夕+足交前夕_06.png","https://cesareborgia576-cloud.github.io/haruharu-miho/miho__足交_12.png","https://cesareborgia576-cloud.github.io/haruharu-miho/miho__足交_13.png"],"吉川美穗|乳交":["https://cesareborgia576-cloud.github.io/haruharu-miho/miho__乳交_01.png"],"藤宫紫苑|做爱":["https://cesareborgia576-cloud.github.io/haruharu-shion/shion__手势前戏_18.png","https://cesareborgia576-cloud.github.io/haruharu-shion/shion__手势前戏_19.png","https://cesareborgia576-cloud.github.io/haruharu-shion/shion__做爱_05.png","https://cesareborgia576-cloud.github.io/haruharu-shion/shion__做爱_07.png","https://cesareborgia576-cloud.github.io/haruharu-shion/shion__做爱_09.png","https://cesareborgia576-cloud.github.io/haruharu-shion/shion__做爱_10.png","https://cesareborgia576-cloud.github.io/haruharu-shion/shion__做爱_11.png","https://cesareborgia576-cloud.github.io/haruharu-shion/shion__做爱_12.png","https://cesareborgia576-cloud.github.io/haruharu-shion/shion__做爱_06.png","https://cesareborgia576-cloud.github.io/haruharu-shion/shion__做爱_08.png"],"藤宫紫苑|被吃逼":["https://cesareborgia576-cloud.github.io/haruharu-shion/shion__手势前戏_18.png","https://cesareborgia576-cloud.github.io/haruharu-shion/shion__手势前戏_19.png"],"藤宫紫苑|喂奶":["https://cesareborgia576-cloud.github.io/haruharu-shion/shion__喂奶手交+手交_20.png","https://cesareborgia576-cloud.github.io/haruharu-shion/shion__喂奶手交_21.png"],"藤宫紫苑|手交":["https://cesareborgia576-cloud.github.io/haruharu-shion/shion__手交_17.png","https://cesareborgia576-cloud.github.io/haruharu-shion/shion__喂奶手交+手交_20.png","https://cesareborgia576-cloud.github.io/haruharu-shion/shion__喂奶手交_21.png"],"藤宫紫苑|足交":["https://cesareborgia576-cloud.github.io/haruharu-shion/shion__足交_22.png","https://cesareborgia576-cloud.github.io/haruharu-shion/shion__足交_23.png"],"藤宫紫苑|乳交":["https://cesareborgia576-cloud.github.io/haruharu-shion/shion__乳交_04.png"],"春日久美子|做爱":["https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__做爱前夕_12.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__做爱前夕_13.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__做爱_04.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__做爱_05.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__做爱_06.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__做爱_07.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__做爱_08.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__做爱_09.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__做爱_10.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__做爱_11.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__做爱尾声_14.png"],"春日久美子|被吃逼":["https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__做爱前夕_12.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__做爱前夕_13.png"],"春日久美子|喂奶":["https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__授乳+手交_22.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__授乳_23.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__授乳_24.png"],"春日久美子|手交":["https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__手交_21.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__授乳+手交_22.png"],"春日久美子|足交":["https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__足交_25.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__足交_26.png"],"春日久美子|乳交":["https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__乳交_02.png","https://cesareborgia576-cloud.github.io/haruharu-kumiko/kumiko__乳交_03.png"],"春日久美子|口交":["https://cesareborgia576-cloud.github.io/character-images/久美子/久美子_2口交_001.png","https://cesareborgia576-cloud.github.io/character-images/久美子/久美子_2口交_002.png"],"桃崎千鹤|做爱":["https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__做爱前夕_09.png","https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__做爱前夕_10.png","https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__做爱前夕_11.png","https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__足交前夕+做爱前夕_18.png","https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__做爱_02.png","https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__做爱_03.png","https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__做爱_04.png","https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__做爱_05.png","https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__做爱_06.png","https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__做爱_07.png","https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__做爱_08.png","https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__做爱尾声_12.png"],"桃崎千鹤|被吃逼":["https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__做爱前夕_09.png","https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__做爱前夕_10.png","https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__做爱前夕_11.png"],"桃崎千鹤|喂奶":["https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__授乳+手交_14.png","https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__授乳_15.png"],"桃崎千鹤|手交":["https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__手交_13.png","https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__授乳+手交_14.png"],"桃崎千鹤|足交":["https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__足交前夕+做爱前夕_18.png","https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__足交_16.png","https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__足交_17.png"],"桃崎千鹤|乳交":["https://cesareborgia576-cloud.github.io/haruharu-chizuru/chizuru__乳交_01.png"],"桃崎千鹤|口交":["https://cesareborgia576-cloud.github.io/character-images/桃崎/桃崎_2口交_001.png","https://cesareborgia576-cloud.github.io/character-images/桃崎/桃崎_2口交_002.png"],"春日葵|做爱":["https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__做爱前夕+足交前夕_10.png","https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__做爱前夕_11.png","https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__做爱前夕_12.png","https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__足交前夕+做爱前夕_25.png","https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__做爱_04.png","https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__做爱_05.png","https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__做爱_06.png","https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__做爱_07.png","https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__做爱_08.png","https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__做爱_09.png","https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__做爱尾声_13.png"],"春日葵|被吃逼":["https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__做爱前夕_11.png","https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__做爱前夕_12.png"],"春日葵|喂奶":["https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__授乳+手交_22.png","https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__授乳_23.png"],"春日葵|手交":["https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__手交_21.png","https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__授乳+手交_22.png"],"春日葵|足交":["https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__做爱前夕+足交前夕_10.png","https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__足交前夕+做爱前夕_25.png","https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__足交_24.png"],"春日葵|乳交":["https://cesareborgia576-cloud.github.io/haruharu-aoi/aoi__乳交_03.png"],"春日静奈|做爱":["https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱前夕+足交前夕_09.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱前夕_10.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱前夕_11.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱前夕+足交前夕_12.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱前夕_13.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱_03.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱_04.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱_05.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱_06.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱_07.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱_08.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱尾声_14.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱尾声_15.png"],"春日静奈|被吃逼":["https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱前夕_10.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱前夕_11.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱前夕_13.png"],"春日静奈|喂奶":["https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__授乳+手交_20.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__授乳_21.png"],"春日静奈|手交":["https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__手交_19.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__授乳+手交_20.png"],"春日静奈|足交":["https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱前夕+足交前夕_09.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__做爱前夕+足交前夕_12.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__足交_22.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__足交_23.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__足交_24.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__足交_25.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__足交_26.png"],"春日静奈|乳交":["https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__乳交_01.png","https://cesareborgia576-cloud.github.io/haruharu-shizuna/shizuna__乳交_02.png"],"春日静奈|口交":["https://cesareborgia576-cloud.github.io/character-images/静奈/静奈_2口交_001.png","https://cesareborgia576-cloud.github.io/character-images/静奈/静奈_2口交_002.png"],"香本千玲|做爱":["https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__做爱前夕_11.png","https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__做爱前夕_12.png","https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__做爱前夕_13.png","https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__足交前夕+做爱前夕_23.png","https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__做爱_02.png","https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__做爱_03.png","https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__做爱_04.png","https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__做爱_05.png","https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__做爱_06.png","https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__做爱_07.png","https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__做爱_08.png","https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__做爱_09.png","https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__做爱_10.png","https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__做爱尾声_14.png"],"香本千玲|被吃逼":["https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__做爱前夕_11.png","https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__做爱前夕_12.png","https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__做爱前夕_13.png"],"香本千玲|喂奶":["https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__授乳+手交_19.png","https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__授乳_20.png"],"香本千玲|手交":["https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__手交_17.png","https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__手交_18.png","https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__授乳+手交_19.png"],"香本千玲|足交":["https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__足交前夕+做爱前夕_23.png","https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__足交_21.png","https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__足交_22.png"],"香本千玲|乳交":["https://cesareborgia576-cloud.github.io/haruharu-chirei/chirei__乳交_01.png"],"神谷奈绪|做爱":["https://cesareborgia576-cloud.github.io/haruharu-nao/nao__做爱前夕_08.png","https://cesareborgia576-cloud.github.io/haruharu-nao/nao__做爱前夕_09.png","https://cesareborgia576-cloud.github.io/haruharu-nao/nao__做爱前夕_10.png","https://cesareborgia576-cloud.github.io/haruharu-nao/nao__足交前夕+做爱前夕_21.png","https://cesareborgia576-cloud.github.io/haruharu-nao/nao__做爱_02.png","https://cesareborgia576-cloud.github.io/haruharu-nao/nao__做爱_03.png","https://cesareborgia576-cloud.github.io/haruharu-nao/nao__做爱_04.png","https://cesareborgia576-cloud.github.io/haruharu-nao/nao__做爱_05.png","https://cesareborgia576-cloud.github.io/haruharu-nao/nao__做爱_06.png","https://cesareborgia576-cloud.github.io/haruharu-nao/nao__做爱_07.png","https://cesareborgia576-cloud.github.io/haruharu-nao/nao__做爱尾声_11.png"],"神谷奈绪|被吃逼":["https://cesareborgia576-cloud.github.io/haruharu-nao/nao__做爱前夕_08.png","https://cesareborgia576-cloud.github.io/haruharu-nao/nao__做爱前夕_09.png","https://cesareborgia576-cloud.github.io/haruharu-nao/nao__做爱前夕_10.png"],"神谷奈绪|喂奶":["https://cesareborgia576-cloud.github.io/haruharu-nao/nao__手交+授乳_15.png","https://cesareborgia576-cloud.github.io/haruharu-nao/nao__授乳_17.png"],"神谷奈绪|手交":["https://cesareborgia576-cloud.github.io/haruharu-nao/nao__手交+授乳_15.png","https://cesareborgia576-cloud.github.io/haruharu-nao/nao__手交_16.png"],"神谷奈绪|足交":["https://cesareborgia576-cloud.github.io/haruharu-nao/nao__足交前夕+做爱前夕_21.png","https://cesareborgia576-cloud.github.io/haruharu-nao/nao__足交_18.png","https://cesareborgia576-cloud.github.io/haruharu-nao/nao__足交_19.png","https://cesareborgia576-cloud.github.io/haruharu-nao/nao__足交_20.png"],"神谷奈绪|乳交":["https://cesareborgia576-cloud.github.io/haruharu-nao/nao__乳交_01.png"],"山上椿芽|做爱":["https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__做爱前夕_13.png","https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__做爱前夕_14.png","https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__做爱前夕_15.png","https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__做爱前夕_16.png","https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__做爱_04.png","https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__做爱_05.png","https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__做爱_06.png","https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__做爱_07.png","https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__做爱_08.png","https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__做爱_09.png","https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__做爱_10.png","https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__做爱_11.png","https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__做爱_12.png","https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__做爱尾声_17.png"],"山上椿芽|被吃逼":["https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__做爱前夕_13.png","https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__做爱前夕_14.png","https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__做爱前夕_15.png","https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__做爱前夕_16.png"],"山上椿芽|喂奶":["https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__授乳+手交_22.png","https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__授乳_23.png"],"山上椿芽|手交":["https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__手交_21.png","https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__授乳+手交_22.png"],"山上椿芽|足交":["https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__足交_24.png","https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__足交_25.png"],"山上椿芽|乳交":["https://cesareborgia576-cloud.github.io/haruharu-tsubaki/tsubaki__乳交_03.png"],"朝仓茜野|做爱":["https://cesareborgia576-cloud.github.io/haruharu-akane/akane__做爱前夕+足交前夕_13.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__做爱前夕_14.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__做爱前夕_15.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__做爱前夕+足交前夕_16.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__做爱前夕_17.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__做爱_03.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__做爱_04.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__做爱_05.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__做爱_06.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__做爱_07.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__做爱_08.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__做爱_09.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__做爱_10.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__做爱_11.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__做爱_12.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__做爱尾声_18.png"],"朝仓茜野|被吃逼":["https://cesareborgia576-cloud.github.io/haruharu-akane/akane__做爱前夕_14.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__做爱前夕_15.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__做爱前夕_17.png"],"朝仓茜野|喂奶":["https://cesareborgia576-cloud.github.io/haruharu-akane/akane__授乳_25.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__授乳_26.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__授乳_27.png"],"朝仓茜野|手交":["https://cesareborgia576-cloud.github.io/haruharu-akane/akane__手交_21.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__手交_22.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__手交_23.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__手交_24.png"],"朝仓茜野|足交":["https://cesareborgia576-cloud.github.io/haruharu-akane/akane__做爱前夕+足交前夕_13.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__做爱前夕+足交前夕_16.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__足交_28.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__足交_29.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__足交_30.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__足交_31.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__足交_32.png","https://cesareborgia576-cloud.github.io/haruharu-akane/akane__足交_33.png"],"朝仓茜野|乳交":["https://cesareborgia576-cloud.github.io/haruharu-akane/akane__乳交_02.png"],"御神木之灵|做爱":["https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__做爱前夕+手交_10.png","https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__做爱前夕+足交前夕_11.png","https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__做爱前夕_12.png","https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__做爱前夕_13.png","https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__做爱_03.png","https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__做爱_04.png","https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__做爱_05.png","https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__做爱_06.png","https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__做爱_07.png","https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__做爱_08.png","https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__做爱_09.png","https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__做爱尾声_14.png"],"御神木之灵|被吃逼":["https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__做爱前夕+手交_10.png","https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__做爱前夕_12.png","https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__做爱前夕_13.png"],"御神木之灵|喂奶":["https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__授乳+手交_19.png","https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__授乳_20.png","https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__授乳_21.png"],"御神木之灵|手交":["https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__做爱前夕+手交_10.png","https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__手交_18.png","https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__授乳+手交_19.png"],"御神木之灵|足交":["https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__做爱前夕+足交前夕_11.png","https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__足交_22.png","https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__足交_23.png"],"御神木之灵|乳交":["https://cesareborgia576-cloud.github.io/haruharu-kodama/kodama__乳交_02.png"],"水野千晴|做爱":["https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__做爱前夕+足交前夕_10.png","https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__做爱前夕_11.png","https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__做爱前夕_12.png","https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__做爱前夕_13.png","https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__做爱前夕_14.png","https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__做爱_04.png","https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__做爱_05.png","https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__做爱_06.png","https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__做爱_07.png","https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__做爱_08.png","https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__做爱_09.png","https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__做爱尾声_15.png"],"水野千晴|被吃逼":["https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__做爱前夕_11.png","https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__做爱前夕_12.png","https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__做爱前夕_13.png","https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__做爱前夕_14.png"],"水野千晴|喂奶":["https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__授乳+手交_19.png","https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__授乳_20.png"],"水野千晴|手交":["https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__手交_18.png","https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__授乳+手交_19.png"],"水野千晴|足交":["https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__做爱前夕+足交前夕_10.png","https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__足交_21.png","https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__足交_22.png"],"水野千晴|乳交":["https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__乳交_02.png","https://cesareborgia576-cloud.github.io/haruharu-mizudori/mizudori__乳交_03.png"],"白坂结奈|做爱":["https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__做爱前夕_14.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__做爱前夕_15.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__做爱前夕_16.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__做爱前夕_17.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__做爱前戏_18.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__做爱_04.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__做爱_05.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__做爱_06.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__做爱_07.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__做爱_08.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__做爱_09.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__做爱_10.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__做爱_11.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__做爱_12.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__做爱_13.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__做爱尾声_19.png"],"白坂结奈|被吃逼":["https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__做爱前夕_14.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__做爱前夕_15.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__做爱前夕_16.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__做爱前夕_17.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__做爱前戏_18.png"],"白坂结奈|喂奶":["https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__授乳_24.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__授乳_25.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__授乳_26.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__授乳_27.png"],"白坂结奈|手交":["https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__手交_22.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__手交_23.png"],"白坂结奈|足交":["https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__足交_28.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__足交_29.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__足交_30.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__足交_31.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__足交_32.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__足交_33.png"],"白坂结奈|乳交":["https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__乳交_02.png","https://cesareborgia576-cloud.github.io/haruharu-yuna/yuna__乳交_03.png"],"白蔵主|做爱":["https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__做爱前夕_12.png","https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__做爱前夕_13.png","https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__做爱前夕_14.png","https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__足交前夕+做爱前夕_25.png","https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__做爱_03.png","https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__做爱_04.png","https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__做爱_05.png","https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__做爱_06.png","https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__做爱_07.png","https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__做爱_08.png","https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__做爱_09.png","https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__做爱_10.png","https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__做爱_11.png","https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__做爱尾声_15.png"],"白蔵主|被吃逼":["https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__做爱前夕_12.png","https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__做爱前夕_13.png","https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__做爱前夕_14.png"],"白蔵主|喂奶":["https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__授乳_19.png","https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__授乳_20.png"],"白蔵主|手交":["https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__手交_18.png"],"白蔵主|足交":["https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__足交前夕+做爱前夕_25.png","https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__足交_21.png","https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__足交_22.png","https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__足交_23.png","https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__足交_24.png"],"白蔵主|乳交":["https://cesareborgia576-cloud.github.io/haruharu-byakuro/byakuro__乳交_02.png"],"神代凛音|做爱":["https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱前夕+足交前夕_14.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱前夕_15.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱前夕_16.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱前夕_17.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱_05.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱_06.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱_07.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱_08.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱_09.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱_10.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱_11.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱_12.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱_13.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱尾声_18.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱结尾_19.png"],"神代凛音|被吃逼":["https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱前夕_15.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱前夕_16.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱前夕_17.png"],"神代凛音|喂奶":["https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__授乳+手交_24.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__授乳_25.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__授乳_26.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__授乳_27.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__授乳_28.png"],"神代凛音|手交":["https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__手交_22.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__手交_23.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__授乳+手交_24.png"],"神代凛音|足交":["https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__做爱前夕+足交前夕_14.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__足交_29.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__足交_30.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__足交_31.png","https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__足交_32.png"],"神代凛音|乳交":["https://cesareborgia576-cloud.github.io/haruharu-rinne/rinne__乳交_04.png"],"斋宫若叶|做爱":["https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__做爱前夕+足交前夕_08.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__做爱前夕_09.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__做爱前夕_10.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__做爱_02.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__做爱_03.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__做爱_04.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__做爱_05.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__做爱_06.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__做爱_07.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__授乳+做爱_17.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__做爱尾声_11.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__做爱尾声_12.png"],"斋宫若叶|被吃逼":["https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__做爱前夕_09.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__做爱前夕_10.png"],"斋宫若叶|喂奶":["https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__授乳+手交_18.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__授乳_19.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__授乳+做爱_17.png"],"斋宫若叶|手交":["https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__手交_16.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__授乳+手交_18.png"],"斋宫若叶|足交":["https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__做爱前夕+足交前夕_08.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__足交_20.png","https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__足交_21.png"],"斋宫若叶|乳交":["https://cesareborgia576-cloud.github.io/haruharu-wakaba/wakaba__乳交_01.png"],"西村百花|做爱":["https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__做爱前夕_09.png","https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__做爱前夕_10.png","https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__做爱_03.png","https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__做爱_04.png","https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__做爱_05.png","https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__做爱_06.png","https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__做爱_07.png","https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__做爱_08.png","https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__做爱尾声_11.png"],"西村百花|被吃逼":["https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__做爱前夕_09.png","https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__做爱前夕_10.png"],"西村百花|喂奶":["https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__授乳+手交_17.png","https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__授乳_18.png","https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__授乳_19.png","https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__授乳_20.png"],"西村百花|手交":["https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__手交_16.png","https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__授乳+手交_17.png"],"西村百花|足交":["https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__足交_21.png","https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__足交_22.png"],"西村百花|乳交":["https://cesareborgia576-cloud.github.io/haruharu-momoka/momoka__乳交_02.png"],"月读澪|做爱":["https://cesareborgia576-cloud.github.io/haruharu-mio/mio__做爱_01.png"]},
{"吉川美穗|足交":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c0569f4563519e26e149c597.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c0569f4563519e26e149c597.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/7040be54f1d946b38fff9704.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/7040be54f1d946b38fff9704.webp"]},"吉川美穗|手交":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/3de5fc73edd1c69fc63070a4.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/8ecc0a927df0dee945171765.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/4ce61b87125b096d19379649.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/3de5fc73edd1c69fc63070a4.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/8ecc0a927df0dee945171765.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/4ce61b87125b096d19379649.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/861511dc2ad64105ef6c7e7b.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/2c63c8ae64f0e818f3ed08ab.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/861511dc2ad64105ef6c7e7b.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/2c63c8ae64f0e818f3ed08ab.webp"]},"吉川美穗|口交":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/e47de9b9570c72f573f53746.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/e47de9b9570c72f573f53746.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/b33d962d8ebc6797dbd6672c.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/b33d962d8ebc6797dbd6672c.webp"]},"吉川美穗|喂奶":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/4ce61b87125b096d19379649.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/4ce61b87125b096d19379649.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/2c63c8ae64f0e818f3ed08ab.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/2c63c8ae64f0e818f3ed08ab.webp"]},"吉川美穗|乳交":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/1fac5ce80c3bb54372f5e7be.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/1fac5ce80c3bb54372f5e7be.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/e4eb195925c64ff0ad13590e.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/e4eb195925c64ff0ad13590e.webp"]},"山上椿芽|足交":{"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/0814b5897c1b7009ad6f443c.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/0814b5897c1b7009ad6f443c.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f30802a11eb108d3945d9402.webp"],"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f30802a11eb108d3945d9402.webp"]},"山上椿芽|手交":{"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/053e04d921bf8be660d6e420.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/919c98706e9d1803a6757238.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/053e04d921bf8be660d6e420.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/de6b8a9d85290def700bfd44.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f0292a5d39999f4edcba29f3.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/919c98706e9d1803a6757238.webp"],"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/de6b8a9d85290def700bfd44.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f0292a5d39999f4edcba29f3.webp"]},"山上椿芽|口交":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/be2450e521c83448ee61d05e.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/be2450e521c83448ee61d05e.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/be2450e521c83448ee61d05e.webp"]},"山上椿芽|喂奶":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f0292a5d39999f4edcba29f3.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f0292a5d39999f4edcba29f3.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/919c98706e9d1803a6757238.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/919c98706e9d1803a6757238.webp"]},"山上椿芽|乳交":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f936292f4d9fc955e08ee933.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f936292f4d9fc955e08ee933.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/35d981fcdc0dec49e52eb86a.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/35d981fcdc0dec49e52eb86a.webp"]},"春日久美子|足交":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/6479b56e288b340b118630fa.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/6479b56e288b340b118630fa.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/6133ed55e642b3695f5bd0ae.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/6133ed55e642b3695f5bd0ae.webp"]},"春日久美子|手交":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/74834552cd9daf17b21365f8.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/2ee91961d62623b8c6d5fd41.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/74834552cd9daf17b21365f8.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/2ee91961d62623b8c6d5fd41.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/2cc389099428cb3cfafdeda1.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f12c4d9ee6f60d8d9b0f1422.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/2cc389099428cb3cfafdeda1.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f12c4d9ee6f60d8d9b0f1422.webp"]},"春日久美子|口交":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/4705146f720230e457b1b28f.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/4705146f720230e457b1b28f.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/6231183a3d6684a72ab58ab0.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/6231183a3d6684a72ab58ab0.webp"]},"春日久美子|喂奶":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/2ee91961d62623b8c6d5fd41.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/2ee91961d62623b8c6d5fd41.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f12c4d9ee6f60d8d9b0f1422.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f12c4d9ee6f60d8d9b0f1422.webp"]},"春日久美子|乳交":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/b36a5aa6156c081d76a436a5.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/b36a5aa6156c081d76a436a5.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/9fa7c6202248881cdb86f16e.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/9fa7c6202248881cdb86f16e.webp"]},"春日葵|手交":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/82968221c91bc06e0f3909e0.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/675c87adf4ad5f5ee8e0b728.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/82968221c91bc06e0f3909e0.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/675c87adf4ad5f5ee8e0b728.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f669acb16a4b23c0936ea397.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/859063efd0675ab976ef843f.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f669acb16a4b23c0936ea397.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/859063efd0675ab976ef843f.webp"]},"春日葵|口交":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/e081ed2d48585a8c22945a96.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/e081ed2d48585a8c22945a96.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/5fc41541ed9f15529e320cb7.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/5fc41541ed9f15529e320cb7.webp"]},"春日葵|喂奶":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/675c87adf4ad5f5ee8e0b728.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/675c87adf4ad5f5ee8e0b728.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/859063efd0675ab976ef843f.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/859063efd0675ab976ef843f.webp"]},"春日葵|乳交":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/87936d71fd0e7d5421203218.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/87936d71fd0e7d5421203218.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/82c8e066dcdc3f2618b002ec.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/82c8e066dcdc3f2618b002ec.webp"]},"春日葵|足交":{"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/da0d8c5db0a253b52106f040.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c35892aefe4c6204ab04329a.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/da0d8c5db0a253b52106f040.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c35892aefe4c6204ab04329a.webp"]},"月读澪|足交":{"共用":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/80bd9c5ad3252185a87b5b13.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/9da36d5d2c230672cd3f1fb1.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/80bd9c5ad3252185a87b5b13.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/9da36d5d2c230672cd3f1fb1.webp"]},"月读澪|手交":{"共用":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/736bcbef3c0130b96abe3805.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/dc1c84af6e5a8831bb06edf4.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/1f5dc340c08eeacb3f854e97.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/736bcbef3c0130b96abe3805.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/dc1c84af6e5a8831bb06edf4.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/1f5dc340c08eeacb3f854e97.webp"]},"月读澪|口交":{"共用":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/28b8e5512e9663c26a3b0518.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/e6fc4cbf1e732d39c3b341e6.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/28b8e5512e9663c26a3b0518.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/e6fc4cbf1e732d39c3b341e6.webp"]},"月读澪|喂奶":{"共用":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/1f5dc340c08eeacb3f854e97.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/1f5dc340c08eeacb3f854e97.webp"]},"月读澪|乳交":{"共用":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/99742aa444a913c92eeddfd4.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/99742aa444a913c92eeddfd4.webp"]},"西村百花|足交":{"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/1911b6eae1692ddb680c2da2.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/1911b6eae1692ddb680c2da2.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/867dda455b6e43f83272d7d7.webp"],"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/867dda455b6e43f83272d7d7.webp"]},"西村百花|手交":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/042188064d92772f8eb6c246.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c4b87b08cdd59d64d348e3cc.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/042188064d92772f8eb6c246.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/6795b22ecee8334c833d123c.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/042188064d92772f8eb6c246.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c4b87b08cdd59d64d348e3cc.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/6795b22ecee8334c833d123c.webp"]},"西村百花|口交":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/8282b10a2371cefb0b4c9fc3.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/af166175fa2db840092bd270.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/833de6f15133fb05f099b5d7.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/8282b10a2371cefb0b4c9fc3.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/af166175fa2db840092bd270.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/833de6f15133fb05f099b5d7.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/8282b10a2371cefb0b4c9fc3.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/af166175fa2db840092bd270.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/833de6f15133fb05f099b5d7.webp"]},"西村百花|喂奶":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c4b87b08cdd59d64d348e3cc.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c4b87b08cdd59d64d348e3cc.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/6795b22ecee8334c833d123c.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/6795b22ecee8334c833d123c.webp"]},"西村百花|乳交":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/1400ee75746307a376f5b1f4.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/1400ee75746307a376f5b1f4.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/32a67706ef7d1ed543dfb418.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/32a67706ef7d1ed543dfb418.webp"]},"香本千玲|足交":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c169fd98d106741f2e706974.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c169fd98d106741f2e706974.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c91eebb871c4af4e760da25b.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/0413dd5e8a8c88c78c7b763b.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c91eebb871c4af4e760da25b.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/0413dd5e8a8c88c78c7b763b.webp"]},"香本千玲|手交":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/4031ed0b04a61ec5ccdcbcc2.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/8839e54ebac1de4797376310.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/4031ed0b04a61ec5ccdcbcc2.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/8839e54ebac1de4797376310.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c9719b1f959f1dc2f17a1d30.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/def1f456280c6a17bc51bd29.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c9719b1f959f1dc2f17a1d30.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/def1f456280c6a17bc51bd29.webp"]},"香本千玲|口交":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/3638b735c89a00c2ac9ae58c.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/3638b735c89a00c2ac9ae58c.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/1870be656c3647ef9c3ff114.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/1870be656c3647ef9c3ff114.webp"]},"香本千玲|喂奶":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/8839e54ebac1de4797376310.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/8839e54ebac1de4797376310.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/def1f456280c6a17bc51bd29.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/def1f456280c6a17bc51bd29.webp"]},"香本千玲|乳交":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/19fabf96e70d569c21d44908.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/19fabf96e70d569c21d44908.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/184b062a39dab3e682e0204f.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/184b062a39dab3e682e0204f.webp"]},"吉川美穗|被吃逼":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/91e8ff59043e8210dce60b37.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/91e8ff59043e8210dce60b37.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f58d050abee8825b17a8a11f.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f58d050abee8825b17a8a11f.webp"]},"吉川美穗|做爱":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/91e8ff59043e8210dce60b37.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/1fe85e0f0739c71207156f01.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/cd200a137bc5c2015f2aed6b.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/79af543336817702298d36a8.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/b34dd6c36653ac7118294944.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/3c8d9425c8908cfe1dc59a09.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/dd57a379c2071339c386cb42.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/91e8ff59043e8210dce60b37.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f58d050abee8825b17a8a11f.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/1fe85e0f0739c71207156f01.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/34317a6ec6af39db2a898fcc.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/cd200a137bc5c2015f2aed6b.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/2ea4b9512752d38821fe3faa.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/399f6232c59b456b9cbda040.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/79af543336817702298d36a8.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c596dc35253d7780a646c6df.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/b34dd6c36653ac7118294944.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f3a73530d9b430ef6440e10b.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/6d6102de46172bd042dd0065.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/3c8d9425c8908cfe1dc59a09.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/3b4bb54def0b8bac314cbe29.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/dd57a379c2071339c386cb42.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c2fa4511c541ecf1c1d7ca7a.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f58d050abee8825b17a8a11f.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/34317a6ec6af39db2a898fcc.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/2ea4b9512752d38821fe3faa.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/399f6232c59b456b9cbda040.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c596dc35253d7780a646c6df.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f3a73530d9b430ef6440e10b.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/6d6102de46172bd042dd0065.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/3b4bb54def0b8bac314cbe29.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c2fa4511c541ecf1c1d7ca7a.webp"]},"山上椿芽|被吃逼":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c3d7f16e402dec17dd51ba54.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c3d7f16e402dec17dd51ba54.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c3d7f16e402dec17dd51ba54.webp"]},"山上椿芽|做爱":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c3d7f16e402dec17dd51ba54.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/5294a6231129414ae93ca0e6.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/63379587432953443bbe34cf.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/dc44994ce8e386ef3629ea6c.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/e90a903c919bcfe3bfce3c20.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/d97d85b20142e4fa3d2000e0.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/0660f334e43d86a03f7de0e4.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/6e7d1fa24b500f0410673fe3.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c3d7f16e402dec17dd51ba54.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/5294a6231129414ae93ca0e6.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/63379587432953443bbe34cf.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/dc44994ce8e386ef3629ea6c.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/0660f334e43d86a03f7de0e4.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/e9b419e192db10902f6e4d9d.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c3d7f16e402dec17dd51ba54.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/5294a6231129414ae93ca0e6.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/63379587432953443bbe34cf.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/dc44994ce8e386ef3629ea6c.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/e90a903c919bcfe3bfce3c20.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/d97d85b20142e4fa3d2000e0.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/0660f334e43d86a03f7de0e4.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/6e7d1fa24b500f0410673fe3.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/e9b419e192db10902f6e4d9d.webp"]},"春日久美子|被吃逼":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/309d7b24070e91d75360c68c.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/309d7b24070e91d75360c68c.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/743d83c04f2ad64d3f38d2b7.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/31a77eeb4f9f62d5715d2516.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/743d83c04f2ad64d3f38d2b7.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/31a77eeb4f9f62d5715d2516.webp"]},"春日久美子|做爱":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/309d7b24070e91d75360c68c.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/de37647cfdb9f2824010e750.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f5a152b3c1fc35b682ad7323.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/333de1b31d425f92f1b046a9.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/66e9fa4fe7bad2f20950f3b6.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/ff031965b95a8986b2f4525e.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/a47e79014d81a32ed11b649f.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/309d7b24070e91d75360c68c.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/743d83c04f2ad64d3f38d2b7.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/31a77eeb4f9f62d5715d2516.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/de37647cfdb9f2824010e750.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/77889706789737faa4e2fada.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f5a152b3c1fc35b682ad7323.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/80e67d37fd44076f853e0aae.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/2e6bd2e4d045b3570d5b4e09.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/333de1b31d425f92f1b046a9.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/af24e2ac1867304482a3d783.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/66e9fa4fe7bad2f20950f3b6.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f1bd91174d7eb34fcc4e5601.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/ff031965b95a8986b2f4525e.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/9a9fbcf3aa59989b31fa37ad.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/a47e79014d81a32ed11b649f.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/70567f4aa1b9a18316b0e151.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/743d83c04f2ad64d3f38d2b7.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/31a77eeb4f9f62d5715d2516.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/77889706789737faa4e2fada.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/80e67d37fd44076f853e0aae.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/2e6bd2e4d045b3570d5b4e09.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/af24e2ac1867304482a3d783.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f1bd91174d7eb34fcc4e5601.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/9a9fbcf3aa59989b31fa37ad.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/70567f4aa1b9a18316b0e151.webp"]},"春日葵|被吃逼":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/95c4ceb092f1105e2e61f591.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/95c4ceb092f1105e2e61f591.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/e2e2e1858204a62ab3f995b4.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/e2e2e1858204a62ab3f995b4.webp"]},"春日葵|做爱":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/95c4ceb092f1105e2e61f591.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/d8365017d1c1cb66eeb6db73.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/3f4d1485cf3bee68dcf9285c.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/1afca9adc06e8120017c2ed7.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/94ea578928374c98cb744e6c.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/4906637fc8bf53620aa94227.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/59ca8777298887eb26c8b8b9.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/95c4ceb092f1105e2e61f591.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/e2e2e1858204a62ab3f995b4.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/d8365017d1c1cb66eeb6db73.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/7d895c68d535ea009eb38dc7.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/3f4d1485cf3bee68dcf9285c.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/cbb7518aa9e7b98d2d7ab717.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/63e094cd1afbd35158ef4730.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/419d182439d946de70aecebb.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/1afca9adc06e8120017c2ed7.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/52b7c15f320b1a7f827ae0c4.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/94ea578928374c98cb744e6c.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/e145631a853b71d8e7fe9972.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/4906637fc8bf53620aa94227.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/804633152a39adfd16088645.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/59ca8777298887eb26c8b8b9.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f3e9dff3212b50421c9bde6b.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/e2e2e1858204a62ab3f995b4.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/7d895c68d535ea009eb38dc7.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/cbb7518aa9e7b98d2d7ab717.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/63e094cd1afbd35158ef4730.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/419d182439d946de70aecebb.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/52b7c15f320b1a7f827ae0c4.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/e145631a853b71d8e7fe9972.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/804633152a39adfd16088645.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f3e9dff3212b50421c9bde6b.webp"]},"月读澪|被吃逼":{"共用":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/a9db7214ae791b2a75ad81f4.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/a9db7214ae791b2a75ad81f4.webp"]},"月读澪|做爱":{"共用":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/a9db7214ae791b2a75ad81f4.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/4989f53359b7c8c77937fc58.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c21dc16e5cfba9bd8b2505c6.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/fd6f2f1f1d2c821e1aba7d7e.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/1ddede009dc40bbf1550d166.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f8be50b3dc1e5b6f6a5b3c74.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/a9db7214ae791b2a75ad81f4.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/4989f53359b7c8c77937fc58.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/c21dc16e5cfba9bd8b2505c6.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/fd6f2f1f1d2c821e1aba7d7e.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/1ddede009dc40bbf1550d166.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f8be50b3dc1e5b6f6a5b3c74.webp"]},"西村百花|被吃逼":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f3b40194995b43279b79fd56.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f3b40194995b43279b79fd56.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/0b3dff230cef275d9c9bac9d.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/0b3dff230cef275d9c9bac9d.webp"]},"西村百花|做爱":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f3b40194995b43279b79fd56.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/5d1e04bbe0eac6aedee5a0b4.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/182b8d8390eec32b4cc93bb6.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/4606fcb9d33ed8f07cb8ebdf.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/9b685a622a421e538b4f3a9a.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/825a01e3086d790c973ec541.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f3b40194995b43279b79fd56.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/0b3dff230cef275d9c9bac9d.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/5d1e04bbe0eac6aedee5a0b4.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/41eff5cd0634dc8a12832459.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/182b8d8390eec32b4cc93bb6.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/4606fcb9d33ed8f07cb8ebdf.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/e9879af2254ac1941dc237f3.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/903280d9d1e7bc033ff790c4.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/9b685a622a421e538b4f3a9a.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/2457ac2dc1b6bd0710a1f7e2.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/825a01e3086d790c973ec541.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/0b3dff230cef275d9c9bac9d.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/41eff5cd0634dc8a12832459.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/182b8d8390eec32b4cc93bb6.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/e9879af2254ac1941dc237f3.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/903280d9d1e7bc033ff790c4.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/2457ac2dc1b6bd0710a1f7e2.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/825a01e3086d790c973ec541.webp"]},"香本千玲|被吃逼":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/1f563407ec209ee063d1c620.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/1f563407ec209ee063d1c620.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/5fdd2c2d887fc264f5f0f17e.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/5fdd2c2d887fc264f5f0f17e.webp"]},"香本千玲|做爱":{"好感":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/1f563407ec209ee063d1c620.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/692513261f3b52495dee4097.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/b390dc049c7e8e42fe425d06.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/a03b1d32fe98bdf829ad77e4.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/3ed4881f9cdd45e3715dc619.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/fe54dd60de0a6460200ec45a.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/0a925334d579492559f3c4f4.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/1f563407ec209ee063d1c620.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/5fdd2c2d887fc264f5f0f17e.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/692513261f3b52495dee4097.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/d1d13cf27f0d54537e7ab8c5.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/b390dc049c7e8e42fe425d06.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/a03b1d32fe98bdf829ad77e4.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/ace756afee8bda778553cd2d.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/3ed4881f9cdd45e3715dc619.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/25478305b192c775801f4a6b.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/fe54dd60de0a6460200ec45a.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/4c882d465956172e14c88ec9.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/0a925334d579492559f3c4f4.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f49b31a38b9f5603e6fa0dcb.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/3aa2adbc92d90f3c7c1fd0c8.webp"],"恶堕":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/5fdd2c2d887fc264f5f0f17e.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/d1d13cf27f0d54537e7ab8c5.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/ace756afee8bda778553cd2d.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/25478305b192c775801f4a6b.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/4c882d465956172e14c88ec9.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/f49b31a38b9f5603e6fa0dcb.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/cd1b2a7d6552d0b93e88ea443844d1ab3cc11133/haru-v3/3aa2adbc92d90f3c7c1fd0c8.webp"]},"月读铃|足交":{"共用":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/99e98a2a37489348b19caa66.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/99e98a2a37489348b19caa66.webp"]},"月读铃|手交":{"共用":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/759b4c69e2f9fc6a3491122f.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/064f99a19b06abbb13d0df27.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/759b4c69e2f9fc6a3491122f.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/064f99a19b06abbb13d0df27.webp"]},"月读铃|口交":{"共用":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/cb9492536b606f974bc52bdc.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/934a3a69cd49eef89bed3cb4.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/cb9492536b606f974bc52bdc.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/934a3a69cd49eef89bed3cb4.webp"]},"黑川纱纪|足交":{"共用":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/3a04a66f14e7c8625cdbaed2.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/3a04a66f14e7c8625cdbaed2.webp"]},"黑川纱纪|口交":{"共用":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/6c96dc1a81a895d72f0ad3b6.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/6c96dc1a81a895d72f0ad3b6.webp"]},"月读铃|被吃逼":{"共用":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/c2297cb17e9dca4ea5bf1502.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/870f1970f01492712cb338eb.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/c2297cb17e9dca4ea5bf1502.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/870f1970f01492712cb338eb.webp"]},"月读铃|做爱":{"共用":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/c2297cb17e9dca4ea5bf1502.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/870f1970f01492712cb338eb.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/24b0f2f51a0d2b2f4f2f7074.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/7992dbb72b00926ce038ccf4.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/130a5c560e13f8b43b2b2372.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/e099691c55373650fddf6df9.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/7eec18ce6ea8d7608b27d929.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/1a393f7ea92a2e18856a3c6d.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/5a3177cc9a0459f7ce406800.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/ef07654de1e6ac0529738760.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/c2297cb17e9dca4ea5bf1502.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/870f1970f01492712cb338eb.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/24b0f2f51a0d2b2f4f2f7074.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/7992dbb72b00926ce038ccf4.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/130a5c560e13f8b43b2b2372.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/e099691c55373650fddf6df9.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/7eec18ce6ea8d7608b27d929.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/1a393f7ea92a2e18856a3c6d.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/5a3177cc9a0459f7ce406800.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/ef07654de1e6ac0529738760.webp"]},"黑川纱纪|被吃逼":{"共用":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/1050db848fdd650eb32242cc.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/1050db848fdd650eb32242cc.webp"]},"黑川纱纪|做爱":{"共用":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/1050db848fdd650eb32242cc.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/94214fcbc490cf8bd8841265.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/0255b7440fe3192de4c39cc2.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/f716227f59306a93b6527ed5.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/a666bffb33e20697fb859c5b.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/6fcc3c87c88cded9f5b22243.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/6f2e6671328562f394765a42.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/6577bf8571aa25fe213b4d2b.webp"],"双线":["https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/1050db848fdd650eb32242cc.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/94214fcbc490cf8bd8841265.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/0255b7440fe3192de4c39cc2.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/f716227f59306a93b6527ed5.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/a666bffb33e20697fb859c5b.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/6fcc3c87c88cded9f5b22243.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/6f2e6671328562f394765a42.webp","https://raw.githubusercontent.com/cesareborgia576-cloud/character-images/9d3d60292a94b0324db771330b19381ab913b73d/haru-v3/6577bf8571aa25fe213b4d2b.webp"]}});
TOP.__springArt=springArt;
TOP.__thRefreshSpringIlluUI=function(){try{var rd=(TOP&&TOP.document&&TOP.document.body)?TOP.document:doc();if(rd&&rd.getElementById("kxq-illumgr-mask"))openIlluManagerSpring();}catch(e){}try{state.lastSig="";render(true);}catch(e2){}};
window.addEventListener("pagehide",function(){if(TOP.__springArt===springArt){delete TOP.__springArt;delete TOP.__SPR_ILLU_POOLS;delete TOP.__thRefreshSpringIlluUI;}});
  var HOST_ID = 'haru-status-host';
  var STYLE_ID = 'haru-status-style';
  var MARK = 'data-haru-sb';
  var TABS = ['主角', '人物', '地点', '推演', '版本', '功能'];
  var state = { tab: 0, lastSig: '', busyUntil: 0, charsAbsentOpen: false, kusAbsentOpen: false };

  var CSS = ".th{--f-sans:\"Noto Sans SC\",\"Source Han Sans SC\",\"PingFang SC\",\"HarmonyOS Sans SC\",\"Microsoft YaHei UI\",\"Microsoft YaHei\",sans-serif;\n  --f-serif:\"Noto Serif SC\",\"Source Han Serif SC\",\"Songti SC\",\"Kaiti SC\",serif;\n  --rs:6px;--rm:10px;--rl:14px;position:relative;width:100%;font-family:var(--f-sans);font-size:13px;line-height:1.6;color:var(--ink);background:var(--bg-1);-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility}\n.th *{box-sizing:border-box}\n.th [hidden]{display:none !important}\n.no-anim .th *{animation:none !important}\n.th button{font-family:inherit}\n.th-white{\n  --bg-1:#fbf7ee;--bg-2:#fffdf7;--bg-3:#f4ecdb;--bg-4:#e9dfc8;\n  --line:#e2d4b7;--line-2:#cdb98e;--line-3:#b08a45;\n  --ink:#1a1610;--ink-2:#3a2f20;--muted:#6f5f47;--dim:#978769;\n  --acc:#8a6a2f;--acc-2:#6b4f1f;--acc-3:#b08a45;--acc-soft:rgba(176,138,69,.10);--acc-soft2:rgba(176,138,69,.20);\n  --btn-a:#d3b06a;--btn-b:#a8822f;--on-acc:#fffaf0;\n  --pink:#b4506f;--pink-soft:rgba(180,80,111,.12);--violet:#6a4aa8;--violet-soft:rgba(106,74,168,.12);--green:#3f7a4a;--green-soft:rgba(63,122,74,.12);\n  --shadow:inset 0 1px 0 rgba(255,255,255,.85),0 6px 18px rgba(96,74,30,.10);\n  --shadow-2:0 14px 34px rgba(70,50,20,.18);\n  --map-bg:#fbf7ee;--map-grid:rgba(138,106,47,.09);--map-edge:rgba(138,106,47,.36);--map-node:#fffdf7;--map-stroke:#8a6a2f;--map-lab:#3a2f20;\n  --tk-shadow:rgba(96,74,30,.18);\n  --sakura:#d98aa6;--sakura-in:#fff;--sakura-core:#c9a55a;\n  --tex:repeating-linear-gradient(0deg,rgba(120,90,40,.024) 0 1px,transparent 1px 3px),repeating-linear-gradient(90deg,rgba(120,90,40,.018) 0 1px,transparent 1px 4px);\n  border:1px solid var(--line-2)}\n.th-gold{\n  --bg-1:#111113;--bg-2:#18181b;--bg-3:#0c0c0e;--bg-4:#222125;\n  --line:rgba(212,176,106,.14);--line-2:rgba(212,176,106,.28);--line-3:rgba(212,176,106,.56);\n  --ink:#e8e4dc;--ink-2:#f6f3ec;--muted:#9e988e;--dim:#6f6a61;\n  --acc:#d4b06a;--acc-2:#ebd29c;--acc-3:#f8e8c4;--acc-soft:rgba(212,176,106,.075);--acc-soft2:rgba(212,176,106,.15);\n  --btn-a:#dec084;--btn-b:#b8924a;--on-acc:#17130b;\n  --pink:#e08ca6;--pink-soft:rgba(224,140,166,.14);--violet:#a792de;--violet-soft:rgba(167,146,222,.14);--green:#7ec99b;--green-soft:rgba(126,201,155,.12);\n  --shadow:inset 0 1px 0 rgba(255,255,255,.04),0 6px 20px rgba(0,0,0,.36);\n  --shadow-2:0 16px 40px rgba(0,0,0,.62);\n  --map-bg:#0d0d0f;--map-grid:rgba(212,176,106,.06);--map-edge:rgba(212,176,106,.34);--map-node:#18181b;--map-stroke:#d4b06a;--map-lab:#ebe6dc;\n  --tk-shadow:rgba(0,0,0,.55);\n  --sakura:#d4b06a;--sakura-in:#f8e8c4;--sakura-core:#ebd29c;\n  --tex:radial-gradient(95% 55% at 50% 0%,rgba(212,176,106,.08),transparent 72%);\n  border:1px solid var(--line-2)}\n\n/* ══════════════════════ 通用小框（两套主题共用结构） ══════════════════════ */\n@keyframes kIn{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:none}}\n@keyframes kGrow{from{transform:scaleX(0)}to{transform:scaleX(1)}}\n@keyframes kPop{0%{transform:scale(.4);opacity:0}70%{transform:scale(1.12)}100%{transform:scale(1);opacity:1}}\n@keyframes kRing{0%{transform:scale(.5);opacity:.95}100%{transform:scale(2.8);opacity:0}}\n@keyframes kLine{0%,100%{background-position:0% 50%}50%{background-position:100% 50%}}\n.th .k-anim{animation:kIn .36s cubic-bezier(.2,.7,.3,1) both;animation-delay:calc(var(--i,0)*45ms)}\n.th .k-ico{width:14px;height:14px;flex:0 0 auto;display:block}\n.th .k-sakura{display:block;flex:0 0 auto;color:var(--acc)}\n.th .k-card{border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2);box-shadow:var(--shadow)}\n.th .k-sect{display:flex;align-items:center;gap:9px;margin:0 0 9px;font-size:11.5px;font-weight:600;letter-spacing:.16em;color:var(--acc)}\n.th .k-sect b{font-family:var(--f-serif);font-size:13px;font-weight:600;letter-spacing:.06em;color:var(--acc-2)}\n.th .k-sect em{font-style:normal;font-size:11px;font-weight:500;letter-spacing:.04em;color:var(--dim)}\n.th .k-sect::after{content:\"\";flex:1;height:1px;background:linear-gradient(90deg,var(--line-2),transparent)}\n.th .k-sublabel{font-size:11px;font-weight:500;letter-spacing:.22em;color:var(--muted);margin:12px 0 7px;display:flex;align-items:center;gap:8px}\n.th .k-sublabel::before{content:\"\";width:5px;height:5px;background:var(--acc);transform:rotate(45deg);opacity:.7}\n.th .k-ver{display:grid;grid-template-columns:1fr 1fr;gap:10px}\n.th .k-opts{display:grid;grid-template-columns:1fr 1fr;gap:10px}\n.th .k-opts.is-stack{grid-template-columns:1fr}\n.th .k-arcs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}\n.th .k-opt{position:relative;display:flex;flex-direction:column;gap:3px;padding:11px 13px 12px;padding-right:32px;border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2);cursor:pointer;text-align:left;user-select:none;-webkit-user-select:none;transition:border-color .18s,background .18s,transform .18s,box-shadow .18s}\n.th .k-opt:hover{border-color:var(--line-3);transform:translateY(-1px);box-shadow:var(--shadow)}\n.th .k-opt:active{transform:translateY(0)}\n.th .k-opt.on{border-color:var(--line-3);background:linear-gradient(180deg,var(--acc-soft2),rgba(212,176,106,.03)),var(--bg-2);box-shadow:inset 0 1px 0 rgba(255,245,220,.08),var(--shadow)}\n.th .k-opt::after{content:\"\";position:absolute;right:10px;top:11px;width:14px;height:14px;border-radius:50%;border:1px solid var(--line-2);background:var(--bg-1);transition:border-color .18s,background .18s,box-shadow .18s}\n.th .k-opt.on::after{border-color:var(--acc);background:var(--acc);box-shadow:inset 0 0 0 3px var(--bg-2);animation:kPop .28s ease both}\n.th .k-opt-n{display:flex;align-items:center;gap:8px;font-size:13.5px;font-weight:600;letter-spacing:.04em;color:var(--ink-2);line-height:1.35}\n.th .k-opt-d{font-size:11.5px;font-weight:400;color:var(--muted);line-height:1.6}\n.th .k-seal{flex:0 0 auto;width:22px;height:22px;border-radius:5px;border:1px solid var(--line-2);background:var(--acc-soft);color:var(--acc-2);display:grid;place-items:center;font-family:var(--f-serif);font-size:12px;font-weight:600;line-height:1}\n.th .k-grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px 12px}\n.th .k-field{display:flex;flex-direction:column;gap:5px;min-width:0}\n.th .k-field>span{font-size:11px;font-weight:500;letter-spacing:.14em;color:var(--muted)}\n.th .k-in{width:100%;padding:9px 11px;border:1px solid var(--line);border-radius:var(--rs);background:var(--bg-3);color:var(--ink);font:inherit;font-size:12.5px;line-height:1.5;outline:none;transition:border-color .18s,box-shadow .18s,background .18s}\n.th .k-in:focus{border-color:var(--line-3);box-shadow:0 0 0 3px var(--acc-soft);background:var(--bg-2)}\n.th .k-in::placeholder{color:var(--dim)}\n.th textarea.k-in{min-height:96px;resize:vertical;line-height:1.75}\n.th .k-outline{margin-top:10px;display:grid;gap:7px}\n.th .k-tip{font-size:11px;color:var(--dim);line-height:1.65}\n.th .k-gal{display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px;border:1px solid var(--line-2);border-radius:var(--rm);background:linear-gradient(135deg,var(--acc-soft),transparent 72%);color:inherit;font-size:inherit;cursor:pointer;text-align:left;transition:border-color .18s,box-shadow .18s,transform .18s}\n.th .k-gal:hover{border-color:var(--line-3);box-shadow:var(--shadow);transform:translateY(-1px)}\n.th .k-gal-ico{flex:0 0 auto;width:34px;height:34px;border-radius:9px;display:grid;place-items:center;background:var(--bg-2);border:1px solid var(--line-2);color:var(--acc)}\n.th .k-gal-ico .k-ico{width:18px;height:18px}\n.th .k-gal-b{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:1px}\n.th .k-gal-t{font-size:12.5px;font-weight:600;color:var(--ink-2);letter-spacing:.04em}\n.th .k-gal-s{font-size:11px;color:var(--muted)}\n.th .k-gal-go{flex:0 0 auto;font-size:11px;font-weight:600;color:var(--acc-2);padding:5px 11px;border-radius:999px;border:1px solid var(--line-2);background:var(--bg-2);white-space:nowrap;transition:.18s}\n.th .k-gal:hover .k-gal-go{background:var(--acc-soft2);border-color:var(--line-3);color:var(--acc-3)}\n.th .k-actions{display:flex;gap:10px;padding:14px 18px 16px;border-top:1px solid var(--line);background:rgba(255,255,255,.018)}\n.th .k-btn{appearance:none;border:1px solid var(--line-2);background:var(--bg-1);color:var(--ink-2);font-size:13px;font-weight:600;letter-spacing:.18em;padding:10px 18px;border-radius:var(--rm);cursor:pointer;transition:transform .16s,box-shadow .16s,border-color .16s,background .16s,color .16s}\n.th .k-btn:hover{border-color:var(--line-3);transform:translateY(-1px);box-shadow:var(--shadow)}\n.th .k-btn:active{transform:translateY(0) scale(.99)}\n.th .k-btn-primary{flex:2;position:relative;overflow:hidden;color:var(--on-acc);border-color:var(--btn-b);background:linear-gradient(180deg,var(--btn-a),var(--btn-b));box-shadow:0 6px 18px var(--acc-soft2),inset 0 1px 0 rgba(255,255,255,.35)}\n.th .k-btn-primary:hover{filter:brightness(1.05);box-shadow:0 10px 24px var(--acc-soft2),inset 0 1px 0 rgba(255,255,255,.35)}\n.th-gold .k-btn-primary{color:var(--acc-3);border:1px solid rgba(212,176,106,.58);background:linear-gradient(180deg,rgba(212,176,106,.22) 0%,rgba(168,130,64,.10) 100%),#171615;box-shadow:inset 0 1px 0 rgba(255,246,224,.18),0 6px 20px rgba(0,0,0,.42)}\n.th-gold .k-btn-primary:hover{filter:none;color:#fffaf0;border-color:var(--acc-2);background:linear-gradient(180deg,rgba(212,176,106,.32) 0%,rgba(168,130,64,.16) 100%),#1c1a18;box-shadow:inset 0 1px 0 rgba(255,248,230,.28),0 8px 24px rgba(0,0,0,.5),0 0 18px rgba(212,176,106,.16)}\n.th .k-btn-ghost{flex:1}\n.th .k-btn:disabled{opacity:.42;cursor:not-allowed;transform:none;box-shadow:none}\n.th .k-row span em{font-style:normal}\n.th .k-btn-xl{display:inline-flex;align-items:center;justify-content:center;text-align:center;padding:11px 50px;font-size:13.5px;font-weight:600;letter-spacing:.32em;text-indent:.32em}\n.th .k-chip{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;border:1px solid var(--line);background:var(--bg-2);font-size:10.5px;color:var(--ink);white-space:nowrap;line-height:1.55}\n.th .k-chip i{font-style:normal;font-size:9.5px;color:var(--dim);letter-spacing:.08em}\n.th .k-chip b{color:var(--acc-2);font-weight:600}\n.th .k-chip .k-ico{width:12px;height:12px;color:var(--acc)}\n.th .k-tag{display:inline-flex;align-items:baseline;gap:5px;padding:2px 8px;border-radius:var(--rs);border:1px solid var(--line);background:rgba(255,255,255,.032);font-size:11px;color:var(--ink);line-height:1.65}\n.th-white .k-tag{background:var(--acc-soft)}\n.th .k-tag i{font-style:normal;font-size:9.5px;color:var(--dim);letter-spacing:.06em}\n.th .k-pill{display:inline-flex;align-items:center;gap:4px;padding:2px 9px;border-radius:999px;font-size:10px;font-weight:600;letter-spacing:.06em;border:1px solid var(--green);color:var(--green);background:var(--green-soft);white-space:nowrap}\n.th .k-pill.is-off{border-color:var(--line-2);color:var(--dim);background:transparent}\n.th .k-bar{position:relative;height:7px;border-radius:999px;background:var(--bg-4);border:1px solid var(--line);overflow:hidden}\n.th .k-bar i{position:absolute;inset:0 auto 0 0;border-radius:999px;background:linear-gradient(90deg,var(--acc),var(--acc-3));transform-origin:left center;animation:kGrow .7s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i,0)*70ms + 90ms)}\n.th .k-bar.is-pink i{background:linear-gradient(90deg,color-mix(in srgb,var(--pink) 62%,#000),var(--pink))}\n.th .k-bar.is-violet i{background:linear-gradient(90deg,color-mix(in srgb,var(--violet) 62%,#000),var(--violet))}\n.th .k-bar.is-green i{background:linear-gradient(90deg,color-mix(in srgb,var(--green) 62%,#000),var(--green))}\n.th .k-metric-h{display:flex;align-items:baseline;justify-content:space-between;margin-bottom:4px;gap:6px}\n.th .k-metric-h span{font-size:11px;font-weight:500;color:var(--muted);letter-spacing:.08em}\n.th .k-metric-h b{font-size:13px;font-weight:600;color:var(--ink-2);font-variant-numeric:tabular-nums}\n.th .k-quote{padding:8px 12px;border-left:2px solid var(--line-3);background:rgba(212,176,106,.055);border-radius:0 var(--rs) var(--rs) 0;font-size:12px;line-height:1.72;color:var(--ink)}\n.th .k-foot{font-size:11px;color:var(--muted);line-height:1.6;display:flex;gap:7px;align-items:baseline}\n.th .k-foot::before{content:\"\";flex:0 0 auto;width:4px;height:4px;border-radius:50%;background:var(--line-3);transform:translateY(-2px)}\n.th .k-cell{padding:10px 12px;border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2);box-shadow:var(--shadow);display:grid;gap:4px;align-content:start;min-width:0}\n.th .k-k{font-size:11px;font-weight:500;letter-spacing:.08em;color:var(--muted)}\n.th .k-v{font-size:14px;font-weight:600;color:var(--ink-2);font-variant-numeric:tabular-nums;line-height:1.35;word-break:break-all}\n.th .k-v small{font-size:10.5px;font-weight:600;color:var(--dim)}\n.th .k-rows{border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2);overflow:hidden;box-shadow:var(--shadow)}\n.th .k-row{display:flex;align-items:center;gap:12px;padding:9px 13px;border-bottom:1px solid var(--line)}\n.th .k-row:last-child{border-bottom:0}\n.th .k-row b{flex:0 0 auto;min-width:66px;font-size:11.5px;font-weight:500;letter-spacing:.1em;color:var(--muted)}\n.th .k-row span{flex:1 1 auto;text-align:right;font-size:12.5px;font-weight:600;color:var(--ink-2);font-variant-numeric:tabular-nums}\n.th .k-badge{display:inline-flex;align-items:center;gap:5px;padding:2px 9px;border-radius:999px;border:1px solid var(--line-2);background:var(--acc-soft);color:var(--acc-2);font-size:11px;font-weight:600;letter-spacing:.04em}\n.th .k-mini{appearance:none;margin-left:auto;padding:2px 10px;border-radius:999px;border:1px solid var(--line-2);background:var(--bg-1);color:var(--acc-2);font-size:10.5px;font-weight:600;letter-spacing:.08em;cursor:pointer;transition:.16s}\n.th .k-mini:hover{border-color:var(--line-3);background:var(--acc-soft2);color:var(--acc-3)}\n.th .k-empty{padding:18px 8px;text-align:center;font-size:11.5px;color:var(--dim);border:0;background:var(--acc-soft);border-radius:var(--rm)}\n.th .k-fn{appearance:none;display:flex;align-items:center;gap:9px;width:100%;padding:9px 10px;border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2);color:var(--ink-2);font-size:12.5px;font-weight:600;letter-spacing:.04em;white-space:nowrap;cursor:pointer;text-align:left;transition:border-color .18s,transform .18s,box-shadow .18s}\n.th .k-fn:hover{border-color:var(--line-3);transform:translateY(-1px);box-shadow:var(--shadow)}\n.th .k-fn:active{transform:translateY(0) scale(.99)}\n.th .k-fn-r{margin-left:auto;display:inline-flex;align-items:center;gap:7px}\n.th .k-fn-st{font-size:11px;font-weight:600;color:var(--dim);white-space:nowrap}\n.th .k-fn.is-on .k-fn-st{color:var(--green)}\n.th .k-sw{position:relative;flex:0 0 auto;width:30px;height:16px;border-radius:999px;background:var(--bg-4);border:1px solid var(--line-2);transition:background .2s,border-color .2s}\n.th .k-sw::after{content:\"\";position:absolute;top:1px;left:1px;width:12px;height:12px;border-radius:50%;background:var(--dim);transition:left .2s,background .2s}\n.th .is-on>.k-sw,.th .k-fn.is-on .k-sw{background:var(--acc);border-color:var(--acc)}\n.th .is-on>.k-sw::after,.th .k-fn.is-on .k-sw::after{left:15px;background:var(--on-acc)}\n.th .k-step{display:flex;align-items:center;gap:8px;padding:7px 9px 7px 11px;border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2)}\n.th .k-step>span{font-size:12px;font-weight:500;color:var(--muted);letter-spacing:.04em;white-space:nowrap}\n.th .k-step-ctl{margin-left:auto;display:inline-flex;align-items:center;border:1px solid var(--line-2);border-radius:999px;overflow:hidden;background:var(--bg-3)}\n.th .k-step-ctl button{appearance:none;border:0;background:transparent;color:var(--acc);width:25px;height:22px;font-size:14px;font-weight:600;cursor:pointer;line-height:1;transition:background .15s}\n.th .k-step-ctl button:hover{background:var(--acc-soft2)}\n.th .k-step-ctl b{min-width:46px;text-align:center;font-size:11.5px;font-weight:600;color:var(--ink-2);font-variant-numeric:tabular-nums}\n.th .k-toast{position:absolute;left:50%;bottom:20px;transform:translate(-50%,14px);max-width:88%;padding:9px 18px;border-radius:10px;background:var(--ink);color:var(--bg-1);font-size:12px;font-weight:600;letter-spacing:.04em;line-height:1.5;opacity:0;pointer-events:none;transition:opacity .26s,transform .26s;z-index:30;box-shadow:var(--shadow-2);text-align:center}\n.th .k-toast.show{opacity:1;transform:translate(-50%,0)}\n.th .sb-page{display:grid;gap:12px}\n\n/* 地图小框（两套主题各自配色） */\n.th .k-map{position:relative;height:var(--map-h,300px);border:1px solid var(--line);border-radius:var(--rm);overflow:hidden;background-color:var(--map-bg);background-image:linear-gradient(var(--map-grid) 1px,transparent 1px),linear-gradient(90deg,var(--map-grid) 1px,transparent 1px);background-size:20px 20px}\n.th .k-map svg{position:absolute;inset:0;width:100%;height:100%;transition:transform .35s cubic-bezier(.2,.8,.2,1);transform-origin:center center}\n.th .k-map-tools{position:absolute;right:8px;top:8px;display:grid;gap:5px;z-index:2}\n.th .k-map-tools button{appearance:none;width:26px;height:26px;border-radius:8px;border:1px solid var(--line-2);background:var(--bg-2);color:var(--acc);font-size:13px;font-weight:600;cursor:pointer;display:grid;place-items:center;box-shadow:var(--shadow);transition:.15s}\n.th .k-map-tools button:hover{border-color:var(--line-3);background:var(--acc-soft2)}\n.th .k-map-edge{stroke:var(--map-edge);stroke-width:1.3;fill:none}\n.th .k-map-node{fill:var(--map-node);stroke:var(--map-stroke);stroke-width:1.4}\n.th .k-map-lab{font-size:12px;fill:var(--map-lab);text-anchor:middle;font-weight:600}\n.th .k-map-here{fill:var(--acc);stroke:var(--map-bg);stroke-width:1.5}\n.th .k-map-ring{fill:none;stroke:var(--acc);stroke-width:1.4;transform-box:fill-box;transform-origin:center;animation:kRing 2.2s ease-out infinite}\n/* 推演面板小框 */\n.th .k-ded{display:grid;gap:10px}\n.th .k-ded-h{display:flex;align-items:center;gap:8px;padding:7px 11px;border-left:2px solid var(--line-3);background:linear-gradient(90deg,var(--acc-soft2),transparent);border-radius:0 var(--rs) var(--rs) 0;font-size:12px;font-weight:600;letter-spacing:.14em;color:var(--acc-2)}\n.th .k-ded-p{margin:0;font-size:11.5px;color:var(--muted);line-height:1.75}\n.th .k-ded-card{border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2);padding:10px 12px;display:grid;gap:8px}\n.th .k-ded-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}\n.th .k-ded-row>.k-lab{flex:0 0 auto;min-width:30px;font-size:11px;color:var(--muted)}\n.th .k-ded-row .k-in{flex:1 1 130px;padding:6px 9px;font-size:11.5px}\n.th .k-ded-row .k-in.k-in-num{flex:0 0 auto;width:76px}\n.th .k-check{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;color:var(--ink-2);cursor:pointer;user-select:none;-webkit-user-select:none}\n.th .k-check i{width:14px;height:14px;border-radius:4px;border:1px solid var(--line-2);background:var(--bg-3);display:inline-grid;place-items:center;font-style:normal;font-size:9px;line-height:1;color:transparent;transition:.15s}\n.th .k-check.is-on i{background:var(--acc);border-color:var(--acc);color:var(--on-acc)}\n.th .k-ded-out{border:1px solid var(--line);border-radius:var(--rs);padding:9px 11px;font-size:11.5px;color:var(--dim);line-height:1.7;background:var(--bg-3)}\n.th .k-btn-row{display:flex;gap:7px;flex-wrap:wrap}\n.th .k-btn-s{appearance:none;padding:6px 12px;border-radius:var(--rs);border:1px solid var(--line-2);background:var(--bg-3);color:var(--ink-2);font-size:11.5px;font-weight:600;letter-spacing:.04em;cursor:pointer;transition:.16s}\n.th .k-btn-s:hover{border-color:var(--line-3);color:var(--acc-2)}\n.th .k-btn-s.is-primary{border-color:var(--btn-b);background:linear-gradient(180deg,var(--btn-a),var(--btn-b));color:var(--on-acc);font-weight:600}\n/* 人物卡内部（方案 1/2/3 共用） */\n.th .k-ch-h{display:flex;align-items:center;gap:8px}\n.th .k-ch-n{font-family:var(--f-serif);font-size:15.5px;font-weight:600;letter-spacing:.06em;color:var(--ink-2);line-height:1.25}\n.th .k-ch-tags{display:flex;flex-wrap:wrap;align-items:center;gap:5px}\n.th .k-ch-bars{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}\n.th .k-item{position:relative;padding:9px 44px 9px 11px;display:grid;gap:2px;border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2);box-shadow:var(--shadow)}\n.th .k-item-n{font-size:12.5px;font-weight:600;color:var(--ink-2)}\n.th .k-item-d{font-size:10.5px;color:var(--muted);line-height:1.5}\n.th .k-item-q{position:absolute;right:9px;top:9px;font-size:10.5px;font-weight:600;color:var(--acc);border:1px solid var(--line-2);border-radius:999px;padding:1px 7px;background:var(--bg-3);font-variant-numeric:tabular-nums}\n/* ══════════════════════ 状态栏 · 方案 1「金线卷宗」 ══════════════════════ */\n.s1{background:var(--bg-1)}\n.s1-tabs{position:relative;display:flex;gap:2px;padding:8px 10px 0;border-bottom:1px solid var(--line);background:linear-gradient(180deg,rgba(255,255,255,.022),transparent),var(--bg-1);overflow-x:auto;scrollbar-width:none}\n.s1-tabs::-webkit-scrollbar{display:none}\n.s1-tab{appearance:none;border:0;background:transparent;position:relative;display:inline-flex;align-items:center;gap:6px;padding:9px 14px 11px;font-size:13px;font-weight:500;letter-spacing:.1em;color:var(--muted);cursor:pointer;white-space:nowrap;border-radius:var(--rs) var(--rs) 0 0;transition:color .18s,background .18s}\n.s1-tab:hover{color:var(--ink-2);background:var(--acc-soft)}\n.s1-tab.is-on{color:var(--acc-2);font-weight:600}\n.s1-tab .k-ico{width:15px;height:15px;opacity:.7;transition:opacity .18s}\n.s1-tab.is-on .k-ico{opacity:1}\n.s1-ind{position:absolute;left:0;bottom:-1px;height:2px;width:40px;background:linear-gradient(90deg,transparent,var(--acc) 18%,var(--acc-3) 50%,var(--acc) 82%,transparent);border-radius:2px;pointer-events:none;transition:transform .3s cubic-bezier(.2,.8,.2,1),width .3s cubic-bezier(.2,.8,.2,1)}\n.s1-body{padding:14px}\n.s1-id{display:flex;gap:14px;align-items:center;padding:14px 15px}\n.s1-ava{flex:0 0 auto;width:58px;height:58px;border-radius:14px;display:grid;place-items:center;font-family:var(--f-serif);font-size:25px;font-weight:700;color:var(--acc-2);background:linear-gradient(160deg,var(--acc-soft2),var(--acc-soft));border:1px solid var(--line-2)}\n.s1-id-main{min-width:0;flex:1}\n.s1-name{font-family:var(--f-serif);font-size:19px;font-weight:700;letter-spacing:.1em;color:var(--ink-2);line-height:1.2}\n.s1-sub{font-size:11.5px;color:var(--muted);margin-top:3px}\n.s1-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}\n.s1-stats{display:grid;grid-template-columns:1.2fr 1fr .8fr;gap:10px}\n.s1-bag{display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:8px}\n.s1-ch{display:grid;grid-template-columns:92px 1fr}\n.s1-ch-side{padding:12px 10px;display:grid;gap:8px;justify-items:center;align-content:start;border-right:1px solid var(--line);background:transparent}\n.s1-ch-ava{width:64px;height:82px;border-radius:8px;display:grid;place-items:center;font-family:var(--f-serif);font-size:24px;font-weight:700;color:var(--acc-2);background:transparent;border:0}\n.s1-ch-main{padding:12px 14px;display:grid;gap:9px;align-content:start;min-width:0}\n.s1-fn{display:grid;grid-template-columns:repeat(auto-fill,minmax(138px,1fr));gap:8px}\n.s1-fn.is-2{grid-template-columns:1fr 1fr}\n.s1-scale{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}\n@container (max-width:620px){\n  .s1-stats{grid-template-columns:1fr 1fr}\n  .s1-stats> :first-child{grid-column:1/-1}\n  .s1-scale{grid-template-columns:1fr}\n  .s1-ch{grid-template-columns:74px 1fr}\n  .s1-ch-ava{width:54px;height:70px}\n}\n@container (max-width:440px){\n  .s1-body{padding:12px}\n  .th .k-ch-bars{grid-template-columns:1fr;gap:7px}\n  .s1-id{padding:12px}\n  .s1-tab{padding:8px 8px 10px;gap:5px;font-size:12px;letter-spacing:.06em}\n}\n/* ══════════════════════ 氛围层：纸纹 / 金尘 / 顶线 / 落樱 ══════════════════════ */\n.oa,.ob,.oc,.s1,.s2,.s3,.s4{background-color:var(--bg-1);background-image:var(--tex)}\n.sb{position:relative}\n.s1-id{position:relative}\n.oa-cover>*{position:relative;z-index:1}\n.oa-cover>.oa-petals,.oa-cover>.oa-wm{position:absolute;z-index:0}\n.oa-petals{inset:0;overflow:hidden;pointer-events:none}\n.oa-petal{position:absolute;top:-24px;border-radius:70% 0 70% 0;background:var(--sakura);opacity:0;animation:kPetal linear infinite}\n.oa-wm{right:-56px;bottom:-64px;opacity:.07;transform:rotate(-14deg);pointer-events:none}\n.oa-wm .k-sakura{width:300px;height:300px}\n\n/* 运行环境适配：酒馆楼层内、两套主题、固定高度滚动 */\n#haru-status-host{position:relative;margin:10px 0 6px;width:100%;box-sizing:border-box;height:420px !important;min-height:420px !important;max-height:420px !important;overflow:hidden;border-radius:14px;padding:0;background:transparent;border:0;box-shadow:none;font-family:\"Noto Sans SC\",\"Source Han Sans SC\",\"PingFang SC\",\"HarmonyOS Sans SC\",\"Microsoft YaHei UI\",\"Microsoft YaHei\",sans-serif;-webkit-font-smoothing:antialiased;color:var(--ink,#f0e6d2)}\n#haru-status-host .th{--f-sans:\"Noto Sans SC\",\"Source Han Sans SC\",\"PingFang SC\",\"HarmonyOS Sans SC\",\"Microsoft YaHei UI\",\"Microsoft YaHei\",sans-serif;--f-serif:\"Noto Serif SC\",\"Source Han Serif SC\",\"Songti SC\",\"Kaiti SC\",serif;font-family:var(--f-sans);-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility;container-type:inline-size;height:100%;display:flex;flex-direction:column;border-radius:14px;overflow:hidden;box-shadow:0 14px 36px rgba(0,0,0,.44);text-align:left;line-height:1.6}\n#haru-status-host .th.sb.s1{height:100%;display:flex;flex-direction:column;min-height:0}\n#haru-status-host .s1-tabs{flex:0 0 auto}\n#haru-status-host .s1-body{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden}\n#haru-status-host .s1-body.is-map{overflow:hidden;padding:0;display:flex;flex-direction:column}\n#haru-status-host .s1-body.is-map .sb-page{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}\n#haru-status-host .s1-body.is-map .hb-map-page{flex:1 1 auto;min-height:0;width:100%;height:auto;margin:0;overflow:hidden;background:transparent;position:relative}\n#haru-status-host .th .k-metric{display:grid;gap:0;min-width:0}\n#haru-status-host .th .s1-ch-ava{overflow:hidden}\n#haru-status-host .th .s1-ch-ava img{width:100%;height:100%;object-fit:cover;display:block;background:transparent !important;border:0 !important;border-radius:0}\n#haru-status-host .th .k-fn[data-hb-act].is-off{opacity:.72}\n#haru-status-host .th .k-fn[data-hb-act].is-off .k-fn-st{color:var(--dim)}\n#haru-status-host .th .k-gal{color:var(--ink-2)}\n#haru-status-host .th button{text-shadow:none}\n#haru-status-host .th .hb-empty{padding:18px 8px;text-align:center;font-size:11.5px;color:var(--dim);border:0;background:var(--acc-soft);border-radius:var(--rm)}\n#haru-status-host .s1-tab.hb-new{color:#ff5f5f !important;text-shadow:0 0 7px rgba(255,70,70,.95),0 0 14px rgba(255,40,40,.55) !important;animation:hbNewGlow 1.5s ease-in-out infinite}\n#haru-status-host .s1-tab.hb-new.is-on{color:#ff5f5f !important}\n@keyframes hbNewGlow{0%,100%{filter:drop-shadow(0 0 1px rgba(255,60,60,.5))}50%{filter:drop-shadow(0 0 6px rgba(255,60,60,.95))}}\nbody.haru-skin-white #haru-status-host .th{\n  --bg-1:#fbf7ee;--bg-2:#fffdf7;--bg-3:#f4ecdb;--bg-4:#e9dfc8;\n  --line:#e2d4b7;--line-2:#cdb98e;--line-3:#b08a45;\n  --ink:#1a1610;--ink-2:#3a2f20;--muted:#6f5f47;--dim:#978769;\n  --acc:#8a6a2f;--acc-2:#6b4f1f;--acc-3:#b08a45;--acc-soft:rgba(176,138,69,.10);--acc-soft2:rgba(176,138,69,.20);\n  --btn-a:#d3b06a;--btn-b:#a8822f;--on-acc:#fffaf0;\n  --pink:#b4506f;--pink-soft:rgba(180,80,111,.12);--violet:#6a4aa8;--violet-soft:rgba(106,74,168,.12);--green:#3f7a4a;--green-soft:rgba(63,122,74,.12);\n  --shadow:inset 0 1px 0 rgba(255,255,255,.85),0 6px 18px rgba(96,74,30,.10);\n  --shadow-2:0 14px 34px rgba(70,50,20,.18);\n  --map-bg:#fbf7ee;--map-grid:rgba(138,106,47,.09);--map-edge:rgba(138,106,47,.36);--map-node:#fffdf7;--map-stroke:#8a6a2f;--map-lab:#3a2f20;\n  --tk-shadow:rgba(96,74,30,.18);\n  --sakura:#d98aa6;--sakura-in:#fff;--sakura-core:#c9a55a;\n  --tex:repeating-linear-gradient(0deg,rgba(120,90,40,.024) 0 1px,transparent 1px 3px),repeating-linear-gradient(90deg,rgba(120,90,40,.018) 0 1px,transparent 1px 4px);\n  border:1px solid var(--line-2)}\nbody.haru-skin-white #haru-status-host .th.sb.s1{box-shadow:0 14px 34px rgba(70,50,20,.18)}\nbody.haru-skin-white #chat .mes #haru-status-host{background:transparent !important;border:0 !important;box-shadow:none !important;padding:0 !important;border-radius:14px !important;color:var(--ink) !important}\nbody.haru-skin-white #haru-status-host .s1-tab.hb-new{color:#b3261e !important;text-shadow:0 0 6px rgba(179,38,30,.45) !important}\n\nbody.haru-skin-white #haru-status-host .th .k-tag{background:var(--acc-soft)}\nbody.haru-skin-white #haru-status-host .s1-tabs{background:linear-gradient(180deg,var(--bg-2),var(--bg-1))}";
  CSS += [
    '#haru-status-host .s1-prefs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}',
    '@container(max-width:520px){#haru-status-host .s1-prefs{grid-template-columns:minmax(0,1fr)}}',
    '#haru-status-host .s1-prefs .k-fn{min-height:44px}',
    '#haru-status-host .k-pref{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:3px 4px 3px 10px;border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2);color:var(--ink-2);font-size:12.5px;font-weight:600;letter-spacing:.04em}',
    '#haru-status-host .k-pref-label{display:flex;align-items:center;gap:9px;white-space:nowrap}',
    '#haru-status-host .k-pref-pair{display:grid;grid-template-columns:1fr 1fr;gap:2px;flex:0 1 156px;padding:2px;border-radius:8px;background:var(--bg-1);box-shadow:inset 0 0 0 1px var(--line-2)}',
    '#haru-status-host .k-pref-pair button{appearance:none;display:flex;align-items:center;justify-content:center;gap:5px;min-width:54px;min-height:34px;padding:0 5px;margin:0;border:0;border-radius:6px;cursor:pointer;font:inherit;letter-spacing:inherit;color:var(--ink-2);background:transparent;white-space:nowrap}',
    '#haru-status-host .k-pref-pair button[aria-pressed="true"]{background:rgba(212,176,106,.20);color:var(--acc-2);box-shadow:inset 0 0 0 1px rgba(212,176,106,.50)}',
    'body.haru-skin-white #haru-status-host .k-pref-pair button[aria-pressed="true"]{background:#745325;color:#fffaf0;box-shadow:none}',
    '#haru-status-host .k-pref-pair button[aria-pressed="true"]::before{content:"";width:9px;height:5px;border:solid currentColor;border-width:0 0 2px 2px;transform:translateY(-1px) rotate(-45deg)}',
    '#haru-status-host .k-pref-pair button:focus-visible{outline:2px solid var(--ink);outline-offset:1px}',
    '@media(hover:hover){#haru-status-host .k-pref-pair button[aria-pressed="false"]:hover{background:var(--acc-soft2)}}',
    '@media(pointer:coarse){#haru-status-host .k-pref-pair button{min-height:44px}}',
    '@container(max-width:248px){#haru-status-host .k-pref-label .k-seal{display:none}}'
  ].join('\n');
  /* ★ 2026-12-25：主角页新布局（图 5 线框）：左上大头像 + 右上 3 条横向固定标签栏；左下背包框 + 右下 2x2 四宫格固定标签框 */
  CSS += [
    '#haru-status-host .th .k-gal{border:1px solid var(--line-2)}',
    '#haru-status-host .th .k-row{border-bottom:1px solid var(--line)}',
    '#haru-status-host .th .k-row:last-child{border-bottom:0}',
    '#haru-status-host .th .k-empty{border:0;background:var(--acc-soft)}',
    '#haru-status-host .th .k-ded-out{border:1px solid var(--line)}',
    '#haru-status-host .s1-m-layout{display:grid;gap:10px}',
    '#haru-status-host .s1-m-top{display:grid;grid-template-columns:158px minmax(0,1fr);gap:12px;align-items:stretch}',
    '#haru-status-host .s1-ava-lg{position:relative;width:158px;height:auto;min-height:158px;align-self:stretch;border-radius:var(--rm);border:1px solid var(--line-2);background:linear-gradient(165deg,rgba(212,176,106,.11),var(--bg-2) 58%,var(--bg-3));box-shadow:var(--shadow);overflow:hidden;display:grid;place-items:center}',
    '#haru-status-host .s1-ava-ph{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;user-select:none}',
    '#haru-status-host .s1-ava-sil{fill:rgba(212,176,106,.16);stroke:var(--line-2);stroke-width:1.5}',
    '#haru-status-host .s1-ava-q{fill:none;stroke:var(--acc-2);stroke-width:5.2;stroke-linecap:round;stroke-linejoin:round}',
    '#haru-status-host .s1-ava-qd{fill:var(--acc-2)}',
    'body.haru-skin-white #haru-status-host .s1-ava-sil{fill:rgba(138,106,47,.18);stroke:var(--line-3)}',
    '#haru-status-host .s1-ava-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:top center;display:block}',
    '#haru-status-host .s1-ava-col{display:flex;flex-direction:column;gap:6px;width:158px;min-width:0}',
    '#haru-status-host .s1-ava-col .s1-ava-lg{flex:1 1 auto;width:100%;min-height:132px}',
    '#haru-status-host .s1-ava-acts{display:flex;gap:5px;width:100%}',
    '#haru-status-host .s1-ava-btn{appearance:none;flex:1 1 0;min-width:0;padding:5px 6px;border:1px solid var(--line-2);border-radius:var(--rs);background:var(--bg-2);color:var(--acc-2);font-size:11.5px;font-weight:600;letter-spacing:.04em;cursor:pointer;text-align:center;white-space:nowrap;transition:border-color .16s,background .16s,color .16s}',
    '#haru-status-host .s1-ava-btn:hover{border-color:var(--line-3);background:var(--acc-soft2);color:var(--acc-3)}',
    '#haru-status-host .s1-ava-btn.is-del{flex:0 0 auto;padding:5px 8px;color:var(--muted);border-color:var(--line)}',
    '#haru-status-host .s1-ava-btn.is-del:hover{color:var(--pink);border-color:var(--pink);background:var(--pink-soft)}',
    '#haru-status-host .s1-fold-btn{appearance:none;display:flex;align-items:center;justify-content:center;width:100%;padding:9px 14px;border:1px solid var(--line-2);border-radius:var(--rm);background:var(--bg-2);color:var(--acc-2);font-size:12.5px;font-weight:600;letter-spacing:.08em;cursor:pointer;text-align:center;transition:border-color .16s,background .16s,color .16s}',
    '#haru-status-host .s1-fold-btn:hover{border-color:var(--line-3);background:var(--acc-soft2);color:var(--acc-3)}',
    '#haru-status-host .s1-fold-btn::before,#haru-status-host .s1-fold-btn::after{content:none !important;display:none !important}',
    '#haru-status-host .s1-m-bars{display:flex;flex-direction:column;gap:8px;min-width:0}',
    '#haru-status-host .s1-m-bars>.s1-m-bar{flex:1 1 auto}',
    '#haru-status-host .s1-m-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 13px;border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2);box-shadow:var(--shadow);min-width:0}',
    '#haru-status-host .s1-m-bar.is-energy{flex-direction:column;align-items:stretch;justify-content:center;gap:6px}',
    '#haru-status-host .s1-m-bar.is-energy .k-bar{height:8px;background:var(--bg-3);box-shadow:inset 0 1px 2px rgba(0,0,0,.18)}',
    'body.haru-skin-white #haru-status-host .s1-m-bar.is-energy .k-bar{box-shadow:inset 0 1px 2px rgba(96,74,30,.09)}',
    '#haru-status-host .s1-m-bar-l{display:flex;align-items:center;gap:10px;min-width:0;overflow:hidden}',
    '#haru-status-host .s1-m-bar-r{flex:0 0 auto;text-align:right;font-size:13.5px;font-weight:600;letter-spacing:.02em;color:var(--ink-2);font-variant-numeric:tabular-nums;white-space:nowrap}',
    '#haru-status-host .s1-m-lbl{flex:0 0 auto;font-size:11px;font-weight:500;letter-spacing:.08em;color:var(--muted);white-space:nowrap}',
    '#haru-status-host .s1-m-name{position:relative;padding-left:10px;font-family:var(--f-serif);font-size:17px;font-weight:600;letter-spacing:.06em;color:var(--ink-2);line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#haru-status-host .s1-m-name::before{content:"";position:absolute;left:0;top:50%;transform:translateY(-50%);width:1px;height:13px;background:var(--line-2)}',
    '#haru-status-host .s1-m-sub{font-size:11.5px;font-weight:400;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#haru-status-host .s1-m-arc{display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:999px;border:1px solid var(--line-2);background:var(--acc-soft);font-size:11px;font-weight:500;letter-spacing:.04em;color:var(--muted);white-space:nowrap;line-height:1.4}',
    '#haru-status-host .s1-m-arc b{color:var(--acc-2);font-weight:700;margin-left:1px}',
    '#haru-status-host .s1-m-arc .k-ico{width:11px;height:11px;color:var(--acc)}',
    '#haru-status-host .s1-m-bot{display:grid;grid-template-columns:1.08fr 1fr;gap:12px;align-items:stretch;min-height:164px}',
    '#haru-status-host .s1-bag-box{border:1px solid var(--line);border-radius:var(--rm);background:var(--bg-2);box-shadow:var(--shadow);padding:10px 13px;display:flex;flex-direction:column;gap:6px;min-width:0;min-height:164px}',
    '#haru-status-host .s1-bag-head{display:flex;align-items:center;justify-content:space-between;padding-bottom:7px;border-bottom:1px solid var(--line)}',
    '#haru-status-host .s1-bag-head b{font-family:var(--f-serif);font-size:13.5px;font-weight:600;letter-spacing:.08em;color:var(--acc-2);line-height:1.2}',
    '#haru-status-host .s1-bag-head em{font-style:normal;font-size:11px;font-weight:500;letter-spacing:.04em;color:var(--dim);font-variant-numeric:tabular-nums}',
    '#haru-status-host .s1-bag-body{flex:1 1 auto;min-height:0;max-height:122px;overflow-y:auto;display:flex;flex-direction:column}',
    '#haru-status-host .s1-bag-body .s1-bag{grid-template-columns:1fr}',
    '#haru-status-host .s1-bag-body .k-item{padding:7px 42px 7px 10px;background:var(--bg-1);box-shadow:none}',
    '#haru-status-host .s1-bag-empty{flex:1 1 auto;display:flex;align-items:center;justify-content:center;gap:8px;padding:10px 8px;border:0;background:transparent;color:var(--dim);font-size:12px;font-weight:400;letter-spacing:.08em;user-select:none}',
    '#haru-status-host .s1-bag-empty i{font-style:normal;font-size:9px;color:var(--acc);opacity:.45}',
    '#haru-status-host .s1-m-grid4{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr));gap:8px;min-width:0}',
    '#haru-status-host .s1-m-grid4 .k-cell{display:flex;flex-direction:column;justify-content:center;gap:5px;padding:10px 13px}',
    '#haru-status-host .s1-m-grid4 .k-v{font-size:14.5px;font-weight:600;letter-spacing:.02em;word-break:break-word}',
    '#haru-status-host .s1-m-bar.is-name{flex-wrap:wrap;align-items:center;row-gap:6px}',
    '#haru-status-host .s1-m-bar.is-name .s1-m-bar-l{flex-wrap:wrap;overflow:visible;flex:1 1 auto;row-gap:2px}',
    '#haru-status-host .s1-m-bar.is-name .s1-m-name{flex:0 1 auto;min-width:0}',
    '#haru-status-host .s1-m-name{white-space:normal;overflow:visible;text-overflow:clip;word-break:break-word;max-width:100%}',
    '#haru-status-host .s1-m-bio{display:grid;grid-template-columns:minmax(0,112px) minmax(0,1fr);gap:8px;min-width:0}',
    '#haru-status-host .s1-m-bio .k-cell{min-width:0;padding:10px 13px;display:flex;flex-direction:column;justify-content:center;gap:5px}',
    '#haru-status-host .s1-m-bio .s1-bio-look{grid-column:1 / -1}',
    '#haru-status-host .s1-m-bio .k-v{font-size:14px;font-weight:600;line-height:1.6;letter-spacing:.02em;word-break:break-word;white-space:pre-wrap}',
    '#haru-status-host .s1-m-bio .s1-bio-age .k-v{white-space:nowrap}',
    '@container (max-width:520px){#haru-status-host .s1-m-top{grid-template-columns:104px minmax(0,1fr);gap:9px}#haru-status-host .s1-ava-col{width:104px}#haru-status-host .s1-ava-lg{width:104px;height:auto;min-height:92px}#haru-status-host .s1-ava-btn{font-size:10.5px;padding:4px 4px}#haru-status-host .s1-m-bar{padding:6px 9px;gap:6px}#haru-status-host .s1-m-bar.is-name{row-gap:5px}#haru-status-host .s1-m-name{font-size:16px}#haru-status-host .s1-m-arc{font-size:10.5px;padding:2px 8px}#haru-status-host .s1-m-bar-r{white-space:normal;text-align:left;font-size:11.5px}#haru-status-host .s1-m-bio{grid-template-columns:minmax(0,82px) minmax(0,1fr)}#haru-status-host .s1-m-bio .k-cell{padding:8px 10px}#haru-status-host .s1-m-bio .k-v{font-size:13px}#haru-status-host .s1-m-bot{grid-template-columns:1fr}#haru-status-host .s1-bag-box{min-height:120px}}'
  ].join('\n');
  /* 图鉴在宿主文档的顶层，不能依赖状态栏内的 .th 样式或受 420px 容器裁切。 */
  CSS += [
    '#kxq-standings-mask{--st-paper:#121215;--st-card:#19191d;--st-line:rgba(212,176,106,.26);--st-text:#ebe7df;--st-gold:#ebd29c;--st-inverse:#17130b;position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;width:100%;height:100%;height:100dvh;max-height:100%;max-width:100%;box-sizing:border-box;margin:0;border:0;padding:12px;padding:max(10px,env(safe-area-inset-top)) max(10px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left));overflow:hidden;background:rgba(10,8,5,.72);color:var(--st-text);font:14px/1.5 "Noto Sans SC","Source Han Sans SC","PingFang SC","Microsoft YaHei UI","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased;text-align:left;text-shadow:none}',
    '#kxq-standings-mask::backdrop{background:transparent}',
    'body.haru-skin-white #kxq-standings-mask{--st-paper:#fbf7ee;--st-card:#fffdf7;--st-line:#d6c09a;--st-text:#392c1a;--st-gold:#795723;--st-inverse:#fffdf7}',
    '#kxq-standings-mask *{box-sizing:border-box}',
    '#kxq-standings-mask .kxq-st-panel{width:100%;max-width:784px;max-height:100%;min-width:0;display:flex;flex-direction:column;overflow:hidden;background:var(--st-paper);border:1px solid var(--st-line);border-radius:14px;box-shadow:0 14px 42px #0005}',
    '#kxq-standings-mask .kxq-st-head{flex:none;display:flex;align-items:center;justify-content:space-between;padding:4px 6px 4px 16px;color:var(--st-gold);font-size:17px;letter-spacing:.1em;border-bottom:1px solid var(--st-line)}',
    '#kxq-standings-mask button{appearance:none;cursor:pointer;font:inherit;color:inherit;text-shadow:none;white-space:nowrap;min-height:40px;padding:6px 12px;background:var(--st-card);border:1px solid var(--st-line);border-radius:8px;margin:0}',
    '#kxq-standings-mask button:focus-visible{outline:2px solid var(--st-gold);outline-offset:2px}',
    '#kxq-standings-mask button:hover{border-color:var(--st-gold)}',
    '#kxq-standings-mask .kxq-st-x{width:44px;height:44px;font-size:19px;padding:0;background:transparent;border-color:transparent}',
    '#kxq-standings-mask .kxq-st-tabs{flex:none;display:flex;gap:6px;flex-wrap:wrap;overflow:auto;max-height:24vh;overscroll-behavior:contain;padding:12px;scrollbar-width:thin}',
    '#kxq-standings-mask .kxq-st-tab.on{color:var(--st-inverse);background:var(--st-gold);border-color:var(--st-gold);font-weight:700}',
    '#kxq-standings-mask .kxq-st-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,144px),1fr));gap:10px;min-height:0;overflow:auto;overscroll-behavior:contain;padding:4px 12px 14px;scrollbar-width:thin}',
    '#kxq-standings-mask .kxq-st-tile{min-width:0;background:var(--st-card);border:1px solid var(--st-line);border-radius:10px;overflow:hidden;text-align:center;padding:8px 4px}',
    '#kxq-standings-mask .kxq-st-spr{display:flex;align-items:center;justify-content:center;height:185px}',
    '#kxq-standings-mask .kxq-st-spr.kxq-spring img{max-height:185px;max-width:100%;width:auto;display:block;object-fit:contain}',
    '#kxq-standings-mask .kxq-st-spr>div{max-width:100%;background-position:center;background-size:contain!important}',
    '#kxq-standings-mask .kxq-st-lab{color:var(--st-text);margin-top:8px;font-size:13px}',
    '@media(max-width:560px){#kxq-standings-mask .kxq-st-tabs{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,88px),1fr));max-height:156px;gap:4px;padding:8px}#kxq-standings-mask .kxq-st-tab{min-height:44px;padding:4px;font-size:13px}#kxq-standings-mask .kxq-st-grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,120px),1fr));gap:6px;padding:4px 8px 10px}}',
    '@media(max-height:500px){#kxq-standings-mask .kxq-st-tabs{display:flex;padding:8px;flex-wrap:nowrap;max-height:none}#kxq-standings-mask .kxq-st-tab{min-height:44px}}'
  ].join('\n');
  var INK_CLS = 'haru-ink-scroll';
  var INK_MES = 'haru-ink-mes';
  var INK_MARK = 'data-haru-ink';
  var TEXT_SKIN_CSS = [
    'body.haru-txt-mode #chat .mes:not([is_user="true"]) .mes_text.' + INK_CLS + '{',
    '  position:relative; box-sizing:border-box !important; max-width:100% !important;',
    '  padding:18px 20px 16px !important;',
    '  margin:0 !important;',
    '  border-radius:14px !important;',
    '  color:#e8e4dc !important;',
    '  font-family:"Noto Sans SC","Source Han Sans SC","PingFang SC","Microsoft YaHei UI",sans-serif;',
    '  line-height:1.82;',
    '  border:0 !important; border-image:none !important;',
    '  background-color:#131316 !important;',
    '  background-image:radial-gradient(120% 80% at 50% 0%,rgba(212,176,106,.065) 0%,transparent 66%) !important;',
    '  background-repeat:no-repeat !important;',
    '  background-size:100% 100% !important;',
    '  box-shadow:inset 0 1px 0 rgba(255,255,255,.04),inset 0 0 0 1px rgba(212,176,106,.22),0 8px 24px rgba(0,0,0,.28) !important;',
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
    '.haru-ink-top::before{content:"";position:absolute;left:0;right:0;top:0;height:1px;',
    '  background:linear-gradient(90deg,rgba(0,0,0,0) 0,rgba(212,176,106,.38) 24px,rgba(212,176,106,.38) calc(100% - 24px),rgba(0,0,0,0) 100%);}',
    '.haru-ink-top::after{content:"";position:absolute;left:12%;right:12%;top:7px;height:1px;',
    '  background:linear-gradient(90deg,rgba(0,0,0,0),rgba(212,175,55,.22) 24%,rgba(212,175,55,.22) 76%,rgba(0,0,0,0));}',
    '.haru-ink-bot::before{content:"";position:absolute;left:0;right:0;bottom:0;height:1px;',
    '  background:linear-gradient(90deg,rgba(0,0,0,0) 0,rgba(212,176,106,.38) 24px,rgba(212,176,106,.38) calc(100% - 24px),rgba(0,0,0,0) 100%);}',
    '.haru-ink-bot::after{content:"";position:absolute;left:50%;bottom:3px;width:7px;height:7px;',
    '  margin:0 0 0 -3.5px;transform:rotate(45deg);background:rgba(212,175,55,.55);',
    '  box-shadow:0 0 12px rgba(212,175,55,.3);}',
    'body.haru-txt-mode #chat .mes:not([is_user="true"]) .mes_text.' + INK_CLS + ' b,',
    'body.haru-txt-mode #chat .mes:not([is_user="true"]) .mes_text.' + INK_CLS + ' strong{color:#f7f2e7 !important;}',
    'body.haru-txt-mode #chat .mes:not([is_user="true"]) .mes_text.' + INK_CLS + ' em,',
    'body.haru-txt-mode #chat .mes:not([is_user="true"]) .mes_text.' + INK_CLS + ' i{color:#ebd29c !important;}',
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
  TEXT_SKIN_CSS += "\nbody.haru-skin-white #haru-status-host .hb-id-ava,body.haru-skin-white #haru-status-host .hb-ava-sq{background:#f6f1e4!important;border:0!important;color:#1a1610!important;}\nbody.haru-skin-white #haru-status-host .hb-id-ava *,body.haru-skin-white #haru-status-host .hb-ava-sq *{color:#1a1610!important;}";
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
'#' + HOST_ID + ' .hb-deduce{font-size:12px;line-height:1.75;color:var(--ink-2,#e6d7b4);white-space:normal;word-break:break-word;padding:2px 2px 6px;}',
'#' + HOST_ID + ' .hb-deduce-page{min-height:100%;overflow:visible;}',
'#' + HOST_ID + ' #th-deduce-panel{position:relative !important;right:auto !important;top:auto !important;width:100% !important;max-width:100% !important;max-height:none !important;height:auto !important;overflow:visible !important;border:0 !important;border-radius:0 !important;box-shadow:none !important;}',
'#' + HOST_ID + ' #th-deduce-panel{background:#131316 !important;color:#e8e4dc !important;border:1px solid rgba(212,176,106,.24) !important;border-radius:10px !important;padding:10px 12px !important;font-family:var(--f-sans,"Noto Sans SC","Microsoft YaHei",sans-serif) !important;font-size:12px !important;line-height:1.65 !important;}',
'#' + HOST_ID + ' #th-deduce-panel h4{margin:12px 0 8px !important;padding:7px 10px !important;background:linear-gradient(90deg,rgba(212,176,106,.12),transparent) !important;border-left:2px solid rgba(212,176,106,.56) !important;border-radius:4px !important;color:#ebd29c !important;font-family:var(--f-serif,"Noto Serif SC",serif) !important;font-size:13px !important;font-weight:600 !important;letter-spacing:.08em !important;}',
'#' + HOST_ID + ' #th-deduce-panel .th-deduce-card{background:#19191d !important;border:1px solid rgba(212,176,106,.18) !important;border-radius:8px !important;padding:8px 10px !important;margin:8px 0 !important;}',
'#' + HOST_ID + ' #th-deduce-panel .th-deduce-card h4{background:transparent !important;border-left:0 !important;border-bottom:1px solid rgba(200,164,92,.22) !important;padding:0 0 6px !important;margin:0 0 6px !important;}',
'#' + HOST_ID + ' #th-deduce-panel .row{display:flex !important;gap:8px !important;align-items:center !important;flex-wrap:wrap !important;margin:5px 0 !important;}',
'#' + HOST_ID + ' #th-deduce-panel label,#haru-status-host #th-deduce-panel .th-deduce-help,#haru-status-host #th-deduce-panel .th-deduce-note{color:#b3a68c !important;}',
'#' + HOST_ID + ' #th-deduce-panel input:not([type="checkbox"]):not([type="radio"]),#haru-status-host #th-deduce-panel textarea,#haru-status-host #th-deduce-panel select{background:#0c0c0e !important;color:#e8e4dc !important;border:1px solid rgba(212,176,106,.24) !important;border-radius:6px !important;padding:4px 8px !important;}',
'#' + HOST_ID + ' #th-deduce-panel input[type="checkbox"],#haru-status-host #th-deduce-panel input[type="radio"]{-webkit-appearance:checkbox !important;-moz-appearance:checkbox !important;appearance:auto !important;width:15px !important;height:15px !important;min-width:15px !important;min-height:15px !important;padding:0 !important;margin:0 4px 0 0 !important;border:0 !important;outline:none !important;background:transparent !important;overflow:visible !important;accent-color:#d4b06a !important;cursor:pointer !important;pointer-events:auto !important;flex:0 0 auto !important;vertical-align:middle !important;}',
'#' + HOST_ID + ' #th-deduce-panel input[type="checkbox"]::before,#' + HOST_ID + ' #th-deduce-panel input[type="checkbox"]::after{content:none !important;display:none !important;}',
'#' + HOST_ID + ' #th-deduce-panel label.th-deduce-chip,#' + HOST_ID + ' #th-deduce-panel .row label{display:inline-flex !important;align-items:center !important;gap:5px !important;cursor:pointer !important;pointer-events:auto !important;user-select:none !important;}',
'#' + HOST_ID + ' #th-deduce-panel label.th-deduce-chip:has(input[type="checkbox"]:checked){border-color:rgba(226,184,87,.76) !important;background:rgba(212,176,106,.22) !important;color:#fff4d2 !important;box-shadow:0 0 10px rgba(212,176,106,.16) !important;}',
'#' + HOST_ID + ' #th-deduce-panel button.is-on{background:linear-gradient(160deg,#e0b96f,#c89a42) !important;color:#1a1206 !important;border-color:#ffe39e !important;font-weight:800 !important;}',
'#' + HOST_ID + ' #th-deduce-panel #th-deduce-close,#' + HOST_ID + ' #th-deduce-panel #th-deduce-wide{display:none !important;}',
'#' + HOST_ID + ' #th-deduce-panel button{background:linear-gradient(180deg,rgba(212,176,106,.16),rgba(168,130,64,.08)),#18181b !important;color:#ebd29c !important;border:1px solid rgba(212,176,106,.34) !important;border-radius:6px !important;padding:4px 10px !important;font-weight:600 !important;}',
'#' + HOST_ID + ' #th-deduce-panel button:hover{background:rgba(212,176,106,.22) !important;border-color:rgba(212,176,106,.56) !important;color:#f8e8c4 !important;}',
/* 白纸主题：米纸卡片 + 深墨字 + 金线 */
'body.haru-skin-white #haru-status-host #th-deduce-panel{background:#fbf7ee !important;color:#2b2418 !important;border:2px solid #2b2b2b !important;box-shadow:3px 3px 0 rgba(0,0,0,.18) !important;}',
'body.haru-skin-white #haru-status-host #th-deduce-panel h4{background:#efe4cf !important;color:#5a3f16 !important;border-left:3px solid #b08a45 !important;}',
'body.haru-skin-white #haru-status-host #th-deduce-panel .th-deduce-card{background:#f6efe2 !important;border-color:#d8c8a8 !important;}',
'body.haru-skin-white #haru-status-host #th-deduce-panel label,body.haru-skin-white #haru-status-host #th-deduce-panel .th-deduce-help,body.haru-skin-white #haru-status-host #th-deduce-panel .th-deduce-note{color:#6b5a42 !important;}',
'body.haru-skin-white #haru-status-host #th-deduce-panel input:not([type="checkbox"]):not([type="radio"]),body.haru-skin-white #haru-status-host #th-deduce-panel textarea,body.haru-skin-white #haru-status-host #th-deduce-panel select{background:#fffdf8 !important;color:#2b2418 !important;border-color:#d8c8a8 !important;}',
'body.haru-skin-white #haru-status-host #th-deduce-panel input[type="checkbox"]{accent-color:#9e7328 !important;background:transparent !important;}',
'body.haru-skin-white #haru-status-host #th-deduce-panel label.th-deduce-chip{background:#fffdf8 !important;border-color:#cbb68e !important;color:#3b2e1a !important;}',
'body.haru-skin-white #haru-status-host #th-deduce-panel label.th-deduce-chip:hover{background:#f3e7cf !important;color:#241a0b !important;}',
'body.haru-skin-white #haru-status-host #th-deduce-panel label.th-deduce-chip:has(input[type="checkbox"]:checked){border-color:#9e7328 !important;background:#efe2c4 !important;color:#3b2708 !important;font-weight:600 !important;}',
'body.haru-skin-white #haru-status-host #th-deduce-panel .stat{color:#3b2e1a !important;}',
'body.haru-skin-white #haru-status-host #th-deduce-panel .muted{color:#78664c !important;}',
'body.haru-skin-white #haru-status-host #th-deduce-panel .out{background:#faf4e6 !important;border-color:#d8c8a8 !important;color:#2b2418 !important;}',
'body.haru-skin-white #haru-status-host #th-deduce-panel button.is-on{background:linear-gradient(160deg,#d8ae5e,#b88934) !important;color:#1f1506 !important;border-color:#8c6520 !important;font-weight:800 !important;}',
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
    try {
      var _wfHead = d.head || d.documentElement;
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
          if (!d.getElementById(_wfs[_wi][0])) {
            var _lk = d.createElement('link');
            _lk.id = _wfs[_wi][0];
            _lk.rel = 'stylesheet';
            _lk.href = _wfs[_wi][1];
            _wfHead.appendChild(_lk);
          }
        }
      }
    } catch (eWf) {}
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
      var d = null;
      if (Mvu) {
        try { d = Mvu.getMvuData({ type: 'message', message_id: 'latest' }); } catch (e1) {}
        if (!d || !(d.stat_data || d.sata_data)) { try { d = Mvu.getMvuData({ type: 'chat' }); } catch (e2) {} }
      }
      var sd = (d && (d.stat_data || d.sata_data)) || null;
      if (sd && Object.keys(sd).length) return sd;
      var st = (TOP && TOP.SillyTavern) || window.SillyTavern;
      var ctx = st && typeof st.getContext === 'function' ? st.getContext() : null;
      var chat = ctx && Array.isArray(ctx.chat) ? ctx.chat : null;
      if (chat) {
        for (var i = chat.length - 1; i >= 0; i--) {
          var m = chat[i];
          if (!m || !Array.isArray(m.variables)) continue;
          var v = m.variables[m.swipe_id || 0] || m.variables[0];
          if (v && (v.stat_data || v.sata_data)) return v.stat_data || v.sata_data;
        }
      }
      return sd || {};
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

  function resolveUserAvatarUrl() {
    try {
      var customAv = '';
      try { if (TOP && TOP.localStorage) customAv = String(TOP.localStorage.getItem('SPR_AVATAR') || ''); } catch (eC1) {}
      if (!customAv) { try { customAv = String(localStorage.getItem('SPR_AVATAR') || ''); } catch (eC2) {} }
      if (!customAv) { try { if (TOP && TOP.__TH_CUSTOM_AVATAR__) customAv = String(TOP.__TH_CUSTOM_AVATAR__); } catch (eC3) {} }
      if (customAv && new RegExp('^data:' + 'image\/', 'i').test(customAv)) return customAv;
      var d = doc();
      if (d) {
        var sel = d.querySelector('#user_avatar_block .avatar.selected img');
        if (sel) {
          var u1 = String(sel.currentSrc || sel.getAttribute('src') || '');
          if (u1 && !/^data:/i.test(u1) && !/user-default\.png/i.test(u1)) return u1;
        }
        var uMsgs = d.querySelectorAll('#chat .mes[is_user="true"] .avatar img');
        if (uMsgs && uMsgs.length) {
          var u2 = String(uMsgs[uMsgs.length - 1].currentSrc || uMsgs[uMsgs.length - 1].getAttribute('src') || '');
          if (u2 && !/^data:/i.test(u2) && !/user-default\.png/i.test(u2)) return u2;
        }
      }
      var st = (TOP && TOP.SillyTavern) || window.SillyTavern;
      var ctx = st && st.getContext ? st.getContext() : null;
      var ua = ctx && ctx.user_avatar ? String(ctx.user_avatar).trim() : '';
      if (ua && !/user-default\.png/i.test(ua)) return '/User Avatars/' + encodeURIComponent(ua);
    } catch (eUa) {}
    return '';
  }
  function s11HasCustomAvatar() {
    try {
      var av = '';
      try { if (TOP && TOP.localStorage) av = String(TOP.localStorage.getItem('SPR_AVATAR') || ''); } catch (e1) {}
      if (!av) { try { av = String(localStorage.getItem('SPR_AVATAR') || ''); } catch (e2) {} }
      if (!av) { try { if (TOP && TOP.__TH_CUSTOM_AVATAR__) av = String(TOP.__TH_CUSTOM_AVATAR__); } catch (e3) {} }
      return !!(av && new RegExp('^data:' + 'image\/', 'i').test(av));
    } catch (e) { return false; }
  }
  function s11EncodeAvatar(d, img, maxSide, quality) {
    try {
      var iw = Number(img.naturalWidth || img.width || 0);
      var ih = Number(img.naturalHeight || img.height || 0);
      if (!iw || !ih) return '';
      var side = Math.min(iw, ih);
      var sx = Math.floor((iw - side) / 2);
      var sy = Math.floor((ih - side) / 2);
      var out = Math.min(maxSide || 256, side);
      if (out < 64) out = Math.min(maxSide || 256, Math.max(iw, ih));
      var cv = d.createElement('canvas');
      cv.width = out; cv.height = out;
      var ctx = cv.getContext('2d');
      if (!ctx) return '';
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, side, side, 0, 0, out, out);
      var res = '';
      try { res = cv.toDataURL('image' + '/webp', quality || 0.86); } catch (eW) {}
      if (!res || !new RegExp('^data:' + 'image\/', 'i').test(res)) {
        try { res = cv.toDataURL('image' + '/jpeg', quality || 0.86); } catch (eJ) {}
      }
      return (res && new RegExp('^data:' + 'image\/', 'i').test(res)) ? res : '';
    } catch (e) { return ''; }
  }
  function s11SaveAvatar(url) {
    var saved = false;
    try { if (TOP && TOP.localStorage) { TOP.localStorage.setItem('SPR_AVATAR', url); saved = true; } } catch (e1) {}
    try { localStorage.setItem('SPR_AVATAR', url); saved = true; } catch (e2) {}
    try { if (TOP) TOP.__TH_CUSTOM_AVATAR__ = url; } catch (e3) {}
    try { window.__TH_CUSTOM_AVATAR__ = url; } catch (e4) {}
    try {
      var d = doc();
      if (d && d.defaultView) d.defaultView.dispatchEvent(new (d.defaultView.CustomEvent || CustomEvent)('th-avatar-updated', { detail: { has: true } }));
    } catch (e5) {}
    try { var rr = pickFn('__thAvatarRerender'); if (typeof rr === 'function') rr(); } catch (e6) {}
    state.lastSig = '';
    try { render(true); } catch (e7) {}
    return saved;
  }
  function s11ClearAvatar() {
    try { if (TOP && TOP.localStorage) TOP.localStorage.removeItem('SPR_AVATAR'); } catch (e1) {}
    try { localStorage.removeItem('SPR_AVATAR'); } catch (e2) {}
    try { if (TOP) delete TOP.__TH_CUSTOM_AVATAR__; } catch (e3) {}
    try { delete window.__TH_CUSTOM_AVATAR__; } catch (e4) {}
    try {
      var d = doc();
      if (d && d.defaultView) d.defaultView.dispatchEvent(new (d.defaultView.CustomEvent || CustomEvent)('th-avatar-updated', { detail: { has: false } }));
    } catch (e5) {}
    try { var rr = pickFn('__thAvatarRerender'); if (typeof rr === 'function') rr(); } catch (e6) {}
    state.lastSig = '';
    try { render(true); } catch (e7) {}
  }
  function s11PickAvatar() {
    try {
      var d = doc();
      if (!d || !d.body) { toast('无法打开文件选择框'); return; }
      var inp = d.getElementById('haru-sb-ava-file');
      if (!inp) {
        inp = d.createElement('input');
        inp.type = 'file';
        inp.id = 'haru-sb-ava-file';
        inp.accept = 'image/*';
        inp.setAttribute('style', 'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;');
        inp.addEventListener('change', function () {
          var f = inp.files && inp.files[0];
          if (!f) return;
          var mime = String(f.type || '').toLowerCase();
          var fname = String(f.name || '').toLowerCase();
          var reset = function () { try { inp.value = ''; } catch (eC) {} };
          if (mime && mime.indexOf('image/') !== 0 && !/\.(?:png|jpe?g|webp|gif|bmp|avif)$/i.test(fname)) {
            reset(); toast('请选择图片文件'); return;
          }
          if (f.size && f.size > 20 * 1024 * 1024) {
            reset(); toast('图片超过 20MB，请换小一点的图片'); return;
          }
          try {
            var FR = (d.defaultView && d.defaultView.FileReader) || (TOP && TOP.FileReader) || FileReader;
            var fr = new FR();
            fr.onload = function () {
              var ImgCtor = (d.defaultView && d.defaultView.Image) || (TOP && TOP.Image) || Image;
              var img = new ImgCtor();
              img.onload = function () {
                var tries = [[256, 0.86], [192, 0.80], [128, 0.72]];
                var finalUrl = '', okSaved = false;
                for (var ti = 0; ti < tries.length; ti++) {
                  var enc = s11EncodeAvatar(d, img, tries[ti][0], tries[ti][1]);
                  if (!enc) continue;
                  finalUrl = enc;
                  if (s11SaveAvatar(enc) && s11HasCustomAvatar()) { okSaved = true; break; }
                }
                reset();
                toast(finalUrl ? (okSaved ? '头像已更新' : '头像已临时应用') : '头像处理失败');
              };
              img.onerror = function () { reset(); toast('图片读取失败，请换一张 PNG 或 JPG'); };
              img.src = String(fr.result || '');
            };
            fr.onerror = function () { reset(); toast('读取图片文件失败'); };
            fr.readAsDataURL(f);
          } catch (eFr) { reset(); toast('当前环境不支持读取本地图片'); }
        });
        d.body.appendChild(inp);
      }
      try { inp.value = ''; } catch (eV) {}
      inp.click();
    } catch (ePick) { toast('无法打开文件选择框'); }
  }
  function inferSeasonFromMonth(m) {
    var n = Number(m);
    if (!isFinite(n) || n < 1 || n > 12) return '';
    if (n >= 3 && n <= 5) return '春';
    if (n >= 6 && n <= 8) return '夏';
    if (n >= 9 && n <= 11) return '秋';
    return '冬';
  }
  var APT_UNIT_LBL = { '301室':'白坂结奈家','303室':'桃崎千鹤家','305室':'水野千晴家','203室':'神谷奈绪家','407室':'藤宫紫苑家','201室':'201室（空房）','405室':'朝仓茜野家' };
  function fmtPlaceLabel(raw) {
    var t = String(raw || '').trim();
    if (!t) return '';
    var md = /^公寓\d楼走廊-(\d{3})号门$/.exec(t);
    if (md) return (APT_UNIT_LBL[md[1] + '室'] || (md[1] + '室')) + '·门外';
    var mr = /^(\d{3}室)-(.+)$/.exec(t);
    if (mr) return (APT_UNIT_LBL[mr[1]] || mr[1]) + '·' + (mr[2] === '门口' ? '玄关' : mr[2]);
    if (/^\d{3}室$/.test(t)) return APT_UNIT_LBL[t] || t;
    return t;
  }
  function inferArcLabel(g, loc) {
    var a = String((g && g['当前篇章']) || '').trim();
    if (a) return a;
    if (s11WorkMode() === 'summer') return '夏日乡间';
    if (/公寓|\d{3}室|走廊|便利店/.test(loc)) return '公寓';
    if (/神社|鸟居|神龛|后山|樱花巨树|神山/.test(loc)) return '神社';
    return '夏越村';
  }
  function anonAvatarSvg() {
    return '<svg class="s1-ava-ph" viewBox="0 0 160 160" preserveAspectRatio="xMidYMax meet" aria-hidden="true">'
      + '<path class="s1-ava-sil" d="M80 22C100 22 111 35 110 55C109 73 101 86 93 93C92 100 95 106 106 111C127 119 146 129 154 147L156 160L4 160L6 147C14 129 33 119 54 111C65 106 68 100 67 93C59 86 51 73 50 55C49 35 60 22 80 22Z"/>'
      + '<path class="s1-ava-q" d="M71.5 48.5C71.5 42 76 38.5 80.8 38.5C86.2 38.5 90 42.2 90 47.2C90 52.5 80 54.5 80 61.5L80 63"/>'
      + '<circle class="s1-ava-qd" cx="80" cy="73.5" r="3.1"/>'
      + '</svg>';
  }
  function pageMain(sd) {
    var p = sd['主角信息'] || {};
    var g = sd['全局'] || {};
    var t = sd['时间'] || {};
    var loc = String(p['地点'] || '').trim();

    var pname = String(p['玩家姓名'] || '').trim() || '无名';
    var page_ = String(p['玩家年龄'] || '').trim();
    var pchar = String(p['玩家性格'] || '').trim();
    var plook = String(p['玩家外貌身材'] || '').trim();

    var arcVal = inferArcLabel(g, loc);
    var dayNum = (t['第几天'] != null && t['第几天'] !== '') ? String(t['第几天']) : '1';
    var hasMD = (t['月份'] != null && t['月份'] !== '' && t['日期'] != null && t['日期'] !== '');
    var mdTxt = hasMD ? (String(t['月份']) + '月' + String(t['日期']) + '日') : '常日';
    var clockTxt = String(t['精确时间'] || '').trim() || (hasMD ? '07:40' : '');
    var timeDisplay = '第 ' + dayNum + ' 天 · ' + mdTxt + (clockTxt ? ' ' + clockTxt : '');

    var seasonVal = String(g['季节'] || '').trim() || inferSeasonFromMonth(t['月份']) || '夏';
    var weatherVal = String(g['天气'] || '').trim() || '晴朗';
    var locDisplay = fmtPlaceLabel(loc) || '未知地点';
    var energyRaw = (p['精力值'] == null || p['精力值'] === '') ? 0 : p['精力值'];
    var energyPct = pctOf(energyRaw, 100);
    var moneyRaw = (p['零花钱'] == null || p['零花钱'] === '') ? 0 : p['零花钱'];

    var avaUrl = resolveUserAvatarUrl();
    var hasCustomAva = s11HasCustomAvatar();
    var avaInner = anonAvatarSvg()
      + (avaUrl ? '<img class="s1-ava-img" src="' + esc(avaUrl) + '" alt="" onerror="this.style.display=\'none\'">' : '');
    var avaActs = '<div class="s1-ava-acts">'
      + '<button type="button" class="s1-ava-btn" data-hb-act="ava-upload">上传头像</button>'
      + (hasCustomAva ? '<button type="button" class="s1-ava-btn is-del" data-hb-act="ava-clear">删除</button>' : '')
      + '</div>';

    var bag = p['背包'] || {};
    var bagKeys = Object.keys(bag);
    var bagContent = '';
    if (!bagKeys.length) {
      bagContent = '<div class="s1-bag-empty"><i aria-hidden="true">◇</i><span>背包是空的</span><i aria-hidden="true">◇</i></div>';
    } else {
      bagContent = '<div class="s1-bag">';
      for (var bi = 0; bi < bagKeys.length; bi++) {
        var it = bag[bagKeys[bi]] || {};
        bagContent += '<div class="k-item"><div class="k-item-n">' + esc(bagKeys[bi]) + '</div>'
          + '<div class="k-item-d">' + esc(typeof it === 'object' ? (it['用途'] || it['物品名'] || '') : it) + '</div>'
          + '<span class="k-item-q">×' + esc(typeof it === 'object' ? (it['数量'] || 1) : 1) + '</span></div>';
      }
      bagContent += '</div>';
    }

    var h = '<div class="s1-m-layout k-anim">'
      + '<div class="s1-m-top">'
      +   '<div class="s1-ava-col"><div class="s1-ava-lg">' + avaInner + '</div>' + avaActs + '</div>'
      +   '<div class="s1-m-bars">'
      +     '<div class="s1-m-bar is-name"><div class="s1-m-bar-l"><span class="s1-m-lbl">主角姓名</span><span class="s1-m-name">' + esc(pname) + '</span></div><span class="s1-m-arc">' + ico('flag') + '当前篇章 <b>' + esc(arcVal) + '</b></span></div>'
      +     '<div class="s1-m-bar"><div class="s1-m-bar-l"><span class="s1-m-lbl">日期时间</span></div><div class="s1-m-bar-r">' + esc(timeDisplay) + '</div></div>'
      +     '<div class="s1-m-bar is-energy"><div class="k-metric-h" style="margin:0"><span class="s1-m-lbl">当前精力</span><b>' + esc(energyRaw) + ' / 100</b></div><div class="k-bar is-green"><i style="width:' + energyPct + '%"></i></div></div>'
      +   '</div>'
      + '</div>'
      + '<div class="s1-m-bio">'
      +   '<div class="k-cell s1-bio-age"><div class="k-k">年龄</div><div class="k-v">' + esc(page_ ? page_ + ' 岁' : '—') + '</div></div>'
      +   '<div class="k-cell s1-bio-char"><div class="k-k">性格</div><div class="k-v">' + esc(pchar || '—') + '</div></div>'
      +   '<div class="k-cell s1-bio-look"><div class="k-k">外貌身材</div><div class="k-v">' + esc(plook || '—') + '</div></div>'
      + '</div>'
      + '<div class="s1-m-bot">'
      +   '<div class="s1-bag-box"><div class="s1-bag-head"><b>背包</b><em>' + bagKeys.length + ' 件</em></div><div class="s1-bag-body">' + bagContent + '</div></div>'
      +   '<div class="s1-m-grid4">'
      +     '<div class="k-cell"><div class="k-k">当前地点</div><div class="k-v">' + esc(locDisplay) + '</div></div>'
      +     '<div class="k-cell"><div class="k-k">零花钱</div><div class="k-v">¥' + esc(moneyRaw) + '</div></div>'
      +     '<div class="k-cell"><div class="k-k">当前季节</div><div class="k-v">' + esc(seasonVal) + '</div></div>'
      +     '<div class="k-cell"><div class="k-k">当前天气</div><div class="k-v">' + esc(weatherVal) + '</div></div>'
      +   '</div>'
      + '</div>'
      + '</div>';
    return h;
  }

  var NPC_LEGACY_DEFAULTS = {"黑川纱纪":{"姓名":"黑川纱纪","心里话":"刚才打招呼是不是太冷淡了，下次遇见他再认真解释一句吧。","剧情线":"初始日常","好感度":20,"小穴":"干净粉嫩的少女花唇紧致闭合，敏感易湿。","奶子":"水手领下饱满挺翘的雪白酥胸，软弹紧实，乳尖浅粉娇嫩。","足部":"白净秀气的纤巧裸足，足弓柔和，害羞时脚趾会轻轻绷紧。","大腿":"百褶短裙下匀称白嫩的美腿，肉感紧致滑腻。","穿着":"白色水手领上衣配深色百褶短裙，肩背挂着手工小布偶的红背包","服装":"便服","服装状态":"不漏","角色状态":"正常","警惕值":0,"恶堕值":0,"被偷拍照片":0,"地点":"公寓楼下","在场状态":false,"正在做":"赶路","具体正在做":"抱着挂有小布偶的红背包停在一楼信箱前查看信件"},"朝仓日和":{"姓名":"朝仓日和","心里话":"301室搬来了新邻居呢，改天整理好书店的新点心再去拜访吧。","剧情线":"初始日常","好感度":20,"小穴":"温婉娇嫩的浅粉花唇干净细致，敏感羞怯。","奶子":"白衬衫下圆润柔和的雪乳曲线温软饱满，透着少女清香。","足部":"纤细白净的秀雅玉足，踝骨小巧圆润。","大腿":"裙摆下白皙柔腻的匀称双腿，并拢站立时线条乖巧。","穿着":"藏蓝色贝雷帽，宽袖白衬衫系水蓝领带，下身深色半身裙","服装":"便服","服装状态":"不漏","角色状态":"正常","警惕值":0,"恶堕值":0,"被偷拍照片":0,"地点":"公寓3楼走廊","在场状态":false,"正在做":"做家务","具体正在做":"怀里抱着麻绳捆好的几本旧书，在走廊边核对夹着的书签"},"月读铃":{"姓名":"月读铃","心里话":"姐姐又把小铺摊子丢给我看管，账簿还得我来核对。","剧情线":"初始日常","好感度":20,"小穴":"紧致粉润的少女花瓣娇嫩敏感，稍受撩拨便湿热轻颤。","奶子":"巫女白衣下挺翘浑圆的雪乳弹性十足，乳尖粉嫩俏立。","足部":"白足袋下足弓优美纤巧，粉趾圆润秀气。","大腿":"绯袴下紧实滑腻的白皙大腿，线条年轻匀称。","穿着":"袖口束得利落的巫女白衣，腰结端正的绯袴","服装":"便服","服装状态":"不漏","角色状态":"正常","警惕值":0,"恶堕值":0,"被偷拍照片":0,"地点":"神社小铺外","在场状态":false,"正在做":"上工","具体正在做":"站在小铺檐下清点货架上的御守，低头在账簿上记数"},"花守千夏":{"姓名":"花守千夏","心里话":"今天山风真舒服呀，等会儿有人路过花树下就逗他一下。","剧情线":"初始日常","好感度":20,"小穴":"带着淡淡花香的柔嫩花唇白净粉润，娇小敏感。","奶子":"桃红和服下柔软饱满的雪白酥胸，肌肤透粉细腻。","足部":"花影下白净透粉的秀巧裸足，脚踝纤细灵动。","大腿":"和服裙摆间若隐若现的白嫩双腿，匀称柔滑。","穿着":"金色蝶饰花冠，桃红花纹晕染至暖橙宽袖的和服","服装":"便服","服装状态":"不漏","角色状态":"正常","警惕值":0,"恶堕值":0,"被偷拍照片":0,"地点":"樱花巨树下","在场状态":false,"正在做":"娱乐","具体正在做":"坐在老樱树的花荫结界边轻晃双脚，拢着落在袖口的花瓣"}};
  function mergeNpcLegacy(name, row) {
    var base = NPC_LEGACY_DEFAULTS[name];
    if (!base) return row || {};
    var out = Object.assign({}, row || {});
    Object.keys(base).forEach(function (k) {
      if (out[k] === undefined || out[k] === null || out[k] === '') out[k] = base[k];
    });
    return out;
  }
  function pageChars(sd) {
    var guests=s11WorkMode()==='spring' ? sd.NPC列表||{} : {};
    var tbl = Object.assign({},sd['主要角色列表']||{},guests);
    var names = Object.keys(tbl);
    var _kusTbl = sd['苦主列表'] || {};
    var _kusNames = Object.keys(_kusTbl);
    if (!names.length && !_kusNames.length) return '<div class="k-sect"><b>人物</b><em>0 人</em></div><div class="k-empty">还没有角色</div>';
    var stFn = pickFn('__thStandingUrl');
    var springChars = s11WorkMode() === 'spring';
    var _stData = springChars ? springGallery() : (pickFn('__KXQ_GALLERY_URLS') || {});
    var presentNames = [], absentNames = [];
    for (var i = 0; i < names.length; i++) {
      var _cn = names[i], _cc = guests[_cn] ? mergeNpcLegacy(_cn, tbl[_cn]) : (tbl[_cn] || {});
      if (_cc['在场状态'] === true) presentNames.push({ n: _cn, c: _cc });
      else absentNames.push({ n: _cn, c: _cc });
    }
    var presentKus = [], absentKus = [];
    for (var ki = 0; ki < _kusNames.length; ki++) {
      var _kn = _kusNames[ki], _kc = _kusTbl[_kn] || {};
      if (_kc['在场状态'] === true) presentKus.push({ n: _kn, c: _kc });
      else absentKus.push({ n: _kn, c: _kc });
    }
    function renderCharCard(item, idx) {
      var n = item.n, c = item.c;
      var on = c['在场状态'] === true;
      var pic = '';
      try { if (typeof stFn === 'function') pic = String(stFn(n, c) || ''); } catch (eP) {}
      var mind = (c['心里话'] != null ? String(c['心里话']) : '');
      var detail = (c['具体正在做'] != null ? String(c['具体正在做']) : '');
      return '<div class="s1-ch k-card k-anim" style="--i:' + idx + '">'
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
        + '<span class="k-tag"><i>服装</i>' + esc(springChars && SPR_CLOTHES[n] ? springOutfit(c) : (c['服装'] || '便服')) + '</span>'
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
    function renderKusCard(item, idx) {
      var kn = item.n, kc = item.c;
      var kon = kc['在场状态'] === true;
      var kmind = (kc['心里话'] != null ? String(kc['心里话']) : '');
      var kdetail = (kc['具体正在做'] != null ? String(kc['具体正在做']) : '');
      return '<div class="k-card k-anim" style="padding:11px 13px;display:grid;gap:8px;--i:' + idx + '">'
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
    var h = '<div class="k-sect"><b>在场人物</b><em>' + presentNames.length + ' 人</em></div>';
    if (presentNames.length) {
      for (var pi = 0; pi < presentNames.length; pi++) h += renderCharCard(presentNames[pi], pi);
    } else if (!presentKus.length) {
      h += '<div class="k-empty">当前没有在场人物</div>';
    }
    if (presentKus.length) {
      h += '<div class="k-sect" style="margin-top:4px"><b>在场苦主</b><em>' + presentKus.length + ' 人</em></div>';
      for (var pki = 0; pki < presentKus.length; pki++) h += renderKusCard(presentKus[pki], presentNames.length + pki);
    }
    if (absentNames.length) {
      var openC = !!state.charsAbsentOpen;
      h += '<button type="button" class="s1-fold-btn" data-hb-act="toggle-absent-chars" aria-expanded="' + openC + '">'
        + (openC ? '收起不在场人物 共 ' : '展开不在场人物 共 ') + absentNames.length + ' 人</button>';
      if (openC) {
        for (var ai = 0; ai < absentNames.length; ai++) h += renderCharCard(absentNames[ai], ai);
      }
    }
    if (absentKus.length) {
      var openK = !!state.kusAbsentOpen;
      h += '<button type="button" class="s1-fold-btn" data-hb-act="toggle-absent-kus" aria-expanded="' + openK + '">'
        + (openK ? '收起不在场苦主 共 ' : '展开不在场苦主 共 ') + absentKus.length + ' 人</button>';
      if (openK) {
        for (var aki = 0; aki < absentKus.length; aki++) h += renderKusCard(absentKus[aki], aki);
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
    var _isSummerMap = isSummerWork();
    var _mapArea = '';
    if (_isSummerMap) _mapArea = '原作夏日';
    else {
      try {
        var _sdM = readSD(); var _hereM = String((_sdM['主角信息'] || {})['地点'] || '');
        var _getD = pickFn('__thMapGetData'); var _D = _getD ? _getD() : null;
        var _pM = _D && _D.grid && _D.grid[_hereM];
if(/^(游乐场|银座|餐厅|大超市|游泳馆|商业街|女装店)(?:[-·]|$)/.test(_hereM)||!_pM&&/公寓/.test(String(_sdM?.全局?.当前篇章||'')))_mapArea='公寓';

        if (_pM) {
          for (var _ai = 0; _ai < _D.areas.length; _ai++) {
            var _ar = _D.areas[_ai];
            if (_pM[0] >= _ar.x0 && _pM[0] <= _ar.x1 && _pM[1] >= _ar.y0 && _pM[1] <= _ar.y1) { _mapArea = _ar.key; break; }
          }
        }
      } catch (eAreaPick) {}
    }
    var modal = d.getElementById('th-gal-mapmodal');
    if (!modal) { try { open(); } catch (e0) {} modal = d.getElementById('th-gal-mapmodal'); }
    if (!modal) { page.innerHTML = '<div class="hb-empty">地图模块未就绪</div>'; return; }
    var _prevModeKey = modal.getAttribute('data-th-map-work') || '';
    var _wantModeKey = _isSummerMap ? 'summer' : 'spring';
    if (_isSummerMap || _prevModeKey !== _wantModeKey) {
      modal.setAttribute('data-th-map-work', _wantModeKey);
      try { var _setArea = pickFn('__thMapSetArea'); if (typeof _setArea === 'function' && _mapArea) _setArea(_mapArea); } catch (eSetA) {}
    }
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
    /* ★ 2027-01-01：文字版春日地图对齐游戏版，必须展示全部 3 个篇章切换按钮（夏越村 / 幸福公寓 / 神社）；夏日仅留单片区 */
    try {
      var _tabsWrap = modal.querySelector('.th-map-tabs');
      if (!_isSummerMap && _tabsWrap && !_tabsWrap.querySelector('.th-map-tab[data-th-mapact="area:夏越村"]')) {
        _tabsWrap.innerHTML =
          '<button type="button" class="th-map-tab" data-th-mapact="area:全部">全部</button>' +
          '<button type="button" class="th-map-tab" data-th-mapact="area:夏越村">夏越村</button>' +
          '<button type="button" class="th-map-tab" data-th-mapact="area:公寓">幸福公寓</button>' +
          '<button type="button" class="th-map-tab" data-th-mapact="area:神社">神社</button>';
        var _clkH = pickFn('__thMapOnClick');
        if (typeof _clkH === 'function') {
          var _newBts = _tabsWrap.querySelectorAll('[data-th-mapact]');
          for (var _nb = 0; _nb < _newBts.length; _nb++) _newBts[_nb].onclick = _clkH;
        }
      }
      modal.classList.toggle('th-scene-single-area', _isSummerMap);
      var _hideTabs = modal.querySelectorAll('.th-map-tab');
      var _curOn = false;
      for (var _ht = 0; _ht < _hideTabs.length; _ht++) {
        var _actH = String(_hideTabs[_ht].getAttribute('data-th-mapact') || '');
        var _showH = _isSummerMap
          ? (_actH === 'area:原作夏日')
          : (_actH !== 'area:原作夏日' && _actH !== 'area:全部');
        _hideTabs[_ht].style.display = _showH ? '' : 'none';
        if (_showH && _hideTabs[_ht].classList.contains('is-on')) _curOn = true;
      }
      if (!_isSummerMap && !_curOn && _mapArea) {
        var _normArea = (_mapArea === '夏日乡间') ? '夏越村' : _mapArea;
        for (var _ht2 = 0; _ht2 < _hideTabs.length; _ht2++) {
          _hideTabs[_ht2].classList.toggle('is-on', _hideTabs[_ht2].getAttribute('data-th-mapact') === 'area:' + _normArea);
        }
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
        'https://cesareborgia576-cloud.github.io/haruharu-card/haruharu/version.json?t=' + _ts,
        'https://cesareborgia576-cloud.github.io/haruharu-card/haruharu/version.json?t=' + _ts,
        'https://cesareborgia576-cloud.github.io/haruharu-card/haruharu/version.json?t=' + _ts,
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
      /* ★ 2026-12-31：文字版/状态栏检测到已绑定的世界书版本落后于卡版本（如 v2.50 vs v2.51）时，自动静默同步一次并即时重刷 */
      try {
        if (snap.wbNow && snap.wbWant && snap.wbNow !== snap.wbWant && !TOP.__thS11WbSyncBusy) {
          var _autoFn = pickFn('__TH_WB_AUTOSYNC__');
          if (typeof _autoFn === 'function') {
            TOP.__thS11WbSyncBusy = true;
            Promise.resolve().then(function () { return _autoFn(); }).then(function (res) {
              TOP.__thS11WbSyncBusy = false;
              if (res && res.ok && !res.skipped) {
                try { var inv = pickFn('__thWbVerInvalidate'); if (typeof inv === 'function') inv(); } catch (eI0) {}
                verNew.at = 0; state.lastSig = '';
                setTimeout(function () { try { verNew.at = 0; state.lastSig = ''; render(true); } catch (eR0) {} }, 220);
              }
            }, function () { TOP.__thS11WbSyncBusy = false; });
          }
        }
      } catch (eAutoWb) {}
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

  function textPrefs() {
    var mode = _sprGM;
    try { var current = pickFn('sprUiModeNow'); if (typeof current === 'function') mode = current() || mode; } catch (e) {}
    if (mode ? mode !== 'text' : !doc().body.classList.contains('haru-txt-mode')) return null;
    var prefs = { theme: 'white', illustrations: 'show' };
    try {
      if (localStorage.getItem('haru_skin_variant') === 'gold') prefs.theme = 'gold';
      if (localStorage.getItem('SPR_ILLUST_BLOCK') === '1') prefs.illustrations = 'hide';
    } catch (e) {}
    return prefs;
  }

  function prefPair(label, seal, act, current, options) {
    var h = '<div class="k-pref" role="group" aria-label="' + label + '"><span class="k-pref-label"><span class="k-seal" aria-hidden="true">' + seal + '</span>' + label + '</span><div class="k-pref-pair">';
    for (var i = 0; i < options.length; i++) {
      var value = options[i][0];
      h += '<button type="button" data-hb-act="' + act + '" data-hb-value="' + value + '" aria-pressed="' + (value === current) + '">' + options[i][1] + '</button>';
    }
    return h + '</div></div>';
  }

  function pageFunc(prefs) {
    var tools = [
      ['变量自愈', '愈', 'heal'],
      ['历史楼层', '史', 'floors'],
      ['修改器', '改', 'cheat'],
      ['上传头像', '头', 'ava-upload'],
      ['后台推演', '演', 'deduce'],
      ['立绘图鉴', '绘', 'stands'],
      ['插图管理器', '图', 'illumgr']
    ];
    var sws = [
      ['正文美化', '文', 'skin'],
      ['气泡头像美化', '泡', 'bubble']
    ];
    if (!prefs) {
      sws.unshift(['插图屏蔽', '屏', 'illblk']);
      sws.push(['白纸美化', '纸', 'skinwhite']);
    }
    var h = '<div class="k-sect"><b>工具</b><em>' + tools.length + ' 项</em></div><div class="s1-fn">';
    for (var i = 0; i < tools.length; i++) {
      h += '<button type="button" class="k-fn" data-hb-act="' + tools[i][2] + '"><span class="k-seal">' + tools[i][1] + '</span>' + tools[i][0] + '</button>';
    }
    if (prefs) {
      h += '</div><div class="k-sect"><b>美化</b></div><div class="s1-prefs">';
      h += prefPair('主题', '色', 'skinwhite', prefs.theme, [['gold', '暗金'], ['white', '白纸']]);
      h += prefPair('插图', '图', 'illblk', prefs.illustrations, [['show', '显示'], ['hide', '隐藏']]);
    } else {
      h += '</div><div class="k-sect"><b>美化</b><em>' + sws.length + ' 项开关</em></div><div class="s1-fn is-2">';
    }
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
  function isSummerWork(sdOpt) {
    try {
      var sd = sdOpt || readSD() || {};
      var g = sd['全局'] || {};
      var chars = sd['主要角色列表'] || {};
      if (g['作品模式'] === '原创' || /^(夏越村|公寓|神社)$/.test(String(g['当前篇章'] || ''))) return false;
      if (chars['白坂结奈'] || chars['春日久美子'] || chars['神代凛音'] || chars['神谷奈绪'] || chars['朝仓茜野']) return false;
      if (g['作品模式'] === '原作' || chars['结衣'] || chars['莉音'] || chars['美雪']) return true;
      return s11WorkMode() === 'summer';
    } catch (e) { return false; }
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
  function renderTab(sd, prefs) {
    try {
      switch (state.tab) {
        case 0: return pageMain(sd);
        case 1: return pageChars(sd);
        case 2: return pagePlace(sd);
        case 3: return pageDeduce(sd);
        case 4: return pageVersion();
        case 5: return pageFunc(prefs);
        default: return pageMain(sd);
      }
    } catch (e) { return '<div class="hb-empty">渲染出错：' + esc(e && e.message) + '</div>'; }
  }

  function lastAiMes() {
    const list=doc().querySelectorAll('#chat .mes'),rows=rawChatArr();
    for(let i=list.length-1;i>=0;--i){
      const el=list[i],id=el.getAttribute('mesid')??el.getAttribute('data-mesid');
      const row=/^\d+$/.test(id||'')?rows[Number(id)]:null;
      if(el.matches('.is_user,.is_system,[is_user="true"],[is_system="true"]')||row?.is_user||row?.is_system||row?.role==='user'||row?.role==='system')continue;
      const raw=row?.mes??row?.message??row?.swipes?.[row.swipe_id??0];
      if(typeof raw==='string'?STATUS_TAG_RE.test(raw):el.querySelector('.mes_text .km-status-slot[data-km-status="1"]'))return el;
    }
    return null;
  }

  function ensureHost() {
    var d = doc();
    var mes = lastAiMes();
    if (!mes) {
      var stale = d.getElementById(HOST_ID);
      if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
      return null;
    }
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
          runAct(act.getAttribute('data-hb-act'), act.getAttribute('data-hb-value'));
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
  // 春日衣柜由工具/同步春日服装.cjs从素材清单写入。每种姿势只存一份。
  var SPR_CLOTHES = {"朝仓茜野":{"睡衣":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/d0bcab26fe6cdb94e1376321.webp"],"泳装":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/219cdbf92f7c65907f26977c.webp"]},"春日葵":{"睡衣":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/0f97800d3f01a803d68d9ec6.webp","https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/2503f50f78ea447ee5a18ec6.webp"],"泳装":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/0c793a771abb71c73b2ef3ee.webp","https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/75bdca1480b45847cf2bd8a0.webp"]},"白蔵主":{"睡衣":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/6c127bcb9ae79ca8c921d1b4.webp"],"泳装":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/3ed69c5b8d99fd9b30341d72.webp"]},"御神木之灵":{"睡衣":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/2ec9218a812431c6772facec.webp"],"泳装":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/7dd1bfc532adfcd24aad8088.webp"]},"春日久美子":{"睡衣":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/3ceaa9d4f69663cb5e77566e.webp"],"泳装":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/82ccb8bbf13f49ff2759239d.webp"]},"吉川美穗":{"睡衣":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/108baf2f2f4517679dc9d133.webp"],"泳装":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/1e100a4a3163d785a121899c.webp"]},"水野千晴":{"睡衣":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/fdce7aa0f48eee730102c82e.webp"],"泳装":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/98c882b4224cf7975b0d721e.webp"]},"西村百花":{"睡衣":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/611be257a065126045202b42.webp"],"泳装":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/b80361e94787b2ef5c72fe2a.webp"]},"神代凛音":{"睡衣":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/b896176504116a8e5aab9243.webp","https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/a2653b6c77f9e479dbddbb80.webp","https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/aa4445a66a26f4161e9357af.webp"],"泳装":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/e280f137841802117d77f7da.webp","https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/e6ce3898d84b506cca32fb5d.webp","https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/eafe645f339427538e2aee57.webp"]},"藤宫紫苑":{"睡衣":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/d12107fe21323d7cf9842578.webp","https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/6d7e41b42cf51bf6f7d20b30.webp","https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/74738274b14194b487aca96b.webp"],"泳装":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/661f5215ea04b690b3db9295.webp","https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/9a3d51d93e7e3ccb622be499.webp","https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/932542a631dfdd015d7d7f79.webp"]},"山上椿芽":{"睡衣":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/a45466f646e696c033ba02fc.webp","https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/51cff066da62e59f8ab099e4.webp"],"泳装":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/542124950b156a8d7ed67150.webp","https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/3dd20949dc8bb586a21c6b68.webp"]},"白坂结奈":{"睡衣":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/4283367ebb88087ce5c0b87e.webp"],"泳装":["https://cesareborgia576-cloud.github.io/haruharu-portraits/assets/a4867efc2e5ff47f86509826.webp"]}};
  function springOutfit(c) {
    var suit = String(c.服装 || '便服').trim();
    if (/^(?:内衣|内衣裤|仅着内衣|只剩内衣|只穿内衣)$/.test(suit)) return '内衣';
    if (suit !== '便服' || c.服装状态 === '全裸') return suit;
    // 旧档的服装字段可能由变量框架补成便服。只认明确的整套描述。
    var desc = String(c.穿着 || '').trim();
    var last = desc.split(/[，,。！!；;]/).map(function(s){return s.trim();}).filter(Boolean).pop() || '';
    if (/^(?:只剩内衣|仅剩内衣|内衣)$/.test(c.服装状态 || '') ||
        /^(?:身上)?(?:脱得|脱到|脱的)?(?:只剩下?|仅剩下?|只穿着?|仅穿着?|仅着|只着)?(?:一套)?(?:[黑白红粉蓝紫]色)?(?:内衣裤?|内衣和内裤|胸罩和内裤|文胸和内裤)$/.test(last)) return '内衣';
    if (/^(?:身上)?(?:穿着|换上了?|身穿)?(?:泳装|泳衣|比基尼)[。！! ]*$/.test(desc)) return '泳装';
    return suit;
  }
  function springClothesList(n, row) {
    var sets = SPR_CLOTHES[n];
    if (!sets || !sets.泳装) return null;
    if (!row) row = (readSD().主要角色列表 || {})[n];
    if (!row || s11WorkMode() !== 'spring') return null;
    if (/^(即将睡觉|准备睡觉|已睡觉|已睡眠)$/.test(row.角色状态 || '')) return sets.睡衣;
    var rawSuit = String(row.服装 || '').trim();
    if (/^(睡衣|睡裙|居家睡衣)$/.test(rawSuit)) return sets.睡衣;
    if (String(row.正在做 || '').trim() === '睡觉' && row.服装状态 !== '全裸' && !/^(泳装|内衣|裸体)$/.test(springOutfit(row))) return sets.睡衣;
    var suit = springOutfit(row);
    if (/^(泳装|内衣)$/.test(suit)) return sets.泳装;
    if (suit !== '裸体' && row.服装状态 !== '全裸') {
      var wear = String(row.穿着 || '').trim();
      if (/(?:睡衣|睡裙|吊带睡|缎面睡|丝质睡|真丝睡|棉质睡|寝衣|睡袍)/.test(wear) &&
          !/(?:脱下|脱掉|换下|褪下|脱了)(?:了)?[^，。；;]*(?:睡衣|睡裙|寝衣|睡袍)/.test(wear)) {
        return sets.睡衣;
      }
    }
    return null;
  }
  TOP.__SPR_CLOTHES_LIST = springClothesList;
  window.addEventListener('pagehide', function () {
    if (TOP.__SPR_CLOTHES_LIST === springClothesList) delete TOP.__SPR_CLOTHES_LIST;
  });
  function springGallery() {
    var base = pickFn('__SPR_GALLERY_URLS') || {}, out = Object.assign({}, base);
    Object.keys(SPR_CLOTHES).forEach(function (n) {
      var gallery = out[n] = Object.assign({}, base[n]);
      ['睡衣','泳装'].forEach(function (type) {
        var poses = SPR_CLOTHES[n][type];
        poses.forEach(function (url,i) {
          gallery[(type === '泳装' ? '泳装／内衣' : type) + (poses.length > 1 ? ' '+(i+1) : '')] = url;
        });
      });
    });
    return out;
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
    var m = doc().getElementById('kxq-standings-mask');
    if (!m) return;
    if (m.open && typeof m.close === 'function') m.close();
    m.remove();
  }
  function openIlluManagerSpring() {
    /* ★ 2026-12-09：春日的插图管理器 —— 数据=春 10 自带静态池（__thIlluRender.pools），
       角色/动作全按春日；不再吃文字版会话残留的夏日 __KXQ_POOLS。 */
    var d = doc();
    var rd = (TOP && TOP.document && TOP.document.body) ? TOP.document : d;
    var old = rd.getElementById('kxq-illumgr-mask'), prevWho = '';
    if (old) { try { var onTab = old.querySelector('.kxq-st-tab.on'); if (onTab) prevWho = String(onTab.getAttribute('data-st') || ''); } catch (ePrev) {} old.remove(); }
    /* ★ 2026-12-09：数据源用专用名 __SPR_ILLU_POOLS（春 10 独占导出），
       不再读 __thIlluRender —— 那个名字夏日 10 也写，模式切换后会残留夏日池。 */
    var active = springArt.current();
    var pools = active.pools; // __SPR_ILLU_POOLS
    var ORDER = ['白坂结奈','藤宫紫苑','西村百花','山上椿芽','春日久美子','春日葵','神代凛音','朝仓茜野','水野千晴','神谷奈绪','桃崎千鹤','吉川美穗','春日静奈','香本千玲','月读澪','斋宫若叶','御神木之灵','白蔵主','月读铃','黑川纱纪'];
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
    _imcss2.textContent = '#kxq-illumgr-mask .kxq-st-panel{width:min(980px,96vw);max-height:90vh;overflow:auto;background:#121215;border:1px solid rgba(212,176,106,.30);border-radius:14px;box-shadow:0 18px 44px rgba(0,0,0,.65);padding:14px;font-family:"Noto Sans SC","Source Han Sans SC","PingFang SC","Microsoft YaHei UI","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased;}' + '#kxq-illumgr-mask .kxq-st-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid rgba(212,176,106,.16);}' + '#kxq-illumgr-mask .kxq-st-head b{font-family:"Noto Serif SC","Source Han Serif SC","Songti SC",serif;font-size:16px;font-weight:600;color:#ebd29c;letter-spacing:.1em;}' + '#kxq-illumgr-mask .kxq-st-x{width:32px;height:32px;border:1px solid rgba(212,176,106,.28);border-radius:8px;background:#19191d;color:#ebe7df;cursor:pointer;font-size:14px;}' + '#kxq-illumgr-mask .kxq-st-tabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;}' + '#kxq-illumgr-mask .kxq-st-tab{padding:5px 11px;border:1px solid rgba(212,176,106,.18);border-radius:8px;background:#18181b;color:#a8a298;cursor:pointer;font-size:12px;}' + '#kxq-illumgr-mask .kxq-st-tab.on{background:rgba(212,176,106,.22);color:#f6e8c6;border-color:rgba(212,176,106,.58);font-weight:600;}' + '#kxq-illumgr-mask .kxq-st-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;}' + '#kxq-illumgr-mask .kxq-st-tile{background:#19191d;border:1px solid rgba(212,176,106,.16);border-radius:10px;padding:6px;text-align:center;}' + '#kxq-illumgr-mask .kxq-st-spr{height:190px;display:flex;align-items:flex-end;justify-content:center;overflow:hidden;}' + '#kxq-illumgr-mask .kxq-st-spr.kxq-spring{height:auto !important;max-height:190px;overflow:visible !important;align-items:flex-start;}' + '#kxq-illumgr-mask .kxq-st-spr.kxq-spring img{max-height:185px;max-width:100%;width:auto;display:block;margin:0 auto;}' + '#kxq-illumgr-mask .kxq-st-lab{font-size:11px;color:#c9c3b8;margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' + '#kxq-illumgr-mask .kxq-im-body{display:block;}' + '#kxq-illumgr-mask .kxq-im-body .hb-title{margin:10px 0 6px;}';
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
        acts.push({ act: kk.slice(pre.length), urls: pools[kk], source:active.sources[kk] });
      }
      if (!acts.length) { body.innerHTML = '<div class="hb-empty">这个人还没有插图</div>'; return; }
      var g = d.createElement('div'); g.className = 'kxq-st-grid'; body.appendChild(g);
      for (var ai = 0; ai < acts.length; ai++) {
        (function (it) {
          var tile = d.createElement('div'); tile.className = 'kxq-st-tile';
          var spr = d.createElement('div'); spr.className = 'kxq-st-spr kxq-spring';
          var img = d.createElement('img'); img.src = it.urls[0]; img.alt = it.act; img.loading = 'lazy';
          spr.appendChild(img);
          var lab = d.createElement('div'); lab.className = 'kxq-st-lab'; lab.textContent = it.source+' · '+it.act + (it.urls.length > 1 ? '（' + it.urls.length + '）' : '');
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
    if (have.length) { try { paintSpring(prevWho && have.indexOf(prevWho) >= 0 ? prevWho : have[0]); } catch (eP2) {} }
    else body.innerHTML = '<div class="hb-empty">还没有春日插图数据</div>';
  }

function openIlluManager() {
    var _wmi = s11WorkMode();
    if (_wmi === 'spring') { openIlluManagerSpring(); return; }
    if (_wmi !== 'summer') {
      try {
        var _spq = pickFn('__SPR_ILLU_POOLS') || {};
        var _xpq = pickFn('__KXQ_POOLS') || {};
        var _sOK = _spq && Object.keys(_spq).length > 0;
        var _xOK = _xpq && Object.keys(_xpq).length > 0;
        if (_sOK && !_xOK) { openIlluManagerSpring(); return; }
      } catch (eIMQ) {}
    }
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
    _imcss.textContent = '#kxq-illumgr-mask .kxq-st-panel{width:min(980px,96vw);max-height:90vh;overflow:auto;background:#121215;border:1px solid rgba(212,176,106,.30);border-radius:14px;box-shadow:0 18px 44px rgba(0,0,0,.65);padding:14px;font-family:"Noto Sans SC","Source Han Sans SC","PingFang SC","Microsoft YaHei UI","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased;}' + '#kxq-illumgr-mask .kxq-st-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid rgba(212,176,106,.16);}' + '#kxq-illumgr-mask .kxq-st-head b{font-family:"Noto Serif SC","Source Han Serif SC","Songti SC",serif;font-size:16px;font-weight:600;color:#ebd29c;letter-spacing:.1em;}' + '#kxq-illumgr-mask .kxq-st-x{width:32px;height:32px;border:1px solid rgba(212,176,106,.28);border-radius:8px;background:#19191d;color:#ebe7df;cursor:pointer;font-size:14px;}' + '#kxq-illumgr-mask .kxq-st-tabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;}' + '#kxq-illumgr-mask .kxq-st-tab{padding:5px 11px;border:1px solid rgba(212,176,106,.18);border-radius:8px;background:#18181b;color:#a8a298;cursor:pointer;font-size:12px;}' + '#kxq-illumgr-mask .kxq-st-tab.on{background:rgba(212,176,106,.22);color:#f6e8c6;border-color:rgba(212,176,106,.58);font-weight:600;}' + '#kxq-illumgr-mask .kxq-st-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;}' + '#kxq-illumgr-mask .kxq-st-tile{background:#19191d;border:1px solid rgba(212,176,106,.16);border-radius:10px;padding:6px;text-align:center;}' + '#kxq-illumgr-mask .kxq-st-spr{height:190px;display:flex;align-items:flex-end;justify-content:center;overflow:hidden;}' + '#kxq-illumgr-mask .kxq-st-lab{font-size:11px;color:#c9c3b8;margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' + '#kxq-illumgr-mask .kxq-im-body{display:block;}' + '#kxq-illumgr-mask .kxq-im-body .hb-title{margin:10px 0 6px;}';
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

    function s11WorkMode() {
    var m = '';
    try { var _f = pickFn('sprWorkModeNow'); if (typeof _f === 'function') m = String(_f() || ''); } catch (eW0) {}
    if (m !== 'spring' && m !== 'summer') {
      try {
        var _ls = (TOP && TOP.localStorage) ? TOP.localStorage : window.localStorage;
        m = String((_ls && _ls.getItem('SPR_CONTENT_MODE')) || '');
      } catch (eW1) {}
    }
    if (m !== 'spring' && m !== 'summer') {
      try {
        var _vd = Mvu.getMvuData({ type: 'message', message_id: 'latest' });
        if (!_vd) { try { _vd = Mvu.getMvuData({ type: 'chat' }); } catch (eW1b) {} }
        var _wmv = _vd && _vd.stat_data && _vd.stat_data.全局 && _vd.stat_data.全局.作品模式;
        if (_wmv === '原创') m = 'spring'; else if (_wmv === '原作') m = 'summer';
      } catch (eW2) {}
    }
    if (m !== 'spring' && m !== 'summer') {
      var _sg = pickFn('__SPR_GALLERY_URLS') || {};
      var _xg = pickFn('__KXQ_GALLERY_URLS') || {};
      var _s2 = Object.keys(_sg).length > 0, _x2 = Object.keys(_xg).length > 0;
      if (_s2 !== _x2) m = _s2 ? 'spring' : 'summer';
    }
    return m;
  }

  function openStandings(who) {
    var d = doc();
    var rd = (TOP && TOP.document && TOP.document.body) ? TOP.document : d;
    closeStandings();
    ensureStyle();
    var springData = pickFn('__SPR_GALLERY_URLS') || {};
    var summerData = pickFn('__KXQ_GALLERY_URLS') || {};
    var m = s11WorkMode();
    var isSpring = (m === 'spring');
    var sOK = Object.keys(springData).length > 0;
    var xOK = Object.keys(summerData).length > 0;
    if (!isSpring && m !== 'summer' && !xOK && sOK) isSpring = true;
    var data = isSpring ? springGallery() : summerData;
    var names = Object.keys(data);
    var ORDER = isSpring
      ? ['白坂结奈','藤宫紫苑','西村百花','山上椿芽','春日久美子','春日葵','神代凛音','朝仓茜野','水野千晴','神谷奈绪','桃崎千鹤','吉川美穗','春日静奈','香本千玲','月读澪','斋宫若叶','白蔵主','御神木之灵','月读铃','黑川纱纪','花守千夏','朝仓日和']
      : ['结衣','莉音','美雪','镜','灯里','凉花','雫','美月'];
    names.sort(function (a, b) { var ia = ORDER.indexOf(a), ib = ORDER.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
    var cur = (who && data[who]) ? who : names[0];
    var mask = rd.createElement('dialog'); mask.id = 'kxq-standings-mask';
    mask.setAttribute('aria-label', '立绘图鉴');
    mask.innerHTML = '<div class="kxq-st-panel"><div class="kxq-st-head"><b>立绘图鉴</b><button type="button" class="kxq-st-x" aria-label="关闭立绘图鉴">✕</button></div><div class="kxq-st-tabs"></div><div class="kxq-st-grid"></div></div>';
    rd.body.appendChild(mask);
    mask.addEventListener('cancel', function (e) { e.preventDefault(); closeStandings(); });
    mask.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeStandings(); }
    });
    mask.addEventListener('click', function (e) { if (e.target === mask) closeStandings(); });
    mask.querySelector('.kxq-st-x').onclick = closeStandings;
    try { mask.showModal(); } catch (eModal) { mask.setAttribute('open', ''); mask.querySelector('.kxq-st-x').focus(); }
    var tabs = mask.querySelector('.kxq-st-tabs');
    var grid = mask.querySelector('.kxq-st-grid');
    if (!names.length) {
      tabs.textContent = (isSpring ? '春日' : '夏日') + '立绘数据尚未加载';
      var retry = rd.createElement('button');
      retry.type = 'button'; retry.textContent = '重新加载';
      retry.onclick = function () { openStandings(who); };
      grid.appendChild(retry);
      return;
    }
    function paint(w) {
      stopStandTimers();
      cur = w;
      var ts = tabs.querySelectorAll('.kxq-st-tab');
      for (var i = 0; i < ts.length; i++) {
        var active = ts[i].getAttribute('data-st') === w;
        ts[i].className = 'kxq-st-tab' + (active ? ' on' : '');
        ts[i].setAttribute('aria-pressed', String(active));
        if (active && ts[i].scrollIntoView) ts[i].scrollIntoView({block:'nearest', inline:'nearest'});
      }
      grid.innerHTML = '';
      grid.scrollTop = 0;
      var list = [];
      var _ord = isSpring ? Object.keys(data[w] || {}) : ['便服','泳装','制服','裸体','半脱','睡觉'];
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
          var tm = it.contain || frames <= 1 ? null : setInterval(function () {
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

  function runAct(a, value) {
    try {
      if (a.indexOf('cm:') === 0) { setContentMode(a.slice(3)); return; }
      if (a === 'ava-') { bumpScale('th_ava_scale', -0.1); return; }
      if (a === 'ava+') { bumpScale('th_ava_scale', 0.1); return; }
      if (a === 'illu-') { bumpScale('th_illu_scale', -0.1); return; }
      if (a === 'illu+') { bumpScale('th_illu_scale', 0.1); return; }
      if (a === 'stand-') { bumpScale('th_stand_scale', -0.1); return; }
      if (a === 'stand+') { bumpScale('th_stand_scale', 0.1); return; }
      if (a === 'ava-upload') { s11PickAvatar(); return; }
      if (a === 'ava-clear') { s11ClearAvatar(); toast('头像已删除'); return; }
      if (a === 'toggle-absent-chars') { state.charsAbsentOpen = !state.charsAbsentOpen; state.lastSig = ''; render(true); return; }
      if (a === 'toggle-absent-kus') { state.kusAbsentOpen = !state.kusAbsentOpen; state.lastSig = ''; render(true); return; }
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

      if (a === 'floors') {
        var rc = pickFn('__TH_FLOORS__');
        if (rc && typeof rc.open === 'function') { rc.open('history'); return; }
        toast('历史楼层模块未就绪'); return;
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
        var block = !cur;
        if (isIll && value) {
          if (value !== 'show' && value !== 'hide') return;
          block = value === 'hide';
          if (block === (localStorage.getItem('SPR_ILLUST_BLOCK') === '1')) return;
        }
        try { localStorage.setItem(isIll ? 'SPR_ILLUST_BLOCK' : 'SPR_SPRITE_BLOCK', block ? '1' : '0'); } catch (e3) {}
        try { if (typeof ap === 'function') ap(); } catch (e4) {}
        /* ★ 2026-11-26：正文里的插图块归 22 管，10-core 的 thApplyIllustBlock
           只管游戏版那一套 —— 文字版必须让 22 当场撤块重扫，不然按了没反应。 */
        try { var ab = pickFn('__thIlluApplyBlock'); if (typeof ab === 'function') ab(); } catch (e5) {}
        if (!value) toast((isIll ? '插图屏蔽' : '立绘屏蔽') + '：' + (cur ? '已关闭' : '已开启'));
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
        var _nv = value || ((_wv === 'white') ? 'gold' : 'white');
        if ((_nv !== 'white' && _nv !== 'gold') || _nv === _wv) return;
        try { localStorage.setItem('haru_skin_variant', _nv); localStorage.setItem('haru_no_skin', '0'); } catch (eW1) {}
        try { injectTextSkin(); } catch (eW2) {}
        try { inkApply(); } catch (eW3) {}
        if (!value) toast('美化主题：' + (_nv === 'white' ? '白纸像素' : '暗金卷轴'));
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
  try {
    var _invStatusVer = function () { verNew.at = 0; state.lastSig = ''; try { render(true); } catch (eR) {} };
    window.__haruStatusVerInvalidate = _invStatusVer;
    if (TOP && TOP !== window) TOP.__haruStatusVerInvalidate = _invStatusVer;
  } catch (eInvS) {}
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
      var prefs = state.tab === 5 ? textPrefs() : null;
      var artSig=springArt.update(sd);
      var _avaSig = (s11HasCustomAvatar() ? '1' : '0') + ':' + resolveUserAvatarUrl().length;
      var sig = JSON.stringify([artSig,sd.NPC列表,sd['苦主列表'],state.tab, state.charsAbsentOpen, state.kusAbsentOpen, _avaSig, prefs, isNew, sd['主角信息'], sd['主要角色列表'], sd['背包'], sd['时间'], sd['全局'], _chatN, LIVE.text, LIVE.seq]);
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
      var focused = prefs && host.contains(doc().activeElement) && doc().activeElement.getAttribute('data-hb-value');
      host.innerHTML = '<div class="th th-gold sb s1">' + tabs + '<div class="' + bodyCls + '"><div class="sb-page">' + renderTab(sd, prefs) + '</div></div></div>';
      if (focused) {
        var nextFocus = host.querySelector('[data-hb-value="' + focused + '"]');
        if (nextFocus) nextFocus.focus({preventScroll:true});
      }
      try { host.classList.remove('hb-map-tall'); } catch (eMapTall) {}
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
  try {
    var _onAvaUpd = function () { state.lastSig = ''; try { render(true); } catch (eAu) {} };
    window.addEventListener('th-avatar-updated', _onAvaUpd);
    if (TOP && TOP !== window) TOP.addEventListener('th-avatar-updated', _onAvaUpd);
  } catch (eAuBind) {}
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
