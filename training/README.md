# Buff Scan training flow

Status: collection and prototype training are implemented. No MM-Fit video has been downloaded in this environment (DNS access to zenodo.org failed), and no model trained on MM-Fit is installed. Live recognition still uses the seven movement rules.

## Use your own recordings
1. Record or upload a clip (up to 3 minutes / 100 MB).
2. Open its review page and expand “Use this recording as a training example”.
3. Choose one exercise and interval, enter a consistent anonymous participant ID, and confirm your rights to use the recording.
4. Save locally. No footage or features leave the browser automatically.
5. From the studio, export training examples or train a prototype.

Keep participant IDs consistent across all recordings of the same person. Do not create different IDs for the same person to pass the evaluation requirements. Do not label overlapping copies as independent examples. Collect ordinary non-exercise activity under “Rest / other movement”.

## Bring in MM-Fit
Only the video/depth release https://zenodo.org/records/7607736 is configured. Its CC BY 4.0 metadata is checked before download. The separate pose/sensor archive is not silently assumed to have the same licence. QEVD, Fit3D and research-only InfiniteRep mirrors are not included.

Requires Python 3; ffmpeg for extracting clips. From the repo root:

    python3 training/prepare_mmfit.py --list

Choose one RGB video from the list. Files can be several GB; the tool downloads only the explicitly chosen file. Verify the exercise interval by watching the source and obtain the actual participant ID from the dataset documentation. Example syntax (replace placeholders):

    python3 training/prepare_mmfit.py --file VIDEO_FROM_LIST --start START_SECONDS --seconds 30 --participant ACTUAL_SUBJECT_ID --label curl

Upload the resulting short clip to Buff Scan for the same MediaPipe feature extraction used on the phone. Save its labelled interval with the MM-Fit source selected. The video is not sent to our server. Retain generated provenance and credit Strömbäck, Huang and Radu, MM-Fit (2020), DOI 10.1145/3432701.

## Train and evaluate
The browser training button and Node CLI use the same standardised angle-statistics nearest-centroid baseline. This is a small experimental classifier, not a production temporal model. It predicts exercise classes only; it does not learn rep counts, load or form quality.

At least three distinct participants are required. Each class must have at least four training clips across two people and two clips for the held-out person. Include the idle class. These are minimum pipeline checks, not sufficient evidence of real-world accuracy.

    node training/train.mjs person-3 baseline.json buff-scan-training.json

The export contains the model, held-out accuracy, per-class results and confusion matrix. All windows from the held-out participant are excluded from fitting, including normalisation. No model is automatically installed; inspect real-phone test results before integrating it. The evaluation test person should not be repeatedly used to tune thresholds; collect a separate final test set.

Training samples and videos are private local data and are git-ignored. The baseline export is not published by these commands.
