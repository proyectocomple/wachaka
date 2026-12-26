(()=>{
 const modes=window.WachakaMoonModes=window.WachakaMoonModes||{};
 const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
 const color=(H,i)=>H.colors?.[i]||'#e6a449';
 const teamColors=['#51c7bc','#f2a768'],teamNames=['Turquesa','Naranja'];
 function board(title){
  return '<defs><linearGradient id="mtNight" x2="0" y2="1"><stop stop-color="#212942"/><stop offset="1" stop-color="#35344f"/></linearGradient></defs><rect width="640" height="360" rx="15" fill="url(#mtNight)"/><g fill="#e9dda6" opacity=".72"><circle cx="42" cy="45" r="2"/><circle cx="105" cy="29" r="1.6"/><circle cx="190" cy="56" r="2"/><circle cx="425" cy="32" r="1.8"/><circle cx="499" cy="49" r="2"/><circle cx="584" cy="26" r="1.7"/></g><path d="M0 124L130 55 220 114 320 72 425 122 542 64 640 122V360H0Z" fill="#292d43"/><path d="M0 290H640V360H0Z" fill="#262b41"/><path d="M0 290H640" stroke="#565e72" stroke-width="2"/><text x="320" y="29" fill="#f9edce" font-size="13" font-weight="800" text-anchor="middle" letter-spacing="2">'+title+'</text>';
 }
 const teamScore=(s,ctx,k)=>{const a=s.taps.filter((_,i)=>ctx.teams[i]===k);return a.length?a.reduce((x,y)=>x+y,0)/a.length:0;};
 modes.tug={
  title:'Tirón de cuerda',hint:'¡Pulsa lo más rápido que puedas! El marcador se equilibra por integrantes.',duration:22000,min:2,team:true,
  init(ctx){return {taps:Array(ctx.n).fill(0),credit:Array(ctx.n).fill(5),last:Array(ctx.n).fill(0),hit:Array(ctx.n).fill(-1000),pull:0};},
  tick(s,t,dt,ctx){const a=teamScore(s,ctx,0),b=teamScore(s,ctx,1);const dest=clamp((b-a)/Math.max(12,10+(a+b)*.15),-1,1);s.pull+=(dest-s.pull)*clamp(dt/190,0,1);},
  input(s,i,a,t,ctx){
   if(!a||a.k!=='tap'||!Number.isInteger(i)||i<0||i>=ctx.n||!Number.isFinite(t)||t<0||t>ctx.duration||t<s.last[i])return false;
   s.credit[i]=Math.min(5,s.credit[i]+(t-s.last[i])*.012);s.last[i]=t;
   if(s.credit[i]<1)return false;s.credit[i]-=1;s.taps[i]++;s.hit[i]=t;return true;
  },
  snapshot(s,t,ctx){return {p:Number(s.pull.toFixed(3)),a:s.taps.slice(),hit:s.hit.map(x=>Math.round(x)),team:[teamScore(s,ctx,0),teamScore(s,ctx,1)].map(x=>Number(x.toFixed(2))),t:Math.round(t)};},
  scores(s,ctx){return ctx.teams.map(k=>teamScore(s,ctx,k));},
  render(v,t,H){
   if(!v)return board('TIRÓN DE CUERDA');
   let out=board('TIRÓN DE CUERDA'),center=320+v.p*78,x0=center-160,x1=center+160;
   out+='<rect x="78" y="298" width="484" height="14" rx="7" fill="#1b2031" stroke="#596178"/><rect x="81" y="301" width="'+(239+v.p*105)+'" height="8" rx="4" fill="'+teamColors[0]+'" opacity=".85"/><rect x="'+(320+v.p*105)+'" y="301" width="'+(239-v.p*105)+'" height="8" rx="4" fill="'+teamColors[1]+'" opacity=".85"/><path d="M320 294V316" stroke="#f4e2b6" stroke-width="2"/><circle cx="'+(320+v.p*105)+'" cy="305" r="8" fill="#f7e8c2" stroke="#1c2030" stroke-width="2"/>';
   out+='<path d="M320 94V286" stroke="#d9cfae" stroke-dasharray="6 9" stroke-width="2" opacity=".32"/><ellipse cx="320" cy="283" rx="232" ry="7" fill="#171d2d" opacity=".36"/>';
   for(let k=0;k<2;k++){
    const indices=H.teams.map((x,i)=>x===k?i:-1).filter(i=>i>=0),n=indices.length;
    out+='<g><rect x="'+(k===0?34:468)+'" y="50" width="138" height="52" rx="11" fill="'+teamColors[k]+'" opacity=".17" stroke="'+teamColors[k]+'"/><text x="'+(k===0?103:537)+'" y="67" text-anchor="middle" fill="'+teamColors[k]+'" font-size="12" font-weight="800">'+teamNames[k]+'</text><text x="'+(k===0?103:537)+'" y="91" text-anchor="middle" fill="#fcf7e9" font-size="25" font-weight="900">'+v.team[k].toFixed(1)+'</text></g>';
    for(let j=0;j<n;j++){
     const i=indices[j], direction=k===0?-1:1, bx=center+direction*(62+j*(n===1?0:45)), x=clamp(bx,34,606), y=252-(j%2)*8;
     const pulse=Math.max(0,1-(t-v.hit[i])/330), bob=(pulse*Math.sin((t-v.hit[i])/45))*6;
     out+='<ellipse cx="'+x+'" cy="'+(y+4)+'" rx="25" ry="5" fill="#141a2a" opacity=".58"/><circle cx="'+x+'" cy="'+(y-38)+'" r="27" fill="'+teamColors[k]+'" opacity=".15"/>'+H.avatar(i,x,y+bob,68);
     out+='<rect x="'+(x-25)+'" y="'+(y+7)+'" width="50" height="4" rx="2" fill="'+teamColors[k]+'"/><text x="'+x+'" y="'+(y+26)+'" text-anchor="middle" font-size="10.5" fill="#f3eddb" font-weight="700">'+H.name(i)+'</text>';
     if(pulse>.02)out+='<circle cx="'+x+'" cy="'+(y-37)+'" r="'+(27+(1-pulse)*9)+'" fill="none" stroke="'+teamColors[k]+'" stroke-width="2.5" opacity="'+pulse.toFixed(2)+'"/>';
    }
   }
   out+='<path d="M'+x0+' 216Q'+(center-80)+' 211 '+center+' 216T'+x1+' 216" fill="none" stroke="#472f29" stroke-width="11" stroke-linecap="round"/><path d="M'+x0+' 214Q'+(center-80)+' 209 '+center+' 214T'+x1+' 214" fill="none" stroke="#c49b63" stroke-width="6" stroke-linecap="round"/><path d="M'+x0+' 214Q'+(center-80)+' 209 '+center+' 214T'+x1+' 214" fill="none" stroke="#efd39a" stroke-width="2.5" stroke-dasharray="4 5" stroke-linecap="round"/><path d="M'+center+' 196v37l16-8-16-8" fill="#f3ce54" stroke="#302a28" stroke-width="2" stroke-linejoin="round"/><circle cx="'+center+'" cy="215" r="5" fill="#ffeda6" stroke="#604727" stroke-width="1.5"/>';
   return out+'<text x="320" y="335" text-anchor="middle" fill="#d6d9e1" font-size="11">PUNTOS POR PERSONA · TODOS TIRAN</text>';
  },
  controls(v,i,H){return '<div style="text-align:center;margin:4px 0"><strong style="color:'+teamColors[H.teams[i]||0]+'">Equipo '+teamNames[H.teams[i]||0]+'</strong> · '+(v?.a?.[i]||0)+' pulsaciones</div>'+H.btn('¡TIRAR!','tap');}
 };
 const wave=(i,t)=>.88*Math.sin(t*Math.PI*2/2800);
 const blocks=['#ecb356','#76babb','#de8b9f','#a9a2dd','#d6bd91'];
 function stackBlock(x,y,w,h,type,ghost=false){
  const c=blocks[type%blocks.length],r=Math.min(3,h/3);
  return '<g opacity="'+(ghost?.65:1)+'"><rect x="'+(x-w/2)+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" stroke="#302a36" stroke-width="1.1"/><path d="M'+(x-w/2+3)+' '+(y+2.5)+'h'+(w-6)+'" stroke="#fff4" stroke-width="2" stroke-linecap="round"/>'+(type%3===0?'<path d="M'+(x-2)+' '+(y+1)+'v'+(h-2)+'" stroke="#f1dfae" stroke-width="3"/>':type%3===1?'<rect x="'+(x-w*.22)+'" y="'+(y+h*.26)+'" width="'+(w*.44)+'" height="'+(h*.48)+'" rx="2" fill="#f8ead0" opacity=".55"/>':'<path d="M'+(x-w*.25)+' '+(y+h*.5)+'h'+(w*.5)+'" stroke="#fff4" stroke-width="2" stroke-linecap="round"/>')+'</g>';
 }
 modes.equilibrio={
  title:'Equilibrio',hint:'Suelta la pieza cuando esté sobre tu torre. ¡Un pulso preciso da más puntos!',duration:25000,min:2,team:false,
  init(ctx){return{p:Array.from({length:ctx.n},()=>({stack:[],score:0,last:-1000,hit:-1000,good:0,streak:0,kind:0}))};},
  tick(){},
  input(s,i,a,t,ctx){
   const p=s.p[i];if(!p||!a||a.k!=='drop'||!Number.isFinite(t)||t<0||t>ctx.duration||t-p.last<720)return false;
   p.last=t;const target=p.stack.length?p.stack[p.stack.length-1]:0,pos=wave(i,t),err=Math.abs(pos-target);
   if(err<=.2){p.score+=3+(p.streak>=2?1:0);p.streak++;p.good=3;}
   else if(err<=.46){p.score+=2;p.streak=0;p.good=2;}
   else if(err<=.65){p.score++;p.streak=0;p.good=1;}
   else{p.score=Math.max(0,p.score-1);p.stack.splice(Math.max(0,p.stack.length-1));p.streak=0;p.good=-1;}
   if(p.good>0){p.stack.push(Number(clamp(pos,-.72,.72).toFixed(2)));if(p.stack.length>11)p.stack.shift();p.kind++;}
   p.hit=t;return true;
  },
  snapshot(s,t,ctx){return {t:Math.round(t),p:s.p.map(p=>({s:p.stack.slice(),points:p.score,h:Math.round(p.hit),g:p.good,k:p.kind,l:Math.round(p.last)}))};},
  scores(s){return s.p.map(p=>p.score);},
  render(v,t,H){
   let out=board('EQUILIBRIO');if(!v)return out;
   const n=H.n,lane=580/n,w=Math.min(56,lane*.69),base=270;
   v.p.forEach((p,i)=>{
    const x=30+lane*(i+.5),h=13,top=base-p.s.length*h,target=p.s.length?p.s[p.s.length-1]:0,amp=Math.min(22,lane*.19),pos=wave(i,t),cx=x+pos*amp,bx=x+target*amp,pulse=Math.max(0,1-(t-p.h)/610),ready=t-p.l>=720;
    out+='<g><path d="M'+(x+lane/2)+' 104V284" stroke="#77829e" stroke-dasharray="3 10" opacity=".16"/><rect x="'+(x-lane*.43)+'" y="57" width="'+(lane*.86)+'" height="37" rx="8" fill="#19202f" stroke="'+color(H,i)+'" opacity=".95"/><text x="'+x+'" y="70" fill="#e6dfd4" text-anchor="middle" font-weight="700" font-size="9.5">'+H.name(i)+'</text><text x="'+x+'" y="87" fill="#ffd976" text-anchor="middle" font-size="19" font-weight="900">'+p.points+'</text><ellipse cx="'+x+'" cy="'+(base+5)+'" rx="'+(w/2+8)+'" ry="5" fill="#161c2a" opacity=".5"/><rect x="'+(x-w/2-3)+'" y="'+base+'" width="'+(w+6)+'" height="7" rx="2" fill="'+color(H,i)+'" stroke="#302a36" stroke-width="1"/>';
    p.s.forEach((offset,j)=>out+=stackBlock(x+offset*amp,base-(j+1)*h,w,h,p.k-p.s.length+j));
    out+='<path d="M'+(Math.max(x-lane*.42,bx-w*.4))+' '+(top-5)+'H'+Math.min(x+lane*.42,bx+w*.4)+'" stroke="#fff2aa" stroke-width="3" stroke-dasharray="4 4" opacity=".85"/><path d="M'+bx+' '+(top-37)+'V'+(top-5)+'" stroke="#f5dfad" stroke-width="1" stroke-dasharray="3 4" opacity=".5"/>'+stackBlock(cx,top-34,w,h,p.k,!ready)+'<path d="M'+cx+' '+(top-46)+'v9" stroke="'+(Math.abs(pos-target)<=.2?'#8ff3ae':'#ffdd8b')+'" stroke-width="2" stroke-linecap="round"/>';
    if(pulse>0){const lab=p.g===-1?'¡UP!':p.g===3?'¡PERFECTO!':'+'+p.g;out+='<text x="'+x+'" y="'+(Math.max(105,top-51)-14*(1-pulse))+'" text-anchor="middle" fill="'+(p.g===-1?'#fa9898':'#baf9a7')+'" stroke="#252335" stroke-width="2.5" paint-order="stroke" opacity="'+pulse.toFixed(2)+'" font-weight="900" font-size="10.5">'+lab+'</text>';}
    out+=H.avatar(i,x,342,Math.min(62,lane*.89))+'</g>';
   });return out;
  },
  controls(v,i,H){const p=v?.p?.[i];return '<div style="text-align:center;margin:4px 0"><strong>'+(p?.points||0)+' pts</strong> · '+(p?.s?.length||0)+' piezas</div>'+H.btn('SOLTAR','drop',undefined,false);}
 };
})();
