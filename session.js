/* Ajustes y cierre de la partida. El host decide toda la sesión; los invitados
 * reciben sólo preferencias públicas y el mismo resumen renderizado por el host. */
(()=>{
 const W=window,DEFAULT={rounds:0,welcome:false,mode:'sips'},KEY='wachaka_session_v1';
 const q=(s,r=document)=>r.querySelector(s),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const norm=m=>({rounds:[5,10].includes(Number(m?.rounds))?Number(m.rounds):0,welcome:m?.welcome===true,mode:m?.mode==='points'?'points':'sips'});
 let config={...DEFAULT},active=null,hostGame=null,change=null,guestMeta=null,knownNames=new Set(),customStrings=new Set();
 try{config=norm(JSON.parse(localStorage.getItem(KEY)||'null'))}catch{}
 const stat=()=>({rolls:0,dice:0,votes:0,moon:0,items:0,impPlayed:0,impWins:0});
 const settings=()=>({...config});
 function save(m){config=norm(m);try{localStorage.setItem(KEY,JSON.stringify(config))}catch{};change?.(settings());return settings()}
 function mount(){
  const setup=q('#setup');if(!setup)return;
  let panel=q('#session-lobby');
  if(!panel){panel=document.createElement('section');panel.id='session-lobby';panel.className='card session-lobby';panel.setAttribute('aria-label','Configuración de la partida');
   panel.innerHTML=`<h3>Ajustes de partida</h3>
   <div class="session-fields"><fieldset><legend>Duración</legend><div class="session-options" role="group" aria-label="Duración de partida">${[[0,'Libre'],[5,'5 rondas'],[10,'10 rondas']].map(([v,s])=>`<button type="button" class="session-option" data-session-rounds="${v}" aria-pressed="false">${s}</button>`).join('')}</div></fieldset>
   <fieldset><legend>Modo de juego</legend><div class="session-options" role="group" aria-label="Modo de juego"><button type="button" class="session-option" data-session-mode="sips" aria-pressed="false">Sorbos opcionales</button><button type="button" class="session-option" data-session-mode="points" aria-pressed="false">Puntos · sin alcohol</button></div></fieldset>
   <label class="session-welcome"><input type="checkbox" data-session-welcome><span>🌙 Minijuego Luna de bienvenida</span></label></div>`;
   const before=q('#host-seating',setup)||q('.dock',setup);setup.insertBefore(panel,before||null);
   panel.addEventListener('click',e=>{const b=e.target.closest('[data-session-rounds],[data-session-mode]');if(!b)return;const m={...config};if(b.hasAttribute('data-session-rounds'))m.rounds=Number(b.dataset.sessionRounds);if(b.hasAttribute('data-session-mode'))m.mode=b.dataset.sessionMode;save(m);paintLobby()});
   panel.addEventListener('change',e=>{if(e.target.matches('[data-session-welcome]'))save({...config,welcome:e.target.checked})});
  }
  panel.hidden=document.body.dataset.role==='player';paintLobby();
 }
 function paintLobby(){const panel=q('#session-lobby');if(!panel)return;for(const b of panel.querySelectorAll('[data-session-rounds]'))b.setAttribute('aria-pressed',String(Number(b.dataset.sessionRounds)===config.rounds));for(const b of panel.querySelectorAll('[data-session-mode]'))b.setAttribute('aria-pressed',String(b.dataset.sessionMode===config.mode));const w=q('[data-session-welcome]',panel);if(w)w.checked=config.welcome;}
 function lobbyRole(role){mount();const p=q('#session-lobby');if(p)p.hidden=role==='player';}
 const summary=m=>`${m.rounds?m.rounds+' rondas':'Duración libre'} · ${m.mode==='points'?'Puntos (sin alcohol)':'Sorbos opcionales'}${m.welcome?' · 🌙 Luna de bienvenida':''}`;
 function applyLobby(meta){const box=q('#mp-wait');if(!box||!meta)return;const m=norm(meta);let el=q('#guest-session-summary',box);if(!el){el=document.createElement('p');el.className='session-lobby-summary';el.id='guest-session-summary';box.append(el)}el.textContent=summary(m)}
 function init(g,m=settings()){
  const c=norm(m);g.session={...c,stats:g.players.map(stat),welcomePending:false,endAt:null,votePending:false,ended:false};
  active=g.session;hostGame=g;guestMeta=null;knownNames=new Set(g.players.map(p=>String(p.name||'')));customStrings.clear();refresh(g);return g.session;
 }
 function currentRound(g){const n=Math.max(1,g.players.length),s=g.session;return Math.min(s?.rounds||Infinity,Math.floor((g.turns||0)/n)+1)}
 function publicState(g){const s=g?.session;if(!s)return null;return {...norm(s),round:currentRound(g),completed:Math.floor((g.turns||0)/Math.max(1,g.players.length)),welcomePending:!!s.welcomePending,ended:!!s.ended}}
 function applyRemote(m,players){if(!m)return;if(Array.isArray(players))knownNames=new Set(players.map(p=>String((p.character||p).name||'')));guestMeta={...norm(m),round:Math.max(1,Math.min(100000,Number(m.round)||1)),completed:Math.max(0,Number(m.completed)||0),welcomePending:m.welcomePending===true,ended:m.ended===true};active=guestMeta;hostGame=null;paintStrip(guestMeta);modeLabels();}
 function refresh(g){if(!g?.session)return;active=g.session;paintStrip(publicState(g));hostEndControl(g);modeLabels();}
 function isPoints(){return active?.mode==='points'}
 function modeLabels(){document.body.dataset.sessionMode=isPoints()?'points':'sips';document.body.dataset.sessionEnded=String(!!active?.ended);const h=q('#plc h3'),label='Jugadores · '+(isPoints()?'puntos':'sorbos');if(h&&h.textContent!==label)h.textContent=label;const log=q('#host .hl'),reg='Registro de '+(isPoints()?'puntos':'sorbos');if(log&&log.textContent!==reg)log.textContent=reg;const foot=q('.foot');if(foot){const kb=foot.querySelector('.kb');let span=q('[data-session-foot]',foot);if(!span){for(const n of [...foot.childNodes])if(n!==kb&&n.nodeType===3)n.remove();span=document.createElement('span');span.dataset.sessionFoot='1';foot.append(span);}const disclaimer=isPoints()?'Modo sin alcohol: todos los puntos son virtuales.':'Los sorbos son opcionales. Puedes elegir agua o un reto sin beber.';if(span.textContent!==disclaimer)span.textContent=disclaimer;}}
 function paintStrip(m){
  const col=q('#bcol');if(!col||!m)return;
  let el=q('#session-strip',col);if(!el){el=document.createElement('div');el.id='session-strip';el.className='session-strip';el.setAttribute('aria-live','polite');col.prepend(el);}
  const round=m.ended?'Partida finalizada':m.welcomePending?'🌙 Bienvenida Luna':`Ronda ${m.round}${m.rounds?' de '+m.rounds:' · libre'}`;
  const note=m.mode==='points'?'Puntos · sin alcohol':'Sorbos opcionales';
  if(el.dataset.value!==round+'|'+note){el.dataset.value=round+'|'+note;el.innerHTML=`<b>${esc(round)}</b><small>${esc(note)}</small>`;}
 }
 function hostEndControl(g){
  const panel=q('#host');if(!panel||!g?.session)return;
  let button=q('#session-close',panel);
  if(!button){button=document.createElement('button');button.id='session-close';button.type='button';button.className='btn session-close';const sub=q('#hsub',panel);sub?.after(button);button.onclick=()=>{const game=hostGame;if(!game?.session||game.session.ended||game.session.rounds)return;const s=game.session,n=Math.max(1,game.players.length);s.endAt=s.endAt===null?Math.ceil(((game.turns||0)+1)/n)*n:null;hostEndControl(game);};}
  const s=g.session;button.hidden=s.rounds!==0||s.ended;button.textContent=s.endAt===null?'Finalizar al cerrar esta ronda':'Cierre programado · cancelar';button.setAttribute('aria-pressed',String(s.endAt!==null));
 }
 function startWelcome(g,start){const s=g?.session;if(!s?.welcome||g.players.length<2)return false;s.welcomePending=true;refresh(g);try{if(start())return true;}catch(e){console.error('[Bienvenida Luna]',e)}s.welcomePending=false;refresh(g);return false;}
 function consumeWelcome(g){const s=g?.session;if(!s?.welcomePending)return false;s.welcomePending=false;s.votePending=false;refresh(g);return true}
 function shouldFinish(g){const s=g?.session;if(!s)return false;s.votePending=false;if(s.welcomePending)return false;const turns=g.turns||0,n=Math.max(1,g.players.length);return s.rounds>0?turns>=s.rounds*n:s.endAt!==null&&turns>=s.endAt;}
 function boardLap(p,size=26){return 1+Math.max(0,Math.floor((Number(p?.boardSteps)||0)/Math.max(1,size)));}
 function advanceBoard(p,step,size=26){if(!p||![-1,1].includes(step))return false;p.pos=((Number(p.pos)||0)+step+size)%size;p.boardSteps=(Number(p.boardSteps)||0)+step;return true;}
 function capCascade(g,size=26){const n=Math.min(3,boardLap(g?.players?.[g?.cur],size));if(g)g.casc=n;return n;}
 const pointsCounterIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 15 8.8l7 .9-5 4.9 1.1 7-6.1-3.3-6.2 3.3 1.2-7-5-4.9 7-.9z" fill="#F7CB45" stroke="#231D22" stroke-linejoin="round" stroke-width="1.8"/><path d="m12 6.2 1.7 3.4L17 10" fill="none" stroke="#fff6d6" stroke-linecap="round" stroke-width="1.2"/></svg>';
 function counter(n){n=Math.max(0,Math.floor(Number(n)||0));return n?`<span class="beer-icons session-point-icons" aria-hidden="true">${pointsCounterIcon.repeat(Math.min(3,n))}</span><b class="beer-num">×${n}</b>`:'<span class="beer-empty" aria-hidden="true">—</span>';}
 const capital=(word,v)=>word.charAt(0)===word.charAt(0).toUpperCase()?v.charAt(0).toUpperCase()+v.slice(1):v;
 function rewrite(s){
  s=String(s??'');
  // Frases dedicadas a la bebida pasan a acciones o puntuación virtual.
  const exact=[
   [/Se toma solo con la mano izquierda/gi,'Se juega solo con la mano izquierda'],
   [/Tomas solo con la mano izquierda/gi,'Juegas solo con la mano izquierda'],
   [/Se brinda con «¡Salud, wachos!» antes de tomar/gi,'Di «¡Vamos, wachos!» antes de cada turno'],
   [/Brindas con cada persona antes de tomar/gi,'Saludas con un gesto a cada persona antes de tu turno'],
   [/cuando te toque tomar/gi,'cuando recibas puntos'],
   [/cuando quiera tomar/gi,'cuando reciba puntos'],
   [/cada vez que uno tome/gi,'cada vez que uno reciba puntos'],
   [/ponen plata a medias por el trago/gi,'dividen la cuenta entre ambos'],
   [/vasos? completos?/gi,'reto especial'],
   [/al seco/gi,'reto especial']
  ];
  for(const [a,b] of exact)s=s.replace(a,b);
  s=s.replace(/\bpuntos ni sorbos\b/gi,w=>capital(w,'puntos'));
  s=s.replace(/\bsorbo(s)?\b/gi,(w,p)=>capital(w,'punto'+(p?'s':'')));
  s=s.replace(/\búltimo trago\b/gi,w=>capital(w,'último punto'));
  s=s.replace(/\btoma(n|s)?(?=\s*(?:\d|$))/gi,(w,p)=>capital(w,'suma'+(p||'')));
  s=s.replace(/\btome(n|s)?(?=\s*(?:\d|$))/gi,(w,p)=>capital(w,'sume'+(p||'')));
  s=s.replace(/\btoman(?=\s+(?:los hombres|las mujeres))/gi,w=>capital(w,'suman'));
  s=s.replace(/\bquién toma\b/gi,w=>capital(w,'quién suma'));
  s=s.replace(/\bnadie tomó\b/gi,w=>capital(w,'nadie sumó puntos'));
  s=s.replace(/\bquien tome\b/gi,w=>capital(w,'quien reciba puntos'));
  return s;
 }
 function rememberCustom(s){s=String(s??'').trim();if(s.length>=1&&s.length<=180)customStrings.add(s);}
 function protect(s){
  s=String(s??'');if(knownNames.has(s.trim())||customStrings.has(s.trim()))return s;
  // Los retos que alguien escribe manualmente son texto del jugador.
  const vals=[...customStrings].filter(v=>v.length>=5).sort((a,b)=>b.length-a.length),parts=[];
  for(const val of vals){if(!s.includes(val))continue;const marker='\uE000'+parts.length+'\uE001';s=s.split(val).join(marker);parts.push(val);}
  return rewrite(s).replace(/\uE000(\d+)\uE001/g,(m,i)=>parts[Number(i)]??m);
 }
 const text=s=>isPoints()?protect(s):String(s??'');
 const unit=n=>String(n)+' '+(isPoints()?(n===1?'punto':'puntos'):(n===1?'sorbo':'sorbos'));
 // Aplicar antes de capturar las escenas públicas, y después de pintar los mandos
 // privados en el móvil. No tocar valores, handlers, atributos de juego ni nombres.
 function dom(root){if(!root||!isPoints())return root;
  const skip='svg,script,style,textarea,input,.nrw>b,.turnbar h2,.turnbar .nx,.chip .cn,.mesa-player-name,.moon-mando-name,.session-finale,[data-session-custom],.pick-result-row>span:first-child';
  const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);for(let n=walk.nextNode();n;n=walk.nextNode()){if(n.parentElement?.closest(skip))continue;const v=protect(n.nodeValue);if(v!==n.nodeValue)n.nodeValue=v;}
  for(const el of root.querySelectorAll('[aria-label],[title],[aria-description]')){
   if(el.closest('svg,script,.session-finale')||el.matches('.pk[data-i],.moon-target,[data-seat]')){if(el.hasAttribute('aria-description')){const o=el.getAttribute('aria-description'),v=protect(o);if(v!==o)el.setAttribute('aria-description',v);}continue;}
   for(const a of ['aria-label','title','aria-description'])if(el.hasAttribute(a)){const o=el.getAttribute(a),v=protect(o);if(v!==o)el.setAttribute(a,v);}
  }
  return root;
 }
 function king(g){const p=g.players[g.cur],name=esc(p?.name),points=g.session?.mode==='points';return points?{
   n:4,o:{noSplit:true},body:`<p><b>¡Cuarto Rey!</b> ${name} suma cuatro puntos virtuales. No hace falta beber.</p><p class="ok-t">${name} · +4 puntos</p>`,lead:'Al cuarto Rey, el jugador suma cuatro puntos virtuales.'
  }:{n:0,o:{seco:1,noSplit:true},body:`<p><b>¡Cuarto Rey!</b> ${name}, elige una penitencia divertida. No necesitas beber.</p><p class="ok-t">${name} · reto del Cuarto Rey</p>`,lead:'Al cuarto Rey, el jugador realiza una penitencia divertida; beber es completamente opcional.'};}
 const index=(g,p)=>Number.isInteger(p)?p:g.players.indexOf(p),row=(g,p)=>g?.session?.stats[index(g,p)];
 function dice(g,p,d){const r=row(g,p);if(r&&Number.isInteger(d)&&d>=1&&d<=6){r.rolls++;r.dice+=d;}}
 function markVote(g){if(g?.session)g.session.votePending=true;}
 function pickVote(g,chosen){const s=g?.session;if(!s?.votePending)return;s.votePending=false;const unique=new Set((chosen||[]).map(p=>index(g,p?.player??p)));for(const i of unique){const r=s.stats[i];if(r)r.votes++;}}
 function votes(g,counts){if(!g?.session||!Array.isArray(counts))return;g.session.stats.forEach((r,i)=>{const n=Number(counts[i]);if(Number.isFinite(n)&&n>0)r.votes+=Math.floor(n)});}
 function record(g,kind,p,n=1){if(typeof g==='string'){n=p??1;p=kind;kind=g;g=hostGame;}if(kind==='vote'){const r=row(g,p);if(r&&Number.isFinite(Number(n))&&n>0)r.votes+=Math.floor(n);}else if(kind==='item')items(g,p,n);else if(kind==='moon')moon(g,[p]);}
 function moon(g,winners){for(const i of new Set(winners||[])){const r=row(g,i);if(r)r.moon++;}}
 function impostor(g,i,escaped,counts){votes(g,counts);const r=row(g,i);if(r){r.impPlayed++;if(escaped)r.impWins++;}}
 function items(g,p,n=1){const r=row(g,p);if(r&&Number.isFinite(Number(n))&&n>0)r.items+=Math.floor(n);}
 function awards(g){
  const s=g?.session?.stats||g.players.map(stat),spec=[
   {title:'Afortunado',icon:'🎲',note:'Mayor promedio del dado',get:r=>r.rolls?r.dice/r.rolls:0,fmt:n=>n.toFixed(1)+' de media'},
   {title:'Más votado',icon:'🗳️',note:'Votos en los juegos sociales',get:r=>r.votes,fmt:n=>n+' voto'+(n===1?'':'s')},
   {title:'Rey de minijuegos',icon:'🌙',note:'Victorias en Luna',get:r=>r.moon,fmt:n=>n+' victoria'+(n===1?'':'s')},
   {title:'Coleccionista',icon:'🎒',note:'Ítems conseguidos durante la partida',get:r=>r.items,fmt:n=>n+' ítem'+(n===1?'':'s')},
   {title:'Mejor impostor',icon:'🕵️',note:'Veces que logró pasar desapercibido',get:r=>r.impWins,fmt:n=>n+' escape'+(n===1?'':'s')}
  ];
  return spec.map(a=>{const values=s.map(a.get),record=Math.max(0,...values),winners=record>0?values.flatMap((n,i)=>Math.abs(n-record)<1e-8?[i]:[]):[];return {title:a.title,icon:a.icon,note:a.note,winners,value:record>0?a.fmt(record):'Sin registro'};});
 }
 function finalHTML(g,avatar){
  const m=publicState(g),n=g.players.length;
  const cards=awards(g).map(a=>{
   const names=a.winners.map(i=>esc(g.players[i]?.name)).join(' · '),figs=a.winners.slice(0,3).map(i=>`<span>${avatar(g.players[i],78)}</span>`).join('');
   return `<article class="session-award"><div class="session-award-head"><span aria-hidden="true">${a.icon}</span><div><h4>${esc(a.title)}</h4><small>${esc(a.note)}</small></div></div>${a.winners.length?`<div class="session-award-winners"><div class="session-award-avatars">${figs}</div><b>${names}</b><span>${esc(a.value)}</span></div>`:`<div class="session-award-empty">${esc(a.value)}</div>`}</article>`;
  }).join('');
  return `<section class="session-finale" aria-label="Resumen final de la partida"><div class="session-finale-hero"><small>FIN DEL CARRETE</small><h2>¡Qué noche!</h2><p>${m.completed} ronda${m.completed===1?'':'s'} · ${n} jugador${n===1?'':'es'} · ${m.mode==='points'?'Sin alcohol':'Sorbos opcionales'}</p></div><h3>Los destacados de la mesa</h3><div class="session-awards">${cards}</div><p class="session-finale-foot">Los premios celebran la suerte, los juegos y la creatividad, no el consumo. Gracias por jugar.</p></section>`;
 }
 function finish(g,{show,avatar}){if(!g?.session||g.session.ended)return false;g.session.ended=true;g.ended=true;g.busy=1;g.session.welcomePending=false;refresh(g);show(finalHTML(g,avatar));return true;}
 W.WachakaSession={settings,save,norm,mount,lobbyRole,setLobbyChange(fn){change=typeof fn==='function'?fn:null;},applyLobby,init,publicState,applyRemote,refresh,isPoints,text,unit,rewrite,rememberCustom,dom,counter,king,boardLap,advanceBoard,capCascade,startWelcome,consumeWelcome,shouldFinish,dice,markVote,pickVote,votes,record,moon,impostor,items,awards,finalHTML,finish};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
