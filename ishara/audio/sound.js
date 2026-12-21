// One second of mono PCM, normalised to [-1, 1] at 16 kHz. No audio retained.
const FS = 16000, MODEL_FRAME = 15600;

// Estimate the dominant periodic frequency via a normalized difference function
// in a few high-energy, non-overlapping frames. A periodic environmental sound
// can have a pitch too, so this is not used to infer speaker identity or intent.
function frequency(x, start) {
  const size = 480, maxLag = 200, cmnd = new Float32Array(maxLag + 1);
  let total = 0;
  for (let lag = 1; lag <= maxLag; lag++) {
    let diff = 0;
    for (let i = start; i < start + size; i++) {
      const d = x[i] - x[i + lag];
      diff += d*d;
    }
    total += diff;
    cmnd[lag] = total > 1e-10 ? diff * lag / total : 1;
    const k = lag - 1;
    if (k >= 14 && cmnd[k] < .16 && cmnd[k] <= cmnd[k-1] && cmnd[k] < cmnd[lag]) {
      const edge = cmnd[k-1] + cmnd[lag] - 2*cmnd[k];
      const correction = edge ? .5 * (cmnd[k-1] - cmnd[lag]) / edge : 0;
      return FS / (k + correction);
    }
  }
  return null;
}

function pitchEstimate(x) {
  const frames = [];
  for (let i=0; i + 680 <= x.length; i+=680) {
    let power = 0;
    for (let j=i; j<i+680; ++j) power += x[j]*x[j];
    if (power / 680 > 1e-6) frames.push({i, power});
  }
  const pitches = frames.sort((a,b)=>b.power-a.power).slice(0,7)
    .map(f=>frequency(x, f.i)).filter(Boolean).sort((a,b)=>a-b);
  if (pitches.length < 2) return null;
  const median = pitches[Math.floor(pitches.length/2)];
  const similar = pitches.filter(v=>Math.abs(v-median) <= median * .22);
  return similar.length >= Math.max(2, pitches.length/2) ? Math.round(median) : null;
}

export function basicSound(samples) {
  let total = 0;
  for (let i=0; i<samples.length; ++i) total += samples[i]*samples[i];
  const db = Math.max(-100, Math.round(10*Math.log10(total / Math.max(1,samples.length))));
  const quiet = db < -58;
  const pitch = quiet ? null : pitchEstimate(samples);
  return {
    kind: quiet ? 'quiet' : 'other',
    label: quiet ? 'Quiet' : 'Unclear sound',
    pitch, db, score: 0, voiced: pitch !== null, subtype: null
  };
}

// These are indices in the 521-class label list inside the bundled model.
// Thresholds are display heuristics only, not clinically validated cutoffs.
// Never infer that a particular speaker or limb produced a detected sound.
const rules = new Map();
const vocal = new Map([[19,'sob'],[20,'babyCry'],[21,'whimper'],[22,'wail']]);
function group(indices,kind,label,min) {
  for (const id of indices) rules.set(id, {kind, label, min, subtype: vocal.get(id) ?? null});
}
// Broad speech scores often overlap with giggling and crying. Prefer abstaining.
group([0,1,2,3,12], 'speech', 'Possible speech', .55);
group([4], 'speech', 'Possible babbling', .23);
group([13,14,15,16,17,18], 'laugh', 'Possible laughter', .22);
group([19,20], 'cry', 'Possible crying', .24);
group([132,133], 'music', 'Possible music', .32);
group([352,353,354,460,461], 'knock', 'Possible knocking', .20);
group([6,9,10,11], 'other', 'Possible shouting', .28);
group([21,22], 'other', 'Possible whimpering', .25);
group([24,29], 'music', 'Possible singing', .28);

export async function createSound() {
  const {FilesetResolver, AudioClassifier} = await import('./audio_bundle.mjs');
  const fileset = await FilesetResolver.forAudioTasks(new URL('./wasm',import.meta.url).href);
  const model = await AudioClassifier.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: new URL('./yamnet.tflite',import.meta.url).href },
    maxResults: 8
  });
  let closed = false;
  return {
    classify(samples) {
      const result = basicSound(samples);
      if (closed || result.kind === 'quiet' || samples.length < MODEL_FRAME) return result;
      // Use exactly one YAMNet window to avoid a second zero-padded prediction.
      const window = samples.subarray(samples.length - MODEL_FRAME);
      const classes = model.classify(window, FS)[0]?.classifications[0]?.categories ?? [];
      const best = classes[0]?.score || 0;
      for (const {index,score} of classes) {
        const rule = rules.get(index);
        if (!rule || score < rule.min || score < best*.7) continue;
        // AudioSet class 19 is the parent of 20–22. Overlap within this
        // family is expected. Competing speech/music etc. remain ambiguous.
        if (classes.some(c => {
          const other = rules.get(c.index);
          if (!other || c.score < score*.85) return false;
          if (other.subtype && rule.subtype) return false;
          return other.kind !== rule.kind || !!other.subtype !== !!rule.subtype;
        })) return result;
        if (rule.subtype) {
          // Prefer a supported child class to the generic parent. When
          // sibling classes compete, use only a supported parent or abstain.
          const eligible = classes.filter(c => vocal.has(c.index) &&
            c.score >= rules.get(c.index).min && c.score >= best*.7);
          const broad = eligible.find(c => c.index === 19);
          const specific = eligible.filter(c => c.index !== 19).sort((a,b) => b.score-a.score);
          const chosen = specific[0] && !(specific[1]?.score >= specific[0].score*.85)
            ? specific[0] : broad;
          if (!chosen) return result;
          const m = rules.get(chosen.index);
          return {...result, kind:m.kind, label:m.label, subtype:m.subtype, score:chosen.score};
        }
        return {...result, kind:rule.kind, label:rule.label, score, subtype:null};
      }
      return result;
    },
    close() {
      if (!closed) { closed = true; model.close(); }
    }
  };
}
