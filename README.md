# Bolbachchan.ai - Pronunciation Coach

A small AI product built for the Livo AI SWE assessment: upload or record
at max 45 seconds of English speech and get an instant pronunciation score with
word-level highlights of unclear or mispronounced segments.

The entire AI pipeline - audio decoding, speech-to-text, and scoring - runs
**client-side, in the browser**. There is no backend service, no database,
and no API key anywhere in this build.

- Live app: https://bol-bachchan-ai.vercel.app/
- In-app architecture writeup: `/architecture` route on the live app
- Full architecture doc: `architecture.md` / `architecture.pdf` in this repo
  (components, model choice, scoring method, DPDP compliance, trade-offs)

## How it works, in short

1. You record with the mic or upload a file. The browser decodes and
   resamples the audio to 16kHz mono - all in memory, nothing is uploaded.
2. A Web Worker (spun up the moment the page loads, so it overlaps with your
   recording time) runs Whisper tiny.en entirely on-device via
   `@huggingface/transformers`, using WebGPU where available and falling
   back to WASM otherwise.
3. Word-level timestamps from Whisper feed a scoring engine
   (`lib/scoring.ts`) that combines recognition confidence, an
   out-of-vocabulary check, and pacing analysis into a 0-100 score and
   per-word flags.
4. Results render in the same tab. Refresh the page and everything is gone -
   nothing is stored anywhere.

## Tech stack

| Layer | Technology | Purpose |
|---|---|---|
| Framework | Next.js 16 (App Router, Turbopack) | Routing, bundling, static build for deployment |
| UI | React 19 + TypeScript | Component model, type safety |
| Styling | Tailwind CSS | Bright gradient canvas + dark glassmorphism panels |
| Speech-to-text | Whisper tiny.en (ONNX, `Xenova/whisper-tiny.en`) | Transcription with word-level timestamps |
| Inference runtime | `@huggingface/transformers` (transformers.js) | Runs Whisper in-browser via ONNX Runtime - no server, no GPU cost |
| Compute backend | WebGPU, automatic WASM fallback | On-device acceleration, works on any modern browser |
| Concurrency | Web Worker, loaded on page mount | Keeps the ~40MB model and inference off the main thread; preloads while you record |
| Audio capture/decode | MediaRecorder API + Web Audio API | Mic capture, file decode, resample to 16kHz mono |
| Scoring logic | Custom TypeScript (`lib/scoring.ts`) | Confidence + OOV + pacing heuristics -> score and flags |
| Hosting | Vercel (Hobby tier) | Public URL, global static CDN |
| Model delivery | jsDelivr + Hugging Face Hub | Serves the runtime and model weights, browser-cached after first load |

Every layer above is free - open-source software or a free hosting/CDN tier.
No paid APIs or keys are used anywhere in this build.

Note on the model repo: word-level timestamps require a Whisper ONNX export
with `output_attentions=True`. `Xenova/whisper-tiny.en` has this; some newer
conversions (e.g. `onnx-community/*`) do not and will throw an error at
transcription time. If you swap the model, check for this first.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. Allow microphone access if recording in-browser,
or upload a `.wav` / `.mp3` / `.m4a` file of 30-45 seconds of English speech.

The model starts downloading (~40MB) as soon as the page loads, in the
background, so by the time you finish recording it's often already ready.
It's cached by the browser after the first load.

## Deploy to Vercel

```bash
npm install -g vercel   # if you don't have it
vercel                  # follow the prompts, link/create a project
vercel --prod           # deploy to your production URL
```

No environment variables are required - there are no API keys in this build.

If you deployed via GitHub instead, just push to your connected branch and
Vercel redeploys automatically:

```bash
git add .
git commit -m "your message"
git push
```

## Notes and known limitations

- Requires a browser with WebAssembly support (all modern browsers). Mobile
  devices and low-power hardware will be noticeably slower to transcribe
  than a desktop on Chrome/Edge with WebGPU.
- Audio duration is validated client-side against a 30-45s window (with a
  small tolerance) before any processing starts.
- Scoring is a heuristic (ASR confidence + dictionary check + pacing), not
  true phoneme-level acoustic modeling. It's a useful proxy for pointing a
  learner at rough spots, not a certified pronunciation assessment. See
  `architecture.md` Section 4 for the reasoning and Section 6 for what a
  phoneme-level version would need.
- Nothing is persisted - refreshing the page clears everything. There is no
  database and no backend in this build. See `architecture.md` Section 5 for
  what a production version with accounts/history would need to add for
  DPDP compliance.

## Project structure

```
app/
  page.tsx              main pronunciation coach page
  architecture/page.tsx  in-app architecture writeup
  layout.tsx             fonts, global background
  globals.css            theme, animations
components/
  UploadPanel.tsx        record / upload UI
  ResultsView.tsx         score dial, transcript highlights
lib/
  audio.ts                decode/resample audio in-browser
  scoring.ts               confidence + OOV + pacing scoring engine
  wordlist.ts              high-frequency English wordlist for OOV checks
public/worker/
  whisper.worker.js        Web Worker running Whisper via transformers.js
architecture.md / .pdf     full system architecture writeup
```