/* Secuencias durables con reproducción de baja latencia.
   Se conserva cada evento, incluso si llega tarde o fuera de orden. */
export class EventWriter {
  constructor(send,{batchMs=8,retryMs=120,onError=()=>{},fastSend=null}={}){
    Object.assign(this,{send,batchMs,retryMs,onError,fastSend});
    this.fastQueue=[];this.fastTimer=null;
    this.baseRetry=retryMs;this.seq=0;this.zero=performance.now();
    this.queue=[];this.timer=null;this.sending=false;this.closed=false;
  }
  event(kind,payload={}){
    if(this.closed)return;
    const row={seq:++this.seq,at_ms:Math.round(performance.now()-this.zero),kind,payload};
    this.queue.push(row);
    if(this.fastSend){this.fastQueue.push(row);if(this.fastTimer===null)this.fastTimer=setTimeout(()=>{
       this.fastTimer=null;const fast=this.fastQueue.splice(0);if(this.closed)return;
       try{void Promise.resolve(this.fastSend(fast)).catch(()=>{})}catch{}
     },4);}
    this.schedule(this.batchMs);return row.seq;
  }
  schedule(ms){
    if(this.closed||this.sending||this.timer!==null)return;
    this.timer=setTimeout(()=>{this.timer=null;void this.flush()},ms);
  }
  async flush(){
    if(this.closed||this.sending||!this.queue.length)return;
    this.sending=true;const batch=this.queue.slice(0,40);
    try{await this.send(batch);this.queue.splice(0,batch.length);this.retryMs=this.baseRetry;this.onError(null);}
    catch(e){this.onError(e);this.retryMs=Math.min(Math.max(20,this.retryMs*2),3000);}
    finally{this.sending=false;if(this.queue.length)this.schedule(this.retryMs>this.baseRetry?this.retryMs:0);}
  }
  close(){this.closed=true;clearTimeout(this.timer);clearTimeout(this.fastTimer);this.fastQueue.length=0;}
}
export class EventPlayer {
  constructor(apply,{bufferMs=65,fromSeq=0,onGap=()=>{},onError=console.error}={}){
    Object.assign(this,{apply,bufferMs,onGap,onError});
    this.last=fromSeq;this.pending=new Map();this.timer=null;this.anchor=null;
    this.lastAt=null;this.lastLocal=null;this.closed=false;this.gap=null;
  }
  push(rows){
    if(this.closed)return;
    const received=performance.now();
    for(const row of rows||[]){
      if(Number.isSafeInteger(row.seq)&&row.seq>this.last&&Number.isFinite(row.at_ms)&&!this.pending.has(row.seq))
        this.pending.set(row.seq,{row,received});
    }
    this.pump();
  }
  target(entry,now){
    const {row,received}=entry;
    if(this.anchor===null)this.anchor=received+this.bufferMs-row.at_ms;
    const hostGap=this.lastAt===null?0:Math.max(0,row.at_ms-this.lastAt);
    // Una pausa humana ya transcurrió en ambos dispositivos. Aprovecharla
    // para recuperar retraso acumulado, sin acelerar una secuencia pendiente.
    const idle=hostGap>=1100&&this.lastLocal!==null&&
      received-this.lastLocal>=Math.max(850,hostGap-300);
    if(idle)this.anchor=Math.min(this.anchor,received+this.bufferMs-row.at_ms);
    let target=this.anchor+row.at_ms;
    // No acumular el coste de pintar el DOM ni la imprecisión de setTimeout.
    // Tolerancia pequeña: un salto de 520ms sigue durando al menos 512ms.
    if(this.lastLocal!==null&&!idle)
      target=Math.max(target,this.lastLocal+Math.max(0,hostGap-8));
    // Si una entrega se retrasó, reanclar cuando realmente se reproduce.
    // No comprimir la animación que sigue ni saltar filas.
    if(target<now-25){this.anchor=Math.max(this.anchor,now-row.at_ms);target=now;}
    return target;
  }
  pump(){
    if(this.closed||this.timer!==null)return;
    const entry=this.pending.get(this.last+1);
    if(!entry){if(this.pending.size&&this.gap!==this.last){this.gap=this.last;this.onGap(this.last)}return;}
    this.gap=null;
    const target=this.target(entry,performance.now());
    this.timer=setTimeout(()=>{this.timer=null;if(this.closed)return;this.playDue(entry)},Math.max(0,target-performance.now()));
  }
  playDue(entry){
    // El tiempo de inicio (no de fin del render) define la cadencia.
    const play=e=>{
      const row=e.row,started=performance.now();
      try{this.apply(row)}catch(err){this.onError(err,row)}
      this.pending.delete(row.seq);this.last=row.seq;this.lastAt=row.at_ms;this.lastLocal=started;
    };
    play(entry);
    // Eventos de un mismo instante (sonido, estado, escena) no pagan
    // un setTimeout por cada fila. La separación de cuadros reales se respeta.
    for(let i=0;i<24&&!this.closed;i++){
      const next=this.pending.get(this.last+1);if(!next||next.row.at_ms!==this.lastAt)break;
      play(next);
    }
    this.pump();
  }
  close(){this.closed=true;clearTimeout(this.timer);this.pending.clear();}
}
