# Bolbachchan.ai — Pronunciation Coach

A small AI product: upload or record 30–45 seconds of English speech and get
an instant pronunciation score with word-level highlights of unclear or
mispronounced segments.

**Stack:** Next.js 16 (App Router, TypeScript, Tailwind) + Whisper (tiny.en)
running entirely client-side via [`@huggingface/transformers`](https://github.com/huggingface/transformers.js)
(transformers.js, WebGPU with automatic WASM fallback). No API keys, no
server-side audio processing. See the tech stack table below for the full
list and why each piece was chosen.

See `architecture.md` for the full design writeup (components, model choice,
scoring method, DPDP compliance, trade-offs).

## Tech stack

| Layer | Technology | Version (as of Jul 2026) | Purpose | Cost |
|---|---|---|---|---|
| Framework | **Next.js** (App Router) | 16.2.10 (current LTS) | React framework — routing, bundling, dev server, static export for deployment | Free, open-source |
| UI library | **React** | 19.1 | Component model for the UI | Free, open-source |
| Language | **TypeScript** | 5.7 | Type safety across the app, worker, and scoring logic | Free, open-source |
| Styling | **Tailwind CSS** | 3.4 | Utility-first styling, fast iteration, small CSS output | Free, open-source |
| Speech-to-text | **Whisper tiny.en** (OpenAI model, ONNX build) | via `onnx-community/whisper-tiny.en` | Transcribes speech to text with word-level timestamps — the input the scorer runs on | Free, open weights |
| In-browser inference runtime | **`@huggingface/transformers`** (transformers.js) | 3.7.6 (current stable v3 line; v4 is preview-only, not yet stable) | Runs Whisper as ONNX in the browser via ONNX Runtime — no server, no GPU cost. Replaces the now-deprecated `@xenova/transformers` package, which merged into this Hugging Face-maintained package | Free, open-source |
| Compute backend | **WebGPU** (with automatic **WASM** fallback) | Browser-native | WebGPU accelerates inference on supported browsers/hardware (much faster than WASM); WASM guarantees it still works everywhere else | Free, browser-native |
| Concurrency | **Web Worker** | Browser-native | Runs the ~40MB model and inference off the main thread so the UI never freezes during transcription | Free, browser-native |
| Audio capture/decode | **MediaRecorder API** + **Web Audio API** | Browser-native | Records the mic or decodes an uploaded file, downmixes to mono, resamples to 16kHz for Whisper | Free, browser-native |
| Scoring logic | Custom TypeScript (`lib/scoring.ts`) | — | Combines ASR confidence, out-of-vocabulary checks, and pacing analysis into the 0–100 score and per-word flags | Free (in-house code) |
| Hosting | **Vercel** | — | Deploys the static Next.js build to a public URL, global CDN | Free (Hobby tier) |
| Model CDN | **jsDelivr** + **Hugging Face Hub** | — | Serves the transformers.js runtime and Whisper model weights, cached by the browser after first load | Free |

**No paid APIs or keys anywhere in this build** — Whisper, the inference runtime, hosting, and the CDN are all free tiers/open-source. The only "cost" is the one-time ~40MB model download per new visitor, cached after that.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. Allow microphone access if recording in-browser,
or upload a `.wav`/`.mp3`/`.m4a` file of 30–45 seconds of English speech.

The first run downloads the Whisper tiny.en model (~40MB) to the browser's
cache; subsequent runs are instant.

## Deploy to Vercel

```bash
npm install -g vercel   # if you don't have it
vercel                  # follow prompts, link/create project
vercel --prod           # deploy to production URL
```

No environment variables are required — there are no API keys in this build.

## Notes

- Requires a browser with WebAssembly support (all modern browsers). Mobile
  Safari and low-power devices will be slower to transcribe than desktop
  Chrome/Edge.
- Audio duration is validated client-side against a 30–45s window
  (with a small ±2s tolerance) before any processing starts.
- Nothing is persisted — refreshing the page clears everything. There is no
  database and no backend in this build. See `architecture.md` for what a
  production version with accounts/history would need to add for DPDP
  compliance.
