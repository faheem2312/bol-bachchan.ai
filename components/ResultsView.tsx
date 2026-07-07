'use client';

import { useState } from 'react';
import type { PronunciationResult, WordScore } from '@/lib/scoring';

const flagStyles: Record<string, { bg: string; label: string; dot: string }> = {
  none: { bg: 'bg-transparent', label: 'Clear', dot: 'bg-accent' },
  low_confidence: { bg: 'bg-warn/15 border border-warn/40', label: 'Unclear', dot: 'bg-warn' },
  out_of_vocabulary: { bg: 'bg-bad/15 border border-bad/40', label: 'Mispronounced?', dot: 'bg-bad' },
  unclear_pacing: { bg: 'bg-warn/10 border border-warn/30', label: 'Hesitation', dot: 'bg-warn' },
};

function ScoreDial({ score }: { score: number }) {
  const color = score >= 80 ? '#2f6f4f' : score >= 60 ? '#b8862c' : '#a8422f';
  const circumference = 2 * Math.PI * 54;
  const offset = circumference * (1 - score / 100);
  return (
    <div className="relative h-40 w-40 shrink-0">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r="54" fill="none" stroke="#e4e1d8" strokeWidth="10" />
        <circle
          cx="60"
          cy="60"
          r="54"
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.8s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-4xl font-semibold" style={{ color }}>
          {score}
        </span>
        <span className="text-xs uppercase tracking-wide text-ink/50">out of 100</span>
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
    <div className="w-full max-w-3xl">
      <div className="flex flex-col items-start gap-8 rounded-2xl border border-line bg-white/60 p-8 sm:flex-row sm:items-center">
        <ScoreDial score={result.overallScore} />
        <div className="flex-1">
          <h2 className="font-display text-2xl font-semibold">
            {result.overallScore >= 80
              ? 'Strong, clear speech'
              : result.overallScore >= 60
              ? 'Good, with a few rough spots'
              : 'Several unclear segments'}
          </h2>
          <p className="mt-1 text-sm text-ink/60">
            {result.summary.wordCount} words · {result.summary.flaggedCount} flagged ·{' '}
            {result.summary.speakingRateWpm} wpm · avg confidence {Math.round(result.summary.avgConfidence * 100)}%
          </p>
          <button
            onClick={onReset}
            className="mt-4 rounded-full border border-ink/20 px-4 py-1.5 text-sm font-medium hover:bg-ink hover:text-paper transition-colors"
          >
            Try another recording
          </button>
        </div>
      </div>

      <div className="mt-8">
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink/50">
          Transcript &amp; highlights
        </h3>
        <div className="rounded-2xl border border-line bg-white/60 p-6 font-mono text-lg leading-loose">
          {result.words.map((w, i) => {
            const style = flagStyles[w.flag];
            return (
              <span key={i} className="relative inline-block">
                <button
                  onClick={() => setActive(active === w ? null : w)}
                  className={`word-chip mx-0.5 rounded px-1 py-0.5 ${style.bg} ${
                    w.flag !== 'none' ? 'cursor-pointer' : 'cursor-default'
                  }`}
                >
                  {w.word}
                </button>
              </span>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap gap-4 text-xs text-ink/60">
          {Object.entries(flagStyles)
            .filter(([k]) => k !== 'none')
            .map(([k, v]) => (
              <div key={k} className="flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${v.dot}`} />
                {v.label}
              </div>
            ))}
        </div>
      </div>

      {active && (
        <div className="mt-6 rounded-xl border border-line bg-ink text-paper p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-lg">{active.word}</span>
            <span className="text-xs uppercase tracking-wide text-paper/60">
              {flagStyles[active.flag].label} · {Math.round(active.confidence * 100)}% confidence
            </span>
          </div>
          <p className="mt-2 text-sm text-paper/80">{active.reason}</p>
        </div>
      )}

      {flaggedWords.length === 0 && (
        <p className="mt-6 text-sm text-ink/60">
          No specific words were flagged — nice and clear throughout.
        </p>
      )}
    </div>
  );
}
