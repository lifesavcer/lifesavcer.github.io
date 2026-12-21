const names={'cup':'cup','bottle':'bottle','bowl':'bowl','sports ball':'ball','teddy bear':'teddy bear','book':'book','chair':'chair','couch':'sofa','bed':'bed','dining table':'table','remote':'remote control','cell phone':'phone','laptop':'laptop','tv':'screen','keyboard':'keyboard','mouse':'computer mouse','fork':'fork','spoon':'spoon','banana':'banana','apple':'apple','sandwich':'sandwich','orange':'orange','carrot':'carrot','pizza':'pizza','cake':'cake','clock':'clock','frisbee':'flying disc','cat':'cat','dog':'dog','backpack':'backpack','handbag':'handbag','toothbrush':'toothbrush','vase':'vase','potted plant':'potted plant','bicycle':'bicycle','car':'car','scissors':'scissors','umbrella':'umbrella'};
let pose,detector,fileSet,lib,cpu;
export async function fallback(){
  const local=await import('./cpu.js');
  await local.initialize();cpu=local;
}
export function simplified(){return !!cpu}

const url=f=>new URL('./vision/'+f,import.meta.url).href;
export async function setupVision(){
  if(cpu)return;
  if(!pose&&!document.createElement('canvas').getContext('webgl2'))return fallback();
  try{await setupFull()}catch{await fallback()}
}
async function setupFull(){
  lib??=await import('./vision/vision_bundle.mjs');
  fileSet??=await lib.FilesetResolver.forVisionTasks(url('').slice(0,-1));
  pose??=await lib.PoseLandmarker.createFromOptions(fileSet,{baseOptions:{modelAssetPath:url('pose.task'),delegate:'CPU'},runningMode:'VIDEO',numPoses:2,minPoseDetectionConfidence:.5,minPosePresenceConfidence:.5,minTrackingConfidence:.55});
}
export async function setupObjects(){
  if(cpu)return cpu.loadObjects();
  if(!fileSet)return;
  detector??=await lib.ObjectDetector.createFromOptions(fileSet,{baseOptions:{modelAssetPath:url('objects.tflite'),delegate:'CPU'},runningMode:'IMAGE',scoreThreshold:.48,maxResults:10});
}
let stamp=0;
export function getPersons(frame){
  if(cpu)return cpu.persons(frame);
  stamp=Math.max(performance.now(),stamp+2);
  return pose.detectForVideo(frame,stamp).landmarks;
}
export function getObjects(frame){
  if(cpu)return cpu.findObjects(frame,names);
  if(!detector)return [];
  const w=frame.videoWidth||frame.naturalWidth||frame.width,h=frame.videoHeight||frame.naturalHeight||frame.height;
  const list=[];
  for(const d of detector.detect(frame).detections){
    const b=d.boundingBox, label=d.categories[0]?.categoryName, name=names[label];
    if(!b||(!name&&label!=='person'))continue;
    list.push({name,id:label==='person'?0:-1,x:b.originX/w,y:b.originY/h,w:b.width/w,h:b.height/h});
  }return list;
}
export function nearest(p,boxes,aspect){
  let best,dist=.135;
  for(const b of boxes){
    if(!b.name)continue;
    const dx=Math.max(0,b.x-p.x,p.x-b.x-b.w),dy=Math.max(0,b.y-p.y,p.y-b.y-b.h);
    const d=Math.hypot(dx*aspect,dy)+b.w*b.h*.2;
    if(d<dist){best=b;dist=d}
  }return best;
}
