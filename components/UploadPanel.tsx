'use client';

import { useRef, useState } from 'react';
import { MIN_DURATION_S, MAX_DURATION_S } from '@/lib/audio';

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
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const startRecording = async () => {
    setMicError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => chunksRef.current.push(e.data);
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        onFileReady(blob);
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = setInterval(() => setRecordSeconds((s) => s + 1), 1000);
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
    <div className="w-full max-w-xl rounded-2xl border border-line bg-white/60 p-8 text-center">
      <div className="flex flex-col items-center gap-4">
        <button
          onClick={isRecording ? stopRecording : startRecording}
          className={`flex h-24 w-24 items-center justify-center rounded-full border-2 transition-colors ${
            isRecording ? 'border-bad bg-bad/10 animate-pulse' : 'border-accent hover:bg-accent/10'
          }`}
          aria-label={isRecording ? 'Stop recording' : 'Start recording'}
        >
          <span className={`h-8 w-8 rounded-full ${isRecording ? 'bg-bad' : 'bg-accent'}`} />
        </button>
        <p className="text-sm text-ink/60">
          {isRecording
            ? `Recording… ${recordSeconds}s (aim for 30–45s, then tap to stop)`
            : `Tap to record ${MIN_DURATION_S}–${MAX_DURATION_S}s of English speech`}
        </p>

        <div className="my-2 flex w-full items-center gap-3 text-ink/40">
          <div className="h-px flex-1 bg-line" />
          <span className="text-xs uppercase tracking-wide">or</span>
          <div className="h-px flex-1 bg-line" />
        </div>

        <button
          onClick={() => fileInputRef.current?.click()}
          className="rounded-full border border-ink/20 px-5 py-2 text-sm font-medium hover:bg-ink hover:text-paper transition-colors"
        >
          Upload an audio file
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

      {(error || micError) && (
        <p className="mt-4 rounded-lg bg-bad/10 border border-bad/30 px-4 py-2 text-sm text-bad">
          {error || micError}
        </p>
      )}

      <p className="mt-6 text-xs text-ink/40">
        Recording is processed entirely in your browser. No audio is uploaded to any server.
      </p>
    </div>
  );
}