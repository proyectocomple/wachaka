/* Podcast · ¿Quién es más probable? — el host valida votos privados
   y publica únicamente el progreso y, al final, los resultados agregados. */
(()=> {
 'use strict';
 const q=s=>document.querySelector(s);
 const validIndex=(r,i)=>Number.isInteger(i)&&i>=0&&i<r.players.length;
 const stage=r=>r.id+':'+r.phase;
 function makeRound(players,cur,question,id,interactive=true){
  if(!Array.isArray(players)||players.length<1||players.length>8||!Number.isInteger(cur)||cur<0||cur>=players.length)throw Error('Votación inválida');
  return {id,active:cur,question:String(question),phase:players.length===1?'result':'vote',
   players:players.map((p,index)=>({index,id:interactive?p._mpId||null:null,name:String(p.name)})),
   votes:players.map(()=>null)};
 }
 function tally(r){
  const counts=r.players.map((_,i)=>r.votes.reduce((n,v)=>n+(v===i?1:0),0));
  const max=Math.max(...counts);
  const top=max>0?counts.flatMap((n,i)=>n===max?[i]:[]):[];
  return {counts,top,winner:top.length===1?top[0]:null};
 }
 // Public journal never carries a per-voter choice, including the final state.
 function publicState(r){
  const result={id:r.id,active:r.active,phase:r.phase,question:r.question,players:r.players.map(p=>({...p})),voted:r.votes.map(v=>v!==null)};
  if(r.phase==='result')Object.assign(result,tally(r));
  return result;
 }
 function accept(r,index,action,st){
  if(!r||r.phase!=='vote'||st!==stage(r)||!validIndex(r,index)||r.votes[index]!==null||!action||action.type!=='probable-vote'||!validIndex(r,action.target)||action.target===index)return false;
  r.votes[index]=action.target;
  if(r.votes.every(v=>v!==null))r.phase='result';
  return true;
 }
 let host=null,guest=null,round=null,remote=null,choice=null,pending=false,sendTimer=null,hostOpen=false,hostChoice=null;
 const root=()=>q('#bx [data-prob-round]');
 const privateSlot=()=>root()?.querySelector('[data-prob-slot]');
 const correctRoot=r=>!!r&&root()?.dataset.probRound===r.id&&root()?.dataset.probPhase===r.phase;
 const active=()=>{const r=guest?remote:round;return correctRoot(r)&&r.phase==='vote';};
 const count=r=>r.votes?r.votes.filter(v=>v!==null).length:r.voted.filter(Boolean).length;
 const unit=n=>window.WachakaSession?.unit?.(n)||n+(n===1?' sorbo':' sorbos');
 const btn=(label,k,disabled=false)=>`<button type="button" class="btn pri prob-submit" data-prob-action="${k}"${disabled?' disabled':''}>${esc(label)}</button>`;
 const avatar=(i,h)=>avx(G.players[i],h);
 function progress(r){
  const total=r.players.length,n=count(r);
  return `<div class="prob-progress" role="status"><span><b>${n}/${total}</b> votos recibidos</span><div class="prob-track" role="progressbar" aria-label="Votos recibidos" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${n}"><i style="width:${n/total*100}%"></i></div></div>`;
 }
 function candidates(r,index,selected,locked){
  return `<div class="prob-candidates" role="group" aria-label="¿Por quién votas?">${r.players.filter(p=>p.index!==index).map(p=>`<button type="button" class="prob-candidate${selected===p.index?' on':''}" data-prob-action="select" data-prob-target="${p.index}" aria-pressed="${selected===p.index}" aria-label="Votar por ${esc(p.name)}"${locked?' disabled':''}><span class="prob-char">${avatar(p.index,95)}</span><span class="prob-name">${esc(p.name)}</span></button>`).join('')}</div>`;
 }
 function resultHTML(r){
  const t=tally(r),max=Math.max(1,...t.counts),solo=r.players.length===1;
  const heading=solo?'¡Necesitan otra persona!':t.winner===null?'¡Empate!':esc(r.players[t.winner].name);
  const sub=solo?'La votación necesita al menos dos jugadores.':t.winner===null?'Nadie recibe puntos ni sorbos.':`Recibe <b>${esc(unit(2))}</b> · ${t.counts[t.winner]} ${t.counts[t.winner]===1?'voto':'votos'}`;
  const order=r.players.slice().sort((a,b)=>t.counts[b.index]-t.counts[a.index]||a.index-b.index);
  return `<div class="prob-result" aria-live="polite"><small>${solo?'PODCAST':t.winner===null?'VOTACIÓN EMPATADA':'MÁS VOTADO'}</small>${t.winner===null?'':`<div class="prob-winner">${avatar(t.winner,112)}</div>`}<h3>${heading}</h3><p>${sub}</p></div>${solo?'':`<div class="prob-tally" aria-label="Resultados de la votación">${order.map(p=>`<div class="prob-row${t.top.includes(p.index)?' top':''}"><span class="prob-thumb">${avatar(p.index,46)}</span><div class="prob-row-main"><span class="prob-row-name">${esc(p.name)}</span><div class="prob-result-track"><i style="--prob-share:${t.counts[p.index]/max*100}%"></i></div></div><b>${t.counts[p.index]}</b></div>`).join('')}</div>`}`;
 }
 function publicHTML(r){
  const result=r.phase==='result';
  return frame('podcast',`<section class="prob" data-prob-round="${esc(r.id)}" data-prob-phase="${r.phase}"><header class="prob-heading"><small>¿QUIÉN ES MÁS PROBABLE QUE…?</small><h3>${esc(r.question)}?</h3></header>${result?resultHTML(r):'<p class="prob-instructions">Cada persona elige en secreto. Los votos aparecen juntos al final.</p><div data-prob-progress>'+progress(r)+'</div><div data-prob-slot></div>'}</section>`)+(result?nb:'');
 }
 function hostPrivate(){
  const r=round,s=privateSlot();if(!s||!correctRoot(r)||r.phase!=='vote')return;
  const p=r.players.find(p=>!p.id&&r.votes[p.index]===null);
  let content;
  if(!p)content='<p class="prob-wait">Esperando los votos…</p>';
  else if(!hostOpen)content=`<p class="prob-pass">Pasa el dispositivo a <b>${esc(p.name)}</b>.</p>`+btn('Votar en privado','local-open');
  else content=`<p class="prob-pass">Voto privado de <b>${esc(p.name)}</b>.</p>`+candidates(r,p.index,hostChoice,false)+btn('Confirmar voto','local-vote',hostChoice===null);
  const html=`<div data-private class="prob-local">${content}</div>`;
  if(s.innerHTML!==html)s.innerHTML=html;
 }
 function publish(full){
  const r=round;if(!r)return;
  if(full)show(publicHTML(r));
  else {const p=root()?.querySelector('[data-prob-progress]');if(p)p.innerHTML=progress(r);}
  hostPrivate();
  // mpCapture clone strips every data-private element (never a vote in HTML).
  mpCapture('patch');mpEmit('probable',publicState(r));
 }
 function finish(r){
  const t=tally(r);
  t.counts.forEach((n,i)=>window.WachakaSession?.record?.('vote',i,n));
  if(t.winner!==null){drink(G.players[t.winner],2,{why:'Quién es más probable'});sfx('ok');}
  else sfx('card');
 }
 function handleHost(index,action){
  const r=round;if(!correctRoot(r))return false;
  if(!accept(r,index,action,stage(r)))return false;
  const done=r.phase==='result';
  // The device handing off its ballot is reset by hostClick, not by a
  // different remote player voting while the local user is choosing.
  if(done){hostOpen=false;hostChoice=null;finish(r);}
  publish(done);
  return true;
 }
 function start(question){
  if(!G||!Array.isArray(G.players)||!G.players.length)return false;
  round=makeRound(G.players,G.cur,question,crypto.randomUUID(),!!host);
  hostOpen=false;hostChoice=null;
  sfx('card');publish(true);return true;
 }
 function dispatch(row){
  const a=row?.action;if(a?.type!=='probable-vote')return false;
  const r=round;if(!r||!host||!correctRoot(r)||row.stage!==stage(r))return true;
  const p=r.players.find(p=>p.id&&p.id===row.player_id);
  if(p)handleHost(p.index,a);
  return true;
 }
 function hostClick(e){
  const b=e.target.closest?.('#bx [data-prob-action]');
  if(!b||!correctRoot(round)||round.phase!=='vote'||b.disabled||guest)return;
  e.preventDefault();
  const p=round.players.find(p=>!p.id&&round.votes[p.index]===null);
  if(!p)return;
  if(b.dataset.probAction==='local-open'){hostOpen=true;hostChoice=null;hostPrivate();}
  else if(b.dataset.probAction==='select'&&hostOpen){const idx=Number(b.dataset.probTarget);if(validIndex(round,idx)&&idx!==p.index){hostChoice=idx;hostPrivate();}}
  else if(b.dataset.probAction==='local-vote'&&hostOpen&&hostChoice!==null){
   const target=hostChoice;hostOpen=false;hostChoice=null;handleHost(p.index,{type:'probable-vote',target});
  }
 }
 const ownIndex=()=>remote?.players.find(p=>p.id===guest?.id)?.index??-1;
 function clearGuest(){
  clearTimeout(sendTimer);sendTimer=null;remote=null;choice=null;pending=false;
 }
 function paintGuest(){
  const r=remote,s=privateSlot(),i=ownIndex();
  if(!s||!correctRoot(r)||i<0)return;
  if(r.phase==='result'){s.innerHTML='';return;}
  let content;
  if(r.voted[i])content='<p class="prob-wait prob-done"><b>✓ Voto registrado</b><br>Esperando al resto de la mesa.</p>';
  else content=candidates(r,i,choice,pending)+btn(pending?'Enviando…':'Confirmar voto','vote',pending||choice===null);
  const html=`<div data-private class="prob-personal">${content}</div>`;
  if(s.innerHTML!==html)s.innerHTML=html;
 }
 function renderGuest(d){
  if(!guest||!d||typeof d.id!=='string'||!Array.isArray(d.players)||!Array.isArray(d.voted)||!d.players.some(p=>p.id===guest.id))return;
  if(remote?.id!==d.id)clearGuest();
  const old=remote?.phase;remote=d;
  if(old!==d.phase||d.phase!=='vote'||d.voted[ownIndex()]){
   clearTimeout(sendTimer);sendTimer=null;pending=false;choice=null;
  }
  paintGuest();
 }
 function afterPublicHTML(){
  if(!guest)return;
  if(!root()){clearGuest();return;}
  paintGuest();
 }
 async function send(){
  const r=remote,i=ownIndex();
  if(!guest||!correctRoot(r)||r.phase!=='vote'||i<0||r.voted[i]||pending||!validIndex(r,choice)||choice===i)return;
  const id=r.id;pending=true;paintGuest();
  clearTimeout(sendTimer);
  sendTimer=setTimeout(()=>{if(remote?.id===id&&remote.phase==='vote'&&!remote.voted[ownIndex()]){pending=false;paintGuest();}},5000);
  // Nonempty opaque text also blocks the legacy fast-action channel.
  // The selected candidate travels only with authenticated action RPC.
  try{await guest.send(stage(r),{type:'probable-vote',target:choice,text:'privado'});}
  catch(e){if(remote?.id===id&&remote.phase==='vote'&&!remote.voted[ownIndex()]){clearTimeout(sendTimer);sendTimer=null;pending=false;paintGuest();say(e.message||'No se pudo enviar. Reintenta.');}}
 }
 function guestClick(e){
  const b=e.target.closest?.('#bx [data-prob-action]');if(!b)return false;
  e.preventDefault();e.stopImmediatePropagation();
  const r=remote,i=ownIndex();
  if(!guest||!correctRoot(r)||r.phase!=='vote'||i<0||r.voted[i]||pending||b.disabled)return true;
  if(b.dataset.probAction==='select'){
   const v=Number(b.dataset.probTarget);if(validIndex(r,v)&&v!==i){choice=v;paintGuest();}
  }else if(b.dataset.probAction==='vote'&&choice!==null)void send();
  return true;
 }
 document.addEventListener('click',hostClick);
 window.WachakaProbable={makeRound,tally,publicState,accept,stage,active,start,dispatch,renderGuest,afterPublicHTML,guestClick,
  enableHost(config){host=config},enableGuest(config){guest=config},stop(){host=null;guest=null;round=null;hostOpen=false;hostChoice=null;clearGuest()}};
})();
