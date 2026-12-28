(function () {
  'use strict';
  /* SPR_HARD_GATE：文字版不挂游戏选择 */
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
    if (_sprGM === 'text') return;
  } catch (eGG0) {}

  /* 2026-12-07：每次页面/脚本初始化都清掉上次选择，否则新开游戏回到不了作品 2 选 1 */
  try { window.__kxqGameChosen = ''; window.__kxqGameSelectDismissed = false; window.__kxqForceSelect = false; window.__kxqProceed = false; } catch (eReset) {}

  var HOST = (function () {
    try { if (window.top && window.top.document && window.top.document.body) return window.top; } catch (e) {}
    return window;
  })();
  function getDoc() { try { return HOST.document || document; } catch (e) { return document; } }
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
var kxqAsk=function ask(H,title,notice){
 const d=H.document;
 if(d.getElementById('kxq-confirm-change'))return Promise.resolve(false);
 return new Promise(resolve=>{
 const wrap=d.createElement('div'),prev=d.activeElement;
 wrap.id='kxq-confirm-change';wrap.setAttribute('role','alertdialog');wrap.setAttribute('aria-modal','true');wrap.setAttribute('aria-labelledby','kxq-change-heading');
 wrap.style.cssText='position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;padding:18px;background:#100f17ad;backdrop-filter:blur(5px);color:#fff5da;font:16px/1.75 system-ui,sans-serif;box-sizing:border-box';
 wrap.innerHTML='<div style="width:min(390px,100%);box-sizing:border-box;padding:24px;border-radius:18px;border:1px solid #d4b47988;background:linear-gradient(135deg,#2b2934,#171820);box-shadow:0 18px 80px #0008"><strong id="kxq-change-heading" style="font-size:20px;color:#f7dfad"></strong><div style="margin:14px 0 22px;color:#eee9e1"></div><footer style="display:flex;gap:12px;justify-content:end;flex-wrap:wrap"><button type="button" style="font:inherit;padding:8px 16px;background:#ffffff0c;border-radius:10px;border:1px solid #ffffff47;color:inherit;cursor:pointer">取消</button><button type="button" style="font:inherit;font-weight:bold;padding:8px 16px;background:#f2d39c;border:0;border-radius:10px;color:#30271d;cursor:pointer">确认切换并刷新</button></footer></div>';
 wrap.querySelector('strong').textContent=title;
 wrap.querySelector('strong+div').textContent=notice||'切换时会刷新网页，清理当前界面的临时缓存。这是正常现象，刷新后重新进入这张角色卡即可。';
 const [no,yes]=wrap.querySelectorAll('button');
 if(notice){yes.remove();no.textContent='知道了'}
 function finish(ok){wrap.remove();d.removeEventListener('keydown',key,true);if(prev?.isConnected)prev.focus?.();resolve(ok)}
 function key(e){if(e.key==='Escape'||e.key==='Tab'){e.preventDefault();e.stopPropagation();if(e.key==='Escape')finish(false);else (d.activeElement===no&&!notice?yes:no).focus()}}
 no.onclick=()=>finish(false);yes.onclick=()=>finish(true);
 wrap.onclick=e=>{e.stopPropagation();if(e.target===wrap)finish(false)};
 d.addEventListener('keydown',key,true);(d.fullscreenElement||d.body).appendChild(wrap);no.focus()
 })
};
  /* 2026-12-08：开局先藏住原版标题内层，等作品选择页贴上来再露，避免第二页先闪 */
  try { var _bootD = getDoc(); if (_bootD && _bootD.body) _bootD.body.classList.add('kxq-boot'); } catch (eBoot0) {}
  setTimeout(function () { try { var _bootD2 = getDoc(); if (_bootD2 && _bootD2.body) _bootD2.body.classList.remove('kxq-boot'); } catch (eBoot1) {} }, 2500);

  function setMode(v) {
    try {
      var M = (HOST && HOST.Mvu) || window.Mvu || (window.top && window.top.Mvu);
      if (!M) {
        for (var i = 0; i < getDoc().querySelectorAll('iframe').length; i++) {
          try { var w = getDoc().querySelectorAll('iframe')[i].contentWindow; if (w && w.Mvu) { M = w.Mvu; break; } } catch (e) {}
        }
      }
      if (!M || !M.getMvuData || !M.replaceMvuData) return;
      var root = M.getMvuData({ type: 'chat' }) || { stat_data: {} };
      var base = root.stat_data || root.sata_data || {};
      if (!base.全局 || typeof base.全局 !== 'object') base.全局 = {};
      base.全局.作品模式 = v;
      root.stat_data = base;
      var p = M.replaceMvuData(root, { type: 'chat' }); if (p && p.catch) p.catch(function () {});

    } catch (e) {}
  }

  var STYLE_ID = 'kxq-game-select-style';
  var OVERLAY_CLASS = 'kxq-game-select';
  var BG_URL = 'https://cdn.jsdelivr.net/gh/cesareborgia576-cloud/haruharu-shrine-v3@main/shrine_v3/yard_day.jpg';

  function ensureStyle(d) {
    if (d.getElementById(STYLE_ID)) return;
    var st = d.createElement('style');
    st.id = STYLE_ID;
    st.textContent = `
body.kxq-boot .th-gal-title-screen .th-gal-title-inner{visibility:hidden !important;}
.${OVERLAY_CLASS}{
  position:absolute;inset:0;z-index:2147483000;display:flex;flex-direction:column;
  overflow:hidden;color:#f6e3b4;
  font-family:system-ui,-apple-system,"Noto Sans SC","Microsoft YaHei",sans-serif;
  background:linear-gradient(180deg,rgba(8,6,3,.42) 0%,rgba(8,6,3,.62) 48%,rgba(6,5,3,.9) 100%),url("${BG_URL}") center/cover no-repeat;
  --kg-gold:#f6e3b4;--kg-gold2:#e0b96f;--kg-gold3:#c8a45c;--kg-muted:#cbb98f;--kg-line:rgba(200,164,92,.34);
  --kg-serif:"Noto Serif SC","Songti SC","STSong","SimSun",serif;
}
.${OVERLAY_CLASS}::after{
  content:"";position:absolute;inset:0;pointer-events:none;z-index:2;
  background:radial-gradient(120% 100% at 50% 48%,transparent 44%,rgba(0,0,0,.66) 100%);
}
.${OVERLAY_CLASS} .kg-stage{position:relative;z-index:3;flex:1 1 auto;min-height:0;display:flex;flex-direction:column;
  overflow-y:auto;padding:clamp(8px,2.1vh,22px) clamp(12px,3vw,30px);box-sizing:border-box;}
/* 通用底部 */
.${OVERLAY_CLASS} .kg-foot{flex:0 0 auto;display:flex;align-items:center;justify-content:center;gap:8px;margin-top:clamp(6px,1.2vh,12px)}
.${OVERLAY_CLASS} .kg-ghost{padding:5px 14px;border-radius:999px;cursor:pointer;border:1px solid rgba(226,184,87,.42);
  background:rgba(14,10,6,.68);color:#f2dfb2;font-size:10.5px;letter-spacing:.14em;}
.${OVERLAY_CLASS} .kg-ghost:hover{border-color:#ffe49c;color:#fff8e0;background:rgba(214,168,72,.2)}
.${OVERLAY_CLASS} .kg-note{flex:0 0 auto;text-align:center;font-size:9.5px;letter-spacing:.12em;color:rgba(235,214,168,.72);margin-top:4px;text-shadow:0 1px 4px rgba(0,0,0,.85)}

/* ══ A · 双子卡（不截字 + 高亮暗金立体标题） ══ */
.${OVERLAY_CLASS} .kgA-head{flex:0 0 auto;text-align:center}
.${OVERLAY_CLASS} .kgA-eyebrow{font-size:9.5px;letter-spacing:.36em;color:#f3dca6;text-transform:uppercase;text-shadow:0 1px 6px rgba(0,0,0,.95)}
.${OVERLAY_CLASS} .kgA-title{
  margin-top:4px;font-family:var(--kg-serif);font-weight:900;letter-spacing:.16em;line-height:1.1;
  font-size:clamp(26px,4.8vh,48px);
  background:linear-gradient(180deg,#fffef4 0%,#ffebb0 28%,#f0c154 62%,#c98d26 88%,#f6d884 100%);
  -webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent;
  filter:drop-shadow(0 1px 0 rgba(52,28,4,.98)) drop-shadow(0 4px 10px rgba(0,0,0,.96)) drop-shadow(0 0 22px rgba(245,198,90,.75));
}
.${OVERLAY_CLASS} .kgA-sub{margin-top:4px;font-size:10px;letter-spacing:.3em;color:#f4dfa9;text-shadow:0 1px 6px rgba(0,0,0,.95)}
.${OVERLAY_CLASS} .kgA-rule{display:flex;align-items:center;gap:10px;width:min(92%,620px);margin:clamp(6px,1.2vh,13px) auto 0}
.${OVERLAY_CLASS} .kgA-rule::before,.${OVERLAY_CLASS} .kgA-rule::after{content:"";height:1px;flex:1;
  background:linear-gradient(90deg,transparent,rgba(240,198,104,.75),transparent)}
.${OVERLAY_CLASS} .kgA-rule span{font-size:10px;letter-spacing:.42em;color:#ffdf8c;white-space:nowrap;text-shadow:0 1px 6px rgba(0,0,0,.95)}
.${OVERLAY_CLASS} .kgA-works{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:1fr 1fr;gap:clamp(8px,1.6vw,16px);
  width:min(96%,760px);margin:clamp(6px,1.3vh,14px) auto 0;align-items:stretch}
.${OVERLAY_CLASS} .kgA-card{
  position:relative;display:flex !important;flex-direction:column !important;align-items:stretch !important;justify-content:space-between !important;
  width:100% !important;box-sizing:border-box !important;height:auto !important;min-height:0;
  text-align:left !important;overflow:hidden;
  padding:clamp(10px,1.6vh,16px) clamp(12px,1.8vw,18px) !important;
  border:1px solid rgba(226,184,87,.48);border-radius:14px;
  background:linear-gradient(160deg,#221c13,#0f0c08);color:#f6e3b4;cursor:pointer;
  box-shadow:0 10px 26px rgba(0,0,0,.52),inset 0 1px 0 rgba(255,238,190,.1);
  transition:transform .25s,border-color .25s,box-shadow .25s;
}
.${OVERLAY_CLASS} .kgA-card .kgA-bg{position:absolute;inset:0;transform:scale(1.02);transition:transform .5s}
.${OVERLAY_CLASS} .kgA-card.spring .kgA-bg{background:radial-gradient(120% 92% at 18% 0%,rgba(226,184,87,.18),transparent 58%),radial-gradient(80% 60% at 80% 100%,rgba(90,72,40,.32),transparent 70%),linear-gradient(160deg,#241d12,#0b0906 72%)}
.${OVERLAY_CLASS} .kgA-card.summer .kgA-bg{background:radial-gradient(120% 92% at 82% 0%,rgba(150,166,176,.14),transparent 58%),radial-gradient(80% 60% at 18% 100%,rgba(60,54,46,.32),transparent 70%),linear-gradient(160deg,#1b1a20,#0b0a0d 72%)}
.${OVERLAY_CLASS} .kgA-card::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,transparent 45%,rgba(6,5,4,.72) 100%)}
.${OVERLAY_CLASS} .kgA-wm{position:absolute;right:-4px;bottom:-14%;font-family:var(--kg-serif);font-weight:900;
  font-size:clamp(80px,12vh,138px);line-height:1;color:rgba(246,227,180,.06);pointer-events:none}
.${OVERLAY_CLASS} .kgA-top{position:relative;z-index:2;width:100%;display:flex;align-items:center;justify-content:space-between;flex:0 0 auto}
.${OVERLAY_CLASS} .kgA-badge{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;
  border:1px solid rgba(226,184,87,.52);background:rgba(10,8,5,.58);font-size:9px;letter-spacing:.12em;color:#f3cf7a}
.${OVERLAY_CLASS} .kgA-badge i{width:4px;height:4px;border-radius:50%;background:#f3cf7a;box-shadow:0 0 7px #f3cf7a}
.${OVERLAY_CLASS} .kgA-idx{font-family:var(--kg-serif);font-size:14px;color:rgba(246,227,180,.46)}
.${OVERLAY_CLASS} .kgA-body{position:relative;z-index:2;width:100%;margin-top:0;padding:6px 0 4px;flex:1 1 auto;display:flex;flex-direction:column;justify-content:center}
.${OVERLAY_CLASS} .kgA-body h2{margin:0;font-family:var(--kg-serif);font-weight:900;letter-spacing:.06em;line-height:1.15;
  font-size:clamp(18px,2.9vh,28px);
  background:linear-gradient(180deg,#fffdf0,#ffe7a3 48%,#d9a344);
  -webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent}
.${OVERLAY_CLASS} .kgA-body h2 span{font-size:.62em;-webkit-text-fill-color:rgba(246,227,180,.78);margin-left:.1em}
.${OVERLAY_CLASS} .kgA-body p{margin:5px 0 0;font-size:clamp(10px,1.45vh,12px);line-height:1.55;color:rgba(232,216,180,.9)}
.${OVERLAY_CLASS} .kgA-foot{position:relative;z-index:2;width:100%;flex:0 0 auto;margin-top:6px;padding-top:6px;border-top:1px solid rgba(226,184,87,.24);
  display:flex;align-items:center;justify-content:space-between;font-size:10.5px;letter-spacing:.16em;color:#f3cf7a}
.${OVERLAY_CLASS} .kgA-arrow{font-size:14px;transition:transform .25s}
.${OVERLAY_CLASS} .kgA-card:hover,.${OVERLAY_CLASS} .kgA-card:focus-visible{transform:translateY(-4px);border-color:rgba(226,184,87,.78);
  box-shadow:0 18px 40px rgba(0,0,0,.55),0 0 22px rgba(200,164,92,.14);outline:none}
.${OVERLAY_CLASS} .kgA-card:hover .kgA-bg{transform:scale(1.06)}
.${OVERLAY_CLASS} .kgA-card:hover .kgA-arrow{transform:translateX(5px);color:#fff6d8}

@media (max-width:520px){
  .${OVERLAY_CLASS} .kgA-works{grid-template-columns:1fr;overflow-y:auto}
  .${OVERLAY_CLASS} .kgA-card{min-height:150px}

}
/* 短卡框也要同时看得见两作，按卡框而非浏览器高度收排。 */
.kxq-game-select{container:workpick / size}
#th-gal-shell-root:has(.th-gal-title-screen:not([hidden])){overflow:clip!important}
@container workpick (max-height:340px){
 .kxq-game-select .kg-stage{padding:8px 10px}
 .kxq-game-select .kgA-head{display:flex;flex-direction:column;align-items:center}
 .kxq-game-select .kgA-eyebrow,.kxq-game-select .kgA-sub{display:none}
 .kxq-game-select .kgA-title{font-size:clamp(18px,10cqh,28px);line-height:1.12;margin:0}
 .kxq-game-select .kgA-rule{margin-top:3px;width:68%}
 .kxq-game-select .kgA-works{grid-template-columns:repeat(2,minmax(0,1fr));margin-top:6px;min-height:84px;gap:8px;overflow:visible}
 .kxq-game-select .kgA-card{min-height:0;min-width:0;padding:7px 10px!important;border-radius:10px}
 .kxq-game-select .kgA-body h2{font-size:clamp(16px,5.4cqw,22px)}
 .kxq-game-select .kgA-body{padding:4px 0}
 .kxq-game-select .kgA-foot{margin-top:0;padding-top:4px}
 .kxq-game-select .kg-foot{margin-top:5px}
 .kxq-game-select .kg-note{letter-spacing:0;margin-top:3px}
}
@container workpick (max-height:275px){
 .kxq-game-select .kgA-body p{display:none}
 .kxq-game-select .kgA-badge{padding:2px 6px}
}
@container workpick (max-height:199px){
 .kxq-game-select .kgA-top,.kxq-game-select .kgA-title{display:none}
 .kxq-game-select .kgA-works{min-height:60px}
 .kxq-game-select .kgA-body{padding:0}
}
`;
    (d.head || d.documentElement).appendChild(st);
  }

  function noteHtml() {
return '<div class="kg-note">春日与夏日分别保存进度。体验另一部作品时，请新建聊天。</div>';
  }

  function htmlA() {
    return '<div class="kgA-head">'
      + '<div class="kgA-eyebrow">SPRING &amp; SUMMER · 二合一</div>'
      + '<div class="kgA-title">春日与夏日</div>'
      + '<div class="kgA-sub">两部作品 · 两段旅程</div>'
      + '<div class="kgA-rule"><span>选择作品</span></div>'
      + '</div>'
      + '<div class="kgA-works">'
      + '<button type="button" class="kgA-card spring" data-k="spring">'
      + '<div class="kgA-bg"></div><div class="kgA-wm">春</div>'
      + '<div class="kgA-top"><span class="kgA-badge"><i></i>原创 · 春日线</span><span class="kgA-idx">壹</span></div>'
      + '<div class="kgA-body"><h2>春日<span>狂想曲</span></h2><p>蝉鸣、旧宅与三条交错的命运线。<br>从一场迟到了八年的夏天开始。</p></div>'
      + '<div class="kgA-foot"><span>进入春日线</span><span class="kgA-arrow">→</span></div>'
      + '</button>'
      + '<button type="button" class="kgA-card summer" data-k="summer">'
      + '<div class="kgA-bg"></div><div class="kgA-wm">夏</div>'
      + '<div class="kgA-top"><span class="kgA-badge"><i></i>原作 · 夏日线</span><span class="kgA-idx">贰</span></div>'
      + '<div class="kgA-body"><h2>夏日<span>狂想曲</span></h2><p>海风、白裙与不肯结束的暑假。<br>在姑母家的屋檐下，重新认识每一个人。</p></div>'
      + '<div class="kgA-foot"><span>进入夏日线</span><span class="kgA-arrow">→</span></div>'
      + '</button>'
      + '</div>'
      + '<div class="kg-foot"><button type="button" class="kg-ghost" data-gs-back="1">返回主菜单</button></div>'
      + noteHtml();
  }

  function removeOverlay(sel) {
    try { if (sel && sel.parentNode) sel.parentNode.removeChild(sel); } catch (e) {}
    try { var _tsB = getDoc().getElementById('th-gal-title-screen'); if (_tsB) { _tsB.classList.remove('kxq-wait'); _tsB.classList.remove('kxq-boot'); } } catch (eB4) {}
    try { getDoc().body.classList.remove('kxq-boot'); } catch (eB5) {}
  }

var switching=false, lastMismatch='';window.addEventListener('pagehide',function(){try{getDoc().getElementById('kxq-retry-chat')?.remove()}catch(_){}});
var games=(function installGames(H,route){
  const modules=H.__kxqGameModules||(H.__kxqGameModules=new Map());
  function mount(m){
    if(m.life||m.work!==H.__kxqActiveGame)return;
    const w=m.frame, stops=[], clocks=new Set(), delays=new Set(), listeners=[];
    const life=m.life={
      active:true,
      on(node,type,fn,opts){
        node.addEventListener(type,fn,opts);
        listeners.push([node,type,fn,opts]);
      },
      setInterval(fn,ms,...args){
        if(!life.active)return 0;
        const id=w.setInterval(fn,ms,...args);clocks.add(id);return id;
      },
      clearInterval(id){clocks.delete(id);w.clearInterval(id)},
      setTimeout(fn,ms,...args){
        if(!life.active)return 0;
        const id=w.setTimeout(()=>{delays.delete(id);if(life.active)fn(...args)},ms);
        delays.add(id);return id;
      },
      clearTimeout(id){delays.delete(id);w.clearTimeout(id)},
      observe(C,fn){
        const ob=new C(fn);stops.push(()=>ob.disconnect());return ob;
      },
      listen(subscribe,ev,fn,...more){
        const token=subscribe(ev,fn,...more);
        if(token?.stop)stops.push(()=>token.stop());
        else if(w.eventRemoveListener)stops.push(()=>w.eventRemoveListener(ev,fn));
        return token
      },
      stop(){
        life.active=false;
        for(const id of clocks)w.clearInterval(id);
        for(const id of delays)w.clearTimeout(id);
        for(const [node,type,handler,options] of listeners)node.removeEventListener(type,handler,options);
        for(const off of stops){try{off()}catch(_){}}
        if(m.core){
          for(const flag of ['NavHeal','MapClickBound','CalClickBound','ImgReloadBound','ImgGateBound','SeasonClickBound','HelpClickBound','TitleResizeBound','TitleDelegate','FestBound','HudStatRemoved','GameStarted','OpenedAtOpening','TitleEnteredChat','CustomOpening','TagSwitchBusy'])delete w['__th'+flag];
          delete w.__th_floor_observer;delete w.__th_global_shield_setup;
          delete H.document.__thGalPanelClickBound;delete H.__thBootMaskSweep;
        }
        m.life=null;
      }
    };
    try{m.run(life)}catch(e){life.stop();console.error('作品脚本启动失败',m.id,e);throw e}
  }
  function activate(work){
    if(H.__kxqActiveGame!==work){
      for(const m of modules.values())if(m.life)m.life.stop();
      const d=H.document;
      for(const id of ['th-gal-shell-root','th-gal-shell-style','th-dialog-avatar-styles','th-illu-styles'])d.getElementById(id)?.remove();
      H.__kxqActiveGame=work;
    }
    for(const m of modules.values())mount(m);
  }
  H.__kxqMountModule=mount;
  const first=route.get('game');
  H.__kxqActiveGame=first;
  activate(first);
  return {activate,ready:k=>Array.from(modules.values()).some(m=>m.core&&m.work===k)}
})(HOST,kxqRoute);
function tryHealCoreScript(k){
 try{
   const TH=HOST.TavernHelper||window.TavernHelper||(window.parent&&window.parent.TavernHelper);
   if(!TH||typeof TH.updateScriptTreesWith!=='function')return false;
   const targetName=k==='spring'?'[共用] 核心v88·春日':'[共用] 核心v88';
   let touched=false;
   const p=TH.updateScriptTreesWith(function(trees){
     (function walk(list){
       (list||[]).forEach(function(item){
         if(!item)return;
         if(Array.isArray(item.scripts)){walk(item.scripts);return;}
         if(String(item.name||'')===targetName&&!item.enabled){item.enabled=true;touched=true;}
       });
     })(trees);
     return trees;
   },{type:'character'});
   if(p&&typeof p.catch==='function')p.catch(()=>{});
   return touched;
 }catch(_){return false;}
}
function ensureWaitBar(sel){
 if(!sel)return null;
 let bar=sel.querySelector('.kxq-load-prog');
 if(!bar){
   bar=getDoc().createElement('div');
   bar.className='kxq-load-prog';
   bar.style.cssText='position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;background:rgba(10,8,5,.78);backdrop-filter:blur(4px);padding:16px;box-sizing:border-box;';
   bar.innerHTML='<div style="width:min(340px,90%);padding:18px 22px;border-radius:14px;border:1px solid rgba(226,184,87,.55);background:linear-gradient(160deg,rgba(32,25,16,.97),rgba(14,11,7,.98));box-shadow:0 18px 48px rgba(0,0,0,.72);text-align:center;color:#f6e6c2;font-family:system-ui,-apple-system,\'Noto Sans SC\',sans-serif;">'
     +'<div data-lp-t style="font-size:14px;font-weight:700;letter-spacing:.06em;margin-bottom:6px;">正在准备作品引擎…</div>'
     +'<div data-lp-s style="font-size:11.5px;color:rgba(222,205,172,.82);line-height:1.5;min-height:18px;"></div>'
     +'<div style="margin:12px auto 0;width:100%;height:6px;border-radius:999px;background:rgba(255,255,255,.12);overflow:hidden;">'
     +'<div data-lp-f style="height:100%;width:10%;border-radius:999px;background:linear-gradient(90deg,#c8a45c,#f2d590);transition:width .18s ease;"></div>'
     +'</div></div>';
   sel.appendChild(bar);
 }
 return bar;
}
function paintCardReady(sel){
 if(!sel)return;
 ['spring','summer'].forEach(function(k){
   const sp=sel.querySelector('.kgA-card.'+k+' .kgA-foot span:first-child');
   if(!sp)return;
   const rdy=games.ready(k);
   const want=rdy?(k==='spring'?'进入春日线':'进入夏日线'):(k==='spring'?'⏳ 正在加载春日引擎…':'⏳ 正在加载夏日引擎…');
   if(sp.textContent!==want)sp.textContent=want;
 });
}
async function choose(sel,k){
 if(switching||!['summer','spring'].includes(k))return;
 const state=kxqRoute.read(),active=HOST.__kxqActiveGame;
 if(state.saved&&state.saved!==k){
   await kxqAsk(HOST,'这份存档属于'+(state.saved==='summer'?'夏日':'春日')+'狂想曲','请新建聊天后再开始另一部作品，原存档会保留。');return;
 }
 if(!sel){
   // A chat switch never changes the saved work or its variables.
   if(state.work===k&&active!==k&&games.ready(k))games.activate(k);
   return
 }
 switching=true;
 let waitBar=null;
 try {
   if(!games.ready(k)){
     tryHealCoreScript(k);
     waitBar=ensureWaitBar(sel);
     const label=k==='spring'?'春日狂想曲':'夏日狂想曲';
     const tEl=waitBar&&waitBar.querySelector('[data-lp-t]');
     const sEl=waitBar&&waitBar.querySelector('[data-lp-s]');
     const fEl=waitBar&&waitBar.querySelector('[data-lp-f]');
     const MAX_N=400;
     for(let n=0;n<MAX_N&&!games.ready(k);n++){
       if(!sel.isConnected)return;
       const pct=Math.min(95,Math.round(8+(n/MAX_N)*87));
       const sec=(n*0.05).toFixed(1);
       let hotSub='';
       try{const hs=getDoc().getElementById('th-boot-sub');if(hs&&hs.textContent)hotSub=' · '+hs.textContent.trim();}catch(_){}
       if(tEl)tEl.textContent='正在加载'+label+'核心引擎… '+pct+'%';
       if(sEl)sEl.textContent='已等待 '+sec+'s'+hotSub;
       if(fEl)fEl.style.width=pct+'%';
       await new Promise(resolve=>setTimeout(resolve,50));
     }
     if(waitBar&&waitBar.parentNode){waitBar.remove();waitBar=null;}
   }
   if(kxqRoute.read().key!==state.key||!sel.isConnected)return;
   if(!games.ready(k)){
     await kxqAsk(HOST,'作品还没准备好',(k==='spring'?'春日':'夏日')+'核心脚本尚未加载完成，请稍候再试或刷新网页。');return
   }
   if(!kxqRoute.remember(k)){
     const sv=kxqRoute.read().saved;
     await kxqAsk(HOST,'这份存档属于'+(sv==='summer'?'夏日':'春日')+'狂想曲','请新建聊天后再开始另一部作品，原存档会保留。');return
   }
   window.__kxqGameChosen=k;
   if(k!==active){
     games.activate(k);
   }
   setMode(k==='summer'?'原作':'原创');
   for(let n=0;n<100;n++){
     if(kxqRoute.read().key!==state.key)return;
     const b=getDoc().getElementById('th-title-btn-start');
     if(b&&b.onclick){
       _seenTitleNode=getDoc().getElementById('th-gal-title-screen');
       _seenNewChatSeq=Number(HOST.__thNewChatSeq||0);
       removeOverlay(sel);
       window.__kxqProceed=true;
       try {b.click()}finally{window.__kxqProceed=false}
       return
     }
     await new Promise(resolve=>setTimeout(resolve,30))
   }
   window.__kxqGameChosen='';
 }finally{
   if(waitBar&&waitBar.parentNode)waitBar.remove();
   switching=false;
 }
}

  function bind(sel) {
    sel.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('[data-k],[data-gs-back]') : null;
      if (!b || !sel.contains(b)) return;
      ev.stopPropagation(); ev.preventDefault();
      if (b.hasAttribute('data-gs-back')) {
        window.__kxqGameSelectDismissed = true;
        removeOverlay(sel);
        return;
      }
      choose(sel, b.getAttribute('data-k'));
    });

  }

  var _seenNewChatSeq = (function () { try { return Number((HOST && HOST.__thNewChatSeq) || 0); } catch (e) { return 0; } })();
  var _seenTitleNode = null;
  function _revealTitle(d) {
    try { var _tsR = d && d.getElementById('th-gal-title-screen'); if (_tsR) _tsR.classList.remove('kxq-boot'); } catch (eR1) {}
    try { if (d && d.body) d.body.classList.remove('kxq-boot'); } catch (eR2) {}
  }
  function tick() {
    if(switching)return;
    try {
      var d = getDoc(); if (!d || !d.body) return;
      var ts = d.getElementById('th-gal-title-screen');

 var cr=kxqRoute.read(), live=HOST.__kxqActiveGame;
 var retry=d.getElementById('kxq-retry-chat');
 if(cr.work&&live&&cr.work!==live&&!cr.saved&&games.ready(cr.work)){games.activate(cr.work);return;}
 if(cr.work&&live&&cr.work!==live){
   if(!retry){
     retry=d.createElement('button');retry.type='button';retry.id='kxq-retry-chat';retry.style.cssText='position:fixed;left:50%;bottom:16%;transform:translateX(-50%);color:#30271d;background:#f2d39c;border:0;border-radius:18px;padding:11px 18px;z-index:2147483600;cursor:pointer';
     retry.onclick=function(){var next=kxqRoute.read();if(next.work&&next.work!==HOST.__kxqActiveGame)choose(null,next.work)};
     d.body.appendChild(retry)
   }
   retry.textContent='载入当前存档 · '+(cr.work==='summer'?'夏日':'春日')+'狂想曲';
   var shell=d.getElementById('th-gal-shell-root');
   if(shell){shell.setAttribute('inert','');shell.setAttribute('data-kxq-block','1');shell.style.display='none'}
   if(lastMismatch!==cr.key&&!switching){
     lastMismatch=cr.key;
     setTimeout(function(){var now=kxqRoute.read();if(now.key===cr.key&&now.work===cr.work&&!switching)choose(null,now.work)},1200);
   }
   return;
 }
 if(retry)retry.remove();if(live&&cr.work===live){try{HOST.sessionStorage.removeItem('KXQ.reloadWork')}catch(_){}}if(lastMismatch){lastMismatch='';var shell=d.querySelector('[data-kxq-block]');if(shell){shell.removeAttribute('inert');shell.removeAttribute('data-kxq-block');shell.style.display=''}}

      /* ★ 2026-12-13：新开聊天检测（不刷新网页也会重建 #th-gal-title-screen 或递增 __thNewChatSeq）
         旧版 __kxqGameChosen 跨聊天残留，导致新聊天的 .th-gal-title-screen.kxq-boot 永远卡在空白背景！ */
      var curSeq = 0;
      try { curSeq = Number((HOST && HOST.__thNewChatSeq) || 0); } catch (eSq) {}
      if (curSeq !== _seenNewChatSeq || (ts && _seenTitleNode && ts !== _seenTitleNode)) {
        _seenNewChatSeq = curSeq;
        _seenTitleNode = ts;
        window.__kxqGameChosen = '';
        window.__kxqGameSelectDismissed = false;
        window.__kxqForceSelect = false;
      } else if (ts && !_seenTitleNode) {
        _seenTitleNode = ts;
      }
      
    if(cr.resume&&cr.saved===live&&ts&&!window.__kxqForceSelect){
      const sh=ts.closest('#th-gal-shell-root');
      if(!sh?.__explicitMenu&&!sh?.__summerMenu){
        if(!ts.hidden){ts.hidden=true;ts.style.display='none';}
        const overlay=d.querySelector('.'+OVERLAY_CLASS);if(overlay)overlay.remove();
        return;
      }
    }

if (window.__kxqGameChosen || window.__kxqGameSelectDismissed) {
        _revealTitle(d);
        return;
      }
      if (d.body.classList.contains('haru-txt-mode')) { _revealTitle(d); return; }
      if (!ts || ts.hasAttribute('hidden') || (ts.style && ts.style.display === 'none')) {
        /* 标题关掉（进游戏）时把遮罩摘掉，别压着游戏 */
        try { var _old = d.querySelector('.' + OVERLAY_CLASS); if (_old) _old.remove(); } catch (eOld) {}
        return;
      }
      var _sb = d.getElementById('th-title-btn-start');
      var _menuBox = d.getElementById('th-gal-title-menu-box');
      var _menuVisible = !!(_sb && _menuBox && !_menuBox.hasAttribute('hidden'));
      if (!_menuVisible && !window.__kxqForceSelect) {
        _revealTitle(d);
        return;
      }
      /* 遮罩挂壳根，不挂标题屏：标题重画不会把它洗掉，避免「盖上去→被洗→再盖上」的闪 */
      var _exSel = d.querySelector('.' + OVERLAY_CLASS);
      if (_exSel) { paintCardReady(_exSel); _revealTitle(d); return; }
      ensureStyle(d);
      var sel = d.createElement('div');
      sel.className = OVERLAY_CLASS;
      sel.innerHTML = '<div class="kg-stage">' + htmlA() + '</div>';
      bind(sel);
      paintCardReady(sel);
      (ts.parentNode || ts).appendChild(sel);
      _revealTitle(d);
      window.__kxqForceSelect = false;
    } catch (e) {}
  }


  // 新聊天重载选择脚本时，卸下上一个脚本的监听，避免旧窗口截走返回操作。
  var menuDoc = getDoc();
  if (typeof menuDoc.__kxqStartHook === 'function') menuDoc.removeEventListener('click', menuDoc.__kxqStartHook, true);
  function openWorks(ev) {
    var button = ev.target.closest && ev.target.closest('#th-title-btn-start, #th-title-btn-works');
    if (!button || window.__kxqProceed) return;
    ev.stopPropagation(); ev.preventDefault();
    window.__kxqGameChosen = '';
    window.__kxqGameSelectDismissed = false;
    window.__kxqForceSelect = true;
    tick();
  }
  menuDoc.__kxqStartHook = openWorks;
  menuDoc.addEventListener('click', openWorks, true);
  window.addEventListener('pagehide', function () {
    if (menuDoc.__kxqStartHook !== openWorks) return;
    menuDoc.removeEventListener('click', openWorks, true);
    delete menuDoc.__kxqStartHook;
  }, {once:true});
  try { if (window.__kxqGameSelectTimer) clearInterval(window.__kxqGameSelectTimer); } catch (e) {}
  window.__kxqGameSelectTimer = setInterval(tick, 900);
  /* ★ 2026-12-08：头 3 秒 150ms 快拍，标题一建出来就贴遮罩，不再先露原版再盖。 */
  try { tick(); } catch (eK0) {}
  try { setTimeout(tick, 0); setTimeout(tick, 150); setTimeout(tick, 400); } catch (eK1) {}
  var __kxqFastTimer = setInterval(function () { try { tick(); } catch (eK2) {} }, 150);
  setTimeout(function () { try { clearInterval(__kxqFastTimer); } catch (eK3) {} }, 3000);
})();
