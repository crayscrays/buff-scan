# Buff Scan

An experimental, free browser MVP: open the camera, exercise, then review your video and suggested workout breakdown. No API keys, paid inference service or build step.

## Try it

Serve the dist folder on HTTPS or localhost:

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

Open http://localhost:4173. Tap **Open camera & auto-record**, allow camera access, then wait for the models while the preview is visible. Start lifting only when RECORDING appears. Frame one person from the side with the whole body visible. Do at least two full reps. Once a set is recognized, ten seconds without detected movement ends recording. Finish now and Cancel are available. Review the video, rep timestamps and suggested weight; corrections are optional. Tap Record another set for the next recording.

A phone cannot use the Mac's localhost URL. Serve dist on an HTTPS static host for phone access. A station QR opens the app on the scanning phone; browser permission and a tap are still required. It does not activate another device's webcam.

## What runs where

Everything below runs on the user's device. Model files and libraries download from external hosts; the app does not send workout frames to an inference service.

| Component | Job | Implementation |
| --- | --- | --- |
| Body tracking | Joint locations and visibility | MediaPipe Pose Landmarker Lite, tasks-vision 0.10.21 |
| Exercise suggestion | Compare a person crop against exercise descriptions | Xenova/clip-vit-base-patch32, Transformers.js 3.8.1, q8 WASM worker |
| Rep counting | Smooth angles, validate full cycles and reject tracking gaps | Custom JavaScript state machine |
| Weight suggestion | Read repeated kg/lb labels near the hands | Tesseract.js 6.0.1 |
| Recording and history | Video capture, replay, JSON export and local storage | MediaRecorder and IndexedDB |

CLIP revision: 6b7c523703ae26e39be4b03774966f8571c7f523. CLIP is a general pretrained image model, not a gym-specific temporal action model. Exercise decisions combine two consistent image predictions with pose cycles. Confidence thresholds are prototype heuristics, not calibrated accuracy probabilities.

## Automatic flow

1. Request camera access and show the preview, then download/load pose and exercise models. First use can take minutes; browser model caching may reduce subsequent downloads.
2. Start recording automatically once the models are ready, including setup and the initial reps. No exercise or weight selection is required.
3. Detect one visible body, classify periodically, and count complete joint-angle cycles. Candidate exercises: squat, biceps curl, overhead shoulder press and push-up.
4. Lock a supported exercise after consistent visual evidence and two recent completed reps. Unrecognized movement stays unclassified; this is not recognition of every gym exercise.
5. OCR near alternating visible wrists. Require the same explicit kg/lb label in at least two separated observations; tied or ambiguous readings stay unknown.
6. Finish after ten seconds without detected movement once a set is established, or at three minutes / approximately 100 MB. Uploaded single-set clips are processed at playback speed until their end.
7. Save locally and show video, timestamps and an editable weight suggestion. Original weight evidence is retained when the user reviews the result.

## Limits to understand

- No real-workout accuracy benchmark yet. Synthetic state tests verify logic, not model accuracy or camera performance. Validate on target phones before relying on counts.
- Large model downloads and CPU/WASM inference can be slow or memory-heavy on phones. The preview opens before model loading; automatic recording waits for both pose and exercise models. Internet is needed for model/CDN downloads; offline operation is not guaranteed.
- Only one supported exercise per clip. Full body visibility is required even for upper-body exercises. Occlusion, multiple people, fast movement and camera angle can interrupt tracking. Tracking loss can lead to automatic completion after the idle timeout.
- The video contains setup and rest; it is not trimmed to the set. Displayed recording duration includes both. The next set requires another tap.
- The weight suggestion is a visible label, not verified total load. No plate summing, barbell mass inference, selector-pin tracking or per-dumbbell assumption. OCR only looks near hands, so distant plates/weight stacks can be missed.
- Dominant crop colour is saved as supporting evidence only. Colours are NOT mapped to kilograms; gym-specific mapping and equipment segmentation would be needed.
- No face identity, accounts, cloud storage, cross-device sync or remote gym-camera pairing.
- Video stays in browser memory until completion and is then saved to IndexedDB. Closing/crashing the page can lose an ongoing recording. Backgrounding requests completion but mobile browsers may interrupt it. Clearing site data removes saved sessions; download recordings to keep them.
- Models, OCR resources, QR library and fonts use third-party hosts. Free local inference does not promise unlimited free external hosting.

## Validate

```sh
node tests.mjs
node --check dist/app.js
node --check dist/classifier-worker.js
node --check dist/auto-engine.mjs
```

Tests cover complete/partial reps, side switches, tracking loss, exercise-vote expiry, uncertain labels, cumulative slow motion, idle completion and referenced UI elements. Real camera permissions, model loading, browser recording and mobile performance still require end-to-end testing.

## Sources and licensing

- [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js)
- [CLIP ONNX model and MIT model card](https://huggingface.co/Xenova/clip-vit-base-patch32)
- [Transformers.js, Apache-2.0](https://github.com/huggingface/transformers.js)
- [Tesseract.js, Apache-2.0](https://github.com/naptha/tesseract.js)

No training dataset is bundled. Third-party software and model terms remain their respective owners'.

## Railway hosting

The root Staticfile serves dist through Railpack. The custom Caddyfile permits WebAssembly compilation (wasm-unsafe-eval), AI workers and blob-backed video playback, while keeping general JavaScript eval disabled. It applies the policy to both pages and worker responses. Open /diagnostics.html to check WebAssembly and initialize both models without camera access.
