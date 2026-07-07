---
title: "Bolbachchan.ai — System Architecture"
author: "Livo AI SWE Assessment"
date: "July 2026"
geometry: margin=2.2cm
fontsize: 10.5pt
---

## 1. Overview

Bolbachchan.ai is a single-page Next.js app: a user records or uploads 30–45s
of English speech, and gets a 0–100 pronunciation score with word-level
highlights explaining what was unclear. The entire AI pipeline — audio
decode, transcription, scoring — runs **client-side, in the browser**. There
is no backend service and no third-party API call in the hot path.

## 2. Components

```
 Browser tab
 ┌─────────────────────────────────────────────────────────────┐
 │  UI (React)                                                  │
 │   UploadPanel  ── mic (MediaRecorder) or file upload          │
 │        │                                                      │
 │        ▼                                                      │
 │  lib/audio.ts  ── decode + downmix + resample to 16kHz mono   │
 │        │            (Web Audio API, in-memory only)           │
 │        ▼                                                      │
 │  Web Worker (whisper.worker.js)                               │
 │   transformers.js → Whisper tiny.en (WebGPU/WASM, browser-cached)│
 │        │  word-level transcript + timestamps                  │
 │        ▼                                                      │
 │  lib/scoring.ts  ── confidence + OOV + pacing heuristics       │
 │        │                                                      │
 │        ▼                                                      │
 │  ResultsView  ── score dial + highlighted transcript           │
 └─────────────────────────────────────────────────────────────┘
        (nothing crosses this boundary — no network calls)
```

Static assets (HTML/JS/CSS, ~1MB) and the Whisper model (~40MB, fetched once
from a CDN and cached by the browser) are the only network traffic. Vercel
hosts static files only; there is no serverless function on the audio path.

## 3. Models and APIs — and why

