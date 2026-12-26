(()=>{
 const MODES=window.WachakaMoonModes=window.WachakaMoonModes||{};
 const WORDS=['Completo','Sopaipilla','Gato','Cactus','Pelota','Avión','Mochila','Paraguas','Dinosaurio','Pera','Chanchito','Helado','Queso','Galleta','Micrófono','Taza','Pez','Parrilla','Bicicleta','Piano','Faro','Globo','Reloj','Lentes','Guitarra','Caracol','Cangrejo','Bote','Zapatilla','Pizza','Luna','Pingüino','Martillo','Corona','Botella','Dado'];
 const norm=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[^a-z0-9]/g,'');
 const aliases={completo:['hotdog','pancho'],chanchito:['chancho','cerdo'],pez:['pescado'],lentes:['anteojos','gafas'],bote:['barco'],zapatilla:['zapatillas'],sopaipilla:['sopaipillas'],galleta:['galletas']};
 const valid=(i,s)=>Number.isInteger(i)&&i>=0&&i<s.correct.length;
 function scores(s,ctx){const out=s.points.slice();out[s.drawer]=Math.round(100*s.correct.filter(Boolean).length/Math.max(1,ctx.n-1));return out;}
 function init(ctx){return {drawer:Math.min(ctx.n-1,Math.floor(ctx.random()*ctx.n)),word:1+Math.min(WORDS.length-1,Math.floor(ctx.random()*WORDS.length)),strokes:[],correct:Array(ctx.n).fill(false),points:Array(ctx.n).fill(0),lastGuess:Array(ctx.n).fill(-10000),attempts:Array(ctx.n).fill(0),revision:0,lastStroke:-10000,strokeCredit:40,strokeTime:0,lastClear:-10000};}
 function input(s,i,a,t,ctx){
  if(!valid(i,s)||!a||!Number.isFinite(t)||t<0||t>=ctx.duration)return false;
  if(i===s.drawer){
   if((a.k==='clear'||a.k==='undo')&&t-s.lastClear>=400&&s.strokes.length){
    if(a.k==='clear')s.strokes=[];else{let j=s.strokes.length-1;while(j>0&&!s.strokes[j][2])j--;s.strokes.splice(j);}
    s.revision++;s.lastClear=t;s.lastStroke=-10000;return true;
   }
   if(a.k!=='stroke'||!Array.isArray(a.v)||a.v.length!==3)return false;
   const [x,y,begin]=a.v;
   if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>1000||y<0||y>1000||![0,1,false,true].includes(begin)||s.strokes.length>=420)return false;
   s.strokeCredit=Math.min(40,s.strokeCredit+Math.max(0,t-s.strokeTime)*0.024);s.strokeTime=t;
   if(s.strokeCredit<1)return false;
   const q=s.strokes.at(-1),b=!q||begin?1:0,X=Math.round(x),Y=Math.round(y);
   if(q&&!b&&Math.hypot(X-q[0],Y-q[1])<4)return false;
   s.strokeCredit--;s.strokes.push([X,Y,b]);s.lastStroke=t;return true;
  }
  if(a.k!=='guess'||typeof a.v!=='string'||!a.v.trim()||a.v.length>50||s.correct[i]||t-s.lastGuess[i]<600)return false;
  s.lastGuess[i]=t;s.attempts[i]++;
  const key=norm(WORDS[s.word-1]),guess=norm(a.v);
  if(guess!==key&&!(aliases[key]||[]).includes(guess))return false;
  s.correct[i]=true;s.points[i]=Math.round(70+30*Math.max(0,1-t/ctx.duration));return true;
 }
 function snapshot(s,t,ctx){return {drawer:s.drawer,strokes:s.strokes.map(p=>p.slice()),correct:s.correct.slice(),points:scores(s,ctx),revision:s.revision,lastStroke:s.lastStroke,attempts:s.attempts.slice(),seconds:Math.max(0,Math.ceil((ctx.duration-t)/1000))};}
 const pos=(x,y)=>[(133+x*.478).toFixed(1),(42+y*.229).toFixed(1)];
 function ink(strokes){return strokes.map(([x,y,b],i)=>{const [X,Y]=pos(x,y);return b||i===0?'M '+X+' '+Y+' l .01 0':'L '+X+' '+Y;}).join(' ');}
 function render(v,t,H){
  const guessers=Array.from({length:H.n},(_,i)=>i).filter(i=>i!==v.drawer),last=v.strokes.at(-1);
  return '<rect width="640" height="360" rx="12" fill="#25263D"/><path d="M0 280H640V360H0Z" fill="#303149"/><text x="132" y="22" fill="#E8D6AE" font-size="12" font-weight="900" letter-spacing="1">PIZARRA DEL CARRETE</text><text x="570" y="22" fill="#7ED7A8" font-size="12" font-weight="900" text-anchor="end">'+v.correct.filter(Boolean).length+'/'+(H.n-1)+' ACIERTOS</text><rect x="124" y="32" width="496" height="249" rx="14" fill="#1A192B" opacity=".75"/><rect x="128" y="36" width="488" height="240" rx="12" fill="#FFF1D8" stroke="#AE824B" stroke-width="4"/><rect x="133" y="42" width="478" height="229" rx="6" fill="#F8EEDC"/><path d="'+ink(v.strokes)+'" fill="none" stroke="#363046" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>'+
   (last&&t-v.lastStroke<650?'<circle cx="'+pos(last[0],last[1])[0]+'" cy="'+pos(last[0],last[1])[1]+'" r="5" fill="#E2A545" stroke="#FFF7D8" stroke-width="2"/>':'')+
   '<rect x="16" y="53" width="96" height="28" rx="14" fill="#E6A845"/><text x="64" y="72" fill="#29243A" font-size="12" font-weight="900" text-anchor="middle">DIBUJANTE</text><ellipse cx="64" cy="240" rx="36" ry="9" fill="#17182C" opacity=".6"/>'+H.avatar(v.drawer,64,240,127)+'<text x="64" y="259" text-anchor="middle" fill="#FFF6DD" font-size="13" font-weight="800">'+H.name(v.drawer)+'</text><text x="64" y="277" text-anchor="middle" fill="#E7B65A" font-size="13" font-weight="900">'+v.points[v.drawer]+' pts</text>'+
   '<path d="M18 283H622" stroke="#D9AB61" opacity=".32" stroke-width="1"/>'+
   guessers.map((i,j)=>{const x=guessers.length===1?320:46+j*548/(guessers.length-1),ok=v.correct[i];
    return '<ellipse cx="'+x+'" cy="324" rx="22" ry="5" fill="#191A29" opacity=".7"/><circle cx="'+x+'" cy="302" r="23" fill="'+(ok?'#5EAF86':H.colors[i])+'" opacity=".16"/>'+H.avatar(i,x,326,50)+'<text x="'+x+'" y="343" fill="#FFF6E0" font-weight="700" font-size="11" text-anchor="middle">'+H.name(i)+'</text><text x="'+x+'" y="356" font-weight="900" font-size="10" fill="'+(ok?'#7DD8A9':'#A8AABD')+'" text-anchor="middle">'+(ok?'✓ '+v.points[i]+' pts':'?')+'</text>';
   }).join('');
 }
 function predict(v,i,pending,t){
  if(v.drawer!==i||!pending.length)return v;const strokes=v.strokes.map(p=>p.slice());
  for(const a of pending){if(a.k==='stroke'&&Array.isArray(a.v)&&a.v.length===3&&strokes.length<420)strokes.push(a.v.slice());else if(a.k==='clear')strokes.length=0;else if(a.k==='undo'&&strokes.length){let j=strokes.length-1;while(j>0&&!strokes[j][2])j--;strokes.splice(j);}}
  return {...v,strokes};
 }
 function controls(v,i,H){
  const sec=Math.max(0,Number(v.seconds)||0);
  const clock='<span class="moon-draw-clock'+(sec<=5?' is-urgent':'')+'" aria-label="Tiempo restante">'+sec+' s</span>';
  const header=(title)=>'<div class="moon-draw-head"><span>'+title+'</span>'+clock+'</div>';
  if(i===v.drawer){
   const word=Number.isInteger(H.secret)&&H.secret>0&&H.secret<=WORDS.length?WORDS[H.secret-1]:null;
   if(!word)return '<p class="moon-note">Cargando tu palabra privada…</p>';
   return '<div class="moon-draw-controller">'+header('TÚ DIBUJAS')+'<p class="moon-draw-word"><b>'+H.esc(word)+'</b><small>Tu palabra es privada. Dibuja sin letras.</small></p><canvas data-moon-draw width="478" height="229" aria-label="Lienzo táctil, dibuja con el dedo"></canvas><div class="moon-draw-tools">'+H.btn('↶ Deshacer','undo',undefined,!v.strokes.length)+H.btn('Limpiar','clear',undefined,!v.strokes.length)+'</div><p class="moon-draw-status">'+v.points[i]+' pts · '+v.correct.filter(Boolean).length+'/'+(H.n-1)+' aciertos</p></div>';
  }
  if(v.correct[i])return '<div class="moon-draw-controller">'+header('¡ACERTASTE!')+'<div class="moon-draw-success"><b>✓ +'+v.points[i]+' puntos</b><small>Espera a que termine la ronda.</small></div></div>';
  return '<div class="moon-draw-controller">'+header('ADIVINA')+'<p class="moon-note">¿Qué está dibujando?</p><div class="moon-guess-row"><input data-moon-guess type="text" maxlength="50" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="Tu respuesta" aria-label="Tu respuesta">'+H.btn('Enviar','guess')+'</div><p data-moon-guess-status class="moon-draw-status" role="status" aria-live="polite">'+((v.attempts?.[i]||0)>0?'Aún no. ¡Prueba otra!':'Cuanto antes aciertes, más puntos.')+'</p></div>';
 }
 MODES.dibujo={title:'Dibujo express',hint:'Un jugador dibuja en su celular; el resto adivina lo que ve en el tablero.',duration:28000,min:3,team:false,init,tick(){},input,snapshot,render,controls,scores,predict,privateCode:(s,i)=>i===s.drawer?s.word:null,result:(s)=>'La palabra era «'+WORDS[s.word-1]+'».'};
})();
