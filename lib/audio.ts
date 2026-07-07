// Decode an audio Blob/File into a mono 16kHz Float32Array, the format
// Whisper expects. All done in-browser with the Web Audio API — the raw
// bytes never leave the client.

export const TARGET_SAMPLE_RATE = 16000;
export const MIN_DURATION_S = 30;
export const MAX_DURATION_S = 45;

export interface DecodedAudio {
  samples: Float32Array;
  durationS: number;
}

export async function decodeAudioFile(file: Blob): Promise<DecodedAudio> {
  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  const ctx = new AudioCtx();
  const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));

  const durationS = decoded.duration;

  // Downmix to mono.
  const numChannels = decoded.numberOfChannels;
  const length = decoded.length;
  const mono = new Float32Array(length);
  for (let ch = 0; ch < numChannels; ch++) {
    const data = decoded.getChannelData(ch);
    for (let i = 0; i < length; i++) mono[i] += data[i] / numChannels;
  }

  // Resample to 16kHz using an OfflineAudioContext (simple, good enough
  // quality for ASR — production would use a proper polyphase resampler).
  let samples: Float32Array;
  if (decoded.sampleRate === TARGET_SAMPLE_RATE) {
    samples = mono;
  } else {
    const offline = new OfflineAudioContext(
      1,
      Math.ceil(length * (TARGET_SAMPLE_RATE / decoded.sampleRate)),
      TARGET_SAMPLE_RATE
    );
    const bufferSource = offline.createBuffer(1, length, decoded.sampleRate);
    bufferSource.copyToChannel(mono, 0);
    const src = offline.createBufferSource();
    src.buffer = bufferSource;
    src.connect(offline.destination);
    src.start();
    const rendered = await offline.startRendering();
    samples = rendered.getChannelData(0);
  }

  await ctx.close();
  return { samples, durationS };
}
