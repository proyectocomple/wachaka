(()=>{
 'use strict';
 const M=window.WachakaMoonModes=window.WachakaMoonModes||{};
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),round=n=>Math.round(n*10)/10;
 const safeName=(H,i)=>H.esc(String(H.players[i]?.name||`Jugador ${i+1}`).slice(0,12));
 // A deterministic, per-player simulation. Traffic and coins are generated
 // from the same round seed, but each device simulates its own body locally.
 // The host replays timestamped steering changes to validate the score.
 const COLS=5,DX=104,CX=112,Y0=126,DY=74,TRAVEL=2360,STEP_MS=20,SPEED=215;
 const mx=x=>CX+x*DX,my=y=>Y0+y*DY;
 const keys={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]};
 function rng(seed){let a=seed>>>0;return ()=>((a=Math.imul(a,1664525)+1013904223>>>0)/4294967296);}
 const courses=new Map();
 function course(seed,duration){
  const key=seed+':'+duration;if(courses.has(key))return courses.get(key);
  const random=rng(seed),obs=[],coins=[];let at=550;
  while(at<duration-850){const lane=Math.floor(random()*COLS),color=['#e9b84e','#70a9a0','#dd805e'][Math.floor(random()*3)];
   obs.push({at,lane,color});if(at>3700&&random()<.55)obs.push({at:at+Math.floor(random()*220),lane:(lane+1+Math.floor(random()*(COLS-1)))%COLS,color:'#7394b6'});
   at+=850+Math.floor(random()*610);
  }
  for(let t=800;t<duration-1400;t+=1800)coins.push({at:t,x:Math.floor(random()*COLS),y:Math.floor(random()*3)});
  const value={obs,coins};if(courses.size>=6)courses.delete(courses.keys().next().value);courses.set(key,value);return value;
 }
 const startPerson=i=>({x:mx((i+2)%COLS),y:my(1+i%2),dx:0,dy:0,score:0,fx:-2000,kind:'',stun:0,hits:0,collected:[],passed:[],t:0,walk:0});
 const obstacleY=(o,t)=>-42+(t-o.at)/TRAVEL*430;
 const active=(o,t)=>t>=o.at&&t<=o.at+TRAVEL;
 const publicPerson=p=>({x:round(p.x),y:round(p.y),dx:p.dx,dy:p.dy,score:p.score,fx:p.fx,kind:p.kind,stun:p.stun,hits:p.hits,collected:p.collected.slice(),walk:round(p.walk)});
 function steer(a){
  if(a?.k==='steer'&&Array.isArray(a.v)&&a.v.length===2&&a.v.every(x=>Number.isInteger(x)&&Math.abs(x)<=1))return a.v.slice();
  return keys[a?.k]?.slice()||null;
 }
 function integrate(p,dt,t,c){
  if(t>=p.stun){
   const norm=Math.hypot(p.dx,p.dy)||1,ox=p.x,oy=p.y;
   p.x=clamp(p.x+p.dx/norm*SPEED*dt/1000,76,564);p.y=clamp(p.y+p.dy/norm*SPEED*dt/1000,99,296);
   p.walk+=Math.hypot(p.x-ox,p.y-oy);
  }
  for(let j=0;j<c.obs.length;j++){
   const o=c.obs[j];if(p.passed.includes(j)||!active(o,t))continue;const by=obstacleY(o,t);
   if(Math.abs(p.x-mx(o.lane))<27&&Math.abs(p.y-by)<32){
    p.passed.push(j);if(t>=p.stun){p.stun=t+480;p.hits++;p.score=Math.max(0,p.score-8);p.fx=t;p.kind='hit';}
   }else if(by>338){p.passed.push(j);p.score+=2;}
  }
  for(let j=0;j<c.coins.length;j++){
   const coin=c.coins[j];if(t<coin.at||t>=coin.at+1550||p.collected.includes(j)||t<p.stun)continue;
   if(Math.abs(p.x-mx(coin.x))<26&&Math.abs(p.y-my(coin.y))<26){p.collected.push(j);p.score+=6;p.fx=t;p.kind='coin';}
  }
 }
 // Fixed simulation steps, with steering changes taking effect on the
 // first step at or after their timestamp; a late packet replays only its
 // own player, not the whole room.
 function advance(p,to,c,log){
  while(p.t+STEP_MS<=to){
   const next=p.t+STEP_MS;
   while((log[p.cursor||0]?.at??Infinity)<=p.t){const dir=log[p.cursor||0].dir;p.dx=dir[0];p.dy=dir[1];p.cursor=(p.cursor||0)+1;}
   integrate(p,STEP_MS,next,c);p.t=next;
  }
  return p;
 }
 function addSteer(s,i,a,t){
  const dir=steer(a),log=s.logs[i];if(!dir||!log||!Number.isFinite(t)||t<0||t>=s.duration||log.length>=360)return false;
  if(log.length&&t<log.at(-1).at)return false;
  if(log.length&&dir[0]===log.at(-1).dir[0]&&dir[1]===log.at(-1).dir[1])return true;
  const at=Math.round(t);log.push({at,dir});
  // If the elapsed simulation had already passed this event, rebuild only
  // the affected token. Local input history never depends on a host frame.
  if(at<s.p[i].t){const end=s.p[i].t;s.p[i]=advance(startPerson(i),end,s,log);}
  return true;
 }
 function state(seed,duration,n){return {seed,duration,...course(seed,duration),p:Array.from({length:n},(_,i)=>startPerson(i)),logs:Array.from({length:n},()=>[])};}
 const bus=(o,t)=>{
  const x=mx(o.lane),y=obstacleY(o,t),c=o.color;
  return `<g transform="translate(${round(x)} ${round(y)})"><ellipse cy="4" rx="25" ry="34" fill="#152731" opacity=".32"/><rect x="-18" y="-32" width="36" height="62" rx="7" fill="${c}" stroke="#1b2830" stroke-width="2.5"/><rect x="-14" y="-27" width="28" height="17" rx="4" fill="#c9dedc"/><path d="M-14-4h28v22h-28z" fill="#283f4a" opacity=".65"/><path d="M-11 0v14M0 0v14M11 0v14" stroke="#c4dada" stroke-width="5"/><path d="M-17 23h34" stroke="#e8d9a8" stroke-width="4"/><circle cx="-12" cy="26" r="3" fill="#fff0b9"/><circle cx="12" cy="26" r="3" fill="#fff0b9"/><path d="M-22-19v14m44-14v14M-22 9v13m44-13v13" stroke="#162832" stroke-width="5" stroke-linecap="round"/></g>`;
 };
 M.micro={
  title:'Micro en puerto',hint:'Mantén las flechas pulsadas, esquiva las micros y junta monedas. Puedes moverte en diagonal.',duration:26000,min:2,team:false,
  init(ctx){return state(Math.floor(ctx.random()*4294967296),ctx.duration,ctx.n);},
  input(s,i,a,t){return addSteer(s,i,a,t);},
  tick(s,t){for(let i=0;i<s.p.length;i++)advance(s.p[i],t,s,s.logs[i]);},
  snapshot(s,t){return {seed:s.seed,t,p:s.p.map(publicPerson)};},
  localInit(v,ctx,i){const s=state(v.seed,ctx.duration,ctx.n);return {s,i};},
  localInput(l,a,t){return addSteer(l.s,l.i,a,t);},
  localView(l,v,t){advance(l.s.p[l.i],t,l.s,l.s.logs[l.i]);const p=l.s.p[l.i],out={...v,p:v.p.slice()},display=publicPerson(p),log=l.s.logs[l.i],current=log.at(-1),d=current?.at<=t?current.dir:[p.dx,p.dy],remain=Math.max(0,t-Math.max(p.t,current?.at??0));
   if(t>=p.stun){const n=Math.hypot(...d)||1;display.x=round(clamp(p.x+d[0]/n*SPEED*remain/1000,76,564));display.y=round(clamp(p.y+d[1]/n*SPEED*remain/1000,99,296));display.dx=d[0];display.dy=d[1];display.walk=p.walk+Math.hypot(display.x-p.x,display.y-p.y);}
   out.p[l.i]=display;return out;},
  scores(s){return s.p.map(p=>p.score);},
  controls(v,i,H){const p=v.p[i];return `<div class="moon-micro-info"><b>${p?.score||0} pts</b><span>${p?.stun>H.t?'¡Cuidado!':'Mantén las flechas · esquiva'}</span></div><div class="moon-dpad" aria-label="Mover personaje">${H.btn('↑','up')}${H.btn('←','left')}${H.btn('↓','down')}${H.btn('→','right')}</div>`;},
  paint(art,v,t,H){
   const seed=v.seed,c=course(seed,H.duration||26000),self=H.self??-1;
   if(!art._micro||art._micro.seed!==seed||art._micro.self!==self||!art.querySelector('.micro-scene')){
    const obs=c.obs.map((o,j)=>bus(o,o.at).replace('<g transform=',`<g data-bus="${j}" transform=`)).join('');
    const coins=c.coins.map((coin,j)=>`<g data-coin="${j}" transform="translate(${mx(coin.x)} ${my(coin.y)-15})"><circle r="13" fill="#f5ce53" stroke="#866329" stroke-width="2"/><circle r="9" fill="none" stroke="#fff1a0" stroke-width="1.5"/><path d="M0-6v12" stroke="#866329" stroke-width="2.5" stroke-linecap="round"/></g>`).join('');
    const players=v.p.map((p,i)=>{const col=H.colors[i],mine=i===self;return `<g data-runner="${i}"><ellipse cy="23" rx="16" ry="5" fill="#162831" opacity=".65"/><ellipse cy="23" rx="20" ry="7" fill="none" stroke="${col}" stroke-width="${mine?3:1.5}"/><g class="runner-body">${H.avatar(i,0,22,mine?57:51)}</g><text y="36" text-anchor="middle" fill="${col}" font-size="10" font-weight="900" stroke="#20313a" stroke-width="1.4" paint-order="stroke">${mine?'TÚ':safeName(H,i)}</text><text class="runner-fx" x="14" y="-25" font-size="16" stroke="#213238" stroke-width="2" paint-order="stroke" font-weight="900"></text></g>`;}).join('');
    const width=Math.min(90,620/H.n),scores=v.p.map((p,i)=>{const x=10+i*width;return `<rect x="${x}" y="343" width="${width-4}" height="15" rx="5" fill="#132832"/><circle cx="${x+7}" cy="350.5" r="3" fill="${H.colors[i]}"/><text data-runner-score="${i}" x="${x+13}" y="354" font-size="10" font-weight="900" fill="#f4ecdd"></text>`;}).join('');
    art.innerHTML=`<g class="micro-scene"><defs><clipPath id="moon-road-clip"><rect x="52" y="39" width="536" height="302" rx="9"/></clipPath></defs><rect width="640" height="360" rx="13" fill="#1a3039"/><rect x="52" y="39" width="536" height="302" rx="9" fill="#354c55"/><path d="M55 40V340M585 40V340" stroke="#e6c778" stroke-width="5"/><g clip-path="url(#moon-road-clip)"><g class="micro-stripes" stroke="#d5decc" stroke-opacity=".36" stroke-width="2" stroke-dasharray="18 12">${Array.from({length:4},(_,i)=>`<path d="M${mx(i)+DX/2} 35V380"/>`).join('')}</g>${Array.from({length:3},(_,y)=>`<path d="M58 ${my(y)+32}H582" stroke="#273e47" stroke-width="2" opacity=".6"/>`).join('')}${obs}${coins}${players}</g><text x="12" y="21" fill="#f4d582" font-size="15" font-weight="900">PUERTO · ESQUIVA</text>${scores}</g>`;
    art._micro={seed,self,buses:[...art.querySelectorAll('[data-bus]')],coins:[...art.querySelectorAll('[data-coin]')],runners:[...art.querySelectorAll('[data-runner]')].map(e=>({e,body:e.querySelector('.runner-body'),fx:e.querySelector('.runner-fx')})),scores:[...art.querySelectorAll('[data-runner-score]')],stripes:art.querySelector('.micro-stripes')};
   }
   const r=art._micro,set=(e,k,val)=>{val=String(val);if(e.getAttribute(k)!==val)e.setAttribute(k,val);},show=(e,on)=>set(e,'display',on?'':'none');
   set(r.stripes,'stroke-dashoffset',round(-(t/12)%30));
   for(let j=0;j<r.buses.length;j++){const o=c.obs[j],e=r.buses[j],on=active(o,t);show(e,on);if(on)set(e,'transform',`translate(${mx(o.lane)} ${round(obstacleY(o,t))})`);}
   for(let j=0;j<r.coins.length;j++){const coin=c.coins[j],e=r.coins[j],on=t>=coin.at&&t<coin.at+1550&&!(self>=0&&v.p[self]?.collected.includes(j));show(e,on);if(on)set(e,'transform',`translate(${mx(coin.x)} ${my(coin.y)-15}) scale(${round(.9+.1*Math.sin(t/110))})`);}
   for(let i=0;i<v.p.length;i++){
    const p=v.p[i],{e,body,fx}=r.runners[i],stun=t<p.stun,bob=stun?0:Math.abs(Math.sin(p.walk/13))*3,lean=stun?-6:p.dx*5;
    set(e,'transform',`translate(${round(p.x)} ${round(p.y)})`);set(body,'transform',`translate(0 ${round(-bob)}) rotate(${lean} 0 22)`);set(body,'opacity',stun?.72:1);
    const flash=t-p.fx>=0&&t-p.fx<700;show(fx,flash);if(flash){const label=p.kind==='hit'?'−8':'+6';if(fx.textContent!==label)fx.textContent=label;set(fx,'fill',p.kind==='hit'?'#ffaf91':'#ffda69');set(fx,'y',round(-25-(t-p.fx)/45));}
    const text=String(H.players[i]?.name||'').slice(0,5)+' '+p.score;if(r.scores[i].textContent!==text)r.scores[i].textContent=text;
   }
  },
  render(v,t,H){
   const self=H.self??-1,c=course(v.seed,H.duration||26000);
   let a=`<defs><clipPath id="moon-road-clip"><rect x="52" y="39" width="536" height="302" rx="9"/></clipPath></defs><rect width="640" height="360" rx="13" fill="#1a3039"/><rect x="52" y="39" width="536" height="302" rx="9" fill="#354c55"/><path d="M55 40V340M585 40V340" stroke="#e6c778" stroke-width="5"/><g clip-path="url(#moon-road-clip)">`;
   for(let i=0;i<COLS-1;i++)a+=`<path d="M${mx(i)+DX/2} ${40+(t/12)%30}V370" stroke="#d5decc" stroke-opacity=".36" stroke-width="2" stroke-dasharray="18 12"/>`;
   for(let y=0;y<3;y++)a+=`<path d="M58 ${my(y)+32}H582" stroke="#273e47" stroke-width="2" opacity=".6"/>`;
   for(const o of c.obs)if(active(o,t))a+=bus(o,t);
   for(let j=0;j<c.coins.length;j++){const coin=c.coins[j];if(t<coin.at||t>=coin.at+1550||(self>=0&&v.p[self]?.collected.includes(j)))continue;const x=mx(coin.x),y=my(coin.y);a+=`<g transform="translate(${x} ${y-15}) scale(${.9+.1*Math.sin(t/110)})"><circle r="13" fill="#f5ce53" stroke="#866329" stroke-width="2"/><circle r="9" fill="none" stroke="#fff1a0" stroke-width="1.5"/><path d="M0-6v12" stroke="#866329" stroke-width="2.5" stroke-linecap="round"/></g>`;}
   // Stable player order and no lane/group offset snaps. Local avatar is
   // drawn at its continuous coordinates, remote avatars are interpolated.
   for(let i=0;i<v.p.length;i++){
    const p=v.p[i],x=p.x,y=p.y,col=H.colors[i],mine=i===self,flash=t-p.fx>=0&&t-p.fx<700,stun=t<p.stun,bob=stun?0:Math.abs(Math.sin(p.walk/13))*3,lean=stun?-6:p.dx*5;
    a+=`<ellipse cx="${round(x)}" cy="${round(y+23)}" rx="16" ry="5" fill="#162831" opacity=".65"/><ellipse cx="${round(x)}" cy="${round(y+23)}" rx="20" ry="7" fill="none" stroke="${col}" stroke-width="${mine?3:1.5}"/><g transform="rotate(${lean} ${x} ${y+22})" opacity="${stun?.72:1}">${H.avatar(i,x,y+22-bob,mine?57:51)}</g><text x="${round(x)}" y="${round(y+36)}" text-anchor="middle" fill="${col}" font-size="10" font-weight="900" stroke="#20313a" stroke-width="1.4" paint-order="stroke">${mine?'TÚ':safeName(H,i)}</text>`;
    if(flash)a+=`<text x="${round(x+14)}" y="${round(y-25-(t-p.fx)/45)}" fill="${p.kind==='hit'?'#ffaf91':'#ffda69'}" font-size="16" stroke="#213238" stroke-width="2" paint-order="stroke" font-weight="900">${p.kind==='hit'?'−8':'+6'}</text>`;
   }
   a+='</g><text x="12" y="21" fill="#f4d582" font-size="15" font-weight="900">PUERTO · ESQUIVA</text>';
   const ordered=v.p.map((p,i)=>({p,i})).sort((a,b)=>b.p.score-a.p.score||a.i-b.i),width=Math.min(90,620/H.n);
   ordered.forEach(({p,i},j)=>{const x=10+j*width;a+=`<rect x="${x}" y="343" width="${width-4}" height="15" rx="5" fill="#132832"/><circle cx="${x+7}" cy="350.5" r="3" fill="${H.colors[i]}"/><text x="${x+13}" y="354" font-size="10" font-weight="900" fill="#f4ecdd">${H.esc(String(H.players[i]?.name||'').slice(0,5))} ${p.score}</text>`;});
   return a;
  }
 };
 const finish=400,SWITCH_GUARD=380,STEP=5,REDCOST=10;
 const signalAt=(s,t)=>{let from=0;for(const [end,c] of s.sig){if(t<end)return {c,from,until:end};from=end;}return {c:0,from,until:from};};
 M.semaforo={
  title:'Semáforo',hint:'Toca rápido en verde; suelta cuando cambie a rojo.',duration:22000,min:2,team:false,
  init(ctx){const sig=[];let at=0;while(at<ctx.duration){at=Math.min(ctx.duration,at+1900+Math.round(ctx.random()*850));sig.push([at,1]);if(at>=ctx.duration)break;at=Math.min(ctx.duration,at+Math.round(1100+ctx.random()*850));sig.push([at,0]);}return {sig,p:Array.from({length:ctx.n},()=>({x:0,prev:0,last:0,credit:3,fx:-2000,good:1,done:null}))};},
  tick(){},
  input(s,i,a,t,ctx){const p=s.p[i];if(!p||a.k!=='go'||p.done!==null||t>=ctx.duration)return false;p.credit=Math.min(3,p.credit+Math.max(0,t-p.last)*.008);p.last=t;if(p.credit<1)return false;p.credit--;const phase=signalAt(s,t);
   if(phase.c===1){p.prev=p.x;p.x=Math.min(finish,p.x+STEP);p.good=1;p.fx=t;if(p.x===finish)p.done=t;}
   else if(t-phase.from>=SWITCH_GUARD){p.prev=p.x;p.x=Math.max(0,p.x-REDCOST);p.good=0;p.fx=t;}return true;
  },
  snapshot(s,t){return {signal:signalAt(s,t),sig:s.sig,p:s.p.map(p=>({x:p.x,prev:p.prev,fx:p.fx,good:p.good,done:p.done,last:p.last,credit:p.credit}))};},
  predict(v,i,pending,t){
   if(!v.p?.[i]||!pending.length)return v;const p={...v.p[i]},s={sig:v.sig,p:v.p.slice()};s.p[i]=p;
   for(const a of pending)if(a.k==='go')this.input(s,i,a,Math.max(p.last,Math.min(t,a.t??t)),{duration:v.sig.at(-1)[0]});
   return {...v,p:s.p};
  },
  scores(s,ctx){return s.p.map(p=>p.x+(p.done===null?0:Math.max(1,Math.round((ctx.duration-p.done)/100))));},
  controls(v,i,H){const green=v.sig&&Number.isFinite(H.t)?signalAt(v,H.t).c:v.signal.c;return `<p class="moon-light ${green?'green':'red'}">${green?'🟢 VERDE · AVANZA':'🔴 ROJO · NO TOQUES'}</p>`+H.btn('¡AVANZAR!','go',undefined,v.p?.[i]?.done!=null);},
  render(v,t,H){
   const n=H.n,lh=255/n,green=Boolean(v.sig?signalAt(v,t).c:v.signal?.c);let a=`<defs><linearGradient id="race-bg" x2="0" y2="1"><stop stop-color="#2f4b57"/><stop offset="1" stop-color="#1b3039"/></linearGradient><pattern id="race-check" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#e8dfbd"/><path d="M0 0h4v4H0zM4 4h4v4H4z" fill="#364653"/></pattern></defs><rect width="640" height="360" rx="13" fill="url(#race-bg)"/><path d="M0 53L94 16 173 45 253 20 340 53 420 20 510 42 590 18 640 47V60H0Z" fill="#355266"/><rect x="10" y="8" width="620" height="46" rx="9" fill="${green?'#356953':'#833F43'}" stroke="${green?'#8BBE8E':'#E5A493'}" stroke-width="1.4"/><circle cx="34" cy="31" r="12" fill="${green?'#C3E7AB':'#F09786'}"/><text x="320" y="29" fill="#FFF4DF" font-size="19" text-anchor="middle" font-weight="900">${green?'¡VERDE!':'¡ROJO!'}</text><text x="320" y="44" fill="#FFF4DF" font-size="11" text-anchor="middle" font-weight="700">${green?'TOCA PARA AVANZAR':'NO TOQUES'}</text><rect x="585" y="15" width="28" height="32" rx="5" fill="#1A2730"/><circle cx="599" cy="24" r="5" fill="${green?'#573F42':'#F08C79'}"/><circle cx="599" cy="38" r="5" fill="${green?'#AEE9A4':'#365449'}"/>`;
   for(let i=0;i<n;i++){
    const p=v.p[i],top=61+i*lh,y=top+lh-3,color=H.colors[i]||'#F0AD58',hh=clamp(lh*.86,24,53),px=128+((p.prev??p.x)+(p.x-(p.prev??p.x))*clamp((t-p.fx)/100,0,1))/finish*447,flash=t-p.fx>=0&&t-p.fx<440;
    a+=`<rect x="8" y="${round(top)}" width="624" height="${round(lh-2)}" rx="5" fill="${i%2?'#263d48':'#304e55'}"/><path d="M120 ${round(y)}H576" stroke="#63828A" stroke-width="1" stroke-dasharray="10 10"/><rect x="13" y="${round(top+4)}" width="4" height="${round(lh-10)}" rx="2" fill="${color}"/><text x="24" y="${round(top+lh*.59)}" font-weight="800" font-size="${n>6?10:12}" fill="#F4E6D9">${safeName(H,i)}</text><rect x="128" y="${round(y-2)}" width="${round(p.x/finish*447)}" height="2.5" rx="1" fill="${color}" opacity=".65"/><ellipse cx="${round(px)}" cy="${round(y)}" rx="${round(hh*.28)}" ry="3" fill="#152930" opacity=".6"/>${H.avatar(i,px,y-(flash&&p.good?Math.max(0,(1-(t-p.fx)/440)*4):0),hh)}<rect x="583" y="${round(top+4)}" width="43" height="${round(lh-10)}" rx="5" fill="#192C37"/><text x="604" y="${round(top+lh*.62)}" fill="${color}" font-size="12" text-anchor="middle" font-weight="900">${p.done!==null?'✓':Math.round(p.x/4)+'%'}</text>`;
    if(flash&&!p.good)a+=`<text x="${round(px+17)}" y="${round(top+12)}" font-size="11" font-weight="900" fill="#F7B7A5">−10</text>`;
   }
   return a+`<path d="M120 60V316" stroke="#E4CC8A" stroke-width="2" stroke-dasharray="5 4" opacity=".65"/><rect x="571" y="60" width="8" height="256" fill="url(#race-check)"/><rect x="8" y="325" width="624" height="27" rx="6" fill="#142833"/><text x="320" y="343" fill="#DCE8D9" font-weight="800" text-anchor="middle" font-size="12">VERDE: +5 · ROJO: −10 · LLEGA A LA META</text>`;
  }
 };
})();
