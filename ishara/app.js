import {CryPattern} from './audio/pattern.js';
import {FaceTracker,setupFace} from './face.js';
import {installDiary} from './diary.js';
import {buildEvidence} from './evidence.js';
import {Movement} from './movement.js';
import {setupVision,setupObjects,getPersons,getObjects,nearest,fallback,simplified} from './vision.js';
import {createSound,basicSound} from './audio/sound.js';
import {explain,idle} from './interpretation.js';
import {transcribe,disposeSpeech} from './speech/speech.js';
const $=id=>document.getElementById(id);
const show=(id,on=true)=>$(id).hidden=!on;
const put=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t};
const icon=i=>'<svg aria-hidden="true" class="ic"><use href="icons.svg#'+i+'"></use></svg>';
function setBtn(id,i,label){$(id).innerHTML=icon(i);$(id).title=label;$(id).setAttribute('aria-label',label)}
document.querySelectorAll('[data-i]').forEach(n=>n.outerHTML=icon(n.dataset.i));
const showChapter=buildEvidence();
document.querySelectorAll('[data-dialog]').forEach(b=>b.onclick=()=>{
  const modal=$(b.dataset.dialog);
  if(modal.id==='science')showChapter(0);
  modal.showModal();modal.scrollTop=0;
});
document.querySelectorAll('dialog').forEach(d=>{
  d.querySelector('.close').onclick=()=>d.close();
  d.addEventListener('click',e=>{if(e.target===d&&!(e.clientX>=d.getBoundingClientRect().left&&e.clientX<=d.getBoundingClientRect().right&&e.clientY>=d.getBoundingClientRect().top&&e.clientY<=d.getBoundingClientRect().bottom))d.close()});
});
const signals=['hand','feet','sound'];
const placeholders=signals.map(k=>$(k+'Label').textContent);
const patterns=[[4,7,12,22,10,6,16,30,18,8,16,11,7,4],[4,9,14,7,11,20,10,5,12,22,12,6,8,4],[6,13,22,14,30,16,8,19,33,23,10,18,9,5]];
for(const id of ['handBars','feetBars','soundBars','waveBig'])$(id).innerHTML='<b></b>'.repeat(id==='waveBig'?40:14);
const histories={};
function spark(k,value){
  let a=histories[k]??=Array(k==='waveBig'?40:14).fill(0);
  if(value!==undefined){a.push(value||0);a.shift()}
  const el=$(k==='waveBig'?k:k+'Bars');
  el.classList.toggle('started',value!==undefined);
  Array.from(el.children).forEach((b,i)=>b.style.height=(value===undefined?(patterns[signals.indexOf(k)]?.[i]||3):3+a[i]*(k==='waveBig'?72:32))+'px');
}
const fmt=t=>[Math.floor((t||0)/60),Math.floor((t||0)%60)].map(n=>String(n).padStart(2,'0')).join(':');
let session,video=$('video'),modelQueue=Promise.resolve(),soundEngine,speechSnapshot;
const current=s=>s===session;
const ctx=$('layer').getContext('2d');
const isFoot=k=>['kick','footTap','footMove'].includes(k);
const isMotion=k=>['footMove','handMove'].includes(k);
function notice(msg=''){put('notice',msg);show('notice',!!msg)}
function note(s,msg){if(current(s)&&!s.notes.has(msg)){s.notes.add(msg);put('mediaNotes',[...s.notes].join(' '));show('mediaNotes')}}
function renderIdea(v){
  put('ideaTitle',v.title);put('idea',v.idea);put('try',v.tryIt||'');show('try',!!v.tryIt);show('clearWords',!!session?.words);
}
const finishedNote='Playback finished. Review the timeline below or replay the recording.';
function getTime(s){return s.mode==='file'?video.currentTime:s.mode==='demo'?0:((s.paused?s.pauseTime:performance.now())-s.start)/1000}
function decide(s,t){
  if(s.words)return explain(s.wordCue,null,$('age').value,$('context').value,s.words);
  const recent=s.cues.filter(c=>t-c.t<2.6&&t>=c.t-.08);
  const signal=recent.find(c=>!isMotion(c.kind))||recent[0];
  const sound=s.sound&&t-s.sound.t<2.6?s.sound:null;
  const age=$('age').value,context=$('context').value;
  const c=s.acoustic?.active&&Math.abs(t-s.decisionTime)<1.6?s.acoustic:null;
  if(c?.kind==='fuss')return {title:'Did you hear a series of short sounds?',idea:'The audio includes brief whimper-like sounds with quiet gaps. Listen again to check where they came from.',tryIt:'Check how the child is doing and what happened just before the sound. During play, try a quieter moment and wait for the next cue.'};
  if(c?.kind==='wail')return {title:'Check on the child now',idea:'The sound resembles sustained crying. Pitch alone cannot tell you whether the child is in pain or why.',tryIt:'If you notice unusually weak, high-pitched or persistent crying, seek urgent medical help.'};
  if(c&&sound?.kind==='cry'&&((age==='baby'&&recent.some(x=>x.kind==='handMouth'))||(['infant','toddler'].includes(age)&&context==='feed'&&recent.some(x=>x.kind==='reach')))){
    return {title:'Did you notice any feeding cues?',idea:age==='baby'?'A hand moved near the mouth around the time of a cry-like sound. Children may also suck their hands for comfort.':'An arm extended during a meal as a cry-like sound occurred. Look at what was within reach.',tryIt:'Check on the child first. Consider the cues you saw yourself, and pause feeding if the child refuses.'};
  }
  if(c?.kind==='repeated'&&!signal)return {title:'What happened before each sound?',idea:'Several whimper-like or cry-like sounds occurred in the past few seconds. Other sounds in the room can be mistaken for them.',tryIt:'Check the source and how the child is doing. If you add a note, describe the whole episode once.'};
  if(c?.kind==='single'&&sound?.subtype==='whimper'&&!signal)return {title:'Did you hear a brief whimper?',idea:'A short sound resembles a whimper. One sound is too little to tell whether the child is unsettled.',tryIt:'Check on the child. Watch for a return to play or a move toward you.'};
  if(!signal&&!sound&&s.lastTurn&&t-s.lastTurn.t<3&&s.lastTurn.kind==='headTurn')return {title:'What caught their attention?',idea:'The child turned their head. They might be following something or taking a break.',tryIt:'Look at what the child is holding or facing. Pause briefly and see whether they return to the activity on their own.'};
  return explain(signal,sound,age,context);
}
function updateIdea(s){if(s?.ready)renderIdea(decide(s,getTime(s)))}
$('age').onchange=$('context').onchange=()=>updateIdea(session);
$('clearWords').onclick=()=>{session.words='';$('phrase').value='';updateIdea(session)};
function record(s,k,label,at,detail=''){
  if(!current(s)||s.mode==='demo'||!Number.isFinite(at))return;
  const prev=s.last.get(k);
  if(prev&&at>=prev.last&&prev.label===label&&at-prev.last<(isMotion(k)?2.4:1.55)&&at-prev.start<12){
    prev.last=at;return;
  }
  s.last.set(k,{start:at,last:at,label});
  const el=document.createElement('li'), mark=document.createElement(s.mode==='file'?'button':'time');
  mark.textContent=fmt(at);
  if(s.mode==='file'){
    mark.title='Replay the moments before this cue';
    mark.onclick=()=>{if(current(s)){seekTo(Math.max(0,at-1.6));resumeFile(s);$('stage').scrollIntoView({block:'center',behavior:'smooth'})}};
  }
  const span=document.createElement('span');span.textContent=label;
  if(detail){let hint=document.createElement('small');hint.textContent=detail;span.append(hint)}
  el.append(mark,span);$('events').prepend(el);
  if($('events').children.length>80)$('events').lastElementChild.remove();
  show('timeline');put('timelineHelp',s.mode==='file'?'Select a time to review what happened before the cue. The latest 80 observations appear here.':'These observations are temporary. Ishara does not save a video of the session.');
}
$('resetLog').onclick=()=>{$('events').replaceChildren();show('timeline',false);session?.last.clear()};
function clearLayer(){ctx.clearRect(0,0,$('layer').width,$('layer').height)}
function expand(value){$('stage').classList.toggle('big',value);setBtn('expand',value?'minimize-2':'maximize-2',value?'Reduce preview size':'Expand preview');if(session?.draw)paint(...session.draw)}
$('expand').onclick=()=>expand(!$('stage').classList.contains('big'));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('stage').classList.contains('big'))expand(false)});
new ResizeObserver(()=>{if(session?.draw)paint(...session.draw)}).observe($('stage'));
function paint(points,aspect,active){
  const c=$('layer'),w=c.clientWidth,h=c.clientHeight,ratio=Math.min(devicePixelRatio||1,2);
  if(!w||!h)return;
  if(c.width!==Math.round(w*ratio)||c.height!==Math.round(h*ratio)){c.width=Math.round(w*ratio);c.height=Math.round(h*ratio)}
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
  const vh=Math.min(h,w/aspect),vw=vh*aspect,ox=(w-vw)/2,oy=(h-vh)/2;
  for(const id of [15,16,27,28]){
    const p=points[id]; if(!p||p.visibility<.55||p.presence<.55||p.x<0||p.y<0||p.x>1||p.y>1)continue;
    const x=ox+p.x*vw,y=oy+p.y*vh;
    ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.strokeStyle='#ffffffd9';ctx.lineWidth=1.5;ctx.stroke();
    ctx.fillStyle=id<20?'#4273f8':'#dd8420';ctx.beginPath();ctx.arc(x,y,5.5,0,Math.PI*2);ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke();
  }
  if(active?.box){
    const b=active.box;ctx.save();ctx.strokeStyle='white';ctx.lineWidth=2;ctx.setLineDash([6,5]);
    ctx.strokeRect(ox+vw*b.x,oy+vh*b.y,vw*b.w,vh*b.h);ctx.restore();
  }
}
function status(text,on=false){put('status',text);$('status').classList.toggle('active',on)}
function badge(text,live=false){put('state',text);$('badge').classList.toggle('live',live)}
function resetLabels(){
  signals.forEach((k,i)=>{put(k+'Label',placeholders[i]);delete histories[k];spark(k)});
  put('faceLabel','Head direction and mouth movement');put('faceStats','');put('soundInfo','');show('reviewCry',false);$('faceDial').dataset.dir='';
  delete histories.waveBig;spark('waveBig');put('camhint','');put('tone','');renderIdea(idle);status('Ready to start');
}
function releaseMedia(s){
  if(s.raf)cancelAnimationFrame(s.raf);
  s.stream?.getTracks().forEach(t=>t.stop());
  if(s.unit){s.unit.port.onmessage=null;s.unit.disconnect()}
  s.source?.disconnect();if(s.ac&&s.ac.state!=='closed')s.ac.close().catch(()=>{});
  if(s.url)URL.revokeObjectURL(s.url);
  s.audio.fill(0);s.stream=null;
}
function reset(){
  const s=session;session=null;
  if(s&&$('track').open)$('track').close();
  if(s)releaseMedia(s);
  video.pause();video.onended=video.onerror=video.onpause=video.onplaying=video.onloadedmetadata=null;
  video.srcObject=null;video.removeAttribute('src');video.load();
  const fresh=video.cloneNode(false);video.replaceWith(fresh);video=fresh;
  if($('speechDialog').open)$('speechDialog').close();
  disposeSpeech();speechSnapshot?.fill(0);speechSnapshot=null;$('phrase').value='';put('convertStatus','');
  $('hero').style.objectFit='';expand(false);clearLayer();notice();badge('Sample image');
  for(const id of ['runActions','controls','audioposter','video','timeline','mediaNotes','loading','flip','camhint'])if($(id))show(id,false);
  for(const id of ['demoBar','markers','hero','startActions','privacyLine','words'])show(id);
  $('events').replaceChildren();$('file').value='';$('words').disabled=false;
  $('runActions').style.gridTemplateColumns='';$('end').innerHTML=icon('square')+'End & clear';
  put('time','00:00');put('demoHint','');put('mediaNotes','');resetLabels();
}
function begin(mode){
  reset();
  const s=session={mode,notes:new Set(),cues:[],last:new Map(),motion:new Movement(),audio:new Float32Array(128000),filled:0,steps:0,start:performance.now(),paused:false,ready:false,boxes:[],nextObject:0,words:'',pattern:new CryPattern(),features:new FaceTracker(),lastFrame:-1,hasAudio:true,hasVideo:true};
  ['startActions','privacyLine','demoBar','markers'].forEach(id=>show(id,false));show('runActions');show('loading');$('words').disabled=true;
  put('loadText',mode==='file'?'Opening recording…':mode==='demo'?'Reviewing the image on this device…':'Waiting for browser permission…');
  badge('Preparing');status('Getting ready');
  signals.forEach(k=>{put(k+'Label','Waiting for input…');spark(k,0)});put('faceLabel','Waiting for input…');
  renderIdea({title:'Processing on your device',idea:'The first run may take a little longer while the models load.'});
  return s;
}
$('end').onclick=reset;
async function loadEngines(s){
  async function load(){
    if(!current(s))return;
    if(s.hasVideo){
      put('loadText','Preparing hand and foot tracking…');
      try{await setupVision();s.vision=true;}
      catch(e){console.warn('Pose engine unavailable',e.name);console.warn(e.message);note(s,'Body tracking could not load. Try an up-to-date browser.')}
    }
    if(!current(s))return;
    if(s.hasAudio){
      put('loadText','Preparing audio analysis…');
      try{soundEngine??=await createSound();s.classifier=soundEngine}
      catch(e){console.warn('Sound engine unavailable',e.name);note(s,'Sound classification is unavailable. Only volume and pitch are available.')}
    }
    if(!current(s))return;
    if(s.vision){
      put('loadText','Preparing object recognition…');
      try{await setupObjects();s.objects=true}catch(e){note(s,'Positions are available without object names.')}
      if(!current(s))return;
      put('loadText','Preparing head tracking…');
      s.faceMode=await setupFace(simplified());
      if(s.faceMode==='pose'&&s.mode!=='demo')note(s,'Only basic head direction is available. This browser cannot track mouth movement.');
    }
  }
  modelQueue=modelQueue.catch(()=>{}).then(load);await modelQueue;
}
async function reviewFrame(s,frame,t,still=false){
  const generation=s.generation;
  const aspect=(frame.videoWidth||frame.naturalWidth)/(frame.videoHeight||frame.naturalHeight);
  if(!aspect)return;
  const persons=await getPersons(frame);
  if(!current(s)||generation!==s.generation)return;
  if(s.objects&&t>=s.nextObject){
    try{s.boxes=await getObjects(frame)}catch(e){s.objects=false;s.boxes=[];note(s,'Object recognition is unavailable.')}
    if(!current(s)||generation!==s.generation)return;
    s.nextObject=t+1.25;
  }
  if(s.boxes.filter(b=>b.id===0).length>1&&persons.length===1)persons.push([]);
  const points=persons.length===1?persons[0]:[];
  const view=s.features.update(frame,points,t,aspect,still);
  s.view=view;
  const faceText=[view.label];
  if(view.mouth==='open')faceText.push('Mouth open');
  if(view.mouth==='closed')faceText.push('Mouth closed');
  if(view.smile)faceText.push('Corners of the mouth raised');
  put('faceLabel',persons.length>1?'Multiple people in view':faceText.join(' · '));
  $('faceDial').dataset.dir=view.direction;
  const count=n=>n.toLocaleString('en-US');
  put('faceStats',still?'':('Turns '+count(view.turns)+' · Returns '+count(view.returns)+' · Tracking coverage '+count(Math.round(100*view.coverage))+'%'));
  for(const event of view.events){
    if(event.kind==='headTurn'||event.kind==='headReturn')s.lastTurn={kind:event.kind,t};
    record(s,event.kind,event.label,t,event.kind==='headTurn'||event.kind==='headReturn'?'Head direction alone cannot show what the child is looking at.':'Visible movement alone cannot reveal an emotion or cause.');
  }
  let obs=s.motion.update(points,t,aspect);
  if(still)obs=s.motion.update(points,t+.32,aspect);
  if(!obs.tracked){s.cues=[];s.lastTurn=null}
  for(const c of obs.signals.slice().reverse()){
    const near=(['reach','handTap','footTap','handMove','footMove','kick'].includes(c.kind))&&nearest(c,s.boxes,aspect);
    if(near){c.object=near.name;c.box=near}
    c.t=t;
    s.cues=s.cues.filter(old=>old.kind!==c.kind&&t-old.t<2.6);s.cues.unshift(c);
    record(s,c.kind,c.label+' · '+c.region+(c.object?', near '+c.object:''),t,explain(c,s.sound&&t-s.sound.t<1.6?s.sound:null,$('age').value,$('context').value).title);
  }
  const shown=obs.signals.find(c=>!isMotion(c.kind))||obs.signals[0];
  s.draw=[points,aspect,shown];paint(...s.draw);
  const reason=persons.length>1?'Multiple people in view':'Body unclear';
  for(const k of ['hand','feet']){
    const activity=obs[k==='hand'?'hands':'feet'],c=obs.signals.find(c=>isFoot(c.kind)===(k==='feet'));
    let label=!obs.tracked?reason:activity==null?'Out of view':still?'Visible in the image':'No clear movement';
    if(c)label=c.label+' · '+c.region+(c.object?' near '+c.object:'');
    put(k+'Label',label);spark(k,still?0:activity);
  }
  if(!still&&!s.paused){
    status(obs.tracked?'Tracking movement':persons.length>1?'Multiple people':'Waiting for a clear view',obs.tracked);
    if(s.mode==='cam')put('camhint',obs.tracked?'':persons.length>1?'Keep one child in the frame':'Bring the whole body into view');
  }
  updateIdea(s);
}
function readAudio(s,x){
  if(!current(s)||s.paused||!s.ready||s.ended||video.seeking||(s.mode==='file'&&video.paused))return;
  s.audio.copyWithin(0,x.length);s.audio.set(x,s.audio.length-x.length);s.filled=Math.min(s.audio.length,s.filled+x.length);
  let energy=0;for(let i=0;i<x.length;i++)energy+=x[i]*x[i];
  const level=Math.min(1,Math.sqrt(Math.sqrt(energy/x.length))*2.2);spark('sound',level);spark('waveBig',level);
  if(++s.steps%5||s.filled<16000)return;
  const window=s.audio.subarray(s.audio.length-16000);
  let r;
  try{r=s.classifier?s.classifier.classify(window):basicSound(window)}
  catch(e){r=basicSound(window);s.classifier=null;note(s,'Sound classification stopped. Only pitch and volume are available.')}
  const t=getTime(s);
  r.t=t;
  const pattern=s.pattern.update(r,t);s.acoustic=pattern;s.decisionTime=t;
  const active=pattern?.active;
  const tag=active&&pattern.kind!=='single'?pattern.label:r.label;
  put('soundLabel',tag);
  put('soundInfo',active?pattern.detail:'');
  put('tone',(r.pitch?r.pitch+' Hz  ·  ':'')+r.db+' dBFS');
  show('reviewCry',!!pattern);
  if(!['quiet','other'].includes(r.kind)||r.score){
    s.sound=r;
    const match=s.cues.find(c=>!isMotion(c.kind)&&t-c.t<1.3);
    const both=match?match.label+' · '+match.region+', ':'';
    const noteText=active?pattern.detail+' · '+(pattern.kind==='single'?'Check the sound and its source':decide(s,t).title):explain(match,r,$('age').value,$('context').value).title;
    record(s,r.subtype||r.kind,tag,t,both+noteText);
  }
  updateIdea(s);
}
function prepareContext(s){
  try{const A=window.AudioContext||window.webkitAudioContext;s.ac=new A();s.ac.resume().catch(()=>{})}
  catch(e){s.hasAudio=false;note(s,'This browser cannot access audio.')}
}
async function attachAudio(s){
  if(!s.ac||!s.hasAudio||!current(s))return;
  try{
    await s.ac.audioWorklet.addModule('./capture.js');
    if(!current(s))return;
    const unit=s.unit=new AudioWorkletNode(s.ac,'local-capture');
    unit.port.onmessage=e=>readAudio(s,e.data);
    s.source=s.mode==='file'?s.ac.createMediaElementSource(video):s.ac.createMediaStreamSource(s.stream);
    s.source.connect(unit);unit.connect(s.ac.destination);
    if(s.mode==='file'){s.out=s.ac.createGain();s.source.connect(s.out);s.out.connect(s.ac.destination)}
    if(s.ac.state==='suspended')s.ac.resume().catch(()=>{});
  }catch(e){s.hasAudio=false;note(s,'Could not access audio. Try an up-to-date browser on your device.')}
}
async function analyze(s,frame,t,still=false){
  if(s.busy)return;
  s.busy=true;
  try{
    try{await reviewFrame(s,frame,t,still)}
    catch(e){
      if(!current(s))return;
      if(simplified())throw e;
      await fallback();if(!current(s))return;
      s.faceMode=await setupFace(true);s.features.reset();
      note(s,'Only basic head direction is available. This browser cannot track mouth movement.');
      try{await setupObjects();s.objects=true}catch{s.objects=false}
      s.motion.reset();s.boxes=[];s.nextObject=0;
      if(current(s))await reviewFrame(s,frame,t,still);
    }
  }catch(e){
    if(!current(s))return;
    console.warn('Vision failure',e.name,e.message);s.vision=false;s.cues=[];put('faceLabel','Tracking unavailable');put('faceStats','');$('faceDial').dataset.dir='';clearLayer();s.draw=null;put('handLabel','Tracking unavailable');put('feetLabel','Tracking unavailable');status('Tracking stopped');note(s,'Visual tracking stopped in this browser. Try reloading the page.');
  }finally{s.busy=false}
}
function cycle(s){
  if(!current(s)||s.ended)return;
  if(!s.paused){
    const t=getTime(s);
    if(s.mode==='file'){
      const d=video.duration;if(Number.isFinite(d)&&d>0){$('seek').max=d;$('seek').value=t;show('seek');put('time',fmt(t)+' / '+fmt(d))}else put('time',fmt(t));
    }else put('time',fmt(t));
    if(s.vision&&!s.busy&&video.readyState>=2&&!video.seeking&&t-s.lastFrame>=.105){
      s.lastFrame=t;
      analyze(s,video,t);
    }
  }
  s.raf=requestAnimationFrame(()=>cycle(s));
}
function ready(s){
  s.ready=true;s.start=performance.now();show('loading',false);show('hero',false);show('video',s.hasVideo);show('audioposter',!s.hasVideo);
  show('controls');show('seek',false);show('flip',s.mode==='cam'&&s.hasVideo);show('camhint',s.mode==='cam');show('mute',s.mode==='file');
  setBtn('mute','volume-2','Mute playback');setBtn('toggle','pause','Pause');
  $('words').disabled=false;
  const vh=s.vision?'Waiting for a clear view':s.hasVideo?'Tracking unavailable':'Audio only';
  put('handLabel',vh);put('feetLabel',vh);put('faceLabel',vh);put('soundLabel',s.hasAudio?'Listening…':'Audio unavailable');
  status(s.vision?'Reviewing cues':'Reviewing audio',true);
  badge(s.mode==='file'?'Recording playback':'Live',true);
  updateIdea(s);cycle(s);
}
function fail(s,msg){if(current(s)){reset();notice(msg)}}
function cameraErr(s,e){
  const msg=e.name==='NotAllowedError'?'Permission was not granted. Allow access in your browser settings or choose a recording on this device.':e.name==='NotFoundError'?'No compatible camera or microphone was found. Choose a recording or try microphone-only mode in Help.':'Could not start the camera or microphone. Close other apps using the device, try another browser or choose a recording.';
  fail(s,msg);
}
const constraints=face=>({facingMode:{ideal:face},width:{ideal:960},height:{ideal:540},frameRate:{ideal:24,max:30}});
async function camera(audioOnly=false){
  const s=begin('cam');s.face='environment';s.hasVideo=!audioOnly;
  if(!navigator.mediaDevices?.getUserMedia)return fail(s,'Camera access is unavailable here. Open the site over HTTPS or choose a recording.');
  prepareContext(s);
  let stream;
  try{
    try{stream=await navigator.mediaDevices.getUserMedia({video:audioOnly?false:constraints(s.face),audio:true})}
    catch(e){
      if(audioOnly||e.name!=='NotFoundError'||!current(s))throw e;
      stream=await navigator.mediaDevices.getUserMedia({video:constraints(s.face),audio:false});
      note(s,'No microphone found. Only movement tracking is available.');
    }
    if(!current(s)){stream.getTracks().forEach(t=>t.stop());return}
    s.stream=stream;
    for(const track of stream.getTracks())track.addEventListener('ended',()=>{if(current(s)&&s.stream?.getTracks().includes(track))fail(s,'The camera or microphone disconnected. Start a new session to continue.')});
    s.hasAudio=!!s.ac&&!!stream.getAudioTracks().length;
    if(s.hasVideo){
      video.muted=true;video.srcObject=stream;await video.play();
      if(!current(s))return;
      s.face=stream.getVideoTracks()[0]?.getSettings().facingMode||s.face;
    }
    await Promise.all([loadEngines(s),attachAudio(s)]);
    if(!current(s))return;
    if(!s.vision&&!s.hasAudio)return fail(s,'Neither visual tracking nor audio analysis was available. Try an up-to-date browser.');
    ready(s);
  }catch(e){cameraErr(s,e)}
}
$('live').onclick=()=>camera();
$('onlyAudio').onclick=()=>{$('help').close();camera(true)};
$('flip').onclick=async()=>{
  const s=session;if(!s||s.mode!=='cam'||s.switching)return;
  s.switching=true;const facing=s.face==='environment'?'user':'environment';
  try{
    const old=s.stream.getVideoTracks()[0];
    const next=await navigator.mediaDevices.getUserMedia({video:{...constraints(facing),facingMode:{exact:facing}},audio:false});
    if(!current(s)){next.getTracks().forEach(t=>t.stop());return}
    if(old){s.stream.removeTrack(old);old.stop()}
    const track=next.getVideoTracks()[0];track.enabled=!s.paused;s.stream.addTrack(track);s.face=facing;video.srcObject=s.stream;
    if(!s.paused)await video.play();if(!current(s))return;dropHistory(s);notice();
  }catch(e){if(current(s))notice('Could not switch cameras. The current camera is still in use.')}
  finally{s.switching=false}
};
$('fileBtn').onclick=()=>$('file').click();
$('file').onchange=()=>{const f=$('file').files[0];if(f)loadFile(f)};
async function loadFile(f){
  const s=begin('file');prepareContext(s);
  const src=s.url=URL.createObjectURL(f);
  video.muted=false;video.preload='auto';
  const error=()=>fail(s,'Could not play this file. Try an H.264 MP4 video or an MP3 or WAV audio file.');
  video.onerror=error;
  video.onloadedmetadata=async()=>{
    if(!current(s)||s.opened)return;s.opened=true;
    s.hasVideo=video.videoWidth>0;
    if(video.audioTracks?.length===0)s.hasAudio=false;
    await Promise.all([attachAudio(s),loadEngines(s)]);
    if(!current(s))return;
    if(!s.vision&&!s.hasAudio)return fail(s,'This browser could not read a supported audio or video track in the file.');
    ready(s);
    video.onended=()=>{
      if(!current(s))return;
      s.ended=true;s.paused=true;badge('Playback complete');status('Review complete');setBtn('toggle','rotate-ccw','Replay');
      put('time',fmt(video.currentTime)+' / '+fmt(video.duration));$('seek').value=video.currentTime;
      note(s,finishedNote);
    };
    await resumeFile(s);
  };
  video.src=src;video.load();
}
async function resumeFile(s){
  if(!current(s))return;
  if(s.ended){s.notes.delete(finishedNote);put('mediaNotes',[...s.notes].join(' '));show('mediaNotes',s.notes.size>0);s.ended=false;if(video.ended)seekTo(0);cancelAnimationFrame(s.raf);cycle(s)}
  try{
    if(s.ac?.state==='suspended')s.ac.resume().catch(()=>{});if(!current(s))return;
    await video.play();if(!current(s))return;
    s.words='';s.wordCue=null;s.pattern.reset();s.acoustic=null;s.motion.reset();s.features.clearContinuity();s.lastTurn=null;
    s.paused=false;updateIdea(s);setBtn('toggle','pause','Pause');badge('Recording playback',true);status('Reviewing cues',true);
  }catch(e){if(current(s)){s.paused=true;badge('Press play');status('Paused');setBtn('toggle','play','Play')}}
}
function dropHistory(s){
  s.generation=(s.generation||0)+1;s.motion.reset();s.cues=[];s.words='';s.wordCue=null;s.pattern.reset();s.acoustic=null;s.lastTurn=null;s.view=null;s.features.reset();s.sound=null;
  put('faceLabel',s.hasVideo?'Waiting for tracking':'Audio only');$('faceDial').dataset.dir='';put('faceStats','');put('soundInfo','');show('reviewCry',false);
  s.boxes=[];s.nextObject=0;s.lastFrame=-1;s.draw=null;clearLayer();
  s.audio.fill(0);s.filled=s.steps=0;put('tone','');put('soundLabel',s.hasAudio?'Waiting for audio':'Audio unavailable');updateIdea(s);
}
function seekTo(t){
  const s=session;if(s?.mode!=='file'||!Number.isFinite(t))return;
  video.currentTime=t;dropHistory(s);put('time',fmt(t)+' / '+fmt(video.duration));$('seek').value=t;
  for(const id of ['handLabel','feetLabel'])put(id,s.hasVideo?'Waiting for playback':'Audio only');
}
$('seek').oninput=e=>seekTo(+e.target.value);
$('mute').onclick=()=>{
  const s=session;s.muted=!s.muted;
  if(s.out)s.out.gain.value=s.muted?0:1;else video.muted=s.muted;
  setBtn('mute',s.muted?'volume-x':'volume-2',s.muted?'Unmute playback':'Mute playback');
};
function pause(s){
  if(!s||!s.ready||s.paused||s.mode==='demo')return;
  s.paused=true;s.pauseTime=performance.now();s.generation=(s.generation||0)+1;video.pause();
  s.stream?.getTracks().forEach(t=>t.enabled=false);
  s.pattern.reset();setBtn('toggle','play','Resume');badge('Paused');status('Paused');
}
$('toggle').onclick=async()=>{
  const s=session;if(!s?.ready)return;
  if(!s.paused)return pause(s);
  if(s.mode==='file')return resumeFile(s);
  s.start+=performance.now()-s.pauseTime;s.paused=false;s.stream.getTracks().forEach(t=>t.enabled=true);
  dropHistory(s);s.ac?.resume().catch(()=>{});if(s.hasVideo)video.play().catch(e=>cameraErr(s,e));
  setBtn('toggle','pause','Pause');badge('Live',true);status('Reviewing cues',true);
};
window.addEventListener('pagehide',reset);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&session){if(session.mode==='cam')reset();else pause(session)}
});
$('demo').onclick=async()=>{
  expand(false);const s=begin('demo');s.hasAudio=false;
  show('words',false);$('runActions').style.gridTemplateColumns='1fr';$('end').innerHTML=icon('rotate-ccw')+'Close example';
  await loadEngines(s);if(!current(s))return;
  $('hero').style.objectFit='contain';show('loading',false);badge('Still image example');status('Demo');s.ready=true;
  put('faceLabel','Head direction unclear');put('soundLabel','No audio in a still image');put('feetLabel','Repetition cannot be measured');put('handLabel','Hand pointing left');
  let automatic=false;
  try{
    await $('hero').decode();if(!current(s))return;
    if(s.vision){await analyze(s,$('hero'),0,true);if(!current(s))return;automatic=s.cues.some(c=>c.kind==='reach')}
  }catch(e){automatic=false}
  if(!current(s))return;
  if(!automatic){
    s.cues=[{kind:'reach',region:'upper left',label:'Arm extended',t:0}];put('handLabel','Arm extended · Example label');put('feetLabel','Movement cannot be measured');
    note(s,'The tracker could not confirm the arm position, so this example uses a manual label. A still image has no motion or audio.');show('markers');clearLayer();s.draw=null;
  }else note(s,'The model identified the arm position in a generated image. To review movement or sound, start the camera or open a recording.');
  updateIdea(s);
};
$('words').onclick=()=>{
  const s=session;if(!s?.ready)return;
  pause(s);speechSnapshot=s.audio.slice(-Math.max(1,s.filled));$('phrase').value=s.words;
  put('convertStatus',speechSnapshot.length>=32000?'The first transcription downloads about 37 MB of model files.':'Transcription needs at least two seconds of audio. You can type what you heard now.');
  $('convert').disabled=speechSnapshot.length<32000;put('speechHint',(s.ended?'':'Review paused. ')+'Type what you heard or select “Transcribe audio” to turn up to eight seconds of recent audio into text on this device.');
  $('speechDialog').showModal();
};
$('speechDialog').onclose=()=>{disposeSpeech();speechSnapshot?.fill(0);speechSnapshot=null;$('phrase').value='';put('convertStatus','');$('phrase').disabled=false};
$('convert').onclick=async()=>{
  const snap=speechSnapshot;if(!snap)return;
  $('convert').disabled=true;$('phrase').disabled=true;put('convertStatus','Transcribing on this device. This may take about a minute on a phone…');
  try{
    const text=await transcribe(snap);if(snap!==speechSnapshot)return;
    if(text)$('phrase').value=text;
    put('convertStatus',text?'This is an automatic draft. Correct any errors before continuing.':'No clear words were recognized. Type what you heard.');
  }catch(e){if(snap===speechSnapshot)put('convertStatus','Transcription is unavailable on this device. Type what you heard.')}
  finally{if(snap===speechSnapshot){$('convert').disabled=false;$('phrase').disabled=false}}
};
$('confirmWords').onclick=()=>{
  const s=session,phrase=$('phrase').value.trim();if(!s||!phrase||$('phrase').disabled){put('convertStatus','Enter what you heard or wait for transcription to finish.');return}
  s.words=phrase;s.wordCue=s.cues.find(c=>getTime(s)-c.t<2.6&&!isMotion(c.kind));$('speechDialog').close();updateIdea(s);
  $('interpret').scrollIntoView({block:'nearest',behavior:'smooth'});
};
resetLabels();

installDiary(()=>{
  const s=session;
  if(!s?.ready||s.mode==='demo')return '';
  pause(s);
  const t=getTime(s);
  const list=[];
  if(s.acoustic?.active&&t-s.decisionTime<1.6)list.push(s.acoustic.label);
  for(const c of s.cues.filter(x=>t-x.t<2.6&&!isMotion(x.kind)).slice(0,2))list.push(c.label);
  if(s.view?.mouth==='open')list.push('Mouth open');
  return list.length?'Automatic observation at '+fmt(t)+' • '+list.join(', ')+'. Check this against what you saw.':'Review what happened just before this moment. Nothing is added to your journal automatically.';
});
