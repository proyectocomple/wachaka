(()=>{
 const M=window.WachakaMoonModes=window.WachakaMoonModes||{};
 const LIGHT=[['ROJO','#ef706d','●'],['AMARILLO','#f5cf59','▲'],['VERDE','#65cb98','■'],['AZUL','#75a8ed','◆']];
 const symbols=['★','◆','●','▲','■','✚'],tones=['#df666d','#5a91d7','#51ad81','#d2a342'];
 const total=(ctx,fallback)=>Number.isFinite(ctx.duration)&&ctx.duration>0?ctx.duration:fallback;
 const pick=(n,ctx)=>Math.min(n-1,Math.floor(ctx.random()*n));
 const seed=(n,rounds)=>Array.from({length:rounds},()=>Array.from({length:n},()=>({used:0,done:false,ok:false})));
 const num=(x,lo,hi)=>{if(typeof x==='string'&&/^\d+$/.test(x))x=Number(x);return Number.isInteger(x)&&x>=lo&&x<=hi?x:null;};
 const roundAt=(t,ms,n)=>Math.min(n-1,Math.max(0,Math.floor(t/ms)));
 const person=(H,i)=>H.esc(String(H.players[i]?.name||'Jugador').slice(0,H.n>5?7:10));
 const publicStatus=(p,feedback)=>({...p,done:p.done||feedback,timedOut:feedback&&!p.done});
 const scoreRow=(v,H,y=345)=>Array.from({length:H.n},(_,i)=>{
  const x=(i+.5)*640/H.n,p=v.status[i],col=H.colors[i]||'#f1d76b',badge=p.timedOut?'—':p.done?(p.ok?'✓':'✕'):'·';
  return `<circle cx="${x}" cy="${y-18}" r="10" fill="${p.timedOut?'#454a5b':p.done?(p.ok?'#43795c':'#9b5361'):'#343c50'}"/><text x="${x}" y="${y-14}" text-anchor="middle" font-size="13" font-weight="900" fill="#fff7e3">${badge}</text><text x="${x}" y="${y+3}" text-anchor="middle" font-size="12" font-weight="900" fill="${col}">${person(H,i)} · ${v.points[i]}</text>`;
 }).join('');
 const meter=(v,t,x,y,w)=>{const elapsed=Math.max(v.start,Math.min(v.end,Math.max(0,t-v.r*v.ms))),ratio=Math.max(0,Math.min(1,(v.end-elapsed)/Math.max(1,v.end-v.start)));return `<rect x="${x}" y="${y}" width="${w}" height="5" rx="2.5" fill="#404a62"/><rect x="${x}" y="${y}" width="${(w*ratio).toFixed(1)}" height="5" rx="2.5" fill="${v.phase==='feedback'?'#e7bc68':'#8cceb0'}"/>`;};
 const button=(H,label,k,value,disabled,html)=>H.btn(label,k,value,disabled).replace(/^<button\b/,`<button aria-label="${H.esc(label)}"`).replace(/>[^<>]*<\/button>$/,()=>`>${html}</button>`);
 const message=(text,state='neutral')=>`<p class="moon-mode-status ${state}">${text}</p>`;
 function memoryPhase(s,t){
  const r=roundAt(t,s.ms,s.seq.length),elapsed=Math.max(0,t-r*s.ms),span=480,ready=r===0?1000:0,showEnd=ready+s.seq[r].length*span,feedbackStart=s.ms-650;
  const phase=elapsed<ready?'ready':elapsed<showEnd?'show':elapsed<feedbackStart?'input':'feedback';
  return {r,elapsed,phase,start:phase==='ready'?0:phase==='show'?ready:phase==='input'?showEnd:feedbackStart,end:phase==='ready'?ready:phase==='show'?showEnd:phase==='input'?feedbackStart:s.ms,flash:phase==='show'&&(elapsed-ready)%span<340?s.seq[r][Math.floor((elapsed-ready)/span)]:null,len:s.seq[r].length,beat:phase==='ready'?0:Math.min(s.seq[r].length,Math.floor((elapsed-ready)/span)+1)};
 }
 M.luces={title:'Luces del carrete',hint:'Memoriza color y símbolo cuando se encienda la luz y repite el orden.',duration:28000,min:2,team:false,
  init(ctx){const seq=[3,4,5,6].map(n=>Array.from({length:n},()=>pick(4,ctx)));for(const a of seq)for(let j=1;j<a.length;j++)if(a[j]===a[j-1])a[j]=(a[j]+1+pick(3,ctx))%4;return {seq,ms:total(ctx,28000)/seq.length,rounds:seed(ctx.n,seq.length),points:Array(ctx.n).fill(0)};},tick(){},
  input(s,i,a,t,ctx){if(a?.k!=='color'||!Number.isInteger(i)||i<0||i>=ctx.n||t<0||t>=total(ctx,28000))return false;const f=memoryPhase(s,t),v=num(a.v,0,3),p=s.rounds[f.r][i];if(f.phase!=='input'||v===null||p.done||(a.r!==undefined&&a.r!==f.r))return false;if(v!==s.seq[f.r][p.used]){p.done=true;p.ok=false;return true;}if(++p.used===f.len){p.done=p.ok=true;s.points[i]+=f.r+1;}return true;},
  snapshot(s,t){const f=memoryPhase(s,t);return {plan:s.seq.map(a=>a.slice()),progress:s.rounds.map(a=>a.map(x=>({...x}))),phase:f.phase,r:f.r,len:f.len,beat:f.beat,flash:f.flash,ms:s.ms,start:f.start,end:f.end,status:s.rounds[f.r].map(p=>publicStatus(p,f.phase==='feedback')),points:[...s.points]};},
  predictAlways:true,
  predict(v,i,pending,t){
   if(!Array.isArray(v.plan)||!Array.isArray(v.progress))return v;
   const s={seq:v.plan,ms:v.ms,rounds:v.progress.map(a=>a.map(x=>({...x}))),points:v.points.slice()},ctx={n:v.points.length,duration:v.ms*v.plan.length};
   for(const a of pending)if(a.k==='color')this.input(s,i,a,Math.min(t,a.t??t),ctx);
   const f=memoryPhase(s,t);return {...v,phase:f.phase,r:f.r,len:f.len,beat:f.beat,flash:f.flash,start:f.start,end:f.end,status:s.rounds[f.r].map(p=>publicStatus(p,f.phase==='feedback')),points:s.points};
  },
  cue(v,t,H){const p=v.status?.[H.self],key='m:'+v.r+':';
   if(v.phase==='show'&&v.flash!==null&&((Math.max(0,t-v.r*v.ms)-(v.r===0?1000:0))%480)<280)return {key:key+'flash'+v.beat,freq:[330,440,550,660][v.flash]};
   if(v.phase==='input'&&p?.done)return {key:key+'answer',freq:p.ok?880:220};return null;
  },
  render(v,t,H){
   const title=v.phase==='ready'?'¡PREPARA LA VISTA!':v.phase==='show'?'MIRA Y MEMORIZA':v.phase==='input'?'REPITE EL PATRÓN':'¡RONDA CERRADA!',sub=v.phase==='ready'?'La primera secuencia comienza en 1 segundo':v.phase==='show'?`Luz ${v.beat} de ${v.len}`:v.phase==='input'?`${v.len} pulsaciones · en orden`:'Siguiente secuencia…';
   const pads=LIGHT.map(([name,color,glyph],i)=>{const x=22+i*150,lit=v.phase==='show'&&v.flash===i;return `<g><path d="M${x+17} 113L${x+132} 113L${x+140} 200L${x+5} 200Z" fill="${color}" opacity="${lit?.23:.045}"/><rect x="${x}" y="92" width="136" height="119" rx="20" fill="#171d2a" stroke="${lit?color:'#343d52'}" stroke-width="${lit?4:2}"/><rect x="${x+8}" y="100" width="120" height="83" rx="14" fill="${lit?color:'#303a50'}" stroke="${color}" stroke-width="${lit?5:2}" stroke-opacity="${lit?1:.8}"/><text x="${x+68}" y="159" text-anchor="middle" font-size="43" font-weight="900" fill="${lit?'#1f2634':color}">${glyph}</text><text x="${x+68}" y="199" text-anchor="middle" font-size="13" font-weight="900" fill="${lit?'#fff7e3':'#c8d1de'}">${i+1} · ${name}</text></g>`;}).join('');
   const steps=Array.from({length:v.len},(_,i)=>`<rect x="${320-v.len*10+i*20+3}" y="226" width="14" height="6" rx="3" fill="${v.phase==='show'&&i<v.beat?'#e9be66':v.phase==='input'?'#6f8e88':'#59667e'}"/>`).join('');
   const people=Array.from({length:H.n},(_,i)=>{const x=(i+.5)*640/H.n,p=v.status[i],col=H.colors[i]||'#f1d76b',status=['ready','show'].includes(v.phase)?'·':p.timedOut?'—':p.done?(p.ok?`✓ +${v.r+1}`:'✕'):p.used+'/'+v.len;return `<ellipse cx="${x}" cy="304" rx="24" ry="5" fill="#151b29"/>${H.avatar(i,x,301,61)}<text x="${x}" y="319" text-anchor="middle" font-size="12" font-weight="900" fill="${p.done?(p.ok?'#8fe4ab':p.timedOut?'#c3b7a8':'#f5a2a3'):'#e5d7b5'}">${status}</text><text x="${x}" y="346" text-anchor="middle" font-size="12" font-weight="900" fill="${col}">${person(H,i)} · ${v.points[i]}</text>`;}).join('');
   return `<rect width="640" height="360" rx="18" fill="#202638"/><path d="M0 82H640V222H0Z" fill="#282d43"/><path d="M0 240H640V360H0Z" fill="#2d354b"/><path d="M0 240H640" stroke="#58637a" stroke-width="2"/><text x="24" y="34" font-family="var(--d)" font-size="27" fill="#fff1cf" font-weight="900">${title}</text><text x="24" y="58" font-size="14" fill="#c4cddd" font-weight="800">${sub}</text><text x="558" y="58" text-anchor="end" font-size="14" fill="#e7c772" font-weight="900">RONDA ${v.r+1}/4</text>${meter(v,t,24,69,592)}${pads}${steps}${people}`;
  },
  controls(v,i,H){
   const p=v.status[i];if(!p)return '';const disabled=v.phase!=='input'||p.done;
   const info=v.phase==='ready'?message('¡Atento! Las luces comienzan ahora…'):v.phase==='show'?message(`Mira · ${v.beat}/${v.len} luces`):p.timedOut?message('Se acabó el tiempo','bad'):p.done?message(p.ok?`✓ ¡Bien! +${v.r+1} puntos`:'✕ Secuencia incorrecta',p.ok?'good':'bad'):message(`Repite · ${p.used}/${v.len}`);
   const steps=Array.from({length:v.len},(_,j)=>`<i class="${v.phase==='show'?j===v.beat-1?'current':j<v.beat-1?'filled':'':j<p.used?'filled':''}"></i>`).join('');
   return `${info}<div class="moon-memory-steps" aria-hidden="true">${steps}</div><div class="moon-pad moon-memory-pad">${LIGHT.map(([name,color,glyph],j)=>`<span class="${v.phase==='show'&&v.flash===j?'is-lit':''}" style="--pad-color:${color}">${button(H,name,'color',j,disabled,`<strong>${glyph}</strong><small>${name}</small>`)}</span>`).join('')}</div>`;
  },scores:s=>[...s.points]
 };
 // Find mode: each controller is an independent, host-authoritative sprint.
 const F_SKIN=['#d59c70','#b97b55','#efc39d','#885b43','#f1d0b6'];
 const F_HAIR=['#352b31','#694432','#a97b48','#232832','#984f43'];
 const F_CLOTH=['#6d9c9a','#b96b81','#d29b61','#8a82b8','#799265','#6f8db9'];
 const F_ACC=['#f2d49a','#9ce6d3','#ed9cac','#b2bee9'];
 function fPuzzle(s,ctx,last){
  const level=Number(s)||0,traits=level<3?[0,1,4]:level<7?[0,1,3,4,5]:[2,3,5,0,4],trait=traits[pick(traits.length,ctx)],base=pick(4,ctx),alt=(base+1+pick(3,ctx))%4;
  let correct=pick(4,ctx);if(last!==undefined&&correct===last)correct=(correct+1+pick(3,ctx))%4;
  return {skin:pick(F_SKIN.length,ctx),hair:pick(F_HAIR.length,ctx),cloth:pick(F_CLOTH.length,ctx),hairShape:pick(3,ctx),trait,base,alt,correct};
 }
 function fAvatar(p,j){
  const k=p.trait,variant=p.variants[j],skin=F_SKIN[p.skin],hair=F_HAIR[p.hair],cloth=k===4?F_CLOTH[(p.cloth+variant)%F_CLOTH.length]:F_CLOTH[p.cloth],acc=F_ACC[k===2?variant:0];
  const shape=k===0?variant:p.hairShape,neck=k===1?variant:0,shoe=k===3?F_ACC[variant]:'#e9d9c9',pocket=k===5?variant:0;
  const bangs=[
   'M21 39Q17 9 50 7Q83 9 79 39Q72 30 69 23Q48 37 32 24Q25 31 21 39Z',
   'M21 39Q15 13 40 9L48 4L62 11Q85 14 79 39L70 26L58 30L51 21L42 32L32 22Z',
   'M21 39Q13 18 28 12Q28 3 40 8Q51 0 61 8Q75 4 80 18Q88 27 79 39Q73 24 64 28Q53 15 44 28Q29 21 21 39Z',
   'M21 39Q20 17 34 10Q52 1 71 14Q80 21 79 39L72 35Q61 22 44 21Q32 33 21 39Z'
  ][shape];
  const collars=['M37 71Q50 84 63 71','M37 71L50 84L63 71','M36 72H64','M38 72Q50 76 62 72'];
  const pockets=['','<rect x="56" y="88" width="10" height="10" rx="2" fill="#263143" opacity=".38"/>','<path d="M55 88H67L65 99H57Z" fill="#263143" opacity=".38"/>','<circle cx="61" cy="93" r="5" fill="#263143" opacity=".38"/>'];
  return `<ellipse cx="50" cy="128" rx="31" ry="5" fill="#131927" opacity=".32"/><path d="M31 104H69L67 123H53L50 113L47 123H33Z" fill="#3e4057"/><rect x="28" y="119" width="20" height="9" rx="4" fill="${shoe}"/><rect x="52" y="119" width="20" height="9" rx="4" fill="${shoe}"/><path d="M31 72Q50 66 69 72L75 105Q50 111 25 105Z" fill="${cloth}" stroke="#202638" stroke-width="1.5"/><path d="${collars[neck]}" fill="none" stroke="#293144" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${pockets[pocket]}<rect x="44" y="63" width="12" height="12" rx="5" fill="${skin}"/><ellipse cx="21" cy="45" rx="6" ry="9" fill="${skin}"/><ellipse cx="79" cy="45" rx="6" ry="9" fill="${skin}"/><rect x="20" y="12" width="60" height="59" rx="26" fill="${skin}"/><path d="${bangs}" fill="${hair}"/><circle cx="39" cy="45" r="2.5" fill="#272434"/><circle cx="61" cy="45" r="2.5" fill="#272434"/><path d="M45 56Q50 59 55 56" fill="none" stroke="#633e3d" stroke-width="1.8" stroke-linecap="round"/><circle cx="79" cy="51" r="4.3" fill="${acc}" stroke="#3a3944" stroke-width=".8"/>`;
 }
 // The visual puzzle has no secret answer beyond its four visible
 // options. A small seed lets each phone produce every next challenge
 // locally, even if several acknowledgments are delayed.
 function findPuzzle(seed,r){
  let a=(seed^Math.imul(r+1,2654435761))>>>0;
  const random=()=>((a=Math.imul(a,1664525)+1013904223>>>0)/4294967296);
  return fPuzzle(r,{random});
 }
 const fPublic=(p)=>{const {correct,base,alt,...look}=p;return {...look,variants:Array.from({length:4},(_,j)=>j===correct?alt:base)};};
 const fStatus=(p)=>({r:p.r,points:p.points,last:p.last,at:p.at,seed:p.seed,puzzle:fPublic(p.deck[p.r])});
 const fOdd=(p,j)=>p.variants.filter(x=>x===p.variants[j]).length===1;
 M.encuentra={title:'Encuentra al personaje',hint:'Uno de cuatro es distinto. Parte por cambios grandes, luego busca detalles pequeños.',duration:28000,min:2,team:false,onlyWinner:true,
  init(ctx){return {people:Array.from({length:ctx.n},()=>{const seed=Math.floor(ctx.random()*4294967296);return {r:0,points:0,last:null,at:-1000,seed,deck:Array.from({length:101},(_,j)=>findPuzzle(seed,j))};})};},tick(){},
  input(s,i,a,t,ctx){if(a?.k!=='find'||!Number.isInteger(i)||i<0||i>=ctx.n||!Number.isFinite(t)||t<0||t>=total(ctx,28000))return false;
   const p=s.people[i],r=num(a.r,0,99),n=num(a.v,0,3);if(p.r>=100||r!==p.r||n===null||t-p.at<230)return false;
   p.last=n===p.deck[p.r].correct;p.points+=p.last?1:0;p.r++;p.at=t;return true;
  },
  snapshot(s,t,ctx){return {time:Math.max(0,Math.ceil((total(ctx,28000)-t)/1000)),people:s.people.map(fStatus),points:s.people.map(p=>p.points)};},
  actionRound(v,i){return v.people[i]?.r;},
  predict(v,i,pending,t){const orig=v.people[i];if(!orig)return v;let p={...orig};for(const a of pending||[]){if(a.k!=='find'||a.r!==p.r||p.r>=100||num(a.v,0,3)===null)continue;const at=Number.isFinite(a.t)?a.t:t;if(at-p.at<230)continue;p.last=fOdd(p.puzzle,Number(a.v));p.points+=p.last?1:0;p.r++;p.at=at;p.puzzle=fPublic(findPuzzle(p.seed,p.r));}const people=[...v.people],points=[...v.points];people[i]=p;points[i]=p.points;return {...v,people,points};},
  render(v,t,H){
   const i=Number.isInteger(H.self)&&H.self>=0&&H.self<H.n?H.self:0,p=v.people[i];
   const cards=Array.from({length:4},(_,j)=>{const x=20+j*153;return `<rect x="${x}" y="82" width="141" height="211" rx="21" fill="#323d53" stroke="#56627b" stroke-width="1.3"/><svg x="${x+4}" y="98" width="133" height="164" viewBox="0 0 100 134" aria-hidden="true">${H.findAvatar?H.findAvatar(p.puzzle,j,'arena'):fAvatar(p.puzzle,j)}</svg><text x="${x+70}" y="280" text-anchor="middle" font-size="15" font-weight="900" fill="#d0d8e6">${j+1}</text>`;}).join('');
   const standings=Array.from({length:H.n},(_,j)=>{const x=(j+.5)*640/H.n;return `<text x="${x}" y="329" text-anchor="middle" fill="${H.colors[j]||'#e7c772'}" font-weight="900" font-size="12">${person(H,j)}</text><text x="${x}" y="349" text-anchor="middle" fill="#fff1cf" font-size="16" font-weight="900">${v.points[j]} ✓</text>`;}).join('');
   return `<rect width="640" height="360" rx="18" fill="#202638"/><text x="23" y="32" font-size="25" font-weight="900" fill="#fff1cf">¿QUIÉN ES DIFERENTE?</text><text x="24" y="57" font-size="14" font-weight="800" fill="#c4cddd">${person(H,i)} · reto ${p.r+1} · ${p.points} aciertos</text><text x="553" y="57" font-size="14" font-weight="900" text-anchor="end" fill="#e7c772">${p.last===true?"✓ ACIERTO":p.last===false?"✕ SIGUIENTE":"CADA UNO A SU RITMO"}</text>${cards}<path d="M0 308H640" stroke="#45516b" stroke-width="1.2"/>${standings}`;
  },
  controls(v,i,H){
   const p=v.people[i];if(!p)return '';
   const stage=p.r<3?'FÁCIL':p.r<7?'MEDIO':'DETALLES';const info=message(p.last===null?'Encuentra al que es distinto':p.last?'✓ ¡Bien! Siguiente':'✕ Siguiente intento',p.last===null?'neutral':p.last?'good':'bad');
   return `<div class="moon-odd-scoreline" style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px;font-weight:800;color:var(--tx,#fff1cf)"><span>RETO ${p.r+1} · ${p.points} aciertos · ${stage}</span><span>${Number.isFinite(H.t)?Math.max(0,Math.ceil(((H.duration||28000)-H.t)/1000)):v.time}s</span></div>${info}<div class="moon-pad moon-odd-grid" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px">${Array.from({length:4},(_,j)=>`<span style="display:block;min-width:0">${button(H,'Personaje '+(j+1),'find',j,p.r>=100||(Number.isFinite(H.t)&&H.t-p.at<230),`<svg style="display:block;width:100%;height:clamp(76px,15vh,132px);pointer-events:none" viewBox="0 0 100 134" aria-hidden="true">${H.findAvatar?H.findAvatar(p.puzzle,j,'mando'):fAvatar(p.puzzle,j)}</svg><small>OPCIÓN ${j+1}</small>`).replace('<button ','<button style="width:100%;padding:4px 6px;display:flex;flex-direction:column;align-items:center;gap:0" ')}</span>`).join('')}</div><div class="moon-odd-standings">${v.points.map((score,j)=>`<span style="--player-color:${H.colors[j]||'#e7c772'}">${person(H,j)} <b>${score}</b></span>`).join('')}</div>`;
  },scores:s=>s.people.map(p=>p.points)
 };
})();