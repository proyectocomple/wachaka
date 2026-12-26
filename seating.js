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
  const fries=[[49,55,-22],[56,55,9],[63,50,-8],[72,52,14],[79,53,-12],[85,57,19],[53,67,24],[62,66,-29],[72,64,32],[79,67,-14],[66,70,64]].map(([x,y,a])=>`<rect x="${x}" y="${y}" width="6.2" height="19" rx="1.8" transform="rotate(${a} ${x+3} ${y+9.5})" fill="#E9B755" stroke="#9B663A" stroke-width=".8"/>`).join('');
  const crackers=[[100,112,-21],[101,127,16],[109,142,-12],[127,143,18],[146,131,28],[147,115,-19],[137,102,12],[112,102,-20]].map(([x,y,a])=>`<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-7" y="-5" width="14" height="10" rx="2" fill="#C89956" stroke="#916337" stroke-width="1"/><path d="M-3 -2h.1m6 0h.1m-6 4h.1m6 0h.1" stroke="#8A6034" stroke-width="1.7" stroke-linecap="round"/></g>`).join('');
  const glasses=glassPositions(n).map(([x,y],i)=>`<g class="mesa-glass" data-seat-glass="${i}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)})"><circle cy="1" r="11" fill="#553629" opacity=".18"/><circle r="9" fill="#F4E2BD" stroke="#48382E" stroke-width="1.5"/><circle r="6.6" fill="${['#C98846','#A95D43','#D0A256','#8B795D'][i%4]}" stroke="#795137" stroke-width=".7"/><rect x="-3.8" y="-3.6" width="4.7" height="4.5" rx="1" transform="rotate(-12)" fill="#EBD6AE" opacity=".8"/><rect x="1.1" y="1" width="3.8" height="3.8" rx=".8" transform="rotate(17)" fill="#E9D4B1" opacity=".65"/></g>`).join('');
  return `<svg class="mesa-art" viewBox="0 0 200 200" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
   <g fill="none" stroke="#65402F" stroke-width="1.2" opacity=".14"><path d="M5 35H195M5 81H195M5 127H195M5 169H195"/><path d="M22 41q24-3 43 0m66 42q35 4 47 0M31 171q22-3 34 0" stroke-linecap="round"/></g>
   <g stroke="#48362A" stroke-width="1.5" stroke-linejoin="round">
    <!-- Papas fritas en plato -->
    <ellipse cx="67" cy="72" rx="29" ry="20" fill="#604333" opacity=".17" stroke="none"/>
    <ellipse cx="67" cy="68" rx="29" ry="20" fill="#F0D8A9"/><ellipse cx="67" cy="68" rx="24" ry="15" fill="#DEC291" stroke="#A78A62" stroke-width=".9"/>
    ${fries}<circle cx="67" cy="76" r="2.2" fill="#A75A3D" stroke="none"/>
    <!-- Botellas y tragos compartidos -->
    <g transform="translate(116 53) rotate(-15)"><ellipse cx="0" cy="17" rx="9" ry="4" fill="#533729" opacity=".18" stroke="none"/><path d="M-4-19v9L-8-5v21Q-8 19-5 19H5Q8 19 8 16V-5L4-10v-9z" fill="#55765B"/><path d="M-8 2H8V12H-8z" fill="#D6BD85"/><path d="M-3-19h6v-4h-6z" fill="#B58B5C"/></g>
    <g transform="translate(141 63) rotate(12)"><ellipse cx="0" cy="10" rx="11" ry="4" fill="#533729" opacity=".18" stroke="none"/><path d="M-11-9H11L8 12H-8z" fill="#E2C9A1"/><path d="M-9-3H9L7 10H-7z" fill="#A95F45" stroke="none"/><ellipse cy="-9" rx="11" ry="4" fill="#D6B385"/><ellipse cy="-9" rx="8.2" ry="2.4" fill="#B06D52" stroke="none"/><path d="M3-9L8-21H12" stroke="#E8C580" stroke-width="2" fill="none"/><path d="M-7-12q-2-7 5-9q3 5 1 10z" fill="#8A9B57"/></g>
    <!-- Queso crema con soya, galletitas alrededor -->
    <ellipse cx="122" cy="125" rx="35" ry="26" fill="#624632" opacity=".17" stroke="none"/>
    <ellipse cx="122" cy="121" rx="35" ry="26" fill="#D9E1CC"/><ellipse cx="122" cy="121" rx="30" ry="21" fill="#F0E3C4" stroke="#A8AE8C" stroke-width=".8"/>
    ${crackers}<rect x="112" y="109" width="24" height="22" rx="4" fill="#F0E7C9" stroke="#AA9876"/><path d="M114 115q7-4 11 1t9-1m-20 7q6-2 10 2t10-1m-16 5q6-4 12-1" fill="none" stroke="#70452F" stroke-linecap="round" stroke-width="2.1"/><circle cx="117" cy="112" r="1.4" fill="#926040" stroke="none"/>
    <!-- Picoteo / aceitunas -->
    <ellipse cx="62" cy="128" rx="19" ry="15" fill="#634630" opacity=".16" stroke="none"/><ellipse cx="62" cy="124" rx="19" ry="15" fill="#BE775B"/><ellipse cx="62" cy="122" rx="15" ry="11" fill="#8F593F" stroke="none"/>
    <g stroke="none"><ellipse cx="55" cy="118" rx="4.6" ry="3.8" fill="#A3A067"/><ellipse cx="65" cy="116" rx="4.6" ry="3.7" fill="#7F9255"/><ellipse cx="69" cy="125" rx="4.6" ry="3.6" fill="#99904F"/><ellipse cx="58" cy="127" rx="4.4" ry="3.6" fill="#B8A86A"/><ellipse cx="63" cy="122" rx="4.2" ry="3.6" fill="#8B9557"/><circle cx="55" cy="118" r="1.3" fill="#76543A"/><circle cx="69" cy="125" r="1.2" fill="#76543A"/></g>
   </g>${glasses}</svg>`;
 }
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
  el.replaceChildren(table);
  const xy=layout(people.length);
  people.forEach((p,i)=>{
   const seat=document.createElement(interactive?'button':'div');seat.className='mesa-seat';
   if(interactive){seat.type='button';seat.dataset.seat=String(i);seat.setAttribute('aria-pressed',String(selected===i));}
   else seat.setAttribute('role','group');
   if(selected===i)seat.classList.add('chosen');if(mine&&mine===p._mpId)seat.classList.add('mine');
   const [x,y]=xy[i];seat.style.setProperty('--mx',x+'%');seat.style.setProperty('--my',y+'%');
   const prev=people[(i+people.length-1)%people.length],next=people[(i+1)%people.length];
   const info=`Asiento ${i+1}: ${p.name}. Derecha: ${prev.name}. Izquierda: ${next.name}.`;
   seat.title=info;seat.setAttribute('aria-label',info+(interactive?' Seleccionar para intercambiar.':''));
   const chair=document.createElement('span');chair.className='mesa-chair';chair.setAttribute('aria-hidden','true');
   const face=document.createElement('span');face.className='mesa-avatar';face.innerHTML=avatar(p,84);
   const name=document.createElement('span');name.className='mesa-name';name.textContent=`${i+1}. ${p.name}${mine&&mine===p._mpId?' · tú':''}`;
   seat.append(chair,face,name);el.append(seat);
  });
 }
 window.WachakaSeating={layout,glassPositions,tableArt,swap,reconcile,render};
})();
