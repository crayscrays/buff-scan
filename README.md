# Buff Scan MVP

Static browser app. Serve `dist/` on HTTPS or localhost. No API keys or build step required.

## Run on your Mac

Open Terminal, change into this folder, then run:

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

Open http://localhost:4173 in Chrome or Safari. Allow camera access. Internet is required to download the AI model on first use. Select Squat or Biceps curl, use a side view, enter/confirm weight, then Start set. Finish set opens the video and rep timeline. Press Ctrl+C in Terminal to stop the server.

A phone cannot open your Mac's localhost URL. For phone testing, deploy `dist/` to an HTTPS static host. The QR still uses the scanning device's camera, not the Mac's.

## Implemented
- MediaPipe Pose Landmarker inference on camera frames or uploaded video; supported exercise chosen by user: squat or biceps curl.
- Visibility-gated joint angles, side selection, smoothing, full-cycle rep counting, timestamps, tracking-loss and multiple-person gating.
- MediaRecorder video capture (no microphone), replay with rep markers, JSON export, local IndexedDB history and video downloads.
- Experimental Tesseract OCR of a single visible kg/lb label, with explicit user confirmation.
- Station QR deep link, generated in-browser.

## Boundaries
- QR opens the scanning device's camera flow. It does NOT activate another computer's webcam. A networked station agent, pairing/authentication and backend session signaling are required for that.
- No cross-device sync, gym member accounts, cloud video storage, automatic exercise classification, automatic set ending, barbell plate summing or selector-pin detection.
- Video and metrics stay in the browser; clearing site data removes history. Model files, OCR resources, QR library and fonts download from external CDNs. No video frames are intentionally uploaded by this app.
- Rep thresholds are prototype heuristics and need validation with labelled gym recordings across different bodies, camera angles and equipment. No accuracy claim or clinical form advice.
- Uploaded videos are analysed at playback speed and limited to five minutes / 300 MB.

## Validation
`node tests.mjs` exercises core rep-state and weight parsing logic. Live-camera accuracy and permission flows require a real camera test. Test on latest Chrome or Safari over HTTPS; recording codec support differs by browser.

## Next hardware pilot
Use one fixed camera, one station and one known machine. Collect consented test clips with manually labelled reps and load. Train/test a separate selector-pin or plate-label model; retain uncertainty rather than guessing. Add station pairing and private cross-device video delivery before marketing the complete QR-to-gym-webcam flow.
