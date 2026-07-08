'use client';

import Link from 'next/link';

export default function ArchitecturePage() {
  return (
    <main className="min-h-screen px-4 py-12 md:py-20 flex flex-col items-center">
      {/* Top Navigation */}
      <div className="w-full max-w-4xl mb-8 flex justify-start">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-950 hover:text-stone-950 transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
          </svg>
          Back to Pronunciation Coach
        </Link>
      </div>

      {/* Main Notion-Style Document Container */}
      <article className="w-full max-w-4xl rounded-3xl glass-panel p-8 md:p-12 text-stone-200 border border-white/10 shadow-2xl space-y-8 select-text">
        {/* Cover / Header section */}
        <div className="space-y-4 border-b border-white/5 pb-8">
          <div className="text-4xl">🏛️</div>
          <h1 className="font-display text-4xl md:text-5xl font-bold tracking-tight text-white">
            System Architecture
          </h1>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs font-mono text-stone-400">
            <div><span className="text-stone-500">Project:</span> BolBachchan.ai</div>
            <div><span className="text-stone-500">Author:</span> Livo AI SWE Assessment</div>
            <div><span className="text-stone-500">Date:</span> July 2026</div>
          </div>
        </div>

        {/* Notion Callout Box (Overview) */}
        <div className="flex gap-4 bg-white/5 border border-white/5 rounded-2xl p-5 text-sm text-stone-300">
          <div className="text-2xl select-none">💡</div>
          <div className="space-y-1">
            <h4 className="font-semibold text-white">In-Browser Processing</h4>
            <p className="leading-relaxed">
              BolBachchan.ai runs the entire AI pipeline—audio decoding, transcription, and scoring—locally in the user's browser tab. No server-side audio data is transmitted, cached, or saved.
            </p>
          </div>
        </div>

        {/* Section 1: Overview */}
        <section className="space-y-3">
          <h2 className="font-display text-2xl font-semibold text-white border-b border-white/5 pb-2">
            1. Overview
          </h2>
          <p className="text-sm md:text-base leading-relaxed text-stone-300">
            BolBachchan.ai is a single-page Next.js app: a user records or uploads 30–45s
            of English speech and gets a 0–100 pronunciation score with word-level
            highlights explaining what was unclear. The entire AI pipeline—audio
            decode, transcription, scoring—runs <strong>client-side, in the browser</strong>. There
            is no backend service and no third-party API call in the hot path.
          </p>
        </section>

        {/* Section 2: Components */}
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-semibold text-white border-b border-white/5 pb-2">
            2. Component Flow
          </h2>
          <p className="text-sm leading-relaxed text-stone-300">
            Below is the structural flow diagram representing how data travels across memory components:
          </p>
          
          {/* Monospace Code Block Diagram */}
          <div className="bg-[#070b09]/80 border border-white/10 rounded-2xl p-6 font-mono text-xs md:text-sm text-emerald-400 overflow-x-auto shadow-inner leading-relaxed select-text">
{` Browser Tab Boundary
 ┌─────────────────────────────────────────────────────────────┐
 │  UI (React Component tree)                                   │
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
        (nothing crosses this boundary — no network calls)`}
          </div>

          <p className="text-sm leading-relaxed text-stone-300">
            Static assets (HTML/JS/CSS, ~1MB) and the Whisper model (~40MB, fetched once
            from a CDN and cached by the browser) are the only network traffic. Vercel
            hosts static files only; there is no serverless function on the audio path.
          </p>
        </section>

        {/* Section 3: Models and APIs */}
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-semibold text-white border-b border-white/5 pb-2">
            3. Models and APIs — and why
          </h2>
          <p className="text-sm md:text-base leading-relaxed text-stone-300">
            The project leverages <strong>Whisper tiny.en</strong> via <code>@huggingface/transformers</code> (transformers.js), running in a Web Worker on WebGPU where available, falling back to WebAssembly (WASM) automatically.
          </p>

          <div className="space-y-3">
            <h3 className="font-display text-lg font-medium text-stone-200">Alternatives Considered:</h3>
            <ul className="list-disc pl-5 space-y-2 text-sm text-stone-300">
              <li>
                <strong className="text-white">Azure Speech Pronunciation Assessment</strong>: Purpose-built for this task (native phoneme-level GOP scoring). Rejected only because the assessment scoped this as a no-API-key build. This is what a production version should use.
              </li>
              <li>
                <strong className="text-white">OpenAI Whisper API</strong>: Accurate, simple, but requires a paid key, sends raw audio to a third-party server, and adds per-request latency/cost.
              </li>
              <li>
                <strong className="text-white">Server-side Whisper on Vercel Functions</strong>: Vercel serverless functions have tight execution-time and package-size limits (10–60s, ≤250MB) that make hosting even a small Whisper checkpoint fragile in production on CPU.
              </li>
              <li>
                <strong className="text-white">Client-side Whisper (Chosen)</strong>: No server cost, no key, and—as a side effect—the strongest possible privacy posture: raw audio simply never exists outside the user's device. Trade-off: tiny.en is less accurate than Whisper base/small/large, and inference is slower on low-power/mobile devices.
              </li>
            </ul>
          </div>

          {/* Tech Stack Table */}
          <div className="space-y-2 pt-4">
            <h3 className="font-display text-lg font-medium text-stone-200">Full Tech Stack</h3>
            <div className="border border-white/10 rounded-2xl overflow-hidden bg-white/5 overflow-x-auto">
              <table className="min-w-full text-left border-collapse text-xs md:text-sm">
                <thead>
                  <tr className="bg-stone-900 border-b border-white/10 text-stone-300">
                    <th className="p-4 font-semibold">Layer</th>
                    <th className="p-4 font-semibold">Technology</th>
                    <th className="p-4 font-semibold">Purpose</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-stone-300">
                  <tr>
                    <td className="p-4 font-semibold text-white">Framework</td>
                    <td className="p-4 font-mono">Next.js 16 (App Router)</td>
                    <td className="p-4">Routing, bundling, static build</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-semibold text-white">UI</td>
                    <td className="p-4 font-mono">React 19 + TypeScript</td>
                    <td className="p-4">Component structure, type safety</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-semibold text-white">Styling</td>
                    <td className="p-4 font-mono">Tailwind CSS</td>
                    <td className="p-4">Utility-first stylesheet configurations</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-semibold text-white">STT model</td>
                    <td className="p-4 font-mono">Whisper tiny.en (ONNX)</td>
                    <td className="p-4">Speech-to-text with word timestamps</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-semibold text-white">Inference</td>
                    <td className="p-4 font-mono">@huggingface/transformers</td>
                    <td className="p-4">ONNX Runtime in-browser execution</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-semibold text-white">Compute</td>
                    <td className="p-4 font-mono">WebGPU (WASM fallback)</td>
                    <td className="p-4">On-device hardware acceleration</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-semibold text-white">Concurrency</td>
                    <td className="p-4 font-mono">Web Worker</td>
                    <td className="p-4">Keeps inference execution off main UI thread</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-semibold text-white">Audio</td>
                    <td className="p-4 font-mono">MediaRecorder + Web Audio API</td>
                    <td className="p-4">Mic capture, downmixing, resampling to 16kHz mono</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-semibold text-white">Model Delivery</td>
                    <td className="p-4 font-mono">jsDelivr + HF Hub</td>
                    <td className="p-4">Static model distribution & browser caching</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Section 4: Scoring Heuristics */}
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-semibold text-white border-b border-white/5 pb-2">
            4. Scoring Method
          </h2>
          <p className="text-sm md:text-base leading-relaxed text-stone-300">
            This is a <strong>heuristic</strong> scorer, not phoneme-level acoustic modeling. It combines three signals per word:
          </p>

          <ol className="list-decimal pl-5 space-y-3 text-sm text-stone-300">
            <li>
              <strong className="text-white">Recognition confidence</strong>: Derived from how well the decoded word's timing matches its expected duration given its character length (a proxy for decoder certainty, since transformers.js doesn't expose raw token logprobs in the browser runtime).
            </li>
            <li>
              <strong className="text-white">Out-of-vocabulary check</strong>: Checked against a ~500-word high-frequency English list. Transcribed words that aren't common English words suggest the model was "guessing" through unclear or mispronounced sound, flagged as <code>out_of_vocabulary</code>.
            </li>
            <li>
              <strong className="text-white">Pacing</strong>: Pauses before a word exceeding 0.9s suggest hesitation, flagged as <code>unclear_pacing</code>. Speaking rate outside ~90–190 WPM applies a small penalty.
            </li>
          </ol>

          {/* Mathematical Formula Display Callout */}
          <div className="bg-emerald-950/20 border border-emerald-500/20 rounded-2xl p-5 text-center my-4">
            <span className="text-xs uppercase font-bold text-emerald-400 block tracking-widest mb-1">
              Score Aggregation Formula
            </span>
            <div className="font-mono text-base md:text-lg text-white font-semibold">
              Score = [0.7 × avg(confidence) + 0.3 × (1 − flag rate)] − Pacing Penalty
            </div>
            <span className="text-[10px] text-stone-400 block mt-1">
              Clamped to a boundary of 0–100 points
            </span>
          </div>

          <p className="text-xs text-stone-400 leading-relaxed">
            <strong>Why heuristic, not true phoneme alignment:</strong> Genuine pronunciation assessment (e.g. GOP scoring) needs a phoneme-level acoustic model (wav2vec2-phoneme, forced alignment) plus a reference pronunciation dictionary. That requires a dedicated backend service, which is not suitable for a local, keyless in-browser demo. This model is a fast, local, and useful proxy.
          </p>
        </section>

        {/* Section 5: DPDP compliance */}
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-semibold text-white border-b border-white/5 pb-2">
            5. DPDP Compliance (Digital Personal Data Act, 2023)
          </h2>
          <p className="text-sm leading-relaxed text-stone-300">
            Voice recordings constitute personal data. The system design minimizes compliance surface area by processing all audio data directly inside the active memory bounds of the tab:
          </p>

          <ul className="list-disc pl-5 space-y-2 text-sm text-stone-300">
            <li>
              <strong className="text-white">Collection</strong>: None. Audio is captured and converted to a Float32Array in tab memory. It is never transmitted to any external server.
            </li>
            <li>
              <strong className="text-white">Storage & Retention</strong>: None. No files are written to localStorage, IndexedDB, or external servers. On page refresh, all session audio is lost.
            </li>
            <li>
              <strong className="text-white">Consent</strong>: The record action is initiated explicitly by the user, accompanied by prominent notices stating processing is 100% local.
            </li>
            <li>
              <strong className="text-white">Deletion</strong>: Since no data is stored or transmitted, there are no records to delete—session state wipes automatically.
            </li>
          </ul>
        </section>

        {/* Section 6: Trade-offs and Roadmap */}
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-semibold text-white border-b border-white/5 pb-2">
            6. Trade-offs and Roadmap
          </h2>
          
          <div className="space-y-3">
            <h3 className="font-display text-lg font-medium text-stone-200">Current Trade-offs:</h3>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-stone-300">
              <li>"No server, no keys" model is selected over higher-accuracy, cloud-based acoustic alignment.</li>
              <li>Small vocabulary list might false-flag uncommon words or specialized industry jargon.</li>
              <li>No persistence prevents users from logging their progress or reviewing score history.</li>
            </ul>
          </div>

          <div className="space-y-3 pt-2">
            <h3 className="font-display text-lg font-medium text-stone-200">Roadmap / Next Steps:</h3>
            <ul className="list-decimal pl-5 space-y-1.5 text-sm text-stone-300">
              <li>Implement true forced-alignment (wav2vec2-phoneme + G2P) for native phoneme GOP.</li>
              <li>Add opt-in server support hosted in Indian cloud regions (e.g. AWS ap-south-1) for larger Whisper configurations on lightweight devices.</li>
              <li>Enable local database tracking (IndexedDB) for encrypted history records.</li>
              <li>Add accent-aware adjustments to avoid penalizing regional vocabulary patterns.</li>
            </ul>
          </div>
        </section>
      </article>
    </main>
  );
}
