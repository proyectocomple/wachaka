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
  const arrow=document.createElement('span');arrow.className='mesa-arrow';arrow.textContent='↻';
  const label=document.createElement('span');label.className='mesa-label';label.textContent='Mesa';table.append(arrow,label);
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
   const order=document.createElement('span');order.className='mesa-order';order.textContent=String(i+1);
   const name=document.createElement('span');name.className='mesa-name';name.textContent=p.name+(mine&&mine===p._mpId?' · tú':'');
   seat.append(chair,face,order,name);el.append(seat);
  });
 }
 window.WachakaSeating={layout,swap,reconcile,render};
})();
