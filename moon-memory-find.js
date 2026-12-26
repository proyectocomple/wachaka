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
  const r=roundAt(t,s.ms,s.seq.length),elapsed=Math.max(0,t-r*s.ms),span=480,showEnd=s.seq[r].length*span,feedbackStart=s.ms-650;
  const phase=elapsed<showEnd?'show':elapsed<feedbackStart?'input':'feedback';
  return {r,elapsed,phase,start:phase==='show'?0:phase==='input'?showEnd:feedbackStart,end:phase==='show'?showEnd:phase==='input'?feedbackStart:s.ms,flash:phase==='show'&&elapsed%span<340?s.seq[r][Math.floor(elapsed/span)]:null,len:s.seq[r].length,beat:Math.min(s.seq[r].length,Math.floor(elapsed/span)+1)};
 }
 M.luces={title:'Luces del carrete',hint:'Memoriza color y símbolo cuando se encienda la luz y repite el orden.',duration:28000,min:2,team:false,
  init(ctx){const seq=[3,4,5,6].map(n=>Array.from({length:n},()=>pick(4,ctx)));for(const a of seq)for(let j=1;j<a.length;j++)if(a[j]===a[j-1])a[j]=(a[j]+1+pick(3,ctx))%4;return {seq,ms:total(ctx,28000)/seq.length,rounds:seed(ctx.n,seq.length),points:Array(ctx.n).fill(0)};},tick(){},
  input(s,i,a,t,ctx){if(a?.k!=='color'||!Number.isInteger(i)||i<0||i>=ctx.n||t<0||t>=total(ctx,28000))return false;const f=memoryPhase(s,t),v=num(a.v,0,3),p=s.rounds[f.r][i];if(f.phase!=='input'||v===null||p.done||(a.r!==undefined&&a.r!==f.r))return false;if(v!==s.seq[f.r][p.used]){p.done=true;p.ok=false;return true;}if(++p.used===f.len){p.done=p.ok=true;s.points[i]+=f.r+1;}return true;},
  snapshot(s,t){const f=memoryPhase(s,t);return {phase:f.phase,r:f.r,len:f.len,beat:f.beat,flash:f.flash,ms:s.ms,start:f.start,end:f.end,status:s.rounds[f.r].map(p=>publicStatus(p,f.phase==='feedback')),points:[...s.points]};},
  render(v,t,H){
   const title=v.phase==='show'?'MIRA Y MEMORIZA':v.phase==='input'?'REPITE EL PATRÓN':'¡RONDA CERRADA!',sub=v.phase==='show'?`Luz ${v.beat} de ${v.len}`:v.phase==='input'?`${v.len} pulsaciones · en orden`:'Siguiente secuencia…';
   const pads=LIGHT.map(([name,color,glyph],i)=>{const x=22+i*150,lit=v.phase==='show'&&v.flash===i;return `<g><path d="M${x+17} 113L${x+132} 113L${x+140} 200L${x+5} 200Z" fill="${color}" opacity="${lit?.23:.045}"/><rect x="${x}" y="92" width="136" height="119" rx="20" fill="#171d2a" stroke="${lit?color:'#343d52'}" stroke-width="${lit?4:2}"/><rect x="${x+8}" y="100" width="120" height="83" rx="14" fill="${lit?color:'#303a50'}" stroke="${color}" stroke-width="${lit?5:2}" stroke-opacity="${lit?1:.8}"/><text x="${x+68}" y="159" text-anchor="middle" font-size="43" font-weight="900" fill="${lit?'#1f2634':color}">${glyph}</text><text x="${x+68}" y="199" text-anchor="middle" font-size="13" font-weight="900" fill="${lit?'#fff7e3':'#c8d1de'}">${i+1} · ${name}</text></g>`;}).join('');
   const steps=Array.from({length:v.len},(_,i)=>`<rect x="${320-v.len*10+i*20+3}" y="226" width="14" height="6" rx="3" fill="${v.phase==='show'&&i<v.beat?'#e9be66':v.phase==='input'?'#6f8e88':'#59667e'}"/>`).join('');
   const people=Array.from({length:H.n},(_,i)=>{const x=(i+.5)*640/H.n,p=v.status[i],col=H.colors[i]||'#f1d76b',status=v.phase==='show'?'·':p.timedOut?'—':p.done?(p.ok?`✓ +${v.r+1}`:'✕'):p.used+'/'+v.len;return `<ellipse cx="${x}" cy="304" rx="24" ry="5" fill="#151b29"/>${H.avatar(i,x,301,61)}<text x="${x}" y="319" text-anchor="middle" font-size="12" font-weight="900" fill="${p.done?(p.ok?'#8fe4ab':p.timedOut?'#c3b7a8':'#f5a2a3'):'#e5d7b5'}">${status}</text><text x="${x}" y="346" text-anchor="middle" font-size="12" font-weight="900" fill="${col}">${person(H,i)} · ${v.points[i]}</text>`;}).join('');
   return `<rect width="640" height="360" rx="18" fill="#202638"/><path d="M0 82H640V222H0Z" fill="#282d43"/><path d="M0 240H640V360H0Z" fill="#2d354b"/><path d="M0 240H640" stroke="#58637a" stroke-width="2"/><text x="24" y="34" font-family="var(--d)" font-size="27" fill="#fff1cf" font-weight="900">${title}</text><text x="24" y="58" font-size="14" fill="#c4cddd" font-weight="800">${sub}</text><text x="558" y="58" text-anchor="end" font-size="14" fill="#e7c772" font-weight="900">RONDA ${v.r+1}/4</text>${meter(v,t,24,69,592)}${pads}${steps}${people}`;
  },
  controls(v,i,H){
   const p=v.status[i];if(!p)return '';const disabled=v.phase!=='input'||p.done;
   const info=v.phase==='show'?message(`Mira · ${v.beat}/${v.len} luces`):p.timedOut?message('Se acabó el tiempo','bad'):p.done?message(p.ok?`✓ ¡Bien! +${v.r+1} puntos`:'✕ Secuencia incorrecta',p.ok?'good':'bad'):message(`Repite · ${p.used}/${v.len}`);
   const steps=Array.from({length:v.len},(_,j)=>`<i class="${v.phase==='show'?j===v.beat-1?'current':j<v.beat-1?'filled':'':j<p.used?'filled':''}"></i>`).join('');
   return `${info}<div class="moon-memory-steps" aria-hidden="true">${steps}</div><div class="moon-pad moon-memory-pad">${LIGHT.map(([name,color,glyph],j)=>`<span class="${v.phase==='show'&&v.flash===j?'is-lit':''}" style="--pad-color:${color}">${button(H,name,'color',j,disabled,`<strong>${glyph}</strong><small>${name}</small>`)}</span>`).join('')}</div>`;
  },scores:s=>[...s.points]
 };
 const badge=(m,x,y,z)=>{const c=tones[m%4],sym=symbols[Math.floor(m/4)];return `<g><rect x="${x-z*.83}" y="${y-z*.69}" width="${z*1.66}" height="${z*1.38}" rx="${z*.29}" fill="${c}" stroke="#161e30" stroke-width="1.6"/><text x="${x-z*.28}" y="${y+z*.28}" text-anchor="middle" font-size="${z*.88}" font-weight="900" fill="#fff9e9">${sym}</text><path d="M${x+z*.06} ${y-z*.38}v${z*.76}" stroke="#fff9e9" stroke-opacity=".4" stroke-width=".8"/><text x="${x+z*.43}" y="${y+z*.23}" text-anchor="middle" font-size="${z*.58}" font-weight="900" fill="#fff9e9">${'ABCD'[m%4]}</text></g>`;};
 function findPhase(s,t){const r=roundAt(t,s.ms,s.round.length),elapsed=Math.max(0,t-r*s.ms),feedbackStart=s.ms-850;return {r,phase:elapsed<feedbackStart?'input':'feedback',start:elapsed<feedbackStart?0:feedbackStart,end:elapsed<feedbackStart?feedbackStart:s.ms};}
 M.encuentra={title:'Encuentra al personaje',hint:'Busca el mismo personaje y su broche. Toca la ficha exacta.',duration:28000,min:2,team:false,
  init(ctx){const round=Array.from({length:5},()=>{const target=pick(ctx.n,ctx),mark=pick(24,ctx),correct=pick(12,ctx),tiles=Array.from({length:12},(_,j)=>{if(j===correct)return {i:target,mark};let m=pick(23,ctx);if(m>=mark)m++;return {i:pick(ctx.n,ctx),mark:m};});return {target,mark,correct,tiles};});return {round,ms:total(ctx,28000)/round.length,rounds:seed(ctx.n,round.length),points:Array(ctx.n).fill(0)};},tick(){},
  input(s,i,a,t,ctx){if(a?.k!=='find'||!Number.isInteger(i)||i<0||i>=ctx.n||t<0||t>=total(ctx,28000))return false;const f=findPhase(s,t),n=num(a.v,1,12),p=s.rounds[f.r][i];if(f.phase!=='input'||n===null||p.done||(a.r!==undefined&&a.r!==f.r))return false;p.done=true;p.used=n;p.ok=n-1===s.round[f.r].correct;if(p.ok)s.points[i]++;return true;},
  snapshot(s,t){const f=findPhase(s,t),r=s.round[f.r],feedback=f.phase==='feedback';return {phase:f.phase,r:f.r,ms:s.ms,start:f.start,end:f.end,target:r.target,mark:r.mark,tiles:r.tiles.map(p=>({...p})),correct:feedback?r.correct:null,status:s.rounds[f.r].map(p=>({done:p.done||feedback,ok:p.ok,timedOut:feedback&&!p.done,picked:feedback&&p.used?p.used:null})),points:[...s.points]};},
  render(v,t,H){
   const cards=v.tiles.map((c,j)=>{const x=151+(j%4)*121,y=67+Math.floor(j/4)*80,hit=v.phase==='feedback'&&j===v.correct;return `<g opacity="${v.phase==='feedback'&&!hit?.55:1}"><rect x="${x}" y="${y}" width="112" height="74" rx="12" fill="${hit?'#345f4d':'#343e55'}" stroke="${hit?'#a8e9bb':'#5a6885'}" stroke-width="${hit?3:1.3}"/><circle cx="${x+13}" cy="${y+13}" r="10" fill="${hit?'#90d6a2':'#212937'}"/><text x="${x+13}" y="${y+17}" text-anchor="middle" font-size="12" font-weight="900" fill="${hit?'#1c352a':'#f7ebc8'}">${j+1}</text>${H.avatar(c.i,x+53,y+71,61)}${badge(c.mark,x+90,y+34,17)}${hit?`<text x="${x+95}" y="${y+65}" text-anchor="middle" font-size="19" font-weight="900" fill="#b7efc7">✓</text>`:''}</g>`;}).join('');
   return `<rect width="640" height="360" rx="18" fill="#202638"/><text x="23" y="31" font-family="var(--d)" font-size="25" font-weight="900" fill="#fff1cf">${v.phase==='input'?'ENCUENTRA LA FICHA':`ERA LA FICHA ${v.correct+1}`}</text><text x="24" y="51" font-size="13" fill="#c4cddd" font-weight="800">${v.phase==='input'?'Busca el mismo broche y personaje':'¡Ronda terminada!'}</text><text x="558" y="53" text-anchor="end" font-size="13" fill="#e7c772" font-weight="900">RONDA ${v.r+1}/5</text>${meter(v,t,24,58,592)}<rect x="16" y="77" width="123" height="219" rx="17" fill="#2e394f" stroke="#e7c772" stroke-width="2.5"/><text x="77" y="101" text-anchor="middle" font-size="13" font-weight="900" fill="#f8e5a7">BUSCA A</text>${H.avatar(v.target,77,217,108)}${badge(v.mark,77,247,28)}<text x="77" y="282" text-anchor="middle" font-size="10" letter-spacing=".4" fill="#e9e3d0" font-weight="800">MISMO BROCHE</text>${cards}<path d="M0 311H640" stroke="#45516b" stroke-width="1.2"/>${scoreRow(v,H)}`;
  },
  controls(v,i,H){
   const p=v.status[i];if(!p)return '';const disabled=v.phase!=='input'||p.done;
   const answer=v.phase==='feedback'?` · ficha ${v.correct+1}`:'';
   const info=p.timedOut?message('Se acabó el tiempo'+answer,'bad'):p.done?message((p.ok?'✓ ¡Encontrada! +1 punto':'✕ No era esa ficha')+answer,p.ok?'good':'bad'):message('Toca la ficha exacta');
   const target=`<div class="moon-find-target"><span>Busca este personaje + broche</span><svg viewBox="0 0 90 44" aria-hidden="true">${H.avatar(v.target,23,43,43)}${badge(v.mark,62,22,18)}</svg></div>`;
   const grid=`<div class="moon-pad moon-find-thumb-pad">${v.tiles.map((c,j)=>{const hit=v.phase==='feedback'&&j===v.correct,wrong=v.phase==='feedback'&&p.picked===j+1&&!p.ok;return `<span class="${hit?'find-hit':wrong?'find-miss':''}">${button(H,String(j+1),'find',j+1,disabled,`<strong class="moon-find-index">${j+1}</strong><svg viewBox="0 0 76 48" aria-hidden="true">${H.avatar(c.i,24,47,45)}${badge(c.mark,52,24,16)}</svg>`)}</span>`;}).join('')}</div>`;
   return `${info}${target}${grid}`;
  },scores:s=>[...s.points]
 };
})();
