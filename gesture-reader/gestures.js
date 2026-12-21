// Palm position maps to the mirrored preview. Require a clear gap between turns.
export class GestureState {
  constructor(armed=true){this.armed=armed;this.missing=null}
  read(hands,now,mode){
    if(!hands.length){
      this.missing??=now;
      if(now-this.missing>=320)this.armed=true;
      return {ready:this.armed};
    }
    if(this.missing!==null&&now-this.missing>=320)this.armed=true;
    this.missing=null;
    if(hands.length!==1){this.armed=false;return {multiple:true}}
    const palm=[5,9,13,17].map(i=>hands[0][i]);
    if(palm.some(p=>!Number.isFinite(p?.x)||!Number.isFinite(p?.y)))return {};
    const x=1-palm.reduce((v,p)=>v+p.x,0)/4,y=palm.reduce((v,p)=>v+p.y,0)/4;
    if(mode==='pages'){
      const turn=this.armed?(x>=.5?1:-1):0;
      this.armed=false;return {turn};
    }
    const offset=y-.5;
    return {speed:Math.sign(offset)*Math.min(1,Math.max(0,(Math.abs(offset)-.13)/.32))*950};
  }
}
export function clampPage(n,count){
  return Math.max(1,Math.min(count,Math.round(n)));
}
let resources;
async function readResources(){
  const response=await fetch(new URL('./pdfjs/resources.bin',import.meta.url));
  if(!response.ok)throw Error('Missing PDF resources');
  const bytes=new Uint8Array(await response.arrayBuffer());
  const end=4+new DataView(bytes.buffer).getUint32(0,true);
  const files=JSON.parse(new TextDecoder().decode(bytes.subarray(4,end)));
  return {files,bytes,end};
}
export class Resources {
  async fetch({kind,filename}){
    resources??=readResources().catch(e=>{resources=null;throw e});
    const {files,bytes,end}=await resources;
    const entry=files[kind+'/'+filename];
    if(!entry)throw Error('Unsupported PDF asset');
    return bytes.slice(end+entry[0],end+entry[0]+entry[1]);
  }
}
