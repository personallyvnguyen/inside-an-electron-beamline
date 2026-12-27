#!/bin/bash
# Builds the whole photorealistic line again: BLENDER=/path/to/blender bash research/3d/build_line.sh WORK_FOLDER [samples]
# Needs Blender 4 or 5, Python 3.10+ with numpy and Pillow, and the scans (fetch_textures.py). DEVICE=METAL (Mac) or OPTIX (Nvidia).
# The shapes take seconds. The light took us about 27 minutes with 32 samples on an 18-core Apple computer.
set -e
here=$(cd "$(dirname "$0")/../.." && pwd); work=${1:?folder}; spp=${2:-32}
mkdir -p "$work/out"; cp "$here"/awa_twin_apps/web_demo/shared/real/make/*.py "$work/"; cd "$work"
[ -d tex ] || python3 "$here/research/3d/fetch_textures.py" tex
python3 line.py                                                     # the shapes: line.npz
[ -n "$BLENDER" ] || { echo "Shapes only: set BLENDER to compute the light."; exit 0; }
b() { "$BLENDER" -b --factory-startup -P "$1" -- "${@:2}"; }
b linebake.py stage=vis size=4096                                   # what can be seen, and its place in the pictures
b linebake.py stage=bake dev=${DEVICE:-METAL} size=4096 spp=$spp passes=1 limit=7200
for p in 0 1 2 3 4 5; do b dn.py tag=w$p size=4096; done            # the noise taken out
python3 lineexport.py w line                                        # line/: what the website loads
