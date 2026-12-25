/* Sequenced event transport, independent of Supabase and the game DOM. */
export class EventWriter {
  constructor(send, { batchMs = 35, retryMs = 350, onError = () => {} } = {}) {
    Object.assign(this, {send,batchMs,retryMs,onError});
    this.seq=0; this.zero=performance.now(); this.queue=[]; this.timer=null; this.sending=false; this.closed=false;
  }
  event(kind,payload={}) {
    if(this.closed)return;
    const row={seq:++this.seq,at_ms:Math.round(performance.now()-this.zero),kind,payload};
    this.queue.push(row);this.schedule(this.batchMs);
    return row.seq;
  }
  schedule(ms) {
    if(this.closed||this.sending||this.timer!==null)return;
    this.timer=setTimeout(()=>{this.timer=null;void this.flush()},ms);
  }
  async flush(){
    if(this.closed||this.sending||!this.queue.length)return;
    this.sending=true;
    const batch=this.queue.slice(0,40);
    try{await this.send(batch); this.queue.splice(0,batch.length);this.retryMs=350;this.onError(null);}
    catch(e){this.onError(e);this.retryMs=Math.min(this.retryMs*2,4000);}
    finally{this.sending=false;if(this.queue.length)this.schedule(this.retryMs>350?this.retryMs:0);}
  }
  close(){this.closed=true;clearTimeout(this.timer);}
}
export class EventPlayer {
  constructor(apply,{bufferMs=320,fromSeq=0,onGap=()=>{},onError=console.error}={}) {
    Object.assign(this,{apply,bufferMs,onGap,onError});
    this.last=fromSeq;this.pending=new Map();this.timer=null;this.anchor=null;this.lastAt=null;this.lastLocal=null;this.closed=false;
  }
  push(rows) {
    if(this.closed)return;
    for(const row of rows||[]) {
      if(Number.isSafeInteger(row.seq)&&row.seq>this.last&&Number.isFinite(row.at_ms)&&!this.pending.has(row.seq))this.pending.set(row.seq,row);
    }
    this.pump();
  }
  pump(){
    if(this.closed||this.timer!==null)return;
    const row=this.pending.get(this.last+1);
    if(!row){if(this.pending.size)this.onGap(this.last);return;}
    const now=performance.now();
    if(this.anchor===null)this.anchor=now+this.bufferMs-row.at_ms;
    let target=this.anchor+row.at_ms;
    // Never squash the gap between two already recorded events after
    // a slow packet. Rebase the timeline instead of skipping an animation.
    if(this.lastAt!==null)target=Math.max(target,this.lastLocal+Math.max(0,row.at_ms-this.lastAt));
    if(target<now-25){this.anchor=now-row.at_ms;target=now;}
    this.timer=setTimeout(()=>{
      this.timer=null;if(this.closed)return;
      try{this.apply(row);}catch(e){this.onError(e,row);}
      this.pending.delete(row.seq);this.last=row.seq;this.lastAt=row.at_ms;this.lastLocal=performance.now();
      this.pump();
    },Math.max(0,target-now));
  }
  close(){this.closed=true;clearTimeout(this.timer);this.pending.clear();}
}
