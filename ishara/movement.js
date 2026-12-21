// Geometry only. These cues describe visible 2-D motion, never contact, its cause or intent.
// Input: one MediaPipe PoseLandmarker pose, video time in seconds, width / height.
// Output: cues visible now (not one-shot events), regions in unmirrored image space.
const anchors = [11, 12, 23, 24];
const clamp = x => Math.max(0, Math.min(1, x));
const length = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = (a, b) => ({x: (a.x + b.x) / 2, y: (a.y + b.y) / 2});
const mean = points => ({
  x: points.reduce((s, p) => s + p.x, 0) / points.length,
  y: points.reduce((s, p) => s + p.y, 0) / points.length
});
const empty = () => ({signals: [], hands: null, feet: null, tracked: false});

function point(p, aspect) {
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y) ||
      p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1 ||
      (p.visibility ?? 1) < .55 || (p.presence ?? 1) < .55) return null;
  return {x: p.x * aspect, y: p.y};
}

// Use the trunk for scale. Shoulder or hip width is a fallback for a cropped frame.
function frameBody(p) {
  const trunks = [];
  for (const i of [11, 12]) {
    if (p[i] && p[i + 12] && length(p[i], p[i + 12]) >= .065)
      trunks.push({x: p[i].x - p[i + 12].x, y: p[i].y - p[i + 12].y});
  }
  if (trunks.length) {
    const v = mean(trunks), scale = Math.hypot(v.x, v.y);
    if (scale >= .065) return {scale, up: {x: v.x / scale, y: v.y / scale}};
  }
  for (const [i, factor] of [[11, 1.2], [23, 1.55]]) {
    if (p[i] && p[i+1]) {
      const scale = length(p[i], p[i+1]) * factor;
      if (scale >= .085) return {scale, up: {x: 0, y: -1}};
    }
  }
  return null;
}

// Align past samples to this frame via a least-squares similarity transform of
// visible shoulders and hips. A cut, a pose switch or a poor fit ends the history.
function align(old, now, scale) {
  const ids = anchors.filter(i => old[i] && now[i]);
  if (ids.length < 2) return null;
  const a = mean(ids.map(i => old[i])), b = mean(ids.map(i => now[i]));
  let sum = 0, dot = 0, cross = 0;
  for (const i of ids) {
    const x = old[i].x - a.x, y = old[i].y - a.y;
    const u = now[i].x - b.x, v = now[i].y - b.y;
    sum += x*x + y*y;
    dot += x*u + y*v;
    cross += x*v - y*u;
  }
  if (sum < .001) return null;
  const c = dot / sum, s = cross / sum, zoom = Math.hypot(c, s);
  if (zoom < .69 || zoom > 1.45 || c < .8 * zoom || length(a, b) > 1.1 * scale) return null;
  const project = q => ({
    x: b.x + c * (q.x - a.x) - s * (q.y - a.y),
    y: b.y + s * (q.x - a.x) + c * (q.y - a.y)
  });
  return ids.every(i => length(project(old[i]), now[i]) < .21 * scale) ? project : null;
}

function angle(a, b, c) {
  if (!a || !b || !c) return null;
  const d = length(a,b) * length(b,c);
  if (d < .00004) return null;
  const cos = ((a.x-b.x)*(c.x-b.x) + (a.y-b.y)*(c.y-b.y)) / d;
  return Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
}

// At least down–up–down, with two nearby low points and a clear return.
// A visible repeated motion can be waving, walking or another action.
function repeated(samples, scale, t) {
  let high = samples[0], low = null, previous = null, match = null;
  const gap = .16 * scale;
  function check() {
    if (!previous || low.t - previous.t < .23 || low.t - previous.t > 1.55) return;
    if (length(previous, low) > .27 * scale || Math.abs(high.x - low.x) > .32 * scale) return;
    if (low.t - high.t > .72 || t - low.t > .78) return;
    match = low;
  }
  for (const q of samples) {
    if (!low) {
      if (q.y < high.y) high = q;
      if (q.y - high.y >= gap) low = q;
    } else {
      if (q.y > low.y) low = q;
      if (low.y - q.y >= gap) {
        check();
        previous = low;
        high = q;
        low = null;
      }
    }
  }
  if (low) check();
  return match;
}

function region(x, y) {
  const col = x < 1/3 ? 0 : x > 2/3 ? 2 : 1;
  const row = y < 1/3 ? 0 : y > 2/3 ? 2 : 1;
  return [
    ['top left', 'top center', 'top right'],
    ['middle left', 'center', 'middle right'],
    ['bottom left', 'bottom center', 'bottom right']
  ][row][col];
}

