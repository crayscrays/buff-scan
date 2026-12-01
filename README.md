# Buff Scan — pose-first MVP

Open the camera, wait for the skeleton, then exercise. MediaPipe Pose Landmarker Lite (tasks-vision 0.10.21) finds body joints locally. JavaScript compares joint-angle cycles against squat, curl, overhead press and push-up templates. There is no CLIP download or image classifier in the workout flow.

## Test

Serve dist on HTTPS or localhost. Railway uses the root Staticfile and Caddyfile. Tap Open camera, allow access, and wait for RECORDING. Keep one person in frame, side-on. Show shoulders and hips plus the moving arms or legs. Joint dots and lines show what the camera sees. Live elbow/knee angles and candidate cycle counts explain progress. Two complete cycles lock a movement; ten seconds without movement after recognition ends the set. Finish now and Cancel remain available.

## What works

- Automatic pose-template matching for four movements; no exercise selection before recording.
- Full-cycle counting with smoothing, visibility gating and tracking-loss resets. Initial establishing reps are retained.
- Upper-body tracking works without visible ankles. Squats require visible hip, knee and ankle joints.
- Optional automatic Tesseract OCR near the hands suggests repeated explicit kg/lb labels. It loads separately and does not block pose tracking. Weight can be edited after recording.
- Local video recording, replay, rep timestamps, editable review, downloads and IndexedDB history.
- Three-minute / roughly 100 MB recording cap. One exercise per clip. QR opens this app on the scanning device.

## Limitations

These are heuristic movement templates, not a trained universal exercise recognizer. Similar movements can be confused; unsupported movements, partial reps and occlusion may be missed. No accuracy benchmark or form assessment. Side view is important. A camera skeleton alone does not prove the exercise or weight. Multiple people pause counting. Recording includes setup/rest; each next set needs a tap. Browser data can be cleared; download important recordings.

Pose model/WASM and OCR resources still require downloads. No paid inference APIs. Frames are processed on the device, not sent to Railway. Weight labels are not verified total loads; no plate summing, selector-pin detection or colour-to-weight inference. No remote webcam activation or cloud video sync.

## Verification

Run node tests.mjs and node --check dist/app.js. Tests cover four movement templates, partials, tracking gaps, stationary rejection, cropped upper-body landmarks, weight uncertainty, camera-first startup and failure recovery. Real workout clips still need validation across phones and camera positions.

Open /diagnostics.html for WebAssembly and pose model startup checks without camera access. The custom Caddyfile allows wasm-unsafe-eval, workers and blob video while blocking general JavaScript eval.

## Dependencies

- MediaPipe: https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js
- Tesseract.js: https://github.com/naptha/tesseract.js

The old classifier-worker.js is retained for historical reference only and is never loaded by the app or diagnostics.
