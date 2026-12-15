'use strict';

// One in-memory clip at a time. Only the bundled speech engine is reused.
window.voice = (() => {
  const workerURL = new URL('voice-worker.js', document.currentScript.src);
  const unavailable = 'Voice requires a modern browser with microphone access over HTTPS. You can type instead.';
  const noSpeech = 'No speech detected. Check your microphone and try again.';
  let active;
  let engine;

  function resetEngine() {
    engine?.worker.terminate();
    engine = null;
  }

  function loadEngine() {
    if (engine) return engine;
    const worker = new Worker(workerURL, { type: 'module' });
    const instance = { worker, status: 'Loading on-device speech recognition…' };
    instance.ready = new Promise((resolve, reject) => {
      function fail(message) {
        if (instance !== engine) return;
        resetEngine();
        const error = new Error(message);
        reject(error);
        instance.reject?.(error);
      }
      worker.onerror = () => fail('Speech recognition could not start. Try another browser or type your update.');
      worker.onmessage = ({ data }) => {
        if (instance !== engine) return;
        if (data.error) return fail(data.error);
        if (data.ready) {
          instance.loaded = true;
          resolve();
        }
        if (data.status) {
          instance.status = data.status;
          instance.progress?.(data.status);
        }
        if (typeof data.text === 'string') instance.finish(data.text);
      };
    });
    // Initialization can fail while the user is still speaking.
    instance.ready.catch(() => {});
    engine = instance;
    return instance;
  }

  function release(stream) {
    stream?.getTracks().forEach(track => track.stop());
  }

  function cancel() {
    if (!active) return;
    const clip = active;
    active = null;
    if (clip.recorder?.state === 'recording') clip.recorder.stop();
    release(clip.stream);
    resetEngine();
    clip.abort(new DOMException('Dictation cancelled.', 'AbortError'));
  }

  async function start(onStatus = () => {}) {
    if (active) throw new Error('Finish the current dictation first.');
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder ||
        !window.OfflineAudioContext || !window.Worker || !window.WebAssembly) {
      throw new Error(unavailable);
    }
    const clip = {};
    clip.aborted = new Promise((_, reject) => { clip.abort = reject; });
    active = clip;
    try {
      onStatus('Allow microphone access to dictate.');
      const request = navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } });
      // A permission prompt can remain open after the recording has been cancelled.
      request.then(stream => { if (clip !== active) release(stream); }, () => {});
      clip.stream = await Promise.race([request, clip.aborted]);
      const recorder = clip.recorder = new MediaRecorder(clip.stream);
      const chunks = [];
      clip.recording = new Promise(resolve => {
        recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
        recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType }));
        recorder.onerror = () => {
          release(clip.stream);
          resolve(null);
        };
      });
      clip.engine = loadEngine();
      const started = new Promise((resolve, reject) => {
        // Let the mobile encoder prime before prompting the speaker.
        recorder.onstart = () => setTimeout(resolve, 250);
        recorder.addEventListener('stop', () => reject(new Error('Recording interrupted.')), { once: true });
      });
      recorder.start();
      await Promise.race([started, clip.aborted]);
    } catch (error) {
      if (active === clip) {
        active = null;
        release(clip.stream);
      }
      if (error.name === 'AbortError') throw error;
      if (error.name === 'NotAllowedError') {
        throw new Error('Microphone access is off. Allow it in site settings, or type your update.');
      }
      throw new Error('Could not start the microphone. Check your device or try typing.');
    }
  }

  async function transcribe(clip, onStatus) {
    const engine = clip.engine;
    onStatus('Preparing your recording…');
    const blob = await clip.recording;
    if (!blob?.size) throw new Error(noSpeech);
    let samples;
    try {
      const decoder = new OfflineAudioContext(1, 1, 16000);
      const audio = await decoder.decodeAudioData(await blob.arrayBuffer());
      samples = audio.getChannelData(0);
    } catch {
      throw new Error('Could not read this recording. Try another browser or type your update.');
    }
    if (clip !== active) return;
    if (samples.length < 6400 || !samples.some(value => Math.abs(value) > 0.005)) throw new Error(noSpeech);
    if (!engine.loaded) {
      engine.progress = onStatus;
      onStatus(engine.status);
    }
    await engine.ready;
    if (clip !== active) return;
    onStatus('Transcribing on this device…');
    const text = await new Promise((resolve, reject) => {
      engine.finish = resolve;
      engine.reject = reject;
      engine.worker.postMessage(samples, [samples.buffer]);
    });
    if (!text) throw new Error(noSpeech);
    return text;
  }

  async function stop(onStatus = () => {}) {
    const clip = active;
    if (!clip?.recorder || clip.stopped) throw new Error('Start a recording first.');
    clip.stopped = true;
    let timer;
    try {
      if (clip.recorder.state === 'recording') clip.recorder.stop();
      release(clip.stream);
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {
          resetEngine();
          reject(new Error('On-device transcription timed out. Try a shorter recording or type your update.'));
        }, 120000);
      });
      return await Promise.race([transcribe(clip, onStatus), clip.aborted, timeout]);
    } finally {
      clearTimeout(timer);
      release(clip.stream);
      clip.engine.progress = clip.engine.reject = clip.engine.finish = null;
      if (active === clip) active = null;
    }
  }

  window.addEventListener('pagehide', cancel);
  return { start, stop, cancel };
})();
