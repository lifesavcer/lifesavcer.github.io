// Screen-relative head and mouth geometry. No face identity, eye gaze,
// affect, attention, diagnostic, or developmental score is estimated.
// All cutoffs are noise filters for this app, not age norms.
let mesh, loading, enabled = false, stamp = 0;
const asset = name => new URL('./vision/' + name, import.meta.url).href;
async function createMesh() {
  const { FilesetResolver, FaceLandmarker } = await import('./vision/vision_bundle.mjs');
  const fileset = await FilesetResolver.forVisionTasks(asset('').slice(0, -1));
  return FaceLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: asset('face_landmarker.task'), delegate: 'CPU' },
    runningMode: 'VIDEO', numFaces: 2, minFaceDetectionConfidence: .62,
    minFacePresenceConfidence: .65, minTrackingConfidence: .58,
    outputFaceBlendshapes: false, outputFacialTransformationMatrixes: false
  });
}
export async function setupFace(simplified = false) {
  enabled = false;
  if (simplified || typeof document === 'undefined') return 'pose';
  try {
    if (!mesh) {
      loading ??= createMesh();
      mesh = await loading;
      loading = null;
    }
    enabled = true;
    return 'mesh';
  } catch {
    loading = null;
    return 'pose';
  }
}

const unknown = 'unknown';
const names = { left: 'toward the left of the screen', right: 'toward the right of the screen',
  center: 'roughly forward', unknown: 'direction unclear' };
const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const mid = (a,b) => a && b ? {x:(a.x+b.x)/2, y:(a.y+b.y)/2} : null;
function xy(p,aspect) {
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y) ||
      p.x <= .005 || p.x >= .995 || p.y <= .005 || p.y >= .995 ||
      (p.visibility ?? 1) < .6 || (p.presence ?? 1) < .6) return null;
  return {x:p.x*aspect,y:p.y};
}

// Scale and axes based on the visible eye line. Positive x means screen right.
// A centered face can be looking anywhere. The two eyes must be resolvable.
function head(nose,a,b,earA,earB,height,stable) {
  if (!nose || !a || !b) return null;
  if (a.x > b.x) [a,b] = [b,a];
  const d=dist(a,b), center=mid(a,b);
  if (d < .024 || (height && d*height < 12) || Math.abs(a.y-b.y) > d*.48) return null;
  const dx=(b.x-a.x)/d,dy=(b.y-a.y)/d;
  const x = p => ((p.x-center.x)*dx+(p.y-center.y)*dy)/d;
  const y = p => ((p.y-center.y)*dx-(p.x-center.x)*dy)/d;
  const off=x(nose);
  if (y(nose)<.06 || y(nose)>.98 || Math.abs(off)>.98) return null;
  let shift=off;
  if (earA && earB) {
    const span=Math.abs(x(earA)-x(earB));
    if (span>1.3 && span<4.4) {
      const ears=(off-x(mid(earA,earB)))/span;
      if (Math.abs(ears-off)>.5 || (Math.abs(off)>.15 && off*ears<-.015)) return null;
      shift=.7*off+.3*ears;
    }
  }
  let direction=unknown;
  if (shift>.21 || (stable==='right' && shift>.15)) direction='right';
  else if (shift<-.21 || (stable==='left' && shift<-.15)) direction='left';
  else if (Math.abs(shift)<.125 || (stable==='center' && Math.abs(shift)<.165)) direction='center';
  return {direction,shift,d,x,y};
}

function measure(frame,points,aspect,stable) {
  const h=frame?.videoHeight || frame?.naturalHeight || frame?.height || 0;
  const pose = i => xy(points[i],aspect);
  if (!enabled) {
    const f=head(pose(0),pose(2),pose(5),pose(7),pose(8),h,stable);
    return f && {direction:f.direction, mouth:unknown, corners:null};
  }
  stamp=Math.max(stamp+2,performance.now());
  const faces=mesh.detectForVideo(frame,stamp).faceLandmarks;
  if (faces?.length !== 1) return null;
  const lm=i=>xy(faces[0][i],aspect), nose=lm(1);
  const f=head(nose,mid(lm(33),lm(133)),mid(lm(362),lm(263)),lm(234),lm(454),h,stable);
  // A second person's face could appear even with one body in the frame.
  if (!f || !pose(0) || dist(nose,pose(0))>f.d*.85) return null;
  const obs={direction:f.direction, mouth:unknown, corners:null};
  // Keep the head estimate when the mouth is obscured, tiny or far off-axis.
  if (Math.abs(f.shift)>.27 || (h && f.d*h<24)) return obs;
  const a=lm(61),b=lm(291),u=lm(13),v=lm(14),c=mid(u,v);
  if (!a || !b || !c || f.y(c)<.45 || f.y(c)>1.65) return obs;
  for (const i of [15,16,17,18,19,20,21,22]) {
    const p=pose(i);
    if (p && dist(p,c)<f.d*.65) return obs;
  }
  const span=Math.abs(f.x(a)-f.x(b));
  if (span<.38 || span>1.45 || Math.abs(f.y(a)-f.y(b))>.21*span) return obs;
  const gap=(f.y(v)-f.y(u))/span;
  if (gap<-.045 || gap>1.25) return obs;
  if (gap>.19) obs.mouth='open';
  else if (gap<.065) obs.mouth='closed';
  // Bilateral corner height only. A wide-open mouth can mimic corner lift.
  const lift=(f.y(c)-Math.max(f.y(a),f.y(b)))/span;
  if (gap<.38 && Math.abs(f.shift)<.17) {
    if (lift>.085 && span>.68) obs.corners=true;
    else if (lift<.045) obs.corners=false;
  }
  return obs;
}

