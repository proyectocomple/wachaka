(()=>{
 const modes=window.WachakaMoonModes=window.WachakaMoonModes||{};
 const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
 const color=(H,i)=>H.colors?.[i]||'#e6a449';
 const teamColors=['#51c7bc','#f2a768'],teamNames=['Turquesa','Naranja'];
 function board(title,kind='tug'){
  const stack=kind==='tower',hills='<path d="M0 130 Q70 67 145 115T280 111Q362 47 442 113T640 97V190H0Z" fill="#354258"/><path d="M0 143 Q75 102 170 145T320 143Q421 96 545 143T640 135V205H0Z" fill="#263847"/>';
  const shore=Array.from({length:12},(_,j)=>{const x=j*57-6,y=151-((j*31)%32),w=38+(j%3)*5;return '<g fill="#27404c"><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+(180-y)+'" rx="2"/><path d="M'+x+' '+y+'l'+w/2+' -13 '+w/2+' 13Z" fill="#3a4f5a"/><rect x="'+(x+w*.28)+'" y="'+(y+5)+'" width="4" height="5" rx="1" fill="#efd595" opacity=".65"/></g>'}).join('');
  const planks=Array.from({length:9},(_,j)=>'<path d="M'+(j*80-20)+' 189L'+(j*95-60)+' 360" stroke="#f4d4aa" stroke-width="1.2" opacity=".095"/>').join('');
  return '<defs><linearGradient id="mtSky" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="#18233e"/><stop offset=".68" stop-color="#56616f"/><stop offset="1" stop-color="#9b7b7b"/></linearGradient><linearGradient id="mtSea" x2="0%" y2="100%"><stop stop-color="#477d88"/><stop offset="1" stop-color="#244e64"/></linearGradient><linearGradient id="mtDeck" x2="0%" y2="100%"><stop stop-color="#495451"/><stop offset="1" stop-color="#343d43"/></linearGradient></defs><rect width="640" height="360" rx="15" fill="url(#mtSky)"/><circle cx="515" cy="67" r="28" fill="#f8dfa4" opacity=".83"/><path d="M524 43a27 27 0 1 0 15 42 27 27 0 0 1-15-42" fill="#b9ad91" opacity=".17"/><g fill="#fff1bd" opacity=".7"><circle cx="44" cy="50" r="1.6"/><circle cx="113" cy="27" r="2"/><circle cx="178" cy="53" r="1.5"/><circle cx="400" cy="34" r="1.8"/><circle cx="471" cy="43" r="1.4"/><circle cx="598" cy="56" r="1.9"/></g>'+hills+shore+'<rect y="180" width="640" height="100" fill="url(#mtSea)"/><g stroke="#bbd5d3" stroke-width="2" stroke-linecap="round" opacity=".18"><path d="M16 192h56m28 8h27m62-11h50m125 10h49m51-7h32m34 18h77"/><path d="M0 224h112m41-12h63m110 14h68m100-11h75"/></g><path d="M0 210L640 210V360H0Z" fill="url(#mtDeck)"/>'+planks+'<path d="M0 211H640M0 218H640" stroke="#182d38" stroke-width="3"/><path d="M0 210H640" stroke="#d7b48b" stroke-width="2"/><g fill="#785e43" stroke="#302c31" stroke-width="1.5"><rect x="15" y="194" width="9" height="30" rx="2"/><rect x="124" y="194" width="9" height="30" rx="2"/><rect x="503" y="194" width="9" height="30" rx="2"/><rect x="616" y="194" width="9" height="30" rx="2"/></g><path d="M0 337H640V360H0Z" fill="#222b36" opacity=".76"/><text x="320" y="26" fill="#f9edce" font-size="15" font-weight="900" text-anchor="middle" letter-spacing="1.6">'+title+'</text>'+(stack?'<path d="M20 100h600" stroke="#e9d9b6" stroke-width="3" opacity=".4"/><path d="M20 105h600" stroke="#242d3a" stroke-width="1.5" opacity=".65"/>':'');
 }
 const short=(H,i,limit=9)=>{const n=String(H.players?.[i]?.name||'');return H.esc&&n.length>limit?H.esc(n.slice(0,limit-1)+'…'):H.name(i)};
 const star=(x,y,r,fill,opacity=1)=>'<path d="M'+x+' '+(y-r)+'L'+(x+r*.32)+' '+(y-r*.32)+' '+(x+r)+' '+y+' '+(x+r*.32)+' '+(y+r*.32)+' '+x+' '+(y+r)+' '+(x-r*.32)+' '+(y+r*.32)+' '+(x-r)+' '+y+' '+(x-r*.32)+' '+(y-r*.32)+'Z" fill="'+fill+'" opacity="'+opacity+'"/>';
 const teamScore=(s,ctx,k)=>{const a=s.power.filter((_,i)=>ctx.teams[i]===k);return a.length?a.reduce((x,y)=>x+y,0)/a.length:0;};
 const PULSE_PERIOD=3400,PULSE_START=1950,PULSE_WIDTH=1000,RECOVER=420;
 function pulseAt(t){const round=Math.floor((t-PULSE_START)/PULSE_PERIOD),d=t-(PULSE_START+round*PULSE_PERIOD);return {round,active:round>=0&&d>=0&&d<PULSE_WIDTH,readyIn:d<PULSE_WIDTH?0:PULSE_PERIOD-d,phase:d};}
 function pulseInfo(t){const p=pulseAt(t),next=p.round<0?PULSE_START:PULSE_START+(p.round+1)*PULSE_PERIOD;return {...p,wait:Math.max(0,next-t),prepare:!p.active&&next-t<900};}
 modes.tug={
  title:'Tirón de cuerda',hint:'Pulsa para tirar; cuando se acerque el impulso, guarda fuerza y pulsa al ¡AHORA! con tu equipo.',duration:22000,min:2,team:true,
  init(ctx){return {taps:Array(ctx.n).fill(0),power:Array(ctx.n).fill(0),forceAt:Array(ctx.n).fill(-1000),pulseRound:Array(ctx.n).fill(-1),boostAt:Array(ctx.n).fill(-1000),credit:Array(ctx.n).fill(5),last:Array(ctx.n).fill(0),hit:Array(ctx.n).fill(-1000),pull:0};},
  tick(s,t,dt,ctx){const a=teamScore(s,ctx,0),b=teamScore(s,ctx,1);const dest=clamp((b-a)/Math.max(12,10+(a+b)*.15),-1,1);s.pull+=(dest-s.pull)*clamp(dt/190,0,1);},
  input(s,i,a,t,ctx){
   if(!a||a.k!=='tap'||!Number.isInteger(i)||i<0||i>=ctx.n||!Number.isFinite(t)||t<0||t>ctx.duration||t<s.last[i])return false;
   const gap=t-s.hit[i];s.credit[i]=Math.min(5,s.credit[i]+(t-s.last[i])*.012);s.last[i]=t;
   if(s.credit[i]<1)return false;s.credit[i]-=1;s.taps[i]++;s.hit[i]=t;
   const p=pulseAt(t);
   if(t-s.forceAt[i]>=180){s.power[i]++;s.forceAt[i]=t;}
   if(p.active&&gap>=RECOVER&&s.pulseRound[i]!==p.round){s.power[i]+=22;s.pulseRound[i]=p.round;s.boostAt[i]=t;}
   return true;
  },
  snapshot(s,t,ctx){return {p:Number(s.pull.toFixed(3)),a:s.taps.slice(),power:s.power.slice(),forceAt:s.forceAt.slice(),pulseRound:s.pulseRound.slice(),boostAt:s.boostAt.slice(),credit:s.credit.slice(),last:s.last.slice(),teams:ctx.teams.slice(),hit:s.hit.map(x=>Math.round(x)),team:[teamScore(s,ctx,0),teamScore(s,ctx,1)].map(x=>Number(x.toFixed(2))),t:Math.round(t)};},
  predict(v,i,pending,t){
   if(!pending.length||!v.a)return v;
   const s={taps:v.a.slice(),power:v.power.slice(),forceAt:v.forceAt.slice(),pulseRound:v.pulseRound.slice(),boostAt:v.boostAt.slice(),credit:v.credit.slice(),last:v.last.slice(),hit:v.hit.slice(),pull:v.p},ctx={n:v.a.length,teams:v.teams,duration:22000};
   for(const a of pending)if(a.k==='tap')this.input(s,i,a,Math.max(s.last[i],Math.min(t,a.t??t)),ctx);
   return this.snapshot(s,t,ctx);
  },
  scores(s,ctx){return ctx.teams.map(k=>teamScore(s,ctx,k));},
  render(v,t,H){
   if(!v)return board('TIRÓN DE CUERDA');
   const left=H.teams.map((x,i)=>x===0?i:-1).filter(i=>i>=0),right=H.teams.map((x,i)=>x===1?i:-1).filter(i=>i>=0),teams=[left,right];
   const target=clamp((v.team[1]-v.team[0])/Math.max(12,10+(v.team[0]+v.team[1])*.15),-1,1),visualPull=v.p*.72+target*.28,center=320+visualPull*61,ropeY=222;
   const spacing=(n,k)=>n<2?0:Math.min(61,((k?606-center:center-34)-76)/Math.max(1,n-1)),xpos=(k,j)=>center+(k?1:-1)*(76+j*spacing(teams[k].length,k)),x0=Math.max(13,xpos(0,left.length-1)-20),x1=Math.min(627,xpos(1,right.length-1)+20),sag=2+Math.sin(t*.025)*(2+Math.abs(visualPull)*2);
   let out=board('TIRÓN DE CUERDA');const beat=pulseInfo(t),tone=beat.active?'#a9f5b1':beat.prepare?'#fce29a':'#c9d1df';
   const label=beat.active?'¡IMPULSO!':beat.prepare?'¡GUARDA FUERZA!':'PRÓXIMO IMPULSO · '+(beat.wait/1000).toFixed(1)+'s';
   out+='<g><rect x="222" y="115" width="196" height="29" rx="10" fill="#20283b" stroke="'+tone+'"/><text x="320" y="134" fill="'+tone+'" text-anchor="middle" font-size="13" font-weight="900">'+label+'</text></g>';
   for(let k=0;k<2;k++){const eligible=teams[k].filter(i=>v.pulseRound[i]===beat.round&&beat.round>=0).length;
    if(beat.active||beat.prepare)out+='<text x="'+(k?525:115)+'" y="128" fill="'+teamColors[k]+'" font-size="11" font-weight="900" text-anchor="middle">'+(beat.active?eligible+'/'+teams[k].length+' EN SINCRONÍA':'¡ALÍSTATE!')+'</text>';
   }
   out+='<path d="M0 272Q160 253 320 274T640 272V287Q480 269 320 288T0 286Z" fill="#c2a678" opacity=".12"/><path d="M320 131V303" stroke="#f6d98d" stroke-dasharray="7 9" stroke-width="2" opacity=".65"/><path d="M304 302l16-14 16 14" fill="none" stroke="#f6d98d" stroke-width="2" opacity=".6"/><ellipse cx="320" cy="290" rx="295" ry="12" fill="#121b2b" opacity=".35"/>';
   for(let k=0;k<2;k++){
    const x=k?525:115,tc=teamColors[k],n=teams[k].length,vv=v.team[k],lead=vv>v.team[1-k],tie=v.team[0]===v.team[1];
    out+='<g><rect x="'+(x-88)+'" y="42" width="176" height="71" rx="13" fill="#182337" stroke="'+tc+'" stroke-width="'+(lead?2.5:1.2)+'"/><rect x="'+(x-88)+'" y="42" width="176" height="22" rx="11" fill="'+tc+'" opacity=".26"/><text x="'+x+'" y="57" fill="'+tc+'" font-size="14" font-weight="900" text-anchor="middle">EQUIPO '+teamNames[k].toUpperCase()+'</text><text x="'+x+'" y="88" fill="#fff6da" font-size="29" font-weight="900" text-anchor="middle">'+(Number.isInteger(vv)?vv:vv.toFixed(1))+'</text><text x="'+x+'" y="103" fill="'+(lead?tc:'#c9d1d6')+'" font-size="10" font-weight="700" text-anchor="middle">'+(lead?'¡EN CABEZA!':tie?'EMPATE':n+' JUGADORES')+'</text></g>';
   }
   const lead=Math.abs(v.team[0]-v.team[1]),leadColor=lead<.001?'#f9e7bd':teamColors[v.team[0]>v.team[1]?0:1];
   out+='<text x="320" y="61" fill="#efe9d6" text-anchor="middle" font-size="11" letter-spacing="1.2" font-weight="900">DIFERENCIA</text><text x="320" y="90" fill="'+leadColor+'" text-anchor="middle" font-size="29" font-weight="900">'+(lead<.001?'0':lead.toFixed(1))+'</text><text x="320" y="104" fill="#b9c5d3" text-anchor="middle" font-size="10">MEDIA POR JUGADOR</text>';
   const rope='M'+x0+' '+ropeY+'Q'+(center-65)+' '+(ropeY+sag)+' '+center+' '+ropeY+'T'+x1+' '+ropeY;
   out+='<path d="'+rope+'" stroke="#302840" stroke-width="12" stroke-linecap="round" fill="none"/><path d="'+rope+'" stroke="#c6975b" stroke-width="8" stroke-linecap="round" fill="none"/><path d="'+rope+'" stroke="#fce2a3" stroke-width="2.6" stroke-dasharray="3 6" stroke-linecap="round" fill="none"/>';
   for(let k=0;k<2;k++){const n=teams[k].length,d=k===0?-1:1,tc=teamColors[k];
    for(let j=n-1;j>=0;j--){
     const i=teams[k][j],x=xpos(k,j),y=260-(j%2)*9,height=Math.min(n>3?76:n>2?86:98,n>1?Math.max(53,spacing(n,k)*1.6):98),pulse=clamp(1-(t-v.hit[i])/290,0,1),boost=clamp(1-(t-v.boostAt[i])/750,0,1),bob=4*Math.sin(t*.02+i)*pulse,tilt=d*(9+7*pulse+10*boost),cnt=v.a[i]||0;
     out+='<ellipse cx="'+x+'" cy="'+(y+6)+'" rx="'+height*.22+'" ry="5" fill="#111b27" opacity=".65"/><ellipse cx="'+x+'" cy="'+(y+5)+'" rx="'+height*.28+'" ry="7" fill="'+tc+'" opacity=".35"/><g transform="rotate('+tilt+' '+x+' '+y+')">'+H.avatar(i,x+d*3*pulse,y+bob,height)+'</g><text x="'+x+'" y="'+(y+22)+'" text-anchor="middle" font-size="10.5" font-weight="900" fill="#fff8e3" stroke="#26303b" stroke-width="2.5" paint-order="stroke">'+short(H,i,n>3?7:10)+'</text><text x="'+x+'" y="'+(y+33)+'" text-anchor="middle" font-size="10" font-weight="800" fill="'+tc+'" stroke="#26303b" stroke-width="2" paint-order="stroke">'+(v.power[i]||0)+'</text>';
     if(boost>.01)out+='<circle cx="'+x+'" cy="'+(y-40)+'" r="'+(27+(1-boost)*29)+'" fill="none" stroke="#c5f8a1" stroke-width="3" opacity="'+boost+'"/><text x="'+x+'" y="'+(y-height-14)+'" font-size="13" text-anchor="middle" font-weight="900" fill="#b7f5ae" opacity="'+boost+'">¡+22!</text>';
     if(pulse>.02){out+='<g fill="none" stroke="'+tc+'" stroke-width="2.5" stroke-linecap="round" opacity="'+pulse.toFixed(2)+'"><path d="M'+(x+d*18)+' '+(y-15)+'l'+(d*12)+' -3"/><path d="M'+(x+d*22)+' '+(y-23)+'l'+(d*9)+' -2"/></g>'+star(x+d*(26+(1-pulse)*9),y-45,5,tc,pulse*.83)+star(x-d*18,y-70,4,'#fff0a5',pulse*.8)+'<text x="'+x+'" y="'+(y-height-4-13*(1-pulse))+'" font-size="11" text-anchor="middle" font-weight="900" fill="'+tc+'" opacity="'+pulse.toFixed(2)+'">'+(v.forceAt[i]===v.hit[i]?'+1':'')+'</text>';}
    }
   }
   out+='<g transform="translate('+center+' '+ropeY+')"><path d="M0 0V-35l23 6-23 10" stroke="#302b3b" stroke-width="3" stroke-linejoin="round" fill="#f3ce54"/><circle r="7" fill="#faf0b8" stroke="#604727" stroke-width="2"/></g>';
   const px=320+visualPull*247,meterW=Math.abs(px-320);
   out+='<rect x="62" y="308" width="516" height="18" rx="9" fill="#182331" stroke="#747a7f" stroke-width="1.5"/><rect x="68" y="313" width="248" height="8" rx="4" fill="'+teamColors[0]+'" opacity=".23"/><rect x="324" y="313" width="248" height="8" rx="4" fill="'+teamColors[1]+'" opacity=".23"/><rect x="'+Math.min(320,px)+'" y="313" width="'+meterW+'" height="8" rx="4" fill="'+leadColor+'"/><path d="M320 303V331" stroke="#f4e5b6" stroke-width="2"/><circle cx="'+px+'" cy="317" r="8" fill="#fff2be" stroke="#242939" stroke-width="2"/><text x="320" y="349" text-anchor="middle" fill="#e5e6df" font-size="12" font-weight="800">¡COORDINA EL IMPULSO CON TU EQUIPO!</text>';
   return out;
  },
  controls(v,i,H){const k=H.teams[i]===1?1:0,a=v?.team?.[k]||0,b=v?.team?.[1-k]||0,rate=a+b?100*a/(a+b):50,c=teamColors[k],count=v?.a?.[i]||0,t=H.t??v?.t??0,hot=clamp(1-(t-(v?.hit?.[i]??-1000))/250,0,1),beat=pulseInfo(t),charged=t-(v?.hit?.[i]??-1000)>=RECOVER,used=beat.round>=0&&v?.pulseRound?.[i]===beat.round,boost=clamp(1-(t-(v?.boostAt?.[i]??-1000))/900,0,1),status=a===b?'EMPATE':a>b?'¡EN CABEZA!':'¡REMONTEN!';
   return '<div style="width:100%;text-align:center;color:var(--tx,#f7ead5);padding:4px 0 2px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;font-weight:900;"><span style="color:'+c+'">● '+teamNames[k]+'</span><span style="font-size:12px;letter-spacing:.5px;color:'+(a>=b?c:'#f9e5bc')+'">'+status+'</span></div><div style="display:flex;justify-content:space-between;gap:10px;font-size:15px;font-weight:800"><span style="color:'+c+'">'+a.toFixed(1)+'</span><span style="font-size:11px;opacity:.72">FUERZA DEL EQUIPO</span><span style="color:'+teamColors[1-k]+'">'+b.toFixed(1)+'</span></div><div style="position:relative;width:100%;height:14px;background:'+teamColors[1-k]+';border-radius:9px;overflow:hidden;box-shadow:inset 0 0 0 1px #0004"><i style="display:block;background:'+c+';width:'+rate.toFixed(1)+'%;height:100%;transition:width .10s linear"></i><i style="position:absolute;width:2px;height:100%;left:50%;top:0;background:#fff9"></i></div></div><div style="position:relative;width:100%;display:grid;gap:2px;padding:3px;border:2px solid '+c+';background:'+c+'22;border-radius:16px;box-shadow:0 0 '+(hot*18).toFixed(1)+'px '+c+'65">'+'<div style="background:#213247;border-radius:9px;padding:7px;font-weight:900;color:'+(beat.active?'#b7f5ae':beat.prepare?'#fce29a':'#eee')+'">'+(boost>.01?'¡IMPULSO +22!':beat.active?(used?'¡IMPULSO LOGRADO!':charged?'¡AHORA! +22':'Espera un instante para cargar'):beat.prepare?'¡GUARDA FUERZA!':('IMPULSO EN '+(beat.wait/1000).toFixed(1)+'s'))+'</div>'+H.btn(beat.active&&!used&&charged?'¡IMPULSO!':'¡TIRAR!','tap')+'<div style="display:flex;justify-content:center;gap:6px;font-size:12px;font-weight:800;pointer-events:none;color:'+c+'"><span style="font-size:16px;line-height:14px">'+count+'</span> pulsaciones propias'+(hot>.1&&v?.forceAt?.[i]===v?.hit?.[i]?' · +1':'')+'</div></div><small style="text-align:center;display:block;width:100%;opacity:.7">Deja de pulsar antes del impulso y tira junto a tu equipo.</small>';
  }
 };
 const wave=(i,t)=>.88*Math.sin(t*Math.PI*2/2800);
 const blocks=['#ecb356','#76babb','#de8b9f','#a9a2dd','#d6bd91'];
 function stackBlock(x,y,w,h,type,ghost=false){
  const c=blocks[type%blocks.length],r=Math.min(3,h/3);
  return '<g opacity="'+(ghost?.65:1)+'"><rect x="'+(x-w/2)+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" stroke="#302a36" stroke-width="1.1"/><path d="M'+(x-w/2+3)+' '+(y+2.5)+'h'+(w-6)+'" stroke="#fff4" stroke-width="2" stroke-linecap="round"/>'+(type%3===0?'<path d="M'+(x-2)+' '+(y+1)+'v'+(h-2)+'" stroke="#f1dfae" stroke-width="3"/>':type%3===1?'<rect x="'+(x-w*.22)+'" y="'+(y+h*.26)+'" width="'+(w*.44)+'" height="'+(h*.48)+'" rx="2" fill="#f8ead0" opacity=".55"/>':'<path d="M'+(x-w*.25)+' '+(y+h*.5)+'h'+(w*.5)+'" stroke="#fff4" stroke-width="2" stroke-linecap="round"/>')+'</g>';
 }
 modes.equilibrio={
  title:'Equilibrio',hint:'Suelta la pieza cuando esté sobre tu torre. ¡Un pulso preciso da más puntos!',duration:25000,min:2,team:false,
  init(ctx){return{p:Array.from({length:ctx.n},()=>({stack:[],score:0,last:-1000,hit:-1000,good:0,streak:0,kind:0,drop:0,impact:0,lost:null,lostKind:0}))};},
  tick(){},
  input(s,i,a,t,ctx){
   const p=s.p[i];if(!p||!a||a.k!=='drop'||!Number.isFinite(t)||t<0||t>ctx.duration||t-p.last<720)return false;
   p.last=t;const target=p.stack.length?p.stack[p.stack.length-1]:0,pos=wave(i,t),err=Math.abs(pos-target);p.drop=pos;p.impact=pos-target;p.lost=null;
   if(err<=.2){p.score+=3+(p.streak>=2?1:0);p.streak++;p.good=3;}
   else if(err<=.46){p.score+=2;p.streak=0;p.good=2;}
   else if(err<=.65){p.score++;p.streak=0;p.good=1;}
   else{p.score=Math.max(0,p.score-1);if(p.stack.length){p.lost=p.stack.pop();p.lostKind=p.kind-1;}p.streak=0;p.good=-1;}
   if(p.good>0){p.stack.push(Number(clamp(pos+(p.good===1?p.impact*.13:0),-.72,.72).toFixed(2)));if(p.stack.length>11)p.stack.shift();p.kind++;}
   p.hit=t;return true;
  },
  snapshot(s,t,ctx){return {t:Math.round(t),p:s.p.map(p=>({s:p.stack.slice(),points:p.score,h:Math.round(p.hit),g:p.good,k:p.kind,l:Math.round(p.last),st:p.streak,d:p.drop,impact:p.impact,lost:p.lost,lostKind:p.lostKind}))};},
  predict(v,i,pending,t){
   if(!pending.length||!v.p?.[i])return v;const s={p:v.p.map(p=>({stack:p.s.slice(),score:p.points,last:p.l,hit:p.h,good:p.g,streak:p.st||0,kind:p.k,drop:p.d,impact:p.impact,lost:p.lost,lostKind:p.lostKind}))};
   for(const a of pending)if(a.k==='drop')this.input(s,i,a,Math.min(t,a.t??t),{duration:25000});
   return this.snapshot(s,t,{});
  },
  scores(s){return s.p.map(p=>p.score);},
  render(v,t,H){
   let out=board('EQUILIBRIO','tower');if(!v)return out;
   const n=Math.max(1,H.n),lane=596/n,w=Math.min(76,lane*.74),base=272,h=13,amp=Math.min(29,lane*.21);
   v.p.forEach((p,i)=>{
    const x=22+lane*(i+.5),top=base-p.s.length*h,target=p.s.length?p.s[p.s.length-1]:0,pos=wave(i,t),cx=x+pos*amp,bx=x+target*amp,age=Math.max(0,t-p.h),pulse=clamp(1-age/620,0,1),ready=t-p.l>=720,err=Math.abs(pos-target),perfect=err<=.2,good=err<=.46,ci=color(H,i);
    out+='<g><path d="M'+(x+lane/2)+' 102V282" stroke="#b4bcb9" stroke-dasharray="3 8" opacity=".17"/><rect x="'+(x-lane*.43)+'" y="35" width="'+(lane*.86)+'" height="53" rx="9" fill="#202b3b" stroke="'+ci+'" stroke-width="1.6"/><rect x="'+(x-lane*.43)+'" y="35" width="'+(lane*.86)+'" height="19" rx="8" fill="'+ci+'" opacity=".19"/><text x="'+x+'" y="48" fill="#f6e9d6" text-anchor="middle" font-weight="900" font-size="11">'+short(H,i,n>5?8:12)+'</text><text x="'+x+'" y="74" fill="#f8d783" text-anchor="middle" font-size="24" font-weight="900">'+p.points+'</text><ellipse cx="'+x+'" cy="'+(base+6)+'" rx="'+(w/2+8)+'" ry="6" fill="#161c2a" opacity=".56"/><rect x="'+(x-w/2-5)+'" y="'+base+'" width="'+(w+10)+'" height="8" rx="2" fill="'+ci+'" stroke="#302a36" stroke-width="1.5"/><path d="M'+(x-w/2)+' '+(base+5)+'H'+(x+w/2)+'" stroke="#fff6" stroke-width="1.4"/>';
    const fieldColor=perfect?'#a2f4a8':good?'#f9db82':'#e6b994';
    out+='<rect x="'+(bx-w*.5)+'" y="'+(top-3)+'" width="'+w+'" height="6" rx="3" fill="'+fieldColor+'" opacity=".45"/><path d="M'+bx+' '+(top-31)+'V'+(top-5)+'" stroke="'+fieldColor+'" stroke-width="1.5" stroke-dasharray="2 4" opacity=".72"/>';
    p.s.forEach((offset,j)=>{
     const topmost=j===p.s.length-1,landing=topmost&&p.g>0,progress=clamp(age/200,0,1),flight=landing?1-progress*progress:0;
     const settle=age>200?Math.sin((age-200)/52)*Math.exp(-(age-200)/155):0,lean=clamp((offset-(p.s[j-1]||0))*12,-8,8)+settle*(p.impact||0)*9*(j+1)/p.s.length;
     const px=x+(landing?offset+(p.d-offset)*flight:offset)*amp+settle*(p.impact||0)*2*j,py=base-(j+1)*h-flight*30+(landing&&age>=200?Math.abs(settle)*1.8:0);
     out+='<g transform="rotate('+lean+' '+px+' '+(py+h)+')">'+stackBlock(px,py,w,h,p.k-p.s.length+j)+'</g>';
    });
    const lift=top-30,rail=98;
    if(age>=230||!p.g)out+='<path d="M'+(x-amp*1.1)+' '+rail+'H'+(x+amp*1.1)+'" stroke="#dfc19b" stroke-width="2.5" stroke-linecap="round" opacity=".62"/><rect x="'+(cx-7)+'" y="'+(rail-4)+'" width="14" height="9" rx="2" fill="#ad956b" stroke="#3c3339"/><path d="M'+cx+' '+(rail+5)+'V'+(lift-4)+'" stroke="#d9c3a3" stroke-width="1.6" opacity=".8"/><path d="M'+(cx-4)+' '+(lift-3)+'q4 5 8 0" stroke="#e5be74" stroke-width="2" fill="none"/>'+stackBlock(cx,lift,w,h,p.k,!ready)+'<path d="M'+(cx-4)+' '+(lift-9)+'l4 4 4-4" fill="none" stroke="'+fieldColor+'" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.1"/>';
    if(pulse>0&&p.g){
     const lab=p.g===-1?'¡UY!':p.g===3?(p.st>=3?'COMBO +4':'¡PERFECTO!'):'+'+p.g,fg=p.g===-1?'#f7a0a0':'#c8f6a6',y=Math.max(114,top-43)-11*(1-pulse);
     out+='<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="'+fg+'" stroke="#242638" stroke-width="3" paint-order="stroke" opacity="'+pulse.toFixed(2)+'" font-weight="900" font-size="10.5">'+lab+'</text>';
     if(p.g===-1){const dir=Math.sign(p.impact)||1,fallX=x+p.d*amp+dir*Math.min(lane*.18,age*.04),fallY=top-32+Math.min(100,age*age*.00036);out+='<g transform="rotate('+(dir*age*.21)+' '+fallX+' '+fallY+')" opacity="'+pulse.toFixed(2)+'">'+stackBlock(fallX,fallY,w*.86,h,p.k,true)+'</g>';
      if(p.lost!==null){const lx=x+p.lost*amp-dir*Math.min(lane*.23,age*.042),ly=top-h+Math.min(85,age*age*.00026);out+='<g transform="rotate('+(-dir*age*.15)+' '+lx+' '+ly+')" opacity="'+pulse.toFixed(2)+'">'+stackBlock(lx,ly,w,h,p.lostKind,true)+'</g>';}
     }
     else if(age>=180){const impact=clamp(1-(age-180)/350,0,1);out+='<ellipse cx="'+bx+'" cy="'+(top+h)+'" rx="'+(w*.4+(1-impact)*24)+'" ry="'+(3+(1-impact)*6)+'" fill="none" stroke="'+fg+'" opacity="'+impact+'" stroke-width="2"/>'+star(bx-w*.55,top-8-age*.02,4,fg,pulse)+star(bx+w*.55,top-7-age*.028,5,fg,pulse)+star(bx,top-4,4,fg,pulse*.8);}
    }
    const avatarH=Math.min(70,lane*.94),sy=341,jump=age<300&&p.g>0?Math.sin(clamp(age/300,0,1)*Math.PI)*8:0;
    out+='<ellipse cx="'+x+'" cy="'+(sy+3)+'" rx="'+avatarH*.27+'" ry="5" fill="#192535" opacity=".7"/>'+H.avatar(i,x,sy-jump,avatarH)+'<rect x="'+(x-avatarH*.28)+'" y="'+(sy+7)+'" width="'+avatarH*.56+'" height="3" rx="1.5" fill="'+ci+'"/></g>';
   });return out;
  },
  controls(v,i,H){const p=v?.p?.[i],elapsed=Number.isFinite(H.t)?H.t:v?.t??0,target=p?.s?.length?p.s[p.s.length-1]:0,pos=wave(i,elapsed),map=x=>160+132*x,err=Math.abs(pos-target),age=elapsed-(p?.h??-1000),cool=clamp((elapsed-(p?.l??-1000))/720,0,1),ready=cool>=1,match=err<=.2,q=err<=.46,tone=match?'#a8e8a7':q?'#f5d17c':'#e8a3a3',lo=(n)=>map(Math.max(-1.05,target-n)),hi=(n)=>map(Math.min(1.05,target+n)),feedback=p?.g===-1?'¡Se cayó una pieza! −1':p?.g===3?(p?.st>=3?'¡COMBO! +4':'¡PERFECTO! +3'):p?.g>0?'¡Bien! +'+p.g:'';
   const meter='<svg role="img" aria-label="Suelta cuando la pieza esté en la zona verde" viewBox="0 0 320 68" style="display:block;width:100%;max-width:460px;margin:4px auto 0"><rect x="8" y="13" width="304" height="37" rx="13" fill="#26364a" stroke="#71808a" stroke-width="1.5"/><rect x="'+lo(.46)+'" y="16" width="'+(hi(.46)-lo(.46))+'" height="31" rx="7" fill="#e2bc7b" opacity=".58"/><rect x="'+lo(.2)+'" y="16" width="'+(hi(.2)-lo(.2))+'" height="31" rx="7" fill="#91d6a3" opacity=".92"/><path d="M'+map(target)+' 10v44" stroke="#fbf0bb" stroke-width="2" stroke-dasharray="3 4"/><path d="M'+map(target)+' 5l-5 -5h10Z" fill="#fbf0bb"/><rect x="'+(map(pos)-11)+'" y="11" width="22" height="41" rx="7" fill="'+tone+'" stroke="#182638" stroke-width="3"/><path d="M'+(map(pos)-4)+' 18h8" stroke="#fff9e1" stroke-width="2" stroke-linecap="round"/><rect x="8" y="59" rx="2" width="304" height="4" fill="#38485a"/><rect x="8" y="59" rx="2" width="'+(304*cool)+'" height="4" fill="'+tone+'"/></svg>';
   const status=age<520&&feedback?feedback:ready?(match?'¡AHORA!':q?'¡Casi perfecto!':'Espera la zona verde'):'Preparando otra pieza…',fc=age<520&&p?.g===-1?'#f0a3a3':tone;
   return '<div style="width:100%;text-align:center;padding:3px 0"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:13px;font-weight:800"><strong style="color:#e6c568;font-size:22px">'+(p?.points||0)+' pts</strong><span>'+ (p?.s?.length||0)+' piezas</span><span style="color:#a8e8a7">'+(p?.st>1?'Racha ×'+p.st:'PRECISIÓN')+'</span></div>'+meter+'<strong style="display:block;min-height:22px;font-size:15px;font-weight:900;color:'+fc+'">'+status+'</strong></div><div style="width:100%;display:grid;padding:3px;border:2px solid '+(ready?tone:'#66737d')+';background:'+(ready?tone:'#66737d')+'22;border-radius:15px">'+H.btn(ready?'SOLTAR PIEZA':'PREPARANDO…','drop',undefined,!ready)+'</div>';
  }
 };
})();

