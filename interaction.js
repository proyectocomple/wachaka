/* Wachaka v3: permisos de turno, votos y cartas privadas.
   El invitado solicita; solamente el host ejecuta las reglas del juego.
   Los nombres de funciones NO viajan por la red, ni se evalúa texto recibido. */
(()=>{
 const q=(s,r=document)=>r.querySelector(s),qa=(s,r=document)=>[...r.querySelectorAll(s)];
 let host=null,guest=null,scene=null,current=null,signature='',votes=new Map(),lie=null;
 let localUI=null,localDesc=null,localChoice=[],localSent=false,secretTimer=null,secretValue=null,secretScene=null;
 const actorId=i=>G?.players[i]?._mpId||null;
 const players=()=>G?.players.map((p,i)=>({index:i,id:p._mpId||null,name:p.name}))||[];
 const makeId=()=>crypto.randomUUID();
 const enabled=()=>!!host;
 const back=()=>{const e=document.createElement('div');e.className='mp-cardback';e.dataset.mpSecretBack='1';e.setAttribute('role','img');e.setAttribute('aria-label','Carta secreta boca abajo');e.innerHTML='<span>W</span><small>SECRETO</small>';return e};
 const styles=document.createElement('style');
 styles.textContent='.mp-cardback{width:104px;height:148px;margin:14px auto;display:grid;place-content:center;gap:7px;text-align:center;border:4px solid #fffdf7;outline:3px solid #231d22;border-radius:14px;background:repeating-linear-gradient(45deg,#2f6650,#2f6650 9px,#3f785e 9px,#3f785e 18px);color:#fffdf7;box-shadow:0 7px 0 #231d22,0 14px 24px #0003}.mp-cardback span{font:900 50px var(--d);line-height:1}.mp-cardback small{font:900 11px var(--d);letter-spacing:.12em}.mp-host-secret>[data-secret-face]{display:none}.mp-host-secret>.mp-cardback{display:grid}.mp-secret-wrapper:not(.mp-host-secret)>.mp-cardback{display:none}.mp-interaction{padding:12px;margin-top:12px;border:2px solid var(--ln);border-radius:14px;background:var(--sf);display:grid;gap:8px}.mp-interaction h3{margin:0;font-size:16px}.mp-interaction .btn{min-height:42px}.mp-interaction .mp-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:7px}.mp-interaction .btn.selected{outline:3px solid var(--ac);background:#f7cb45;color:#231d22}.mp-interaction small{opacity:.8}.mp-interaction .mp-result{font-weight:700}.mp-interaction input{width:100%}body.mp-interactive-ready #bx button[aria-disabled=true]:not(.pk){display:none}body.mp-interactive-ready #bx .pkw small{opacity:.8}';
 document.head.append(styles);
 function privateClone(root){
  qa('[data-mp-secret]',root).forEach(el=>el.replaceWith(back()));
 }
 function activeIndex(actions){
  if(actions.some(n=>n==='pigPick'))return G.pigQ?.[0]??G.cur;
  if(actions.some(n=>['pickLucaTarget','sendLuca'].includes(n)))return G.lucaCtx?.pi??G.cur;
  if(G.gf>=0&&actions.some(n=>n==='applyPick'))return G.gf;
  return G.cur;
 }
 const allowed=new Set(['roll','nextTurn','freeJail','truthDare','verdict','mm','cogoteoChoice','botChoice','carnetChoice','fuercitaWin','afterDuel','afterWin','pigPick','diezG','diezW','diezW2','v2m','takePen','penForm','savePen','penaltyPrompt','pickLucaTarget','sendLuca']);
 const nameOf=b=>b.getAttribute('onclick')?.match(/^\s*([a-zA-Z]+)\s*\(/)?.[1]||'';
 function getButtons(){if(q('#bx').style.pointerEvents==='none')return [];return qa('#bx button[onclick]').filter(b=>allowed.has(nameOf(b))&&!b.disabled)}
 function describe(){
  if(!host||!G||q('#game').hidden)return null;
  const buttons=getButtons(),actions=buttons.map(nameOf),all=players(),members=all.filter(p=>p.id).map(p=>p.id);
  const curr=G.cur,owner=actorId(activeIndex(actions)),secret=q('#bx [data-mp-secret]'),truth=q('#bx [data-mp-truth]'),picker=q('#bx .pkw');
  const d={scene,actor:owner,players:all,members};
  if(secret)return {...d,kind:'guess',actor:actorId(curr),members:members.filter(id=>id!==actorId(curr)),options:[1,2,3,4,5,6,7,8,9]};
  if(truth)return {...d,kind:'truth',actor:actorId(curr),members:members.filter(id=>id!==actorId(curr)),options:[1,2,3]};
  if(actions.includes('takePen')){
   return {...d,kind:'penalty',options:buttons.filter(b=>nameOf(b)==='takePen').map((b,i)=>({id:i,label:b.textContent.trim()}))};
  }
  if(picker&&q('.pk',picker)){
   const n=Number(picker.dataset.n),mode=picker.dataset.mpMode|| (q('.gv',picker)?'distribute':'select');
   return {...d,kind:mode,n,actor:actorId(G.gf>=0?G.gf:curr)};
  }
  if(!buttons.length)return {...d,kind:'wait'};
  const options=buttons.map((b,i)=>({id:i,label:b.getAttribute('aria-label')||b.textContent.trim(),text:['savePen','sendLuca'].includes(nameOf(b))}));
  return {...d,kind:'choices',options};
 }
 function hostPanel(){
  if(!current)return;q('#mp-host-votes')?.remove();
  if(!['vote','self','penalty','guess','truth'].includes(current.kind))return;
  const e=document.createElement('section');e.id='mp-host-votes';e.dataset.private='1';e.className='mp-interaction';
  const title=document.createElement('h3');title.textContent=current.kind==='guess'?'Adivinanzas desde celulares':current.kind==='truth'?'2 verdades y 1 mentira':'Respuestas del grupo';e.append(title);
  const count=document.createElement('small');count.textContent=votes.size+' de '+current.members.length+' respuestas recibidas';e.append(count);
  if(current.kind==='truth'&&!current.actor){
   const hint=document.createElement('small');hint.textContent='Jugador local: marca en secreto el número de la mentira.';e.append(hint);
   const list=document.createElement('div');list.className='mp-options';
   for(let n=1;n<=3;n++){const b=button(String(n),()=>{lie=n;hostPanel()});b.classList.toggle('selected',lie===n);list.append(b)}
   e.append(list);
  }
  if(current.kind==='truth'&&current.actor&&lie===null){const n=document.createElement('small');n.textContent='El jugador del turno debe marcar su mentira en su celular.';e.append(n)}
  const apply=button(current.kind==='guess'||current.kind==='truth'?'Resolver respuestas':'Aplicar respuestas',()=>resolveVotes());apply.classList.add('pri');apply.disabled=votes.size===0||(current.kind==='truth'&&lie===null);e.append(apply);
  const hint=document.createElement('small');hint.textContent='Puedes moderar el resultado manualmente con los controles originales.';e.append(hint);
  q('#bx').append(e);
 }
 function beforeScene(){
  if(!host)return;scene=makeId();current=null;signature='';votes=new Map();lie=null;
  const secret=q('#bx [data-mp-secret]');
  if(secret&&actorId(G.cur)){
   secret.classList.add('mp-host-secret');
   const b=back();secret.append(b);
   const reveal=button('Ver carta (solo host)',()=>{secret.classList.toggle('mp-host-secret');reveal.textContent=secret.classList.contains('mp-host-secret')?'Ver carta (solo host)':'Ocultar carta (solo host)'});
   reveal.dataset.private='1';secret.after(reveal);
   host.store(scene,actorId(G.cur),G.mpGuessAnswer).catch(e=>console.error('[Wachaka private card]',e));
  }
 }
 function capture(){
  if(!host||!G||q('#game').hidden||!scene)return;
  const desc=describe();if(!desc)return;
  const sig=JSON.stringify(desc);
  if(sig===signature)return;
  signature=sig;current={...desc,id:makeId()};votes=new Map();
  mpEmit('controls',current);hostPanel();
 }
 const validIndex=(v,max)=>Number.isInteger(v)&&v>=0&&v<max;
 function authorize(d,row,alreadyVoted=false,lieSet=false){
  if(!d||row.stage!==d.id||!d.players.some(p=>p.id===row.player_id))return false;
  const a=row.action||{},id=row.player_id,v=a.value;
  if(d.kind==='truth'&&a.type==='lie')return id===d.actor&&!lieSet&&[1,2,3].includes(v);
  if(['vote','self','penalty','guess','truth'].includes(d.kind)){
   if(a.type!=='vote'||!d.members.includes(id)||alreadyVoted)return false;
   return d.kind==='vote'?validIndex(v,d.players.length):d.kind==='self'||d.kind==='penalty'?[0,1].includes(v):d.kind==='guess'?Number.isInteger(v)&&v>=1&&v<=9:[1,2,3].includes(v);
  }
  if(!d.actor||id!==d.actor)return false;
  if(d.kind==='choices')return a.type==='choose'&&validIndex(a.index,d.options.length)&&(!d.options[a.index].text||(typeof a.text==='string'&&a.text.trim().length>0&&a.text.length<=100));
  if(['select','distribute'].includes(d.kind)){
   if(a.type!=='pick'||!Array.isArray(a.values)||a.values.length!==d.players.length||a.values.some(x=>!Number.isInteger(x)||x<0||x>(d.kind==='distribute'?d.n:1)))return false;
   return d.kind!=='distribute'||a.values.reduce((x,y)=>x+y,0)===d.n;
  }
  return false;
 }
 function resolveVotes(){
  if(!current||!G)return;
  const d=current,vals=[...votes.entries()];
  if(!vals.length)return;
  // Manual moderation stays available; ties in a rule vote require a host decision.
  if(d.kind==='guess'){
   const n=G.mpGuessAnswer;
   const winner=vals.find(([,v])=>v===n);
   const i=winner?G.players.findIndex(p=>p._mpId===winner[0]):-1;
   if(i>=0)diezW(i);else diezG(0);
  }else if(d.kind==='truth'){
   if(lie===null)return;
   const counts=[0,0,0];for(const [,v] of vals)counts[v-1]++;
   v2m(counts[lie-1]>0&&counts[lie-1]===Math.max(...counts));
  }else if(d.kind==='penalty'){
   const c=[0,0];for(const [,v] of vals)c[v]++;
   if(c[0]===c[1]){say('Empate en la votación: decide el host');return}
   takePen(c[1]>c[0]?1:0);
  }else if(d.kind==='vote'||d.kind==='self'){
   const picker=q('#bx .pkw');if(!picker)return;
   const counts=Array(G.players.length).fill(0);
   if(d.kind==='vote')for(const [,v] of vals)counts[v]++;
   const max=Math.max(...counts);
   qa('.pk',picker).forEach(b=>{
    const i=Number(b.dataset.i),id=actorId(i);
    if(d.kind==='vote')b.classList.toggle('on',max>0&&counts[i]===max);
    else if(votes.has(id))b.classList.toggle('on',votes.get(id)===1);
   });
   applyPick(d.n);capture();
  }
 }
 function dispatch(row){
  if(!host||!G||!current)return;
  if(JSON.stringify(describe())!==signature){capture();return;}
  const d=current,a=row.action||{},id=row.player_id;
  if(!authorize(d,row,votes.has(id),lie!==null))return;
  if(d.kind==='truth'&&a.type==='lie'&&id===d.actor&&[1,2,3].includes(a.value)){
   if(lie===null)lie=a.value;hostPanel();return;
  }
  if(['vote','self','penalty','guess','truth'].includes(d.kind)){
   if(a.type!=='vote'||!d.members.includes(id)||votes.has(id))return;
   const v=a.value,ok=d.kind==='vote'?validIndex(v,G.players.length):d.kind==='self'||d.kind==='penalty'?[0,1].includes(v):d.kind==='guess'?Number.isInteger(v)&&v>=1&&v<=9:[1,2,3].includes(v);
   if(!ok)return;votes.set(id,v);hostPanel();return;
  }
  if(!d.actor||id!==d.actor||G.busy)return;
  if(d.kind==='choices'&&a.type==='choose'&&validIndex(a.index,d.options.length)){
   const b=getButtons()[a.index];if(!b||b.disabled)return;
   const opt=d.options[a.index];
   if(opt.text){
    const input=q('#bx #nr');if(!input||typeof a.text!=='string'||!a.text.trim()||a.text.length>100)return;
    input.value=a.text.trim();
   }
   // Invalidate before click: a duplicate request cannot trigger another action.
   current=null;signature='';b.click();capture();
  }else if(['select','distribute'].includes(d.kind)&&a.type==='pick'&&Array.isArray(a.values)){
   const picker=q('#bx .pkw'),buttons=picker&&qa('.pk',picker);if(!buttons||a.values.length!==buttons.length)return;
   if(a.values.some(v=>!Number.isInteger(v)||v<0||v>(d.kind==='distribute'?d.n:1)))return;
   if(d.kind==='distribute'&&a.values.reduce((x,y)=>x+y,0)!==d.n)return;
   if(d.kind==='distribute'){buttons.forEach((b,i)=>b.dataset.c=a.values[i]);giveSync(picker)}
   else buttons.forEach((b,i)=>b.classList.toggle('on',a.values[i]===1));
   current=null;signature='';applyPick(d.n);capture();
  }
 }
 function button(label,fn){const b=document.createElement('button');b.type='button';b.className='btn';b.textContent=label;b.addEventListener('click',fn);return b}
 function resetGuest(){
  clearTimeout(secretTimer);secretTimer=null;secretValue=null;secretScene=null;
  localUI?.remove();localUI=null;localDesc=null;localChoice=[];localSent=false;
 }
 function beforePublicHTML(kind){
  if(kind==='scene'){resetGuest();return;}
  localUI?.remove();
 }
 function afterPublicHTML(kind){
  if(kind==='patch'&&localUI){q('#bx').append(localUI);showPrivateValue();}
 }
 function showPrivateValue(){
  if(!secretValue||!guest||!localDesc||localDesc.scene!==secretScene||localDesc.actor!==guest.id)return;
  const b=q('#bx [data-mp-secret-back]');if(!b)return;
  const t=document.createElement('template');t.innerHTML=unoCardV(secretValue);const e=t.content.firstElementChild;
  e.dataset.mpSecretBack='1';b.replaceWith(e);
 }
 async function getSecret(d){
  if(!guest||d.kind!=='guess'||d.actor!==guest.id)return;
  clearTimeout(secretTimer);secretScene=d.scene;
  const attempt=async()=>{
   if(localDesc?.scene!==d.scene||secretScene!==d.scene)return;
   try{
    const n=await guest.read(d.scene);
    if(localDesc?.scene!==d.scene)return;
    if(Number.isInteger(n)&&n>=1&&n<=9){secretValue=n;showPrivateValue();return;}
   }catch(e){console.error('[Wachaka private card]',e);}
   if(localDesc?.scene===d.scene)secretTimer=setTimeout(attempt,500);
  };void attempt();
 }
 function renderGuest(d){
  if(!guest||!d||typeof d.id!=='string')return;
  if(localDesc?.id===d.id)return;
  resetGuest();localDesc=d;
  const group=['vote','self','penalty','guess','truth'].includes(d.kind);
  const mine=d.actor===guest.id,canVote=d.members?.includes(guest.id);
  const e=document.createElement('section');e.id='mp-guest-controls';e.className='mp-interaction';localUI=e;
  const title=document.createElement('h3');title.textContent='Desde tu celular';e.append(title);
  const note=document.createElement('small');note.textContent='';e.append(note);
  const box=document.createElement('div');box.className='mp-options';e.append(box);
  const result=document.createElement('div');result.className='mp-result';result.setAttribute('aria-live','polite');e.append(result);
  const send=async(action)=>{
   if(localSent||localDesc?.id!==d.id)return;localSent=true;qa('button',e).forEach(b=>b.disabled=true);
   try{await guest.send(d.id,action);if(localDesc?.id===d.id)result.textContent='Enviado ✓ Esperando al host…'}
   catch(err){if(localDesc?.id===d.id){localSent=false;result.textContent=err.message||'No se pudo enviar. Reintenta.';qa('button',e).forEach(b=>b.disabled=false);}}
  };
  if(d.kind==='guess'&&mine){note.textContent='Mira tu carta en secreto y plantea el «Es un 10 pero…». Los demás ven el reverso.';getSecret(d);}
  else if(d.kind==='truth'&&mine){note.textContent='Diles tus tres frases y marca en secreto cuál es la mentira.';[1,2,3].forEach(v=>box.append(button(String(v),()=>send({type:'lie',value:v}))))}
  else if(group&&canVote){
   note.textContent=d.kind==='guess'?'¿Qué número crees que tiene?':d.kind==='truth'?'¿Cuál de las tres frases es mentira?':d.kind==='vote'?'Vota por un jugador.':d.kind==='self'?'Indica si te corresponde.':'Vota por la regla o penitencia.';
   const opts=d.kind==='vote'?d.players.map(p=>({id:p.index,label:p.name})):d.kind==='self'?[{id:1,label:'Sí, me toca'},{id:0,label:'No, no me toca'}]:d.kind==='penalty'?d.options:d.options.map(v=>({id:v,label:String(v)}));
   opts.forEach(o=>box.append(button(o.label,()=>send({type:'vote',value:o.id}))));
  }else if(mine&&d.kind==='choices'){
   note.textContent='Es tu turno. Elige qué hacer.';
   let input=null;
   if(d.options.some(o=>o.text)){input=document.createElement('input');input.maxLength=100;input.placeholder='Escribe la penitencia';input.setAttribute('aria-label','Penitencia');e.insertBefore(input,box)}
   d.options.forEach(o=>box.append(button(o.label,()=>{if(o.text&&!input?.value.trim()){result.textContent='Escribe una penitencia.';return}void send({type:'choose',index:o.id,text:input?.value||''})})));
  }else if(mine&&['select','distribute'].includes(d.kind)){
   const split=d.kind==='distribute';localChoice=d.players.map(()=>0);
   note.textContent=split?'Reparte '+d.n+' sorbos. Toca varias veces para asignar más.':'Selecciona a quiénes corresponde.';
   const buttons=d.players.map(p=>button(p.name,()=>{
    if(split){const total=localChoice.reduce((a,b)=>a+b,0);localChoice[p.index]=total<d.n?localChoice[p.index]+1:0}
    else localChoice[p.index]=localChoice[p.index]?0:1;
    paint();
   }));
   const apply=button('Confirmar',()=>send({type:'pick',values:[...localChoice]}));apply.classList.add('pri');
   function paint(){buttons.forEach((b,i)=>{b.textContent=d.players[i].name+(localChoice[i]?(split?' ×'+localChoice[i]:' ✓'):'');b.classList.toggle('selected',!!localChoice[i])});apply.disabled=split&&localChoice.reduce((a,b)=>a+b,0)!==d.n}
   box.append(...buttons);e.append(button('Limpiar',()=>{localChoice.fill(0);paint()}),apply);paint();
  }else note.textContent='Esperando la elección del jugador del turno o del host.';
  q('#bx').append(e);syncSheet();
 }
 window.WachakaInteractions={authorize,enableHost(config){host=config},enableGuest(config){guest=config;document.body.classList.add('mp-interactive-ready')},beforeScene,capture,privateClone,dispatch,beforePublicHTML,afterPublicHTML,renderGuest,
  stop(){resetGuest();host=null;guest=null;current=null}};
})();
