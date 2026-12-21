const labels=["person", "bicycle", "car", "motorcycle", "airplane", "bus", "train", "truck", "boat", "traffic light", "fire hydrant", "???", "stop sign", "parking meter", "bench", "bird", "cat", "dog", "horse", "sheep", "cow", "elephant", "bear", "zebra", "giraffe", "???", "backpack", "umbrella", "???", "???", "handbag", "tie", "suitcase", "frisbee", "skis", "snowboard", "sports ball", "kite", "baseball bat", "baseball glove", "skateboard", "surfboard", "tennis racket", "bottle", "???", "wine glass", "cup", "fork", "knife", "spoon", "bowl", "banana", "apple", "sandwich", "orange", "broccoli", "carrot", "hot dog", "pizza", "donut", "cake", "chair", "couch", "potted plant", "bed", "???", "dining table", "???", "???", "toilet", "???", "tv", "laptop", "mouse", "remote", "keyboard", "cell phone", "microwave", "oven", "toaster", "sink", "refrigerator", "???", "book", "clock", "vase", "scissors", "teddy bear", "hair drier", "toothbrush"];
import {loadLiteRt,loadAndCompile,Tensor} from './vision/lite.mjs';
let engine,net,det;
const url=f=>new URL('./vision/'+f,import.meta.url).href;
const canvas=document.createElement('canvas'),g=canvas.getContext('2d',{willReadFrequently:true});
const objects=document.createElement('canvas'),o=objects.getContext('2d',{willReadFrequently:true});
export async function initialize(){
  engine??=await loadLiteRt(url('litert_wasm_compat_internal.js'));
  net??=await loadAndCompile(url('movenet.tflite'),{accelerator:'wasm'});
}
export async function loadObjects(){
  det??=await loadAndCompile(url('objects.tflite'),{accelerator:'wasm'});
}
async function run(frame,n,m,c,pad){
  const w=frame.videoWidth||frame.naturalWidth,h=frame.videoHeight||frame.naturalHeight;
  const dw=pad?Math.round(n*w/Math.max(w,h)):n,dh=pad?Math.round(n*h/Math.max(w,h)):n;
  const x=Math.floor((n-dw)/2),y=Math.floor((n-dh)/2);
  if(c.canvas.width!==n)c.canvas.width=c.canvas.height=n;
  c.fillStyle='#000';c.fillRect(0,0,n,n);c.imageSmoothingQuality='high';c.drawImage(frame,x,y,dw,dh);
  const rgba=c.getImageData(0,0,n,n).data,rgb=new Uint8Array(n*n*3);
  c.clearRect(0,0,n,n);
  for(let i=0,k=0;i<rgba.length;i+=4){rgb[k++]=rgba[i];rgb[k++]=rgba[i+1];rgb[k++]=rgba[i+2]}
  const input=new Tensor(rgb,[1,n,n,3]);let out;
  try{out=await m.run(input);return {x,y,dw,dh,data:out.map(r=>r.toTypedArray().slice())}}
  finally{input.delete();out?.forEach(r=>r.delete())}
}
const jointMap=[0,2,5,7,8,11,12,13,14,15,16,23,24,25,26,27,28];
export async function persons(frame){
  const {x,y,dw,dh,data:[j]}=await run(frame,192,net,g,true);
  const p=Array.from({length:33},()=>({visibility:0,presence:0,x:0,y:0}));
  jointMap.forEach((id,i)=>{
    const score=j[i*3+2],min=(id===13||id===14)?.27:.33;
    p[id]={x:(j[i*3+1]*192-x)/dw,y:(j[i*3]*192-y)/dh,visibility:score>=min?1:0,presence:1};
  });
  return [11,12,23,24].filter(i=>p[i].visibility).length>=2?[p]:[];
}
// EfficientDet Lite0, 320px. Decode the five feature maps, then suppress overlapping anchors.
function decode(i,b,score,id){
  const start=i*4;
  for(const n of [40,20,10,5,3]){
    if(i>=n*n*9){i-=n*n*9;continue}
    const s=3/n*Math.pow(2,Math.floor(i%9/3)/3),ratio=[1,Math.SQRT2,Math.SQRT1_2][i%3];
    const ch=s/ratio,cw=s*ratio,h=ch*Math.exp(b[start+2]),w=cw*Math.exp(b[start+3]);
    const y=(Math.floor(i/9/n)+.5)/n+ch*b[start]-h/2;
    const x=(Math.floor(i/9)%n+.5)/n+cw*b[start+1]-w/2;
    return {x,y,w,h,score,id};
  }
}
function overlap(a,b){
  const w=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x),h=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);
  return w>0&&h>0?w*h/(a.w*a.h+b.w*b.h-w*h):0;
}
export async function findObjects(frame,names){
  const {data:[scores,boxes]}=await run(frame,320,det,o,false),raw=[],selected=[];
  for(let i=0;i<scores.length;i++)if(scores[i]>.54&&(i%90===0||names[labels[i%90]]))raw.push(decode(Math.floor(i/90),boxes,scores[i],i%90));
  for(const b of raw.sort((a,b)=>b.score-a.score)){
    if(!selected.some(c=>overlap(c,b)>.36))selected.push({...b,name:names[labels[b.id]]});
  }
  return selected;
}
