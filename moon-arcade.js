(()=>{
 'use strict';
 const M=window.WachakaMoonModes=window.WachakaMoonModes||{};
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),round=n=>Math.round(n*10)/10;
 const safeName=(H,i)=>H.esc(String(H.players[i]?.name||`Jugador ${i+1}`).slice(0,12));
 // A deterministic, per-player simulation. Traffic and coins are generated
 // from the same round seed, but each device simulates its own body locally.
 // The host replays timestamped steering changes to validate the score.
 const COLS=5,DX=104,CX=112,Y0=126,DY=74,TRAVEL=2360,STEP_MS=20,HOP_MS=180;
 const mx=x=>CX+x*DX,my=y=>Y0+y*DY;
 const keys={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]};
 function rng(seed){let a=seed>>>0;return ()=>((a=Math.imul(a,1664525)+1013904223>>>0)/4294967296);}
 const courses=new Map();
 function course(seed,duration){
  const key=seed+':'+duration;if(courses.has(key))return courses.get(key);
  const random=rng(seed),obs=[],coins=[];let at=550;
  while(at<duration-850){const lane=Math.floor(random()*COLS),color=['#e9b84e','#70a9a0','#dd805e'][Math.floor(random()*3)],level=at/duration;
   obs.push({at,lane,color});if(at>3700&&random()<.25+level*.55)obs.push({at:at+Math.floor(random()*220),lane:(lane+1+Math.floor(random()*(COLS-1)))%COLS,color:'#7394b6'});
   at+=Math.round(1280-level*540+random()*410);
  }
  for(let t=800;t<duration-1400;t+=1800){const y=Math.floor(random()*3),near=obs.filter(o=>{const cross=o.at+(my(y)+42)/430*TRAVEL;return cross>t+280&&cross<t+1250;}),risk=near.length>0&&random()<.58,x=risk?near[Math.floor(random()*near.length)].lane:Math.floor(random()*COLS);coins.push({at:t,x,y,risk});}
  const value={obs,coins};if(courses.size>=6)courses.delete(courses.keys().next().value);courses.set(key,value);return value;
 }
 const startPerson=i=>({x:mx((i+2)%COLS),y:my(1+i%2),dx:0,dy:0,col:(i+2)%COLS,row:1+i%2,jump:null,axis:0,score:0,fx:-2000,kind:'',stun:0,hits:0,collected:[],passed:[],t:0,walk:0});
 const obstacleY=(o,t)=>-42+(t-o.at)/TRAVEL*430;
 const active=(o,t)=>t>=o.at&&t<=o.at+TRAVEL;
 const publicPerson=p=>({x:round(p.x),y:round(p.y),dx:p.dx,dy:p.dy,score:p.score,fx:p.fx,kind:p.kind,stun:p.stun,hits:p.hits,collected:p.collected.slice(),walk:round(p.walk),hop:p.jump?round(Math.sin(Math.PI*clamp((p.t-p.jump.at)/HOP_MS,0,1))*9):0});
 function steer(a){
  if(a?.k==='steer'&&Array.isArray(a.v)&&a.v.length===2&&a.v.every(x=>Number.isInteger(x)&&Math.abs(x)<=1))return a.v.slice();
  return keys[a?.k]?.slice()||null;
 }
 function integrate(p,dt,t,c){
  // Each directional press commits exactly one adjacent cell. Holding
  // repeats at a fixed cadence; releasing never leaves the avatar between tiles.
  if(p.jump&&t>=p.jump.at+HOP_MS){p.x=mx(p.col);p.y=my(p.row);p.jump=null;}
  if(!p.jump&&t>=p.stun&&(p.dx||p.dy)){
   let dx=p.dx,dy=p.dy;if(dx&&dy){if(p.axis++%2)dx=0;else dy=0;}
   let col=clamp(p.col+dx,0,COLS-1),row=clamp(p.row+dy,0,2);
   if(col===p.col&&row===p.row&&p.dx&&p.dy){col=clamp(p.col+p.dx,0,COLS-1);row=clamp(p.row+p.dy,0,2);}
   if(col!==p.col||row!==p.row){p.jump={x:p.x,y:p.y,at:t-dt};p.col=col;p.row=row;}
  }
  if(p.jump){const u=clamp((t-p.jump.at)/HOP_MS,0,1),ease=u*u*(3-2*u),ox=p.x,oy=p.y;
   p.x=p.jump.x+(mx(p.col)-p.jump.x)*ease;p.y=p.jump.y+(my(p.row)-p.jump.y)*ease;p.walk+=Math.hypot(p.x-ox,p.y-oy);
  }
  for(let j=0;j<c.obs.length;j++){
   const o=c.obs[j];if(p.passed.includes(j)||!active(o,t))continue;const by=obstacleY(o,t);
   if(Math.abs(p.x-mx(o.lane))<27&&Math.abs(p.y-by)<32){
    p.passed.push(j);if(t>=p.stun){p.stun=t+480;p.hits++;p.score=Math.max(0,p.score-8);p.fx=t;p.kind='hit';}
   }else if(by>338){p.passed.push(j);p.score+=2;}
  }
  for(let j=0;j<c.coins.length;j++){
   const coin=c.coins[j];if(t<coin.at||t>=coin.at+1550||p.collected.includes(j)||t<p.stun)continue;
   if(Math.abs(p.x-mx(coin.x))<26&&Math.abs(p.y-my(coin.y))<26){p.collected.push(j);p.score+=coin.risk?8:6;p.fx=t;p.kind=coin.risk?'risk':'coin';}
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
 const grid=()=>Array.from({length:15},(_,j)=>{const x=j%5,y=Math.floor(j/5);return `<rect x="${mx(x)-DX/2+2}" y="${my(y)-DY/2+2}" width="${DX-4}" height="${DY-4}" rx="7" fill="${(x+y)%2?'#354d55':'#405960'}" stroke="#80948d" stroke-opacity=".50" stroke-width="1.4"/><circle cx="${mx(x)}" cy="${my(y)+26}" r="2" fill="#b0c2bb" opacity=".45"/>`;}).join('');
 const warning=(o,j)=>`<g data-warning="${j}" transform="translate(${mx(o.lane)} 58)"><path d="M-23 1L-13 23H13L23 1Z" fill="#f3cb72" fill-opacity=".22"/><circle cx="-13" cy="0" r="5" fill="#f9e1a1"/><circle cx="13" cy="0" r="5" fill="#f9e1a1"/><path d="M-5 12L0 17L5 12" fill="none" stroke="#ffe4a9" stroke-width="2.5" stroke-linecap="round"/></g>`;
 const bus=(o,t)=>{
  const x=mx(o.lane),y=obstacleY(o,t),c=o.color;
  return `<g transform="translate(${round(x)} ${round(y)})"><ellipse cy="4" rx="25" ry="34" fill="#152731" opacity=".32"/><rect x="-18" y="-32" width="36" height="62" rx="7" fill="${c}" stroke="#1b2830" stroke-width="2.5"/><rect x="-14" y="-27" width="28" height="17" rx="4" fill="#c9dedc"/><path d="M-14-4h28v22h-28z" fill="#283f4a" opacity=".65"/><path d="M-11 0v14M0 0v14M11 0v14" stroke="#c4dada" stroke-width="5"/><path d="M-17 23h34" stroke="#e8d9a8" stroke-width="4"/><circle cx="-12" cy="26" r="3" fill="#fff0b9"/><circle cx="12" cy="26" r="3" fill="#fff0b9"/><path d="M-22-19v14m44-14v14M-22 9v13m44-13v13" stroke="#162832" stroke-width="5" stroke-linecap="round"/></g>`;
 };
 M.micro={
  title:'Micro en puerto',hint:'Salta con las flechas. Los faros anuncian las micros; las monedas naranjas valen más.',duration:26000,min:2,team:false,
  init(ctx){return state(Math.floor(ctx.random()*4294967296),ctx.duration,ctx.n);},
  input(s,i,a,t){return addSteer(s,i,a,t);},
  tick(s,t){for(let i=0;i<s.p.length;i++)advance(s.p[i],t,s,s.logs[i]);},
  snapshot(s,t){return {seed:s.seed,t,p:s.p.map(publicPerson)};},
  localInit(v,ctx,i){const s=state(v.seed,ctx.duration,ctx.n);return {s,i};},
  localInput(l,a,t){return addSteer(l.s,l.i,a,t);},
  localView(l,v,t){advance(l.s.p[l.i],t,l.s,l.s.logs[l.i]);const out={...v,p:v.p.slice()};out.p[l.i]=publicPerson(l.s.p[l.i]);return out;},
  scores(s){return s.p.map(p=>p.score);},
  controls(v,i,H){const p=v.p[i];return `<div class="moon-micro-info"><b>${p?.score||0} pts</b><span>${p?.stun>H.t?'¡Cuidado!':H.t>18000?'Tráfico intenso · ¡atento!':'Faros = micro próxima'}</span></div><div class="moon-dpad" aria-label="Mover personaje">${H.btn('↑','up')}${H.btn('←','left')}${H.btn('↓','down')}${H.btn('→','right')}</div>`;},
  paint(art,v,t,H){
   const seed=v.seed,c=course(seed,H.duration||26000),self=H.self??-1;
   if(!art._micro||art._micro.seed!==seed||art._micro.self!==self||!art.querySelector('.micro-scene')){
    const warns=c.obs.map(warning).join('');
    const obs=c.obs.map((o,j)=>bus(o,o.at).replace('<g transform=',`<g data-bus="${j}" transform=`)).join('');
    const coins=c.coins.map((coin,j)=>`<g data-coin="${j}" transform="translate(${mx(coin.x)} ${my(coin.y)-15})"><circle r="13" fill="${coin.risk?'#f6a954':'#f5ce53'}" stroke="#866329" stroke-width="2"/><circle r="9" fill="none" stroke="#fff1a0" stroke-width="1.5"/><path d="M0-6v12" stroke="#866329" stroke-width="2.5" stroke-linecap="round"/></g>`).join('');
    const players=v.p.map((p,i)=>{const col=H.colors[i],mine=i===self;return `<g data-runner="${i}" opacity="${self>=0&&!mine?.46:1}"><ellipse cy="23" rx="16" ry="5" fill="#162831" opacity=".65"/><ellipse cy="23" rx="20" ry="7" fill="none" stroke="${col}" stroke-width="${mine?3:1.5}"/><g class="runner-body">${H.avatar(i,0,22,mine?57:51)}</g><text y="36" text-anchor="middle" fill="${col}" font-size="10" font-weight="900" stroke="#20313a" stroke-width="1.4" paint-order="stroke">${mine?'TÚ':safeName(H,i)}</text><text class="runner-fx" x="14" y="-25" font-size="16" stroke="#213238" stroke-width="2" paint-order="stroke" font-weight="900"></text></g>`;}).join('');
    const width=Math.min(90,620/H.n),scores=v.p.map((p,i)=>{const x=10+i*width;return `<rect x="${x}" y="343" width="${width-4}" height="15" rx="5" fill="#132832"/><circle cx="${x+7}" cy="350.5" r="3" fill="${H.colors[i]}"/><text data-runner-score="${i}" x="${x+13}" y="354" font-size="10" font-weight="900" fill="#f4ecdd"></text>`;}).join('');
    art.innerHTML=`<g class="micro-scene"><defs><clipPath id="moon-road-clip"><rect x="52" y="39" width="536" height="302" rx="9"/></clipPath></defs><rect width="640" height="360" rx="13" fill="#1a3039"/><rect x="52" y="39" width="536" height="302" rx="9" fill="#354c55"/><path d="M55 40V340M585 40V340" stroke="#e6c778" stroke-width="5"/><g clip-path="url(#moon-road-clip)"><g class="micro-stripes"></g>${grid()}${warns}${obs}${coins}${players}</g><text x="12" y="21" fill="#f4d582" font-size="15" font-weight="900">PUERTO · ESQUIVA</text>${scores}</g>`;
    if(self>=0){const mine=art.querySelector('[data-runner="'+self+'"]');mine?.parentNode.appendChild(mine);}
    art._micro={seed,self,warnings:[...art.querySelectorAll('[data-warning]')],buses:[...art.querySelectorAll('[data-bus]')],coins:[...art.querySelectorAll('[data-coin]')],runners:[...art.querySelectorAll('[data-runner]')].sort((a,b)=>Number(a.getAttribute('data-runner'))-Number(b.getAttribute('data-runner'))).map(e=>({e,body:e.querySelector('.runner-body'),fx:e.querySelector('.runner-fx')})),scores:[...art.querySelectorAll('[data-runner-score]')],stripes:art.querySelector('.micro-stripes')};
   }
   const r=art._micro,set=(e,k,val)=>{val=String(val);if(e.getAttribute(k)!==val)e.setAttribute(k,val);},show=(e,on)=>set(e,'display',on?'':'none');

   for(let j=0;j<r.warnings.length;j++){const o=c.obs[j],on=t>=o.at-650&&t<o.at;show(r.warnings[j],on);if(on)set(r.warnings[j],'opacity',(.62+.30*Math.sin((t-o.at)*.012)).toFixed(2));}
   for(let j=0;j<r.buses.length;j++){const o=c.obs[j],e=r.buses[j],on=active(o,t);show(e,on);if(on)set(e,'transform',`translate(${mx(o.lane)} ${round(obstacleY(o,t))})`);}
   for(let j=0;j<r.coins.length;j++){const coin=c.coins[j],e=r.coins[j],on=t>=coin.at&&t<coin.at+1550&&!(self>=0&&v.p[self]?.collected.includes(j));show(e,on);if(on)set(e,'transform',`translate(${mx(coin.x)} ${my(coin.y)-15}) scale(${round(.9+.1*Math.sin(t/110))})`);}
   for(let i=0;i<v.p.length;i++){
    const p=v.p[i],{e,body,fx}=r.runners[i],stun=t<p.stun,bob=p.hop||0,lean=stun?-6:p.hop?p.dx*5:0;
    set(e,'transform',`translate(${round(p.x)} ${round(p.y)})`);set(body,'transform',`translate(0 ${round(-bob)}) rotate(${lean} 0 22)`);set(body,'opacity',stun?.72:1);
    const flash=t-p.fx>=0&&t-p.fx<700;show(fx,flash);if(flash){const label=p.kind==='hit'?'−8':p.kind==='risk'?'+8':'+6';if(fx.textContent!==label)fx.textContent=label;set(fx,'fill',p.kind==='hit'?'#ffaf91':'#ffda69');set(fx,'y',round(-25-(t-p.fx)/45));}
    const text=String(H.players[i]?.name||'').slice(0,5)+' '+p.score;if(r.scores[i].textContent!==text)r.scores[i].textContent=text;
   }
  },
  render(v,t,H){
   const self=H.self??-1,c=course(v.seed,H.duration||26000);
   let a=`<defs><clipPath id="moon-road-clip"><rect x="52" y="39" width="536" height="302" rx="9"/></clipPath></defs><rect width="640" height="360" rx="13" fill="#1a3039"/><rect x="52" y="39" width="536" height="302" rx="9" fill="#354c55"/><path d="M55 40V340M585 40V340" stroke="#e6c778" stroke-width="5"/><g clip-path="url(#moon-road-clip)">`;
   a+=grid();
   for(let j=0;j<c.obs.length;j++){const o=c.obs[j];if(t>=o.at-650&&t<o.at)a+=warning(o,j);if(active(o,t))a+=bus(o,t);}
   for(let j=0;j<c.coins.length;j++){const coin=c.coins[j];if(t<coin.at||t>=coin.at+1550||(self>=0&&v.p[self]?.collected.includes(j)))continue;const x=mx(coin.x),y=my(coin.y);a+=`<g transform="translate(${x} ${y-15}) scale(${.9+.1*Math.sin(t/110)})"><circle r="13" fill="${coin.risk?'#f6a954':'#f5ce53'}" stroke="#866329" stroke-width="2"/><circle r="9" fill="none" stroke="#fff1a0" stroke-width="1.5"/><path d="M0-6v12" stroke="#866329" stroke-width="2.5" stroke-linecap="round"/></g>`;}
   // Stable player order and no lane/group offset snaps. Local avatar is
   // drawn at its continuous coordinates, remote avatars are interpolated.
   for(let i=0;i<v.p.length;i++){
    const p=v.p[i],x=p.x,y=p.y,col=H.colors[i],mine=i===self,flash=t-p.fx>=0&&t-p.fx<700,stun=t<p.stun,bob=p.hop||0,lean=stun?-6:p.hop?p.dx*5:0;
    a+=`<ellipse cx="${round(x)}" cy="${round(y+23)}" rx="16" ry="5" fill="#162831" opacity=".65"/><ellipse cx="${round(x)}" cy="${round(y+23)}" rx="20" ry="7" fill="none" stroke="${col}" stroke-width="${mine?3:1.5}"/><g transform="rotate(${lean} ${x} ${y+22})" opacity="${stun?.72:1}">${H.avatar(i,x,y+22-bob,mine?57:51)}</g><text x="${round(x)}" y="${round(y+36)}" text-anchor="middle" fill="${col}" font-size="10" font-weight="900" stroke="#20313a" stroke-width="1.4" paint-order="stroke">${mine?'TÚ':safeName(H,i)}</text>`;
    if(flash)a+=`<text x="${round(x+14)}" y="${round(y-25-(t-p.fx)/45)}" fill="${p.kind==='hit'?'#ffaf91':'#ffda69'}" font-size="16" stroke="#213238" stroke-width="2" paint-order="stroke" font-weight="900">${p.kind==='hit'?'−8':p.kind==='risk'?'+8':'+6'}</text>`;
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
  cue(v,t,H){const q=signalAt(v,t);if(t-q.from>320)return null;return {key:'signal:'+q.from,freq:q.c?780:285};},
  scores(s,ctx){return s.p.map(p=>p.x+(p.done===null?0:Math.max(1,Math.round((ctx.duration-p.done)/100))));},
  controls(v,i,H){const green=v.sig&&Number.isFinite(H.t)?signalAt(v,H.t).c:v.signal.c;return `<p class="moon-light ${green?'green':'red'}">${green?'🟢 VERDE · AVANZA':'🔴 ROJO · NO TOQUES'}</p>`+H.btn('¡AVANZAR!','go',undefined,v.p?.[i]?.done!=null);},
  render(v,t,H){
   const n=H.n,self=H.self??-1,green=Boolean(v.sig?signalAt(v,t).c:v.signal?.c),base=254,start=65,end=569,phase=v.sig?signalAt(v,t):v.signal;
   const pos=p=>start+((p.prev??p.x)+(p.x-(p.prev??p.x))*clamp((t-p.fx)/110,0,1))/finish*(end-start);
   let a=`<defs><linearGradient id="race-bg" x2="0" y2="1"><stop stop-color="#526675"/><stop offset="1" stop-color="#243945"/></linearGradient><pattern id="race-check" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#e8dfbd"/><path d="M0 0h6v6H0zM6 6h6v6H6z" fill="#364653"/></pattern></defs><rect width="640" height="360" rx="13" fill="url(#race-bg)"/><path d="M0 145L83 99 151 135 220 104 290 146 390 105 450 134 535 100 640 137V195H0Z" fill="#384c5c"/><g fill="#2d424d"><path d="M10 139V88h38v51M49 139V104h28v35M490 142V88h38v54M535 142V103h42v39M581 145V93h54v52"/></g><rect x="18" y="82" width="604" height="76" rx="12" fill="#182b35" opacity=".7"/><rect x="18" y="82" width="604" height="76" rx="12" fill="none" stroke="#9dab9e" stroke-opacity=".4"/><g transform="translate(38 93)"><rect width="57" height="54" rx="10" fill="#203137" stroke="#121f26" stroke-width="3"/><circle cx="28" cy="15" r="10" fill="${green?'#4d3d42':'#ff9a87'}"/><circle cx="28" cy="39" r="10" fill="${green?'#b5e99a':'#36564a'}"/></g><text x="117" y="113" font-size="26" fill="${green?'#c2edac':'#ffb09d'}" font-weight="900">${green?'¡VERDE!':'¡ROJO!'}</text><text x="119" y="136" font-size="13" fill="#e4e9db" font-weight="800">${green?'AVANZA A TOQUES':'QUÉDATE QUIETO'}</text><rect x="10" y="184" width="620" height="92" rx="10" fill="#41575b"/><path d="M12 189H628M12 271H628" stroke="#c0c296" stroke-width="3"/><path d="M20 254H620" stroke="#e9e2b7" stroke-width="1" stroke-dasharray="11 9" opacity=".45"/><path d="M${start} 185V275" stroke="#e4cc8a" stroke-width="3"/><rect x="${end-5}" y="185" width="12" height="90" fill="url(#race-check)"/><text x="${start}" y="178" fill="#eae3bc" font-size="11" font-weight="900" text-anchor="middle">SALIDA</text><text x="${end}" y="178" fill="#eae3bc" font-size="11" font-weight="900" text-anchor="middle">META</text>`;
   const order=Array.from({length:n},(_,i)=>i).sort((i,j)=>(i===self?1:j===self?-1:0)||v.p[i].x-v.p[j].x||i-j);
   for(const i of order){const p=v.p[i],px=pos(p),mine=i===self,ghost=self>=0&&!mine,flash=t-p.fx>=0&&t-p.fx<380,color=H.colors[i]||'#f0ad58',hop=flash&&p.good?Math.sin(Math.PI*clamp((t-p.fx)/180,0,1))*6:0,brake=flash&&!p.good?-10*Math.sin(Math.PI*clamp((t-p.fx)/380,0,1)):0,celebrate=p.done!==null&&t-p.done<800?Math.sin(Math.PI*clamp((t-p.done)/800,0,1))*20:0;
    a+=`<g data-racer="${i}" opacity="${ghost?.36:self<0?.72:1}"><ellipse cx="${round(px)}" cy="${base+3}" rx="${mine?21:16}" ry="5" fill="#172b33"/><ellipse cx="${round(px)}" cy="${base+3}" rx="${mine?23:18}" ry="6" stroke="${color}" stroke-width="${mine?3:1.8}" fill="none"/>${'<g transform="translate('+round(px)+' '+base+') rotate('+round(brake)+')">' + H.avatar(i,0,-hop-celebrate,mine?84:70)+'</g>'}</g>`;
    if(mine){a+=`<text x="${round(px)}" y="${base+19}" text-anchor="middle" fill="${color}" stroke="#28353b" stroke-width="2" paint-order="stroke" font-size="12" font-weight="900">TÚ</text>`;if(flash&&!p.good)a+=`<text x="${round(px+21)}" y="${base-75}" fill="#ffb49e" font-size="17" font-weight="900" stroke="#2b3039" stroke-width="2" paint-order="stroke">−10</text>`;}
   }
   if(v.p.some(p=>p.done!==null&&t-p.done<900)){a+='<g fill="#f4d688"><path d="M570 166l4-10 4 10 10 4-10 4-4 10-4-10-10-4z"/><circle cx="590" cy="151" r="3"/><circle cx="552" cy="159" r="3"/></g>'}
   // Separate compact progress strip: every player stays identifiable even
   // when all eight avatars overlap at exactly the same point.
   a+=`<rect x="23" y="289" width="594" height="9" rx="4.5" fill="#162a36"/>`;
   for(let i=0;i<n;i++){const p=v.p[i],x=29+p.x/finish*582,cy=293+((i%3)-1)*4;a+=`<circle cx="${round(x)}" cy="${cy}" r="${i===self?5:3.5}" fill="${H.colors[i]}" stroke="#192a31" stroke-width="1.4"/>`;}
   const cols=Math.min(4,n),ww=620/cols;
   v.p.forEach((p,i)=>{const x=10+(i%cols)*ww,y=307+Math.floor(i/cols)*22,co=H.colors[i]||'#e4cc8a';a+=`<rect x="${x}" y="${y}" width="${ww-5}" height="19" rx="6" fill="${i===self?'#536064':'#21343e'}"/><circle cx="${x+10}" cy="${y+9.5}" r="4" fill="${co}"/><text x="${x+19}" y="${y+13}" font-size="11" font-weight="800" fill="#f6eede">${i===self?'TÚ':safeName(H,i)}</text><text x="${x+ww-13}" y="${y+13}" text-anchor="end" font-size="11" font-weight="900" fill="${co}">${p.done!==null?'✓':Math.round(p.x/4)+'%'}</text>`;});
   return a;
  }
 };
})();
