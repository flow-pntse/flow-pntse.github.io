# flow-pntse.github.io

Audio demonstration page for **Flow-Based Target Speaker Extraction with Positive and Negative Enrollments** (PN-Flow TSE).

- **Demo**: https://flow-pntse.github.io/
- **arXiv**: https://arxiv.org/abs/2612.45974
- **PDF**: https://arxiv.org/pdf/2612.45974

## Repository Structure

```text
.
├── index.html
├── styles.css
├── app.js
├── audio-manifest.json
├── audio/
│   ├── synthetic-3-3/           # LibriSpeech + WHAM! (S1..S5, 6 s clean ground truth)
│   ├── ami-2-2/                 # AMI real meeting, 2/2 speakers (01, 06, 07, 08, 10)
│   ├── ami-3-3/                 # AMI real meeting, 3/3 speakers (02, 03, 04, 05, 09, 11)
│   └── ami-4-4/                 # AMI real meeting, 4/4 speakers (12, 13, 14)
└── scripts/
    └── build_manifest.py        # Re-scans audio/ and updates audio-manifest.json
```

## Included Audio Tracks

Each sample folder contains 16 kHz mono PCM16 WAV files with shared playback gain:

- **Input signals**: `mixture.wav`, `positive.wav`, `negative.wav`
- **Extraction results**: `pnenroll.wav` (Xu et al.), `ours.wav`, `ground_truth.wav` (Synthetic 6 s) or `target_id.wav` (AMI 3 s target speaker reference)

## Adding Additional Models Later

When additional baseline outputs (e.g., `tce.wav`, `adflowtse.wav`, `meanflowtse.wav`) are ready:

1. Place each model's `.wav` file inside the corresponding `audio/<condition>/<sample>/` folder.
2. Add the model's track metadata under `"tracks"` in `audio-manifest.json`.
3. Regenerate the sample track paths:
   ```bash
   python3 scripts/build_manifest.py
   ```
