// Browser-local PCM ring. The stream is mixed to mono and resampled in the audio thread.
class Capture extends AudioWorkletProcessor {
  constructor(){super(); this.total=0; this.n=0; this.phase=0; this.data=new Float32Array(1600); this.i=0}
  process(inputs){
    const c=inputs[0]; if(!c?.length)return true;
    for(let i=0;i<c[0].length;i++){
      let v=0; for(const ch of c)v+=ch[i];
      this.total+=v/c.length; this.n++; this.phase+=16000;
      if(this.phase>=sampleRate){
        this.phase-=sampleRate; this.data[this.i++]=this.total/this.n; this.total=this.n=0;
        if(this.i===1600){this.port.postMessage(this.data,[this.data.buffer]);this.data=new Float32Array(1600);this.i=0}
      }
    }
    return true;
  }
}
registerProcessor('local-capture',Capture);
