'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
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
  
  const [modelReady, setModelReady] = useState(false);
  const [isPreloading, setIsPreloading] = useState(false);
  const [showPreloadingIndicator, setShowPreloadingIndicator] = useState(false);
  
  const workerRef = useRef<Worker | null>(null);
  const pendingAudioRef = useRef<Float32Array | null>(null);

  useEffect(() => {
    // Spin up Web Worker immediately on mount to pre-download & cache the Whisper engine
    const worker = new Worker('/worker/whisper.worker.js', { type: 'module' });
    workerRef.current = worker;
    setIsPreloading(true);

    // Delay showing the loader by 400ms to avoid layout shift/flickering for cached loads
    const loaderDelay = setTimeout(() => {
      setShowPreloadingIndicator(true);
    }, 400);

    worker.onmessage = (e: MessageEvent) => {
      const msg = e.data;
      if (msg.type === 'progress') {
        // Correct the percentage calculation (it is already returned in 0-100 format)
        // Ensure progress is monotonic (never jumps backwards) for professional UX
        const newProgress = Math.round(msg.progress || 0);
        setProgress((prev) => Math.max(prev, newProgress));
      } else if (msg.type === 'ready') {
        clearTimeout(loaderDelay);
        setModelReady(true);
        setIsPreloading(false);
        setProgress(100);
        
        // If audio was queued up during pre-loading, start transcribing immediately
        if (pendingAudioRef.current) {
          setStage('transcribing');
          setStatusMsg('Analyzing pronunciation…');
          worker.postMessage({ type: 'transcribe', audio: pendingAudioRef.current });
          pendingAudioRef.current = null;
        }
      } else if (msg.type === 'status') {
        setStage('transcribing');
        setStatusMsg(msg.message);
      } else if (msg.type === 'done') {
        const scored = scorePronunciation(msg.words);
        setResult(scored);
        setStage('done');
      } else if (msg.type === 'error') {
        setError(`Speech engine error: ${msg.message}`);
        setStage('error');
      }
    };

    worker.postMessage({ type: 'load' });

    return () => {
      worker.terminate();
      clearTimeout(loaderDelay);
    };
  }, []);

  const reset = () => {
    setStage('idle');
    setError(null);
    setResult(null);
    // Keep modelReady and progress as is since model stays loaded in worker memory!
  };

  const handleFile = useCallback(async (file: Blob) => {
    setError(null);
    setStage('decoding');
    try {
      const { samples, durationS } = await decodeAudioFile(file);

      // Validate duration bounds with descriptively specific error outputs
      if (durationS < MIN_DURATION_S) {
        setError(
          `The audio is too short (${durationS.toFixed(1)}s). Please record or upload a sample of at least 2 seconds so the local AI has enough speech to analyze.`
        );
        setStage('idle');
        return;
      }
      if (durationS > MAX_DURATION_S + 5) {
        setError(
          `The audio is too long (${durationS.toFixed(1)}s). Please keep your recording or upload under ${MAX_DURATION_S} seconds.`
        );
        setStage('idle');
        return;
      }

      if (modelReady) {
        setStage('transcribing');
        setStatusMsg('Analyzing pronunciation…');
        workerRef.current?.postMessage({ type: 'transcribe', audio: samples });
      } else {
        setStage('loading_model');
        setStatusMsg('Loading speech model (first time only, ~40MB)…');
        pendingAudioRef.current = samples;
      }
    } catch (err: any) {
      setError(err?.message || 'Could not process this audio file.');
      setStage('error');
    }
  }, [modelReady]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-between px-6 py-12 md:py-20">
      <div className="flex w-full flex-col items-center">
        {/* Header Section */}
        <div className="mb-12 max-w-2xl text-center">
          <h1 className="font-display text-5xl font-bold sm:text-6xl tracking-tight text-stone-950">
            BolBachchan<span className="text-emerald-800">.ai</span>
          </h1>
          <p className="mt-4 text-base sm:text-lg text-emerald-950/75 max-w-lg mx-auto font-medium leading-relaxed">
            Upload or record a speech sample. Get instant pronunciation scores and
            word-level feedback — completely privately, on your device.
          </p>

          {/* Background Loading / Ready Status Indicator */}
          {isPreloading && showPreloadingIndicator && progress < 100 && (
            <div className="mt-5 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-stone-950/10 border border-stone-950/5 text-xs font-semibold text-emerald-950 animate-pulse">
              <span className="h-2 w-2 rounded-full bg-amber-600" />
              Pre-downloading Local Speech Engine: {progress}%
            </div>
          )}
          {modelReady && (
            <div className="mt-5 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-stone-950/10 border border-stone-950/5 text-xs font-semibold text-emerald-950">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              Local Speech Engine Ready
            </div>
          )}
        </div>

        {/* Content Section */}
        <div className="w-full flex justify-center">
          {(stage === 'idle' || stage === 'error') && (
            <UploadPanel onFileReady={handleFile} error={error} />
          )}

          {(stage === 'decoding' || stage === 'loading_model' || stage === 'transcribing') && (
            <div className="flex w-full max-w-xl flex-col items-center gap-6 rounded-2xl glass-panel p-10 text-center border border-white/10 shadow-2xl">
              <div className="relative flex items-center justify-center">
                {/* Pulsing ring */}
                <div className="absolute h-16 w-16 animate-ping rounded-full bg-emerald-500/20 opacity-75" />
                <div className="relative h-12 w-12 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
              </div>
              <div className="space-y-2">
                <h3 className="font-semibold text-lg tracking-wide text-emerald-400">
                  {stage === 'decoding' && 'Decoding Audio File'}
                  {stage === 'loading_model' && 'Initializing Local AI Model'}
                  {stage === 'transcribing' && 'Analyzing Pronunciation'}
                </h3>
                <p className="text-sm text-stone-400 max-w-sm mx-auto leading-relaxed">
                  {stage === 'decoding' && 'Converting audio channels & sample rate…'}
                  {stage === 'loading_model' && (statusMsg || 'Loading model (~40MB, cached in browser for fast future loads)…')}
                  {stage === 'transcribing' && (statusMsg || 'Evaluating phonemes and speech cadence…')}
                </p>
              </div>
              {stage === 'loading_model' && progress > 0 && (
                <div className="w-full max-w-xs space-y-1.5 mt-2">
                  <div className="flex justify-between text-[11px] text-stone-400 font-mono">
                    <span>Downloading speech engine</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-stone-900 border border-stone-850">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-emerald-300 transition-all duration-300 shadow-[0_0_12px_#10b981]"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {stage === 'done' && result && <ResultsView result={result} onReset={reset} />}
        </div>
      </div>

      {/* Footer Section */}
      <footer className="mt-16 max-w-2xl text-center text-sm text-emerald-950/80 font-semibold bg-emerald-950/5 px-6 py-4 rounded-2xl border border-emerald-950/10 backdrop-blur-sm leading-relaxed">
        No audio or transcript ever leaves your browser — inference runs locally via
        an in-browser speech model. See the{' '}
        <Link href="/architecture" className="underline hover:text-emerald-900 transition-colors">
          architecture doc
        </Link>{' '}
        for details.
      </footer>
    </main>
  );
}
