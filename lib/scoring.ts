// Pronunciation scoring engine.
//
// This is a heuristic scorer, not a true phoneme-level acoustic model
// (like Azure Pronunciation Assessment's GOP scoring). It combines three
// independent signals derived from the Whisper decode to flag words that
// were likely mispronounced, unclear, or mumbled:
//
//   1. ASR confidence (avg log-prob per word/segment) — low confidence
//      usually means the acoustic signal didn't cleanly match any word
//      in the model's vocabulary, which correlates with unclear articulation.
//   2. Dictionary/OOV check — if Whisper's best guess for a word isn't a
//      real English word, that's often the model "guessing" through a
//      mispronunciation. (Caveat: also triggers on real OOV words like
//      names/jargon — documented as a known limitation.)
//   3. Pacing — very long intra-word pauses or abnormally fast/slow local
//      speech rate around a word, which affects intelligibility even when
//      individual phonemes are fine.
//
// Scores are heuristic, not clinically validated. See architecture.md.

export interface WordTiming {
  word: string;
  start: number;
  end: number;
  logprob: number; // avg decoder log-prob contributing to this word
}

export type FlagType = 'low_confidence' | 'out_of_vocabulary' | 'unclear_pacing' | 'none';

export interface WordScore {
  word: string;
  start: number;
  end: number;
  confidence: number; // 0-1, normalized from logprob
  flag: FlagType;
  reason: string;
}

export interface PronunciationResult {
  overallScore: number; // 0-100
  transcript: string;
  words: WordScore[];
  summary: {
    wordCount: number;
    flaggedCount: number;
    avgConfidence: number;
    speakingRateWpm: number;
    durationS: number;
  };
}

// A compact common-English wordlist check. In production this would be a
// full CMU-dict-backed lookup; for this assessment we ship a ~2000-word
// high-frequency list covering the vast majority of casual spoken English,
// plus basic morphological stripping (plurals, -ed, -ing, contractions).
import { COMMON_WORDS } from './wordlist';

function normalizeWord(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z']/g, '');
}

const COMMON_CONTRACTIONS = new Set([
  "i'm", "i've", "i'll", "i'd",
  "you're", "you've", "you'll", "you'd",
  "he's", "he'll", "he'd",
  "she's", "she'll", "she'd",
  "it's", "it'll",
  "we're", "we've", "we'll", "we'd",
  "they're", "they've", "they'll", "they'd",
  "don't", "doesn't", "didn't",
  "can't", "couldn't", "won't", "wouldn't", "shouldn't",
  "isn't", "aren't", "wasn't", "weren't",
  "haven't", "hasn't", "hadn't",
  "let's", "here's", "there's", "that's",
  "who's", "what's", "where's", "when's", "why's", "how's"
]);

function isLikelyRealWord(raw: string): boolean {
  const w = normalizeWord(raw);
  if (w.length === 0) return true;
  if (COMMON_WORDS.has(w) || COMMON_CONTRACTIONS.has(w)) return true;

  // Strip common suffixes and re-check.
  const stripped = [
    w.replace(/'(s|re|ve|ll|d|t|m)$/, ''),
    w.replace(/(ing|ed|es|s)$/, ''),
    w.replace(/ies$/, 'y'),
  ];
  if (stripped.some((s) => (s.length > 1 || s === 'i') && COMMON_WORDS.has(s))) return true;

  // Very short tokens (a, i, ok) or numbers are treated as fine.
  if (w.length <= 2) return true;
  if (/^\d+$/.test(w)) return true;

  return false;
}

// Convert Whisper's avg log-prob (~ -0.05 great, ~ -1.5+ terrible) to 0-1.
function logprobToConfidence(logprob: number): number {
  const clamped = Math.max(-2.5, Math.min(0, logprob));
  return 1 - Math.abs(clamped) / 2.5;
}

const LOW_CONFIDENCE_THRESHOLD = 0.62;
const PAUSE_GAP_SECONDS = 0.9; // gap before a word that suggests a stumble

export function scorePronunciation(words: WordTiming[]): PronunciationResult {
  if (words.length === 0) {
    return {
      overallScore: 0,
      transcript: '',
      words: [],
      summary: { wordCount: 0, flaggedCount: 0, avgConfidence: 0, speakingRateWpm: 0, durationS: 0 },
    };
  }

  const scored: WordScore[] = words.map((w, i) => {
    const confidence = logprobToConfidence(w.logprob);
    const prevEnd = i > 0 ? words[i - 1].end : words[0].start;
    const gapBefore = w.start - prevEnd;
    const oov = !isLikelyRealWord(w.word);

    let flag: FlagType = 'none';
    let reason = 'Sounded clear and matched an expected word.';

    if (oov && confidence < 0.8) {
      flag = 'out_of_vocabulary';
      reason =
        "The recognizer couldn't confidently match this to a real English word — often a sign of unclear articulation (it could also be a name or technical term).";
    } else if (confidence < LOW_CONFIDENCE_THRESHOLD) {
      flag = 'low_confidence';
      reason = 'Low recognition confidence — this word or segment was likely mumbled or unclear.';
    } else if (gapBefore > PAUSE_GAP_SECONDS) {
      flag = 'unclear_pacing';
      reason = `A ${gapBefore.toFixed(1)}s pause before this word suggests hesitation or a restart.`;
    }

    return {
      word: w.word,
      start: w.start,
      end: w.end,
      confidence,
      flag,
      reason,
    };
  });

  const avgConfidence = scored.reduce((s, w) => s + w.confidence, 0) / scored.length;
  const flaggedCount = scored.filter((w) => w.flag !== 'none').length;
  const flagRate = flaggedCount / scored.length;

  const totalDuration = words[words.length - 1].end - words[0].start;
  const speakingRateWpm = totalDuration > 0 ? (words.length / totalDuration) * 60 : 0;

  // Pace penalty: ideal conversational English is ~110-160 wpm.
  let pacePenalty = 0;
  if (speakingRateWpm > 0) {
    if (speakingRateWpm < 90) pacePenalty = Math.min(10, (90 - speakingRateWpm) / 4);
    else if (speakingRateWpm > 190) pacePenalty = Math.min(10, (speakingRateWpm - 190) / 6);
  }

  const overallScore = Math.round(
    Math.max(
      0,
      Math.min(100, avgConfidence * 100 * 0.7 + (1 - flagRate) * 100 * 0.3 - pacePenalty)
    )
  );

  return {
    overallScore,
    transcript: words.map((w) => w.word).join(' '),
    words: scored,
    summary: {
      wordCount: words.length,
      flaggedCount,
      avgConfidence: Math.round(avgConfidence * 100) / 100,
      speakingRateWpm: Math.round(speakingRateWpm),
      durationS: Math.round(totalDuration * 10) / 10,
    },
  };
}
