/* Preferencia LOCAL de Wachaka. Por defecto respeta la del sistema; el
   usuario puede elegir animaciones completas o reducidas solo para el juego. */
(()=>{
 'use strict';
 const root=document.documentElement,key='wachaka-motion-mode-v1',media=window.matchMedia?.('(prefers-reduced-motion: reduce)');
 const allowed=new Set(['auto','full','reduced']);
 let mode='auto';
 try{const saved=localStorage.getItem(key);if(allowed.has(saved))mode=saved}catch{}
 function setMode(value,persist=true){
  if(!allowed.has(value))return false;
  mode=value;if(persist)try{localStorage.setItem(key,mode)}catch{}
  apply();return true;
 }
 function apply(){
  const system=!!media?.matches,reduced=mode==='reduced'||(mode==='auto'&&system);
  root.dataset.motionMode=mode;root.dataset.motion=reduced?'reduced':'full';root.dataset.systemMotion=system?'reduced':'full';
  const button=document.getElementById('motion-mode'),label=mode==='auto'?'automáticas':mode==='full'?'completas':'reducidas';
  if(button){const info='Animaciones '+label+' · '+(reduced?'reducidas':'completas')+' (sistema: '+(system?'reducido':'completo')+')';button.title=info+' · clic para cambiar';button.setAttribute('aria-label',info+'. Cambiar modo');button.dataset.mode=mode;const badge=button.querySelector('span');if(badge)badge.textContent=mode==='auto'?'A':mode==='full'?'✓':'−'}
  document.dispatchEvent(new Event('wachaka-motion-change'));
 }
 try{
  const url=new URL(window.location.href),requested=url.searchParams.get('motion');
  if(allowed.has(requested)){
   mode=requested;try{localStorage.setItem(key,mode)}catch{}
   // Tras activar el enlace, la elección sigue guardada incluso en la URL normal.
   url.searchParams.delete('motion');try{window.history.replaceState(null,'',url.href)}catch{}
  }
 }catch{}
 window.WachakaMotion={get mode(){return mode},reduced:()=>root.dataset.motion==='reduced',systemReduced:()=>!!media?.matches,setMode};
 function init(){
  const b=document.getElementById('motion-mode');if(b)b.addEventListener('click',()=>setMode(mode==='auto'?'full':mode==='full'?'reduced':'auto'));
  apply()
 }
 media?.addEventListener?.('change',apply);
 window.addEventListener('storage',e=>{if(e.key===key)setMode(allowed.has(e.newValue)?e.newValue:'auto',false)});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
 apply();
})();
