# Buff Scan — pose-first MVP

Open the camera, wait for the skeleton, then exercise. MediaPipe Pose Landmarker Lite (tasks-vision 0.10.21) finds body joints locally. JavaScript compares joint-angle cycles against seven templates: squat, curl, overhead press, push-up, lateral raise, bent-over row and hip hinge. There is no CLIP download or image classifier in the workout flow.

## Test

Serve dist on HTTPS or localhost. Railway uses the root Staticfile and Caddyfile. Tap Open camera, allow access, and wait for RECORDING. Keep one person in frame. Use a side view except for lateral raises, which require a front view with both arms visible. Show shoulders and hips plus the moving arms or legs. Joint dots and lines show what the camera sees. Live elbow/knee angles and candidate cycle counts explain progress. Two complete cycles lock a movement; ten seconds without movement after recognition ends the set. Finish & review and Cancel remain available. The supported-exercise guide below the camera lists every pattern and its requirements.

## What works

- Automatic pose-template matching for seven movements; no exercise selection before recording.
- Full-cycle counting with smoothing, visibility gating and tracking-loss resets. Initial establishing reps are retained.
- Upper-body tracking works without visible ankles. Squats require visible hip, knee and ankle joints.
- Optional automatic Tesseract OCR near the hands suggests repeated explicit kg/lb labels. It loads separately and does not block pose tracking. Weight can be edited after recording.
- Local video recording, replay, rep timestamps, editable review, downloads and IndexedDB history.
- Three-minute / roughly 100 MB recording cap. One exercise per clip. QR opens this app on the scanning device.

## Limitations

These are heuristic movement templates, not a trained universal exercise recognizer. Similar movements can be confused; unsupported movements, partial reps and occlusion may be missed. No accuracy benchmark or form assessment. Camera placement is important: side view for most patterns, front view for lateral raises. Hip hinges are a broad pattern, not a specific deadlift or good-morning identification. Bent-over rows require visible legs and a held hip hinge; seated rows are not supported. A camera skeleton alone does not prove the exercise or weight. Multiple people pause counting. Recording includes setup/rest; each next set needs a tap. Browser data can be cleared; download important recordings.

Pose model/WASM and OCR resources still require downloads. No paid inference APIs. Frames are processed on the device, not sent to Railway. Weight labels are not verified total loads; no plate summing, selector-pin detection or colour-to-weight inference. No remote webcam activation or cloud video sync.

## Verification

Run node tests.mjs and node --check dist/app.js. Tests cover all seven movement templates, including synthetic landmark extraction for the three new patterns, partials, tracking gaps, stationary rejection, cropped upper-body landmarks, weight uncertainty, camera-first startup and failure recovery. Real workout clips still need validation across phones and camera positions.

Open /diagnostics.html for WebAssembly and pose model startup checks without camera access. The custom Caddyfile allows wasm-unsafe-eval, workers and blob video while blocking general JavaScript eval.

## Dependencies

- MediaPipe: https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js
- Tesseract.js: https://github.com/naptha/tesseract.js

The old classifier-worker.js is retained for historical reference only and is never loaded by the app or diagnostics.

## Supported movement guide

The single catalog in dist/auto-engine.mjs drives the detector names, on-page guide and post-session review options. All thresholds use 2D projected, smoothed angles and are detection heuristics, not form recommendations.

| Pattern | Camera | Cycle |
| --- | --- | --- |
| Biceps curl | Side / slight diagonal | Elbow >145°, <95°, >145° |
| Squat | Side | Knee >160°, <105°, >160° |
| Shoulder press | Side / slight diagonal | Elbow >160°, <95°, >160°; start overhead |
| Push-up | Side | Elbow >160°, <95°, >160°; torso horizontal |
| Lateral raise (new, experimental) | Front, both arms | Shoulder <25°, >75°, <25°; elbows nearly straight |
| Bent-over row (new, experimental) | Side, legs visible | Elbow >150°, <100°, >150°; hip <140°, knee >145° |
| Hip hinge (new, experimental) | Side, legs visible | Hip >165°, <125°, >165°; knee >150° |
