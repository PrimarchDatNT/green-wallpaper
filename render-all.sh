#!/bin/zsh
# Render every wallpaper design at every size into final/<width>x<height>/.
# usage: ./render-all.sh [seed]     (without a seed: 7, or the seed listed in SCENES)
set -e
cd ${0:A:h}
SEED=${1:-7} GIVEN=${1:-}
SIZES=("1920 1080" "2560 1440" "3840 2160")
# name | concept | extra flags
DESIGNS=(
  "flat-waves|G|--frog"
  "flat-hills|H|--frog"
  "flat-blobs|I|--frog"
  "flat-tiles|J|--frog"
  "flat-terraces|K|--frog"
  "flat-leaves|L|--frog"
  "flat-sunburst|M|--frog"
  "fluid-folds|D|--frog"
  "fluid-folds-bright|D|--bright --frog"
  "liquid|E|--frog"
  "liquid-bright|E|--bright --frog"
  "soft-orbs|F|--frog"
  "soft-orbs-bright|F|--bright --frog"
  "aurora-ribbons|A|--frog"
  "neon-frog|B|"
  "topo-leaf|C|--frog"
)
# Landscapes without the frog: name | concept | seed
SCENES=(
  "misty-ridges|N|7"
  "pine-fog|O|7"
  "moon-lake|P|7"
  "rice-terraces|Q|21"
  "bamboo|R|7"
  "aurora|S|7"
  "river-valley|T|7"
  "lily-pond|U|7"
)
for size in $SIZES; do
  set -- ${=size}; w=$1 h=$2
  mkdir -p final/${w}x${h}
  for d in $DESIGNS; do
    name=${d%%|*}; rest=${d#*|}; concept=${rest%%|*}; flags=${rest#*|}
    node render.js $concept $w $h final/${w}x${h}/green-$name.png $SEED ${=flags}
  done
  for d in $SCENES; do
    IFS='|' read -r name concept seed <<< $d
    node render.js $concept $w $h final/${w}x${h}/green-$name.png ${GIVEN:-$seed}
  done
done
