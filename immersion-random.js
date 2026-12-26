/* Wachaka · cosas que pasan en el barrio. 100% local, jamás modifica fichas ni G. */
(()=>{
 'use strict';
 const NS='http://www.w3.org/2000/svg', motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
 const kinds=['perro','gato','palomas','vendedor','pasajeros','carrete','luces'];
 const durations={perro:6200,gato:6200,palomas:5400,vendedor:7400,pasajeros:8000,carrete:6900,luces:5000};
 const coords=p=>p?{walk:[114,393],cat:[184,562],bird:[205,552],vendor:[128,394],stop:[367,378],party:[243,690],sky:[240,143],span:215}:{walk:[116,318],cat:[297,447],bird:[302,438],vendor:[282,325],stop:[420,335],party:[492,445],sky:[506,143],span:420};
 const at=(x,y,v)=>'<g transform="translate('+x+' '+y+')">'+v+'</g>';
 const travel=(x,y,dx,art,cl='wa-cross')=>at(x,y,'<g class="'+cl+'" style="--wa-dx:'+dx+'px">'+art+'</g>');
 const shadow=(rx=10,ry=2)=>'<ellipse cy="1" rx="'+rx+'" ry="'+ry+'" fill="#392d28" opacity=".16"/>';
 const person=(shirt,skin='#D1A389',hair='#48352E')=>shadow(7)+'<g class="wa-body"><path d="M-5-8Q-6-14 0-14Q6-14 5-8L4-4H-4Z" fill="'+shirt+'" stroke="#4F3F37" stroke-width=".8"/><path d="M-3-4V0M3-4V0" stroke="#53463F" stroke-width="2.5" stroke-linecap="round"/><circle cy="-17.8" r="5.2" fill="'+skin+'"/><path d="M-5-18Q-6-25 0-24Q6-24 5-18L3-20L-2-20Z" fill="'+hair+'"/><circle cx="2" cy="-17" r=".65" fill="#46342B"/></g>';
 const dog=()=>shadow(13,2.5)+'<g class="wa-body"><path d="M-9-7Q-9-12-3-12H6Q11-12 11-7L8-4H-8Z" fill="#AA7651" stroke="#624435" stroke-width=".8"/><path d="M-7-4L-8 0M-2-4L-2 .2M5-4L5 .2M8-4L9 0" stroke="#795137" stroke-width="2.2" stroke-linecap="round"/><path class="wa-tail" d="M-8-8Q-16-8-17-14" fill="none" stroke="#7C5137" stroke-width="2.2" stroke-linecap="round"/><circle cx="10" cy="-12" r="5.5" fill="#B47D57"/><path d="M8-16Q3-17 4-10Q5-8 8-11Z" fill="#79523F"/><path d="M12-13l5 2-1 3-5-1" fill="#CC9E70"/><circle cx="16.8" cy="-11.4" r="1.2" fill="#4D3B34"/><circle cx="11.8" cy="-13" r=".7" fill="#4D3B34"/></g>';
 const cat=()=>shadow(11)+'<g class="wa-body"><path d="M-9-7Q-9-12-3-12L6-11L8-5H-8Z" fill="#9A9890" stroke="#595A54" stroke-width=".9"/><path d="M-6-5L-6 0M-1-5L-1 0M5-5L6 0" stroke="#77786F" stroke-width="2" stroke-linecap="round"/><path class="wa-tail" d="M-8-8Q-17-10-14-17Q-12-20-10-16" fill="none" stroke="#77786F" stroke-width="2.2" stroke-linecap="round"/><path d="M4-16L4-21L8-18L12-21L14-15Q14-9 9-9Q4-9 4-16Z" fill="#B0AEA4"/><circle cx="8" cy="-14" r=".7" fill="#4D453C"/><circle cx="12" cy="-14" r=".7" fill="#4D453C"/><path d="M8-11L10-10L12-11" stroke="#745D51" stroke-width=".7" fill="none"/></g>';
 const bird=()=>'<path d="M-9 0Q-3-6 0-2Q3-6 9 0Q3-2 0 3Q-3-2-9 0Z" fill="#79888D" stroke="#59686D" stroke-width=".65"/>';
 const sparks=(colors)=>colors.map((c,i)=>{let a=(i*2.39996),r=13+i%3*6;return '<path class="wa-spark" style="--wa-x:'+Math.round(Math.cos(a)*r)+'px;--wa-y:'+Math.round(Math.sin(a)*r)+'px;--wa-d:'+i%4*80+'ms" d="M-1 0L1-1L2 1L0 2Z" fill="'+c+'"/>'}).join('');
 function art(kind,p){
  const c=coords(p);
  switch(kind){
   case 'perro':return travel(...c.walk,c.span,dog())+at(c.walk[0]+3,c.walk[1]+9,'<g class="wa-follow" style="--wa-dx:'+(c.span-5)+'px">'+person('#779183')+'</g>');
   case 'gato':return travel(...c.cat,p?-105:105,cat(),'wa-cat-walk');
   case 'palomas':return at(...c.bird, [0,1,2,3].map(i=>'<g transform="translate('+i*12+' '+(i%2*6)+')"><g class="wa-fly" style="--wa-x:'+(-38-i*13)+'px;--wa-y:'+(-95-i*8)+'px;--wa-d:'+i*100+'ms">'+bird()+'</g></g>').join(''));
   case 'vendedor':return at(...c.vendor,'<g class="wa-vendor"><path d="M-14-15H14L12 0H-12Z" fill="#B58C68" stroke="#665242" stroke-width="1"/><path d="M-18-19H18L15-13H-15Z" fill="#E2C6A0" stroke="#795F48"/><path d="M-12-18H-6M2-18H9" stroke="#B46B57" stroke-width="3"/><circle cx="-8" cy="1" r="3" fill="#574C43"/><circle cx="8" cy="1" r="3" fill="#574C43"/><g transform="translate(-24 0)">'+person('#BF8666')+'</g></g>');
   case 'pasajeros':return at(...c.stop,'<g class="wa-taxi" style="--wa-dx:'+(p?155:250)+'px"><ellipse cy="1" rx="28" ry="3" fill="#41352D" opacity=".15"/><path d="M-28-8L-23-15H-12L-5-25H14L23-15L28-13V-4H-28Z" fill="#B7A17A" stroke="#675447" stroke-width="1.3"/><path d="M-9-15L-3-23H12L18-15Z" fill="#78929A"/><path d="M4-23V-15" stroke="#675447" stroke-width="1.1"/><path d="M-6-25L-4-29H6L8-25Z" fill="#CFBD83" stroke="#766245" stroke-width=".8"/><circle cx="-15" cy="-4" r="5" fill="#433C36"/><circle cx="16" cy="-4" r="5" fill="#433C36"/><circle cx="-15" cy="-4" r="2.2" fill="#B6AA93"/><circle cx="16" cy="-4" r="2.2" fill="#B6AA93"/><path d="M-27-12H-23M23-12H27" stroke="#E5D1A7" stroke-width="2"/></g><g class="wa-pass-a">'+person('#B76E62')+'</g><g class="wa-pass-b">'+person('#688B89','#BA8B70')+'</g>');
   case 'carrete':return at(...c.party,[-21,0,21].map((x,i)=>at(x,0,'<g class="wa-cheer" style="--wa-d:'+i*110+'ms">'+person(['#BD785F','#879779','#A88B9A'][i])+'</g>')).join('')+at(0,-23,sparks(['#C6A16B','#BF7564','#819A90','#E5CE9D'])));
   case 'luces':return at(...c.sky,'<g class="wa-firework">'+sparks(['#E4C98E','#C4877A','#91A59B','#CBA686'])+'</g>'+at(p?-62:115,10,'<g class="wa-firework wa-second">'+sparks(['#C88C7A','#E7CD98','#94A7A0'])+'</g>'));
   default:return '';
  }
 }
 const visible=()=>!document.hidden&&!motion?.matches&&!document.getElementById('game')?.hidden&&!document.getElementById('game')?.classList?.contains('moon-active')&&document.body?.dataset?.sessionEnded!=='true';
 let clip=null,board=null,timer=0,active=null,observer=null,last='',bag=[];
 const shuffle=(arr,rng=Math.random)=>{let a=arr.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
 function pick(){if(!bag.length){bag=shuffle(kinds);if(bag[0]===last)[bag[0],bag[1]]=[bag[1],bag[0]];}last=bag.shift();return last;}
 function clear(){if(timer)clearTimeout(timer);timer=0;if(active){active.remove();active=null;}}
 function schedule(first=false){if(!visible()||!clip?.isConnected||timer||active)return;timer=setTimeout(()=>{timer=0;run(pick());},first?6000+Math.random()*10000:10000+Math.random()*18000);}
 function run(kind){if(!visible()||!clip?.isConnected||active||!kinds.includes(kind))return false;if(timer)clearTimeout(timer);timer=0;const g=document.createElementNS(NS,'g');g.setAttribute('class','wa-random wa-'+kind);g.setAttribute('aria-hidden','true');g.style.setProperty('--wa-time',durations[kind]+'ms');
  const v=(board.getAttribute('viewBox')||'0 0 810 540').split(/\s+/).map(Number);g.innerHTML=art(kind,v[3]>v[2]);clip.appendChild(g);active=g;timer=setTimeout(()=>{timer=0;g.remove();if(active===g)active=null;schedule();},durations[kind]+50);return true;}
 function decorate(){const b=document.getElementById('sv'),c=b?.querySelector('g[clip-path="url(#bIn)"]');if(!c){clear();clip=null;return false;}if(clip!==c){clear();clip=c;board=b;}if(!visible()){clear();return false;}schedule(true);return true;}
 function resume(){if(!visible()){clear();return;}decorate();}
 function init(){const b=document.getElementById('sv'),game=document.getElementById('game');if(window.MutationObserver&&b&&game){observer=new MutationObserver(resume);observer.observe(b,{childList:true});observer.observe(game,{attributes:true,attributeFilter:['hidden','style','class']});}document.addEventListener('visibilitychange',resume);motion?.addEventListener?.('change',resume);window.addEventListener('pagehide',clear);window.addEventListener('pageshow',resume);decorate();}
 window.WachakaAmbient={decorate,clear,art,coords,shuffle,kinds:[...kinds],durations};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