function hold(tracker,key,value,t,delay) {
  const prev=tracker[key];
  if (!prev || prev.value!==value) {
    tracker[key]={value,since:t,n:1};
    return false;
  }
  prev.n++;
  return prev.n>=3 && t-prev.since>=delay;
}

export class FaceTracker {
  constructor(){this.reset()}
  reset(){
    this.turns=this.returns=this.samples=this.usable=0;
    this.previous=this.sampleAt=-Infinity;
    this.clearContinuity();
  }
  clearContinuity(){
    this.stable=this.direction=this.mouth=unknown;
    this.smile=this.turned=this.liftSeen=this.openSeen=false;
    this.turnCandidate=this.lipCandidate=this.mouthCandidate=null;
    this.ambiguousSince=null;
  }
  result(events=[]){
    return {direction:this.direction,label:names[this.direction],mouth:this.mouth,
      smile:this.smile,turns:this.turns,returns:this.returns,
      coverage:this.samples?this.usable/this.samples:0,events};
  }
  update(frame,points,t,aspect,still=false) {
    if (!Number.isFinite(t) || !Number.isFinite(aspect) || aspect<=0) {
      this.clearContinuity();return this.result();
    }
    if (t<this.previous || still) this.reset();
    if (t-this.previous>.65) this.clearContinuity();
    this.previous=t;
    // The caller supplies [] when no single person can be isolated. Loss
    // invalidates transitions immediately, even between scheduled mesh runs.
    if (!Array.isArray(points) || points.length<9 || !xy(points[0],aspect)) {
      this.clearContinuity();
      if (!enabled || t-this.sampleAt>=.21) {this.samples++;this.sampleAt=t}
      return this.result();
    }
    if (!still && t-this.sampleAt<(enabled?.21:.045)) return this.result();
    this.sampleAt=t;this.samples++;
    let obs;
    try { obs=measure(frame,points,aspect,this.stable) }
    catch {
      // Some platforms fail only at first inference. Never reuse that sample
      // or compare an angle measured by one model with one from the other.
      this.clearContinuity();
      if (enabled) {
        enabled=false;
        try { mesh.close() } catch {}
        mesh=null;
        obs=measure(frame,points,aspect,unknown);
      }
    }
    if (!obs) {this.clearContinuity();return this.result()}
    const events=[];
    const d=obs.direction;
    if (d!==unknown) this.usable++;
    if (still) {
      this.direction=d; this.mouth=obs.mouth; this.smile=obs.corners===true;
      return this.result();
    }
    this.direction=unknown;
    if (d===unknown) {
      this.turnCandidate=null;
      this.ambiguousSince??=t;
      if (t-this.ambiguousSince>.45) {this.stable=unknown;this.turned=false}
    } else {
      this.ambiguousSince=null;
      if (hold(this,'turnCandidate',d,t,.37)) {
        if (this.stable!==unknown && this.stable!==d) {
          if (d!=='center') {
            this.turns++;this.turned=true;
            events.push({kind:'headTurn',label:'Head turned '+names[d]});
          } else if (this.turned) {
            this.returns++;this.turned=false;
            events.push({kind:'headReturn',label:'Facing roughly forward again'});
          }
        }
        this.direction=this.stable=d;
      } else if (d===this.stable) this.direction=d;
    }
    const before=this.mouth;
    this.mouth=unknown;
    if (obs.mouth===unknown) this.mouthCandidate=null;
    else if (hold(this,'mouthCandidate',obs.mouth,t,.29)) {
      this.mouth=obs.mouth;
      if (obs.mouth==='open' && !this.openSeen && before!=='open') {
        events.push({kind:'mouthOpen',label:'Mouth open'});this.openSeen=true;
      }
      if (obs.mouth==='closed') this.openSeen=false;
    }
    this.smile=false;
    if (obs.corners===null) this.lipCandidate=null;
    else if (hold(this,'lipCandidate',obs.corners,t,.32)) {
      this.smile=obs.corners;
      if (this.smile && !this.liftSeen)
        events.push({kind:'lipCorners',label:'Both corners of the mouth lifted'});
      this.liftSeen=this.smile;
    }
    return this.result(events);
  }
}
