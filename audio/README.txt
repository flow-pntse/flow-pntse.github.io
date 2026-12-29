# Audio files for PN-Flow TSE demo (16 kHz mono PCM16 WAV)
#
# Structure:
#   audio/synthetic-3-3/S1..S5/   (LibriSpeech + WHAM!, 6s clean ground_truth.wav)
#   audio/ami-2-2/01,06,07,08,10/ (AMI real meeting, 3s target_id.wav)
#   audio/ami-3-3/02,03,04,05,09,11/
#   audio/ami-4-4/12,13,14/
#
# Current tracks per sample:
#   mixture.wav, positive.wav, negative.wav,
#   pnenroll.wav (Xu et al.), ours.wav, ground_truth.wav (or target_id.wav)
#
# To add future comparison models (e.g. tce.wav, adflowtse.wav, meanflowtse.wav):
#   1. Drop <model>.wav into each sample directory.
#   2. Add the model entry to "tracks" in audio-manifest.json.
#   3. Run: python3 scripts/build_manifest.py
