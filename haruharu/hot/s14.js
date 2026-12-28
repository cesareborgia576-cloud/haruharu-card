(function(){'use strict';
try{var W=window;try{if(window.top&&window.top.location)W=window.top;}catch(e){}
var M='';try{var H=String(W.location.hash||'');M=/#sprmode=text/i.test(H)?'text':(/#sprmode=game/i.test(H)?'game':'');}catch(e){}
if(!M){try{var L=W.localStorage.getItem('SPR_UI_MODE')||W.localStorage.getItem('SPR_UNIFIED_MODE');if(L==='text'||L==='game')M=L;}catch(e){}}
if(M!=='text')return;}catch(e){}
var HOST=(function(){try{if(window.top&&window.top.document&&window.top.document.body)return window.top;}catch(e){}try{if(window.parent&&window.parent.document&&window.parent.document.body)return window.parent;}catch(e){}return window;})();
function gd(){try{return HOST.document||document;}catch(e){return document;}}
var WL='月读铃,黑川纱纪,花守千夏,朝仓日和,白坂结奈,藤宫紫苑,西村百花,山上椿芽,春日久美子,春日葵,神代凛音,朝仓茜野,水野千晴,神谷奈绪,桃崎千鹤,吉川美穗,春日静奈,香本千玲,月读澪,斋宫若叶,御神木之灵,白蔵主,结衣,莉音,美雪,镜,灯里,凉花,雫,美月'.split(',');
function getCtx(){try{var s=(HOST&&HOST.SillyTavern)||window.SillyTavern;return s&&s.getContext?s.getContext():null;}catch(e){return null;}}
function busy(){
try{var d=gd(),s=d&&d.getElementById('mes_stop');
if(s&&d.defaultView&&d.defaultView.getComputedStyle(s).display!=='none')return true;
var c=getCtx();if(c&&c.streamingProcessor)return true;
}catch(e){}return false;}
function rawOf(el){
try{var c=getCtx(),m=c&&c.chat&&c.chat[parseInt(el.getAttribute('mesid'),10)];if(!m)return '';
if(Array.isArray(m.swipes)&&m.swipes.length){var i=typeof m.swipe_id==='number'?m.swipe_id:0;if(typeof m.swipes[i]==='string')return m.swipes[i];}
return typeof m.mes==='string'?m.mes:'';}catch(e){return '';}}
function pg(k){
var sc=[HOST,window];try{if(window.top)sc.push(window.top);}catch(e){}try{if(window.parent)sc.push(window.parent);}catch(e){}
for(var i=0;i<sc.length;i++){try{if(sc[i]&&sc[i][k])return sc[i][k];}catch(e){}}
try{var fr=gd().querySelectorAll('iframe');for(var j=0;j<fr.length;j++){try{var w=fr[j].contentWindow;if(w&&w[k])return w[k];}catch(e){}}}catch(e){}
return null;}
function readSD(el){
try{var M=pg('Mvu');if(!M||typeof M.getMvuData!=='function')return {};
var id=parseInt(el.getAttribute('mesid'),10),d=null;
if(isFinite(id)){try{d=M.getMvuData({type:'message',message_id:id});}catch(e){}}
if(!d){try{d=M.getMvuData({type:'message',message_id:'latest'});}catch(e){}}
if(!d){try{d=M.getMvuData({type:'chat'});}catch(e){}}
return(d&&(d.stat_data||d.sata_data))||{};}catch(e){return {};}}
function standingOf(n,row){
if(String(n||'').indexOf('白坂结奈')>=0){var fy=pg('__thStandingUrl');if(typeof fy==='function'){try{var uy=fy(n,row);if(uy)return uy;}catch(e){}}}
try{var st=pg('__KXQ_STATE_OF'),sl=pg('__KXQ_SLEEP_URLS');if(sl&&sl[n]){var sv=st?String(st(n)||'正常'):'正常';if(sv!=='正常'){var se=sl[n];return typeof se==='string'?se:((sv==='准备睡觉'||sv==='即将睡觉')?se.open:se.closed);}}}catch(e){}
try{var ds=pg('__KXQ_DRESS_STATE_OF'),du=pg('__KXQ_DRESS_URLS');if(du&&du[n]){var dv=ds?String(ds(n)||'不漏'):'不漏';if(dv!=='不漏'&&du[n][dv])return du[n][dv];}}catch(e){}
try{var of=pg('__KXQ_OUTFIT_OF'),ou=pg('__KXQ_OUTFIT_URLS');if(ou&&ou[n]){var ov=of?String(of(n)||'便服'):'便服';if(ou[n][ov])return ou[n][ov];}}catch(e){}
try{var a=pg('__KXQ_ACTOR_URLS');if(a&&a[n])return a[n];}catch(e){}
try{var f=pg('__thStandingUrl');if(typeof f==='function'){var u=f(n,row);if(u)return u;}}catch(e){}
try{var sg=pg('__SPR_GALLERY_URLS');if(sg&&sg[n]&&sg[n]['便服'])return sg[n]['便服'];}catch(e){}
return '';}
function presentWL(el){
var sd=readSD(el),tbl=Object.assign({},sd['主要角色列表']||{},sd.NPC列表||{}),out=[];
for(var i=0;i<WL.length;i++){var n=WL[i],r=tbl[n];if(r&&(r['在场状态']===true||String(r['在场状态'])==='true')){var u=standingOf(n,r);if(u)out.push({name:n,url:u});}}
return out;}
var CSS='人物立绘{display:none!important}.thpl-box{margin:10px auto;display:flex;flex-direction:column;align-items:center;gap:6px;width:fit-content;max-width:100%;padding:8px 12px;border-radius:10px;background:rgba(20,16,12,.38);border:1px solid rgba(200,164,92,.35)}.thpl-box.is-empty{padding:8px 14px;font-size:12px;color:#b3a68c}.thpl{width:calc(200px * var(--th-stand-scale,1));max-width:100%;text-align:center}.thpl img{display:block;width:100%;height:auto;max-height:calc(380px * var(--th-stand-scale,1));object-fit:contain;margin:0 auto;filter:drop-shadow(0 6px 16px rgba(0,0,0,.35))}.thpl-name{font-size:12px;font-weight:700;color:#e8cd96;margin-top:4px}.thpl-nav{display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap}.thpl-btn{font-size:11px;padding:4px 9px;border-radius:999px;cursor:pointer;background:rgba(255,255,255,.08);border:1px solid rgba(200,164,92,.4);color:#f0e6d2}.thpl-btn.on{background:#c8a45c;color:#1a1610;font-weight:700}.thpl-pg{font-size:11px;color:#c9b892}body.haru-skin-white .thpl-box{background:#fbf7ee!important;border:2px solid #2b2b2b!important;border-radius:0!important;box-shadow:3px 3px 0 #000!important}body.haru-skin-white .thpl-box.is-empty,body.haru-skin-white .thpl-pg{color:#5a4f3c!important}body.haru-skin-white .thpl-name{color:#1a1610!important}body.haru-skin-white .thpl-btn{background:#f0e6d2!important;border-color:#2b2b2b!important;color:#1a1610!important}body.haru-skin-white .thpl-btn.on{background:#c8a45c!important}';
function ensureCss(d){var s=d.getElementById('thpl-style');if(!s){s=d.createElement('style');s.id='thpl-style';(d.head||d.documentElement).appendChild(s);}if(s.getAttribute('data-ver')!=='v2'){s.textContent=CSS;s.setAttribute('data-ver','v2');}}
function portraitSlot(mt,raw){
 const d=mt.ownerDocument;
 const cached=mt.querySelector('.thpl-slot');
 if(cached)return cached;
 const node=d.createElement('div');node.className='thpl-slot';
 const tag=mt.querySelector('人物立绘');
 if(tag){tag.replaceWith(node,...tag.childNodes);return node}
 const it=d.createTreeWalker(mt,132);
 while(it.nextNode()){
   const n=it.currentNode;
   if(n.parentElement?.closest('.thpl-box,code,pre,script,style'))continue;
   const hit=/<人物立绘\s*\/?>|&lt;人物立绘\s*\/?&gt;/.exec(n.nodeValue||'');
   if(n.nodeType===8&&/^\s*人物立绘\s*\/?\s*$/.test(n.nodeValue)){n.replaceWith(node);return node}
   if(!hit||n.nodeType!==3)continue;
   const end=n.splitText(hit.index);end.splitText(hit[0].length);end.replaceWith(node);return node
 }
 // 部分宿主清洗掉空标签。只定位相邻正文，无法定位时等下一次重绘。
 const pos=raw.search(/<人物立绘\s*\/?>/);if(pos<0)return null;
 const clean=t=>t.replace(/<[^>]+>|[\s*_~]/g,'');
 const right=clean(raw.slice(pos).replace(/<\/content>[\s\S]*/i,'')).slice(0,10);
 const left=clean(raw.slice(0,pos)).slice(-10);
 const walk=d.createTreeWalker(mt,4);
 let last=null;
 while(walk.nextNode()){
   const n=walk.currentNode;if(n.parentElement?.closest('code,pre,style,script,.thpl-box,.haru-ink-top,.haru-ink-bot'))continue;
   const t=n.nodeValue||'',s=clean(t);
   if(right&&s.includes(right)){
     let k=s.indexOf(right),j=0;while(j<t.length&&clean(t.slice(0,j)).length<k)j++;
     if(!j)n.before(node);else n.splitText(j).before(node);return node
   }
   if(left&&s.endsWith(left))last=n;
 }
 if(last){last.after(node);return node}
 return null
}
function paintBox(d,box,list){
box.innerHTML='';
if(!list.length){box.className='thpl-box is-empty';var em=d.createElement('div');em.className='thpl-empty';em.textContent='暂无有立绘的角色在场';box.appendChild(em);return;}
box.className='thpl-box';
var idx=typeof box.__plIdx==='number'?box.__plIdx:0;if(idx<0||idx>=list.length)idx=0;box.__plIdx=idx;
var cur=list[idx],card=d.createElement('div');card.className='thpl';card.setAttribute('data-who',cur.name);
var im=d.createElement('img');im.alt=cur.name;im.referrerPolicy='no-referrer';im.loading='eager';im.src=cur.url;
var lab=d.createElement('div');lab.className='thpl-name';lab.textContent=cur.name;
card.appendChild(im);card.appendChild(lab);box.appendChild(card);
if(list.length>1){
var nav=d.createElement('div');nav.className='thpl-nav';
var mkB=function(t,cls,fn){var b=d.createElement('button');b.type='button';b.className=cls;b.textContent=t;b.onclick=function(ev){try{ev.stopPropagation();}catch(e){}fn();};return b;};
var pgE=d.createElement('span');pgE.className='thpl-pg';pgE.textContent=(idx+1)+' / '+list.length;
nav.appendChild(mkB('◀','thpl-btn',function(){box.__plIdx=(idx-1+list.length)%list.length;paintBox(d,box,list);}));
nav.appendChild(pgE);
nav.appendChild(mkB('▶','thpl-btn',function(){box.__plIdx=(idx+1)%list.length;paintBox(d,box,list);}));
for(var k=0;k<list.length;k++){(function(ki,nm){nav.appendChild(mkB(nm,'thpl-btn'+(ki===idx?' on':''),function(){box.__plIdx=ki;paintBox(d,box,list);}));})(k,list[k].name);}
box.appendChild(nav);}}
function render(){
if(busy())return;
var d=gd();if(!d||!d.body)return;ensureCss(d);
var all=d.querySelectorAll('#chat .mes'),ai=[];
for(var i=0;i<all.length;i++){var m=all[i];if((m.classList&&m.classList.contains('is_user'))||(m.getAttribute&&m.getAttribute('is_user')==='true'))continue;ai.push(m);}
var cut=Math.max(0,ai.length-2);
for(var oi=0;oi<cut;oi++){var ob=ai[oi].querySelector('.thpl-box');if(ob)ob.remove();}
for(var j=cut;j<ai.length;j++){
var el=ai[j],raw=rawOf(el),mt=el.querySelector('.mes_text');if(!mt)continue;
var has=!!mt.querySelector('.thpl-slot[data-origin]')||/<人物立绘(?:\s*\/)?>/.test(raw)||/<人物立绘/.test(mt.textContent||'')||!!mt.querySelector('人物立绘');
var box=el.querySelector('.thpl-box');
if(!has){if(box)box.remove();continue;}
var slot=portraitSlot(mt,raw);if(!slot)continue;
var list=presentWL(el),sig=list.map(function(x){return x.name+'='+x.url;}).join('|')||'__EMPTY__';
if(!box){box=d.createElement('div');box.className='thpl-box';slot.appendChild(box);}else if(box.parentNode!==slot)slot.appendChild(box);
if(box.getAttribute('data-pl-sig')!==sig||!box.firstChild){box.setAttribute('data-pl-sig',sig);paintBox(d,box,list);}}}
try{var ls=(HOST&&HOST.localStorage)||localStorage,sc=parseFloat(ls.getItem('th_stand_scale'));if(isFinite(sc)&&sc>0){var d0=gd();if(d0&&d0.body)d0.body.style.setProperty('--th-stand-scale',String(sc));}}catch(e){}
var onD=function(){setTimeout(render,100);setTimeout(render,420);};
try{
if(HOST.eventOn){['generation_ended','generation_stopped','character_message_rendered','message_received','message_edited','message_swiped','chat_changed'].forEach(function(e){HOST.eventOn(e,onD);});}
var cE=getCtx();if(cE&&cE.eventSource&&cE.event_types){var et=cE.event_types;['GENERATION_ENDED','GENERATION_STOPPED','CHARACTER_MESSAGE_RENDERED','MESSAGE_EDITED','MESSAGE_SWIPED','CHAT_CHANGED'].forEach(function(k){if(et[k])cE.eventSource.on(et[k],onD);});}
}catch(e){}
try{if(HOST.__thplTimer)clearInterval(HOST.__thplTimer);}catch(e){}
HOST.__thplTimer=setInterval(render,1200);
try{if(HOST.__thplObs)HOST.__thplObs.disconnect();var d=gd(),tg=d.getElementById('chat')||d.body,moT=0;var ob=new MutationObserver(function(){if(busy())return;if(moT)clearTimeout(moT);moT=setTimeout(function(){moT=0;render();},240);});ob.observe(tg,{childList:true,subtree:true});HOST.__thplObs=ob;}catch(e){}
setTimeout(render,400);
})();
