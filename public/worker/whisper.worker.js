// Web Worker: runs Whisper (tiny.en) fully client-side via transformers.js.
//
// This is intentionally a plain worker script (no
// t bundled through webpack)
// loaded with `new Worker('/worker/whisper.worker.js')`, so the WASM/ONNX
// runtime is fetched directly by the browser and never touches our server.
// No audio data is ever sent anywhere — it's decoded and transcribed
// entirely in this worker, in memory, in the user's browser tab.

import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.6';

env.allowLocalModels = false;
env.useBrowserCache = true;

let transcriber = null;
let usingWebGPU = false;

async function getTranscriber(onProgress) {
  if (transcriber) return transcriber;

  // Prefer WebGPU (much faster) where the browser supports it; transparently
  // fall back to WASM otherwise. Both run entirely on-device either way.
  // NOTE: uses the Xenova/whisper-tiny.en conversion specifically, because
  // it was exported with output_attentions=True — required for word-level
  // timestamps. Other ONNX conversions (e.g. onnx-community/*) often lack
  // this and throw "Model outputs must contain cross attentions".
  const gpuAvailable = typeof navigator !== 'undefined' && !!navigator.gpu;
  try {
    if (gpuAvailable) {
      transcriber = await pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny.en', {
        device: 'webgpu',
        dtype: 'fp32',
        progress_callback: onProgress,
      });
      usingWebGPU = true;
      return transcriber;
    }
  } catch (e) {
    // fall through to WASM
  }

  transcriber = await pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny.en', {
    device: 'wasm',
    dtype: 'q8',
    progress_callback: onProgress,
  });
  usingWebGPU = false;
  return transcriber;
}

self.onmessage = async (event) => {
  const { type, audio } = event.data;

  if (type === 'load') {
    try {
      await getTranscriber((p) => {
        if (p.status === 'progress') {
          self.postMessage({ type: 'progress', progress: p.progress ?? 0, file: p.file });
        }
      });
      self.postMessage({ type: 'ready' });
    } catch (err) {
      self.postMessage({ type: 'error', message: err?.message || String(err) });
    }
    return;
  }

  if (type === 'transcribe') {
    try {
      const asr = await getTranscriber((p) => {
        if (p.status === 'progress') {
          self.postMessage({ type: 'progress', progress: p.progress ?? 0, file: p.file });
        }
      });

      self.postMessage({
        type: 'status',
        message: usingWebGPU ? 'Running speech recognition (WebGPU)…' : 'Running speech recognition (CPU/WASM)…',
      });

      // NOTE: some transformers.js releases don't apply Whisper's suppress-token
      // list during decoding, which can cause repetitive hallucinated text on
      // silent/noisy regions. condition_on_previous_text=false reduces this by
      // stopping the model from anchoring runaway repeats to prior chunks.
      const output = await asr(audio, {
        return_timestamps: 'word',
        chunk_length_s: 30,
        stride_length_s: 5,
        condition_on_previous_text: false,
      });

      // Normalize output into { word, start, end, logprob } tuples.
      const words = (output.chunks || []).map((c) => {
        const text = c.text.trim();
        const [start, end] = c.timestamp || [0, 0];
        const duration = Math.max(0.01, (end ?? start + 0.2) - start);
        const expectedDuration = Math.max(0.12, text.replace(/[^a-zA-Z]/g, '').length * 0.075);
        const durationRatio = Math.min(duration, expectedDuration) / Math.max(duration, expectedDuration);
        // Map duration-consistency ratio to a pseudo log-prob in [-2.5, 0]
        const logprob = (durationRatio - 1) * 2.5;
        return { word: text, start, end: end ?? start + expectedDuration, logprob };
      });

      self.postMessage({ type: 'done', text: output.text, words });
    } catch (err) {
      self.postMessage({ type: 'error', message: err?.message || String(err) });
    }
  }
};