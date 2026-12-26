/* Impostor · Podcast. Los roles y votos se resuelven en el host.
 * Los códigos privados son dos dígitos base 9, guardados por jugador
 * en el RPC autenticado v3 existente: ninguna migración ni secreto público. */
(()=>{
 const WORDS=Object.freeze([
  'Completo','Sopaipilla','Marraqueta','Terremoto','Mote con huesillo','Choripán','Micro','Metro','Feria','Peaje','Fonda','Botillería','Kiosco','Leo Rey','Teletín','Chayanne','Felipe Camiroaga',
  'Karaoke','DJ','Parlante','Hielo','Piscola','Uber','Cumpleaños','Asado','Vaso plástico','Patio','Cuota','Caña',
  'Capibara','Pingüino','Pudú','Paloma','Gaviota','Chanchito','Llama','Ornitorrinco','Mapache','Tiburón','Koala','Gato','Gallina',
  'Shrek','Bob Esponja','Homero Simpson','Barbie','Goku','Patricio Estrella','Gru','Donkey Kong','El Chavo',
  'Red flag','Friendzone','Cringe','Karma','Celos','Chisme','Envidia'
 ]);
 const encode=n=>[Math.floor(n/9)+1,n%9+1];
 const decode=a=>Array.isArray(a)&&a.length===2&&a.every(n=>Number.isInteger(n)&&n>=1&&n<=9)?(a[0]-1)*9+a[1]-1:null;
 const slot=(round,digit)=>round+':imp:'+digit;
 const stage=r=>r.id+':'+r.phase;
 const members=p=>p.map((x,index)=>({index,id:x._mpId||null,name:String(x.name)}));
 const validIndex=(r,i)=>Number.isInteger(i)&&i>=0&&i<r.players.length;
 function makeRound(players,cur,word,impostor,id){
  if(players.length<3||word<1||word>WORDS.length||!Number.isInteger(word)||!Number.isInteger(impostor)||impostor<0||impostor>=players.length)throw Error('Ronda inválida');
  return {id,phase:'cards',players:members(players),cur,word,impostor,ready:players.map(()=>false),votes:players.map(()=>null)};
 }
 function publicState(r){return {id:r.id,phase:r.phase,active:r.cur,players:r.players.map(p=>({...p})),ready:[...r.ready],voted:r.votes.map(v=>v!==null)}}
 const roleCode=(r,i)=>i===r.impostor?0:r.word;
 function accept(r,index,action,actionStage){
  if(!r||!validIndex(r,index)||stage(r)!==actionStage||!action)return false;
  if(action.type==='imp-ready'&&r.phase==='cards'&&!r.ready[index]){
   r.ready[index]=true;if(r.ready.every(Boolean))r.phase='clues';return true;
  }
  if(action.type==='imp-open'&&r.phase==='clues'&&index===r.cur){r.phase='vote';return true;}
  if(action.type==='imp-vote'&&r.phase==='vote'&&r.ready[index]&&r.votes[index]===null&&validIndex(r,action.target)&&action.target!==index){
   r.votes[index]=action.target;if(r.votes.every(v=>v!==null))r.phase='result';return true;
  }
  return false;
 }
 function tally(r){
  const counts=r.players.map((_,i)=>r.votes.filter(v=>v===i).length),max=Math.max(...counts),top=counts.map((n,i)=>n===max?i:-1).filter(i=>i>=0);
  return {counts,top,caught:r.phase==='result'&&top.length===1&&top[0]===r.impostor};
 }
 let host=null,guest=null,round=null,remote=null,privateCode=null,open=false,choice=null,pending=false,retry=null,reading=null,sendTimer=null,hostOpen=false,hostChoice=null;
 const q=s=>document.querySelector(s);
 const root=()=>q('#bx [data-imp-round]');
 const privateSlot=()=>root()?.querySelector('[data-imp-slot]');
 const correctRoot=r=>!!r&&root()?.dataset.impRound===r.id&&root()?.dataset.impPhase===r.phase;
 const groupTypes=new Set(['imp-ready','imp-open','imp-vote']);
 const btn=(label,action,cls='btn',disabled=false)=>`<button type="button" class="${cls}" data-imp-action="${action}"${disabled?' disabled':''}>${label}</button>`;
 const readyCount=r=>r.ready.filter(Boolean).length;
 const voteCount=r=>r.votes?r.votes.filter(v=>v!==null).length:r.voted.filter(Boolean).length;
 const label=(r)=>r.phase==='cards'?`${readyCount(r)} de ${r.players.length} cartas vistas`:r.phase==='vote'?`${voteCount(r)} de ${r.players.length} votos recibidos`:'';
 const roleCard=code=>`<div class="imp-role${code===0?' is-impostor':''}"><small>${code===0?'TU ROL':'TU PALABRA'}</small><b>${code===0?'IMPOSTOR':esc(WORDS[code-1])}</b><span>${code===0?'No conoces la palabra. Improvisa sin delatarte.':'Da una pista sin decir la palabra.'}</span></div>`;
 const backCard=()=>`<div class="imp-back" aria-hidden="true"><span>?</span><small>CARTA SECRETA</small></div>`;
 function candidates(r,i,selected,locked=false){
  return `<div class="imp-candidates" aria-label="Votar por un jugador">${r.players.filter(p=>p.index!==i).map(p=>`<button type="button" class="imp-candidate${selected===p.index?' on':''}" data-imp-action="select" data-imp-target="${p.index}" aria-pressed="${selected===p.index}"${locked?' disabled':''}><span>${avx(G.players[p.index],76)}</span><b>${esc(p.name)}</b></button>`).join('')}</div>`;
 }
 function resultHTML(r){
  if(r.phase==='cancelled')return '<h3>Impostor · evento omitido</h3><p>Pueden seguir con el siguiente turno.</p>';
  const t=tally(r),p=r.players[r.impostor],name=esc(p.name);
  return `<div class="imp-result"><small>${t.caught?'IMPOSTOR DESCUBIERTO':'EL IMPOSTOR ESCAPÓ'}</small><div class="imp-result-avatar">${avx(G.players[r.impostor],122)}</div><h3>${name}</h3><p>La palabra era <b>${esc(WORDS[r.word-1])}</b></p><p>${t.caught?'¡El grupo gana!':t.top.length>1?'Hubo empate. ¡Gana el impostor!':'¡El impostor gana!'}</p></div><div class="imp-tally" aria-label="Resultados de la votación">${r.players.map((p,i)=>`<div><span>${esc(p.name)}${i===r.impostor?' · Impostor':''}</span><b>${t.counts[i]} ${t.counts[i]===1?'voto':'votos'}</b></div>`).join('')}</div>`;
 }
 function publicHTML(r){
  if(r.phase==='result'||r.phase==='cancelled')return frame('podcast',`<section class="imp" data-imp-round="${r.id}" data-imp-phase="${r.phase}">${resultHTML(r)}</section>`)+nb;
  const step=r.phase==='cards'?1:r.phase==='clues'?2:3;
  const instruction=r.phase==='cards'?'Cada jugador mira su carta en privado. No muestres tu pantalla.':r.phase==='clues'?'En orden de la mesa, cada jugador dice una pista. El impostor debe disimular.':'Vota por quien crees que es el impostor. Los votos se revelan al final.';
  const order=r.phase==='clues'?'<p class="imp-order">Empieza <b>'+esc(r.players[r.cur].name)+'</b> y sigue la ronda.</p>':'';
  return frame('podcast',`<section class="imp" data-imp-round="${r.id}" data-imp-phase="${r.phase}"><div class="imp-title"><small>MINIJUEGO · ${step}/3</small><h3>Impostor</h3></div><p>${instruction}</p>${order}<div class="imp-progress" aria-live="polite">${label(r)}</div><div data-imp-slot></div></section>`);
 }
 function hostPrivate(){
  const r=round,s=privateSlot();if(!s||!correctRoot(r))return;
  if(r.phase==='cancelled'||r.phase==='result')return;
  const locals=r.players.filter(p=>!p.id);
  let content='';
  if(r.phase==='cards'){
   const p=locals.find(p=>!r.ready[p.index]);
   if(p){content=hostOpen?roleCard(roleCode(r,p.index))+btn('Ocultar y confirmar','local-ready','btn pri'):backCard()+`<p>Pásale el dispositivo a <b>${esc(p.name)}</b>.</p>`+btn('Ver mi carta','local-reveal','btn pri');}
   else content='<p class="imp-wait">Esperando las cartas de los jugadores…</p>';
  }else if(r.phase==='clues'){
   content=btn('Abrir votación','host-open','btn pri');
  }else if(r.phase==='vote'){
   const p=locals.find(p=>r.votes[p.index]===null);
   if(p)content=hostOpen?`<p>Voto privado de <b>${esc(p.name)}</b>.</p>`+candidates(r,p.index,hostChoice)+btn('Confirmar voto','local-vote','btn pri',hostChoice===null):`<p>Pásale el dispositivo a <b>${esc(p.name)}</b>.</p>`+btn('Votar en privado','local-open-vote','btn pri');
   else content='<p class="imp-wait">Esperando los votos…</p>';
  }
  const html=`<div data-private class="imp-local">${content}<button type="button" class="imp-skip" data-imp-action="skip">Saltar evento</button></div>`;if(s.innerHTML!==html)s.innerHTML=html;
 }
 function publish(full){
  const r=round;if(!r)return;
  if(full)show(publicHTML(r));
  else {const p=root()?.querySelector('.imp-progress');if(p)p.textContent=label(r);}
  hostPrivate();mpCapture('patch');mpEmit('impostor',publicState(r));
 }
 function handleHost(index,action){
  const r=round;if(!correctRoot(r))return false;
  const old=r.phase;if(!accept(r,index,action,stage(r)))return false;
  if(r.phase!==old){hostOpen=false;hostChoice=null;if(r.phase==='result'){const result=tally(r);window.WachakaSession?.impostor?.(G,r.impostor,!result.caught,result.counts);sfx(result.caught?'ok':'card');}}
  publish(r.phase!==old);return true;
 }
 function canPlay(){return !!G&&G.players.length>=3&&(!G.players.some(p=>p._mpId)||!!host);}
 function start(){
  if(!canPlay())return false;
  G.impWords=Array.isArray(G.impWords)&&G.impWords.length?G.impWords:shuf(WORDS.map((_,i)=>i+1));
  const word=G.impWords.pop(),impostor=rn(G.players.length);
  round=makeRound(G.players,G.cur,word,impostor,crypto.randomUUID());hostOpen=false;hostChoice=null;
  const r=round;
  for(const p of r.players)if(p.id){
   const digits=encode(roleCode(r,p.index));
   digits.forEach((d,i)=>{const attempt=()=>{if(round!==r||!host||r.phase!=='cards'||r.ready[p.index])return;void host.store(slot(r.id,i),p.id,d).catch(e=>{console.error('[Impostor carta privada]',e);setTimeout(attempt,1200)})};attempt();});
  }
  sfx('card');publish(true);return true;
 }
 function dispatch(row){
  const a=row.action||{};if(!groupTypes.has(a.type))return false;
  const r=round;if(!r||!host||!correctRoot(r)||row.stage!==stage(r))return true;
  const p=r.players.find(p=>p.id&&p.id===row.player_id);if(p)handleHost(p.index,a);return true;
 }
 function hostClick(e){
  const b=e.target.closest('[data-imp-action]');if(!b||!b.closest('#bx')||!correctRoot(round)||b.disabled||guest)return;
  const r=round,a=b.dataset.impAction;
  if(a==='skip'){hostOpen=false;hostChoice=null;r.phase='cancelled';publish(true);return;}
  if(a==='host-open'){handleHost(r.cur,{type:'imp-open'});return;}
  if(r.phase==='cards'){
   const p=r.players.find(p=>!p.id&&!r.ready[p.index]);if(!p)return;
   if(a==='local-reveal'){hostOpen=true;hostPrivate();}
   if(a==='local-ready'&&hostOpen){hostOpen=false;handleHost(p.index,{type:'imp-ready'});}
  }
  if(r.phase==='vote'){
   const p=r.players.find(p=>!p.id&&r.votes[p.index]===null);if(!p)return;
   if(a==='local-open-vote'){hostOpen=true;hostPrivate();}
   if(a==='select'&&hostOpen){const v=Number(b.dataset.impTarget);if(validIndex(r,v)&&v!==p.index){hostChoice=v;hostPrivate();}}
   if(a==='local-vote'&&hostOpen&&hostChoice!==null){const v=hostChoice;hostChoice=null;hostOpen=false;handleHost(p.index,{type:'imp-vote',target:v});}
  }
 }
 // El invitado lee únicamente sus dos dígitos, con su token.
 const myIndex=()=>remote?.players.find(p=>p.id===guest?.id)?.index??-1;
 function clearGuest(){
  clearTimeout(retry);clearTimeout(sendTimer);retry=null;reading=null;sendTimer=null;remote=null;privateCode=null;open=false;choice=null;pending=false;
 }
 function paintGuest(){
  const r=remote,s=privateSlot(),i=myIndex();if(!s||!correctRoot(r)||i<0)return;
  if(r.phase==='result'||r.phase==='cancelled'){s.innerHTML='';return;}
  let content='';
  const showCard=()=>privateCode===null?'<p class="imp-wait">Preparando tu carta secreta…</p>':open?roleCard(privateCode):backCard();
  if(r.phase==='cards'){
   content=showCard();
   if(privateCode!==null){
    if(r.ready[i])content+=btn(open?'Ocultar carta':'Ver mi carta','reveal')+'<p class="imp-wait">✓ Listo · esperando al grupo</p>';
    else if(open)content+=btn(pending?'Confirmando…':'Ocultar y confirmar','ready','btn pri',pending);
    else content+=btn('Ver mi carta','reveal','btn pri');
   }
  }else if(r.phase==='clues'){
   content=privateCode===null?'<p class="imp-wait">Cargando tu carta…</p>':(open?roleCard(privateCode):'')+btn(open?'Ocultar carta':'Consultar mi carta','reveal');
   if(i===r.active)content+=btn(pending?'Abriendo…':'Abrir votación','open-vote','btn pri',pending);
  }else if(r.phase==='vote'){
   if(r.voted[i])content='<p class="imp-wait imp-done">✓ Voto registrado · esperando al grupo</p>';
   else content=candidates(r,i,choice,pending)+btn(pending?'Enviando…':'Confirmar voto','vote','btn pri',pending||choice===null);
  }
  const html=`<div data-private class="imp-personal">${content}</div>`;if(s.innerHTML!==html)s.innerHTML=html;
 }
 function loadCard(id){
  if(!guest||remote?.id!==id||privateCode!==null||retry!==null||reading===id||!['cards','clues'].includes(remote.phase))return;
  const run=async()=>{
   retry=null;if(remote?.id!==id||privateCode!==null||!['cards','clues'].includes(remote.phase))return;
   reading=id;try{const value=decode(await Promise.all([guest.read(slot(id,0)),guest.read(slot(id,1))]));
    if(remote?.id!==id||!['cards','clues'].includes(remote.phase))return;
    if(value!==null&&value<=WORDS.length){privateCode=value;paintGuest();return;}
   }catch(e){console.error('[Impostor lectura privada]',e)}finally{if(reading===id)reading=null;}
   if(remote?.id===id&&['cards','clues'].includes(remote.phase))retry=setTimeout(run,400);
  };
  retry=setTimeout(run,0);
 }
 function renderGuest(d){
  if(!guest||!d||typeof d.id!=='string'||!Array.isArray(d.players)||!d.players.some(p=>p.id===guest.id))return;
  if(remote?.id!==d.id)clearGuest();
  const old=remote?.phase;remote=d;const i=myIndex();
  if(old!==d.phase||d.ready[i]&&d.phase==='cards'||d.voted[i]&&d.phase==='vote'){clearTimeout(sendTimer);pending=false;if(old!==d.phase){open=false;choice=null;}}
  if(d.phase==='result'||d.phase==='cancelled'){privateCode=null;clearTimeout(retry);retry=null;open=false;choice=null;}
  paintGuest();loadCard(d.id);
 }
 function afterPublicHTML(){
  if(!guest)return;
  if(!root()){clearGuest();return;}
  paintGuest();
 }
 async function send(a){
  if(!guest||!remote||pending)return;
  const r=remote,id=r.id,phase=r.phase;pending=true;paintGuest();
  clearTimeout(sendTimer);sendTimer=setTimeout(()=>{if(remote?.id===id&&remote.phase===phase){pending=false;paintGuest();}},4500);
  try{await guest.send(stage(r),a);}
  catch(e){if(remote?.id===id&&remote.phase===phase){clearTimeout(sendTimer);pending=false;paintGuest();say(e.message||'No se pudo enviar. Reintenta.');}}
 }
 function guestClick(e){
  const b=e.target.closest('#bx [data-imp-action]');if(!b)return false;
  e.preventDefault();e.stopImmediatePropagation();
  const r=remote,i=myIndex(),a=b.dataset.impAction;if(!guest||!correctRoot(r)||i<0||b.disabled)return true;
  if(a==='reveal'&&privateCode!==null){open=!open;paintGuest();}
  else if(a==='ready'&&r.phase==='cards'&&privateCode!==null&&open&&!r.ready[i]){open=false;void send({type:'imp-ready'});}
  else if(a==='open-vote'&&r.phase==='clues'&&i===r.active)void send({type:'imp-open'});
  else if(a==='select'&&r.phase==='vote'&&!r.voted[i]&&!pending){const v=Number(b.dataset.impTarget);if(validIndex(r,v)&&v!==i){choice=v;paintGuest();}}
  else if(a==='vote'&&r.phase==='vote'&&!r.voted[i]&&choice!==null)void send({type:'imp-vote',target:choice});
  return true;
 }
 document.addEventListener('click',hostClick);
 window.WachakaImpostor={WORDS,encode,decode,slot,stage,makeRound,publicState,roleCode,accept,tally,canPlay,start,dispatch,renderGuest,afterPublicHTML,guestClick,
  enableHost(config){host=config},enableGuest(config){guest=config},stop(){host=null;guest=null;round=null;clearGuest()}};
})();
