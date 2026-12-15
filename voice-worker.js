// The worker fetches only bundled files. No audio is sent over the network.
import { env, pipeline } from './voice/transformers.min.js';

const root = new URL('./voice/', import.meta.url);
env.allowLocalModels = true;
env.allowRemoteModels = false;
env.localModelPath = root.pathname;
env.useBrowserCache = false;
env.backends.onnx.wasm.wasmPaths = root.href;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.proxy = false;

const bytes = new Map();
let lastPercent = -1;
function report({ status, file, loaded }) {
  if (status !== 'progress' || !loaded) return;
  bytes.set(file, loaded);
  const total = Array.from(bytes.values()).reduce((sum, value) => sum + value, 0);
  // The two weight files, tokenizer and metadata total ~43 MB.
  const percent = Math.min(100, Math.floor(total / 42983553 * 100));
  if (percent > lastPercent) {
    lastPercent = percent;
    postMessage({ status: percent < 100 ? 'Loading speech model · ' + percent + '%' : 'Starting speech engine…' });
  }
}

async function initialize() {
  const config = await fetch(new URL('asr/speech.json', root)).then(r => r.json());
  return pipeline('automatic-speech-recognition', 'asr', {
    config, device: 'wasm', dtype: 'q8', local_files_only: true, progress_callback: report
  });
}

let transcriber;
initialize().then(engine => {
  transcriber = engine;
  postMessage({ ready: true });
}).catch(() => {
  postMessage({ error: 'Could not load on-device speech recognition. Check your connection or try typing.' });
});

self.onmessage = async ({ data }) => {
  try {
    const result = await transcriber(data, { chunk_length_s: 28, stride_length_s: 4 });
    postMessage({ text: result.text.trim() });
  } catch {
    postMessage({ error: 'Could not transcribe this clip on your device. Try a shorter recording or type your update.' });
  } finally {
    data.fill(0);
  }
};
