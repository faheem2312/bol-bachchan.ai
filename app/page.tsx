'use client';

import { useCallback, useRef, useState } from 'react';
import UploadPanel from '@/components/UploadPanel';
import ResultsView from '@/components/ResultsView';
import { decodeAudioFile, MIN_DURATION_S, MAX_DURATION_S } from '@/lib/audio';
import { scorePronunciation, type PronunciationResult } from '@/lib/scoring';

type Stage = 'idle' | 'decoding' | 'loading_model' | 'transcribing' | 'done' | 'error';

export default function Home() {
  const [stage, setStage] = useState<Stage>('idle');
  const [progress, setProgress] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PronunciationResult | null>(null);
  const workerRef = useRef<Worker | null>(null);

  const reset = () => {
    setStage('idle');
    setError(null);
    setResult(null);
    setProgress(0);
  };

  const handleFile = useCallback(async (file: Blob) => {
    setError(null);
    setStage('decoding');
    try {
      const { samples, durationS } = await decodeAudioFile(file);

      if (durationS < MIN_DURATION_S - 2 || durationS > MAX_DURATION_S + 2) {
        setError(
          `Recording is ${durationS.toFixed(1)}s. Please upload ${MIN_DURATION_S}-${MAX_DURATION_S} seconds of speech.`
        );
        setStage('idle');
        return;
      }

      setStage('loading_model');
      setStatusMsg('Loading speech model (first time only, ~40MB)…');

      const worker = new Worker('/worker/whisper.worker.js', { type: 'module' });
      workerRef.current = worker;

      worker.onmessage = (e: MessageEvent) => {
        const msg = e.data;
        if (msg.type === 'progress') {
          setProgress(Math.round((msg.progress || 0) * 100));
        } else if (msg.type === 'status') {
          setStage('transcribing');
          setStatusMsg(msg.message);
        } else if (msg.type === 'done') {
          const scored = scorePronunciation(msg.words);
          setResult(scored);
          setStage('done');
          worker.terminate();
        } else if (msg.type === 'error') {
          setError(`Processing failed: ${msg.message}`);
          setStage('error');
          worker.terminate();
        }
      };

      worker.postMessage({ type: 'transcribe', audio: samples });
    } catch (err: any) {
      setError(err?.message || 'Could not process this audio file.');
      setStage('error');
    }
  }, []);

  return (
    <main className="flex min-h-screen flex-col items-center px-6 py-16">
      <div className="mb-12 max-w-2xl text-center">
        <p className="mb-3 font-mono text-xs uppercase tracking-widest text-accent">
          Pronunciation Coach
        </p>
        <h1 className="font-display text-4xl font-semibold sm:text-5xl">
          Bolbachchan.ai
        </h1>
        <p className="mt-4 text-ink/60">
          Upload or record 30–45 seconds of English speech. Get an instant score and
          word-level feedback on what to work on — processed entirely on your device.
        </p>
      </div>

      {(stage === 'idle' || stage === 'error') && (
        <UploadPanel onFileReady={handleFile} error={error} />
      )}

      {(stage === 'decoding' || stage === 'loading_model' || stage === 'transcribing') && (
        <div className="flex w-full max-w-xl flex-col items-center gap-4 rounded-2xl border border-line bg-white/60 p-10 text-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-accent border-t-transparent" />
          <p className="text-sm text-ink/70">
            {stage === 'decoding' && 'Decoding audio…'}
            {stage === 'loading_model' && (statusMsg || 'Loading speech model…')}
            {stage === 'transcribing' && (statusMsg || 'Analyzing pronunciation…')}
          </p>
          {stage === 'loading_model' && progress > 0 && (
            <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-line">
              <div
                className="h-full bg-accent transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
        </div>
      )}

      {stage === 'done' && result && <ResultsView result={result} onReset={reset} />}

      <footer className="mt-16 max-w-xl text-center text-xs text-ink/40">
        No audio or transcript ever leaves your browser — inference runs locally via
        an in-browser speech model. See the architecture doc for details.
      </footer>
    </main>
  );
}
