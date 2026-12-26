/* Luna · arena cooperativa/competitiva, host autoritativo.
 * Las instantáneas visuales son efímeras y firmadas; el diario conserva
 * comienzo, puntos de recuperación y resultado. Los mandos envían lotes.
 */
(()=>{
 const modes=window.WachakaMoonModes=window.WachakaMoonModes||{};
 const COLORS=['#F7CB45','#EF8D75','#77B9DE','#71C6A7','#C2A3E8','#F1A4C4','#8DBA73','#D98D56'];
 const TEAMCOL=['#51c7bc','#f2a768'];
 const q=s=>document.querySelector(s),clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),cleanScore=v=>Number.isFinite(Number(v))?Math.max(0,Number(v)):0;
 const topCount=n=>Math.max(1,Math.ceil(n/3));
 function ranking(scores,limit=topCount(scores.length)){
  const list=scores.map((score,i)=>({i,score:cleanScore(score)})).sort((a,b)=>b.score-a.score||a.i-b.i);
  const cutoff=list[Math.min(list.length,limit)-1]?.score||0;
  return {list,winners:cutoff>0?list.filter(p=>p.score>=cutoff).map(p=>p.i):[],top:limit};
 }
 function teamResult(scores,teams){
  const sums=[0,0],n=[0,0];teams.forEach((team,i)=>{sums[team]+=cleanScore(scores[i]);n[team]++});
  const points=sums.map((v,i)=>n[i]?v/n[i]:0);
  const winner=Math.abs(points[0]-points[1])<1e-6?null:points[0]>points[1]?0:1;
  return {points,winner,loser:winner===null?null:1-winner};
 }
 function validateInput(a){if(!a||typeof a.k!=='string'||!/^[a-zA-Z][a-zA-Z0-9_-]{0,21}$/.test(a.k))return false;
  if(a.r!==undefined&&(!Number.isSafeInteger(a.r)||a.r<0||a.r>100))return false;if(a.at!==undefined&&(!Number.isSafeInteger(a.at)||a.at<0||a.at>30000))return false;const v=a.v;if(v===undefined||v===null||typeof v==='boolean')return true;
  if(typeof v==='number')return Number.isFinite(v)&&Math.abs(v)<=10000;
  if(typeof v==='string')return v.length<=50;
  return Array.isArray(v)&&v.length<=4&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<=10000);
 }
 // Cumulative packet windows permit any transport order without double
 // executing inputs or accepting a packet with a missing predecessor.
 function inputWindow(last,a){
  if(!Number.isSafeInteger(a?.serial)||a.serial<=last||!Array.isArray(a.actions)||a.actions.length<1||a.actions.length>18||!a.actions.every(validateInput))return null;
  const first=a.first??a.serial-a.actions.length+1;
  if(!Number.isSafeInteger(first)||first<1||first>last+1||first+a.actions.length-1!==a.serial)return null;
  return {serial:a.serial,actions:a.actions.slice(Math.max(0,last-first+1))};
 }
 const phaseKey=r=>r.id+':'+r.phase,packCode=n=>[Math.floor(n/9)+1,n%9+1],unpackCode=a=>a.every(x=>Number.isInteger(x)&&x>=1&&x<=9)?(a[0]-1)*9+a[1]-1:null;
 let host=null,guest=null,round=null,remote=null,lastFrame=null,early=new Map(),frameAt=0,hostTimer=null,guestRAF=null,flushTimer=null,lastSend=-Infinity,serial=0,queue=[],secret=null,readTimer=null,readPending=false,localIndex=-1,lastControl='',draft='',pointer=null,pendingGift=false,giftTimeout=null,lastPaint=0,bag=[],lastRPC=-Infinity,lastAckAt=0,ackSerial=0,fastBusy=false,held=null,holdTimer=null,holdDelay=null,visualT=-4200,clockOrigin=null,localSim=null,remoteMotion=null,lastControlPaint=0,steerVector=[0,0],directionPointers=new Map(),directionKeys=new Set(),pulseTimer=null;
 const root=()=>q('#bx [data-moon-round]'),slot=()=>root()?.querySelector('[data-moon-slot]'),validRoot=r=>!!r&&root()?.dataset.moonRound===r.id;
 const phaseSlot=()=>root()?.dataset.moonPhase;
 const ht=f=>esc(String(f??''));
 const codeAttr=v=>v===undefined?'':` data-moon-v="${ht(JSON.stringify(v))}"`;
 const controlBtn=(label,k,v,disabled=false)=>`<button type="button" class="btn moon-btn" data-moon-input="${ht(k)}"${codeAttr(v)}${disabled?' disabled':''}>${ht(label)}</button>`;
 const gameBtn=(label,k,v,disabled=false)=>`<button type="button" class="btn" data-moon-ui="${ht(k)}"${codeAttr(v)}${disabled?' disabled':''}>${ht(label)}</button>`;
 const members=()=>G.players.map((p,index)=>({index,id:p._mpId||null,name:p.name}));
 const ctxFor=r=>({n:r.players.length,players:r.players,teams:r.teams,random:Math.random,duration:r.duration,session:G,duel:r.duel});
 const playerIx=()=>remote?.players.find(p=>p.id===guest?.id)?.index??-1;
 const roleValue=(r,i)=>{const f=modes[r.mode]?.privateCode;return f?f(r.state,i):null;};
 const fmt=n=>Math.round(n*10)/10;
 function makeDefs(r){
  const p=G?.players||[];
  return p.map((x,i)=>{
   const svg=avx(x,100),m=svg.match(/viewBox="([^"]+)"/),v=m?m[1]:'-26 -43 48 85',inner=svg.slice(svg.indexOf('>')+1,svg.lastIndexOf('</svg>'));
   return `<symbol id="moon-person-${i}" viewBox="${v}" overflow="visible">${inner}</symbol>`;
  }).join('');
 }
 let arena=null,arenaLast='',lastLocalStroke=-Infinity;
 let cueRound=null,cueSeen=new Set();
 function soundCue(r,v,t,H){const cue=modes[r.mode]?.cue?.(v,t,H);if(!cue)return;if(cueRound!==r.id){cueRound=r.id;cueSeen.clear();}if(cueSeen.has(cue.key))return;cueSeen.add(cue.key);try{if(!mute){actx();if(ACX.state==='running')tone(0,{f:cue.freq,d:.12,v:.075,w:'triangle',at:.008});}}catch{};}
 function removeArena(){const sv=q('#sv');if(sv?.dataset.moonView){sv.setAttribute('viewBox',sv.dataset.moonView);delete sv.dataset.moonView;}q('#moon-arena')?.remove();q('#game')?.classList.remove('moon-active','moon-cropped','moon-entering','moon-drawing-self','moon-duel');if(q('#game'))delete q('#game').dataset.moonMode;document.querySelectorAll?.('#tk .moon-dueler').forEach(e=>e.classList.remove('moon-dueler'));arena=null;arenaLast='';stopHold(false);}
 function ensureArena(r){
  const sv=q('#sv');if(!sv)return null;
  // Keep the real board coordinate system when we crop the phone viewport.
  if(!q('#moon-arena')&&sv.dataset.moonView){delete sv.dataset.moonView;}
  const original=sv.dataset.moonView||sv.getAttribute('viewBox')||'0 0 810 540',vb=original.split(/\s+/).map(Number),w=vb[2],h=vb[3],portrait=h>w;
  const aw=portrait?w-16:w-180,ah=portrait?aw*360/640:h-180,ax=portrait?8:90,ay=portrait?(h-ah)/2:90,sig=[r.id,vb.join(' ')].join('/');
  let a=q('#moon-arena');
  if(!a||a.dataset.sig!==sig){
   a?.remove();sv.insertAdjacentHTML('beforeend',`<svg id="moon-arena" x="${ax}" y="${ay}" width="${aw}" height="${ah}" viewBox="0 0 640 360" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Arena de los minijuegos" data-sig="${sig}"><defs>${makeDefs(r)}</defs><rect width="640" height="360" rx="16" fill="#181b2b"/><g class="moon-art"></g><g class="moon-arena-timer" display="none" aria-hidden="true"><rect x="580" y="3" width="56" height="27" rx="8" fill="#131625" fill-opacity=".92"/><rect class="moon-timer-bar" x="586" y="22" width="44" height="4" rx="2" fill="#f5c850"/><text x="608" y="18" font-size="14" fill="#fff4dc" text-anchor="middle" font-weight="900"></text></g><rect x="2" y="2" width="636" height="356" rx="15" fill="none" stroke="#211d27" stroke-width="4" pointer-events="none"/></svg>`);
   a=q('#moon-arena');q('#game').classList.add('moon-active');arena=a;arenaLast='';
   // Derive each entrant from the existing board token's actual location,
   // never from the outer player list or an arbitrary off-screen edge.
   const scale=Math.min(aw/640,ah/360),ox=ax+(aw-640*scale)/2,oy=ay+(ah-360*scale)/2;
   a._entries=r.players.map((_,i)=>{const tr=q('#tk'+i)?.style.transform?.match(/translate\(([-.\d]+)px,\s*([-.\d]+)px\)/);return tr?[(+tr[1]-ox)/scale,(+tr[2]-oy)/scale,118/scale]:[320,180,100];});
  }
  const entering=r.phase==='intro';
  const mobile=typeof matchMedia==='function'&&matchMedia('(max-width:700px)').matches;
  const crop=mobile&&!entering;
  const g=q('#game');if(g)g.dataset.moonMode=r.mode;g?.classList.toggle('moon-duel',!!r.duel);r.players.forEach((_,i)=>q('#tk'+i)?.classList.toggle('moon-dueler',!!r.duel?.includes(i)));g?.classList.toggle('moon-entering',entering);g?.classList.toggle('moon-cropped',crop);
  if(crop){const scale=Math.min(aw/640,ah/360),ox=ax+(aw-640*scale)/2,oy=ay+(ah-360*scale)/2;sv.dataset.moonView=original;const view=[ox,oy,640*scale,360*scale].join(' ');if(sv.getAttribute('viewBox')!==view)sv.setAttribute('viewBox',view);}
  else if(sv.dataset.moonView){sv.setAttribute('viewBox',original);delete sv.dataset.moonView;}
  return a;
 }
 const findArtCache=new Map();
 function findAvatar(p,j,zone){
  const key=JSON.stringify([p,j,zone]);if(findArtCache.has(key))return findArtCache.get(key);
  const v=p.variants[j],look={...DEF,g:p.skin%2,skin:p.skin,hair:[3,11,12][p.hairShape],hc:[0,2,3,4,5][p.hair],fit:p.cloth%7,fc:[2,4,8,13,20,28][p.cloth],pants:(p.skin+p.cloth)%7,pc:[0,2,6,25][p.hair%4],sh:0,acc:0,beard:0};
  if(p.trait===0)look.hair=[0,3,6,11][v];
  if(p.trait===1)look.fit=[0,1,3,5][v];
  if(p.trait===2)look.acc=[0,1,2,3][v];
  if(p.trait===3){look.sh=[0,2,3,4][v];look.pants=4;}
  if(p.trait===4)look.fc=[2,5,8,13][v];
  if(p.trait===5){look.pants=[0,2,4,6][v];look.fit=4;}
  let svg=avx(clean(look),100).replace(/^<svg[^>]*viewBox="([^"]+)"[^>]*>/,(_,vb)=>`<svg x="9" y="2" width="82" height="130" viewBox="${vb}" preserveAspectRatio="xMidYMax meet" aria-hidden="true">`);
  if(findArtCache.size>=160)findArtCache.clear();findArtCache.set(key,svg);return svg;
 }
 const HFor=(r,i,t=r?.t??0)=>({self:guest?playerIx():localIndex,t,duration:r.duration,n:r.players.length,players:r.players,teams:r.teams,colors:COLORS,teamColors:TEAMCOL,findAvatar,name:j=>ht(r.players[j]?.name||''),esc:ht,btn:controlBtn,secret:guest?secret:roleValue(r,i),avatar:(j,x,y,h=75)=>{
  if(!Number.isInteger(j)||j<0||j>=r.players.length)return '';
  const w=h*.59;return `<use href="#moon-person-${j}" x="${fmt(x-w/2)}" y="${fmt(y-h)}" width="${fmt(w)}" height="${fmt(h)}"/>`;
 }});
 function statusFrame(r,t){
  return {id:r.id,mode:r.mode,phase:r.phase,players:r.players,teams:r.teams,duration:r.duration,duel:r.duel||null,warmup:!!r.warmup,seq:++r.seq,t,
   v:['intro','play'].includes(r.phase)?modes[r.mode].snapshot(r.state,Math.max(0,t),ctxFor(r)):null,
   ack:r.lastBatch.slice(),scores:r.scores||null,winners:r.winners||[],gifts:r.gifts||{},teamResult:r.teamResult||null,result:r.resultText||null};
 }
 function introArt(r,t){
  const H=HFor(r,-1),reduced=window.WachakaMotion?.reduced()??(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches),elapsed=t+4200,
   fade=clamp(elapsed/350,0,1),count=Math.min(3,Math.max(1,Math.ceil(-t/1000))),counting=t>=-3000;
  let out=`<defs><linearGradient id="moon-intro-bg" x2="1" y2="1"><stop stop-color="#35304b"/><stop offset="1" stop-color="#192c3e"/></linearGradient></defs><g opacity="${fade}"><rect width="640" height="360" rx="14" fill="url(#moon-intro-bg)"/><circle cx="543" cy="66" r="36" fill="#f4e1a0" opacity=".8"/><circle cx="556" cy="57" r="15" fill="#f1cc78" opacity=".36"/><g fill="#e6d2a4" opacity=".55"><circle cx="61" cy="41" r="2"/><circle cx="145" cy="81" r="1.8"/><circle cx="440" cy="26" r="2.2"/><circle cx="598" cy="122" r="1.7"/></g><path d="M0 263Q160 223 320 263T640 263V360H0Z" fill="#34374a"/><path d="M15 298H625" stroke="#f4e1a0" stroke-opacity=".27" stroke-width="2" stroke-dasharray="13 10"/><text x="320" y="51" fill="#f5dea1" text-anchor="middle" font-size="12" font-weight="900" letter-spacing="3">LUNA · MINIJUEGO</text><text x="320" y="91" font-family="var(--d)" font-size="32" fill="#fff6da" text-anchor="middle" font-weight="900">${ht(modes[r.mode].title)}</text>`;
  if(counting){const pulse=1+(!reduced?.10*Math.max(0,1-((3000+t)%1000)/300):0);out+=`<g transform="translate(320 161) scale(${pulse})"><circle r="35" fill="#e6b544" stroke="#201d29" stroke-width="3"/><circle r="29" fill="none" stroke="#fff0bd" stroke-opacity=".45" stroke-width="1.5"/><text y="12" font-family="var(--d)" font-size="35" fill="#211c27" text-anchor="middle" font-weight="900">${count}</text></g>`;}
  else out+='<text x="320" y="159" fill="#f7dca6" font-size="20" font-weight="900" text-anchor="middle">¡A LA ARENA!</text>';
  out+='</g>';
  (r.duel||r.players.map((_,i)=>i)).forEach((i,j)=>{
   const n=r.duel?.length||r.players.length,x=n===1?320:48+j*(544/Math.max(1,n-1)),from=arena?._entries?.[i]||[320,180,100],y0=293,delay=120+j*45,age=elapsed-delay,p=reduced?1:clamp((age-100)/1020,0,1),ease=p*p*(3-2*p),rise=Math.sin(Math.PI*p)*96,
    xx=from[0]+(x-from[0])*ease,ground=from[1]+(y0-from[1])*ease,y=ground-rise,
    size=(from[2]||100)*(1-ease)+(n>5?70:86)*ease,windup=reduced?0:Math.sin(Math.PI*clamp(age/100,0,1))*.12,land=reduced?0:Math.sin(Math.PI*clamp((age-1120)/200,0,1))*.17,
    tilt=reduced?0:Math.sin(2*Math.PI*p)*clamp((x-from[0])/60,-12,12),dust=clamp((age-1120)/280,0,1),landed=age>=1120;
   out+=`<ellipse cx="${fmt(xx)}" cy="${fmt(ground+2)}" rx="${fmt(20-8*Math.sin(Math.PI*p))}" ry="5" fill="#151826" opacity="${.55-.30*Math.sin(Math.PI*p)}"/><g transform="translate(${fmt(xx)} ${fmt(y)}) rotate(${fmt(tilt)}) scale(${(1+windup+land).toFixed(3)} ${(1-windup-land).toFixed(3)})">${H.avatar(i,0,0,size)}</g>`;
   if(landed&&dust<1&&!reduced)out+=`<ellipse cx="${x}" cy="297" rx="${20+dust*18}" ry="${5+dust*4}" stroke="#f5d998" stroke-width="2" fill="none" opacity="${1-dust}"/><g fill="#eacb91" opacity="${1-dust}"><circle cx="${x-16-dust*18}" cy="${293-dust*11}" r="2.5"/><circle cx="${x+16+dust*18}" cy="${293-dust*9}" r="2.5"/></g>`;
   if(landed||reduced)out+=`<text x="${x}" y="321" fill="#f7ece2" font-size="${n>6?10:12}" text-anchor="middle" font-weight="800">${ht(String(r.players[i].name).slice(0,n>6?8:11))}</text>`;
  });return out;
 }
 function resultArt(r){
  const H=HFor(r,-1),ordered=(r.scores||[]).map((score,i)=>({i,score})).filter(p=>!r.duel||r.duel.includes(p.i)).sort((a,b)=>b.score-a.score||a.i-b.i);
  let out='<rect width="640" height="360" rx="14" fill="#211d30"/><path d="M0 250H640V360H0Z" fill="#303348"/><text x="320" y="44" fill="#F7CB45" font-size="21" text-anchor="middle" font-weight="900" letter-spacing="2">RESULTADOS</text>';
  if(r.teamResult){const labels=['Equipo turquesa','Equipo naranja'];r.teamResult.points.forEach((v,i)=>{
   const x=i?478:162,won=r.teamResult.winner===i;
   out+=`<rect x="${x-121}" y="78" width="242" height="232" rx="18" fill="${TEAMCOL[i]}" fill-opacity=".14" stroke="${TEAMCOL[i]}" stroke-width="${won?4:2}"/><text x="${x}" y="110" font-size="21" fill="${TEAMCOL[i]}" font-weight="900" text-anchor="middle">${labels[i]}</text><text x="${x}" y="148" font-size="30" fill="#fff4d8" font-weight="900" text-anchor="middle">${fmt(v)}</text>`;
   const team=r.players.filter((p,j)=>r.teams[j]===i);team.forEach((p,j)=>out+=H.avatar(p.index,x+(j-(team.length-1)/2)*51,245,76));out+=`<text x="${x}" y="288" text-anchor="middle" fill="#fff4d8" font-size="15" font-weight="900">${won?'¡GANADORES!':r.teamResult.winner===null?'EMPATE':r.warmup?'¡Bien jugado!':'Derrota · +2 cada uno'}</text>`;
  });return out;}
  const n=ordered.length,gap=620/Math.max(1,n);
  ordered.forEach(({i,score},j)=>{const x=(j+.5)*gap+10,win=r.winners.includes(i),height=n>5?79:104,y=208+(win?-8:16);out+=`<rect x="${x-gap*.40}" y="${y+10}" width="${gap*.8}" height="${300-y}" rx="8" fill="${win?'#b88a37':'#454257'}" stroke="#181626" stroke-width="2"/><text x="${x}" y="${y+39}" font-size="21" fill="#fff2cc" font-weight="900" text-anchor="middle">${score}</text>${H.avatar(i,x,y,height)}<text x="${x}" y="320" fill="#fff7e5" font-size="12" font-weight="800" text-anchor="middle">${H.name(i)}</text><text x="${x}" y="${y-height-10}" font-size="17" fill="${win?'#F7CB45':'#a6a0b0'}" font-weight="900" text-anchor="middle">${j+1}º</text>`;});
  const note=r.resultText||r.result;return out+(note?`<text x="320" y="346" font-size="14" font-weight="900" fill="#f4e1a0" text-anchor="middle">${ht(note)}</text>`:'');
 }
 function predictedView(r,t){
  const mode=modes[r.mode];let v=r.v;if(!guest||r.phase!=='play'||!v)return v;
  const i=playerIx();if(i<0)return v;
  if(mode.localInit&&mode.localView){
   if(!localSim||localSim.id!==r.id)localSim={id:r.id,value:mode.localInit(v,ctxFor(r),i)};
   v=mode.localView(localSim.value,v,t);
  }else if(mode.predict&&(queue.length||mode.predictAlways))v=mode.predict(v,i,queue,t);
  return v;
 }
 function smoothRemoteMotion(r,v,t){
  if(!guest||r.mode!=='micro'||!v?.p)return v;const self=playerIx();
  if(!remoteMotion||remoteMotion.id!==r.id)remoteMotion={id:r.id,t,p:v.p.map(p=>({...p}))};
  const dt=Math.max(0,t-remoteMotion.t),alpha=1-Math.exp(-Math.min(dt,100)/75);
  remoteMotion.t=t;const out={...v,p:v.p.map((p,i)=>{if(i===self)return p;const m=remoteMotion.p[i]||p;const x=m.x+(p.x-m.x)*alpha,y=m.y+(p.y-m.y)*alpha,walk=m.walk+(p.walk-m.walk)*alpha;return {...p,x,y,walk};})};
  remoteMotion.p=out.p;return out;
 }
 function renderArena(r,t){
  if(!r||!validRoot(r))return;const a=ensureArena(r);if(!a)return;const art=a.querySelector('.moon-art');if(!art)return;
  let html;const timer=a.querySelector('.moon-arena-timer'),playing=r.phase==='play'&&t>=0;
  if(timer){timer.setAttribute('display',playing?'':'none');if(playing){const left=Math.max(0,Math.ceil((r.duration-t)/1000)),txt=timer.querySelector('text'),bar=timer.querySelector('.moon-timer-bar');if(txt.textContent!==left+'s')txt.textContent=left+'s';bar.setAttribute('width',(44*clamp(1-t/r.duration,0,1)).toFixed(1));}}
  try{
   if(['rewards','done','result','cancelled'].includes(r.phase))html=r.phase==='cancelled'?'<rect width="640" height="360" rx="12" fill="#221d2c"/><text x="320" y="188" font-weight="900" font-size="26" fill="#f0e8d6" text-anchor="middle">Minijuego omitido</text>':resultArt(r);
   else if(r.phase==='intro'||t<0)html=introArt(r,t);
   else {const mode=modes[r.mode];let v=smoothRemoteMotion(r,predictedView(r,t),t);
    const H=HFor(r,-1,t);
    soundCue(r,v,t,H);if(mode.paint){mode.paint(art,v,t,H);arenaLast='';}
    else html=mode.render(v,t,H);
   }
  }catch(e){console.error('[Luna dibujo]',e);return;}
  if(typeof html==='string'&&arenaLast!==html){const fresh=document.createElementNS('http://www.w3.org/2000/svg','g');fresh.innerHTML=html;mpPatchChildren(art,fresh,false);arenaLast=html;}
  const clock=root()?.querySelector('.moon-clock');if(clock){const left=Math.max(0,Math.ceil((r.duration-Math.max(t,0))/1000));if(clock.textContent!==left+'s')clock.textContent=left+'s';clock.style.setProperty('--time',Math.max(0,1-Math.max(t,0)/r.duration));}
 }
 function sceneHTML(r){
  const mode=modes[r.mode],p=r.phase,team=mode.team,recap=p==='rewards'||p==='done'||p==='result';
  const prize=r.warmup?'Bienvenida · sin penalizaciones.':team?'El equipo que pierde recibe 2 sorbos por persona.':`Top ${mode.onlyWinner?1:topCount(r.players.length)} · cada ganador reparte 1 sorbo.`;
  const desc=r.warmup&&recap?'¡Bienvenida completada! Ahora comienza el tablero.':p==='intro'?mode.hint:p==='play'?mode.hint:p==='cancelled'?'Minijuego omitido.':team?r.teamResult?.winner===null?'Empate · nadie recibe sorbos.':'Victoria del '+(r.teamResult.winner===0?'equipo turquesa.':'equipo naranja.'):r.winners.length?(p==='done'?`Reparto finalizado · ${Object.keys(r.gifts||{}).length} ${Object.keys(r.gifts||{}).length===1?'sorbo asignado':'sorbos asignados'}.`:'Los ganadores eligen a quién dar su sorbo.'):'Sin puntos esta ronda.';
  return frame('after',`<section class="moon-panel" data-moon-round="${ht(r.id)}" data-moon-phase="${p}"><div class="moon-heading"><small>🌙 LUNA · ${team?'EQUIPOS':'INDIVIDUAL'}</small><h3>${ht(mode.title)}</h3>${p==='play'?'<span class="moon-clock" data-private aria-hidden="true">'+Math.ceil(r.duration/1000)+'s</span>':''}</div><p class="moon-desc">${ht(desc)}</p>${recap&&(r.resultText||r.result)?`<p class="moon-note">${ht(r.resultText||r.result)}</p>`:""}${recap||p==='cancelled'?'':`<small class="moon-prize">${ht(prize)}</small>`}<div data-moon-slot></div></section>`)+((p==='done'||p==='cancelled')?nb:'');
 }
 const localPlayers=r=>r.players.filter(p=>!p.id&&(!r.duel||r.duel.includes(p.index))).map(p=>p.index);
 function controlHTML(r,i){
  const t=guest?guestTime(performance.now()):Math.max(0,performance.now()-r.start),H=HFor(r,i,t),v=predictedView(r,t);
  if(r.phase==='intro')return '<div class="moon-wait">Prepárate…</div>';
  if(r.phase==='play'){
   if(r.duel&&!r.duel.includes(i))return '<div class="moon-wait">Estás viendo el duelo.</div>';
   if(t>=r.duration)return '<div class="moon-wait">Confirmando resultados…</div>';
   if(modes[r.mode].privateCode&&r.v?.drawer===i&&H.secret===null)return '<div class="moon-wait">Preparando tu palabra privada…</div>';
   return `<div class="moon-buttons">${modes[r.mode].controls(v,i,H)||'<span class="moon-wait">Mira la arena…</span>'}</div>`;
  }
  if(r.phase==='rewards'){
   if(!r.winners.includes(i))return '<p class="moon-wait">Esperando a los ganadores…</p>';
   if(Object.hasOwn(r.gifts,i))return '<p class="moon-wait">✓ Sorbo asignado</p>';
   return `<p><b>Ganaste 1 sorbo para repartir</b></p><div class="moon-targets">${r.players.filter(p=>p.index!==i).map(p=>`<button class="moon-target" type="button" data-moon-ui="gift"${codeAttr(p.index)}${pendingGift&&guest?' disabled':''} aria-label="${ht(p.name)}"><span>${avx(G.players[p.index],66)}</span><small>${ht(p.name)}</small></button>`).join('')}</div>`;
  }
  return '';
 }
 function paintControls(r,which){
  if(!validRoot(r)||phaseSlot()!==r.phase)return;
  const s=slot();if(!s)return;
  if(r.phase==='play'&&!root().querySelector('.moon-clock'))root().querySelector('.moon-heading')?.insertAdjacentHTML('beforeend','<span class="moon-clock" data-private aria-hidden="true"></span>');
  if(r.phase==='done'||r.phase==='cancelled'){if(s.childNodes.length)s.innerHTML='';return;}
  let i,content='';
  if(guest){i=playerIx();if(i<0)return;content=controlHTML(r,i);}
  else{
   let local=localPlayers(r);if(r.phase==='rewards')local=local.filter(j=>r.winners.includes(j)&&!Object.hasOwn(r.gifts,j));
   if(!local.includes(localIndex))localIndex=local[0]??-1;
   i=localIndex;
   if(local.length>1)content+=`<div class="moon-local-picker">${local.map(j=>gameBtn(ht(r.players[j].name),'local',j,j===i)).join('')}</div>`;
   if(i>=0)content+=`<small class="moon-mando-name">Mando · ${ht(r.players[i].name)}</small>`+controlHTML(r,i);
   else content+=r.phase==='rewards'?'<p class="moon-wait">Esperando las elecciones de los ganadores.</p>':'<p class="moon-wait">Los celulares controlan a sus personajes.</p>';
   if(r.phase==='rewards')content+=gameBtn('Continuar sin los pendientes','skip-rewards');
   else content+='<button type="button" class="moon-skip" data-moon-ui="cancel">Saltar minijuego</button>';
  }
  // No perder foco, escritura ni trazos cuando llegan nuevos fotogramas.
  const stable=[r.id,r.phase,i,content].join('|'),existing=s.querySelector('.moon-local');
  if(stable!==lastControl||!existing){
   const oldInput=s.querySelector('[data-moon-guess]');if(oldInput)draft=oldInput.value;
   const template=document.createElement('template');template.innerHTML=`<div class="moon-local" data-private data-moon-player="${i}">${content}</div>`;mpPatchChildren(s,template.content,false);window.WachakaSession?.dom(s);lastControl=stable;
   const inp=s.querySelector('[data-moon-guess]');if(inp&&inp!==oldInput&&draft)inp.value=draft;
  }
  if(r.mode==='dibujo'){q('#game')?.classList.toggle('moon-drawing-self',i>=0&&r.v?.drawer===i&&r.phase==='play');}else q('#game')?.classList.remove('moon-drawing-self');
  if(r.mode==='dibujo')paintDrawing(predictedView(r,guest?guestTime(performance.now()):Math.max(0,performance.now()-r.start)),s);
 }
 function paintDrawing(v,s){
  const canvas=s?.querySelector('canvas[data-moon-draw]');if(!canvas||!v)return;
  const points=v.strokes||[];if(!Array.isArray(points))return;
  const c=canvas.getContext('2d');if(!c)return;
  // Los trazos locales en curso no se borran hasta recibir su instantánea.
  if(pointer?.canvas===canvas||performance.now()-lastLocalStroke<420)return;
  c.clearRect(0,0,canvas.width,canvas.height);c.lineCap='round';c.lineJoin='round';let prev=null;
  for(const p of points){if(!Array.isArray(p)||p.length<2)continue;const x=p[0]/1000*canvas.width,y=p[1]/1000*canvas.height;
   if(p[2]||!prev){if(prev)c.stroke();const b=modes.dibujo.brush(p[3]);c.strokeStyle=b.color;c.lineWidth=b.width;c.beginPath();c.moveTo(x,y);c.lineTo(x+.2,y+.2);}else c.lineTo(x,y);prev=p;
  }
  if(prev)c.stroke();
 }
 function sendState(r,t,full=false){
  const f=statusFrame(r,t);r.v=f.v;
  if(full){show(sceneHTML(r));lastControl='';}
  mpEmit('moon-state',f);void Promise.resolve(host?.frame?.(f)).catch(()=>{});
  renderArena({...r,v:f.v},t);paintControls({...r,v:f.v},false);
 }
 function stopHostTimer(){clearInterval(hostTimer);hostTimer=null;}
 function cancelRound(){
  if(!round)return;stopHostTimer();round.phase='cancelled';G.busy=0;sendState(round,round.duration,true);
 }
 function finishRewards(){
  const r=round;if(!r)return;r.phase='done';G.busy=0;sendState(r,r.duration,true);
 }
 function give(i,target){
  const r=round;if(!r||r.phase!=='rewards'||!r.winners.includes(i)||Object.hasOwn(r.gifts,i)||!Number.isInteger(target)||target<0||target>=r.players.length||i===target)return false;
  r.gifts[i]=target;drink(G.players[target],1,{from:i,why:'Luna: '+modes[r.mode].title,noSplit:true});
  if(r.winners.every(j=>Object.hasOwn(r.gifts,j)))finishRewards();else sendState(r,r.duration,false);
  return true;
 }
 function finish(){
  const r=round;if(!r||r.phase!=='play')return;stopHostTimer();
  r.scores=modes[r.mode].scores(r.state,ctxFor(r)).map(cleanScore);
  if(modes[r.mode].result)r.resultText=String(modes[r.mode].result(r.state,ctxFor(r))||'').slice(0,100);
  if(modes[r.mode].team){r.teamResult=teamResult(r.scores,r.teams);r.winners=[];
   if(r.teamResult.loser!==null&&!r.warmup)G.players.forEach((p,i)=>{if(r.teams[i]===r.teamResult.loser)drink(p,2,{why:'Luna: '+modes[r.mode].title,noSplit:true})});r.phase='done';G.busy=0;
  }else{const rank=ranking(r.scores,modes[r.mode].onlyWinner?1:topCount(r.scores.length));r.winners=rank.winners;if(r.duel&&r.winners.length>1)r.winners=[];r.phase=r.winners.length&&!r.warmup?'rewards':'done';if(r.phase==='done')G.busy=0;}
  const champions=r.teamResult?.winner!=null?r.players.filter((_,i)=>r.teams[i]===r.teamResult.winner).map(p=>p.index):r.winners;if(!r.warmup)window.WachakaSession?.moon?.(G,champions||[]);
  sfx('ok');sendState(r,r.duration,true);if(r.winners.length||r.teamResult&&r.teamResult.winner!==null)confetti();
 }
 function hostTick(){
  const r=round;if(!r||!validRoot(r)||!['intro','play'].includes(r.phase)){stopHostTimer();return;}
  const now=performance.now(),t=clamp(now-r.start,-4200,r.duration),mode=modes[r.mode];
  if(r.phase==='intro'&&t>=0){r.phase='play';r.last=0;sendState(r,0,true);sfx('ok');}
  if(r.phase==='play'){
   const end=Math.max(0,t);while(r.last<end){const step=Math.min(100,end-r.last);r.last+=step;mode.tick(r.state,r.last,step,ctxFor(r));}
   if(t>=r.duration){if(!r.settleAt)r.settleAt=now;if(now-r.settleAt>=1800||!host){finish();return;}}
  }
  r.v=mode.snapshot(r.state,Math.max(0,t),ctxFor(r));
  renderArena(r,t);paintControls(r,false);
  if(now-r.lastFrame>=(r.phase==='intro'?140:r.players.length>5?125:90)){r.lastFrame=now;const f=statusFrame(r,t);void Promise.resolve(host?.frame?.(f)).catch(()=>{});
   if(now-r.lastCheckpoint>=2200){r.lastCheckpoint=now;mpEmit('moon-state',f);}
  }
 }
 function canPlay(key){return !!G&&G.players.length>=2&&(!G.players.some(p=>p._mpId)||!!host)&&(!key||modes[key]&&G.players.length>=(modes[key].min||2));}
 function start(preferred,opts={}){
  const duel=opts.duel||null;const available=Object.keys(modes).filter(k=>canPlay(k)&&(!modes[k].duelOnly||duel));if(!available.length)return false;
  if(preferred&&available.includes(preferred)){bag=bag.filter(k=>k!==preferred);}else{
   bag=bag.filter(k=>available.includes(k));if(!bag.length)bag=shuf([...available]);preferred=bag.pop();
  }
  const players=members(),mode=modes[preferred],teams=players.map((_,i)=>i%2),id=crypto.randomUUID(),duration=clamp(mode.duration||22000,15000,30000);
  clearHostRound();localIndex=-1;pendingGift=false;draft='';lastControl='';
  round={id,mode:preferred,players,teams,duration,duel,warmup:!!opts.warmup,phase:'intro',state:null,seq:0,start:performance.now()+4200,last:0,lastFrame:0,lastCheckpoint:performance.now(),lastBatch:players.map(()=>0),lastInputAt:players.map(()=>0),limits:players.map(()=>({budget:18,time:performance.now()})),gifts:Object.create(null),winners:[]};
  round.state=mode.init(ctxFor(round));G.busy=1;
  // The external roster is not the moving piece. Restore any avatar that
  // was previously in the turn banner before the real board tokens jump.
  G.away=-1;G.back=-1;G.jmp=0;renderSide();
  const r=round;
  if(mode.privateCode)for(const p of players){const value=roleValue(r,p.index);if(p.id&&Number.isInteger(value)&&value>=0&&value<=80)packCode(value).forEach((digit,j)=>{
   const attempt=()=>{if(round!==r||!host||!['intro','play'].includes(r.phase))return;void host.store(r.id+':moon:'+j,p.id,digit).catch(()=>setTimeout(attempt,500))};attempt();
  });}
  sfx('card');sendState(r,-4200,true);hostTimer=setInterval(hostTick,33);return true;
 }
 function clearHostRound(){stopHostTimer();round=null;removeArena();}
 function inputHost(i,a){
  const r=round;if(!r||r.phase!=='play'||!validRoot(r)||i<0||i>=r.players.length||!validateInput(a))return false;
  if(r.duel&&!r.duel.includes(i))return false;
  const now=performance.now(),received=now-r.start;
  if(received<0||received>r.duration+1800)return false;
  // The signed action carries its local round time. Bounded compensation
  // keeps a press made on green/at the right moment valid despite transport delay.
  if(received>=r.duration&&a.at===undefined)return false;
  const stamped=Number.isSafeInteger(a.at)?a.at:received;
  if(stamped>=r.duration||stamped>received+300||stamped<received-3000)return false;
  const t=clamp(Math.max(r.lastInputAt[i],stamped),0,r.duration-1);r.lastInputAt[i]=t;
  const budget=r.limits[i];budget.budget=Math.min(18,budget.budget+Math.max(0,now-budget.time)*.023);budget.time=now;if(budget.budget<1)return false;budget.budget--;
  return modes[r.mode].input(r.state,i,a,t,ctxFor(r))!==false;
 }
 function dispatch(row){
  const a=row?.action||{};if(!['moon-input','moon-gift'].includes(a.type))return false;
  const r=round;if(!r||!validRoot(r)||!host||row.stage!==phaseKey(r))return true;
  const p=r.players.find(p=>p.id&&p.id===row.player_id);if(!p)return true;
  if(a.type==='moon-gift'){give(p.index,a.target);return true;}
  if(r.phase!=='play')return true;
  const win=inputWindow(r.lastBatch[p.index],a);if(!win)return true;
  for(const item of win.actions)inputHost(p.index,item);
  r.lastBatch[p.index]=win.serial;return true;
 }
 function clearGuest(){
  cancelAnimationFrame(guestRAF);guestRAF=null;clearTimeout(flushTimer);flushTimer=null;clearTimeout(readTimer);readTimer=null;readPending=false;clearTimeout(giftTimeout);giftTimeout=null;
  remote=null;lastFrame=null;secret=null;queue=[];serial=0;ackSerial=0;visualT=-4200;clockOrigin=null;localSim=null;remoteMotion=null;lastControlPaint=0;steerVector=[0,0];lastRPC=lastSend=-Infinity;lastAckAt=0;fastBusy=false;stopHold(false);pendingGift=false;draft='';lastControl='';pointer=null;removeArena();
 }
 function loadSecret(r){
  if(!guest||!modes[r.mode].privateCode||r.v?.drawer!==playerIx()||secret!==null||readPending||readTimer!==null||!['intro','play'].includes(r.phase))return;
  readPending=true;const id=r.id;Promise.all([0,1].map(j=>guest.read(id+':moon:'+j))).then(a=>{
   if(remote?.id!==id)return;const code=unpackCode(a);if(code!==null){secret=code;lastControl='';paintControls(remote,true);}
  }).catch(()=>{}).finally(()=>{readPending=false;if(remote?.id===id&&secret===null&&['intro','play'].includes(remote.phase))readTimer=setTimeout(()=>{readTimer=null;loadSecret(remote)},400)});
 }
 function syncClock(f,now){if(!Number.isFinite(f?.t))return;const candidate=now-f.t;if(clockOrigin===null)clockOrigin=candidate;else if(f.phase==='intro')clockOrigin=Math.min(clockOrigin,candidate);}
 function guestTime(now){const t=clockOrigin===null?(remote?.phase==='intro'?-4200:0):clamp(now-clockOrigin,-4200,remote?.duration||30000);return visualT=Math.max(visualT,t);}
 function acknowledge(f){const a=f.ack?.[playerIx()];if(Number.isSafeInteger(a)&&a>ackSerial&&a<=serial){ackSerial=a;lastAckAt=performance.now();queue=queue.filter(x=>x.seq>a);}}
 function guestLoop(now){
  guestRAF=null;const r=remote;if(!r||!validRoot(r))return;
  if(now-lastPaint>=(r.mode==='micro'||r.phase==='intro'?15:32)){lastPaint=now;const t=guestTime(now);renderArena(r,t);if(t>=r.duration&&r.phase==='play')stopHold(false);}
  if(now-lastControlPaint>=33){lastControlPaint=now;paintControls(r,true);}
  if(['intro','play'].includes(r.phase))guestRAF=requestAnimationFrame(guestLoop);
 }
 function applyFrame(f){
  if(!guest||!f||!remote||remote.id!==f.id||f.mode!==remote.mode||f.phase!==remote.phase||!Number.isSafeInteger(f.seq)||lastFrame&&f.seq<=lastFrame.seq)return;
  lastFrame=f;frameAt=performance.now();syncClock(f,frameAt);remote={...remote,...f};acknowledge(f);loadSecret(remote);if(!guestRAF&&['intro','play'].includes(remote.phase))guestRAF=requestAnimationFrame(guestLoop);
 }
 function receiveFrame(f){if(!f||typeof f.id!=='string'||!modes[f.mode]||!Number.isSafeInteger(f.seq)||typeof f.t!=='number')return;
  if(remote?.id===f.id&&remote.phase===f.phase)applyFrame(f);else{const prev=early.get(f.id);if(!prev||prev.seq<f.seq)early.set(f.id,f);if(early.size>5)early.delete(early.keys().next().value);}
 }
 function renderGuest(f){
  if(!guest||!f||!modes[f.mode]||!Array.isArray(f.players)||!f.players.some(p=>p.id===guest.id))return;
  if(remote?.id!==f.id)clearGuest();
  const changed=remote?.phase!==f.phase;if(!changed&&lastFrame&&f.seq<=lastFrame.seq)return;
  if(changed){if(f.phase==='intro')visualT=-4200;else visualT=Math.max(0,visualT);clearTimeout(flushTimer);flushTimer=null;queue=[];stopHold(false);pendingGift=false;lastControl='';draft='';lastFrame=null;if(!['intro','play'].includes(f.phase)){secret=null;clearTimeout(readTimer);readTimer=null;}}
  remote={...remote,...f};acknowledge(f);if(!lastFrame||f.seq>=lastFrame.seq){lastFrame=f;frameAt=performance.now();syncClock(f,frameAt);}
  const cached=early.get(f.id);if(cached&&cached.phase===f.phase&&cached.seq>f.seq){applyFrame(cached);early.delete(f.id);}
  if(!['intro','play'].includes(f.phase)){cancelAnimationFrame(guestRAF);guestRAF=null;renderArena(remote,f.duration);}else if(!guestRAF)guestRAF=requestAnimationFrame(guestLoop);
  if(f.gifts&&Object.hasOwn(f.gifts,playerIx()))pendingGift=false;
  paintControls(remote,true);loadSecret(remote);
 }
 const interval=r=>r?.players.length>5?120:80;
 function scheduleFlush(wait){if(flushTimer===null)flushTimer=setTimeout(flush,Math.max(0,wait));}
 async function flush(){
  flushTimer=null;const r=remote;if(!guest||!r||r.phase!=='play'||!queue.length)return;
  const now=performance.now(),id=r.id,batch=queue.slice(0,18),actions=batch.map(({seq,t,queued,...a})=>({...a,at:Math.max(0,Math.min(30000,Math.round(t)))}));
  const payload={type:'moon-input',first:batch[0].seq,serial:batch.at(-1).seq,actions};
  const privateGuess=actions.some(a=>a.k==='guess');if(privateGuess)payload.text='privado';
  lastSend=now;
  // Realtime controls are ephemeral. Retransmit a cumulative window until
  // the signed host snapshot confirms receipt. Only use database fallback
  // if there is no fast transport or the host hasn't acknowledged in time.
  let fast=false;
  if(!privateGuess&&guest.sendFast&&!fastBusy){fastBusy=true;try{fast=await guest.sendFast(phaseKey(r),payload)}catch{}finally{fastBusy=false;}}
  if(remote?.id!==id||remote.phase!=='play')return;
  const stale=performance.now()-Math.max(lastAckAt,batch[0].queued)>380;
  if((privateGuess||!fast||stale)&&performance.now()-lastRPC>=380){
   lastRPC=performance.now();void guest.send(phaseKey(r),payload).catch(e=>console.debug('[Luna mando]',e));
  }
  if(queue.length)scheduleFlush(Math.max(20,interval(r)-(performance.now()-lastSend)));
 }
 function queueAction(a,i){
  const active=guest?remote:round;if(!active||active.phase!=='play')return;
  const t=guest?guestTime(performance.now()):clamp(performance.now()-active.start,0,active.duration);
  if(t<0||t>=active.duration)return;
  if(['color','find','reflex'].includes(a.k)){const view=predictedView(active,t),mode=modes[active.mode],idx=mode.actionRound?mode.actionRound(view,i,t):view?.r;if(Number.isInteger(idx))a={...a,r:idx};}
  if(!validateInput(a))return;
  if(!guest){inputHost(i,a);return;}
  const r=remote;if(queue.length>=180)return;
  const now=performance.now();if(!queue.length)lastAckAt=now;
  if(modes[r.mode].localInput){predictedView(r,t);if(!localSim||!modes[r.mode].localInput(localSim.value,a,t))return;}
  queue.push({...a,seq:++serial,t,queued:now});
  const wait=Math.max(0,interval(r)-(now-lastSend));
  if(flushTimer===null){if(wait===0)void flush();else scheduleFlush(wait);}
  if(modes[r.mode].predict||modes[r.mode].localView){renderArena(r,t);paintControls(r,true);}
 }
 function parseV(b){try{return b.hasAttribute('data-moon-v')?JSON.parse(b.dataset.moonV):undefined}catch{return undefined}}
 function handleClick(e){
  const input=e.target.closest?.('[data-moon-guess],canvas[data-moon-draw]');if(input&&input.closest('#bx [data-moon-slot]')){if(guest)e.stopImmediatePropagation();return true;}
  const b=e.target.closest?.('#bx [data-moon-input],#bx [data-moon-ui]');if(!b)return false;
  e.preventDefault();if(guest)e.stopImmediatePropagation();
  const r=guest?remote:round;if(!r||!validRoot(r)||b.disabled)return true;
  const i=guest?playerIx():localIndex,a=b.dataset.moonInput,ui=b.dataset.moonUi,v=parseV(b);
  if(a&&i>=0){if(dirs[a]&&e.detail===0){direction(a);return true;}if(['left','right','up','down','tap','go','drop','color','find','reflex'].includes(a)&&e.detail>0)return true;if(navigator.vibrate&&a!=='guess')try{navigator.vibrate(9)}catch{}const guess=a==='guess'?slot()?.querySelector('[data-moon-guess]'):null;const value=guess?guess.value.trim().slice(0,50):v;if(a!=='guess'||value){if(guess){guess.value='';draft='';const hint=slot()?.querySelector('[data-moon-guess-status]');if(hint)hint.textContent='Enviando…';}queueAction({k:a,v:value},i);}}
  else if(ui==='local'&&!guest){localIndex=Number(v);lastControl='';paintControls(r,false);}
  else if(ui==='cancel'&&!guest)cancelRound();
  else if(ui==='skip-rewards'&&!guest&&r.phase==='rewards')finishRewards();
  else if(ui==='gift'){
   if(guest&&!pendingGift&&r.phase==='rewards'&&r.winners.includes(i)){pendingGift=true;lastControl='';paintControls(r,true);clearTimeout(giftTimeout);giftTimeout=setTimeout(()=>{pendingGift=false;lastControl='';if(remote)paintControls(remote,true)},3000);void guest.send(phaseKey(r),{type:'moon-gift',target:Number(v)}).catch(()=>{pendingGift=false;lastControl='';if(remote)paintControls(remote,true)});}
   else if(!guest)give(i,Number(v));
  }
  return true;
 }
 function hostSceneChanged(){if(round&&!validRoot(round)){clearHostRound();G.busy=0;}}
 function afterPublicHTML(){if(!guest)return;if(!root()){clearGuest();return;}if(remote&&validRoot(remote)){lastControl='';paintControls(remote,true);}}
 document.addEventListener('click',e=>{if(!guest)handleClick(e)});
 function steeringActive(){const r=guest?remote:round;return !!r&&r.mode==='micro'&&r.phase==='play'&&(guest?playerIx():localIndex)>=0;}
 const dirs={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]};
 function updateSteer(){
  const all=[...directionPointers.values(),...directionKeys],x=clamp(all.reduce((v,k)=>v+(dirs[k]?.[0]||0),0),-1,1),y=clamp(all.reduce((v,k)=>v+(dirs[k]?.[1]||0),0),-1,1);
  if(x===steerVector[0]&&y===steerVector[1])return;
  steerVector=[x,y];if(steeringActive())queueAction({k:'steer',v:steerVector.slice()},guest?playerIx():localIndex);
 }
 function stopHold(send=true){directionPointers.clear();directionKeys.clear();clearTimeout(pulseTimer);pulseTimer=null;if(send)updateSteer();else steerVector=[0,0];document.querySelectorAll?.('.moon-pressed').forEach(b=>b.classList.remove('moon-pressed'));}
 function direction(k){if(!steeringActive()||!dirs[k])return false;directionKeys.add(k);updateSteer();clearTimeout(pulseTimer);pulseTimer=setTimeout(()=>{directionKeys.delete(k);updateSteer();},150);return true;}
 document.addEventListener('pointerdown',e=>{const b=e.target.closest?.('#bx [data-moon-input]');if(!b||b.disabled||e.button!==0)return;const k=b.dataset.moonInput,r=guest?remote:round,i=guest?playerIx():localIndex;
  if(!r||r.phase!=='play'||i<0)return;
  if(dirs[k]){if(!steeringActive())return;e.preventDefault();directionPointers.set(e.pointerId,k);try{b.setPointerCapture(e.pointerId)}catch{};b.classList.add('moon-pressed');updateSteer();}
  else if(['tap','go','drop','color','find','reflex'].includes(k)){e.preventDefault();queueAction({k,v:parseV(b)},i);b.classList.add('moon-pressed');setTimeout(()=>b.classList.remove('moon-pressed'),105);}
  else return;
  if(navigator.vibrate)try{navigator.vibrate(7)}catch{};
 },{passive:false});
 document.addEventListener('pointermove',e=>{if(!directionPointers.has(e.pointerId))return;const b=document.elementFromPoint?.(e.clientX,e.clientY)?.closest?.('.moon-dpad [data-moon-input]'),k=b?.dataset.moonInput||null;if(directionPointers.get(e.pointerId)!==k){directionPointers.set(e.pointerId,k);updateSteer();document.querySelectorAll('.moon-dpad [data-moon-input]').forEach(btn=>btn.classList.toggle('moon-pressed',[...directionPointers.values()].includes(btn.dataset.moonInput)));}e.preventDefault();},{passive:false});
 function endHold(e){if(directionPointers.delete(e.pointerId)){updateSteer();document.querySelectorAll('.moon-pressed').forEach(b=>{if(![...directionPointers.values()].includes(b.dataset.moonInput))b.classList.remove('moon-pressed');});}}
 document.addEventListener('pointerup',endHold);document.addEventListener('pointercancel',endHold);document.addEventListener('lostpointercapture',endHold);window.addEventListener('blur',()=>stopHold());
 const keyDir={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',a:'left',d:'right',w:'up',s:'down'};
 document.addEventListener('keydown',e=>{const k=keyDir[e.key];if(k&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&steeringActive()){e.preventDefault();directionKeys.add(k);updateSteer();return;}if(e.key==='Enter'&&e.target.matches?.('[data-moon-guess]')){e.preventDefault();const b=slot()?.querySelector('[data-moon-input="guess"]');b?.click()}});
 document.addEventListener('keyup',e=>{const k=keyDir[e.key];if(k&&directionKeys.delete(k)){e.preventDefault();updateSteer();}});
 const point=(canvas,e,begin)=>{const r=canvas.getBoundingClientRect();return [Math.round(clamp((e.clientX-r.left)/r.width*1000,0,1000)),Math.round(clamp((e.clientY-r.top)/r.height*1000,0,1000)),begin?1:0];};
 function stroke(e,begin,ending=false){
  const canvas=begin?e.target.closest?.('canvas[data-moon-draw]'):pointer?.canvas;if(!canvas||!canvas.closest('#bx [data-moon-slot]'))return;
  const r=guest?remote:round,i=guest?playerIx():localIndex;if(!r||r.phase!=='play'||i<0)return;
  if(begin){if(r.mode!=='dibujo'||r.v?.drawer!==i)return;const pane=canvas.closest('.moon-draw-controller'),ink=Number(pane?.querySelector('[data-moon-ink]')?.value??0),width=Number(pane?.querySelector('[data-moon-width]')?.value??1);pointer={canvas,id:e.pointerId,last:0,sent:null,drawn:null,brush:ink*3+width};try{canvas.setPointerCapture?.(e.pointerId)}catch{}}else if(pointer.id!==e.pointerId)return;
  e.preventDefault();const now=performance.now(),p=point(canvas,e,begin);p.push(pointer.brush);lastLocalStroke=now;
  const c=canvas.getContext('2d');if(c){const samples=!begin&&!ending&&e.getCoalescedEvents?.().length?e.getCoalescedEvents():[e];const b=modes.dibujo.brush(pointer.brush);c.strokeStyle=b.color;c.lineWidth=b.width;c.lineCap='round';c.lineJoin='round';
   for(const sample of samples){const q=point(canvas,sample,begin),x=q[0]/1000*canvas.width,y=q[1]/1000*canvas.height,prev=pointer.drawn;c.beginPath();if(begin||!prev){c.moveTo(x,y);c.lineTo(x+.2,y+.2);}else{c.moveTo(prev[0],prev[1]);c.lineTo(x,y);}c.stroke();pointer.drawn=[x,y];}
  }
  // Native pointer movement renders at device refresh; only sample the
  // network trajectory at a bounded rate, including the final endpoint.
  if(begin||((ending||now-pointer.last>=48)&&(!pointer.sent||Math.hypot(p[0]-pointer.sent[0],p[1]-pointer.sent[1])>=4))){pointer.last=now;pointer.sent=p;queueAction({k:'stroke',v:p},i);}
 }
 document.addEventListener('pointerdown',e=>stroke(e,true),{passive:false});
 document.addEventListener('pointermove',e=>{if(pointer)stroke(e,false)},{passive:false});
 window.addEventListener('resize',()=>requestAnimationFrame(()=>{const r=guest?remote:round;if(r&&validRoot(r)){const t=guest?guestTime(performance.now()):clamp(performance.now()-r.start,-4200,r.duration);renderArena(r,t);}}));
 document.addEventListener('pointerup',e=>{if(pointer?.id===e.pointerId){stroke(e,false,true);pointer=null;}},{passive:false});document.addEventListener('pointercancel',e=>{if(pointer?.id===e.pointerId)pointer=null;});
 window.WachakaMoon={modes,startDuel(a,b){if(!Number.isInteger(a)||!Number.isInteger(b)||a===b||!G?.players?.[a]||!G?.players?.[b])return false;return start('duelo',{duel:[a,b]});},isWarmup(){return !!round?.warmup;},ranking,teamResult,validateInput,inputWindow,canPlay,start,dispatch,renderGuest,receiveFrame,afterPublicHTML,hostSceneChanged,guestClick:handleClick,
  enableHost(c){host=c},enableGuest(c){guest=c},stop(){clearHostRound();clearGuest();host=null;guest=null;early.clear();}};
})();
