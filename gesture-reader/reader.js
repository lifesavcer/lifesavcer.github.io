import './pdf-compat.js';
import {GestureState,clampPage,Resources} from './gestures.js';
const $=id=>document.getElementById(id);
const viewer=$('viewer'),pages=$('pages'),video=document.querySelector('video');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let current=1,count=3,zoom=1,reader=null,job=null,file=null,docId=0,paintId=0,watch=null;
const tasks=new Map();
const status=t=>{if($('status').textContent!==t)$('status').textContent=t};
const warn=t=>{$('error').textContent=t;$('error').hidden=!t};
const practice=[
 ['Read with a wave.','Start with these three practice pages. Try the arrow keys or the page buttons, then open a PDF from your device.','Left hand position','Right hand position','Camera access is optional. Turning it on downloads the hand tracker from jsDelivr and Google Storage. Your PDF and camera frames stay in the browser.'],
 ['Turn one page at a time.','Choose Turn pages. Show one hand on the right half of the mirrored preview to move forward or on the left to go back.','Left · Previous','Right · Next','Move your hand out of view for half a second between turns. Two hands pause page changes.'],
 ['Move at your own pace.','Choose Smooth scroll and hold one hand near the middle of the preview. Lift your palm to move up or lower it to move down.','Above · Scroll up','Below · Scroll down','Hold your palm in the middle or move it out of view to stop. Select Stop camera when you finish.']
];
function controls(){
  $('page').value=current;$('page').max=count;$('total').textContent=count;
  $('prev').disabled=current<=1;$('next').disabled=current>=count;
  $('fit').textContent=Math.round(zoom*100)+'%';
  $('out').disabled=zoom<=.5;$('in').disabled=zoom>=3;
  $('native').hidden=!file;$('close').hidden=!file&&!job;
  $('filename').textContent=$('filename').title=file?.name||'Practice guide';
}
function syncPage(){
  if(!pages.children.length)return;
  const goal=viewer.scrollTop+viewer.clientHeight*.35;
  let left=0,right=count-1;
  while(left<right){
    const mid=Math.ceil((left+right)/2);
    if(pages.children[mid].offsetTop<=goal)left=mid;
    else right=mid-1;
  }
  const n=viewer.scrollTop+viewer.clientHeight>=viewer.scrollHeight-4&&viewer.scrollTop>0?count:left+1;
  if(current!==n){current=n;if(document.activeElement!==$('page'))controls()}
}
function go(n,smooth=true){
  if(!count||!Number.isFinite(n))return;
  current=clampPage(n,count);controls();
  const el=pages.children[current-1];if(!el)return;
  viewer.scrollTo({top:Math.max(0,el.offsetTop-12),behavior:smooth&&!reduced.matches?'smooth':'instant'});
}
function turn(d){if(current+d>=1&&current+d<=count)go(current+d)}
viewer.onscroll=syncPage;
$('prev').onclick=()=>turn(-1);$('next').onclick=()=>turn(1);
$('page').onchange=()=>{const n=$('page').valueAsNumber;if(Number.isInteger(n))go(n);else controls()};
$('page').onkeydown=e=>{if(e.key==='Enter')$('page').blur()};
$('page').onblur=()=>controls();
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||$('guide').open||e.target.matches('input,select,textarea'))return;
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();turn(e.key==='ArrowRight'?1:-1)}
});
function retire(sheet){
  tasks.get(sheet)?.cancel();tasks.delete(sheet);
  const canvas=sheet.querySelector('canvas');
  if(canvas){canvas.width=canvas.height=0;canvas.remove()}
  delete sheet.dataset.request;
}
function clearPages(){
  paintId++;watch?.disconnect();watch=null;
  for(const sheet of Array.from(pages.children))retire(sheet);
  pages.replaceChildren();
}
async function render(sheet,token){
  if(sheet.dataset.request)return;
  const request=String(++renderSerial);sheet.dataset.request=request;
  const valid=()=>token===paintId&&sheet.dataset.request===request;
  try{
    const pdfPage=await reader.getPage(Number(sheet.dataset.page));
    if(!valid())return;
    const size=pdfPage.getViewport({scale:1});
    const width=sheet.clientWidth;
    const height=width*size.height/size.width;
    if(!Number.isFinite(height)||height<=0||width<=0)throw Error('Invalid size');
    const before=sheet.offsetHeight;
    sheet.style.height=height+'px';
    if(sheet.offsetTop+before<viewer.scrollTop)viewer.scrollTop+=sheet.offsetHeight-before;
    const ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(6000000/(width*height)),8192/Math.max(width,height));
    const viewport=pdfPage.getViewport({scale:width*ratio/size.width});
    const canvas=document.createElement('canvas');
    canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
    canvas.setAttribute('aria-label','PDF page '+sheet.dataset.page);canvas.setAttribute('role','img');
    const task=pdfPage.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport,annotationMode:1});
    tasks.set(sheet,task);await task.promise;
    if(!valid())return;
    tasks.delete(sheet);sheet.replaceChildren(canvas);
  }catch(e){
    if(!valid())return;
    tasks.delete(sheet);sheet.textContent='Cannot display this page. Choose Open original.';
  }
}
let renderSerial=0;
function layout(n=1){
  clearPages();
  const token=paintId;
  const width=Math.max(150,Math.min(890,viewer.clientWidth-26)*zoom);
  pages.style.width=Math.round(width)+'px';
  const frag=document.createDocumentFragment();
  for(let i=1;i<=count;i++){
    const sheet=document.createElement('section');sheet.className='sheet';sheet.dataset.page=i;
    sheet.setAttribute('aria-label','Page '+i);
    if(reader){
      sheet.style.width='100%';sheet.style.height=Math.round(width*initialAspect)+'px';
      sheet.textContent='Loading page '+i+'…';
    }else{
      const [title,copy,left,right,note]=practice[i-1];
      sheet.classList.add('practice');
      sheet.innerHTML='<span>Practice · '+i+' / 3</span><h2>'+title+'</h2><p>'+copy+'</p><div class="map"><b>'+left+'</b><b>'+right+'</b></div><small>'+note+'</small>';
    }
    frag.append(sheet);
  }
  pages.replaceChildren(frag);
  if(reader){
    watch=new IntersectionObserver(entries=>{
      if(token!==paintId)return;
      for(const entry of entries){
        const sheet=entry.target;
        if(entry.isIntersecting)render(sheet,token);else retire(sheet);
      }
    },{root:viewer,rootMargin:'500px 0px'});
    for(const sheet of pages.children)watch.observe(sheet);
  }
  viewer.scrollLeft=Math.max(0,(pages.scrollWidth-viewer.clientWidth)/2);
  go(n,false);
}
let initialAspect=1.414,resizeDelay,lastWidth=viewer.clientWidth;
new ResizeObserver(()=>{
  if(!viewer.clientWidth||viewer.clientWidth===lastWidth)return;
  lastWidth=viewer.clientWidth;clearTimeout(resizeDelay);resizeDelay=setTimeout(()=>layout(current),130);
}).observe(viewer);
function setZoom(value){zoom=Math.max(.5,Math.min(3,value));layout(current)}
$('fit').onclick=()=>setZoom(1);$('out').onclick=()=>setZoom(zoom-.25);$('in').onclick=()=>setZoom(zoom+.25);
function clearDocument(){
  docId++;clearPages();
  if(job)job.destroy().catch(()=>{});
  job=reader=file=null;zoom=1;count=3;current=1;viewer.scrollTop=0;controls();
}
$('close').onclick=()=>{stop();clearDocument();warn('');layout();status('PDF closed. Try the practice pages or open another file.')};
$('native').onclick=()=>{
  if(!file)return;
  const url=URL.createObjectURL(new Blob([file],{type:'application/pdf'}));
  window.open(url,'_blank','noopener,noreferrer');
  setTimeout(()=>URL.revokeObjectURL(url),120000);
};
$('open').onclick=()=>$('file').click();
$('file').onchange=()=>{const f=$('file').files[0];$('file').value='';if(f)load(f)};
viewer.ondragover=e=>{e.preventDefault();viewer.classList.add('drag')};
viewer.ondragleave=()=>viewer.classList.remove('drag');
viewer.ondrop=e=>{e.preventDefault();viewer.classList.remove('drag');const f=e.dataTransfer.files[0];if(f)load(f)};
async function load(f){
  if(f.size>150*1024*1024||!f.size){warn('Choose a nonempty PDF up to 150 MB.');return}
  if(!new TextDecoder().decode(await f.slice(0,1024).arrayBuffer()).includes('%PDF-')){warn('Choose a valid PDF document.');return}
  if(running)stop();
  clearDocument();const token=docId;warn('');status('Opening PDF…');
  try{
    const lib=await import('./pdfjs/pdf.mjs');
    if(token!==docId)return;
    lib.GlobalWorkerOptions.workerSrc=new URL('./pdf-worker.js',import.meta.url).href;
    const data=new Uint8Array(await f.arrayBuffer());
    if(token!==docId)return;
    job=lib.getDocument({data,BinaryDataFactory:Resources,useWorkerFetch:false,enableXfa:false,isEvalSupported:false});
    controls();
    const pdf=await job.promise;
    if(token!==docId)return;
    if(!pdf.numPages||pdf.numPages>5000)throw Error('Page count');
    const first=await pdf.getPage(1);
    if(token!==docId)return;
    const dim=first.getViewport({scale:1});
    initialAspect=dim.height/dim.width;
    reader=pdf;file=f;count=pdf.numPages;layout();status('PDF ready. Use the page controls or start the camera.');
  }catch(e){
    if(token!==docId)return;
    clearDocument();layout();status('Practice guide');
    warn(e.name==='PasswordException'?'This PDF requires a password. Choose an unlocked copy.':e.message==='Page count'?'Choose a PDF with 1 to 5,000 pages.':'Unable to open this PDF. Try another document or a current browser.');
  }
}
const mp='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304';
const modelUrl='https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
let stream,model,gesture,epoch=0,running=false,velocity=0,target=0,previous=0,lastFrame=-1,lastInference=0;
function hint(){
  return $('mode').value==='pages'?'Right for next · Left for previous · Lower your hand between turns':'Raise your hand to scroll up · Lower it to scroll down · Center to stop';
}
function track(hands,now){
  const cue=gesture.read(hands,now,$('mode').value);
  target=cue.speed||0;
  if(!target)velocity=0;
  if(cue.multiple)status('Use one hand. Lower both hands before trying again.');
  else if(cue.turn!==undefined){
    if(cue.turn)turn(cue.turn);
    status('Move your hand out of view to prepare for the next turn.');
  }else if(cue.speed!==undefined)status(target>0?'Scrolling down':target<0?'Scrolling up':'Centered · Scrolling paused');
  else status(hint());
}
function stop(message='Camera off'){
  epoch++;running=false;stream?.getTracks().forEach(t=>t.stop());stream=null;
  video.srcObject=null;video.hidden=true;
  try{model?.close()}catch{}model=null;
  target=velocity=previous=0;
  $('cameraText').textContent='Start camera';$('camera').setAttribute('aria-pressed','false');status(message);
}
function tick(now,id){
  if(epoch!==id||!running)return;
  try{
    if(video.readyState>=2&&video.currentTime!==lastFrame&&now-lastInference>=45){
      lastFrame=video.currentTime;lastInference=now;track(model.detectForVideo(video,now).landmarks,now);
    }
    if(now-lastInference>350)target=velocity=0;
    const dt=Math.min(.05,(now-(previous||now))/1000);previous=now;
    velocity+=(target-velocity)*(1-Math.exp(-dt/.085));
    if(Math.abs(velocity)>3&&$('mode').value==='scroll')viewer.scrollBy({top:velocity*dt,behavior:'instant'});
    requestAnimationFrame(t=>tick(t,id));
  }catch{stop('Hand tracking stopped. Try better lighting or use the page buttons.')}
}
$('mode').onchange=()=>{
  target=velocity=0;gesture=new GestureState(!running);
  status(running?hint():'Camera off · '+hint());
};
$('camera').onclick=async()=>{
  if(running){stop();return}
  if(!isSecureContext||!navigator.mediaDevices?.getUserMedia){
    status('Camera access needs HTTPS and a supported browser. The page buttons still work.');return;
  }
  const id=++epoch;running=true;gesture=new GestureState();lastFrame=-1;lastInference=0;
  $('cameraText').textContent='Stop camera';$('camera').setAttribute('aria-pressed','true');status('Waiting for camera permission…');
  warn('');
  try{
    const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'user'},width:{ideal:640},height:{ideal:480},frameRate:{ideal:30}}});
    if(id!==epoch){s.getTracks().forEach(t=>t.stop());return}
    stream=s;video.srcObject=s;video.hidden=false;
    s.getVideoTracks()[0].onended=()=>{if(id===epoch)stop('Camera disconnected. Start it again to resume.')};
    await video.play();
    if(id!==epoch)return;
    status('Loading hand tracking from jsDelivr and Google Storage…');
    const {FilesetResolver,HandLandmarker}=await import(mp+'/vision_bundle.mjs');
    if(id!==epoch)return;
    const files=await FilesetResolver.forVisionTasks(mp+'/wasm');
    if(id!==epoch)return;
    const hand=await HandLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:modelUrl},runningMode:'VIDEO',numHands:2});
    if(id!==epoch){hand.close();return}
    model=hand;status(hint());requestAnimationFrame(t=>tick(t,id));
  }catch(e){
    if(id!==epoch)return;
    stop(e.name==='NotAllowedError'?'Camera permission denied. Use the page buttons or allow camera access to try again.':stream?'Could not load hand tracking. Check your internet connection and browser support.':'No camera available. Close other camera apps or use the page buttons.');
  }
};
$('help').onclick=()=>{if(running)stop();$('guide').showModal()};
$('dismiss').onclick=()=>$('guide').close();
document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)stop('Camera stopped while this tab was hidden.')});
window.addEventListener('pagehide',()=>{if(running)stop()});
layout();