export class Movement {
  constructor() { this.reset(); }
  reset() {
    this.prev = null;
    this.time = -Infinity;
    this.aspect = 0;
    this.histories = new Map();
    this.starts = new Map();
  }
  held(key, condition, t, delay = .24) {
    if (!condition) {
      this.starts.delete(key);
      return false;
    }
    if (!this.starts.has(key)) this.starts.set(key, t);
    return t - this.starts.get(key) >= delay;
  }
  update(landmarks, t, aspect = 1) {
    if (!Array.isArray(landmarks) || landmarks.length < 29 || !Number.isFinite(t) ||
        !Number.isFinite(aspect) || aspect <= 0) {
      this.reset();
      return empty();
    }
    const p = landmarks.map(q => point(q, aspect));
    const body = frameBody(p);
    if (!body) {
      this.reset();
      return empty();
    }
    const {scale, up} = body;
    const dt = t - this.time;
    const project = this.prev && dt > 0 && dt < .55 && Math.abs(aspect - this.aspect) < .015
      ? align(this.prev, p, scale) : null;
    if (!project) this.reset();
    this.prev = p;
    this.time = t;
    this.aspect = aspect;
    const result = {...empty(), tracked: true};
    const cues = new Map();
    function add(kind, label, q, weight = 1) {
      if (cues.has(kind) && cues.get(kind).weight >= weight) return;
      const x = clamp(q.x / aspect), y = clamp(q.y);
      cues.set(kind, {weight, signal: {kind, label, region: region(x, y), x, y}});
    }
    const height = (a, b) => ((a.x-b.x)*up.x + (a.y-b.y)*up.y) / scale;
    const mouth = p[9] && p[10] ? midpoint(p[9], p[10]) : p[9] || p[10];
    const both = this.held('both', [15,16].every(i =>
      p[i] && p[i-4] && height(p[i], p[i-4]) > .19
    ), t);
    if (both) add('armsUp', 'Both hands raised', midpoint(p[15], p[16]));

    for (const i of [15,16,27,28]) {
      const hand = i < 20;
      const key = hand ? 'hands' : 'feet';
      const root = p[i-4], joint = p[i-2], end = p[i];
      if (!end || !root) {
        this.histories.delete(i);
        this.starts.delete('mouth'+i);
        this.starts.delete('reach'+i);
        continue;
      }
      let h = this.histories.get(i) || [];
      h = h.filter(q => t - q.t <= 2.85).map(q => ({...q, ...project(q)}));
      let before = h.at(-1);
      if (before && length(before, end) > 1.55 * scale) {
        h = [];
        before = null;
        this.starts.delete('mouth'+i);
        this.starts.delete('reach'+i);
      }
      const alpha = before ? 1 - Math.exp(-dt / .065) : 1;
      const q = {
        x: alpha * end.x + (1 - alpha) * (before?.x ?? 0),
        y: alpha * end.y + (1 - alpha) * (before?.y ?? 0),
        t, angle: angle(root, joint, end), span: length(root, end) / scale
      };
      h.push(q);
      this.histories.set(i, h);
      const recent = h.filter(v => t - v.t <= .48);
      let extent = 0;
      for (const v of recent) for (const w of recent)
        extent = Math.max(extent, length(v, w) / scale);
      const activity = clamp((extent - .055) / .48);
      result[key] = Math.max(result[key] ?? 0, activity);
      const tap = repeated(h, scale, t);
      if (hand) {
        const close = mouth && length(end, mouth) < .56 * scale &&
          [i, i+2, i+4, i+6].some(j => p[j] && length(p[j], mouth) < .265 * scale);
        const near = this.held('mouth'+i, close, t, .2);
        // Straight arm extending away from the torso, not just hanging at rest.
        const lateral = Math.abs((end.x-root.x)*up.y - (end.y-root.y)*up.x) / scale;
        const extended = this.held('reach'+i, !both && !close && q.angle >= 135 &&
          (q.span >= .78 || (q.angle >= 150 && q.span >= .61)) && lateral > .52 && height(end, root) > -.67, t);
        if (near) add('handMouth', 'Hand near the mouth', end);
        else if (tap) add('handTap', 'Repeated downward hand movement', tap, tap.t);
        else if (!both && extended) add('reach', 'Arm extended', end, q.span);
        else if (!both && extent > .14) add('handMove', 'Hand movement', end, activity);
      } else {
        const straightened = q.angle >= 136 && recent.some(v => v.angle !== null &&
          q.angle - v.angle >= 24 && q.span - v.span > .16 && length(v,q) > .25 * scale);
        if (tap) add('footTap', 'Repeated downward foot movement', tap, tap.t);
        else if (straightened) add('kick', 'Quick leg extension', end, activity);
        else if (extent > .15) add('footMove', 'Foot movement', end, activity);
      }
    }
    for (const kind of ['handMouth','armsUp','handTap','footTap','kick','reach','handMove','footMove']) {
      if (cues.has(kind)) result.signals.push(cues.get(kind).signal);
    }
    return result;
  }
}
