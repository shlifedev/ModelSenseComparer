#!/bin/sh
set -eu
if [ "$#" -ne 3 ]; then
    echo "usage: $0 instance.json solution.json seconds" >&2
    exit 2
fi
dir=$(dirname "$0")
if [ ! -x "$dir/atlas" ] || [ "$dir/solver.cpp" -nt "$dir/atlas" ]; then
    # With no prebuilt binary, a very short budget may not cover C++ compilation.
    # Keep a quick shelf placement available even for that first call.
    if awk -v sec="$3" 'BEGIN { exit !(sec < 5) }'; then
        exec python3 -S - "$1" "$2" <<'PYTHON'
import json, sys
with open(sys.argv[1]) as src:
    problem = json.load(src)
width = problem['width']
boxes = []
for item in problem['sprites']:
    h, w = len(item['rows']), len(item['rows'][0])
    rot = int(w > width or w < h <= width)
    if rot:
        w, h = h, w
    if w > width:
        raise ValueError('No orientation fits the atlas')
    boxes.append((h, w, item['id'], rot))
shelves, result, bottom = [], [], 0
for h, w, key, rot in sorted(boxes, reverse=True):
    slot = next((row for row in shelves if row[0] + w <= width), None)
    if slot is None:
        slot = [0, bottom]
        shelves.append(slot)
        bottom += h + 1
    result.append(dict(id=key, x=slot[0], y=slot[1], rot=rot))
    slot[0] += w + 1
with open(sys.argv[2], 'w') as dest:
    json.dump(dict(placements=result), dest)
PYTHON
    fi
    # A clean checkout can also run directly. Charge the build to the budget.
    start=$(date +%s)
    "$dir/build.sh"
    remaining=$(awk -v sec="$3" -v used="$(($(date +%s) - start))" 'BEGIN { print (sec>used+1 ? sec-used-1 : 0) }')
    set -- "$1" "$2" "$remaining"
fi
exec "$dir/atlas" "$@"
