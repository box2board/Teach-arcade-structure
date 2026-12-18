# Teach Arcade AI preview

Run npm run build:pdf to stage the static runtime. Import the module from any tool on the same site. PDF Workspace handles extraction, OCR, history and exports separately.

```js
import { runAI } from '/assets/ai/engine.js';
const result = await runAI({task: 'ask', text: 'The farm was built in 2017.', question: 'When was it built?'});
output.textContent = result.text;
```

Use ask (English extractive answers), summarize (English) or translate (English to es, fr, it or pt). Supply text or pages with number and text, and optionally signal and onProgress. Show source alongside text. Treat model value excerpts as a degraded result. Translation reports an error if unavailable. Browser-native APIs are opt-in via provider native.

Each page queues requests and keeps one packaged model active, releasing it on switches or after 60 seconds idle. Separate tabs have separate limits. The default path downloads model files on demand and processes text on device. No hosted inference, account or database is required. Budget for existing static hosting bandwidth and device storage. Browser caches may be evicted. Verify licenses and school network policy before wider rollout.

## Verification

Run node tests/teach-arcade-ai.mjs for lifecycle tests with simulated workers. Open /tools/ai-check/ on a managed Chromebook in a fresh profile, keep the tab visible, run on school Wi-Fi, save the JSON locally and repeat with the cache populated. Record hardware, ChromeOS version, battery mode and other tabs separately. Follow up with representative long PDFs and scans. The check uses a fixed short sample, no student files.

Local headless Chromium with two logical CPUs available passed 12 checks per run (four attempts each for chat, summary and Spanish). Total seconds were 23.11 fresh, 6.62 cached, 13.68 cached at half CPU time and 27.83 at quarter CPU time. Cached runs blocked the external model host and Spanish pack downloads. CPU time was reduced by periodically suspending browser processes. Peak sampled browser process tree proportional memory was 913 MiB. RAM was unrestricted. These results cannot certify ChromeOS hardware, long document latency or answer quality.
