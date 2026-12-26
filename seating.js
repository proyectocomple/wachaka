(()=>{
 'use strict';
 const sides=[[0,0,0,0],[1,0,0,0],[1,0,1,0],[1,1,1,0],[1,1,1,1],[2,1,1,1],[2,1,2,1],[2,2,2,1],[2,2,2,2]];
 function layout(n){
  const out=[]; (sides[Math.max(0,Math.min(8,n|0))]||sides[0]).forEach((count,side)=>{
   for(let i=0;i<count;i++){
    const a=count===1?50:34+32*i;
    out.push(side===0?[a,13]:side===1?[87,a]:side===2?[100-a,87]:[13,100-a]);
   }
  });return out;
 }
 // Each glass is placed along the corresponding inward-facing table edge.
 function glassPositions(n){
  const toTable=v=>200*(v-24)/52;
  return layout(n).map(([x,y])=>y===13?[toTable(x),20]:x===87?[180,toTable(y)]:y===87?[toTable(x),180]:[20,toTable(y)]);
 }
 function tableArt(n){
  const fries=[[47,52,-24],[56,50,11],[65,47,-6],[72,49,18],[81,51,-11],[86,58,19],[52,64,24],[62,65,-28],[72,63,32],[80,67,-14],[66,70,64]].map(([x,y,a],i)=>`<rect x="${x}" y="${y}" width="6.4" height="20" rx="1.8" transform="rotate(${a} ${x+3.2} ${y+10})" fill="${i%3===0?'#DCA44D':'#E8B961'}" stroke="#9E783F" stroke-width=".65"/>`).join('');
  const crackers=[[98,108,-20],[99,126,15],[108,143,-12],[128,144,20],[146,132,28],[148,114,-15],[137,100,12],[111,100,-19]].map(([x,y,a],i)=>`<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-7-4Q-7-6-4-6H5Q7-6 7-3V4Q7 6 4 6H-5Q-7 6-7 3Z" fill="${i%2?'#D3AA6D':'#C89B60'}" stroke="#987348" stroke-width=".8"/><path d="M-3 -2h.1m6 0h.1m-6 4h.1m6 0h.1" stroke="#987348" stroke-width="1.45" stroke-linecap="round"/></g>`).join('');
  const glasses=glassPositions(n).map(([x,y],i)=>`<g class="mesa-glass" data-seat-glass="${i}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)})"><ellipse cy="6" rx="12.5" ry="9" fill="#604A39" opacity=".18"/><path d="M-12-8Q-13-11-8-13L8-12Q12-10 12-6L10 10Q8 13 4 13L-10 11Q-13 9-13 4Z" fill="${['#D9C3A0','#BAC0A1','#D7B898','#C6BDA5'][i%4]}" stroke="#9B7958" stroke-width=".55"/><path d="M-8-5Q0-8 8-5L6.8 7Q0 12-6.8 7Z" fill="#E1CBB0" stroke="#785F45" stroke-width=".9"/><path d="M-6.2 .5Q0-1 6.2 .5L5.2 6.1Q0 10-5.2 6.1Z" fill="${['#B8844D','#946A52','#C9A15B','#8A9380'][i%4]}"/><ellipse cy="-4.5" rx="8" ry="5" fill="#E5D2B6" stroke="#795F48" stroke-width=".9"/><ellipse cy="-4.3" rx="6.3" ry="3.4" fill="${['#BC8952','#A16F54','#D5AE64','#A3A183'][i%4]}"/><rect x="-3.4" y="-7" width="4.4" height="3.4" rx=".8" transform="rotate(-8)" fill="#E5D6B8" opacity=".8"/><rect x=".9" y="-4.8" width="3.3" height="3" rx=".7" transform="rotate(13)" fill="#E3D4B8" opacity=".62"/></g>`).join('');
  return `<svg class="mesa-art" viewBox="0 0 200 200" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
   <!-- Tablas de madera aceitada, talladas sin brillo ni gradiente -->
   <g stroke="#775437" stroke-width=".75" opacity=".26"><path d="M0 35Q74 38 200 34M0 78Q112 75 200 79M0 124Q100 126 200 123M0 166Q87 163 200 167" fill="none"/><path d="M12 16q28-4 45 1m101 24q20 3 30 0M14 94q24-6 42-2m79 48q27 4 50-2M11 185q30-5 49 1" stroke-linecap="round" fill="none"/></g>
   <g fill="#7D593A" opacity=".15"><ellipse cx="121" cy="17" rx="5" ry="1.4"/><ellipse cx="121" cy="17" rx="1.5" ry=".65"/><ellipse cx="26" cy="142" rx="4" ry="1.2"/></g>
   <!-- Camino de mesa tejido e irregular -->
   <path d="M42 38Q100 36 158 40L161 159Q99 163 40 159Z" fill="#C8B28D" stroke="#9D8060" stroke-width="1.2"/>
   <g fill="none" stroke="#A68D6C" opacity=".45" stroke-width=".9"><path d="M44 46H156M42 51H158M43 149H157M43 154H158"/><path d="M52 42L50 157M149 42L151 158" stroke-dasharray="2 2"/></g>
   <g stroke="#A68D6C" stroke-width=".7" stroke-linecap="round" opacity=".65">${Array.from({length:16},(_,i)=>`<path d="M${48+i*7} 40v-3m0 123v3"/>`).join('')}</g>
   <!-- Papas fritas con pocillo y detalles del plato -->
   <g stroke="#795D40" stroke-linejoin="round"><ellipse cx="66" cy="72" rx="30" ry="22" fill="#80613D" opacity=".19" stroke="none"/><path d="M37 66Q38 45 66 43Q95 42 97 66Q96 88 67 89Q38 88 37 66Z" fill="#D9C4A0" stroke-width="1.35"/><ellipse cx="67" cy="66" rx="24" ry="17" fill="#EAD6AF" stroke="#AA906D" stroke-width=".75"/>${fries}<ellipse cx="86" cy="80" rx="9" ry="5.5" fill="#B6865E" stroke-width=".9"/><ellipse cx="86" cy="79" rx="7" ry="3.8" fill="#A8664D" stroke="none"/></g>
   <!-- Botella, limón y trago preparado -->
   <g transform="translate(117 54) rotate(-11)" stroke="#634D38" stroke-width="1.2" stroke-linejoin="round"><ellipse cy="17" rx="10" ry="5" fill="#73543C" opacity=".17" stroke="none"/><path d="M-4-19v9L-8-4v19Q-8 19-5 19H5Q8 19 8 15V-4L4-10v-9z" fill="#65765A"/><path d="M-8 1Q0-1 8 1V12Q0 14-8 12z" fill="#C8B794" stroke="#887C5D" stroke-width=".7"/><path d="M-3-18H3v-5H-3z" fill="#A68B65"/><path d="M-4 5H4M-3 8H3" stroke="#8A7F63" stroke-width=".8"/></g>
   <g transform="translate(143 64) rotate(10)" stroke="#6C503B" stroke-width="1.1"><ellipse cy="14" rx="12" ry="5" opacity=".16" fill="#76563C" stroke="none"/><path d="M-11-8H11L8 13H-8Z" fill="#DEC6A4"/><path d="M-9-1H9L7 11H-7Z" fill="#BA815F" stroke="none"/><ellipse cy="-8" rx="11" ry="4.6" fill="#D9BE97"/><ellipse cy="-8" rx="8.7" ry="3" fill="#BD8667" stroke="none"/><path d="M2-10L7-19H12" stroke="#C7A678" stroke-width="2" fill="none"/><path d="M-8-12q-3-7 5-10q4 5 2 11z" fill="#89996F" stroke-width=".8"/></g>
   <!-- Queso crema con soya y galletas en cerámica -->
   <ellipse cx="122" cy="127" rx="35" ry="27" fill="#6A5039" opacity=".16"/>
   <path d="M87 121Q87 96 122 95Q157 96 157 121Q157 147 122 149Q87 147 87 121Z" fill="#B8C3A8" stroke="#6D7860" stroke-width="1.3"/><ellipse cx="122" cy="121" rx="30" ry="22" fill="#E4D5B4" stroke="#93A28A" stroke-width=".9"/>${crackers}
   <path d="M111 109Q112 106 116 105L132 106Q137 107 137 111L136 126Q133 130 127 131L113 129Q110 127 110 124Z" fill="#DDD2B6" stroke="#A8987A" stroke-width=".95"/><path d="M111 110Q116 106 132 107Q137 109 135 116L134 124Q118 124 111 120Z" fill="#F0E4C8"/><path d="M114 112q7-4 11 1t9-1m-20 7q6-2 10 2t9-1m-14 6q5-3 11-1" fill="none" stroke="#79513C" stroke-linecap="round" stroke-width="1.9"/>
   <!-- Picoteo, aceitunas y miguitas -->
   <ellipse cx="61" cy="130" rx="20" ry="16" fill="#6B503D" opacity=".16"/><path d="M40 122Q42 109 62 109Q81 110 82 122Q80 137 62 139Q43 137 40 122Z" fill="#B58068" stroke="#855E4A" stroke-width="1.2"/><ellipse cx="62" cy="121" rx="17" ry="11" fill="#9A6A50"/><g stroke="none"><ellipse cx="53" cy="119" rx="5" ry="3.8" fill="#9D9E71"/><ellipse cx="63" cy="116" rx="4.9" ry="3.6" fill="#82946A"/><ellipse cx="70" cy="124" rx="4.7" ry="3.6" fill="#A0A068"/><ellipse cx="57" cy="127" rx="5" ry="3.5" fill="#B5A77A"/><ellipse cx="63" cy="123" rx="4.3" ry="3.6" fill="#8B966D"/><circle cx="53" cy="119" r="1.2" fill="#775B44"/><circle cx="70" cy="124" r="1.3" fill="#775B44"/></g>
   <g fill="#A68054" opacity=".6"><circle cx="80" cy="104" r="1.3"/><circle cx="86" cy="101" r=".7"/><circle cx="85" cy="153" r="1.2"/><circle cx="91" cy="150" r=".8"/><circle cx="70" cy="141" r=".8"/></g>
   ${glasses}</svg>`;
 }
 // Pose seated: compress only the legs of our existing avatar SVG, never the whole body.
 // The avatar engine draws the leg group twice (outline + original paint).
 function seatedAvatar(svg){
  let old=null,compressed=null,count=0;
  const pose=String(svg).replace(/transform="translate\(0 ([+\-\d.eE]+)\) scale\(1 ([+\-\d.eE]+)\)"/g,(all,dy,scale)=>{
   const h=Number(scale),y=Number(dy);
   if(!Number.isFinite(h)||h<.85||h>1.5||Math.abs(y-9.8*(1-h))>.001)return all;
   if(old!==null&&Math.abs(h-old)>1e-5)return all;
   old=h;compressed=h*.61;count++;
   return `transform="translate(0 ${(9.8*(1-compressed)).toFixed(4)}) scale(1 ${compressed.toFixed(4)})"`;
  });
  if(count!==2)return String(svg);
  return pose.replace(/viewBox="(-?[\d.]+) (-?[\d.]+) ([\d.]+) ([\d.]+)"/,(all,x,y,w,h)=>`viewBox="${x} ${y} ${w} ${(+h-21.6*(old-compressed)).toFixed(3)}"`);
 }
 const chairArt='<svg viewBox="0 0 68 74" aria-hidden="true" focusable="false"><g stroke="#634936" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 43V13Q12 7 18 7Q34 3 50 7Q56 7 56 14V43" fill="none" stroke="#9B7657" stroke-width="6"/><path d="M16 16Q34 11 52 16M16 28Q34 24 52 28" fill="none" stroke="#9A7556" stroke-width="4"/><path d="M13 50l4 19m38-19-4 19" fill="none" stroke="#715039" stroke-width="5"/><path d="M10 45Q34 38 58 45L56 53Q34 61 12 53Z" fill="#B08A64"/><path d="M18 51Q34 56 50 51" fill="none" stroke="#876449" stroke-width="1.2"/></g></svg>';
 function swap(people,a,b){const out=people.slice();if(Number.isInteger(a)&&Number.isInteger(b)&&a>=0&&b>=0&&a<out.length&&b<out.length&&a!==b)[out[a],out[b]]=[out[b],out[a]];return out;}
 function reconcile(people,rows,excluded,clean){
  const remote=new Map((Array.isArray(rows)?rows:[]).filter(r=>r&&typeof r.id==='string').map(r=>[r.id,r]));
  const out=people.filter(p=>!p._mpId||remote.has(p._mpId)&&!excluded.has(p._mpId));
  const kept=new Set(out.map(p=>p._mpId));
  for(const [id,r] of remote)if(!kept.has(id)&&!excluded.has(id)){out.push({...clean(r.character||r),_mpId:id});kept.add(id);}
  return out.slice(0,8);
 }
 function render(el,people,avatar,{interactive=false,selected=-1,mine=null}={}){
  if(!el)return;
  const table=document.createElement('div');table.className='mesa-surface';table.setAttribute('aria-hidden','true');
  table.innerHTML=tableArt(people.length);
  const rug=document.createElement('div');rug.className='mesa-rug';rug.setAttribute('aria-hidden','true');
  const stand=document.createElement('div');stand.className='mesa-stand';stand.setAttribute('aria-hidden','true');
  el.replaceChildren(rug,stand,table);
  const xy=layout(people.length);
  people.forEach((p,i)=>{
   const seat=document.createElement(interactive?'button':'div');seat.className='mesa-seat';
   if(interactive){seat.type='button';seat.dataset.seat=String(i);seat.setAttribute('aria-pressed',String(selected===i));}
   else seat.setAttribute('role','group');
   if(selected===i)seat.classList.add('chosen');if(mine&&mine===p._mpId)seat.classList.add('mine');
   const [x,y]=xy[i];seat.style.setProperty('--mx',x+'%');seat.style.setProperty('--my',y+'%');
   seat.dataset.side=y===13?'back':x===87?'right':y===87?'front':'left';seat.style.setProperty('--breath',(i*.37)+'s');
   const prev=people[(i+people.length-1)%people.length],next=people[(i+1)%people.length];
   const info=`Asiento ${i+1}: ${p.name}. Derecha: ${prev.name}. Izquierda: ${next.name}.`;
   seat.title=info;seat.setAttribute('aria-label',info+(interactive?' Seleccionar para intercambiar.':''));
   const chair=document.createElement('span');chair.className='mesa-chair';chair.setAttribute('aria-hidden','true');chair.innerHTML=chairArt;
   const face=document.createElement('span');face.className='mesa-avatar';face.innerHTML=seatedAvatar(avatar(p,84));
   const name=document.createElement('span');name.className='mesa-name';name.textContent=`${i+1}. ${p.name}${mine&&mine===p._mpId?' · tú':''}`;
   seat.append(chair,face,name);el.append(seat);
  });
 }
 window.WachakaSeating={layout,glassPositions,tableArt,seatedAvatar,swap,reconcile,render};
})();

