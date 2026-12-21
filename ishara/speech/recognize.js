// One dedicated worker per explicit request. No audio or transcript is saved.
// The only downloads are the same-origin runtime and verified model chunks.
import createWhisper from './whisper-node.js';

const chunks = [
  [
    "model-00.bin",
    0,
    "9fa9f928ccde5905a787ba11f704f867e4ec7295194adbba636c915af5f5b69f"
  ],
  [
    "model-01.bin",
    8388608,
    "edd6d25ee595e075facaa2185cda923e2b50ce826b1cf44b8fb240d3d54e2b52"
  ],
  [
    "model-02.bin",
    16777216,
    "992dfb16321bf05dc39a8e2db4012d0b4e5e843f4ce0db471088d4852f0daccb"
  ],
  [
    "model-03.bin",
    25165824,
    "9145cec216eba4889d670cdd8f08ca87f0689670dc31ca556ab2bc7f712eb400"
  ]
];

async function loadModel() {
  const model = new Uint8Array(32152673);
  await Promise.all(chunks.map(async ([name, offset, expected]) => {
    const response = await fetch(new URL(name, import.meta.url), {mode: 'same-origin'});
    if (!response.ok) throw new Error('chunk');
    const bytes = new Uint8Array(await response.arrayBuffer());
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    const hash = Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
    if (hash !== expected) throw new Error('integrity');
    model.set(bytes, offset);
  }));
  return model;
}

function draft(result) {
  if (!result?.ok || result.isAborted) throw new Error('inference');
  // Conservative abstention: a recognizer can invent text on non-speech,
  // especially on noisy or very short recordings. These are engineering
  // filters, not a calibrated measure of accuracy on children's speech.
  const text = result.segments.filter(seg =>
    seg.noSpeechProb < 0.65 && seg.avgLogprob > -1.05
  ).map(seg => seg.text).join(' ').replace(/\s+/gu, ' ').trim();
  if (!/[a-z]/i.test(text)) return '';
  if (/(?:thanks? (?:you )?for watching|subscribe to|subtitles? by|closed captions?|\[(?:music|applause|silence|inaudible)\]|\((?:music|applause|silence|inaudible)\))/iu.test(text)) return '';
  if (/(.{3,}?)\1{3}/u.test(text)) return '';
  return text;
}

self.onmessage = async ({ data: samples }) => {
  try {
    const [runtime, model] = await Promise.all([
      createWhisper({ noInitialRun: true, print() {}, printErr() {} }),
      loadModel()
    ]);
    runtime.FS.writeFile('/tiny.bin', model, {canOwn: true});
    const init = await runtime.__wasm_init_whisper('/tiny.bin', false, false, '', -1);
    runtime.FS.unlink('/tiny.bin');
    if (!init?.ok) throw new Error('init');
    // A rolling clip often starts mid-utterance. Short silent margins prevent
    // the decoder cutting off its start and end.
    const padded = new Float32Array(samples.length + 8000);
    padded.set(samples,4000);
    const result = await runtime.__wasm_transcribe(init.id, padded, {
      language: 'en', translate: false, maxThreads: 1, singleSegment: true,
      audioCtx: 'auto', temperature: 0, temperatureInc: 0, suppressNst: true,
      maxTokens: Math.ceil(samples.length / 16000 * 8) + 10
    });
    padded.fill(0); samples.fill(0);
    self.postMessage({text: draft(result)});
  } catch {
    self.postMessage({error: true});
  }
};
