'use client';

import { useState } from 'react';
import type { PronunciationResult, WordScore } from '@/lib/scoring';

const flagStyles: Record<
  string,
  { bg: string; text: string; border: string; label: string; dot: string; glow: string }
> = {
  none: {
    bg: 'bg-transparent',
    text: 'text-stone-300 hover:text-white hover:bg-white/5',
    border: 'border-transparent',
    label: 'Clear',
    dot: 'bg-emerald-500',
    glow: '',
  },
  low_confidence: {
    bg: 'bg-amber-500/10',
    text: 'text-amber-300',
    border: 'border-amber-500/30',
    label: 'Unclear',
    dot: 'bg-amber-400',
    glow: 'shadow-[0_0_10px_rgba(245,158,11,0.25)]',
  },
  out_of_vocabulary: {
    bg: 'bg-rose-500/10',
    text: 'text-rose-300',
    border: 'border-rose-500/30',
    label: 'Mispronounced',
    dot: 'bg-rose-400',
    glow: 'shadow-[0_0_10px_rgba(244,63,94,0.25)]',
  },
  unclear_pacing: {
    bg: 'bg-indigo-500/10',
    text: 'text-indigo-300',
    border: 'border-indigo-500/30',
    label: 'Hesitation',
    dot: 'bg-indigo-400',
    glow: 'shadow-[0_0_10px_rgba(99,102,241,0.25)]',
  },
};