**Whisper tiny.en via `@huggingface/transformers` (transformers.js), running
in a Web Worker on WebGPU where available, falling back to WASM automatically.**
(This is the actively maintained package — the earlier `@xenova/transformers`
name is deprecated and now merged into Hugging Face's package.)

Alternatives considered:

- **Azure Speech Pronunciation Assessment** — purpose-built for this exact
  task (native phoneme-level GOP scoring). Rejected only because the
  assessment scoped this as a no-API-key build; this is what a production
  version should use (see §6).
- **OpenAI Whisper API** — accurate, simple, but requires a paid key, sends
  raw audio to a third-party server, and adds per-request latency/cost.
- **Server-side Whisper on Vercel functions** — Vercel's serverless
  functions have tight execution-time and package-size limits (10–60s,
  ≤250MB) that make hosting even a small Whisper checkpoint fragile in
  production, especially for 45s audio on CPU. Not worth the complexity for
  a demo-scale product.
- **Client-side Whisper (chosen)** — no server cost, no key, and — as a side
  effect — the strongest possible privacy posture: raw audio simply never
  exists outside the user's device. Trade-off: tiny.en is less accurate than
  Whisper base/small/large, and inference is slower on low-power/mobile
  devices (see §6).

### 3.1 Full tech stack

| Layer | Technology | Purpose |
|---|---|---|
| Framework | Next.js 16 (App Router) | Routing, bundling, static build for deployment |
| UI | React 19 + TypeScript | Component model, type safety |
| Styling | Tailwind CSS | Fast, small-footprint styling |
| STT model | Whisper tiny.en (ONNX) | Speech-to-text with word timestamps |
| Inference runtime | `@huggingface/transformers` (transformers.js) | Runs Whisper in-browser via ONNX Runtime |
| Compute | WebGPU (auto fallback to WASM) | On-device acceleration, works on any modern browser |
| Concurrency | Web Worker | Keeps the ~40MB model + inference off the main UI thread |
| Audio | MediaRecorder API + Web Audio API | Mic capture, file decode, resample to 16kHz mono |
| Hosting | Vercel (Hobby) | Public URL, global static CDN |
| Model delivery | jsDelivr + Hugging Face Hub | Serves runtime + model weights, browser-cached after first load |

Every layer above is free — open-source software or a free hosting/CDN tier.
No paid APIs or keys are used anywhere in this build.

## 4. Scoring method

This is a **heuristic** scorer, not phoneme-level acoustic modeling. It
combines three signals per word:

1. **Recognition confidence** — derived from how well the decoded word's
   timing matches its expected duration given its character length (a proxy
   for decoder certainty, since transformers.js's JS pipeline doesn't expose
   raw per-token logprobs the way the Python library does). Words with poor
   timing/expected-duration consistency are flagged `low_confidence`.
2. **Out-of-vocabulary check** — each transcribed word is checked against a
   ~500-word high-frequency English list (with suffix stripping for
   plurals/tense). Words the model transcribed that aren't real, common
   English words often indicate the model was "guessing" through an unclear
   or mispronounced sound, and are flagged `out_of_vocabulary`.
3. **Pacing** — long pauses before a word (>0.9s) suggest hesitation or a
   restart, flagged `unclear_pacing`. Overall speaking rate outside
   ~90–190 wpm applies a small penalty to the aggregate score.

The overall score is `0.7 × avg(confidence) + 0.3 × (1 − flag rate)`, minus
a small pacing penalty, clamped to 0–100.

**Why heuristic, not true phoneme alignment:** genuine pronunciation
assessment (e.g. GOP scoring) needs a phoneme-level acoustic model
(wav2vec2-phoneme, forced alignment) plus a reference pronunciation
dictionary to compare expected vs. produced phonemes. That's a real backend
service, not something to build serverlessly with no models hosted. This
version is honest about being a fast, useful proxy — good enough to point a
learner at real trouble spots, not good enough to certify fluency.

## 5. DPDP compliance (Digital Personal Data Act, 2023)

Voice recordings are personal data under DPDP. The design goal was to
minimize the compliance surface by minimizing what the app actually does
with that data:

- **Collection**: none, functionally. Audio is captured by the browser and
  decoded to a Float32Array in the same tab's memory. It is never
  transmitted to any server (ours or a third party's).
- **Storage & retention**: none. Nothing is written to disk, a database, or
  browser storage (no localStorage/IndexedDB of audio or transcript). On
  page refresh or tab close, all data is gone — a retention period of
  effectively zero.
- **Consent**: the record button itself is the consent action (the user
  initiates capture), and the UI states plainly that processing happens
  on-device and nothing is uploaded. No separate consent flow is needed
  because no personal data is collected by us as a data fiduciary — the
  processing never leaves the data principal's own device.
- **Data residency**: not applicable to audio, since it never leaves the
  device. The static app bundle and Whisper model weights (not personal
  data) are served from Vercel's/the model CDN's edge network.
- **Deletion**: nothing to delete — there is no copy of the audio or
  transcript anywhere but the user's own browser session, and it's cleared
  automatically.
- **What would change this**: if a future version adds accounts, progress
  history, or server-side scoring (see §6), that data becomes something we
  hold as a fiduciary, and would need: explicit consent capture with
  purpose limitation, encryption at rest, a defined retention window with
  auto-deletion, a user-facing delete/export flow, and — if using a non-Indian
  cloud region for storage or a foreign model API — an explicit data-transfer
  review against DPDP's cross-border rules.

## 6. Trade-offs and what's next

**Trade-offs made for this build:**
- Chose "no server, no keys" over accuracy — tiny.en and a duration-based
  confidence proxy are weaker signals than a hosted large model or a real
  acoustic confidence score, but this keeps the whole thing free, keyless,
  and maximally privacy-preserving.
- OOV checking against a small wordlist will misflag real but uncommon
  words (names, jargon) — acceptable for a demo, not for production.
- No persistence at all — great for privacy, but means no progress-over-time
  view, which is a real feature gap for a learning product.
- Module Web Workers with ESM imports work in all current major browsers,
  but very old browsers or embedded webviews may not support them.

**With another week, in priority order:** (1) consent-gated reference-script
mode with real forced alignment (wav2vec2-phoneme + G2P) for genuine
phoneme-level GOP scoring — biggest accuracy win; (2) opt-in server-assisted
mode (India-region storage, e.g. AWS ap-south-1) with a larger Whisper model
for slow devices, strict retention window, and a visible delete-my-data
control; (3) progress tracking across sessions once that DPDP-compliant
storage layer exists; (4) real token-level logprobs via `faster-whisper`
on a small server instead of the timing-proxy heuristic; (5) accent-aware
scoring so valid regional pronunciations aren't penalized as errors.
