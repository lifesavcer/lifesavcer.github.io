// On-demand, fixed-language transcription. Never forward a draft to an
// interpretation rule until a caregiver has checked the actual words.
let cancelJob = null;

export function disposeSpeech() {
  cancelJob?.();
}

export async function transcribe(samples) {
  if (!(samples instanceof Float32Array) || samples.length < 32000) {
    throw new Error('Record at least two seconds of audio.');
  }
  if (cancelJob) throw new Error('Wait for the current transcription to finish.');
  // Copy only the last 10 seconds, never detach the caller's recording buffer.
  const clip = samples.slice(-160000);
  let voicedFrames = 0;
  for (let i = 0; i + 320 <= clip.length; i += 320) {
    let energy = 0;
    for (let j = i; j < i + 320; j++) energy += clip[j] * clip[j];
    if (energy / 320 > 0.00001) voicedFrames++;
  }
  if (voicedFrames < 8) return '';
  const worker = new Worker(new URL('./recognize.js', import.meta.url), { type: 'module' });
  return new Promise((resolve, reject) => {
    let finished = false;
    function finish(error, text) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      worker.terminate();
      cancelJob = null;
      if (error) reject(error);
      else resolve(text);
    }
    const timer = setTimeout(() => finish(new Error('Transcription timed out. Type what you heard instead.')), 120000);
    cancelJob = () => finish(new DOMException('Transcription canceled.', 'AbortError'));
    worker.onmessage = ({ data }) => {
      if (typeof data?.text === 'string') finish(null, data.text);
      else finish(new Error('The speech model couldn’t load or run. You can type what you heard.'));
    };
    worker.onerror = worker.onmessageerror = () => finish(new Error('This device couldn’t run local transcription. You can type what you heard.'));
    try { worker.postMessage(clip, [clip.buffer]); }
    catch (error) { finish(error); }
  });
}
