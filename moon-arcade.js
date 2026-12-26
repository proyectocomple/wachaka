(()=>{
 'use strict';
 const M=window.WachakaMoonModes=window.WachakaMoonModes||{};
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),round=n=>Math.round(n*10)/10;
 const safeName=(H,i)=>H.esc(String(H.players[i]?.name||`Jugador ${i+1}`).slice(0,12));
 const laneColor=i=>i%2?'#233D46':'#294751';
 const JUMP=760,STUN=650,LINE=155,LEAD=1680;
 const lift=(p,t)=>{const z=(t-p.jump)/JUMP;return z>0&&z<1?Math.sin(Math.PI*z):0;};
 const bus=(x,y,c='#E4B94D')=>`<g transform="translate(${round(x)} ${round(y)})"><rect x="-23" y="-19" width="44" height="15" rx="4" fill="${c}" stroke="#162630" stroke-width="1.6"/><rect x="-20" y="-17" width="8" height="7" rx="1.5" fill="#CBE8DF"/><rect x="-10" y="-17" width="8" height="7" rx="1.5" fill="#CBE8DF"/><rect x="0" y="-17" width="8" height="7" rx="1.5" fill="#CBE8DF"/><rect x="10" y="-17" width="7" height="7" rx="1.5" fill="#B5D7D1"/><circle cx="-14" cy="-4" r="3" fill="#1A2730"/><circle cx="13" cy="-4" r="3" fill="#1A2730"/><path d="M-27 -12h-11M-26 -7h-7" stroke="#7EA4A8" stroke-linecap="round" stroke-width="2"/></g>`;
 M.micro={
  title:'Micro en puerto',hint:'Corre automáticamente. Salta cuando la micro llegue a tu pista.',duration:22000,min:2,team:false,
  init(ctx){const obs=[];let at=2400+Math.round(ctx.random()*500);while(at<ctx.duration-500){obs.push(at);at+=1500+Math.round(ctx.random()*1050);}return {obs,next:0,p:Array.from({length:ctx.n},()=>({jump:-2000,stun:0,score:0,fx:-2000,ok:0}))};},
  input(s,i,a,t){const p=s.p[i];if(!p||a.k!=='jump'||t<p.stun||t-p.jump<JUMP+85)return false;p.jump=t;return true;},
  tick(s,t,dt,ctx){while(s.next<s.obs.length&&s.obs[s.next]<=t){const at=s.obs[s.next++];for(const p of s.p){const ok=lift(p,at)>=.48;p.ok=Number(ok);p.fx=at;if(ok){p.score+=10+Math.round(lift(p,at)*2);}else{p.stun=at+STUN;p.score=Math.max(0,p.score-2);}}}},
  snapshot(s){return {obs:s.obs,p:s.p.map(p=>({jump:p.jump,stun:p.stun,score:p.score,fx:p.fx,ok:p.ok}))};},
  scores(s){return s.p.map(p=>p.score);},
  controls(v,i,H){return H.btn('¡SALTAR!','jump');},
  render(v,t,H){
   const n=H.n,lh=280/n;let a=`<rect width="640" height="360" rx="13" fill="#1B303B"/><path d="M0 43L95 10 156 40 246 11 312 42 386 7 465 35 530 12 640 41V54H0Z" fill="#386477"/><text x="14" y="21" fill="#F4D98A" font-size="15" font-weight="900">PUERTO · CARRERA</text><text x="626" y="45" text-anchor="end" fill="#C7DEE0" font-size="12" font-weight="700">+10 por salto</text>`;
   for(let i=0;i<n;i++){
    const p=v.p[i],top=47+i*lh,y=top+lh-4,hh=clamp(lh*.78,25,54),x=LINE+(t<p.stun?Math.sin(t*.065)*4:0),up=lift(p,t)*Math.min(26,lh*.60),color=H.colors[i]||'#F0AD58';
    a+=`<rect x="8" y="${round(top)}" width="624" height="${round(lh-2)}" rx="6" fill="${laneColor(i)}"/><path d="M98 ${round(y)}H574" stroke="#4F6B72" stroke-width="1.1" stroke-dasharray="12 11"/><rect x="13" y="${round(top+4)}" width="4" height="${round(lh-10)}" rx="2" fill="${color}"/><text x="24" y="${round(top+lh*.58)}" fill="#F6E8D7" font-size="${n>6?10:12}" font-weight="800">${safeName(H,i)}</text><ellipse cx="${round(x)}" cy="${round(y)}" rx="${round(hh*.29)}" ry="3" fill="#12232D" opacity=".62"/>`;
    for(const at of v.obs||[]){const bx=LINE+(at-t)/LEAD*423;if(bx<106||bx>573)continue;a+=bus(bx,y);}
    const shake=t<p.stun?' opacity=".68"':'';
    a+=`<g${shake}>${H.avatar(i,x,y-up,hh)}</g><rect x="579" y="${round(top+3)}" width="47" height="${round(lh-8)}" rx="5" fill="#182B35"/><text x="602" y="${round(top+lh*.61)}" text-anchor="middle" font-size="13" font-weight="900" fill="${color}">${p.score}</text>`;
    if(t-p.fx>=0&&t-p.fx<700)a+=`<text x="${round(x+19)}" y="${round(top+lh*.34-(t-p.fx)/110)}" font-size="11" font-weight="900" fill="${p.ok?'#A7EABB':'#F4AB94'}">${p.ok?'+':'¡Ojo!'}</text>`;
   }
   return a+`<path d="M155 46V327" stroke="#E9D290" stroke-width="1.2" stroke-dasharray="3 6" opacity=".38"/><rect x="8" y="332" width="624" height="20" rx="6" fill="#132B35"/><text x="320" y="346" fill="#D8E6DE" text-anchor="middle" font-size="11" font-weight="700">SALTA AL PASAR LA MARCA · CADA PERSONA EN SU PISTA</text>`;
  }
 };
 const finish=400,SWITCH_GUARD=380,STEP=5,REDCOST=10;
 const signalAt=(s,t)=>{let from=0;for(const [end,c] of s.sig){if(t<end)return {c,from,until:end};from=end;}return {c:0,from,until:from};};
 M.semaforo={
  title:'Semáforo',hint:'Toca rápido en verde; suelta cuando cambie a rojo.',duration:22000,min:2,team:false,
  init(ctx){const sig=[];let at=0;while(at<ctx.duration){at=Math.min(ctx.duration,at+1900+Math.round(ctx.random()*850));sig.push([at,1]);if(at>=ctx.duration)break;at=Math.min(ctx.duration,at+Math.round(1100+ctx.random()*850));sig.push([at,0]);}return {sig,p:Array.from({length:ctx.n},()=>({x:0,last:0,credit:3,fx:-2000,good:1,done:null}))};},
  tick(){},
  input(s,i,a,t,ctx){const p=s.p[i];if(!p||a.k!=='go'||p.done!==null||t>=ctx.duration)return false;p.credit=Math.min(3,p.credit+Math.max(0,t-p.last)*.008);p.last=t;if(p.credit<1)return false;p.credit--;const phase=signalAt(s,t);
   if(phase.c===1){p.x=Math.min(finish,p.x+STEP);p.good=1;p.fx=t;if(p.x===finish)p.done=t;}
   else if(t-phase.from>=SWITCH_GUARD){p.x=Math.max(0,p.x-REDCOST);p.good=0;p.fx=t;}return true;
  },
  snapshot(s,t){return {signal:signalAt(s,t),p:s.p.map(p=>({x:p.x,fx:p.fx,good:p.good,done:p.done}))};},
  scores(s,ctx){return s.p.map(p=>p.x+(p.done===null?0:Math.max(1,Math.round((ctx.duration-p.done)/100))));},
  controls(v,i,H){return `<p class="moon-light ${v.signal.c?'green':'red'}">${v.signal.c?'VERDE · AVANZA':'ROJO · NO TOQUES'}</p>`+H.btn('¡AVANZAR!','go',undefined,v.p?.[i]?.done!=null);},
  render(v,t,H){
   const n=H.n,lh=255/n,green=Boolean(v.signal?.c);let a=`<rect width="640" height="360" rx="13" fill="#192A36"/><path d="M0 53L94 16 173 45 253 20 340 53 420 20 510 42 590 18 640 47V60H0Z" fill="#355266"/><rect x="10" y="8" width="620" height="46" rx="9" fill="${green?'#356953':'#833F43'}" stroke="${green?'#8BBE8E':'#E5A493'}" stroke-width="1.4"/><circle cx="34" cy="31" r="12" fill="${green?'#C3E7AB':'#F09786'}"/><text x="320" y="29" fill="#FFF4DF" font-size="19" text-anchor="middle" font-weight="900">${green?'¡VERDE!':'¡ROJO!'}</text><text x="320" y="44" fill="#FFF4DF" font-size="11" text-anchor="middle" font-weight="700">${green?'TOCA PARA AVANZAR':'NO TOQUES'}</text><rect x="585" y="15" width="28" height="32" rx="5" fill="#1A2730"/><circle cx="599" cy="24" r="5" fill="${green?'#573F42':'#F08C79'}"/><circle cx="599" cy="38" r="5" fill="${green?'#AEE9A4':'#365449'}"/>`;
   for(let i=0;i<n;i++){
    const p=v.p[i],top=61+i*lh,y=top+lh-3,color=H.colors[i]||'#F0AD58',hh=clamp(lh*.86,24,53),px=128+p.x/finish*447,flash=t-p.fx>=0&&t-p.fx<440;
    a+=`<rect x="8" y="${round(top)}" width="624" height="${round(lh-2)}" rx="5" fill="${i%2?'#263D48':'#2B4651'}"/><path d="M120 ${round(y)}H576" stroke="#63828A" stroke-width="1" stroke-dasharray="10 10"/><rect x="13" y="${round(top+4)}" width="4" height="${round(lh-10)}" rx="2" fill="${color}"/><text x="24" y="${round(top+lh*.59)}" font-weight="800" font-size="${n>6?10:12}" fill="#F4E6D9">${safeName(H,i)}</text><rect x="128" y="${round(y-2)}" width="${round(p.x/finish*447)}" height="2.5" rx="1" fill="${color}" opacity=".65"/><ellipse cx="${round(px)}" cy="${round(y)}" rx="${round(hh*.28)}" ry="3" fill="#152930" opacity=".6"/>${H.avatar(i,px,y-(flash&&p.good?Math.max(0,(1-(t-p.fx)/440)*4):0),hh)}<rect x="583" y="${round(top+4)}" width="43" height="${round(lh-10)}" rx="5" fill="#192C37"/><text x="604" y="${round(top+lh*.62)}" fill="${color}" font-size="12" text-anchor="middle" font-weight="900">${p.done!==null?'✓':Math.round(p.x/4)+'%'}</text>`;
    if(flash&&!p.good)a+=`<text x="${round(px+17)}" y="${round(top+12)}" font-size="11" font-weight="900" fill="#F7B7A5">−10</text>`;
   }
   return a+`<path d="M120 60V316M575 60V316" stroke="#E4CC8A" stroke-width="2" stroke-dasharray="5 4" opacity=".65"/><rect x="8" y="325" width="624" height="27" rx="6" fill="#142833"/><text x="320" y="343" fill="#DCE8D9" font-weight="800" text-anchor="middle" font-size="12">VERDE: +5 · ROJO: −10 · LLEGA A LA META</text>`;
  }
 };
})();
