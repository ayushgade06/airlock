#!/usr/bin/env bash
# Post-render validation (QA_REPORT.md "PENDING RENDER"). Run after scripts/master.sh.
set -uo pipefail
cd "$(dirname "$0")/.."
V=out/airlock-film.mp4; Q=out/qa; mkdir -p "$Q/fps"
ffprobe -v error -show_entries stream=codec_name,profile,width,height,r_frame_rate,pix_fmt,color_range,sample_rate -show_entries format=duration -of compact "$V" | tee "$Q/ffprobe.txt"
ffmpeg -hide_banner -i "$V" -vf "blackdetect=d=0.1:pix_th=0.10,freezedetect=n=0.003:d=4" -af "silencedetect=n=-45dB:d=2,ebur128=peak=true" -f null - 2>&1 \
  | grep -E "black_start|freeze_start|freeze_duration|silence_start|silence_duration|I:|Peak:" | tee "$Q/detect.txt"
ffmpeg -v error -y -i "$V" -vf "fps=1,scale=480:-1" "$Q/fps/%03d.jpg"
ffmpeg -v error -y -i "$Q/fps/%03d.jpg" -vf "tile=6x6" "$Q/contact_%02d.jpg"   # 36 s per sheet: open each one
py scripts/asr_check.py "$V" > "$Q/asr_render.txt" 2>&1; tail -1 "$Q/asr_render.txt"
echo QA_DONE
