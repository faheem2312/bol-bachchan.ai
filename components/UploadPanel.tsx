'use client';

import { useRef, useState, useEffect } from 'react';
import { MAX_DURATION_S } from '@/lib/audio';

const MicIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-8 h-8 text-emerald-400 group-hover:text-emerald-300 transition-colors">
    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
    <path d="M19 10a1 1 0 1 0-2 0 5 5 0 0 1-10 0 1 1 0 0 0-2 0 7 7 0 0 0 6 6.92V21a1 1 0 1 0 2 0v-4.08A7 7 0 0 0 19 10Z" />
  </svg>
);

const StopIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-8 h-8 text-red-500 animate-pulse">
    <path fillRule="evenodd" d="M4.5 7.5a3 3 0 0 1 3-3h9a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3v-9Z" clipRule="evenodd" />
  </svg>
);

export default function UploadPanel({
  onFileReady,
  error,
}: {
  onFileReady: (file: Blob, durationHint?: number) => void;
  error: string | null;
}) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.stop();
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const startRecording = async () => {
    setMicError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => chunksRef.current.push(e.data);
      recorder.onstop = () => {
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        onFileReady(blob);
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = setInterval(() => {
        setRecordSeconds((s) => {
          if (s >= MAX_DURATION_S - 1) {
            stopRecording();
            return MAX_DURATION_S;
          }
          return s + 1;
        });
      }, 1000);
    } catch (err: any) {
      if (err?.name === 'NotFoundError') {
        setMicError('No microphone was found on this device. Use "Upload an audio file" instead.');
      } else if (err?.name === 'NotAllowedError') {
        setMicError('Microphone access was blocked. Allow it in your browser settings, or upload a file instead.');
      } else {
        setMicError('Could not access the microphone. Try uploading a file instead.');
      }
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
    if (timerRef.current) clearInterval(timerRef.current);
  };

  return (
    <div className="w-full max-w-xl rounded-3xl glass-panel p-10 text-center border border-white/10 shadow-2xl text-white">
      <div className="flex flex-col items-center gap-6">
        {/* Record Button Container */}
        <div className="relative flex items-center justify-center">
          <button
            onClick={isRecording ? stopRecording : startRecording}
            className={`group flex h-24 w-24 items-center justify-center rounded-full border-2 transition-all duration-300 ${
              isRecording
                ? 'border-red-500/50 bg-red-950/20 animate-pulse-record'
                : 'border-emerald-500/40 bg-emerald-950/10 hover:border-emerald-400 hover:bg-emerald-500/10 shadow-[0_0_15px_rgba(16,185,129,0.1)] hover:shadow-[0_0_25px_rgba(16,185,129,0.25)]'
            }`}
            aria-label={isRecording ? 'Stop recording' : 'Start recording'}
          >
            {isRecording ? <StopIcon /> : <MicIcon />}
          </button>
        </div>

        {/* Status Text & Visualizer */}
        <div className="space-y-3">
          {isRecording ? (
            <div className="space-y-4">
              <div className="flex items-center justify-center gap-1 h-8">
                <div className="sound-bar bg-red-500" style={{ height: '14px', animation: 'sound-wave 1.2s infinite ease-in-out', animationDelay: '0.1s' }} />
                <div className="sound-bar bg-red-500" style={{ height: '24px', animation: 'sound-wave 0.9s infinite ease-in-out', animationDelay: '0.4s' }} />
                <div className="sound-bar bg-red-500" style={{ height: '32px', animation: 'sound-wave 1.4s infinite ease-in-out', animationDelay: '0.2s' }} />
                <div className="sound-bar bg-red-500" style={{ height: '18px', animation: 'sound-wave 1.1s infinite ease-in-out', animationDelay: '0.6s' }} />
                <div className="sound-bar bg-red-500" style={{ height: '28px', animation: 'sound-wave 0.8s infinite ease-in-out', animationDelay: '0.3s' }} />
                <div className="sound-bar bg-red-500" style={{ height: '36px', animation: 'sound-wave 1.3s infinite ease-in-out', animationDelay: '0.5s' }} />
                <div className="sound-bar bg-red-500" style={{ height: '20px', animation: 'sound-wave 1.0s infinite ease-in-out', animationDelay: '0.7s' }} />
                <div className="sound-bar bg-red-500" style={{ height: '14px', animation: 'sound-wave 1.2s infinite ease-in-out', animationDelay: '0.2s' }} />
              </div>
              <p className="text-sm font-semibold tracking-wide text-red-400">
                Recording Speech… <span className="font-mono text-base ml-1">{recordSeconds}s</span>
              </p>
              <p className="text-xs text-stone-400">
                Record up to {MAX_DURATION_S}s. Tap the button to stop and analyze.
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="text-sm font-semibold tracking-wide text-stone-200">
                Record English Speech
              </p>
              <p className="text-xs text-stone-400">
                Record any sample up to {MAX_DURATION_S} seconds.
              </p>
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="flex w-full items-center gap-3 text-stone-600 my-2">
          <div className="h-px flex-1 bg-white/5" />
          <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">or</span>
          <div className="h-px flex-1 bg-white/5" />
        </div>

        {/* Upload Button */}
        <button
          onClick={() => fileInputRef.current?.click()}
          className="group relative flex items-center justify-center gap-2 rounded-full border border-white/10 px-6 py-2.5 text-sm font-semibold text-stone-300 hover:text-emerald-400 hover:border-emerald-500/50 hover:bg-emerald-500/5 transition-all duration-300 shadow-sm"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 text-stone-400 group-hover:text-emerald-400 transition-colors">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
          </svg>
          Upload Audio File
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onFileReady(f);
            e.target.value = '';
          }}
        />
      </div>

      {/* Errors */}
      {(error || micError) && (
        <div className="mt-6 rounded-xl bg-red-950/20 border border-red-500/30 px-4 py-3 text-sm text-red-400 flex gap-2 items-start text-left">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 shrink-0 mt-0.5 text-red-400">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z" />
          </svg>
          <span className="leading-snug">{error || micError}</span>
        </div>
      )}

      {/* Local Processing Privacy Notice */}
      <div className="mt-8 pt-6 border-t border-white/5 flex items-center justify-center gap-2 text-[10px] text-stone-500 font-medium">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5 text-stone-500">
          <path fillRule="evenodd" d="M10 1a4.5 4.5 0 0 0-4.5 4.5V9H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-.5V5.5A4.5 4.5 0 0 0 10 1Zm3 8V5.5a3 3 0 1 0-6 0V9h6Z" clipRule="evenodd" />
        </svg>
        Private local transcription. No data ever leaves your device.
      </div>
    </div>
  );
}