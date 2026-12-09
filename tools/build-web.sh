#!/bin/bash
# Assembles the web port into android/app/src/main/assets/www/ (wiped first): web/ plus the images, sounds
# and fonts the web game uses. Re-runnable. Usage: tools/build-web.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/android/app/src/main/assets/www"

IMAGES="bg.jpg board.jpg board_en.jpg button.png button_focus.png callout.png checker_b.png checker_w.png
  dice1.png dice2.png dice3.png dice4.png dice5.png dice6.png glow_down.png glow_ring.png glow_tray.png glow_up.png
  medallion.png off_b.png off_w.png petal.png score_panel.png splash.jpg star_gold.png star_turq.png status_bar.png
  target.png title_big.png title_big_en.png title_big_fa.png title_small_en.png title_small_fa.png"
SOUNDS="clack.wav dice.wav hit.wav lose.wav music.m4a tick.wav win.wav"
FONTS="Vazirmatn-Bold.ttf Vazirmatn-Regular.ttf OFL.txt"

rm -rf "$OUT"
mkdir -p "$OUT/images" "$OUT/sounds" "$OUT/fonts"
cp -R "$ROOT/web/." "$OUT/"
for f in $IMAGES; do cp "$ROOT/images/$f" "$OUT/images/$f"; done
for f in $SOUNDS; do cp "$ROOT/sounds/$f" "$OUT/sounds/$f"; done
for f in $FONTS; do cp "$ROOT/fonts/$f" "$OUT/fonts/$f"; done

echo "built $OUT ($(du -sh "$OUT" | cut -f1), $(find "$OUT" -type f | wc -l | tr -d ' ') files)"
