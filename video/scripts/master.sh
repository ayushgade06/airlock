#!/usr/bin/env bash
# Final render + mastering (run by the user; not run during authoring because the machine was low on memory).
# Remotion renders JPEG frames -> full-range yuvj420p; we convert to TV-range yuv420p (players/YouTube expect it),
# H.264 CRF 18, and normalise audio to -16 LUFS / -1.5 dBTP.
#   bash scripts/master.sh                 # captioned + clean, 1 render thread (low memory)
#   CONCURRENCY=4 bash scripts/master.sh   # faster on a machine with free RAM
#   CLEAN=0 bash scripts/master.sh         # captioned only
set -euo pipefail
cd "$(dirname "$0")/.."
C="${CONCURRENCY:-1}"
master() {
  ffmpeg -v error -y -i "$1" -vf "scale=in_range=full:out_range=tv,format=yuv420p" -c:v libx264 -preset slow -crf 18 \
    -profile:v high -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
    -af "loudnorm=I=-16:TP=-1.5:LRA=11" -c:a aac -b:a 192k -ar 48000 -movflags +faststart "$2"
}
mkdir -p out
npx remotion render Film out/render_raw.mp4 --concurrency="$C" --log=error
master out/render_raw.mp4 out/airlock-film.mp4 && rm -f out/render_raw.mp4
if [ "${CLEAN:-1}" = "1" ]; then
  npx remotion render Film out/render_clean.mp4 --props='{"captions":false}' --concurrency="$C" --log=error
  master out/render_clean.mp4 out/airlock-film-clean.mp4 && rm -f out/render_clean.mp4
fi
cp captions/film.srt out/airlock-film.srt
echo MASTER_DONE
