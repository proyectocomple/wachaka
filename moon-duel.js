/* Desafío de quiosco: reflejos, tres señales independientes de la red. */
(()=>{
 const M=window.WachakaMoonModes=window.WachakaMoonModes||{};
 const max=1000,stage=t=>Math.min(2,Math.max(0,Math.floor(t/5000)));
 const valid=(s,i)=>s.duel.includes(i),phase=(s,t)=>{const r=stage(t);return {r,cue:s.cues[r],on:t>=s.cues[r]&&t<s.cues[r]+1200};};
 const scoring=times=>times.reduce((sum,x)=>sum+(x===null||x<0?0:Math.max(1,max-x)),0);
 M.duelo={title:'Duelo de reflejos',hint:'Toca solamente cuando la luz se vuelva verde. Tres oportunidades.',duration:15000,min:2,team:false,onlyWinner:true,duelOnly:true,
  init(ctx){const duel=ctx.duel||[0,1];return {duel,cues:[0,1,2].map(i=>i*5000+1400+Math.floor(ctx.random()*1600)),times:Array.from({length:ctx.n},()=>[null,null,null])};},
  tick(){},input(s,i,a,t,ctx){if(a.k!=='reflex'||!valid(s,i)||!Number.isFinite(t)||t<0||t>=ctx.duration)return false;const p=phase(s,t),times=s.times[i];if(a.r!==undefined&&a.r!==p.r||times[p.r]!==null)return false;if(t>p.cue+1200)return false;times[p.r]=t<p.cue?-1:Math.round(t-p.cue);return true;},
  snapshot(s,t){return {duel:s.duel,cues:s.cues,phase:phase(s,t),times:s.times.map(a=>[...a]),points:s.times.map(scoring)};},
  actionRound(v,i,t){return phase(v,t??v.phase.r*5000).r;},
  predictAlways:true,predict(v,i,pending,t){const s={...v,times:v.times.map(a=>[...a])};for(const a of pending)this.input(s,i,a,a.t??t,{duration:15000});return {...s,phase:phase(s,t),points:s.times.map(scoring)};},
  scores(s){return s.times.map(scoring);},
  cue(v,t){const p=phase(v,t);return p.on&&t-p.cue<300?{key:'duel:'+p.r,freq:760}:null;},
  controls(v,i,H){const now=H.t??0,p=phase(v,now),res=v.times[i]?.[p.r],active=v.duel.includes(i),done=res!==null,late=now>=p.cue+1200;return active?`<p class="moon-mode-status ${res!==null?(res<0?'bad':'good'):'neutral'}">${res!==null?res<0?'¡Te adelantaste!':res+' ms · ¡Bien!':late?'Se pasó la señal':p.on?'¡AHORA!':'Espera la luz verde…'}</p><div class="moon-reflex ${p.on?'green':'red'}">${H.btn(p.on?'¡AHORA!':'ESPERA','reflex',p.r,done||late)}</div>`:'<p class="moon-wait">Estás viendo el duelo.</p>';},
  render(v,t,H){const p=phase(v,t),a=v.duel[0],b=v.duel[1],active=p.on;let out=`<rect width="640" height="360" rx="12" fill="#29283d"/><text x="24" y="31" fill="#f4d58c" font-size="17" font-weight="900">DUELO · SEÑAL ${p.r+1}/3</text><path d="M0 262H640V360H0Z" fill="#36374a"/><circle cx="320" cy="153" r="65" fill="#18242e" stroke="#807867" stroke-width="3"/><circle cx="320" cy="153" r="52" fill="${active?'#81cc9e':'#774953'}"/><text x="320" y="160" text-anchor="middle" fill="#fff4df" font-size="23" font-weight="900">${active?'¡YA!':t>p.cue+1200?'LISTO':'ESPERA'}</text>`;
   [a,b].forEach((i,j)=>{const x=j?510:130,score=v.points[i],res=v.times[i][p.r],col=H.colors[i];out+=`<ellipse cx="${x}" cy="256" rx="37" ry="9" fill="#19212b"/>${H.avatar(i,x,253,110)}<text x="${x}" y="282" fill="${col}" font-size="17" font-weight="900" text-anchor="middle">${H.esc(H.players[i].name)}</text><text x="${x}" y="310" fill="#f9edd3" font-size="20" font-weight="900" text-anchor="middle">${score} pts</text><text x="${x}" y="336" fill="#cdc9d5" font-size="13" text-anchor="middle">${res===null?'—':res<0?'Se adelantó':res+' ms'}</text>`;});return out;
  }
 };
})();
