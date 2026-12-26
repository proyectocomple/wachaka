/* Wachaka · cosas que pasan en el barrio. 100% local, jamás modifica fichas ni G. */
(()=>{
 'use strict';
 const NS='http://www.w3.org/2000/svg', motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
 const kinds=['palomas'];
 const durations={palomas:5400};
 const coords=p=>p?{bird:[205,552]}:{bird:[302,438]};
 const at=(x,y,v)=>'<g transform="translate('+x+' '+y+')">'+v+'</g>';
 const bird=()=>'<g class="wa-wing"><path d="M-9 0Q-3-6 0-2Q3-6 9 0Q3-2 0 3Q-3-2-9 0Z" fill="#79888D" stroke="#59686D" stroke-width=".65"/></g>';
 function art(kind,p){
  if(kind!=='palomas')return '';
  const [x,y]=coords(p).bird;
  return at(x,y,[0,1,2,3].map(i=>'<g transform="translate('+i*12+' '+(i%2*6)+')"><g class="wa-fly" style="--wa-x:'+(-38-i*13)+'px;--wa-y:'+(-95-i*8)+'px;--wa-d:'+i*100+'ms">'+bird()+'</g></g>').join(''));
 }
 const visible=()=>!document.hidden&&!(window.WachakaMotion?.reduced()??motion?.matches)&&!document.getElementById('game')?.hidden&&!document.getElementById('game')?.classList?.contains('moon-active')&&document.body?.dataset?.sessionEnded!=='true';
 let clip=null,board=null,timer=0,active=null,observer=null;
 function clear(){if(timer)clearTimeout(timer);timer=0;if(active){active.remove();active=null;}}
 function schedule(first=false){if(!visible()||!clip?.isConnected||timer||active)return;timer=setTimeout(()=>{timer=0;run('palomas');},first?10000+Math.random()*20000:24000+Math.random()*36000);}
 function run(kind){if(!visible()||!clip?.isConnected||active||!kinds.includes(kind))return false;if(timer)clearTimeout(timer);timer=0;const g=document.createElementNS(NS,'g');g.setAttribute('class','wa-random wa-'+kind);g.setAttribute('aria-hidden','true');g.style.setProperty('--wa-time',durations[kind]+'ms');
  const v=(board.getAttribute('viewBox')||'0 0 810 540').split(/\s+/).map(Number);g.innerHTML=art(kind,v[3]>v[2]);clip.appendChild(g);active=g;timer=setTimeout(()=>{timer=0;g.remove();if(active===g)active=null;schedule();},durations[kind]+50);return true;}
 function decorate(){const b=document.getElementById('sv'),c=b?.querySelector('g[clip-path="url(#bIn)"]');if(!c){clear();clip=null;return false;}if(clip!==c){clear();clip=c;board=b;}if(!visible()){clear();return false;}schedule(true);return true;}
 function resume(){if(!visible()){clear();return;}decorate();}
 function init(){const b=document.getElementById('sv'),game=document.getElementById('game');if(window.MutationObserver&&b&&game){observer=new MutationObserver(resume);observer.observe(b,{childList:true});observer.observe(game,{attributes:true,attributeFilter:['hidden','style','class']});}document.addEventListener('visibilitychange',resume);document.addEventListener('wachaka-motion-change',resume);motion?.addEventListener?.('change',resume);window.addEventListener('pagehide',clear);window.addEventListener('pageshow',resume);decorate();}
 window.WachakaAmbient={decorate,clear,art,coords,kinds:[...kinds],durations};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
