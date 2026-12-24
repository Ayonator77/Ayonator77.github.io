#!/bin/sh
# Builds the light and dark SVG files in images/ from the TikZ sources.
# Requires LaTeX with TikZ, the stix2-type1 font package, and dvisvgm. Run it from this folder.
set -e
for name in route-count busiest-shift layer-split two-scale-loss; do
  latex -interaction=nonstopmode -halt-on-error -jobname="$name" "$name.tex"
  latex -interaction=nonstopmode -halt-on-error -jobname="$name-dark" "\def\dark{1}\input{$name.tex}"
  for out in "$name" "$name-dark"; do
    dvisvgm --no-fonts --exact-bbox --bbox=papersize -o "../images/$out.svg" "$out.dvi"
    rm -f "$out.aux" "$out.log" "$out.dvi"
  done
done
