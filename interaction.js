/* Controles nativos del turno. El host valida y ejecuta cada acción;
   ningún invitado ejecuta las reglas ni recibe respuestas ajenas. */
(()=>{
 const q=(s,r=document)=>r.querySelector(s),qa=(s,r=document)=>[...r.querySelectorAll(s)];
 const allowed=new Set(['roll','nextTurn','freeJail','truthDare','verdict','mm','cogoteoChoice','kioChoose','kioReplace','boletoMove','boletoCancel','itemRollChoice','mugChoose','mugCancel','botChoice','carnetChoice','fuercitaWin','afterDuel','afterWin','pigPick','diezG','diezW','diezW2','v2m','takePen','penForm','savePen','penaltyPrompt','pickLucaTarget','sendLuca']);
 let host=null,guest=null,scene=null,current=null,signature='';
 let remote=null,selection=[],pending=false,textDraft='',secretTimer=null,secretValue=null;
 const actorId=i=>G?.players[i]?._mpId||null;
 const players=()=>G?.players.map((p,i)=>({index:i,id:p._mpId||null,name:p.name}))||[];
 const nameOf=b=>b.getAttribute('onclick')?.match(/^\s*([a-zA-Z]+)\s*\(/)?.[1]||'';
 const isIndex=(v,n)=>Number.isInteger(v)&&v>=0&&v<n;
 const styles=document.createElement('style');
 styles.textContent='.mp-cardback{width:104px;height:148px;margin:14px auto;display:grid;place-content:center;gap:7px;text-align:center;border:4px solid #fffdf7;outline:3px solid #231d22;border-radius:14px;background:repeating-linear-gradient(45deg,#2f6650,#2f6650 9px,#3f785e 9px,#3f785e 18px);color:#fffdf7;box-shadow:0 7px 0 #231d22,0 14px 24px #0003}.mp-cardback span{font:900 50px var(--d);line-height:1}.mp-cardback small{font:900 11px var(--d);letter-spacing:.12em}.mp-host-secret>[data-secret-face]{display:none}.mp-host-secret>.mp-cardback{display:grid}.mp-secret-wrapper:not(.mp-host-secret)>.mp-cardback{display:none}body[data-role=player] #bx button:disabled{cursor:default}body[data-role=player] #bx button:not(:disabled){cursor:pointer}body[data-role=player] #bx [data-mp-input]:disabled{opacity:.6}';
 document.head.append(styles);
 function back(){const e=document.createElement('div');e.className='mp-cardback';e.dataset.mpSecretBack='1';e.setAttribute('role','img');e.setAttribute('aria-label','Carta secreta boca abajo');e.innerHTML='<span>W</span><small>SECRETO</small>';return e}
 function privateClone(root){qa('[data-mp-secret]',root).forEach(el=>el.replaceWith(back()))}
 function getButtons(root=q('#bx')){
  if(!root||root.style.pointerEvents==='none')return [];
  return qa('button[onclick]',root).filter(b=>!b.disabled&&allowed.has(nameOf(b)));
 }
 // Marca los botones clonados con índices opacos, nunca con JS ejecutable.
 // Los invitados conservan exactamente los controles que ve el host.
 function markControls(root){
  if(root.id!=='bx')return;
  getButtons(root).forEach((b,i)=>b.dataset.mpChoice=String(i));
  const picker=q('.pkw',root);
  if(picker){
   qa('.pk[data-i]',picker).forEach(b=>b.dataset.mpPick=b.dataset.i);
   qa('button[onclick]',picker).forEach(b=>{
    const n=nameOf(b);
    if(n==='applyPick')b.dataset.mpPickAction='apply';
    if(n==='giveReset')b.dataset.mpPickAction='reset';
   });
  }
  const input=q('#nr',root);if(input){input.dataset.mpInput='1';input.removeAttribute('value');input.value='';input.disabled=true}
 }
 function describe(){
  if(!host||!G||q('#game').hidden)return null;
  const all=players(),buttons=getButtons(),picker=q('#bx .pkw'),names=buttons.map(nameOf);
  let actor=G.cur;
  if(names.includes('pigPick'))actor=G.pigQ?.[0]??actor;
  if(names.includes('cogoteoChoice'))actor=G.mugTarget??actor;
  if(names.includes('kioChoose')||names.includes('kioReplace'))actor=G.kioOffer?.owner??actor;
  if(names.some(n=>['pickLucaTarget','sendLuca'].includes(n)))actor=G.lucaCtx?.pi??actor;
  if(picker&&G.gf>=0)actor=G.gf;
  const d={scene,actor:actorId(actor),players:all,items:itemDescriptors(),secret:!!q('#bx [data-mp-secret]')};
  if(picker&&q('.pk[data-i]',picker)){
   const distribute=!!q('.gv',picker),picks=qa('.pk[data-i]',picker);
   return {...d,kind:distribute?'distribute':'select',n:Number(picker.dataset.n),excluded:picker.dataset.exclude===undefined?null:Number(picker.dataset.exclude),
    initial:picks.map(b=>distribute?Number(b.dataset.c||0):Number(b.classList.contains('on')))};
  }
  return {...d,kind:buttons.length?'choices':'wait',options:buttons.map(b=>({text:['savePen','sendLuca'].includes(nameOf(b))}))};
 }
 function beforeScene(){
  if(!host)return;scene=crypto.randomUUID();current=null;signature='';
  const secret=q('#bx [data-mp-secret]');
  if(secret&&actorId(G.cur)){
   secret.classList.add('mp-host-secret');secret.append(back());
   const reveal=document.createElement('button');reveal.type='button';reveal.className='btn';reveal.dataset.private='1';reveal.textContent='Ver carta (solo host)';
   reveal.onclick=()=>{secret.classList.toggle('mp-host-secret');reveal.textContent=secret.classList.contains('mp-host-secret')?'Ver carta (solo host)':'Ocultar carta (solo host)'};
   secret.after(reveal);
   host.store(scene,actorId(G.cur),G.mpGuessAnswer).catch(e=>console.error('[Wachaka private card]',e));
  }
 }
 function capture(){
  if(!host||!G||q('#game').hidden||!scene)return;
  const d=describe();if(!d)return;const sig=JSON.stringify(d);
  if(sig===signature)return;signature=sig;current={...d,id:crypto.randomUUID()};mpEmit('controls',current);
 }
 function authorize(d,row){
  if(!d||row.stage!==d.id||!d.players.some(p=>p.id===row.player_id))return false;
  const a=row.action||{};
  if(a.type==='item'){
   if(!isIndex(a.pi,d.players.length)||d.players[a.pi]?.id!==row.player_id||!Number.isInteger(a.index)||!Array.isArray(d.items)||!d.items.some(it=>it.pi===a.pi&&it.index===a.index&&it.key===a.key))return false;
   if(['as','desafio','luca'].includes(a.key))return isIndex(a.target,d.players.length)&&(a.key==='luca'||a.target!==a.pi)&&(a.key!=='luca'||typeof a.text==='string'&&a.text.trim().length>0&&a.text.length<=100);
   return a.target===undefined&&a.text===undefined;
  }
  if(!d.actor||row.player_id!==d.actor)return false;
  if(d.kind==='choices')return a.type==='choose'&&isIndex(a.index,d.options.length)&&(!d.options[a.index].text||(typeof a.text==='string'&&a.text.trim().length>0&&a.text.length<=100));
  if(d.kind==='select'||d.kind==='distribute'){
   if(a.type!=='pick'||!Array.isArray(a.values)||a.values.length!==d.players.length||a.values.some(v=>!Number.isInteger(v)||v<0||v>(d.kind==='distribute'?d.n:1)))return false;
   if(Number.isInteger(d.excluded)&&a.values[d.excluded]!==0)return false;
   return d.kind!=='distribute'||a.values.reduce((x,y)=>x+y,0)===d.n;
  }
  return false;
 }
 function dispatch(row){
  if(window.WachakaMoon?.dispatch(row))return;
  if(window.WachakaImpostor?.dispatch(row))return;
  if(window.WachakaProbable?.dispatch(row))return;
  if(!host||!G||!current||G.busy&&!G.itemRollGate&&!G.itemReaction?.open)return;
  if(JSON.stringify(describe())!==signature){capture();return;}
  const d=current,a=row.action||{};if(!authorize(d,row))return;
  if(a.type==='item'){if(!itemReady(a.pi,a.index,a.key))return;current=null;signature='';applyOwnItem(a.pi,a.index,a.key,a.target,a.text);capture();return;}
  if(G.itemReaction?.open)return;
  if(d.kind==='choices'){
   const b=getButtons()[a.index];if(!b||b.disabled||G.busy&&nameOf(b)!=='itemRollChoice')return;
   if(d.options[a.index].text){const input=q('#bx #nr');if(!input)return;input.value=a.text.trim()}
   current=null;signature='';b.click();capture();
  }else{
   const picker=q('#bx .pkw'),buttons=picker&&qa('.pk[data-i]',picker);if(!buttons||buttons.length!==a.values.length)return;
   if(d.kind==='distribute'){buttons.forEach((b,i)=>b.dataset.c=a.values[i]);giveSync(picker)}
   else buttons.forEach((b,i)=>setPickCount(b,a.values[i]===1?d.n:0));
   current=null;signature='';applyPick(d.n);capture();
  }
 }
 function resetGuest(){
  clearTimeout(secretTimer);secretTimer=null;secretValue=null;remote=null;selection=[];pending=false;textDraft='';
 }
 const mine=()=>!!(guest&&remote&&remote.actor===guest.id&&!pending);
 const ownItem=(pi,index,key)=>!!(guest&&remote&&!pending&&remote.players[pi]?.id===guest.id&&remote.items?.some(it=>it.pi===pi&&it.index===index&&it.key===key));
 function active(b,yes){if(!b)return;b.disabled=!yes;b.setAttribute('aria-disabled',String(!yes));b.style.cursor=yes?'pointer':'default'}
 function paintTurnItems(){
  if(guest){const plist=remote?.players||G?.players||[];const self=plist.findIndex(p=>(p.id||p._mpId)===guest.id);qa('#pls .pl').forEach((el,i)=>el.classList.toggle('mp-self',i===self));const turn=q('#bx .turnbar');if(turn){turn.classList.toggle('mp-your-turn',mine());}}
  qa('#pls [data-item-key]').forEach(b=>{const [pi,x]=b.dataset.pig!==undefined?[Number(b.dataset.pig),-1]:String(b.dataset.use||'').split(',').map(Number);active(b,ownItem(pi,x,b.dataset.itemKey))});
 }
 function paint(){
  paintTurnItems();const bx=q('#bx');if(!bx)return;
  qa('[data-mp-choice],[data-mp-pick],[data-mp-pick-action],[data-mp-input]',bx).forEach(b=>active(b,false));
  const editable=mine(),d=remote;
  if(d?.kind==='choices'){
   qa('[data-mp-choice]',bx).forEach(b=>active(b,editable&&isIndex(Number(b.dataset.mpChoice),d.options.length)));
   const input=q('[data-mp-input]',bx);if(input){input.disabled=!editable;if(editable)input.value=textDraft;}
  }else if(d&&['select','distribute'].includes(d.kind)&&editable){
   const distributed=d.kind==='distribute';
   qa('[data-mp-pick]',bx).forEach(b=>{
    const i=Number(b.dataset.mpPick);if(!isIndex(i,selection.length))return;
    if(i===d.excluded){setPickCount(b,0);return;}
    active(b,true);const count=selection[i]||0;
    setPickCount(b,distributed?count:(count?d.n:0));
   });
   const total=selection.reduce((a,b)=>a+b,0),remaining=q('.gl',bx);if(remaining)remaining.textContent=String(Math.max(0,d.n-total));
   qa('[data-mp-pick-action]',bx).forEach(b=>active(b,b.dataset.mpPickAction==='reset'||!distributed||total===d.n));
  }
  showPrivateValue();
 }
 function showPrivateValue(){
  if(secretValue===null||!guest||!remote?.secret||remote.actor!==guest.id)return;
  const b=q('#bx [data-mp-secret-back]');if(!b||b.classList.contains('ucard'))return;
  const t=document.createElement('template');t.innerHTML=unoCardV(secretValue);const e=t.content.firstElementChild;
  e.dataset.mpSecretBack='1';b.replaceWith(e);
 }
 function getSecret(d){
  if(!guest||!d.secret||d.actor!==guest.id)return;
  let delay=120;const attempt=async()=>{
   if(remote?.id!==d.id)return;
   try{const n=await guest.read(d.scene);if(remote?.id!==d.id)return;
    if(Number.isInteger(n)&&n>=1&&n<=9){secretValue=n;showPrivateValue();return;}
   }catch(e){console.error('[Wachaka private card]',e)}
   if(remote?.id===d.id){secretTimer=setTimeout(attempt,delay);delay=Math.min(400,delay*1.6)}
  };void attempt();
 }
 function beforePublicHTML(kind){
  if(kind==='scene'){closeItemChooser();resetGuest();}
  else {const input=q('#bx [data-mp-input]');if(input&&mine())textDraft=input.value;}
 }
 function afterPublicHTML(){paint();window.WachakaImpostor?.afterPublicHTML();window.WachakaMoon?.afterPublicHTML();window.WachakaProbable?.afterPublicHTML();window.WachakaSession?.dom(q('#bx'))}
 function renderGuest(d){
  if(!guest||!d||typeof d.id!=='string'||remote?.id===d.id)return;
  const priorScene=remote?.scene,priorSecret=secretValue,priorText=textDraft;
  resetGuest();remote=d;
  if(priorScene===d.scene){secretValue=priorSecret;textDraft=priorText}
  selection=(d.initial||d.players.map(()=>0)).slice();paint();if(secretValue===null)getSecret(d);
 }
 async function send(a){
  if(a.type==='item'?!ownItem(a.pi,a.index,a.key):!mine())return;
  const id=remote.id;pending=true;paint();
  try{await guest.send(id,a);if(remote?.id===id){say('Acción enviada');setTimeout(()=>{if(remote?.id===id&&pending){pending=false;paint();}},2200);}}
  catch(e){if(remote?.id===id){pending=false;paint();say(e.message||'No se pudo enviar. Reintenta.')}}
 }
 function handleGuestClick(e){
  if(window.WachakaMoon?.guestClick(e))return;
  if(window.WachakaImpostor?.guestClick(e))return;
  if(window.WachakaProbable?.guestClick(e))return;
  // Mantener la lógica del juego bloqueada en el cliente. Permitir solo
  // la selección local y el envío de una acción autorizada al host.
  const input=e.target.closest('#bx [data-mp-input]');if(input&&mine()&&!input.disabled){e.stopImmediatePropagation();return}
  e.preventDefault();e.stopImmediatePropagation();
  const item=e.target.closest('#pls [data-item-key]');
  if(item){const [pi,x]=item.dataset.pig!==undefined?[Number(item.dataset.pig),-1]:String(item.dataset.use||'').split(',').map(Number),key=item.dataset.itemKey;
   if(!item.disabled&&ownItem(pi,x,key)){
    if(['as','luca','desafio'].includes(key))showItemChooser(pi,x,key,(target,text)=>{if(!ownItem(pi,x,key)){say('El objeto ya no está disponible.');return false;}void send({type:'item',pi,index:x,key,target,...(key==='luca'?{text}: {})});return true;},remote.players);
    else void send({type:'item',pi,index:x,key});
   }return;
  }
  if(!mine())return;const d=remote,bx=q('#bx');if(!bx||!bx.contains(e.target))return;
  let b=e.target.closest('button');
  if(!b&&e.target.closest('#die'))b=qa('[data-mp-choice]',bx).find(x=>/tirar dado/i.test(x.textContent));
  if(!b||b.disabled)return;
  if(b.hasAttribute('data-mp-choice')&&d.kind==='choices'){
   const i=Number(b.dataset.mpChoice);if(!isIndex(i,d.options.length))return;
   if(d.options[i].text){textDraft=q('#bx [data-mp-input]')?.value||'';if(!textDraft.trim()){say('Escribe la penitencia primero');return}}
   void send({type:'choose',index:i,text:d.options[i].text?textDraft:''});
  }else if(['select','distribute'].includes(d.kind)){
   if(b.hasAttribute('data-mp-pick')){
    const i=Number(b.dataset.mpPick);if(!isIndex(i,selection.length))return;
    selection[i]=d.kind==='distribute'?(selection.reduce((a,b)=>a+b,0)<d.n?selection[i]+1:0):(selection[i]?0:1);paint();
   }else if(b.dataset.mpPickAction==='reset'){selection.fill(0);paint()}
   else if(b.dataset.mpPickAction==='apply')void send({type:'pick',values:[...selection]});
  }
 }
 window.WachakaInteractions={authorize,enableHost(config){host=config;window.WachakaProbable?.enableHost(config);window.WachakaImpostor?.enableHost(config);window.WachakaMoon?.enableHost(config)},enableGuest(config){guest=config;window.WachakaProbable?.enableGuest(config);window.WachakaImpostor?.enableGuest(config);window.WachakaMoon?.enableGuest(config)},beforeScene,capture,privateClone,markControls,dispatch,beforePublicHTML,afterPublicHTML,paintSide:paintTurnItems,renderGuest,handleGuestClick,stop(){closeItemChooser();resetGuest();host=null;guest=null;current=null;window.WachakaProbable?.stop();window.WachakaImpostor?.stop();window.WachakaMoon?.stop()}};
})();
