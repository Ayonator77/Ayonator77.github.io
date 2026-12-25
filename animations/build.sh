#!/bin/sh
# Renders the light and dark animations and their still images into images/.
# Requires Manim Community, SciPy, and LaTeX with the stix2-type1 font package. Run it from this folder.
set -e
for mode in light dark; do
  suffix=""; [ "$mode" = dark ] && suffix="-dark"
  export MODE="$mode"
  manim render -r 1080,1080 --fps 30 --media_dir "build/$mode" closures.py Closures
  manim render -r 1080,1080 --fps 30 --media_dir "build/$mode" surface.py Surface
  manim render -r 1500,840 --fps 30 --media_dir "build/$mode" signals.py Signals
  manim render -r 1500,840 --fps 30 --media_dir "build/$mode" scales.py Scales
  STILL=1 manim render -s -r 1080,1080 --media_dir "build/$mode" closures.py Closures
  AT=8 manim render -s -r 1080,1080 --media_dir "build/$mode" surface.py Surface
  manim render -s -r 1500,840 --media_dir "build/$mode" signals.py Signals
  manim render -s -r 1500,840 --media_dir "build/$mode" scales.py Scales
  python compress.py "build/$mode/videos/closures/1080p30/Closures.mp4" "../images/closures$suffix.mp4" 28
  python compress.py "build/$mode/videos/surface/1080p30/Surface.mp4" "../images/traffic-surface$suffix.mp4" 26
  python compress.py "build/$mode/videos/signals/840p30/Signals.mp4" "../images/signals$suffix.mp4" 25
  python compress.py "build/$mode/videos/scales/840p30/Scales.mp4" "../images/scales$suffix.mp4" 25
  python -c "import glob,sys; from PIL import Image; [Image.open(glob.glob(f'build/$mode/images/{n}/*.png')[0]).convert('RGB').save(f'../images/{o}$suffix.webp', quality=90, method=6) for n, o in (('closures', 'closures'), ('surface', 'traffic-surface'), ('signals', 'signals'), ('scales', 'scales'))]"
done