function ScoreDial({ score }: { score: number }) {
  const color = score >= 80 ? '#10b981' : score >= 60 ? '#f59e0b' : '#ef4444';
  const circumference = 2 * Math.PI * 54;
  const offset = circumference * (1 - score / 100);
  return (
    <div className="relative h-40 w-40 shrink-0">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        {/* Track */}
        <circle cx="60" cy="60" r="54" fill="none" stroke="#1f2923" strokeWidth="8" />
        {/* Glowing Indicator */}
        <circle
          cx="60"
          cy="60"
          r="54"
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-1000 ease-out"
          style={{
            filter: `drop-shadow(0 0 6px ${color}80)`,
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-5xl font-bold tracking-tight" style={{ color }}>
          {score}
        </span>
        <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 mt-1">
          Score
        </span>
      </div>
    </div>
  );
}

export default function ResultsView({
  result,
  onReset,
}: {
  result: PronunciationResult;
  onReset: () => void;
}) {
  const [active, setActive] = useState<WordScore | null>(null);
  const flaggedWords = result.words.filter((w) => w.flag !== 'none');

  return (
    <div className="w-full max-w-3xl space-y-8 text-white">
      {/* Overview Block */}
      <div className="flex flex-col items-center gap-8 rounded-3xl glass-panel p-8 border border-white/10 shadow-2xl sm:flex-row sm:items-center text-center sm:text-left">
        <ScoreDial score={result.overallScore} />
        
        <div className="flex-1 space-y-4">
          <div>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 mb-1.5">
              <h2 className="font-display text-2xl font-bold tracking-wide">
                {result.overallScore >= 80
                  ? 'Strong, clear speech'
                  : result.overallScore >= 60
                  ? 'Good, with minor slip-ups'
                  : 'Needs practice & focus'}
              </h2>
              <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                result.summary.durationS < 15
                  ? 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
                  : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-[0_0_10px_rgba(16,185,129,0.1)]'
              }`}>
                {result.summary.durationS < 15 ? '⚡ Quick Sample' : '📋 Full Assessment'}
              </span>
            </div>
            <p className="text-sm text-stone-400">
              Your voice metrics overview based on in-browser Whisper transcription.
            </p>
          </div>

          {/* Metrics Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="bg-white/5 border border-white/5 rounded-2xl p-3 text-center">
              <div className="text-xs text-stone-400">Total Words</div>
              <div className="text-lg font-mono font-bold text-emerald-400 mt-0.5">
                {result.summary.wordCount}
              </div>
            </div>
            <div className="bg-white/5 border border-white/5 rounded-2xl p-3 text-center">
              <div className="text-xs text-stone-400">Flagged</div>
              <div className={`text-lg font-mono font-bold mt-0.5 ${result.summary.flaggedCount > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                {result.summary.flaggedCount}
              </div>
            </div>
            <div className="bg-white/5 border border-white/5 rounded-2xl p-3 text-center">
              <div className="text-xs text-stone-400">Pace (WPM)</div>
              <div className="text-lg font-mono font-bold text-emerald-400 mt-0.5">
                {result.summary.speakingRateWpm}
              </div>
            </div>
            <div className="bg-white/5 border border-white/5 rounded-2xl p-3 text-center">
              <div className="text-xs text-stone-400">Confidence</div>
              <div className="text-lg font-mono font-bold text-emerald-400 mt-0.5">
                {Math.round(result.summary.avgConfidence * 100)}%
              </div>
            </div>
            <div className="bg-white/5 border border-white/5 rounded-2xl p-3 text-center col-span-2 sm:col-span-1">
              <div className="text-xs text-stone-400">Duration</div>
              <div className="text-lg font-mono font-bold text-emerald-400 mt-0.5">
                {result.summary.durationS}s
              </div>
            </div>
          </div>

          <div className="pt-2">
            <button
              onClick={onReset}
              className="inline-flex items-center gap-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-stone-950 px-5 py-2 text-sm font-bold tracking-wide transition-all shadow-[0_0_15px_rgba(16,185,129,0.2)] hover:shadow-[0_0_25px_rgba(16,185,129,0.4)]"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" />
              </svg>
              Record Another Sample
            </button>
          </div>
        </div>
      </div>

      {/* Transcript Block */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-950">
            Interactive Transcript &amp; Highlights
          </h3>
          <span className="text-[10px] text-emerald-900 font-semibold bg-emerald-950/10 px-2 py-0.5 rounded-full">
            Tap highlighted words for details
          </span>
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#070b09]/80 p-8 font-mono text-base md:text-lg leading-loose shadow-inner relative overflow-hidden">
          {/* Subtle accent bar */}
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-emerald-500/20 via-emerald-500/5 to-transparent" />
          
          <div className="flex flex-wrap gap-x-1 gap-y-3">
            {result.words.map((w, i) => {
              const style = flagStyles[w.flag];
              const isWordFlagged = w.flag !== 'none';
              const isActive = active === w;
              
              return (
                <span key={i} className="relative inline-block">
                  <button
                    onClick={() => setActive(isActive ? null : w)}
                    className={`word-chip rounded px-1.5 py-0.5 border text-base md:text-lg font-medium transition-all ${style.bg} ${style.text} ${style.border} ${style.glow} ${
                      isWordFlagged ? 'cursor-pointer' : 'cursor-default border-transparent'
                    } ${isActive ? 'ring-2 ring-emerald-400 border-emerald-400 bg-emerald-500/20' : ''}`}
                  >
                    {w.word}
                  </button>
                </span>
              );
            })}
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap gap-4 pt-1.5 text-xs text-emerald-950 font-semibold justify-center sm:justify-start">
          <span className="text-emerald-900/60 uppercase text-[10px] tracking-wider mt-0.5">Legend:</span>
          {Object.entries(flagStyles)
            .filter(([k]) => k !== 'none')
            .map(([k, v]) => (
              <div key={k} className="flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-full border border-white/10 ${v.dot} ${v.glow}`} />
                {v.label}
              </div>
            ))}
        </div>
      </div>

      {/* Selected word drawer */}
      {active && (
        <div className={`mt-6 rounded-2xl border bg-stone-950 p-6 shadow-2xl relative overflow-hidden transition-all duration-300 ${
          active.flag === 'out_of_vocabulary'
            ? 'border-rose-500/30'
            : active.flag === 'low_confidence'
            ? 'border-amber-500/30'
            : active.flag === 'unclear_pacing'
            ? 'border-indigo-500/30'
            : 'border-emerald-500/30'
        }`}>
          {/* Subtle colored accent glow in drawer */}
          <div className={`absolute top-0 right-0 w-32 h-32 rounded-full blur-[60px] pointer-events-none opacity-20 ${
            active.flag === 'out_of_vocabulary'
              ? 'bg-rose-500'
              : active.flag === 'low_confidence'
              ? 'bg-amber-500'
              : active.flag === 'unclear_pacing'
              ? 'bg-indigo-500'
              : 'bg-emerald-500'
          }`} />

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between relative z-10">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-2xl font-bold tracking-tight text-white">
                  "{active.word}"
                </span>
                <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  active.flag === 'out_of_vocabulary'
                    ? 'bg-rose-500/10 text-rose-300 border border-rose-500/20'
                    : active.flag === 'low_confidence'
                    ? 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
                    : active.flag === 'unclear_pacing'
                    ? 'bg-indigo-500/10 text-indigo-300 border border-indigo-500/20'
                    : 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                }`}>
                  {flagStyles[active.flag].label}
                </span>
              </div>
              <p className="text-sm text-stone-300 leading-relaxed max-w-xl">
                {active.reason}
              </p>
            </div>

            {/* Confidence metric indicator */}
            <div className="sm:text-right shrink-0 space-y-1.5">
              <span className="text-[10px] uppercase font-bold tracking-wider text-stone-500 block">
                Phoneme Match Confidence
              </span>
              <div className="flex items-center gap-2">
                <div className="h-2 w-28 overflow-hidden rounded-full bg-stone-900 border border-stone-800">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      active.confidence >= 0.8
                        ? 'bg-emerald-500'
                        : active.confidence >= 0.5
                        ? 'bg-amber-500'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${active.confidence * 100}%` }}
                  />
                </div>
                <span className="font-mono text-sm font-semibold">
                  {Math.round(active.confidence * 100)}%
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {flaggedWords.length === 0 && (
        <div className="rounded-2xl border border-white/5 bg-emerald-950/15 p-5 text-center text-sm text-emerald-900 font-semibold">
          🎉 No speech flags detected. Excellent and clear pronunciation!
        </div>
      )}
    </div>
  );
}
