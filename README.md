# Buff Scan — pose-first MVP

Open the camera, wait for the skeleton, then exercise. MediaPipe Pose Landmarker Lite (tasks-vision 0.10.21) finds body joints locally. JavaScript compares joint-angle cycles against seven templates: squat, curl, overhead press, push-up, lateral raise, bent-over row and hip hinge. There is no CLIP download or image classifier in the workout flow.

## Test

Serve dist on HTTPS or localhost. Railway uses the root Staticfile and Caddyfile. Tap Open camera, allow access, and wait for RECORDING. Keep one person in frame. Use a side view except for lateral raises, which require a front view with both arms visible. Show shoulders and hips plus the moving arms or legs. Joint dots and lines show what the camera sees. Live elbow/knee angles and candidate cycle counts explain progress. Two complete cycles lock a movement; ten seconds without detected movement after recognition separates sets while recording continues. Finish & review and Cancel remain available. The supported-exercise guide below the camera lists every pattern and its requirements.

## What works

- Automatic pose-template matching for seven movements; no exercise selection before recording.
- Full-cycle counting with smoothing, visibility gating and tracking-loss resets. Initial establishing reps are retained.
- Upper-body tracking works without visible ankles. Squats require visible hip, knee and ankle joints.
- Optional automatic Tesseract OCR near the hands suggests repeated explicit kg/lb labels. It loads separately and does not block pose tracking. Weight can be edited after recording.
- Local video recording, replay, rep timestamps, editable review, downloads and IndexedDB history.
- Three-minute / roughly 100 MB recording cap. Multiple sets per clip; rest at least ten seconds before switching exercises. QR opens this app on the scanning device.

## Limitations

These are heuristic movement templates, not a trained universal exercise recognizer. Similar movements can be confused; unsupported movements, partial reps and occlusion may be missed. No real-world accuracy benchmark. Limited heuristic form observations are available for curls, shoulder presses and lateral raises; other movements remain not assessed. Camera placement is important: side view for most patterns, front view for lateral raises. Hip hinges are a broad pattern, not a specific deadlift or good-morning identification. Bent-over rows require visible legs and a held hip hinge; seated rows are not supported. A camera skeleton alone does not prove the exercise or weight. Multiple people pause counting. Recording includes setup/rest; sets continue automatically within the clip limit. Start a new clip to continue beyond the limit. Browser data can be cleared; download important recordings.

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

## Workout and training flow

- Each recording groups sets separated by 10 seconds without detected movement. Tracking loss can also split sets; inspect the video. No exercise selection is required before recording.
- Results show each set, full-range reps, partial attempts, uncertain attempts and per-set editable weight-label suggestions. The same video supplies replay timestamps. Automatic set detection still requires two full cycles. Partial-only or unsupported exercise clips may remain unclassified.
- Form labels are “no flags observed”, “review”, or “not assessable”. They do not certify perfect or safe technique. Current checks: torso steadiness for curls/presses/lateral raises, curl upper-arm position, and lateral-raise symmetry. A single camera cannot measure every form fault.
- Optional body weight is entered only after recording for an estimated gross calorie range over counted movement time. Uses 3–6.5 MET from https://pacompendium.com/conditioning-exercise/; rest and untracked movement excluded. Not a measured burn, not total workout energy, and no intensity inference from load. Body weight is never guessed from the camera.
- “Teach Buff Scan” lets the user label intervals and save joint features locally, export examples, and train an experimental nearest-centroid exercise classifier with participant-held-out evaluation. It does not learn form or count reps. No trained model is automatically installed.
- MM-Fit source import/preparation commands and attribution are in [training/README.md](training/README.md). The exact licensed release is checked at download. Actual MM-Fit data download was blocked by DNS access in this environment; no dataset-trained accuracy or integration is claimed.

## Mobile interface and exports

The main screen has a single Start workout CTA. Recording reveals exercise, current-set reps, set count, per-set weight suggestions, estimated calories and a limited form grade. Optional body weight is remembered only on this device; calories remain unavailable without it.

Form grades summarise available camera heuristics: Excellent = no assessed attempts flagged; Good = up to 25% flagged; Poor = more than 25% flagged. At least 80% of attempts must be assessable; otherwise Not assessed. These thresholds are product heuristics, not validated coaching scores. Live grading uses the last five attempts of the current set.

Recording composites the camera/imported clip, detected skeleton and arcade hit labels into a 720×1280 video at 24 FPS, targeting 1.6 Mbps. The reviewed export targets 2.2 Mbps to limit quality loss when the clip is re-encoded. After the last set, a 3.5-second results card counts Miss, Poor, Good, Great, Excellent and Fantastic and displays estimated calories when body weight is available. Miss is an incomplete or interrupted attempt; the other five are movement scores based on observed joint range, timing and limited form flags. The badge appears when the rep is confirmed. This is a game score, not a verified exercise-form assessment. The camera feed remains local to the browser.

Recording prefers browser-native H.264 MP4 where supported. Some browsers cannot encode MP4 from a canvas and will produce WebM. Where canvas recording is unavailable, the app uses the compact unannotated camera feed or original imported clip and says so. The output format and achieved bitrate depend on the browser; no heavy transcoder or silent file renaming is used.

Completed sessions offer a separate PNG report card containing a camera still when available, sets, reviewed rep counts, labelled weights, form summary and estimated counted-movement calories. The arcade results screen is burned into annotated videos.

After recording, the prominent Finish your workout panel accepts a reviewed load for each detected set and optional body weight. The export button saves these values locally and re-encodes the compact video in the browser at playback speed, so the corrected load appears during each set and the final card shows the updated load, hit counts and estimated calorie range. Leave unknown loads empty. The original recording remains available separately. The calorie formula still uses tracked rep time and body mass with a broad 3–6.5 MET range; equipment load is displayed for context and does not imply a measured energy expenditure.

Open /?preview=1 for labelled, illustrative Start/Live/Report screens without opening a camera. Demo workouts are not saved; report downloads are watermarked DEMO.
